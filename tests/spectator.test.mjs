// Exercise the actual public observer with no network, renderer or credentials.
import assert from 'node:assert/strict'
import test from 'node:test'
import {gzipSync} from 'node:zlib'
import {observer} from '../public/observer.js'

class Element {
  hidden=false
  textContent=''
  previousElementSibling={}
  attributes=new Map()
  closest(){return this}
  removeAttribute(key){this.attributes.delete(key)}
  setAttribute(key,value){this.attributes.set(key,String(value))}
  toggleAttribute(key,on){if(on)this.setAttribute(key,'');else this.removeAttribute(key)}
  append(...items){for(const item of items)this.textContent+=item.textContent??item}
  replaceChildren(...items){this.textContent='';this.append(...items)}
}

async function viewer(t){
  const nodes=new Map(),sockets=new Map()
  const el=id=>{
    if(!nodes.has(id))nodes.set(id,new Element())
    return nodes.get(id)
  }
  const mock=(key,value)=>{
    const original=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true,writable:true})
    t.after(()=>original?Object.defineProperty(globalThis,key,original):delete globalThis[key])
  }
  t.mock.timers.enable({apis:['Date','setInterval','setTimeout'],now:1_000_000})
  t.mock.method(performance,'now',()=>Date.now())
  mock('document',{
    getElementById:el,querySelector:el,createElement:()=>new Element(),
    createTextNode:textContent=>({textContent}),addEventListener(){},hidden:false
  })
  mock('location',{protocol:'https:',host:'observer.invalid'})
  mock('fetch',async path=>{
    assert.equal(path,'/replay.bin')
    const replay={frames:[{dt:0,runId:'demo',phase:'running',screen:'demo'}],record:{runId:'demo'}}
    return new Response(gzipSync(JSON.stringify(replay)))
  })
  mock('WebSocket',class {
    static OPEN=1
    readyState=1
    constructor(url){
      this.topic=new URL(url).searchParams.get('topic')
      sockets.set(this.topic,this)
    }
    packet(data){
      assert.equal(this.readyState,1,'Tried to deliver a packet on a disconnected socket')
      this.onmessage({data:JSON.stringify(data)})
    }
    close(){
      if(this.readyState===3)return
      this.readyState=3
      this.onclose?.({code:1006})
    }
  })
  const first=Promise.withResolvers()
  let current
  observer(frame=>{current=frame;first.resolve()})
  await first.promise
  assert.equal(current.mode,'replay')
  const socket=topic=>sockets.get(topic)
  function explore(title='Rat'){
    socket('explore').packet({state:{
      mode:'explore',phase:'running',runId:'reader',t:Date.now()/1000,
      explore:{source:'Wikipedia',title,url:'https://en.wikipedia.org/wiki/'+title,visits:1,scrolls:0,
        action:'Reading',hunger:.2,feedback:0,novelty:1}
    },screen:'article'})
  }
  function launch(phase){
    const state={mode:'launch',runId:'attempt',phase:phase?'complete':'running'}
    const result=phase?{phase,signature:'test-signature',mint:'test-mint'}:undefined
    socket('launch').packet({state,result,proof:phase?{runId:state.runId}:undefined,screen:'launch'})
  }
  // Small increments exercise repeated intervals and nested timeouts in order.
  function advance(seconds,pulse){
    for(let i=0;i<seconds;i++){
      t.mock.timers.tick(1000)
      pulse?.()
    }
  }
  const switchTo=mode=>{
    assert.equal(el('selector').hidden,false,'The viewer cannot switch views')
    el(mode==='explore'?'choose-web':'choose-replay').onclick()
    assert.equal(current.mode,mode)
  }
  return {el,socket,explore,launch,advance,switchTo,get frame(){return current}}
}

for(const phase of ['failed','uncertain']){
  test('Launch result stays visible when switching views after status '+phase,async t=>{
    const v=await viewer(t)
    v.explore()
    v.launch()
    v.launch('submitted')
    v.launch(phase)
    const note=v.el('broadcast')
    assert.match(note.textContent,phase==='failed'?/fail/i:/unconfirmed|uncertain|not confirmed/i)
    const result=note.textContent
    v.switchTo('explore')
    v.explore('Moon')
    assert.equal(v.frame.explore.title,'Moon')
    v.socket('launch').close()
    v.advance(5)
    v.launch(phase) // The server replays its saved ending when the viewer reconnects.
    assert.equal(v.frame.mode,'explore')
    v.switchTo('replay')
    assert.equal(note.hidden,false)
    assert.equal(note.textContent,result)
  })
}

test('Joining after an unsuccessful attempt still allows both modes',async t=>{
  const v=await viewer(t)
  v.launch('failed') // First packet can be the saved result, with no progress frames.
  v.explore()
  v.switchTo('replay')
  v.switchTo('explore')
})

test('A disconnected launch publisher releases the viewer to the recording',async t=>{
  const v=await viewer(t)
  v.launch()
  v.socket('launch').packet({offline:true})
  v.advance(120)
  assert.equal(v.frame.mode,'replay')
  assert.equal(v.el('selector').hidden,false)
  const note=v.el('broadcast')
  assert.equal(note.hidden,false)
  assert.match(note.textContent,/interrupt|disconnect|unconfirmed/i)
  v.explore()
  assert.equal(v.frame.mode,'explore')
  assert.equal(note.hidden,false)
})

test('A silent launch cannot indefinitely mask an active reader',async t=>{
  const v=await viewer(t)
  v.explore()
  v.launch()
  v.advance(120,()=>v.explore())
  assert.equal(v.frame.mode,'explore')
  assert.equal(v.el('selector').hidden,false)
})

test('A publisher resuming promptly keeps the active launch on screen',async t=>{
  const v=await viewer(t)
  v.launch()
  v.socket('launch').packet({offline:true})
  v.advance(2)
  v.advance(45,()=>{v.launch();v.explore()})
  assert.equal(v.frame.mode,'launch')
})

test('Reader reconnect remains functional after finalization',async t=>{
  const v=await viewer(t)
  v.explore()
  v.launch('finalized')
  v.switchTo('explore')
  const old=v.socket('explore')
  old.close()
  v.advance(25)
  assert.notEqual(v.socket('explore'),old,'Reader socket was never reopened')
  v.explore('Mercury')
  v.switchTo('explore')
  assert.equal(v.frame.explore.title,'Mercury')
  assert.equal(v.el('broadcast').hidden,false)
  assert.match(v.el('broadcast').textContent,/finalized/i)
})

test('A silent reader socket is replaced and stale footage gives way to the recording',async t=>{
  const v=await viewer(t)
  v.explore()
  const old=v.socket('explore')
  v.advance(45)
  assert.equal(v.frame.mode,'replay')
  assert.notEqual(v.socket('explore'),old)
  v.explore('Venus')
  assert.equal(v.frame.mode,'explore')
  assert.equal(v.frame.explore.title,'Venus')
})

test('A viewer choosing replay stays there when reader frames arrive',async t=>{
  const v=await viewer(t)
  v.explore()
  v.switchTo('replay')
  v.explore('Mars')
  assert.equal(v.frame.mode,'replay')
  v.switchTo('explore')
  assert.equal(v.frame.explore.title,'Mars')
})
