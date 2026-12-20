import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Launch} from '../flow.mjs'
import {tmpdir} from 'node:os'
import {mkdtempSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
const addr='9'.repeat(44)
function testDesk(){
 const folder=mkdtempSync(join(tmpdir(),'ratbrain-check-'))
 return new Launch({folder,connection:{},validate:async()=>{throw Error('The published image changed')},
   broadcast:()=>assert.fail('Must never send')})
}
test('connection cannot approve, cancellation rotates session, mismatched intent fails',()=>{
 const d=testDesk()
 assert.throws(()=>d.start())
 d.connect(addr)
 const ticket={wallet:addr,session:d.state.session,expiresAt:Date.now()+10000}
 assert.throws(()=>d.authorize({...ticket,wallet:'1'.repeat(43)}))
 assert.throws(()=>d.authorize({...ticket,expiresAt:0}))
 d.cancel()
 assert.throws(()=>d.authorize(ticket))
 assert.equal(d.state.phase,'connected')
})
test('metadata failure cancels the intent and disconnect clears it',async()=>{
 const d=testDesk()
 d.connect(addr)
 d.authorize({wallet:addr,session:d.state.session,expiresAt:Date.now()+5000})
 d.start()
 assert.throws(()=>d.start())
 await d.task
 assert.equal(d.state.phase,'error')
 assert.match(d.state.error,/image changed/)
 d.cancel(true)
 assert.equal(d.state.phase,'standby')
 assert.equal(d.state.wallet,null)
})
test('existing claim prevents submission even if written after server startup',()=>{
 const d=testDesk()
 d.connect(addr)
 writeFileSync(join(d.folder,'attempt.json'),'{}')
 assert.throws(()=>d.authorize({wallet:addr,session:d.state.session,expiresAt:Date.now()+5000}))
 assert.throws(()=>d.start())
})

test('a nonfinal error is rechecked and finalized failure stays locked',async()=>{
 const d=testDesk()
 d.poll=1
 let polls=0
 d.connection={getSignatureStatuses:async()=>({value:[{err:{InstructionError:[0,'Custom']},confirmationStatus:++polls===1?'confirmed':'finalized'}]})}
 Object.assign(d.state,{phase:'uncertain',signature:'test-only',wallet:addr})
 await d.reconcile()
 assert.equal(polls,2)
 assert.equal(d.state.phase,'failed')
 assert.throws(()=>d.cancel())
})
