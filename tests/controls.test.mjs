import test from 'node:test'
import assert from 'node:assert/strict'
import { point, target, track, onControl } from '../computer/control.mjs'
import { Experiment } from '../computer/run.mjs'
const box={x:144,y:65,width:336,height:41}
const cue=target(box)
const repeat=(n,value=cue)=>Array.from({length:n},()=>value)

test('a one-second uninterrupted reach is necessary',()=>{
  assert.equal(track(0,cue,box,repeat(99)),99)
  assert.equal(track(0,cue,box,repeat(100)),100)
  for(const fail of [[cue[0],cue[1],.1],[cue[0]+.03,cue[1],.2],[cue[0],cue[1]-.1,.2]]){
    assert.equal(track(99,cue,box,[fail,...repeat(4)]),4)
  }
})
test('a physical target alone is insufficient if the browser control moved',()=>{
  assert.equal(track(99,cue,{...box,y:200},[cue]),0)
  assert.equal(onControl(box,point(cue)),true)
  assert.deepEqual(point([-1,-1]),[0,339])
  assert.deepEqual(point([2,2]),[499,0])
})
test('each retry gets another position on the same control, with a hard stop',()=>{
  for(let i=1;i<=10;i++)assert.ok(onControl(box,point(target(box,i))))
  assert.notDeepEqual(cue,target(box,2))
  assert.throws(()=>target(box,11))
})
test('pausing and shuffling are state dependent',()=>{
  const run=new Experiment()
  const id=run.state.runId
  run.control('shuffle')
  assert.equal(run.state.runId,id)
  run.state.phase='running'
  run.control('pause')
  assert.equal(run.state.phase,'paused')
  run.control('resume')
  assert.equal(run.state.phase,'running')
  run.state.phase='complete'
  run.control('shuffle')
  assert.ok(run.order.every((v,i)=>v!==i))
  assert.notEqual(run.state.runId,id)
})
