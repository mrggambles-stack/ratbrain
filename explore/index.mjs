import { randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { startEngine } from '../computer/engine.mjs'
import { point, target, track } from '../computer/control.mjs'
import { Drive } from './drive.mjs'
import { openReader } from './chrome.mjs'
import { seed } from './sources.mjs'

const sleep=(ms,signal)=>wait(Math.max(ms,0),undefined,{signal})
const compact=(action)=>action.kind==='scroll'?'Scroll down':'Open '+action.title

// The only action authority is this loop. External callers can observe or stop
// the experiment. They cannot choose URLs, move the pointer or send inputs.
async function session({publish,signal,offline,random,onAction}){
  const runId=randomUUID()
  const reader=await openReader(signal,{offline})
  const motor=startEngine()
  const drive=new Drive(random,reader.read.available,reader.read.lookup)
  let article,options,action,caption='Opening a page',steps=[]
  let pose,screen,position=[0,0],events=[],lastInput=null
  let ticks=0,clicks=0,attempt=0,held=0,step=0,round=0
  const note=text=>{events=[...events.slice(-19),{t:ticks/100,text}]}
  const emit=async(capture=false)=>{
    signal.throwIfAborted()
    let image
    if(capture){
      const next=await reader.screenshot()
      if(next!==screen)image=screen=next
    }
    signal.throwIfAborted()
    const stats=drive.status()
    const explore={
      ...stats,title:article.title,url:article.offline?'':article.url,source:article.source,
      offline:article.offline,cached:Boolean(article.cached),action:caption,
      target:action?compact(action):'',kind:action?.kind||'',round,lastInput
    }
    const state={
      runId,mode:'explore',phase:'running',t:ticks/100,step,steps,clicks,events,attempt,
      x:position[0]/500,y:position[1]/340,hold:Math.min(1,held/100),pose,
      speed:pose?.speed||0,height:pose?.height||0,activations:pose?.activations||[],explore
    }
    await publish({state,...(image?{screen:image}:{})})
  }
  const browse=async(url,initial=false)=>{
    article=await reader.read(url)
    signal.throwIfAborted()
    drive.entered(article,initial)
    options=drive.options(article)
    drive.depth=await reader.display(article,options)
    caption=article.offline?'Reading offline notes':'Reading '+article.title
    note(article.offline?'Source unavailable. Opened local notes.':(article.cached?'Cached ':'Opened ')+article.title+' · '+article.source)
    action=undefined
    held=0
    await emit(true)
  }
  try{
    signal.throwIfAborted()
    const setup=await motor.query({target:[1,0,.2],ticks:0})
    pose=setup
    position=point(pose.joints.skull)
    await browse(seed,true)
    while(!signal.aborted){
      round++
      const maxDepth=await reader.depth()
      action=drive.choose(options,maxDepth<1)
      const scroll=action.kind==='scroll'
      const box=await reader.focus(action)
      steps=['Reach','Hold',scroll?'Scroll':'Follow']
      attempt=0
      const offsets=random()<1/3 ? [3,1,5] : [1,3,5]
      while(attempt<3 && !signal.aborted){
        const cue=target(box,offsets[attempt])
        attempt++
        held=step=0
        caption=compact(action)
        const reachStart=ticks
        const samples=[]
        pose=await motor.query({target:cue,ticks:0})
        position=point(pose.joints.skull)
        await reader.move(position)
        note((attempt===1?'Target · ':'Retry · ')+caption)
        await emit(true)
        let next=performance.now()
        for(let n=0;n<125;n++){
          signal.throwIfAborted()
          pose=await motor.query({})
          if(pose.headPath.length!==4)throw Error('Unexpected physics sample count')
          position=point(pose.headPath.at(-1))
          await reader.move(position)
          ticks+=4
          drive.advance(.04)
          samples.push(...pose.headPath)
          held=track(held,cue,box,pose.headPath)
          step=held>=100?2:held>0?1:0
          await emit()
          if(step===2)break
          next=Math.max(next+40,performance.now())
          await sleep(next-performance.now(),signal)
        }
        const evidence={runId,startTick:reachStart,heads:samples,box,goal:cue,held,id:action.id,attempt,round}
        if(held<100){
          drive.missed(action.id)
          note('Hold missed · no input')
          await onAction?.({...evidence,hit:null})
          await emit()
          await sleep(350,signal)
          continue
        }
        signal.throwIfAborted()
        const hit=await reader.act(action,box,position,scroll?()=>emit(true):null)
        lastInput={...hit,held,t:ticks/100}
        await onAction?.({...evidence,hit})
        if(scroll){
          drive.scrolled(await reader.depth())
          caption='Scrolled to '+Math.round(100*drive.depth)+'%'
          note(caption+' · '+article.title)
          await emit(true)
        }else{
          clicks++
          caption='Opening '+action.title
          note((action.kind==='related'?'Followed link · ':'Reading list · ')+action.title)
          await emit()
          await browse(hit.url)
        }
        await sleep(630,signal)
        break
      }
    }
  }finally{
    motor.close()
    await reader.close().catch(()=>{})
  }
}

export async function runExplorer({
  publish,signal=new AbortController().signal,offline=false,random=Math.random,onAction
}){
  if(typeof publish!=='function')throw TypeError('A screen publisher is required')
  let backoff=1000
  while(!signal.aborted){
    try{
      await session({publish,signal,offline,random,onAction})
    }catch(error){
      if(signal.aborted)return
      const msg='Explorer restarting after an interruption.'
      // Keep local paths and error details off the public feed.
      console.warn(msg,error?.message?.split('\n')[0]?.slice(0,120))
      await publish({state:{mode:'explore',phase:'error',error:msg,t:0,events:[],steps:[],clicks:0}})
      await sleep(backoff,signal).catch(()=>{})
      backoff=Math.min(backoff*2,30000)
    }
  }
}
