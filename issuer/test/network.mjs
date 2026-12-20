// Test-only RPC double. Intentionally has no broadcast method or network endpoint.
import {createRequire} from 'node:module'
import bs58 from 'bs58'
const require=createRequire(import.meta.url)
const {Keypair,VersionedTransaction,PublicKey}=require('@solana/web3.js')
const {TOKEN_2022_PROGRAM_ID,MintLayout,ACCOUNT_SIZE,AccountType,ExtensionType}=require('@solana/spl-token')
const {pack}=require('@solana/spl-token-metadata')

function makeMint(mint,instruction){
  const payload=Buffer.from(instruction)
  let pos=8
  const field=()=>{
    const n=payload.readUInt32LE(pos)
    pos+=4
    const value=payload.subarray(pos,pos+n).toString()
    pos+=n
    return value
  }
  const content=pack({mint,name:field(),symbol:field(),uri:field(),additionalMetadata:[]})
  const data=Buffer.alloc(ACCOUNT_SIZE+5+content.length)
  MintLayout.encode({mintAuthorityOption:0,mintAuthority:PublicKey.default,supply:1_000_000_000_000_000n,decimals:6,
    isInitialized:true,freezeAuthorityOption:0,freezeAuthority:PublicKey.default},data)
  data[ACCOUNT_SIZE]=AccountType.Mint
  data.writeUInt16LE(ExtensionType.TokenMetadata,ACCOUNT_SIZE+1)
  data.writeUInt16LE(content.length,ACCOUNT_SIZE+3)
  data.set(content,ACCOUNT_SIZE+5)
  return {data,lamports:1_000_000,executable:false,owner:TOKEN_2022_PROGRAM_ID}
}

export function fakeConnection(){
  const blockhash=Keypair.generate().publicKey.toBase58()
  const context={slot:101}
  return {
    height:100, balance:100_000_000, cost:5_010_000, fee:10_000, simulations:[],
    async getGenesisHash(){return '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d'},
    async getLatestBlockhash(){return {blockhash,lastValidBlockHeight:250}},
    async getBlockHeight(){return this.height},
    async getBalance(){return this.balance},
    async getFeeForMessage(){return {context,value:this.fee}},
    async simulateTransaction(tx,options){
      if(tx.signatures.some(s=>s.some(Boolean)))throw Error('Simulation leaked a signature')
      this.simulations.push(options.sigVerify)
      return {context,value:{err:null,unitsConsumed:119_000,accounts:[{lamports:this.balance-this.cost}]}}
    },
    recordFinalized(signedBase64){
      const tx=VersionedTransaction.deserialize(Buffer.from(signedBase64,'base64'))
      const {message}=tx
      const signatures=tx.signatures.map(s=>bs58.encode(s))
      this.mint=message.staticAccountKeys[1]
      this.mintAccount=makeMint(this.mint,message.compiledInstructions[0].data)
      this.finalized={slot:101,version:0,transaction:{message,signatures},meta:{err:null,fee:this.fee,
        preBalances:[this.balance],postBalances:[this.balance-this.cost]}}
      return signatures[0]
    },
    async getTransaction(sig){return this.finalized?.transaction.signatures[0]===sig?this.finalized:null},
    async getSignatureStatuses(sigs){
      return {context,value:sigs.map(s=>this.finalized?.transaction.signatures[0]===s
        ?{slot:101,confirmations:null,err:null,confirmationStatus:'finalized'}:null)}
    },
    async getAccountInfo(key){return this.mint?.equals(key)?this.mintAccount:null}
  }
}
