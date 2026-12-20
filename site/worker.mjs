import { DurableObject } from 'cloudflare:workers'
import { origin as publicOrigin } from './details.mjs'

// Hibernating audience sockets. The only writer is the local event publisher.
// There is no path from a spectator to the operator, browser or Solana.
export class Broadcast extends DurableObject {
  async fetch(req) {
    const publisher=new URL(req.url).pathname==='/publish'
    const browsing=new URL(req.url).searchParams.get('topic')==='explore'
    const pair=new WebSocketPair()
    if(publisher&&this.ctx.getWebSockets('source').length)return new Response('Already connected',{status:409})
    this.ctx.acceptWebSocket(pair[1],publisher&&browsing?['source','reader']: [publisher?'source':'viewer'])
    const last=this.latest||(!browsing&&await this.ctx.storage.get('ending'))
    if(!publisher&&last)pair[1].send(last)
    if(publisher)pair[1].send('ready')
    if(browsing){
      if(publisher)pair[1].send(this.ctx.getWebSockets('viewer').length?'watch':'idle')
      else for(const source of this.ctx.getWebSockets('source'))source.send('watch')
    }
    return new Response(null,{status:101,webSocket:pair[0]})
  }
  async webSocketMessage(socket, data) {
    if(!this.ctx.getTags(socket).includes('source')||typeof data!=='string'||data.length>900000){
      socket.close(1008,'Read only')
      return
    }
    const p=JSON.parse(data)
    if(p.check){socket.send('ok');return}
    if(!p.state?.runId || !['launch','explore'].includes(p.state.mode))return
    if(p.state.mode==='launch'){
      this.final??=JSON.parse((await this.ctx.storage.get('ending'))||'{}').result?.phase==='finalized'
      if(this.final){
        const old=JSON.parse(await this.ctx.storage.get('ending'))
        if(old.result?.signature===p.result?.signature)socket.send('saved')
        return
      }
    }
    // Only the isolated form image is included. Keep it for late joiners.
    if(p.state.runId!==this.runId){
      this.reach=null
      this.screen=null
      this.runId=p.state.runId
    }
    if(p.screen)this.screen=p.screen
    if(p.reach)this.reach=p.reach
    this.latest=JSON.stringify({...p,screen:this.screen,reach:this.reach})
    if(p.result&&p.state.mode==='launch'){
      await this.ctx.storage.put('ending',this.latest)
      if(p.result.phase==='finalized')this.final=true
      socket.send('saved')
    }
    for(const viewer of this.ctx.getWebSockets('viewer')){
      try{viewer.send(data)}catch{viewer.close()}
    }
  }
  webSocketClose(ws){
    ws.close()
    if(this.ctx.getTags(ws).includes('viewer')&&!this.ctx.getWebSockets('viewer').some(other=>other!==ws&&other.readyState===1)){
      // A launch publisher is waiting for the storage acknowledgement only.
      for(const source of this.ctx.getWebSockets('reader')){
        this.latest=null
        source.send('idle')
      }
    }
    if(this.ctx.getTags(ws).includes('source')){
      this.latest=null
      this.screen=null
      for(const viewer of this.ctx.getWebSockets('viewer'))viewer.send('{"offline":true}')
    }
  }
}
export default {
  async fetch(req,env){
    const url=new URL(req.url)
    const path=url.pathname
    if(req.method!=='GET'&&req.method!=='HEAD')return new Response('Read only',{status:405})
    // Older shared page links should open the canonical site. Leave existing streams and assets intact.
    if((path==='/'||path==='/index.html')&&url.hostname.endsWith('.workers.dev')&&url.origin!==publicOrigin){
      return Response.redirect(publicOrigin+'/'+url.search,308)
    }
    if(path==='/stream'||path==='/publish'){
      if(path==='/publish'){
        if(!env.PUBLISH || req.headers.get('authorization')!=='Bearer '+env.PUBLISH)return new Response('Forbidden',{status:403})
      }else if(req.headers.get('origin')!==url.origin)return new Response('Forbidden',{status:403})
      if(req.headers.get('upgrade')?.toLowerCase()!=='websocket')return new Response(null,{status:426})
      const room=url.searchParams.get('topic')==='explore'?'explore':'ratbrain'
      return env.FEED.get(env.FEED.idFromName(room)).fetch(req)
    }
    if(path.startsWith('/api/')||path==='/run.json')return new Response(null,{status:404})
    const asset=await env.ASSETS.fetch(req)
    const out=new Response(asset.body,asset)
    // Serve the reviewed HTML unchanged. The observer only permits first-party scripts.
    if(out.headers.get('Content-Type')?.startsWith('text/html')){
      out.headers.set('Cache-Control','public, no-transform, max-age=0, must-revalidate')
    }
    out.headers.set('Content-Security-Policy',"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; connect-src 'self' wss://"+url.host+"; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'")
    out.headers.set('X-Content-Type-Options','nosniff')
    out.headers.set('Referrer-Policy','no-referrer')
    if(path==='/ratbrain.json')out.headers.set('Access-Control-Allow-Origin','*')
    return out
  }
}
