import { chromium } from 'playwright-core'
import { fields, words } from './control.mjs'
const url=new URL('./form.html', import.meta.url).href
export async function openComputer(){
  const browser=await chromium.launch({channel:process.env.RAT_BROWSER||'chrome',chromiumSandbox:true})
  const ctx=await browser.newContext({offline:true,viewport:{width:500,height:340},deviceScaleFactor:2,acceptDownloads:false,permissions:[],serviceWorkers:'block'})
  await ctx.route(/^https?:/,r=>r.abort())
  const page=await ctx.newPage()
  page.setDefaultTimeout(4000)
  return {
    close:()=>browser.close(),
    async reset(order,launch=false){
      await page.goto(url)
      if(launch)await page.evaluate(()=>{
        document.querySelector('header small').textContent='Operator / Solana'
        document.getElementById('arm').textContent='Launch on Pump.fun →'
        document.getElementById('status').textContent='Requires wallet approval and a hold'
        document.documentElement.dataset.launch='true'
      })
      await page.evaluate(ids=>{
        const rows=[...document.querySelectorAll('main > label, main > .row')]
        const footer=document.querySelector('main > section')
        for(const id of ids)footer.before(rows[id])
      },order)
      await page.evaluate(()=>document.fonts.ready)
    },
    async button(i){
      const loc=page.locator('#'+fields[i])
      if(!await loc.isEnabled())throw Error('Target is disabled')
      const box=await loc.boundingBox()
      if(!box)throw Error('Missing control')
      return box
    },
    screenshot:async()=> (await page.screenshot({type:'png',caret:'hide'})).toString('base64'),
    move:([x,y])=>page.mouse.move(x,y),
    async click(i,pos,progress){
      await page.mouse.click(...pos)
      const c=await page.evaluate(()=>window.trace.clicks.at(-1))
      if(!c?.trusted||c.control!==fields[i]||c.x!==pos[0]||c.y!==pos[1])throw Error('Chrome received a different target')
      if(i<3){
        if(!await page.locator('#'+fields[i]).evaluate(el=>el===document.activeElement))throw Error('Wrong input focus')
        for(const chunk of words[i].match(/.{1,6}/g)){
          await page.keyboard.type(chunk,{delay:22})
          if(progress)await progress()
        }
        await page.keyboard.press('Enter')
      }
      const trace=await page.evaluate(()=>window.trace)
      if(trace.step!==i+1 || trace.clicks.length!==i+1)throw Error('Incomplete browser action')
      if (i>=4 && (trace.draft?.name!==words[0]||trace.draft?.symbol!==words[1]||trace.draft?.description!==words[2]||trace.draft?.artwork!=='ratbrain.svg'))throw Error('Draft did not match the preset')
      return trace
    },
    async finish(receipt){
      if(receipt.submitted!==false||receipt.signatures!==0)throw Error('Unexpected receipt')
      await page.evaluate(id=>{
        document.getElementById('details').textContent='Rehearsal complete. Nothing signed or sent.'
        document.getElementById('status').textContent='create_v2 · '+id+' · Offline'
      },receipt.sha256.slice(0,10))
    }
  }
}
