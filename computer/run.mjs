import { startEngine } from './engine.mjs'
import { fields, labels, point, target, track, words } from './control.mjs'
import { openComputer } from './chrome.mjs'
import { rehearse,verifyReceipt } from '../solana/index.mjs'
import { randomUUID, randomInt } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'

export class Experiment {
  constructor({publish=()=>{},fast=false}={}){
    this.publish=publish
    this.fast=fast
    this.control('restart')
  }
  push(){
    this.publish(this.state)
  }
  log(text){this.state.events.push({t:this.state.t,text})}
  control(action){
    if(action==='restart'||action==='shuffle'){
      if(action==='shuffle' && this.state.phase!=='complete')return
      this.order??=[0,1,2,3]
      if(action==='shuffle'){
        const old=this.order
        do{
          this.order=old.slice()
          for(let i=3;i>0;i--){
            const k=randomInt(i+1)
            ;[this.order[k],this.order[i]]=[this.order[i],this.order[k]]
          }
        }while(this.order.some((value,i)=>value===old[i]))
      }
      this.epoch=(this.epoch||0)+1
      this.image=null
      this.state={runId:randomUUID(),phase:'loading',mode:'live',t:0,step:0,clicks:0,attempt:1,steps:labels,events:[],x:0,y:0,speed:0,height:0,hold:0,activations:[],receipt:null}
      this.record={version:1,runId:this.state.runId,model:'SCAMPER walk_rear TaskTransfer_38',hz:100,order:this.order,trials:[]}
    } else if(action==='pause'&&this.state.phase==='running'){
      this.state.phase='paused'
    } else if(action==='resume'&&this.state.phase==='paused'){
      this.state.phase='running'
    }
    this.push()
  }
  async close(){
    this.epoch++
    this.engine?.close()
    await this.computer?.close().catch(()=>{})
  }
  export(){return {...this.record,events:this.state.events,phase:this.state.phase,receipt:this.state.receipt}}
  async run(){
    if(this.busy) return
    this.busy=true
    try {
      this.engine??=startEngine()
      this.computer??=await openComputer()
      while(this.state.phase==='loading'){
        const epoch=this.epoch
        try{await this.doRun(epoch)}catch(e){
          if(this.epoch!==epoch)continue
          throw e
        }
      }
    }catch(e){
      console.error(e)
      this.state.error='Run stopped. '+e.message.split('\n')[0].slice(0,124)
      this.state.phase='error'
      this.engine?.close()
      this.engine=null
      await this.computer?.close().catch(()=>{})
      this.computer=null
      this.push()
    }finally{this.busy=false}
  }
  async doRun(epoch){
    const s=this.state, record=this.record, chrome=this.computer
    const check=()=>{if(epoch!==this.epoch)throw Error('Restarted')}
    const ready=async()=>{check();while(s.phase==='paused'){await sleep(40);check()}}
    const picture=async()=>{const next=await chrome.screenshot();check();this.image=next}
    await chrome.reset(record.order)
    await picture()
    check()
    let ticks=0
    this.log(record.order.join('')==='0123'?'Isolated Chrome ready':'Field positions shuffled')
    for(let i=0;i<fields.length;i++){
      const box=await chrome.button(i)
      check()
      for(let attempt=1;;attempt++){
        const goal=target(box,attempt)
        const trial={control:fields[i],box,goal,attempt,startTick:ticks,heads:[]}
        const init=await this.engine.query({target:goal,ticks:0})
        check()
        record.weights=init.weights
        if(s.phase==='loading')s.phase='running'
        await ready()
        record.trials.push(trial)
        Object.assign(s,{step:i,attempt,hold:0,pose:init,...metrics(init,point(init.joints.skull))})
        this.log(labels[i]+(attempt===1?' target active':' · retry '+attempt))
        this.push()
        if(!this.fast)await sleep(180)
        let held=0, deadline=performance.now()
        for(let k=0;k<125;k++){
          await ready()
          const p=await this.engine.query({})
          await ready()
          const pos=point(p.headPath.at(-1))
          await chrome.move(pos)
          check()
          ticks+=p.headPath.length
          trial.heads.push(...p.headPath)
          held=track(held,goal,box,p.headPath)
          s.t=ticks/100
          Object.assign(s,{pose:p,hold:Math.min(held/100,1),...metrics(p,pos)})
          this.push()
          if(held>=100)break
          if(!this.fast){
            deadline=Math.max(performance.now(),deadline+40)
            await sleep(Math.max(0,deadline-performance.now()))
          }
        }
        await ready()
        if(held<100){
          this.log('Hold missed · no click')
          this.push()
          if(!this.fast)await sleep(240)
          continue
        }
        // Nothing else may advance the form, including on timeout or a miss.
        const pos=point(trial.heads.at(-1))
        const trace=await chrome.click(i,pos,this.fast?null:async()=>{
          await picture()
          this.push()
          await ready()
        })
        check()
        trial.click=trace.clicks.at(-1)
        s.clicks=trace.clicks.length
        this.log(labels[i]+' clicked')
        if(i<3)this.log('Script typed “'+words[i]+'”')
        if(i===3)this.log('Local artwork selected')
        if(i===fields.length-1){
          const receipt=await rehearse()
          if(!verifyReceipt(receipt)||trace.draft.name!==receipt.name||trace.draft.symbol!==receipt.symbol)throw Error('Receipt mismatch')
          record.draft=trace.draft
          await chrome.finish(receipt)
          s.receipt=receipt
          s.phase='complete'
          this.log('Unsigned instruction verified · offline')
        }
        await picture()
        this.push()
        if(!this.fast&&i<fields.length-1)await sleep(500)
        break
      }
    }
  }
}
function metrics(p,[x,y]){
  return {x:x/500,y:y/340,speed:p.speed,height:p.height,activations:p.activations}
}
