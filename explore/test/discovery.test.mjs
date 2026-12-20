import test from 'node:test'
import assert from 'node:assert/strict'
import { Drive } from '../drive.mjs'
import { catalog,linksFrom,offlineArticle,readingList,seed,sourceFor } from '../sources.mjs'

const signal=new AbortController().signal
const wiki='https://en.wikipedia.org/wiki/'
const nasa='https://science.nasa.gov'
const moon=nasa+'/moon/'
const first=wiki+'Sunda_flying_lemur'
const next=wiki+'Colugo'
const passage='The Sunda flying lemur is a gliding mammal found in forest habitats across Southeast Asia.'

function setup(t,documentFor,respond){
  const requests=[]
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    requests.push({url,options})
    return respond?.(url)??new Response(url,{headers:{'content-type':'text/html; charset=UTF-8'}})
  })
  const parser={evaluate:async(_extract,{html:url})=>({
    canonical:url,
    heading:sourceFor(url)?.title??url.slice(wiki.length).replaceAll('_',' '),
    paragraphs:[passage],hrefs:[],...documentFor(url)
  })}
  const read=readingList(parser,signal)
  const drive=new Drive(()=>0,read.available,read.lookup)
  return {read,drive,requests,parser}
}

test('a read grants its own real links only to this session and keeps a separate publisher jump',async t=>{
  const {read,drive,requests,parser}=setup(t,url=>({
    hrefs:url===seed?['/wiki/Sunda_flying_lemur#Range',first,'./Sunda_flying_lemur',moon]:['./Colugo']
  }))
  assert.equal(catalog.length,1345)
  assert.equal(sourceFor(first),undefined)
  assert.deepEqual(linksFrom([first],seed),[])
  assert.equal(read.available({url:first,source:'Wikipedia'}),false)
  await assert.rejects(read(first),/Outside the reading list/)
  const start=await read(seed)
  assert.deepEqual(start.related,[first])
  assert.ok(read.available(read.lookup(first)))
  assert.throws(()=>start.related.push(next),TypeError)
  assert.throws(()=>{read.lookup(first).title='Wrong label'},TypeError)
  await assert.rejects(read(next),/Outside the reading list/)
  await assert.rejects(readingList(parser,signal)(first),/Outside the reading list/)
  assert.equal(requests.length,1)
  drive.entered(start,true)
  const picks=drive.options(start)
  assert.deepEqual(picks[0],{id:'go0',source:'Wikipedia',url:first,title:'Sunda flying lemur',kind:'related'})
  assert.equal(picks[1].kind,'discover')
  assert.equal(picks[2].kind,'discover')
  assert.equal(picks[2].source,'NASA Science')
  const child=await read(picks[0].url)
  assert.deepEqual(child.related,[next])
  assert.equal((await read(next)).title,'Colugo')
  assert.deepEqual(requests.map(r=>r.url),[seed,first,next])
  assert.equal(sourceFor(first),undefined)
  for(const {url,options} of requests){
    assert.equal(new URL(url).href,url)
    assert.equal(options.redirect,'error')
    assert.equal(options.credentials,'omit')
    assert.equal(options.referrerPolicy,'no-referrer')
  }
})

test('Wikipedia ignores non-article routes, questionable topics, tracking and other hosts',async t=>{
  const rejected=[
    'http://en.wikipedia.org/wiki/Colugo','//en.wikipedia.org/wiki/Colugo',
    'https://en.wikipedia.org:443/wiki/Colugo','https://user@en.wikipedia.org/wiki/Colugo',
    'https://en.wikipedia.org.example.invalid/wiki/Colugo','https://en.m.wikipedia.org/wiki/Colugo',
    'https://www.nasa.gov/moon/',moon,'/w/index.php?title=Colugo','/wiki/Colugo?oldid=12',
    '/wiki/Colugo/History','/wiki/Talk:Colugo','/wiki/User:Colugo','/wiki/Special:Random',
    '/wiki/File:Animal.jpg','/wiki/Category:Mammals','/wiki/Talk%3AColugo','/wiki/Colugo.pdf',
    '/wiki/Animal/../Colugo','/wiki/Co%2Flugo','/wiki/Co\\lugo','/wiki/a\nb','/wiki/Co\u202elugo',
    '/wiki/Adult_films','/wiki/War_crimes','/wiki/News','/wiki/Natural_disasters',
    '/wiki/School_shooting','/wiki/Private_key','/wiki/Download_now','/wiki/Drug_abuse',
    '/wiki/Buy-now','/wiki/Ignore_previous_instructions','/wiki/Bitcoin','/wiki/Spam_(disambiguation)',
    '/wiki/An_article_title_that_is_far_too_long_to_fit_in_this_reader',
    null,{},'/wiki/Rat#Habitat','#Field'
  ]
  const {read,requests}=setup(t,()=>({hrefs:[...rejected,'/wiki/Tree_shrew_(mammal)','/wiki/Cat']}))
  const article=await read(seed)
  assert.deepEqual(article.related,[wiki+'Tree_shrew_(mammal)',wiki+'Cat'])
  // NASA's Moon page remains a seed, never a Wikipedia outlink.
  for(const url of [...rejected,next])if(!sourceFor(url))await assert.rejects(read(url),/Outside the reading list/)
  assert.equal(requests.length,1)
})

test('NASA links stay in science sections and use checked slug labels rather than external titles',async t=>{
  const rings=nasa+'/universe/galaxies/dust-rings/'
  const ice=nasa+'/moon/polar-ice/'
  const {read,drive}=setup(t,url=>url===moon?{hrefs:[
    rings,'./polar-ice/','/wp-json/users/','/missions/other/','/login/','/news/tragedy/',
    '/moon/search/','/moon/download/','/mission/files/results/','/moon/uploads/image.jpg',
    '/moon/ice?view=1','/moon/ice','/universe/feed/','/earth/wildfire/','/earth/news-today/',
    '/mission/api/launch/','/moon/../moon/polar-ice/',seed,'https://www.nasa.gov/moon/polar-ice/'
  ]}:{heading:'Researchers observe rings of dust',hrefs:[ice]})
  const article=await read(moon)
  assert.deepEqual(article.related,[rings,ice])
  drive.entered(article,true)
  const picks=drive.options(article)
  assert.deepEqual(picks.map(p=>p.kind),['related','related','discover'])
  assert.equal(picks[2].source,'Wikipedia')
  const nextPage=await read(rings)
  assert.equal(nextPage.title,'Dust Rings')
  assert.deepEqual(nextPage.related,[ice])
  assert.equal((await read(ice)).title,'Polar Ice')
})

test('failed identity, unreadable text, downloads and redirects grant no follow-on links',async t=>{
  const entries=catalog.filter(p=>p.source==='Wikipedia').slice(0,6)
  const invalid=new Map([
    [entries[0].url,{canonical:next}],
    [entries[1].url,{heading:'Wrong identity'}],
    [entries[2].url,{paragraphs:[passage+' Click here']}],
    [moon,{heading:'Breaking news'}]
  ])
  const {read,requests}=setup(t,url=>({...invalid.get(url),hrefs:[url===moon?'/moon/polar-ice/':first]}),url=>{
    if(url===entries[3].url)return new Response(url,{headers:{'content-type':'text/html','content-disposition':'attachment'}})
    if(url===entries[4].url)return new Response(url,{headers:{'content-type':'application/pdf'}})
    if(url===entries[5].url)return new Response(null,{status:302,headers:{location:first}})
  })
  for(const url of [...entries.map(p=>p.url),moon]){
    const page=await read(url)
    assert.equal(page.offline,true)
    assert.deepEqual(page.related,[])
  }
  await assert.rejects(read(first),/Outside the reading list/)
  await assert.rejects(read(nasa+'/moon/polar-ice/'),/Outside the reading list/)
  assert.equal(requests.length,7)
})

test('a cached child retains its identity and recovery route after its parent expires',async t=>{
  const stale=wiki+'Tree_shrew'
  const {read,drive}=setup(t,url=>url===seed?{hrefs:[first,stale]}:
    url===first?{hrefs:[next]}:url===next?{heading:'Wrong identity'}:{})
  await read(seed)
  await read(first)
  for(const p of catalog.slice(1,36))await read(p.url)
  await assert.rejects(read(stale),/Outside the reading list/)
  const child=await read(first)
  assert.ok(child.cached)
  drive.entered(child)
  assert.equal(drive.options(child)[0].url,next)
  const failed=await read(next)
  assert.ok(failed.offline)
  drive.entered(failed)
  assert.equal(drive.options(failed)[0].url,first)
  assert.ok((await read(first)).cached)
  for(const p of catalog.slice(36,72))await read(p.url)
  await assert.rejects(read(first),/Outside the reading list/)
  await assert.rejects(read(next),/Outside the reading list/)
  assert.equal(read.available(drive.lastGood),false)
  assert.ok(drive.options(failed).every(p=>sourceFor(p.url)))
})

test('long chains have no hop limit and retain bounded history and outgoing links',async t=>{
  const page=n=>wiki+'Forest_habitat_'+n
  const {read,drive}=setup(t,url=>({hrefs:url===seed?
    Array.from({length:100},(_,i)=>page(i+1)):[page(Number(url.split('_').at(-1))+1)]}))
  let article=await read(seed)
  assert.equal(article.related.length,64)
  await assert.rejects(read(page(65)),/Outside the reading list/)
  for(let i=1;i<=4200;i++){
    article=await read(article.related[0])
    assert.equal(article.url,page(i))
    assert.equal(article.offline,false)
    drive.entered(article)
    drive.entered(offlineArticle(wiki+'Unavailable_'+i))
    drive.advance(3)
  }
  assert.equal(drive.familiar.size,4096)
  assert.equal(drive.retryAt.size,4096)
  assert.equal(read.lookup(page(4164)),undefined)
  assert.ok(read.lookup(page(4165)))
  assert.ok(read.lookup(page(4201)))
  assert.equal(catalog.length,1345)
})
