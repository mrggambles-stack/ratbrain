import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'

// All requests are intercepted. This page receives only an unspendable test identifier,
// a test-only Wallet Standard object and short byte patterns in place of transactions.
const address = '1'.repeat(32)
const root = 'http://127.0.0.1:4740'
const files = {
  '/':['dist/index.html','text/html'], '/desk.css':['dist/desk.css','text/css'],
  '/desk.js':['dist/desk.js','application/javascript'], '/mark.svg':['../public/mark.svg','image/svg+xml'],
  '/artwork.png':['../public/mark.svg','image/svg+xml'], '/fonts/plex.woff2':['../public/fonts/plex.woff2','font/woff2'],
  '/fonts/schibsted.woff2':['../public/fonts/schibsted.woff2','font/woff2']
}
function walletStub(address) {
  const chain='solana:mainnet'
  const feature='solana:signTransaction'
  const account={address, publicKey:new Uint8Array(32),chains:[chain],features:[feature]}
  let notify
  const wallet={
    name:'Test wallet', version:'1.0.0', chains:[chain],accounts:[],
    features:{
      'standard:connect':{connect:async ()=>{
        window.connects++
        wallet.accounts=[account]
        if (window.multi) wallet.accounts.push({...account,address:'2'.repeat(44)})
        return {accounts:wallet.accounts}
      }},
      'standard:events':{on(name,cb){notify=cb;return ()=>{notify=undefined}}},
      [feature]:{supportedTransactionVersions:[0,'legacy'],signTransaction:async input=>{
        window.signs.push([input.account.address,input.chain,[...input.transaction]])
        if(window.decline) throw new Error('Declined')
        if(window.wait) await new Promise(resolve=>{window.finish=resolve})
        return [{signedTransaction:Uint8Array.of(1,2,3,4)}]
      }}
    }
  }
  window.drop=()=>{
    wallet.accounts=[]
    notify?.({accounts:[]})
  }
  window.signs=[]
  window.connects=0
  window.addEventListener('wallet-standard:app-ready',({detail})=>{window.install=()=>detail.register(wallet)})
}

test('isolated Chrome desk, test account and mocked HTTP only', {timeout:65000},async()=>{
  const browser = await chromium.launch({channel:process.env.RAT_BROWSER||'chrome', chromiumSandbox:true})
  try {
    const page = await browser.newPage({viewport:{width:1280,height:960},reducedMotion:'reduce',serviceWorkers:'block'})
    page.setDefaultTimeout(5500)
    const errors=[],calls=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.addInitScript(walletStub,address)
    const metadata={name:'Ratbrain',symbol:'RATBRAIN',image:'/artwork.png',description:'A virtual rat at the controls.',uri:'https://example.invalid/ratbrain.json'}
    const state={phase:'standby',mode:'mainnet',metadata,maxLamports:20000000,observer:'https://example.invalid',wallet:null,progress:null,review:null,error:null}
    const review={...metadata,mint:'3'.repeat(44),wallet:address,costLamports:4265000,feeLamports:10000,balanceLamports:150000000,unsignedBase64:'AQID'}
    const clear = () => Object.assign(state,{phase:'standby',wallet:null,review:null,expiresAt:null})
    const ready = () => Object.assign(state,{phase:'review',expiresAt:Date.now()+30000,review:{...review}})
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url()),path=url.pathname
      if (url.origin!==root) { errors.push('External request '+path);return route.abort() }
      if (files[path]) {
        const [file,contentType]=files[path]
        return route.fulfill({contentType,body:await readFile(new URL('../'+file,import.meta.url)),headers:{
          'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'"
        }})
      }
      if(path!=='/api/state'){
        if (req.method()!=='POST'||req.headers()['x-ratbrain']!=='1') errors.push('Headers')
        calls.push([path,req.postDataJSON()])
        if(path==='/api/connect') Object.assign(state,{phase:'connected',wallet:req.postDataJSON().wallet})
        else if(path==='/api/disconnect') clear()
        else if(path==='/api/prepare') ready()
        else if(path==='/api/cancel') Object.assign(state,{phase:'connected',review:null})
        else if(path==='/api/signed') Object.assign(state,{phase:'running',progress:{hold:0.83,clicks:4,label:'Review',step:4}})
        else errors.push('Unknown path '+path)
      }
      await route.fulfill({json:state})
    })
    const stage=async title=>page.getByRole('heading',{name:title,exact:true}).waitFor()
    const primary=page.locator('#primary')
    const shots=process.env.RAT_DESK_SHOTS
    const screen=async name=>{
      if(shots) {
        await mkdir('.captures',{recursive:true})
        await page.screenshot({path:'.captures/'+name+'.png',fullPage:true})
      }
    }
    const width=async w=>{
      await page.setViewportSize({width:w,height:930})
      await page.evaluate(()=>document.fonts.ready)
      const tooWide=await page.evaluate(()=>[...document.querySelectorAll('button,h1,h2,h3,p,dd,a,li,section,main,body,div,header')].filter(el=>el.offsetWidth&&el.scrollWidth>el.clientWidth+1).map(x=>x.id||x.className||x.tagName))
      assert.deepEqual(tooWide,[],'Overflow at '+w+' '+JSON.stringify(tooWide))
    }
    await page.goto(root)
    await stage('Connect a wallet')
    assert.equal(await page.evaluate(()=>connects),0)
    await screen('desktop')
    await primary.focus()
    await page.keyboard.press('Enter')
    await page.getByText(/No compatible wallet/).waitFor()
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>!document.querySelector('dialog').open)
    await page.evaluate(()=>{install();window.multi=true})
    const connect=async ()=>{
      await primary.click()
      await page.getByRole('button',{name:'Test wallet'}).click()
      await page.getByRole('button',{name:address}).click()
      await stage('Wallet connected')
    }
    await connect()
    assert.deepEqual(calls,[['/api/connect',{wallet:address}]])
    assert.equal(await primary.isVisible(),false)
    await page.locator('#theme').click()
    await width(390)
    await screen('mobile-dark')
    state.phase='authorized'
    await stage('Ready to prepare')
    await primary.click()
    await stage('Review the launch')
    assert.equal(await page.evaluate(()=>signs.length),0)
    for(const w of [320,390,768,830,840,1024,1280]) {
      await width(w)
      if(w===390 || w===1280) await screen('review-'+w)
    }
    state.review.costLamports=25000000
    await page.waitForFunction(()=>document.querySelector('#primary').disabled)
    ready()
    state.expiresAt=Date.now()-10
    await page.getByText('Approval expired').waitFor()
    assert.ok(await primary.isDisabled())
    ready()
    await page.evaluate(()=>{window.decline=true})
    await primary.click()
    await page.getByText(/Signature declined/).waitFor()
    assert.ok(!calls.some(([url])=>url==='/api/signed'))
    await page.evaluate(()=>{window.decline=false;window.wait=true})
    await primary.click()
    await page.waitForFunction(()=>!!window.finish)
    await page.locator('#cancel').click()
    await stage('Wallet connected')
    await page.evaluate(()=>{window.finish();window.finish=null})
    assert.ok(!calls.some(([url])=>url==='/api/signed'))
    ready()
    await stage('Review the launch')
    await primary.click()
    await page.waitForFunction(()=>!!window.finish)
    state.expiresAt=Date.now()-1
    await page.evaluate(()=>{window.finish();window.finish=null})
    await page.getByText(/signature was discarded/i).waitFor()
    ready()
    await primary.click()
    await page.waitForFunction(()=>!!window.finish)
    await page.evaluate(()=>{drop();window.finish();window.finish=null})
    await stage('Connect a wallet')
    assert.ok(!calls.some(([url])=>url==='/api/signed'))
    await connect()
    await page.evaluate(()=>{window.wait=false})
    ready()
    await stage('Review the launch')
    await primary.click()
    await stage('Rat at the controls')
    assert.deepEqual(await page.evaluate(()=>signs.at(-1)),[address,'solana:mainnet',[1,2,3]])
    assert.deepEqual(calls.filter(([url])=>url==='/api/signed'),[['/api/signed',{signedBase64:'AQIDBA=='}]])
    assert.equal(await page.locator('#hold').evaluate(el=>el.value),.83)
    state.phase='submitted'
    state.signature='4'.repeat(88)
    await stage('Waiting for Solana…')
    assert.equal(await page.locator('#cancel').isVisible(),false)
    assert.equal(await page.locator('#pump').isVisible(),false)
    state.phase='uncertain'
    await stage('Result unconfirmed')
    state.phase='finalized'
    await stage('Launch finalized')
    assert.equal(await page.locator('#pump').getAttribute('href'),'https://pump.fun/coin/'+review.mint)
    await width(320)
    clear()
    state.mode='test'
    await stage('Test session')
    assert.equal(await primary.isVisible(),false)
    assert.equal(await page.locator('#receipt').isVisible(),false)
    assert.deepEqual(errors,[])
  } finally {await browser.close()}
})
