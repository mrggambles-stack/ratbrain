// Standalone read-only process. No launch module or wallet is loaded.
import { runExplorer } from './index.mjs'
import { connectFeed } from '../operator/feed.mjs'
import { createServer } from 'node:http'
import { mkdirSync,writeFileSync } from 'node:fs'
const stop=new AbortController()
const path=new URL('../.operator/',import.meta.url)
mkdirSync(path,{recursive:true})
let feed,connecting=false,lastShot,lastPulse=0,lastAction=null,actions=0,web=null
const server=createServer((req,res)=>{
  if(req.method!=='GET'||req.url!=='/health'||req.headers.host!=='127.0.0.1:4741'){
    res.writeHead(404);res.end();return
  }
  res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store','Cross-Origin-Resource-Policy':'same-origin'})
  res.end(JSON.stringify({connected:Boolean(feed?.open),lastPulse,actions,web}))
})
await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(4741,'127.0.0.1',resolve)})
const close=()=>{stop.abort();server.close();feed?.close()}
for(const type of ['SIGTERM','SIGINT'])process.once(type,close)
async function connect(){
  if(connecting||feed?.open||stop.signal.aborted)return
  connecting=true
  try{
    feed=await connectFeed('explore')
    if(stop.signal.aborted)feed.close()
  }catch{console.warn('The read-only feed is reconnecting.')}
  finally{connecting=false}
}
await connect()
const watchdog=setInterval(()=>{
  if(lastPulse&&Date.now()-lastPulse>95000)close()
  void connect()
},6000)
try{
  await runExplorer({
    signal:stop.signal,
    onAction(e){
      actions++
      lastAction=e
      writeFileSync(new URL('latest-reach.json',path),JSON.stringify(e))
    },
    publish({state,screen}){
      lastPulse=Date.now()
      if(screen)lastShot=screen
      if(!state.explore)return
      web=state.explore
      if(feed?.open)feed.push(state,lastShot,lastAction)
    }
  })
}finally{clearInterval(watchdog);close()}
