// Recover from an exited renderer or a stalled article request.
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'
import { existsSync } from 'node:fs'
const local=new URL('../.operator/',import.meta.url)
const stopped=()=>existsSync(new URL('stop-reader',local))
let closing=false,child
for(const type of ['SIGTERM','SIGINT'])process.once(type,()=>{closing=true;child?.kill()})
async function health(){
  try{
    const r=await fetch('http://127.0.0.1:4741/health',{signal:AbortSignal.timeout(1800)})
    return r.ok&&await r.json()
  }catch{return null}
}
if(await health())process.exit(0)
while(!closing&&!stopped()){
  const started=Date.now()
  child=spawn(process.execPath,[fileURLToPath(new URL('publish.mjs',import.meta.url))],{windowsHide:true,stdio:'inherit'})
  const timer=setInterval(async()=>{
    if(stopped()){closing=true;child.kill();return}
    if(Date.now()-started<90000)return
    const check=await health()
    if(!check||Date.now()-check.lastPulse>105000)child.kill()
  },10000)
  await new Promise(resolve=>child.once('exit',resolve))
  clearInterval(timer)
  if(closing||stopped()||await health())break
  await wait(7000)
}
