import { createServer } from 'node:http'
import { readFileSync,existsSync,readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join,extname } from 'node:path'
import { zipSync } from 'fflate'
import { Experiment } from './computer/run.mjs'
const dir=fileURLToPath(new URL('./',import.meta.url))

// Only named public directories and audited source files are downloadable.
function list(root,path=''){
  const abs=join(root,path)
  return readdirSync(abs,{withFileTypes:true}).flatMap(e=>{
    if(e.name.startsWith('.')||e.name==='node_modules'||e.name==='__pycache__'||e.name==='dist')return []
    const key=(path?path+'/':'')+e.name
    return e.isDirectory()?list(root,key):e.isFile()?[key]:[]
  })
}
const sources=()=>{
  const files={}
  const top=['.gitignore','.gitattributes','README.md','LICENSE','NOTICE.md','server.mjs','package.json','package-lock.json','Start Ratbrain.cmd','docs/experiment.png','solana/.gitignore']
  top.push('docs/reach.gif','site/artwork.png','site/replay.bin','issuer/.npmrc','desk/.gitignore','Open Launch Desk.cmd','Start Explorer.cmd')
  for(const sub of ['public','computer','simulation','solana','tests','tools','docs','site','issuer','operator','desk','explore']){
    if(existsSync(join(dir,sub)))top.push(...list(dir,sub).filter(key=>/\.(m?js|cjs|json|html|css|txt|md|py|npz|xml|svg|woff2|ps1)$|LICENSE-SCAMPER$/.test(key)))
  }
  for(const key of top)if(existsSync(join(dir,key)))files['ratbrain/'+key]=readFileSync(join(dir,key))
  return zipSync(files,{level:0})
}
const publicFiles = new Map(list(join(dir,'public')).map(k=>['/'+k,join(dir,'public',k)]))
for(const k of ['three.module.js','three.core.js']) publicFiles.set('/vendor/'+k,join(dir,'node_modules','three','build',k))
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.woff2':'font/woff2'}
export async function localServer(port=4737,{fast=false}={}){
  const clients=new Map()
  let exp,retire,origin
  function send(res,s){
    if(res.writableEnded||res.writableLength>1000000)return
    const changed=clients.get(res)!==exp.image
    if(changed)clients.set(res,exp.image)
    res.write('data: '+JSON.stringify(changed?{...s,screen:exp.image}:s)+'\n\n')
  }
  function publish(state){for(const res of clients.keys())send(res,state)}
  const server=createServer((req,res)=>{
    const p=req.url
    const finish=(code,body)=>{res.statusCode=code;res.end(body)}
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; object-src 'none'; connect-src 'self'; frame-ancestors 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'")
    if('http://'+req.headers.host!==origin||(req.headers.origin&&req.headers.origin!==origin))return finish(403,'Local only')
    try{
      if(req.method==='POST'&&['/pause','/resume','/restart','/shuffle'].includes(p)){
        if(req.headers.origin!==origin||req.headers['x-ratbrain']!=='1')return finish(403,'Local controls only')
        if(!exp || !clients.size)return finish(409,'Open the experiment first')
        exp.control(p.slice(1))
        if(p==='/restart'||p==='/shuffle')void exp.run()
        return finish(204)
      }
      if(req.method!=='GET')return finish(405)
      if(p==='/events'){
        res.writeHead(200,{'Content-Type':'text/event-stream','Connection':'keep-alive'})
        clearTimeout(retire)
        const fresh=!exp
        if(fresh)exp=new Experiment({publish,fast})
        clients.set(res,null)
        send(res,exp.state)
        if(fresh)void exp.run()
        res.on('close',()=>{
          clients.delete(res)
          if(!clients.size)retire=setTimeout(()=>{
            const old=exp
            exp=null
            void old?.close()
          },15000)
        })
        return
      }
      if(p==='/run.json'){
        if(!exp)return finish(404,'No session')
        res.setHeader('Content-Type','application/json')
        res.setHeader('Content-Disposition','attachment; filename="ratbrain-'+exp.state.runId+'.json"')
        return finish(200,JSON.stringify(exp.export()))
      }
      if(p==='/source.zip'){
        res.setHeader('Content-Type','application/zip')
        res.setHeader('Content-Disposition','attachment; filename="ratbrain-source.zip"')
        return finish(200,sources())
      }
      const path=publicFiles.get(p==='/'?'/index.html':p)
      if(!path)return finish(404,'Not found')
      res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream')
      finish(200,readFileSync(path))
    }catch(e){console.error(e);finish(500,'Local service error')}
  })
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve)})
  origin='http://127.0.0.1:'+server.address().port
  return {origin,async close(){
    server.close()
    for(const res of clients.keys())res.end()
    server.closeAllConnections()
    clearTimeout(retire)
    const old=exp;exp=null
    await old?.close()
  }}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const server=await localServer(+(process.env.PORT||4737))
  console.log('Ratbrain · open '+server.origin+' · offline rehearsal')
  for(const event of ['SIGTERM','SIGINT'])process.once(event,async()=>{await server.close();process.exit(0)})
}
