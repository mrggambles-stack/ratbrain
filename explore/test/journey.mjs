// A reproducible check of the live motion-to-input path. Only the random
// draws are fixed. The trained model and Chrome both run in this test.
import assert from 'node:assert/strict'
import { runExplorer } from '../index.mjs'
import { track,point } from '../../computer/control.mjs'

const live=process.argv.includes('--live')
const abort=new AbortController()
const timeout=setTimeout(()=>abort.abort(),110000)
let heldSamples=0,misses=0,win=0,screens=0,count=0,runId
const sources=new Set()
const errors=[]
const sequence=[.21,.57,.29, .999,.61, .01,.01, .03,.03,.03, .999,.64]
const actions=[]
try{
 await runExplorer({
  signal:abort.signal,offline:!live,random:()=>sequence.shift()??.07,
  onAction(evidence){
    const {held,heads,hit,goal,box}=evidence
    heldSamples+=heads.length
    if(held!==track(0,goal,box,heads))errors.push('Hold mismatch')
    if(!hit){
      misses++
      if(held>=100||heads.length!==500)errors.push('Unexpected miss')
      return
    }
    if(held<100||!hit.trusted)errors.push('Missing trusted input or hold')
    const [x,y]=point(heads.at(-1))
    if(hit.x!==x||hit.y!==y)errors.push('Coordinates mismatch')
    actions.push(hit.kind)
  },
  publish({state,screen}){
    if(state.phase==='error'){errors.push(state.error);abort.abort();return}
    runId??=state.runId
    count++
    if(screen){
      const png=Buffer.from(screen,'base64')
      if(png.readUInt32BE(16)!==1000||png.readUInt32BE(20)!==680)errors.push('Screen dimensions')
      screens++
    }
    if(!state.pose.joints.skull||state.mode!=='explore'||state.runId!==runId)errors.push('Trajectory')
    const info=state.explore
    if(!live&&(!info.offline||info.url))errors.push('Missing offline label')
    sources.add(info.source)
    for(const n of [info.novelty,info.hunger,info.reward,state.hold,state.x,state.y]){
      if(!Number.isFinite(n)||n<0||n>1)errors.push('Invalid telemetry')
    }
    if(actions.length>=3&&info.scrolls>0&&state.clicks>0){win++;abort.abort()}
  }
 })
}finally{clearTimeout(timeout)}
console.log({live,sources:[...sources],actions,misses,heldSamples,count,screens})
assert.deepEqual(errors,[])
assert.ok(actions.includes('link')&&actions.includes('scroll')&&win&&screens>4)
if(live)assert.ok(sources.has('Wikipedia'),'Wikipedia was unavailable')
