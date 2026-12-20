import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdtempSync,readFileSync,writeFileSync,mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Launch } from '../flow.mjs'
import { consumeApproval,serve } from '../server.mjs'
import { fakeConnection } from '../../issuer/test/network.mjs'
import { verifyRun } from '../../tools/verify.mjs'
import { metadata, uri } from '../../site/details.mjs'
import { readCapture,checkTape,digest } from '../movie/capture.mjs'
import { launchProof } from '../movie/render.mjs'
const {Keypair,VersionedTransaction}=createRequire(new URL('../../issuer/package.json',import.meta.url))('@solana/web3.js')
const wallet=Keypair.generate(),address=wallet.publicKey.toBase58()
const folder=mkdtempSync(join(tmpdir(),'ratbrain-test-'))
const connection=fakeConnection()
let sends=0,signs=0,finish,frame,checks=0
let movies=0
const config={connection,folder,fast:true,poll:10,tries:2,
  exportMovie:async(dir,confirmed)=>{
    const attempt=JSON.parse(readFileSync(join(dir,'attempt.json')))
    assert.throws(()=>readCapture(dir,{...attempt.captureRef,hash:'wrong'}))
    const tape=readCapture(dir,attempt.captureRef)
    const result=launchProof(tape,attempt,confirmed)
    assert.deepEqual(result,finish.result)
    assert.equal(digest(JSON.stringify({...tape.record,result})),digest(JSON.stringify({...finish.proof,result:finish.result})))
    assert.throws(()=>launchProof(tape,attempt,{...confirmed,confirmed:false}))
    assert.throws(()=>launchProof(tape,attempt,{...confirmed,mint:'wrong'}))
    tape.frames.at(-1).x=0
    assert.throws(()=>checkTape(tape))
    // Stub only the encoder here. Never issue a finalized video from a test mint.
    movies++
    const file=join(dir,'test-only.mp4')
    writeFileSync(file,'mock film')
    writeFileSync(join(dir,'proof.json'),'test only')
    return file
  },
  validate:async()=>{checks++},
  connectFeed:async()=>({push(s){frame=s},finish(s,result,proof){finish={result,proof}},close(){}}),
  broadcast:async b=>{
    assert.equal(frame.clicks,6)
    assert.equal(frame.steps.at(-1),'Launch')
    const record=JSON.parse(readFileSync(join(folder,'attempt.json')))
    assert.equal(verifyRun(record.record).clicks,6)
    assert.equal(++sends,1)
    connection.recordFinalized(b)
    throw Error('Test transport dropped the send acknowledgment')
  }}
const desk=new Launch(config)
const app=await serve(desk)
const chrome=await chromium.launch({channel:'chrome',chromiumSandbox:true})
const errors=[]
try{
  const page=await chrome.newPage({viewport:{width:1280,height:930}})
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(40000)
  await page.route('**/*',r=>new URL(r.request().url()).origin===app.origin?r.continue():r.abort())
  await page.exposeFunction('signInTest',bytes=>{
    const tx=VersionedTransaction.deserialize(Uint8Array.from(bytes))
    assert.equal(desk.state.phase,'review')
    assert.equal(desk.state.review.uri,uri)
    assert.equal(tx.message.compiledInstructions.length,1)
    const data=Buffer.from(tx.message.compiledInstructions[0].data)
    let offset=8
    for(const value of [metadata.name,metadata.symbol,uri]){
      const length=data.readUInt32LE(offset)
      offset+=4
      assert.equal(data.toString('utf8',offset,offset+length),value)
      offset+=length
    }
    assert.equal(frame.clicks,5)
    assert.equal(sends,0)
    signs++
    tx.sign([wallet])
    return [...tx.serialize()]
  })
  await page.addInitScript(({address,bytes})=>{
    const feat='solana:signTransaction',chains=['solana:mainnet']
    const account={address,chains,publicKey:Uint8Array.from(bytes),features:[feat]}
    const wallet={name:'Local test wallet',version:'1.0.0',chains,accounts:[],features:{
      'standard:connect':{connect:async()=>({accounts:wallet.accounts=[account]})},
      'standard:events':{on(){return ()=>{}}},
      [feat]:{supportedTransactionVersions:[0,'legacy'],signTransaction:async({transaction})=>
        [{signedTransaction:Uint8Array.from(await window.signInTest([...transaction]))}]}
    }}
    addEventListener('wallet-standard:app-ready',event=>event.detail.register(wallet))
  },{address,bytes:[...wallet.publicKey.toBytes()]})
  await page.goto(app.origin)
  for(const path of ['/film.mp4','/proof.json'])assert.equal((await fetch(app.origin+path)).status,403)
  await page.locator('#watch[href]').waitFor()
  assert.equal(await page.locator('#watch').getAttribute('href'),metadata.website)
  assert.equal(await page.locator('#uri').getAttribute('href'),uri)
  await page.getByRole('button',{name:'Connect wallet'}).click()
  await page.getByRole('button',{name:'Local test wallet'}).click()
  await page.getByText('Wallet connected',{exact:true}).waitFor()
  assert.equal(desk.state.phase,'connected')
  assert.equal(signs,0)
  assert.equal(sends,0)
  assert.equal((await fetch(app.origin+'/api/prepare',{method:'POST'})).status,403)
  assert.equal((await fetch(app.origin+'/api/authorize',{method:'POST',headers:{origin:app.origin,'x-ratbrain':'1','content-type':'application/json'},body:'{}'})).status,403)
  await page.evaluate(()=>fetch('/api/prepare',{method:'POST',headers:{'x-ratbrain':'1','content-type':'application/json'},body:'{}'}).then(r=>{if(r.status!==409)throw Error('Unapproved prepare')}))
  const approve=()=>{
    writeFileSync(join(folder,'once.json'),JSON.stringify({action:'authorize-one-creation',wallet:address,session:desk.state.session,cap:20000000,expiresAt:Date.now()+15000}))
    consumeApproval(desk)
  }
  approve()
  await page.getByRole('button',{name:'Sign with wallet'}).waitFor()
  assert.equal(sends,0)
  await page.getByRole('button',{name:'Cancel',exact:true}).click()
  await page.getByText('Wallet connected',{exact:true}).waitFor()
  await desk.task
  assert.equal(sends,0)
  assert.equal(signs,0)
  assert.equal(movies,0)
  approve()
  await page.getByRole('button',{name:'Sign with wallet'}).waitFor()
  mkdirSync('.work',{recursive:true})
  await page.screenshot({path:'.work/mock-review.png',fullPage:true})
  await page.getByRole('button',{name:'Sign with wallet'}).click()
  await desk.task
  assert.equal(desk.state.phase,'finalized')
  assert.equal(desk.state.movie,'ready')
  assert.equal(movies,1)
  for(const [path,body] of [['/film.mp4','mock film'],['/proof.json','test only']]){
    const download=await fetch(app.origin+path)
    assert.match(download.headers.get('content-disposition'),/^attachment/)
    assert.equal(await download.text(),body)
    assert.equal((await fetch(app.origin+path,{headers:{origin:'https://ratbrain.dev'}})).status,403)
  }
  await page.getByText('Launch recording ready.').waitFor()
  const link=page.getByRole('link',{name:'Download 1080p video'})
  await link.focus()
  const download=page.waitForEvent('download')
  await page.keyboard.press('Enter')
  assert.equal((await download).suggestedFilename(),'Ratbrain.mp4')
  for(const width of [1280,390,320]){
    await page.setViewportSize({width,height:880})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    assert.ok(await page.getByText('Download proof (JSON)').isVisible())
  }
  await page.getByText('Launch finalized',{exact:true}).waitFor()
  assert.equal(signs,1)
  assert.equal(sends,1)
  assert.equal(checks,3)
  assert.equal(finish.result.phase,'finalized')
  assert.equal(verifyRun(finish.proof).clicks,6)
  assert.throws(()=>desk.start())
  assert.throws(()=>desk.cancel())
  const restart=new Launch(config)
  assert.equal(restart.state.phase,'uncertain')
  assert.equal(restart.latest.clicks,6)
  finish=null
  await restart.reconcile()
  assert.equal(restart.state.movie,'ready')
  assert.equal(movies,2)
  assert.equal(restart.state.phase,'finalized')
  assert.equal(finish.result.phase,'finalized')
  assert.throws(()=>restart.connect(address))
  assert.equal(sends,1)
  assert.deepEqual(errors,[])
  console.log('PASS offline end to end. Six trusted clicks, one test wallet approval, one simulated send, verified test mint, no repeat after restart.')
}finally{await chrome.close();app.close()}
