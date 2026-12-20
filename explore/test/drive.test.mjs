import test from 'node:test'
import assert from 'node:assert/strict'
import { Drive } from '../drive.mjs'
import { catalog,linksFrom,offlineArticle,readingList,sourceFor,seed,approvedText } from '../sources.mjs'

const signal=new AbortController().signal
const pages=catalog.filter(x=>x.source==='Wikipedia')
const cat='https://en.wikipedia.org/wiki/Cat'
const moon='https://science.nasa.gov/moon/'
const passage='A solar eclipse occurs when the Moon moves across the disc of the Sun as seen from Earth.'

test('only complete, approved HTTPS article paths can be read',async()=>{
  const urls=[
    'https://localhost/', 'http://127.0.0.1/wiki/Rat', 'https://169.254.169.254/latest/meta-data/',
    'file:///tmp/test', 'data:text/plain,hello', 'javascript:alert(1)', '//en.wikipedia.org.example.invalid/wiki/Cat',
    '/wiki/Cat?redirect=foo', 'https://user@example.invalid/wiki/Cat', 'https://en.wikipedia.org:9000/wiki/Cat',
    '/wiki/Special:Random', '/wiki/Wikipedia:Contents', '/wiki/Rat#Field', 'about:blank'
  ]
  const read=readingList(null,signal,{offline:true})
  for(const url of urls)await assert.rejects(()=>read(url),/Outside the reading list/)
  assert.deepEqual(linksFrom([...urls,'/wiki/Cat','./Cat#section',moon],seed),[cat,moon])
  assert.equal((await read(seed)).offline,true)
  for(const entry of catalog){
    assert.equal(new URL(entry.url).protocol,'https:')
    assert.ok(['science.nasa.gov','en.wikipedia.org'].includes(new URL(entry.url).hostname))
  }
})

test('all three choices are unique, contain only real destinations, and support leaving a site',()=>{
  for(const article of [offlineArticle(seed),{...sourceFor(seed),related:[cat]}, {...sourceFor(seed),related:[cat,pages[3].url]}]){
    const d=new Drive(()=>.13)
    const picks=d.options(article)
    assert.equal(new Set(picks.map(p=>p.url)).size,3)
    for(const p of picks){
      assert.equal(p.title,sourceFor(p.url).title)
      assert.notEqual(p.url,article.url)
      if(p.kind==='related')assert.ok(article.related.includes(p.url))
    }
    assert.equal(picks.at(-1).kind,'discover')
    if(!article.offline)assert.notEqual(picks.at(-1).source,article.source)
  }
})

test('visits reduce novelty, scrolled depth is measured once, and hunger is bounded',()=>{
  const d=new Drive()
  d.entered(sourceFor(seed),true)
  assert.equal(d.visits,1)
  assert.equal(d.reward,0)
  d.advance(10)
  assert.equal(d.status().hunger,.56)
  d.scrolled(.6)
  assert.equal(d.reward,.15)
  assert.equal(d.status().hunger,.4775)
  d.scrolled(.6)
  assert.equal(d.reward,0)
  d.entered(sourceFor(cat))
  assert.equal(d.reward,1)
  assert.equal(d.hunger,0)
  d.entered(sourceFor(cat))
  assert.equal(d.reward,.5)
  d.advance(100)
  assert.equal(d.hunger,1)
  d.entered(offlineArticle(seed))
  assert.equal(d.feedback,-.60)
  assert.equal(d.reward,0)
  assert.equal(d.visits,3)
  d.missed('go0')
  assert.equal(d.feedback,-.25)
  assert.equal(d.reward,0)
})

test('hunger can change the next action with the same observations and draw',()=>{
  const d=new Drive(()=>.5)
  const picks=d.options({...sourceFor(seed),related:[pages[1].url,pages[2].url]})
  d.hunger=0
  assert.equal(d.choose(picks,true).kind,'scroll')
  d.hunger=1
  assert.notEqual(d.choose(picks,true).kind,'scroll')
  d.random=()=>.999
  assert.notEqual(d.choose(picks,false).kind,'scroll')
})

test('network failures back off and render local notes without treating them as a live URL',async t=>{
  let attempts=0
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    attempts++
    assert.equal(opts.credentials,'omit')
    assert.equal(opts.redirect,'error')
    assert.equal(opts.method,'GET')
    return new Response('Try later',{status:429,headers:{'retry-after':'90'}})
  })
  const read=readingList(null,signal)
  assert.ok((await read(seed)).offline)
  assert.ok((await read(cat)).offline)
  assert.equal(attempts,1)
})

test('changed page identity and unsuitable snippets are excluded',()=>{
  const data={canonical:seed,heading:'Rat',paragraphs:[passage,passage+' Click here',passage+' https://invalid.test']}
  assert.deepEqual(approvedText(sourceFor(seed),data),[passage])
  assert.deepEqual(approvedText(sourceFor(seed),{...data,canonical:cat}),[])
  assert.deepEqual(approvedText(sourceFor(seed),{...data,heading:'Unrelated page'}),[])
})

test('repeated articles come from the bounded session cache',async t=>{
  let attempts=0
  t.mock.method(globalThis,'fetch',async()=>{
    attempts++
    return new Response('Test',{headers:{'Content-Type':'text/html'}})
  })
  const parser={evaluate:async()=>({canonical:seed,heading:'Rat',paragraphs:[passage],hrefs:['/wiki/Cat','https://evil.invalid/']})}
  const read=readingList(parser,signal)
  assert.equal((await read(seed)).cached,false)
  const result=await read(seed)
  assert.equal(attempts,1)
  assert.equal(result.cached,true)
  assert.deepEqual(result.related,[cat])
})

test('nine simulated hours of selector decisions stay bounded and cross domains',()=>{
  let n=19
  const d=new Drive(()=>((n=(n*48271)%2147483647)/2147483647))
  let article={...sourceFor(seed),related:[cat]}
  d.entered(article,true)
  let actions=d.options(article)
  for(let sec=0;sec<9*3600;sec+=3){
    const a=d.choose(actions,d.depth<1)
    d.advance(3)
    if(a.kind==='scroll')d.scrolled(d.depth+.25)
    else{
      article={...sourceFor(a.url),related:[article.url]}
      d.entered(article)
      actions=d.options(article)
    }
    assert.ok(d.hunger>=0&&d.hunger<=1&&d.reward>=0&&d.reward<=1)
  }
  assert.ok(d.familiar.size<=catalog.length)
  assert.ok(d.familiar.size>catalog.length/2)
  assert.ok(d.scrolls>100&&d.visits>100)
  assert.equal(new Set([...d.familiar.keys()].map(url=>sourceFor(url).source)).size,2)
})
