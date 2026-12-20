// A consistency check for recorded observations, not an attestation of origin.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { verifyReceipt } from '../solana/index.mjs'
import { fields,words,point,target,track } from '../computer/control.mjs'

export function verifyMovement(record) {
  assert.equal(record.version,1)
  assert.equal(record.hz,100)
  assert.equal(record.phase,'complete')
  assert.deepEqual([...record.order].sort(),[0,1,2,3])
  const weights=readFileSync(new URL('../simulation/policy.npz',import.meta.url))
  assert.equal(record.weights,createHash('sha256').update(weights).digest('hex'),'Model fingerprint mismatch')
  let step=0,tick=0,attempt=1
  for(const trial of record.trials){
    assert.ok(step<fields.length)
    assert.equal(trial.control,fields[step])
    assert.equal(trial.startTick,tick)
    assert.equal(trial.attempt,attempt)
    const {box,goal,heads,click}=trial
    assert.ok(box.x>=0 && box.y>=0 && box.width>0 && box.height>0 && box.x+box.width<=500 && box.y+box.height<=340)
    assert.deepEqual(goal,target(box,attempt))
    assert.ok(heads.length && heads.length<=500 && heads.length%4===0)
    let n=0
    for(let j=0;j<heads.length;j+=4){
      const frame=heads.slice(j,j+4)
      assert.ok(frame.every(x=>x.length===3&&x.every(Number.isFinite)))
      n=track(n,goal,box,frame)
      assert.ok(n<100 || (j+4===heads.length && click),'Skipped hold')
    }
    tick+=heads.length
    if(click){
      assert.ok(n>=100,'No uninterrupted one-second hold')
      assert.equal(click.trusted,true)
      assert.equal(click.control,fields[step])
      assert.deepEqual([click.x,click.y],point(heads.at(-1)))
      step++;attempt=1
    } else{
      assert.equal(heads.length,500)
      attempt++
    }
  }
  assert.equal(step,6)
  const byY=record.trials.filter(t=>t.attempt===1).slice(0,4).sort((a,b)=>a.box.y-b.box.y)
  assert.deepEqual(byY.map(t=>fields.indexOf(t.control)),record.order)
  assert.deepEqual(record.draft,{name:words[0],symbol:words[1],description:words[2],artwork:'ratbrain.svg'})
  return {clicks:step,seconds:tick/100,trials:record.trials.length}
}
export function verifyRun(record){
  if(record.mode==='explore'){
    const trial=record.reach
    assert.equal(trial.runId,record.runId)
    const {goal,box,heads,hit,id}=trial
    assert.ok(Number.isInteger(trial.attempt)&&trial.attempt>=1&&trial.attempt<=3)
    const choices=trial.attempt===3?[5]:[1,3]
    assert.ok(choices.some(i=>target(box,i).every((v,k)=>v===goal[k])))
    assert.ok(heads.length&&heads.length<=500&&heads.length%4===0)
    let count=0
    for(let i=0;i<heads.length;i+=4){
      const block=heads.slice(i,i+4)
      assert.ok(block.every(p=>p.length===3&&p.every(Number.isFinite)))
      count=track(count,goal,box,block)
      assert.ok(count<100 || (hit&&i+4===heads.length),'Unexplained hold')
    }
    assert.equal(count,trial.held)
    if(hit){
      assert.ok(count>=100&&hit.trusted===true&&hit.id===id)
      assert.deepEqual([hit.x,hit.y],point(heads.at(-1)))
      assert.equal(hit.kind,id==='wheel'?'scroll':'link')
    }else assert.equal(heads.length,500)
    return {event:hit?.kind||'miss',samples:heads.length,held:count}
  }
  const result=verifyMovement(record)
  if(record.mode==='launch'){
    assert.equal(record.trials.filter(t=>t.control==='arm').length,1)
    assert.equal(record.receipt,null)
  }else verifyReceipt(record.receipt)
  return result
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  if(!process.argv[2])throw Error('Pass an exported run.json file')
  console.log('Movement consistent',verifyRun(JSON.parse(readFileSync(process.argv[2]))))
}
