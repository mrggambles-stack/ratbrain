import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { metadata,origin } from './details.mjs'
import { verifyRun } from '../tools/verify.mjs'
import { readFileSync } from 'node:fs'
import { WebSocket } from 'ws'
import { once } from 'node:events'
import { mkdir } from 'node:fs/promises'
await mkdir('.work',{recursive:true})
const api=await fetch(origin+'/ratbrain.json')
assert.equal(api.status,200,'Unavailable metadata')
assert.equal(api.url,origin+'/ratbrain.json')
assert.deepEqual(await api.json(),metadata)
assert.equal(metadata.website,origin+'/')
assert.equal(metadata.image,origin+'/artwork.png')
assert.ok(Buffer.from(await (await fetch(metadata.image)).arrayBuffer()).equals(readFileSync('site/artwork.png')))
for(const [route,status] of [['/api/state',404],['/publish',403],['/api/signed',404],['/run.json',404],['/.operator/publisher',404]]){
  const r=await fetch(origin+route)
  assert.equal(r.status,status,route+' wrong status')
}
console.log('Metadata and operator isolation OK')
const publish=new WebSocket(origin.replace('https:','wss:')+'/publish',{headers:{authorization:'Bearer '+readFileSync('.operator/publisher','utf8').trim()},handshakeTimeout:15000})
const timeout=setTimeout(()=>publish.terminate(),20000)
assert.equal(String((await once(publish,'message'))[0]),'ready')
publish.send('{"check":true}')
assert.equal(String((await once(publish,'message'))[0]),'ok')
publish.close()
clearTimeout(timeout)
console.log('Publisher handshake OK')
const browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}})
 const errors=[]
 page.on('pageerror',error=>{errors.push(error.message);console.log(error.message)})
 page.on('console',m=>{if(m.type()==='error') console.log(m.text().slice(0,180))})
 let ws=false
 page.on('websocket',s=>{ws=true;s.on('socketerror',e=>errors.push(String(e)))})
 await page.goto(origin,{waitUntil:'domcontentloaded'})
 assert.equal(page.url(),metadata.website)
 assert.ok(await page.evaluate(()=>[...document.scripts].every(s=>s.src&&new URL(s.src).origin===location.origin)),
   'Unexpected script in the public observer')
 assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'),metadata.website)
 assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'),metadata.website)
 assert.equal(await page.locator('meta[property="og:image"]').getAttribute('content'),metadata.image)
 await page.locator('#choose-replay').click()
 await page.locator('#mode').getByText('Replay',{exact:true}).waitFor({timeout:20000})
 await page.waitForTimeout(1800)
 await page.locator('#pause').focus()
 await page.keyboard.press('Enter')
 await page.locator('#pause').getByText('Resume').waitFor()
 for(const w of [1440,1280,768,390,320]){
   await page.setViewportSize({width:w,height:960})
   await page.waitForTimeout(160)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow at '+w)
   if(w===1280||w===390)await page.screenshot({path:'.work/site'+w+'.png',fullPage:true})
 }
 await page.locator('#restart').click()
 await page.locator('#mode').getByText('Replay complete').waitFor({timeout:70000})
 await page.locator('nav a[href="#proof"]').click()
 const event=page.waitForEvent('download')
 await page.locator('#export').click()
 const data=JSON.parse(readFileSync(await (await event).path()))
 assert.ok(ws)
 assert.deepEqual(errors,[])
 if(process.env.CHECK_EXPLORE){
   await page.locator('nav a[href="#experiment"]').click()
   await page.locator('#choose-web').click()
   await page.locator('#reading:not([hidden])').waitFor({timeout:20000})
   console.log('Live browser',await page.locator('#article').innerText())
 }
 console.log('Verified public site replay and responsiveness',verifyRun(data))
}finally{await browser.close()}
