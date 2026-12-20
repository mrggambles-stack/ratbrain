import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { prepareLaunch, verifyFinalized } from '../issuer/index.mjs'
import { Experiment } from '../computer/run.mjs'
import { verifyRun } from '../tools/verify.mjs'
import { metadata, origin, uri } from '../site/details.mjs'
import { recording } from './movie/capture.mjs'

export const cap=20_000_000
const stopped=['submitted','finalized','failed','uncertain']
const exposed=/^(Wallet |Simulation |Pump simulation |The simulated |Too little |The network fee |Final hold |The RPC is |The published |Launch review |The live |Approval expired)/
const errorText=e=>exposed.test(e?.message||'')?e.message.slice(0,180):'The launch check failed. Verify the local runtime, network and wallet balance before trying again.'
const fail=message=>{throw Error(message)}
function missingWallet(wallet){
  return typeof wallet!=='string'||!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(wallet)
}
export async function verifyMetadata(){
  const opts=()=>({signal:AbortSignal.timeout(12000),redirect:'error',cache:'no-store'})
  const [json,png]=await Promise.all([fetch(uri,opts()),fetch(metadata.image,opts())])
  const local=readFileSync(new URL('../site/artwork.png',import.meta.url))
  if(!json.ok||!png.ok||JSON.stringify(await json.json())!==JSON.stringify(metadata)||
     !local.equals(Buffer.from(await png.arrayBuffer())))fail('The published metadata or image no longer matches the local draft.')
}

export class Launch {
  constructor({connection,folder,broadcast,connectFeed,exportMovie,validate=verifyMetadata,fast=false,deadline=24000,poll=2000,tries=45}){
    Object.assign(this,{connection,folder,broadcast,connectFeed,exportMovie,validate,fast,deadline,poll,tries})
    mkdirSync(folder,{recursive:true})
    this.lock=join(folder,'attempt.json')
    this.final=join(folder,'finalized.json')
    this.state={phase:'standby',mode:'mainnet',wallet:null,metadata:{...metadata,image:'/artwork.png',uri},
      maxLamports:cap,review:null,progress:null,expiresAt:null,signature:null,observer:origin+'/',error:null,
      recorderEnabled:typeof exportMovie==='function'}
    if(existsSync(this.lock)){
      const old=JSON.parse(readFileSync(this.lock,'utf8'))
      if(old.uri!==uri||!old.signature||!old.mint||!old.wallet)fail('Inspect the prior submission before continuing.')
      this.proof=old.record
      this.captureRef=old.captureRef
      this.latest=old.frame
      this.capture=old.image
      Object.assign(this.state,{phase:'uncertain',signature:old.signature,mint:old.mint,wallet:old.wallet})
    }
  }
  get blocked(){return stopped.includes(this.state.phase)}
  check(...allowed){
    if(this.blocked||!allowed.includes(this.state.phase))fail('This action is no longer available.')
  }
  connect(wallet){
    this.check('standby')
    if(missingWallet(wallet))fail('Wallet address is invalid.')
    Object.assign(this.state,{phase:'connected',wallet,session:randomUUID(),error:null})
  }
  // This function has no HTTP route. Only an explicit, single-use local instruction calls it.
  authorize({wallet,session,expiresAt}){
    this.check('connected')
    if(!wallet||wallet!==this.state.wallet||!session||session!==this.state.session||
      !Number.isSafeInteger(expiresAt)||expiresAt<=Date.now()||expiresAt>Date.now()+60000||existsSync(this.lock))fail('Authorization does not match this connection.')
    this.state.phase='authorized'
    this.authUntil=expiresAt
  }
  start(){
    this.check('authorized')
    if(this.authUntil<=Date.now())fail('Approval expired. Reconnect the wallet.')
    this.state.phase='preparing'
    const ticket=this.ticket=randomUUID()
    this.task=this.run(ticket).catch(err=>{
      if(!this.current(ticket))return
      if(!this.blocked)this.cancel(false,errorText(err))
      else if(this.state.phase==='submitted')this.state.phase='uncertain'
    })
  }
  current(ticket){return Boolean(ticket)&&this.ticket===ticket}
  cancel(disconnect=false,reason=null){
    if(this.blocked)fail('A transaction has already been attempted. Check the signature.')
    this.ticket=null
    this.plan?.cancel()
    clearTimeout(this.timer)
    this.resume?.(false)
    this.resume=null
    if(this.experiment){
      if(this.latest)this.feed?.finish(this.latest,{phase:'error'})
      void this.experiment.close().catch(()=>{})
    }
    this.feed?.close()
    this.feed=this.experiment=this.latest=this.release=this.plan=null
    const wallet=disconnect?null:this.state.wallet
    Object.assign(this.state,{wallet,session:wallet?randomUUID():null,phase:reason?'error':wallet?'connected':'standby',
      expiresAt:null,review:null,progress:null,mint:null,error:reason})
  }
  async signed(data){
    this.check('review')
    const ticket=this.ticket
    if(this.checking||!this.resume||Date.now()>=this.state.expiresAt)fail('Launch review is expired or already in progress.')
    this.checking=true
    try{
      const release=await this.plan.acceptWallet(data)
      if(!this.current(ticket))return
      if(Date.now()>=this.state.expiresAt)fail('Approval expired. Please start again.')
      clearTimeout(this.timer)
      this.release=release
      Object.assign(this.state,{phase:'running',expiresAt:null,review:null})
      this.resume(true)
      this.resume=null
    }catch(error){
      if(this.current(ticket))this.cancel(false,errorText(error))
    }finally{this.checking=false}
  }
  async run(ticket){
    const s=this.state, wallet=s.wallet
    await this.validate()
    if(!this.current(ticket))return
    const feed=await this.connectFeed()
    if(!this.current(ticket)){feed.close();return}
    this.feed=feed
    const movie=this.exportMovie?recording():null
    const experiment=new Experiment({fast:this.fast,publish:frame=>{
      if(!this.current(ticket)||!frame.pose)return
      movie?.add(frame,experiment.image)
      const {step,steps,clicks,hold}=frame
      s.progress={step,label:steps[step],clicks,hold}
      this.latest=frame
      feed.push(frame,experiment.image)
    },beforeFinal:async step=>{
      if(step.clicks!==5||step.draft?.name!==metadata.name||step.draft?.symbol!==metadata.symbol||
         step.draft.description!==metadata.description||!this.current(ticket))fail('Draft mismatch.')
      const plan=await prepareLaunch({wallet,uri,connection:this.connection,maxLamports:cap})
      if(!this.current(ticket)){plan.cancel();fail('Cancelled')}
      this.plan=plan
      Object.assign(s,{phase:'review',review:plan.review,expiresAt:Date.now()+this.deadline,mint:plan.review.mint})
      const accepted=await new Promise(resolve=>{
        this.resume=resolve
        this.timer=setTimeout(()=>{
          if(this.current(ticket))this.cancel(false,'Launch review expired. Reconnect to prepare a fresh transaction.')
        },this.deadline)
      })
      if(!accepted||!this.current(ticket))fail('Cancelled')
    }})
    this.experiment=experiment
    await experiment.run()
    if(!this.current(ticket))return
    const record=experiment.export()
    if(record.phase!=='complete'||!this.release)fail('Final hold incomplete. No launch was submitted.')
    verifyRun(record)
    if(record.runId!==this.latest?.runId||record.mode!=='launch'||record.trials.at(-1).attempt!==1)fail('Final hold mismatch.')
    await this.validate()
    if(!this.current(ticket))return
    // Archive the poses and isolated form before releasing a signed transaction.
    // Never include the desk, wallet UI, approval bytes or publisher credentials.
    this.captureRef=movie?.save(this.folder,record)
    const packet=await this.release()
    if(!this.current(ticket))return
    if(packet.mint!==s.mint||!packet.signature||!packet.signedBase64)fail('Unexpected result.')
    const {mint,signature,lastValidBlockHeight}=packet
    // Exclusive, durable claim BEFORE the only possible send. The packet itself is never stored.
    this.capture=experiment.image
    const log={mint,signature,wallet,uri,lastValidBlockHeight,record,frame:this.latest,image:this.capture,captureRef:this.captureRef}
    writeFileSync(this.lock,JSON.stringify(log),{flag:'wx',mode:0o600,flush:true})
    this.proof=record
    Object.assign(s,{phase:'submitted',signature})
    try{
      const result=await this.broadcast(packet.signedBase64)
      if(result!==signature)s.phase='uncertain'
    }catch{s.phase='uncertain'}
    await this.reconcile()
  }
  async report(result){
    if(!this.latest)return false
    for(let i=0;i<3;i++){
      try{
        if(!this.feed||this.feed.open===false)this.feed=await this.connectFeed()
        if(await this.feed.finish(this.latest,result,this.proof,this.capture)!==false)return true
      }catch{}
      this.feed?.close()
      this.feed=null
      if(i<2)await sleep(900)
    }
    return false
  }
  async reconcile(){
    const {signature,wallet,mint}=this.state
    if(!this.blocked||!signature)return
    const info={signature,wallet,mint,uri}
    if(this.feed)await this.report({...info,phase:this.state.phase})
    let confirmed,failed=false
    for(let i=0;i<this.tries;i++){
      try{
        const status=(await this.connection.getSignatureStatuses([signature],{searchTransactionHistory:true})).value[0]
        if(status?.confirmationStatus==='finalized'){
          if(status.err){failed=true;break}
          confirmed=await verifyFinalized({connection:this.connection,...info})
          break
        }
      }catch{}
      if(i<this.tries-1)await sleep(this.poll)
    }
    this.state.phase=confirmed?'finalized':failed?'failed':'uncertain'
    if(confirmed){
      try{writeFileSync(this.final,JSON.stringify(confirmed),{flush:true,mode:0o600})}
      catch{this.state.error='Creation finalized but the local receipt could not be written. The attempt journal remains in place.'}
    }
    if(!await this.report({...info,phase:this.state.phase,slot:confirmed?.slot})){
      this.state.error='The public feed could not refresh. This does not change the transaction. Check the recorded signature.'
    }
    this.feed?.close()
    await this.experiment?.close().catch(()=>{})
    if(confirmed&&this.captureRef&&this.exportMovie){
      this.state.movie='rendering'
      try{
        this.movieFile=await this.exportMovie(this.folder,confirmed)
        this.state.movie='ready'
      }catch{
        // An export failure cannot affect finality or trigger another submission.
        this.state.movie='failed'
        console.error('Movie export failed. Keep the recording and use npm run movie:recover.')
      }
    }
  }
}
