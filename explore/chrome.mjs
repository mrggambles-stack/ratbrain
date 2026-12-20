import { chromium } from 'playwright-core'
import { readingList } from './sources.mjs'
import { onControl } from '../computer/control.mjs'

const url=new URL('./reader.html',import.meta.url).href
const assets=new Set([url,...['plex','schibsted'].map(font=>new URL('../public/fonts/'+font+'.woff2',import.meta.url).href)])

// Only static, trusted local assets are navigable by Chrome. The network client
// in sources.mjs supplies the text and resolves links after a trusted click.
export async function openReader(signal,opts={}){
  const browser=await chromium.launch({channel:process.env.RAT_BROWSER||'chrome',chromiumSandbox:true})
  try{
    const ctx=await browser.newContext({
      offline:true,viewport:{width:500,height:340},deviceScaleFactor:opts.scale||2,
      acceptDownloads:false,permissions:[],serviceWorkers:'block',reducedMotion:'reduce'
    })
    await ctx.route('**/*',route=>assets.has(route.request().url())?route.continue():route.abort())
    const parser=await ctx.newPage()
    const page=await ctx.newPage()
    page.setDefaultTimeout(4000)
    await page.goto(url)
    const read=readingList(parser,signal,opts)
    await page.evaluate(async()=>{
      window.hit=null
      document.addEventListener('click',event=>{
        const element=event.target.closest('.target')
        event.preventDefault()
        if(!element || !event.isTrusted)return
        window.hit={id:element.id,x:event.clientX,y:event.clientY,url:element.href,kind:'link',trusted:true}
        if(element.id==='wheel')scrollBy(0,192)
      })
      document.addEventListener('wheel',event=>{
        if(event.isTrusted && event.deltaY>0 && event.target.closest('#wheel')){
          window.hit={id:'wheel',x:event.clientX,y:event.clientY,kind:'scroll',trusted:true}
        }
      },{passive:true})
      const update=()=>{
        const max=document.documentElement.scrollHeight-innerHeight
        document.getElementById('position').textContent=(max>0?Math.round(scrollY/max*100):100)+'%'
        const button=document.getElementById('wheel')
        button.disabled=max<=scrollY+1
        button.firstChild.textContent=button.disabled?'End of page':'Scroll down'
      }
      window.update=update
      addEventListener('scroll',update,{passive:true})
      await document.fonts.ready
    })
    const depth=()=>page.evaluate(()=>{
      const limit=document.documentElement.scrollHeight-innerHeight
      return limit>0?Math.min(1,Math.max(0,scrollY/limit)):1
    })
    return {
      read,
      depth,
      close:()=>browser.close(),
      move:pos=>page.mouse.move(...pos),
      screenshot:async()=> (await page.screenshot({type:'png',caret:'hide',animations:'disabled'})).toString('base64'),
      async display(article,links){
        await page.evaluate(({article,links})=>{
          const el=id=>document.getElementById(id)
          const address=article.offline?'Ratbrain / field notes':article.url.slice(8).replaceAll('_',' ')
          el('address').textContent=address
          el('mode').dataset.offline=String(article.offline)
          el('mode').textContent=article.offline?'Offline':article.cached?'Cached reader':'Reader'
          el('credit').textContent=article.offline?'Local field notes':article.source==='Wikipedia'?
            'Wikipedia contributors · Edited excerpts · CC BY-SA 4.0':'NASA Science · Edited excerpts'
          const main=document.querySelector('main')
          const title=document.createElement('h1')
          title.textContent=article.title
          if(article.title.length>18)title.className='long'
          main.replaceChildren(title)
          for(const text of article.paragraphs){
            const p=document.createElement('p')
            p.textContent=text
            main.append(p)
          }
          const nav=document.querySelector('nav')
          nav.replaceChildren()
          for(const link of links){
            const a=document.createElement('a')
            a.className='target'
            a.href=link.url
            a.id=link.id
            a.title=(link.kind==='related'?'Article link':'From the reading list')+' · '+link.source
            a.rel='noreferrer noopener'
            const name=document.createElement('span')
            name.textContent=link.title
            const icon=document.createElementNS('http://www.w3.org/2000/svg','svg')
            icon.setAttribute('width','17')
            icon.setAttribute('height','17')
            icon.setAttribute('viewBox','0 0 18 18')
            icon.setAttribute('aria-hidden','true')
            const path=document.createElementNS(icon.namespaceURI,'path')
            path.setAttribute('d',link.kind==='related'?'M3 9h12m-5-5 5 5-5 5':'M4 14 14 4M5 4h9v9')
            path.setAttribute('stroke','currentColor')
            path.setAttribute('stroke-width','1.6')
            path.setAttribute('fill','none')
            icon.append(path)
            a.append(name,icon)
            nav.append(a)
          }
          scrollTo(0,0)
          window.update()
        },{article,links})
        await page.evaluate(()=>document.fonts.ready)
        return depth()
      },
      async focus(action){
        const id=action.id
        const box=await page.evaluate(id=>{
          window.hit=null
          document.querySelectorAll('.target').forEach(el=>el.dataset.target=String(el.id===id))
          const el=document.getElementById(id)
          if(!el||el.disabled)return null
          const {x,y,width,height}=el.getBoundingClientRect()
          return {x,y,width,height}
        },id)
        if(!box||box.x<0||box.y<0||box.x+box.width>500||box.y+box.height>340)throw Error('Invalid target')
        return box
      },
      async act(action,box,pos,progress){
        const valid=await page.evaluate(([x,y,id])=>{
          const el=document.elementFromPoint(x,y)?.closest('.target')
          return el?.id===id&&!el.disabled&&el.dataset.target==='true'
        },[...pos,action.id])
        if(!valid || !onControl(box,pos))throw Error('Target moved')
        if(action.kind==='scroll'){
          const start=await depth()
          for(const delta of [72,72,48]){
            const before=await depth()
            if(before>=1)break
            await page.mouse.wheel(0,delta)
            await page.waitForFunction(prev=>{
              const limit=document.documentElement.scrollHeight-innerHeight
              return window.hit?.trusted&&limit>0&&scrollY/limit>prev
            },before)
            if(progress)await progress()
          }
          if(await depth()<=start)throw Error('No scroll')
        }else await page.mouse.click(...pos)
        const hit=await page.evaluate(()=>window.hit)
        if(!hit?.trusted || hit.id!==action.id || hit.x!==pos[0] || hit.y!==pos[1] || hit.url!==action.url)
          throw Error('Browser input mismatch')
        return hit
      }
    }
  }catch(error){await browser.close();throw error}
}
