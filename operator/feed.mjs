import { readFileSync } from 'node:fs'
import { WebSocket } from 'ws'
import { origin } from '../site/details.mjs'
import { once } from 'node:events'
export async function connectFeed(topic='launch'){
  const key=readFileSync(new URL('../.operator/publisher',import.meta.url),'utf8').trim()
  const socket=new WebSocket(origin.replace('https:','wss:')+'/publish?topic='+topic,{
    handshakeTimeout:10000,headers:{authorization:'Bearer '+key}})
  socket.on('error',()=>{})
  let watching=topic!=='explore',last=0,lastImage,lastReach
  let skipped=[]
  socket.on('message',data=>{
    if(String(data)==='watch'){watching=true;lastImage=null}
    if(String(data)==='idle'&&topic==='explore')watching=false
  })
  try{
    const [ack]=await once(socket,'message',{signal:AbortSignal.timeout(12000)})
    if(String(ack)!=='ready')throw Error()
  }catch{socket.terminate();throw Error('The live feed is unavailable. Try again later.')}
  let image
  function frame(s){
    const {phase,mode,runId,t,step,clicks,attempt,steps,events,x,y,speed,height,hold,activations,pose,explore}=s
    return {phase,mode,runId,t,step,clicks,attempt,steps,events:events.slice(-45),x,y,speed,height,hold,activations,pose,explore}
  }
  return {
    get open(){return socket.readyState===WebSocket.OPEN},
    push(s,screen,reach){
      if(!this.open||socket.bufferedAmount>500000)return
      if(screen)image=screen
      if(!watching)return
      const changed=image!==lastImage
      if(topic==='explore'&&!changed&&reach===lastReach&&Date.now()-last<65){
        if(s.activations?.length)skipped.push({tick:Math.round(s.t*25),data:s.activations})
        return
      }
      last=Date.now()
      lastImage=image
      socket.send(JSON.stringify({state:{...frame(s),samples:skipped},screen:changed?image:undefined,reach:reach!==lastReach?reach:undefined}))
      skipped=[]
      lastReach=reach
    },
    async finish(s,result,proof,capture){
      if(!this.open||!s)return false
      try{
        const ack=once(socket,'message',{signal:AbortSignal.timeout(4200)})
        socket.send(JSON.stringify({state:frame(s),screen:capture||image,result,proof}))
        return String((await ack)[0])==='saved'
      }catch{return false}
    },
    close(){socket.close()}
  }
}
