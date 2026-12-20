// Optional cross-check only. The website and main test suite use no SDK code.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Socket } from 'node:net'
import { createRequire } from 'node:module'
import { rehearse } from '../index.mjs'

test('rebuild the same instruction using the official offline Pump SDK', async t => {
  const forbid = () => assert.fail('SDK attempted network access or signing')
  const spies = [t.mock.method(globalThis, 'fetch', forbid), t.mock.method(Socket.prototype, 'connect', forbid)]
  // The SDK uses CommonJS Anchor exports. Avoid its ESM path in Node.
  const require = createRequire(import.meta.url)
  const { PublicKey, SystemProgram, Keypair, Connection, Transaction, VersionedTransaction } = require('@solana/web3.js')
  for (const [obj, key] of [
    [Keypair, 'generate'], [Keypair, 'fromSeed'], [Keypair, 'fromSecretKey'],
    [Connection.prototype, 'getLatestBlockhash'], [Connection.prototype, 'sendTransaction'],
    [Connection.prototype, 'sendRawTransaction'], [Transaction.prototype, 'sign'],
    [Transaction.prototype, 'partialSign'], [VersionedTransaction.prototype, 'sign']
  ]) spies.push(t.mock.method(obj, key, forbid))
  const { PUMP_SDK } = require('@pump-fun/pump-sdk')
  const receipt = await rehearse()
  const fixture = {}
  for (const role of ['mint', 'creator', 'user']) {
    const seeds = [Buffer.from('ratbrain-rehearsal-v1'), Buffer.from(role)]
    const [address] = PublicKey.findProgramAddressSync(seeds, SystemProgram.programId)
    assert.equal(PublicKey.isOnCurve(address), false)
    assert.equal(receipt.placeholders[role], address.toBase58())
    fixture[role] = address
  }
  const ix = await PUMP_SDK.createV2Instruction({
    ...fixture, name: 'Ratbrain', symbol: 'RATBRAIN', uri: 'https://ratbrain.invalid/metadata.json',
    mayhemMode: false, cashback: false, holderReward: false
  })
  assert.equal(receipt.program, ix.programId.toBase58())
  assert.deepEqual(receipt.accounts, ix.keys.map(k => [k.pubkey.toBase58(), k.isSigner, k.isWritable]))
  assert.deepEqual(Buffer.from(receipt.dataBase64, 'base64'), ix.data)
  for (const spy of spies) assert.equal(spy.mock.callCount(), 0)
})
