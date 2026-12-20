// No transaction or browser-control API is reachable from this client.
export function observer(show){
  const el=id=>document.getElementById(id)
  const set=(id,value)=>{if(el(id).textContent!==value)el(id).textContent=value}
  let frames,record,clock=0,pause=false,i=0,timer,mode,manual=false,requested=false
  let lastExplorer,lastLaunch,lastUpdate=0,final=false,proof,latestEvidence
  let lastScreen,disconnected=0,outcome=null,release=false,lastStatus
  const locked=()=>mode==='launch'&&!release
  const note=el('broadcast')
  const message=(line,result)=>{
    note.hidden=false
    note.replaceChildren(document.createTextNode(line))
    if(result?.signature){
      for(const [label,href] of [['View on Pump.fun','https://pump.fun/coin/'+result.mint],['View transaction','https://solscan.io/tx/'+result.signature]]){
        if(label==='View on Pump.fun'&&(!result.mint||result.phase!=='finalized'))continue
        const a=document.createElement('a')
        a.textContent=label
        a.href=href
        a.rel='noopener noreferrer'
        a.target='_blank'
        note.append(' · ',a)
      }
    }
  }
  const fresh=()=>lastExplorer&&Date.now()-lastUpdate<20000
  const choose=next=>{
    if(next===mode)return
    mode=next
    clearTimeout(timer)
    const web=mode==='explore',live=mode==='launch'
    el('pause').hidden=el('restart').hidden=web||live
    el('selector').hidden=live
    el('choose-web').setAttribute('aria-pressed',String(web))
    el('choose-replay').setAttribute('aria-pressed',String(!web))
    document.querySelector('.sequence').hidden=web
    el('reading').hidden=el('drives').hidden=!web
    el('source-state').toggleAttribute('data-live',web||live)
    set('source-state',web?'Exploring':live?'Launch run':'Recorded run')
    set('experiment-title',web?'Where the rat is now':live?'Solana launch':'Solana launch rehearsal')
    set('caption',web?'Its head steers the cursor. A one-second hold opens a link or scrolls the page.':live?'The rat must earn six clicks. The wallet approves the transaction before the last reach.':'The rat fills a local form. This recording ends with an unsigned Pump instruction.')
    set('afterword',web?'Read-only browser · Simulated incentives · No wallet':live?'Read-only feed. The local operator controls authorization.':'Recorded rehearsal. No transaction was submitted.')
    set('proof-caption',web?'Check the current page, recent browser actions and their simulated rewards.':live?'The live trace records each reach and the outcome of the launch attempt.':'Compare the cursor events with the rehearsal result. Nothing was submitted.')
    set('proof-head',web?'Exploration record':live?'Launch record':'Rehearsal record')
    set('explain-digest',web?'The snapshot includes the active page, current model outputs and a short history of observed events.':live?'Check the public signature on Solana for the transaction status.':'The rehearsal digest identifies the fixed instruction. A different head path can produce the same instruction.')
    set('receipt-head',web?'Last browser input':live?'Launch evidence':'Local receipt')
    el('digest').previousElementSibling.textContent=live?'Mint':'SHA-256'
    const monitor=document.querySelector('.screen')
    monitor?.removeAttribute('src')
    if(monitor)monitor.alt=web?'Live article viewer in the isolated browser':'Token creation form in the isolated browser'
    if(!el('experiment-title').closest('section').hidden)document.title='Ratbrain | '+el('experiment-title').textContent
    if(outcome)message(...outcome)
    else note.hidden=true
  }
  const draw=()=>{
    if(!frames||mode!=='replay')return
    const wall=performance.now()-clock
    while(i<frames.length-1&&frames[i+1].dt<=wall)i++
    const s=frames[i],end=i===frames.length-1
    const screen=frames[s.screenIndex]?.screen
    show({...s,screen,mode:'replay',phase:pause&&!end?'paused':s.phase})
    el('pause').hidden=end
    if(!end&&!pause)timer=setTimeout(draw,Math.max(8,frames[i+1].dt-wall))
  }
  const reset=()=>{
    if(locked()||!frames)return
    choose('replay')
    clearTimeout(timer)
    clock=performance.now()
    pause=false
    i=0
    draw()
  }
  async function load(){
    if(requested)return
    requested=true
    try{
      const r=await fetch('/replay.bin')
      if(!r.ok)throw Error()
      const data=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()
      let screenIndex=0
      frames=data.frames
      frames.forEach((s,n)=>{if(s.screen)screenIndex=n;s.screenIndex=screenIndex})
      record=data.record
      if(!mode||mode==='replay')reset()
    }catch{
      requested=false
      if(!mode||mode==='replay')show({phase:'error',error:'Rehearsal unavailable. Reload to retry.'})
    }
  }
  function explore(data){
    if(!data.state.explore)return
    if(data.state.runId!==lastExplorer?.state.runId){latestEvidence=null;lastScreen=null}
    if(data.screen)lastScreen=data.screen
    if(data.reach?.runId===data.state.runId)latestEvidence=data.reach
    lastUpdate=Date.now()
    lastExplorer={...data,screen:lastScreen}
    if(mode==='launch'||(mode==='replay'&&manual))return
    choose('explore')
    const s=data.state,e=s.explore
    show({...s,screen:lastScreen})
    el('export').disabled=!latestEvidence
    set('article',e.title+' · '+e.source)
    const link=el('article')
    if(e.url&&/^https:\/\/(en\.wikipedia\.org\/wiki\/|science\.nasa\.gov\/)/.test(e.url)){
      if(link.href!==e.url)link.href=e.url
    }else link.removeAttribute('href')
    set('action',e.action)
    set('journey',e.visits+' pages · '+e.scrolls+' scrolls')
    for(const key of ['hunger','reward','novelty']){
      const n=key==='reward'?e.feedback:e[key]
      el(key).value=Math.abs(n)
      set('v-'+key,(n<0?'−':'')+Math.round(Math.abs(n)*100)+'%')
    }
    set('source-state',e.offline?'Local notes':'Exploring')
    set('mode',e.offline?'Live · Local notes':e.cached?'Live · Cached page':'Live')
    set('receipt-note',latestEvidence?.hit?'The model held for '+latestEvidence.held+' consecutive samples before the browser input.':latestEvidence?'Missed hold. No input sent.':'Waiting for a complete reach.')
  }
  function launch(data){
    if(data.result?.phase==='error'&&mode!=='launch')return
    const status=data.result?.phase
    if(outcome&&mode!=='launch'&&proof?.runId===data.state.runId&&status===lastStatus)return
    lastLaunch=Date.now()
    disconnected=0
    lastStatus=status
    release=['finalized','failed','uncertain','error'].includes(status)
    outcome=null
    choose('launch')
    if(proof?.runId!==data.state.runId)proof=null
    if(data.proof)proof={...data.proof,result:data.result}
    const receipt=data.result?.signature?{...data.result,instruction:'create_v2'}:null
    show({...data.state,receipt,screen:data.screen})
    el('export').disabled=!proof
    if(!receipt)set('receipt-note','Awaiting the final result.')
    final=status==='finalized'
    el('selector').hidden=!release
    el('choose-replay').setAttribute('aria-pressed','false')
    if(release)manual=false
    const result=(line)=>{outcome=[line,data.result];message(...outcome)}
    if(final){
      result('Finalized on Solana. '+data.result.mint)
      set('source-state','Finalized')
    }else if(status==='submitted')message('Transaction submitted. Waiting for finality.',data.result)
    else if(status==='uncertain')result('Submission attempted. Outcome unconfirmed.')
    else if(status==='failed')result('The creation transaction failed on Solana. No coin was created.')
    else if(status==='error')result('The operator stopped this run before submission.')
    else message('Live from the operator’s computer')
  }
  function resume(){
    if(locked())return
    manual=false
    if(fresh()){mode=null;explore(lastExplorer)}
    else if(frames)reset()
    else {mode=null;void load()}
  }
  function lost(topic){
    if(topic==='launch'&&locked()&&!disconnected)disconnected=Date.now()
  }
  function connect(topic){
    const socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/stream?topic='+topic)
    let seen=Date.now()
    // A connection can survive a sleeping laptop without ever delivering a close.
    const pulse=topic==='explore'?setInterval(()=>{
      if(Date.now()-seen>30000)socket.close()
    },5000):null
    socket.onmessage=({data})=>{
      seen=Date.now()
      const packet=JSON.parse(data)
      if(packet.offline)lost(topic)
      if(packet.state){
        if(topic==='explore')explore(packet)
        else launch(packet)
      }
    }
    socket.onclose=()=>{
      if(pulse)clearInterval(pulse)
      lost(topic)
      if(topic==='explore'||!final)setTimeout(()=>connect(topic),3500)
    }
  }
  el('choose-replay').onclick=()=>{
    if(locked())return
    manual=true
    if(!frames)mode=null
    reset()
    void load()
  }
  el('choose-web').onclick=()=>{
    if(locked())return
    if(fresh())resume()
    else{
      manual=false
      if(mode==='launch'){if(frames)reset();else resume()}
      if(!outcome)message('The live reader is reconnecting. You can still watch the recorded rehearsal.')
    }
  }
  setInterval(()=>{
    const age=Date.now()-lastLaunch
    if(locked()&&((disconnected&&Date.now()-disconnected>8000)||age>100000)){
      release=true
      outcome=['Launch feed interrupted. No final result has been confirmed.',proof?.result]
      resume()
      message(...outcome)
    }else if(locked()&&age>30000&&!proof)message('Waiting for an update from the launch desk.')
    if(mode==='explore'&&!fresh()){
      if(frames)reset()
      else {mode=null;void load()}
      if(!outcome)message('The live reader is reconnecting. Showing the recorded rehearsal.')
    }
  },3500)
  void load()
  connect('explore')
  connect('launch')
  return {
    control(action){
      if(mode!=='replay'||!frames)return
      if(action==='restart'||action==='shuffle')return reset()
      pause=action==='pause'
      if(!pause)clock=performance.now()-frames[i].dt
      clearTimeout(timer)
      draw()
    },
    download(){
      const data=mode==='launch'?proof:mode==='explore'?{...lastExplorer.state,reach:latestEvidence}:record
      if(!data)return
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
      a.download='ratbrain-'+data.runId+'.json'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),10000)
    }
  }
}
