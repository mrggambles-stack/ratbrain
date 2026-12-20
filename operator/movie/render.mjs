import {randomUUID} from 'node:crypto'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFileSync,writeFileSync,mkdirSync,renameSync,rmSync,existsSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import code from 'qrcode-generator'
import {outputs,readCapture,digest,checkTape} from './capture.mjs'
import {repo,uri} from '../../site/details.mjs'
import {sound} from './sound.mjs'

const root=fileURLToPath(new URL('../../',import.meta.url))
const fps=60, width=1920,height=1080
const font={Plex:'plex',Instrument:'instrument',Archivo:'archivo'}
function matrix(link){
  const q=code(0,'M')
  q.addData(link,'Byte')
  q.make()
  const rows=Array.from({length:q.getModuleCount()},(_,i)=>i)
  return rows.map(j=>rows.map(i=>q.isDark(j,i)))
}

async function stage(data){
  const js=(await build({entryPoints:[join(root,'operator/movie/screen.js')],bundle:true,write:false,format:'esm',target:'es2022'})).outputFiles[0].contents
  const html='<!doctype html><meta charset="utf-8"><style>'+Object.entries(font).map(([name,file])=>
    '@font-face{font-family:'+name+';src:url(/'+file+'.woff2)}').join('')+
    'body{margin:0;background:#080b10}#rat{width:866px;height:589px;position:absolute;left:-2000px;top:0}</style>'+
    '<canvas width="1920" height="1080"></canvas><div id="rat"></div><script type="module" src="/film.js"></script>'
  const responses=new Map([['/',['text/html',html]],['/film.js',['application/javascript',Buffer.from(js)]],
    ['/film',['application/json',JSON.stringify(data)]],['/mark.svg',['image/svg+xml',readFileSync(join(root,'public/mark.svg'))]]])
  for(const f of Object.values(font))responses.set('/'+f+'.woff2',['font/woff2',readFileSync(join(root,'public/fonts/'+f+'.woff2'))])
  const browser=await chromium.launch({channel:process.env.RAT_BROWSER||'chrome',chromiumSandbox:true})
  try{
    const page=await browser.newPage({offline:true,viewport:{width,height},serviceWorkers:'block',reducedMotion:'no-preference'})
    await page.route('**/*',r=>{
      const url=new URL(r.request().url())
      const entry=url.origin==='https://film.invalid'&&responses.get(url.pathname)
      return entry?r.fulfill({contentType:entry[0],body:entry[1]}):r.abort()
    })
    page.on('pageerror',e=>console.error('Renderer:',e.message.slice(0,120)))
    await page.goto('https://film.invalid/')
    await page.waitForFunction(()=>!!window.paint,null,{timeout:20000})
    return {browser,paint:async ms=>Buffer.from(await page.evaluate(t=>window.paint(t),ms),'base64')}
  }catch(err){await browser.close();throw err}
}

export async function renderRehearsal({preview=false}={}){
  const folder=join(outputs,'rehearsal')
  const ref=JSON.parse(readFileSync(join(folder,'rehearsal.json')))
  const tape=readCapture(folder,ref)
  assert.ok(!tape.record.mode&&tape.record.receipt?.submitted===false&&tape.record.receipt.signatures===0)
  return render(folder,tape,null,preview)
}

export function launchProof(tape,attempt,confirmation){
  assert.ok(confirmation?.confirmed&&Number.isSafeInteger(confirmation.slot)&&confirmation.slot>0)
  assert.ok(tape.record.mode==='launch'&&attempt.uri===uri)
  assert.deepEqual(attempt.record,tape.record)
  const {signature,wallet,mint}=attempt
  for(const k of ['signature','mint','wallet','uri'])assert.equal(attempt[k],confirmation[k])
  assert.match(signature,/^[1-9A-HJ-NP-Za-km-z]{64,88}$/)
  for(const k of [wallet,mint])assert.match(k,/^[1-9A-HJ-NP-Za-km-z]{32,44}$/)
  return {signature,wallet,mint,uri,phase:'finalized',slot:confirmation.slot}
}

export async function renderLaunch(folder,confirmation){
  const attempt=JSON.parse(readFileSync(join(folder,'attempt.json')))
  const tape=readCapture(folder,attempt.captureRef)
  const result=launchProof(tape,attempt,confirmation)
  const destination=join(outputs,'launch')
  return render(destination,tape,result,false)
}

async function render(folder,tape,result,preview){
  const stats=checkTape(tape)
  const proof=result?{...tape.record,result}:tape.record
  const bytes=JSON.stringify(proof),hash=digest(bytes)
  const link=result?'https://explorer.solana.com/tx/'+result.signature:repo+'#check-it-yourself'
  const end=Math.ceil((tape.frames.at(-1).ms+980)/100)*100
  const frames=Math.round((end/1000+(result?10:7))*fps)
  const video=join(folder,'Ratbrain.mp4'),receipt=join(folder,'proof.json'),sum=join(folder,'SHA256SUMS.txt')
  mkdirSync(folder,{recursive:true})
  if(result&&existsSync(sum)&&existsSync(video)&&existsSync(receipt)
    &&digest(readFileSync(receipt))===hash&&readFileSync(sum,'utf8').startsWith(digest(readFileSync(video))+'  Ratbrain.mp4'))return video
  const {browser,paint}=await stage({frames:tape.frames,screens:tape.screens,stats,proof,hash,end,qr:matrix(link)})
  const tmp=join(folder,randomUUID()),soundFile=tmp+'.pcm',movie=tmp+'.mp4'
  let proc
  try{
    if(preview){
      for(const [i,t] of [1110,2670,9070,14350,end-1330,end+740].entries())writeFileSync(join(folder,'frame-'+i+'.jpg'),await paint(t))
      return
    }
    writeFileSync(receipt,bytes)
    writeFileSync(soundFile,sound(tape.frames,frames/fps,end/1000))
    const args=['-hide_banner','-v','error','-nostdin','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
      '-f','s16le','-ar','48000','-ac','1','-i',soundFile,'-c:v','libx264','-threads','4','-preset','fast','-crf','15',
      '-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
      '-af','loudnorm=I=-14:TP=-1.8:LRA=10','-c:a','aac','-ac','2','-ar','48000','-b:a','224k','-movflags','+faststart',
      '-metadata','title=Ratbrain | '+(result?'Solana launch':'Offline rehearsal'),'-metadata','comment=Proof SHA-256 '+hash+' '+link,movie]
    proc=spawn('ffmpeg',args,{windowsHide:true,stdio:['pipe','ignore','inherit']})
    const done=once(proc,'close').then(([status])=>status,()=>-1)
    proc.stdin.on('error',()=>{})
    const endFrame=await paint(end+600)
    for(let n=0;n<frames;n++){
      const ms=n*1000/fps
      const jpg=ms>=end+550?endFrame:await paint(ms)
      if(proc.stdin.destroyed)throw Error('Encoder stopped')
      if(!proc.stdin.write(jpg))await new Promise((resolve,reject)=>{
        const ok=()=>{proc.stdin.off('close',fail);resolve()}
        const fail=()=>{proc.stdin.off('drain',ok);reject(Error('Encoder closed'))}
        proc.stdin.once('drain',ok);proc.stdin.once('close',fail)
      })
      if(n%360===0)console.log('Recording',n,'/',frames)
    }
    proc.stdin.end()
    assert.equal(await done,0,'Encoding failed')
    const streams=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',movie],{windowsHide:true})).streams
    const v=streams.find(s=>s.codec_type==='video')
    assert.ok(v?.codec_name==='h264'&&v.width===width&&v.height===height&&v.r_frame_rate===fps+'/1'&&Number(v.nb_frames)===frames)
    assert.ok(streams.some(s=>s.codec_name==='aac'))
    writeFileSync(join(folder,'Evidence.jpg'),endFrame)
    renameSync(movie,video)
    writeFileSync(sum,digest(readFileSync(video))+'  Ratbrain.mp4\n'+hash+'  proof.json\n')
    console.log('Film ready',video)
    return video
  }finally{
    if(proc&&proc.exitCode===null)proc.kill()
    await browser.close()
    for(const file of [soundFile,movie])rmSync(file,{force:true})
  }
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  await renderRehearsal({preview:process.argv.includes('--preview')})
}
