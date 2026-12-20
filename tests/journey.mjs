import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {localServer} from '../server.mjs'
import {verifyRun} from '../tools/verify.mjs'
import {writeFile,readFile} from 'node:fs/promises'
import {unzipSync} from 'fflate'
import {join} from 'node:path'

const server=await localServer(0)
const browser=await chromium.launch({channel:process.env.RAT_BROWSER||'chrome',chromiumSandbox:true})
const shots=process.env.RAT_SHOTS
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1440,height:1050},acceptDownloads:true})
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 page.on('console',e=>{if(e.type()==='error'){console.log(e.text().slice(0,210));errors.push(e.text())}})
 page.setDefaultTimeout(18000)
 const shot=async file=>{if(shots)await page.screenshot({path:join(shots,file+'.png'),fullPage:true})}
 const layout=async w=>{
    await page.setViewportSize({width:w,height:w<600?844:1050})
    await page.waitForTimeout(220)
    const extra=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
    assert.ok(extra<=1,'Overflow '+extra+' at '+w)
 }
 await page.goto(server.origin)
 await page.getByText('Simulation running',{exact:true}).first().waitFor()
 await page.locator('#pause').focus()
 await page.keyboard.press('Enter')
 await page.waitForFunction(()=>document.querySelector('#pause').innerText.includes('Resume'))
 const time=await page.locator('#clock').textContent()
 await page.waitForTimeout(450)
 assert.equal(await page.locator('#clock').textContent(),time)
 assert.equal(await page.locator('#rat-view canvas').count(),1)
 assert.ok(await page.locator('#desktop img').evaluate(i=>i.naturalWidth===1000))
 await shot('wide')
 for(const w of [320,390,768,1280]){await layout(w);if(w===390)await shot('mobile')}
 await page.getByRole('link',{name:'Research',exact:true}).click()
 await page.locator('#research-title').waitFor()
 await page.getByRole('link',{name:'Experiment',exact:true}).click()
 await page.locator('#restart').click()
 await page.waitForFunction(()=>document.querySelector('#mode').textContent==='Simulation running')
 await page.waitForFunction(()=>document.querySelector('#clicks').textContent.startsWith('1 '))
 await page.waitForTimeout(580)
 await shot('walking')
 await page.waitForFunction(()=>parseFloat(document.querySelector('#held').textContent)>.35)
 await shot('rear')
 await page.waitForFunction(()=>['Run complete','Run interrupted'].includes(document.querySelector('#mode').textContent),null,{timeout:120000})
 await shot('end')
 assert.equal(await page.locator('#mode').innerText(),'Run complete',await page.locator('#warning').textContent())
 await page.getByRole('link',{name:'View proof'}).click()
 const download=page.waitForEvent('download')
 await page.locator('#export').click()
 const data=JSON.parse(await readFile(await (await download).path(),'utf8'))
 console.log('Verified browser-run export',verifyRun(data))
 if(shots)await writeFile(join(shots,'verified.json'),JSON.stringify(data))
 const bad=structuredClone(data)
 bad.trials.at(-1).heads.at(-1)[0]=50
 assert.throws(()=>verifyRun(bad))
 await layout(390)
 await shot('proof')
 const archive=unzipSync(new Uint8Array(await (await fetch(server.origin+'/source.zip')).arrayBuffer()))
 assert.ok(archive['ratbrain/simulation/policy.npz'])
 assert.ok(archive['ratbrain/docs/experiment.png'] && archive['ratbrain/docs/run.json'] && archive['ratbrain/simulation/NOTICE.md'])
 assert.ok(!Object.keys(archive).some(k=>k.includes('node_modules')||k.includes('.work')||k.includes('.env')))
 assert.equal((await fetch(server.origin+'/restart',{method:'POST'})).status,403)
 assert.equal((await fetch(server.origin+'/.git/config')).status,404)
 await page.getByRole('link',{name:'Experiment',exact:true}).click()
 await page.locator('#pause').click()
 await page.waitForFunction(()=>document.getElementById('mode').textContent==='Simulation running')
 await page.waitForFunction(()=>['Run complete','Run interrupted'].includes(document.querySelector('#mode').textContent),null,{timeout:120000})
 const alternate=await (await fetch(server.origin+'/run.json')).json()
 console.log('Shuffled positions',alternate.order,verifyRun(alternate))
 assert.ok(alternate.order.every((id,index)=>id!==data.order[index]))
 assert.notEqual(alternate.trials[0].box.y, data.trials[0].box.y)
 assert.notDeepEqual(alternate.trials[0].heads, data.trials[0].heads)
 if(shots)await writeFile(join(shots,'shuffled.json'),JSON.stringify(alternate))
 assert.deepEqual(errors,[])
 console.log('Pass: real browser controls, run, responsive widths, proof, tamper checks and archive')
}finally{await browser.close();await server.close()}
