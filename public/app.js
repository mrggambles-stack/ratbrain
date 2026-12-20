import {initUI} from './ui.js'
import {mountRat} from './rat/view.js'
import {observer} from './observer.js'
import {mountNetwork} from './network.js'
import {specimen} from './specimen.js'

const updateNetwork=mountNetwork(document.getElementById('neural'))
try{specimen(document.getElementById('specimen'))}catch{document.getElementById('specimen').classList.add('still')}

const stage=document.getElementById('desktop')
const monitor=new Image()
monitor.alt='Live view of the isolated token form in Chrome'
monitor.className='screen'
const pointer=document.createElement('div')
pointer.className='rat-pointer'
pointer.setAttribute('aria-hidden','true')
pointer.innerHTML='<svg viewBox="0 0 32 36" width="100%" height="100%" fill="#97eaff" stroke="#0c222e" stroke-linejoin="round" stroke-width="1.8"><path d="M2 2v27l7-7 5 11 5-2-5-11h11Z"/></svg>'
stage.append(monitor,pointer)
let state, last, current, received=0, renderPending=false, animal
const control=async action=>{
  if(watch)return watch.control(action)
  try{
    const r=await fetch('/'+action,{method:'POST',headers:{'X-Ratbrain':'1'}})
    if(!r.ok)throw Error()
  }catch{draw({...state,phase:'error',error:'Couldn’t reach the local experiment.'})}
}
const draw=initUI({onRestart:()=>control('restart'),onShuffle:()=>control('shuffle'),onPause:()=>control(state?.phase==='paused'?'resume':'pause'),onExport:()=>watch ? watch.download() : location.assign('/run.json')})
try{animal=mountRat(document.querySelector('#rat-view'))}catch{
  const el=document.querySelector('#rat-view')
  el.className='gpu-error'
  el.textContent='3D view needs WebGL 2. Check hardware acceleration in Chrome.'
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const blend=(a,b,u)=>a+(b-a)*u
const triple=(a,b,u)=>[blend(a[0],b[0],u),blend(a[1],b[1],u),blend(a[2],b[2],u)]
function next(){
  if(!renderPending){renderPending=true;requestAnimationFrame(render)}
}
function render(now){
  renderPending=false
  if(!current)return
  const u=last&&!reduced.matches?Math.max(0,Math.min(1,(now-received)/40)):1
  let pose=current
  if(u<1){
    pose={...current,joints:{},t:blend(last.t,current.t,u),x:blend(last.x,current.x,u),y:blend(last.y,current.y,u)}
    for(const key in current.joints)pose.joints[key]=triple(last.joints[key],current.joints[key],u)
    for(const key of ['nose','skullX'])pose[key]=triple(last[key],current[key],u)
  }
  if(stage.offsetWidth){
    animal?.update(pose)
    pointer.style.left=100*pose.x+'%'
    pointer.style.top=100*pose.y+'%'
  }
  if(u<1)next()
}
window.addEventListener('hashchange',next)
function renderData(s){
  if(s.screen&&s.screen!==state?.screen)monitor.src='data:image/png;base64,'+s.screen
  if(s.pose){
    const same=state&&s.step===state.step&&s.attempt===state.attempt&&s.runId===state.runId
    last=same?current:null
    current={...s.pose,x:s.x,y:s.y,t:s.t}
    received=performance.now()
    if(same && s.clicks>state.clicks && !reduced.matches) pointer.animate([{scale:1},{scale:.7},{scale:1}],{duration:220,easing:'ease-out'})
    next()
  }
  if(s.phase==='loading')monitor.removeAttribute('src')
  pointer.hidden=!s.pose||s.phase==='complete'
  updateNetwork(s)
  if(!document.documentElement.hasAttribute('data-spectator'))document.getElementById('source-state').textContent='Local rehearsal'
  draw(s)
  state=s
}
const watch=document.documentElement.hasAttribute('data-spectator')?observer(renderData):null
if(!watch){
  const feed=new EventSource('/events')
  feed.onmessage=e=>renderData(JSON.parse(e.data))
  feed.onerror=()=>{draw({...state,phase:'error',error:'Local connection interrupted. Reconnecting…'})}
}
