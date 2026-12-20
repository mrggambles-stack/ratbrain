import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Socket } from 'node:net'
import { createHash } from 'node:crypto'
import { rehearse, verifyReceipt } from '../index.mjs'

test('create-only instruction is generated offline with no transaction envelope', async t => {
  const forbid = () => assert.fail('Rehearsal touched a network')
  const spies = [
    [globalThis, 'fetch'], [Socket.prototype, 'connect']
  ].map(([obj, key]) => t.mock.method(obj, key, forbid))

  const r = await rehearse()
  for (const spy of spies) assert.equal(spy.mock.callCount(), 0)
  assert.equal(r.network, 'offline')
  assert.equal(r.instruction, 'create_v2')
  assert.equal(r.instructionCount, 1)
  assert.equal(r.submitted, false)
  assert.equal(r.signatures, 0)
  assert.equal(r.blockhash, null)
  assert.equal(r.feePayer, null)
  assert.equal(r.accounts.length, 16)
  assert.deepEqual(r.accounts.filter(([, signer]) => signer), [
    [r.placeholders.mint, true, true], [r.placeholders.user, true, true]
  ])
  assert.equal(r.accounts[15][0], r.program)
  assert.equal(r.accounts[7][0], 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb')
  assert.equal(Buffer.from(r.dataBase64, 'base64').subarray(0, 8).toString('hex'), 'd6904cec5f8b31b4')
  assert.equal(r.uri, 'https://ratbrain.invalid/metadata.json')
  assert.equal(r.sha256, createHash('sha256')
    .update(JSON.stringify([r.program, r.accounts, r.dataBase64])).digest('hex'))
})

test('exported JSON round trips and regenerates the same digest across runs', async () => {
  const r = JSON.parse(JSON.stringify(await rehearse()))
  assert.equal(verifyReceipt(r), true)
  assert.deepEqual(await rehearse(), r)
})

test('caller cannot select a live wallet, target, transaction or network', async () => {
  await assert.rejects(rehearse({ network: 'mainnet-beta' }), /custom inputs/)
  await assert.rejects(rehearse({ creator: 'override' }), /custom inputs/)
})

test('rejects modified instructions, metadata, destinations, flags and extra operations', async () => {
  const good = await rehearse()
  const rewriteByte = (r, offset) => {
    const bytes = Buffer.from(r.dataBase64, 'base64')
    bytes[offset] ^= 1
    r.dataBase64 = bytes.toString('base64')
    r.sha256 = createHash('sha256').update(JSON.stringify([r.program, r.accounts, r.dataBase64])).digest('hex')
  }
  for (const change of [
    r => { r.program = '11111111111111111111111111111111' },
    r => { r.network = 'devnet' },
    r => { r.instruction = 'buy' },
    r => { r.instructions = ['transfer'] },
    r => { r.accounts[5][0] = r.placeholders.creator },
    r => { r.accounts[1][2] = true },
    r => { r.accounts[0][1] = false },
    r => { r.accounts.pop() },
    r => { r.blockhash = 'x' },
    r => { r.feePayer = r.program },
    r => { r.submitted = true },
    r => { r.sha256 = '0'.repeat(64) },
    r => { r.dataBase64 += 'AQ==' },
    r => rewriteByte(r, 0),
    r => rewriteByte(r, 14),
    r => rewriteByte(r, 83),
    r => rewriteByte(r, 116)
  ]) {
    const altered = structuredClone(good)
    change(altered)
    assert.throws(() => verifyReceipt(altered), /Rehearsal rejected/)
  }
})
