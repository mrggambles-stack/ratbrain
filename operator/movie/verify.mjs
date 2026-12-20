// Check one exported file. Read Solana only for a finalized launch, never for rehearsals.
import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { verifyRun } from '../../tools/verify.mjs'
import { digest } from './capture.mjs'
import { uri } from '../../site/details.mjs'

const [file,expected]=process.argv.slice(2)
if(!file)throw Error('Supply the proof.json file and optionally the SHA-256 printed in the film.')
const bytes=readFileSync(file)
const hash=digest(bytes)
if(expected)assert.equal(hash,expected.toLowerCase(),'The file does not match the video hash.')
const record=JSON.parse(bytes)
const report=verifyRun(record)
assert.equal(report.clicks,6)
console.log('Proof file SHA-256',hash)
console.log('Movement check passed',report)
if(record.mode==='launch'){
  const result=record.result
  assert.ok(result?.phase==='finalized'&&result.uri===uri,'No finalized Ratbrain result.')
  const {verifyFinalized,createConnection}=await import('../../issuer/index.mjs')
  const {signature,wallet,mint}=result
  const connection=createConnection(process.env.RAT_SOLANA_RPC||undefined)
  const verified=await verifyFinalized({connection,signature,wallet,mint,uri})
  assert.ok(verified.confirmed&&verified.slot===result.slot)
  console.log('Solana creation and Token-2022 metadata verified at slot',verified.slot)
  console.log('https://explorer.solana.com/tx/'+signature)
}else{
  assert.ok(!record.mode&&!record.result&&record.receipt.submitted===false&&record.receipt.signatures===0)
  console.log('Unsigned offline rehearsal. No launch.')
}
