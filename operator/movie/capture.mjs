// Capture only the experiment's own form and motion. No access to the wallet window.
import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { verifyRun } from '../../tools/verify.mjs'
import { point,track } from '../../computer/control.mjs'

export const outputs=fileURLToPath(new URL('../../runs/',import.meta.url))
export const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
export function capturePath(folder,id){
  assert.match(id,/^[0-9a-f-]{36}$/)
  return join(folder,'capture-'+id+'.json')
}

export function recording(){
  let start,lastScreen,id
  const frames=[],screens=[]
  return {
    add(s,image){
      if(!s.pose)return
      id??=s.runId
      assert.equal(s.runId,id)
      start??=performance.now()
      if(image!==lastScreen){
        assert.ok(image?.startsWith('iVBOR'))
        screens.push(image)
        lastScreen=image
      }
      const {joints,skullX,nose,speed}=s.pose
      const {step,attempt,t,clicks,x,y,hold}=s
      frames.push({ms:Math.round(performance.now()-start),step,attempt,t,clicks,x,y,hold,
        pose:{joints,skullX,nose,speed},screen:screens.length-1})
    },
    save(folder,record){
      assert.equal(id,record.runId)
      const tape={record,frames,screens}
      checkTape(tape)
      mkdirSync(folder,{recursive:true})
      const data=JSON.stringify(tape)
      writeFileSync(capturePath(folder,id),data,{flag:'wx',mode:0o600,flush:true})
      return {id,hash:digest(data)}
    }
  }
}

export function readCapture(folder,ref){
  const bytes=readFileSync(capturePath(folder,ref.id))
  assert.equal(digest(bytes),ref.hash,'Recording changed')
  const tape=JSON.parse(bytes)
  assert.equal(tape.record.runId,ref.id)
  checkTape(tape)
  return tape
}

export function checkTape({record,frames,screens}){
  const summary=verifyRun(record)
  assert.equal(summary.clicks,6)
  assert.ok(frames.length&&screens.length)
  assert.ok(screens.every(s=>s.startsWith('iVBOR')))
  let total=0,held=0,completed=0,prev=-1
  const byTrial=new Map()
  for(const tr of record.trials){
    const step=completed
    held=0
    const samples=new Map()
    byTrial.set(step+'-'+tr.attempt,samples)
    for(let i=0;i<tr.heads.length;i+=4){
      held=track(held,tr.goal,tr.box,tr.heads.slice(i,i+4))
      total+=4
      samples.set(total,{head:tr.heads[i+3],hold:Math.min(1,held/100)})
    }
    if(tr.click)completed++
  }
  let tick=0,count=0,screen=-1
  for(const f of frames){
    assert.ok(Number.isFinite(f.ms)&&f.ms>=prev)
    prev=f.ms
    assert.ok([screen,screen+1].includes(f.screen)&&screens[f.screen])
    screen=f.screen
    const n=Math.round(f.t*100)
    assert.ok(n===tick||n===tick+4)
    assert.ok(f.clicks===count||f.clicks===count+1)
    if(n>tick||f.clicks>count){
      const sample=byTrial.get(f.step+'-'+f.attempt)?.get(n)
      assert.ok(sample,'No matching observation')
      assert.ok(sample.head.every((v,k)=>Math.abs(v-f.pose.joints.skull[k])<0.000002),'Unexpected pose')
      const [x,y]=point(sample.head)
      assert.equal(f.x,x/500)
      assert.equal(f.y,y/340)
      assert.equal(f.hold,sample.hold)
      if(f.clicks>count)assert.ok(sample.hold===1&&f.step===count)
    }
    count=f.clicks
    tick=n
  }
  assert.equal(tick,total)
  assert.equal(count,6)
  assert.equal(screen,screens.length-1)
  return {...summary,held,samples:total}
}
