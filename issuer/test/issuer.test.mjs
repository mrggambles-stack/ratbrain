import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Socket} from 'node:net'
import {Keypair,VersionedTransaction,PublicKey} from '@solana/web3.js'
import {prepareLaunch,verifyFinalized,createConnection} from '../index.mjs'
import {fakeConnection} from './network.mjs'

function input(t){
  const forbid=()=>assert.fail('Unexpected network request')
  t.mock.method(globalThis,'fetch',forbid)
  t.mock.method(Socket.prototype,'connect',forbid)
  const key=Keypair.generate()
  const wallet=key.publicKey.toBase58()
  const connection=fakeConnection()
  const uri='https://ratbrain.invalid/ratbrain.json'
  const sign=(review,edit=()=>{})=>{
    const tx=VersionedTransaction.deserialize(Buffer.from(review.unsignedBase64,'base64'))
    edit(tx)
    tx.sign([key])
    return Buffer.from(tx.serialize()).toString('base64')
  }
  return {params:{wallet,uri,connection},sign,connection}
}
test('one Pump SOL creation, exact wallet review and mint co-signature, no send',async t=>{
  const {params,sign,connection}=input(t)
  const plan=await prepareLaunch(params)
  const {review}=plan
  const tx=VersionedTransaction.deserialize(Buffer.from(review.unsignedBase64,'base64'))
  const {message}=tx
  assert.equal(message.version,0)
  assert.equal(message.compiledInstructions.length,1)
  assert.equal(message.staticAccountKeys[0].toBase58(),params.wallet)
  assert.equal(message.staticAccountKeys[1].toBase58(),review.mint)
  assert.equal(message.staticAccountKeys[message.compiledInstructions[0].programIdIndex].toBase58(),'6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P')
  assert.equal(tx.signatures.length,2)
  assert.ok(tx.signatures.every(s=>!s.some(Boolean)))
  assert.equal(review.costLamports,connection.cost)
  assert.ok(Object.isFrozen(review))
  const signed=sign(review)
  const release=await plan.acceptWallet(signed)
  assert.equal(typeof release,'function')
  await assert.rejects(plan.acceptWallet(signed),/cancelled/)
  assert.deepEqual(connection.simulations,[false])
  const results=await Promise.allSettled([release(),release()])
  assert.deepEqual(results.map(r=>r.status),['fulfilled','rejected'])
  const {signedBase64,signature,mint}=results[0].value
  assert.equal(mint,review.mint)
  assert.deepEqual(connection.simulations,[false,false])
  await assert.rejects(release(),/cancelled/)
  const evidence={...params,signature,mint}
  await assert.rejects(verifyFinalized(evidence),/not found/)
  assert.equal(connection.recordFinalized(signedBase64),signature)
  assert.equal((await verifyFinalized(evidence)).confirmed,true)
  await assert.rejects(verifyFinalized({...evidence,uri:'https://ratbrain.invalid/other.json'}),/differs/)
  connection.mintAccount.data[connection.mintAccount.data.length-5]^=1
  await assert.rejects(verifyFinalized(evidence),/metadata did not match/)
  connection.mintAccount.owner=PublicKey.default
  await assert.rejects(verifyFinalized(evidence))
  connection.finalized.meta.err={InstructionError:[0,'InvalidAccountData']}
  await assert.rejects(verifyFinalized(evidence),/failed/)
})

test('rejects changed messages, wrong signatures and a premature mint signature',async t=>{
  const {params,sign}=input(t)
  const plan=await prepareLaunch(params)
  const changed=sign(plan.review,tx=>tx.message.recentBlockhash=Keypair.generate().publicKey.toBase58())
  await assert.rejects(plan.acceptWallet(changed),/changed/)
  await assert.rejects(plan.acceptWallet(sign(plan.review)),/cancelled/)
  const other=await prepareLaunch(params)
  assert.notEqual(other.review.mint,plan.review.mint)
  await assert.rejects(other.acceptWallet(other.review.unsignedBase64),/signature is invalid/)
  const third=await prepareLaunch(params)
  await assert.rejects(third.acceptWallet(sign(third.review,tx=>tx.signatures[1].fill(1))),/changed/)
})
test('rejects a changed cost, expired approval and revocation during an in-flight simulation',async t=>{
  const {params,sign,connection}=input(t)
  const arm=async()=>{
    const plan=await prepareLaunch(params)
    const release=await plan.acceptWallet(sign(plan.review))
    return {...plan,release}
  }
  const a=await arm()
  connection.cost++
  await assert.rejects(a.release(),/cost changed/)
  const b=await arm()
  connection.height=236
  await assert.rejects(b.release(),/blockhash time/)
  connection.height=100
  const c=await arm()
  const simulate=connection.simulateTransaction.bind(connection)
  connection.simulateTransaction=async (...args)=>{c.cancel();return simulate(...args)}
  await assert.rejects(c.release(),/cancelled/)
  await assert.rejects(c.release(),/cancelled/)
})
test('rejects incorrect input, network, elapsed blockhash, low balance, excess debit or unavailable simulation',async t=>{
  const {params,connection}=input(t)
  assert.throws(()=>createConnection('http://example.invalid'),/HTTPS/)
  await assert.rejects(prepareLaunch({...params,uri:'data:text/plain,foo'}),/HTTPS/)
  await assert.rejects(prepareLaunch({...params,maxLamports:20_000_001}),/cap/)
  await assert.rejects(prepareLaunch({...params,wallet:PublicKey.default.toBase58()}),/wallet address/)
  connection.height=171
  await assert.rejects(prepareLaunch(params),/blockhash/)
  connection.height=100
  connection.balance=0
  await assert.rejects(prepareLaunch(params),/too low/)
  connection.balance=100_000_000
  connection.cost=20_000_001
  await assert.rejects(prepareLaunch(params),/spending cap/)
  connection.simulateTransaction=async()=>({value:{err:{InstructionError:[0,1]}}})
  await assert.rejects(prepareLaunch(params),/simulation failed/)
  connection.getGenesisHash=async()=>'other'
  await assert.rejects(prepareLaunch(params),/not Solana mainnet/)
})
