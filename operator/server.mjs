import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { createReadStream,readFileSync,existsSync,unlinkSync,statSync } from 'node:fs'
import { join,dirname } from 'node:path'
import { Launch } from './flow.mjs'
import { connectFeed } from './feed.mjs'
import { createConnection } from '../issuer/index.mjs'

const folder=fileURLToPath(new URL('../.operator/',import.meta.url))
const files={
  '/':['../desk/dist/index.html','text/html; charset=utf-8'],
  '/mark.svg':['../public/mark.svg','image/svg+xml'],
  '/artwork.png':['../site/artwork.png','image/png'],
  '/desk.css':['../desk/dist/desk.css','text/css'],
  '/desk.js':['../desk/dist/desk.js','text/javascript'],
  '/fonts/plex.woff2':['../public/fonts/plex.woff2','font/woff2'],
  '/fonts/schibsted.woff2':['../public/fonts/schibsted.woff2','font/woff2']
}
export async function serve(desk,port=0){
  let origin
  const server=createServer(async(req,res)=>{
    const json=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
    const forbidden=()=>json(403,{error:'Local operator access only.'})
    res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; img-src 'self'; font-src 'self'; connect-src 'self'; style-src 'self'; script-src 'self'")
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    if('http://'+req.headers.host!==origin||req.headers.origin&&req.headers.origin!==origin)return forbidden()
    try{
      const path=req.url
      if(req.method==='GET'&&Object.hasOwn(files,path)){
        const [url,mime]=files[path]
        res.setHeader('Content-Type',mime)
        res.end(readFileSync(new URL(url,import.meta.url)))
        return
      }
      if(req.method==='GET'&&path==='/api/state')return json(200,desk.state)
      if(req.method==='GET'&&(path==='/film.mp4'||path==='/proof.json')){
        if(desk.state.phase!=='finalized'||desk.state.movie!=='ready'||!desk.movieFile)return forbidden()
        const video=path==='/film.mp4'
        const file=video?desk.movieFile:join(dirname(desk.movieFile),'proof.json')
        const size=statSync(file).size
        const stream=createReadStream(file)
        stream.on('error',()=>res.destroy())
        res.on('close',()=>stream.destroy())
        res.writeHead(200,{'Content-Type':video?'video/mp4':'application/json',
          'Content-Disposition':'attachment; filename="'+(video?'Ratbrain.mp4':'proof.json')+'"',
          'Content-Length':size})
        stream.pipe(res)
        return
      }
      if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-ratbrain']!=='1'||
         req.headers['content-type']!=='application/json')return forbidden()
      let text=''
      for await(const chunk of req){text+=chunk;if(text.length>2200)return forbidden()}
      const data=JSON.parse(text)
      if(!data||typeof data!=='object'||Array.isArray(data))return forbidden()
      switch(path){
        case '/api/connect':desk.connect(data.wallet);break
        case '/api/disconnect':desk.cancel(true);break
        case '/api/cancel':desk.cancel();break
        case '/api/prepare':desk.start();break
        case '/api/signed':await desk.signed(data.signedBase64);break
        default:return forbidden()
      }
      return json(200,desk.state)
    }catch(e){
      const readable=/^(Wallet address|This action|A transaction|Launch review|Approval expired)/.test(e.message)
      return json(409,{error:readable?e.message:'Action refused. Check the current launch state.'})
    }
  })
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve)})
  origin='http://127.0.0.1:'+server.address().port
  return {origin,close:()=>{server.close();server.closeAllConnections();if(!desk.blocked)desk.cancel(true)}}
}

export function consumeApproval(desk){
  const intent=join(desk.folder,'once.json')
  if(!existsSync(intent))return
  const text=readFileSync(intent,'utf8')
  unlinkSync(intent)
  const approval=JSON.parse(text)
  if(approval.action!=='authorize-one-creation'||approval.cap!==desk.state.maxLamports)throw Error('Invalid intent')
  desk.authorize(approval)
  desk.start()
}
export async function start(){
  const connection=createConnection(process.env.RAT_SOLANA_RPC||undefined)
  const exportMovie=async(dir,confirmed)=>(await import('./movie/render.mjs')).renderLaunch(dir,confirmed)
  const desk=new Launch({connection,folder,connectFeed,exportMovie,broadcast:base64=>
    connection.sendRawTransaction(Buffer.from(base64,'base64'),{skipPreflight:false,preflightCommitment:'confirmed',maxRetries:0})})
  const app=await serve(desk,4740)
  console.log('Local launch desk · '+app.origin+' · Connecting alone cannot start a launch.')
  if(desk.blocked)void desk.reconcile().catch(()=>console.error('Check the recorded signature before continuing.'))
  const timer=setInterval(()=>{
    try{consumeApproval(desk)}catch{console.error('Discarded unmatched or expired local authorization.')}
  },450)
  const close=()=>{clearInterval(timer);app.close()}
  for(const event of ['SIGINT','SIGTERM'])process.once(event,close)
  return {...app,close}
}
if(process.argv[1]===fileURLToPath(import.meta.url))await start()
