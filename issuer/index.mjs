// Pump SOL creation only. This module never sends a transaction.
import {createPublicKey,verify} from 'node:crypto'
import {createRequire} from 'node:module'
import bs58 from 'bs58'
const require=createRequire(import.meta.url)
const {Connection,Keypair,PublicKey,TransactionMessage,VersionedTransaction}=require('@solana/web3.js')
const {TOKEN_2022_PROGRAM_ID,unpackMint,ExtensionType,getExtensionData}=require('@solana/spl-token')
const {unpack}=require('@solana/spl-token-metadata')
const {PUMP_SDK}=require('@pump-fun/pump-sdk')

const name='Ratbrain',symbol='RATBRAIN'
const genesis='5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d'
const pump='6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P'
const hardLimit=20_000_000
const to64=bytes=>Buffer.from(bytes).toString('base64')
function check(ok,message){
  if(!ok)throw new Error(message)
}
function validNumber(n){return Number.isSafeInteger(n)&&n>=0}
function publicKey(address){
  check(typeof address==='string'&&address.length>=32&&address.length<=44,'Invalid public address.')
  const pk=new PublicKey(address)
  check(pk.toBase58()===address&&PublicKey.isOnCurve(pk.toBytes())&&!pk.equals(PublicKey.default),'A signing wallet address is required.')
  return pk
}
function metadataUri(uri){
  check(typeof uri==='string'&&Buffer.byteLength(uri)<=200,'Metadata URI is too long.')
  const url=new URL(uri)
  check(url.protocol==='https:'&&!url.username&&!url.password&&!url.hash&&url.href===uri,'Use an HTTPS metadata URI.')
}
export function createConnection(endpoint='https://api.mainnet-beta.solana.com'){
  const url=new URL(endpoint)
  check(url.protocol==='https:'&&!url.username&&!url.password,'An HTTPS Solana RPC is required.')
  return new Connection(url.href,{commitment:'confirmed',disableRetryOnRateLimit:true,
    fetch:(input,init)=>fetch(input,{...init,redirect:'error',signal:AbortSignal.timeout(12_000)})})
}
async function mainnet(connection){
  check(await connection.getGenesisHash()===genesis,'The RPC is not Solana mainnet.')
}
async function messageFor(user,mint,uri,blockhash){
  metadataUri(uri)
  const create=await PUMP_SDK.createV2Instruction({
    mint,user,creator:user,name,symbol,uri,mayhemMode:false,cashback:false,creatorFeeBps:0,holderReward:false
  })
  const keys=create.keys
  check(create.programId.toBase58()===pump&&keys.length===16&&keys[0].pubkey.equals(mint)
    &&keys[5].pubkey.equals(user)&&keys[7].pubkey.equals(TOKEN_2022_PROGRAM_ID)
    &&keys.every((k,i)=>k.isSigner===(i===0||i===5)),'The installed Pump SDK returned unexpected accounts.')
  const msg=new TransactionMessage({payerKey:user,recentBlockhash:blockhash,instructions:[create]}).compileToV0Message()
  check(msg.header.numRequiredSignatures===2&&msg.staticAccountKeys[0].equals(user)
    &&msg.staticAccountKeys[1].equals(mint)&&!msg.addressTableLookups.length,'Unexpected signer order.')
  return msg
}
function validSignature(key,data,signature){
  const pub=createPublicKey({format:'jwk',key:{kty:'OKP',crv:'Ed25519',x:key.toBuffer().toString('base64url')}})
  return verify(null,data,pub,signature)
}
async function fresh(connection,lastValidBlockHeight,minimum){
  const now=await connection.getBlockHeight('confirmed')
  check(validNumber(now)&&validNumber(lastValidBlockHeight)&&lastValidBlockHeight-now>=minimum,
    'Too little blockhash time remains. Prepare and review a new transaction.')
}
async function estimate(connection,tx,maxLamports){
  const payer=tx.message.staticAccountKeys[0]
  const [before,fee]=await Promise.all([connection.getBalance(payer,'confirmed'),connection.getFeeForMessage(tx.message,'confirmed')])
  check(validNumber(before)&&validNumber(fee?.value)&&fee.value>0,'The network fee is unavailable.')
  check(before>=fee.value,'Wallet balance is too low for the network fee.')
  check(tx.signatures.every(s=>!s.some(Boolean)),'A simulation must contain no signatures.')
  const {value}=await connection.simulateTransaction(tx,{sigVerify:false,commitment:'confirmed',
    accounts:{encoding:'base64',addresses:[payer.toBase58()]}})
  check(value?.err===null,'Pump simulation failed. Check your SOL balance and prepare again.')
  const after=value.accounts?.[0]?.lamports
  const cost=before-after
  check(validNumber(after)&&validNumber(cost)&&cost>=fee.value&&cost<=maxLamports,'Simulation cost is unavailable or exceeds the spending cap.')
  check(validNumber(value.unitsConsumed)&&value.unitsConsumed>0,'Simulation did not report compute use.')
  return {feeLamports:fee.value,costLamports:cost,balanceLamports:before,unitsConsumed:value.unitsConsumed}
}

export async function prepareLaunch({wallet,uri,connection,maxLamports=hardLimit}){
  const user=publicKey(wallet)
  metadataUri(uri)
  check(validNumber(maxLamports)&&maxLamports>0&&maxLamports<=hardLimit,'Invalid spending cap.')
  await mainnet(connection)
  const {blockhash,lastValidBlockHeight}=await connection.getLatestBlockhash('confirmed')
  let mintKey=Keypair.generate()
  const publicMint=mintKey.publicKey
  const message=await messageFor(user,publicMint,uri,blockhash)
  const expected=Buffer.from(message.serialize())
  const tx=new VersionedTransaction(message)
  const quote=await estimate(connection,tx,maxLamports)
  await fresh(connection,lastValidBlockHeight,80)
  const review=Object.freeze({unsignedBase64:to64(tx.serialize()),mint:publicMint.toBase58(),wallet,name,symbol,uri,
    blockhash,lastValidBlockHeight,maxLamports,...quote})
  let phase='review'
  function cancel(){phase='closed';mintKey=null}
  function requirePhase(wanted){check(phase===wanted,'This approval was cancelled or has already been used.')}
  async function acceptWallet(walletSignedBase64){
    requirePhase('review')
    phase='checking'
    try{
      check(typeof walletSignedBase64==='string'&&walletSignedBase64.length<=1644,'Invalid wallet response.')
      const bytes=Buffer.from(walletSignedBase64,'base64')
      const partial=VersionedTransaction.deserialize(bytes)
      check(walletSignedBase64===to64(partial.serialize())&&expected.equals(partial.message.serialize())
        &&partial.signatures.length===2&&!partial.signatures[1].some(Boolean),'Wallet changed the reviewed transaction.')
      check(validSignature(user,expected,partial.signatures[0]),'Wallet signature is invalid.')
      await fresh(connection,lastValidBlockHeight,80)
      requirePhase('checking')
      phase='waiting'
      return async function release(){
        requirePhase('waiting')
        phase='releasing'
        try{
          await mainnet(connection)
          await fresh(connection,lastValidBlockHeight,15)
          requirePhase('releasing')
          // Keep the wallet approval local. Never expose a sendable transaction to a simulation endpoint.
          const finalQuote=await estimate(connection,tx,maxLamports)
          check(finalQuote.costLamports===quote.costLamports&&finalQuote.feeLamports===quote.feeLamports,
            'The simulated cost changed. Recheck the wallet and review again.')
          await fresh(connection,lastValidBlockHeight,15)
          requirePhase('releasing')
          partial.sign([mintKey])
          mintKey=null
          check(validSignature(publicMint,expected,partial.signatures[1]),'Mint signature is invalid.')
          return {signedBase64:to64(partial.serialize()),signature:bs58.encode(partial.signatures[0]),
            mint:review.mint,blockhash,lastValidBlockHeight}
        }finally{cancel()}
      }
    }catch(error){cancel();throw error}
  }
  return {review,acceptWallet,cancel}
}

export async function verifyFinalized({connection,signature,mint,wallet,uri}){
  const user=publicKey(wallet),token=publicKey(mint)
  await mainnet(connection)
  const info=await connection.getTransaction(signature,{commitment:'finalized',maxSupportedTransactionVersion:0})
  check(info?.meta?.err===null&&info.version===0&&validNumber(info.slot),'Finalized creation not found or failed.')
  const {message,signatures}=info.transaction
  const expected=Buffer.from((await messageFor(user,token,uri,message.recentBlockhash)).serialize())
  check(signatures.length===2&&signatures[0]===signature&&expected.equals(message.serialize())
    &&validSignature(user,expected,bs58.decode(signature))&&validSignature(token,expected,bs58.decode(signatures[1])),
    'Finalized transaction differs from the reviewed Pump creation.')
  const account=await connection.getAccountInfo(token,{commitment:'finalized',minContextSlot:info.slot})
  check(account?.lamports>0&&!account.executable,'Finalized mint account is unavailable.')
  const mintData=unpackMint(token,account,TOKEN_2022_PROGRAM_ID)
  check(mintData.isInitialized&&mintData.supply>0n,'Token-2022 mint is uninitialized or empty.')
  const metadata=getExtensionData(ExtensionType.TokenMetadata,mintData.tlvData)
  check(metadata,'Mint metadata is missing.')
  const details=unpack(metadata)
  check(details.mint.equals(token)&&details.name===name&&details.symbol===symbol&&details.uri===uri,'Mint metadata did not match.')
  return {signature,mint,wallet,uri,slot:info.slot,confirmed:true}
}
