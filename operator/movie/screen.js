import {mountRat} from '../../public/rat/view.js'

const canvas=document.querySelector('canvas'),c=canvas.getContext('2d',{alpha:false})
const host=document.getElementById('rat')
const data=await (await fetch('/film')).json()
const {frames,screens,stats,end,hash,qr,proof}=data
const live=proof.mode==='launch'
const result=proof.result, accent='#91e6fe',chalk='#e9f2f9',muted='#a3b1bf',paper='#080b10',line='#31414e',ok='#79e4b6'
const paths=['Name','Ticker','Description','Artwork','Review',live?'Launch':'Rehearse']
const load=async src=>{const im=new Image();im.src=src;await im.decode();return im}
const images=await Promise.all(screens.map(x=>load('data:image/png;base64,'+x)))
const logo=await load('/mark.svg')
await Promise.all(['Plex','Archivo','Instrument','Italic'].map(f=>document.fonts.load('60px '+f)))
const model=mountRat(host)
const mix=(x,y,t)=>x+(y-x)*t
const cut=x=>Math.max(0,Math.min(1,x))
const ease=x=>1-(1-cut(x))**4
const TAU=2*Math.PI
const pointer=new Path2D('M0 0L4 43L14 33L23 51L31 47L22 29L37 28Z')
const box=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h)}
function text(value,x,y,size,font='Plex',color=chalk,align='left',spacing=0,limit=1870){
  c.font=size+'px '+font
  c.textAlign=align
  c.letterSpacing=spacing+'px'
  c.fillStyle=color
  const w=c.measureText(value).width
  if(w>limit)throw Error('Line too wide: '+String(value).slice(0,12))
  c.fillText(value,x,y)
}
function dot(x,y,r,col,width=0){
  c.beginPath();c.arc(x,y,r,0,TAU)
  if(width){c.lineWidth=width;c.strokeStyle=col;c.stroke()}
  else{c.fillStyle=col;c.fill()}
}
function group(fn){c.save();fn();c.restore()}
function frame(x,y,w,h,fn){
  group(()=>{c.beginPath();c.roundRect(x,y,w,h,14);c.clip();fn()})
  c.beginPath();c.roundRect(x,y,w,h,14);c.strokeStyle=line;c.lineWidth=2;c.stroke()
}
function header(){
  c.drawImage(logo,78,44,79,69)
  text('RATBRAIN',182,102,65,'Instrument',chalk,'left',-1.9)
  text(live?'SOLANA   /   LAUNCH RECORD':'OFFLINE   /   REHEARSAL',1840,92,25,'Plex',accent,'right',1.8)
  box(80,146,1760,2,line)
}
function select(ms){
  let lo=0,hi=frames.length
  while(lo+1<hi){const m=(lo+hi)>>1;if(frames[m].ms<=ms)lo=m;else hi=m}
  const a=frames[lo],b=frames[lo+1]
  // Interpolate only between adjacent measured poses in one uninterrupted reach.
  if(!b||a.attempt!==b.attempt||a.step!==b.step||a.t===b.t||b.ms-a.ms>140)return a
  const t=cut((ms-a.ms)/Math.max(1,b.ms-a.ms))
  const vec=(u,v)=>u.map((k,i)=>mix(k,v[i],t))
  const joints=Object.fromEntries(Object.entries(a.pose.joints).map(([k,v])=>[k,vec(v,b.pose.joints[k])]))
  return {...a,t:mix(a.t,b.t,t),x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),
    pose:{...a.pose,joints,skullX:vec(a.pose.skullX,b.pose.skullX),speed:mix(a.pose.speed,b.pose.speed,t)}}
}
const clicks=frames.filter((f,i)=>f.hold===1&&frames[i-1]?.hold!==1)
const missed=frames.filter((f,i)=>f.attempt>1&&frames[i-1]?.attempt!==f.attempt)
function experiment(ms){
  const f=select(ms),sx=974,sy=190,w=866,h=w*340/500
  const since=ms-clicks[f.step]?.ms
  const pending=live&&f.step===4&&f.clicks===5
  const retry=missed.some(x=>ms>=x.ms&&ms<x.ms+1500)
  const state=f.clicks===6?'Six clicks recorded':pending?'Wallet review':retry?'Trying again':f.hold>=1?'Click registered':f.hold>0?'Holding steady':'Approaching target'
  frame(80,sy,w,h,()=>{
    model.update({...f.pose,t:f.t})
    c.drawImage(host.firstChild,80,sy,w,h)
    box(104,215,194,48,paper)
    text('SCAMPER',201,248,23,'Plex',accent,'center',2)
  })
  frame(sx,sy,w,h,()=>{
    c.drawImage(images[f.screen],sx,sy,w,h)
    const x=sx+f.x*w,y=sy+f.y*h
    dot(x,y,35,accent+'50',3)
    if(f.hold>0){
      c.beginPath();c.arc(x,y,35,-Math.PI/2,TAU*(f.hold-.25))
      c.strokeStyle=f.hold>=1?ok:accent;c.lineWidth=6;c.stroke()
    }
    if(since>=0&&since<470){
      c.globalAlpha=1-since/470;dot(x,y,40+55*ease(since/470),ok,4);c.globalAlpha=1
    }
    c.translate(x,y)
    const size=1-.15*Math.sin(Math.PI*cut(since/210))
    c.scale(Number.isNaN(size)?1:size,Number.isNaN(size)?1:size)
    c.lineWidth=5;c.strokeStyle=paper;c.stroke(pointer);c.fillStyle=chalk;c.fill(pointer)
  })
  text(state,80,863,61,'Instrument',chalk,'left',-1.2,690)
  text('SIM   '+f.t.toFixed(2)+' s',895,853,25,'Plex',muted,'right')
  text('HOLD',974,851,25,'Plex',muted,'left',1)
  box(1078,836,516,9,line)
  box(1078,836,516*f.hold,9,f.hold===1?ok:accent)
  text(f.hold.toFixed(2)+' / 1 s',1840,853,29,'Plex',f.hold===1?ok:accent,'right')
  paths.forEach((name,i)=>{
    const x=80+i*296
    const color=i<f.clicks?ok:i===f.step?accent:muted
    box(x,913,280,4,i<=f.step?color:line)
    text('0'+(i+1),x,974,24,'Plex',color)
    text(name,x+55,975,30,'Archivo',i<=f.step?chalk:muted)
    if(i<f.clicks)dot(x+259,965,7,ok)
  })
}
function evidence(t){
  const q=ease(t/500)
  text(live?'Finalized on Solana.':'Rehearsal complete.',80,316+(1-q)*50,130,'Instrument',chalk,'left',-3,1370)
  text(live?'Ratbrain   /   RATBRAIN   /   Slot '+result.slot:'Six clicks verified. No transaction was sent.',84,394,40,'Archivo',accent,'left',0,1280)
  if(live){
    text('MINT ADDRESS',84,492,24,'Plex',muted,'left',1.7)
    text(result.mint,84,552,39,'Plex',chalk,'left',0,1250)
    text('TRANSACTION SIGNATURE',84,642,24,'Plex',muted,'left',1.7)
    text(result.signature.slice(0,44),84,701,37,'Plex',chalk,'left',0,1250)
    text(result.signature.slice(44),84,750,37,'Plex',chalk,'left',0,1250)
  }else{
    text('RUN ID',84,494,25,'Plex',muted,'left',1.7)
    text(proof.runId,84,553,40,'Plex',chalk)
    text('FINAL HOLD',84,652,25,'Plex',muted,'left',1.7)
    text(stats.held+' consecutive samples at 100 Hz',84,725,49,'Archivo',chalk)
  }
  const module=Math.floor(406/(qr.length+8))
  const width=module*(qr.length+8),x=Math.round(1612-width/2),y=Math.round(476-width/2)
  box(x,y,width,width,'#ffffff')
  qr.forEach((row,j)=>row.forEach((v,i)=>{if(v)box(x+(4+i)*module,y+(4+j)*module,module,module,paper)}))
  text(live?'Scan for transaction':'How to verify',1612,741,34,'Archivo',accent,'center')
  box(80,812,1760,2,line)
  text('PROOF.JSON   /   SHA-256',84,889,25,'Plex',muted,'left',1.2)
  text('ratbrain.dev',1837,889,29,'Plex',accent,'right')
  text(hash,83,968,38,'Plex',chalk,'left',.65,1750)
}
window.paint=ms=>{
  box(0,0,1920,1080,paper)
  header()
  if(ms<end)experiment(ms)
  else evidence(ms-end)
  return canvas.toDataURL('image/jpeg',.974).split(',')[1]
}
