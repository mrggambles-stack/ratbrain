// The only network client. The static catalog seeds each session. Additional
// pages must be actual same-publisher links from a checked article in memory.
import {nasaPages,wikiTopics} from './atlas.mjs'

const topics = `
Rat|Brown rat|Black rat|Mouse|House mouse|Rodent|Rodentia|Mammal|Animal|Species|Vertebrate|Bird|Pet|Animal behavior|Habitat|Ecosystem
Squirrel|Beaver|Hamster|Vole|Lemming|Guinea pig|Capybara|Porcupine|Raccoon|Fox|Dog|Cat|Hedgehog|Otter|Elephant|Horse|Giraffe|Dolphin|Whale|Bat
Wildlife|Mammalogy|Ecology|Evolution|Adaptation|Natural selection|Animal migration|Biodiversity|Nocturnality|Omnivore|Herbivore|Predation|Social behavior
Whiskers|Burrow|Tail|Snout|Muzzle|Fur|Paw|Finger|Nose|Olfaction|Hearing|Touch|Sight|Senses|Ultrasound|Echolocation|Teeth|Tooth|Incisor
Fruit fly|Drosophila melanogaster|Drosophila|Fly|Insect|Butterfly|Honey bee|Bee|Ant|Spider|Octopus|Crow|Common raven|Parrot|Penguin|Turtle|Frog|Fish
Fruit|Nut (fruit)|Seed|Plant|Oak|Tree|Flower|Fungus|Moss|Forest|Rainforest|Grassland|Mountain|Desert|Snow|Rain|River|Sea|Ocean|Island|Cloud|Weather
Earth|Sun|Moon|Solar System|Planet|Venus|Mars|Mercury (planet)|Jupiter|Saturn|Uranus|Neptune|Pluto|Asteroid|Asteroid belt|Comet|Kuiper belt|Orbit
Space|Outer space|Spacecraft|Space exploration|Rocket|Astronaut|NASA|Natural satellite|Satellite|Space station|International Space Station|Apollo program
Astronomy|Universe|Cosmology|Black hole|Gravity|Star|Solar eclipse|Solar wind|Milky Way|Galaxy|Light-year|Telescope|Hubble Space Telescope|James Webb Space Telescope
Brain|Cerebellum|Cerebral cortex|Cerebrum|Nervous system|Central nervous system|Neuron|Neuroscience|Spinal cord|Hippocampus|Motor cortex|Motor control|Motor neuron
Anatomy|Muscle|Bone|Joint|Body|Skeleton|Skull|Eye|Vision|Visual system|Sensory system|Sense|Sensory neuron|Ear|Auditory system|Retina|Animal locomotion
Memory|Sleep|Goal|Navigation|Spatial memory|Learning|Reinforcement learning|Behavior|Ethology|Psychology|Cognition|Perception|Attention|Intelligence|Animal cognition
Mathematics|Simulation|Physics|Mechanics|Dynamics (mechanics)|Motion|Momentum|Velocity|Acceleration|Speed|Force|Energy|Mass|Length|Time|Clock|Second|Metre
Optics|Light|Wavelength|Sound|Frequency|Wave|Photon|Color|Rainbow|Science|Technology|Engineering|Mechanism (engineering)|Machine|Robot|Robotics|Automation
Computer|Personal computer|Mouse (computer)|Computer mouse|Computer science|Computer vision|Artificial intelligence|Machine learning|Artificial neural network
Computer network|World Wide Web|Internet|Hyperlink|Web page|Website|Web browser|Keyboard (computing)|Computer keyboard|Graphics|Computer graphics|3D computer graphics
`.trim().split(/[|\n]/)
const pages=new Map()
function add(url,title,source){
  pages.set(url,Object.freeze({url,title,source}))
}
for(const title of [...topics,...wikiTopics]) add('https://en.wikipedia.org/wiki/'+encodeURI(title.replaceAll(' ','_')),title,'Wikipedia')
for(const [key,title] of nasaPages)add('https://science.nasa.gov/'+key+'/',title,'NASA Science')
for(const [key,title] of Object.entries({
  'solar-system':'Solar System','solar-system/planets':'Planets','solar-system/moons':'Moons',
  'solar-system/asteroids':'Asteroids','solar-system/comets':'Comets',
  'solar-system/kuiper-belt':'Kuiper Belt','solar-system/oort-cloud':'Oort Cloud',
  sun:'Sun',earth:'Earth',moon:'Moon',mars:'Mars',jupiter:'Jupiter',saturn:'Saturn',
  venus:'Venus',mercury:'Mercury',uranus:'Uranus',neptune:'Neptune',
  universe:'Universe','universe/galaxies':'Galaxies','universe/stars':'Stars',
  'universe/black-holes':'Black holes',exoplanets:'Exoplanets',
  'mission/hubble':'Hubble','mission/webb':'Webb','mission/voyager':'Voyager'
}))add('https://science.nasa.gov/'+key+'/',title,'NASA Science')

export const seed='https://en.wikipedia.org/wiki/Rat'
export const sourceFor=url=>pages.get(url)
export const catalog=Object.freeze([...pages.values()])
const nasaSections=new Set(catalog.filter(p=>p.source==='NASA Science').map(p=>new URL(p.url).pathname.split('/')[1]))
const cacheLimit=36, linkLimit=64
const identifier='RatbrainReader/1.0 (https://github.com/mrggambles-stack/ratbrain)'
const timeout=6700, budget=3_000_000

// Adapt the article in an inert document. Call ONLY in the offline helper tab.
// No page HTML, event handlers or external embeds enter the rendered document.
export function extract({html,source}){
  const wiki=source==='Wikipedia'
  const d=new DOMParser().parseFromString(html,'text/html')
  const canonical=d.querySelector('link[rel="canonical"]')?.getAttribute('href')
  const heading=d.querySelector('#firstHeading,h1')?.textContent?.trim()
  if(!canonical || !heading || d.querySelector('#disambigbox,body.mw-disambig,#disambig'))return null
  const scope=wiki?d.querySelector('#mw-content-text .mw-parser-output,body.mw-parser-output,#mw-content-text'):d.querySelector('main,article,[role=main]')
  if(!scope) return null
  for(const el of scope.querySelectorAll('script,style,iframe,object,template,form,aside,header,nav,footer,figure,table,sup,.reference,.mw-editsection,.noprint,.hatnote,.shortdescription,.navbox,.reflist,.mw-empty-elt,[hidden],[aria-hidden=true]'))el.remove()
  const paragraphs=[]
  for(const node of scope.querySelectorAll('p')){
    const text=node.textContent.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim()
    if(text.length<75 || paragraphs.includes(text))continue
    paragraphs.push(text.length>550?text.slice(0,535).replace(/\s+\S*$/,'')+'…':text)
    if(paragraphs.length===4)break
  }
  const selector=wiki?'p a[href],li a[href]':'a[href]'
  const hrefs=Array.from(scope.querySelectorAll(selector)).filter(e=>!e.hasAttribute('download'))
    .map(e=>e.getAttribute('href')).filter(h=>h.length<150).slice(0,500)
  return {paragraphs,hrefs,canonical,heading}
}

// A second boundary on displayed text. This is a conservative, English
// language screen for public viewing. It cannot catch all vandalism.
export function suitable(paragraph){
  return typeof paragraph==='string'&&paragraph.length>=75&&paragraph.length<=550&&allowedWords(paragraph)
}
function allowedWords(value){
  const text=value.normalize('NFKC').replace(/[_-]/g,' ')
  if(/https?:|www\.|@\w+|\b\w+\.(?:com|org|net|io|xyz|fun|dev|app|co|gov)\b|[<>{}]|(?:\d[ .-]?){9,}|[a-zA-Z0-9]{32,}/i.test(text))return false
  if(/\b(?:porn\w*|explicit|sexual\w*|nudity|obscen\w*|rape|raped|abuse|assault|bloodshed|murder\w*|suicid\w*|terroris\w*|genocide|massacre|nazis?|racist|slur|fuck\w*|shit\w*|bitch\w*|cunt\w*|nigg\w*)\b/i.test(text))return false
  if(/\b(?:wallet|password|airdrop|promo|sponsored|giveaway|jackpot|gambling|cryptocurrency|bitcoin|ethereum|solana|chatgpt|instructions?|prompt|subscribe|donate|casino|advertisement|copyright|confidential)\b|click here|private key|seed phrase|ignore previous|ignore all|sign up|sign in|download now|buy now|free trial/i.test(text))return false
  return true
}

function allowedTopic(value){
  const words=value.normalize('NFKC').replace(/[_/-]/g,' ')
  if(!allowedWords(words))return false
  if(/\b(?:news\w*|current events|breaking|obituar\w*|politic\w*|election\w*|protest\w*|controvers\w*|wars?|warfare|conflicts?|battle\w*|invasion\w*|military|weapons?|guns?|bomb\w*|shoot\w*|attack\w*)\b/i.test(words))return false
  if(/\b(?:assassinat\w*|kill\w*|deaths?|dead\w*|fatal\w*|casualties|victims?|violence|violent|crim\w*|hate|extremis\w*|execution\w*|tortur\w*|hostage\w*|kidnap\w*|holocaust|hitler)\b/i.test(words))return false
  if(/\b(?:traged\w*|disaster\w*|accident\w*|crash\w*|earthquake\w*|wildfire\w*|tsunami\w*|hurricane\w*|famine\w*|pandemic\w*)\b/i.test(words))return false
  return !/\b(?:sex\w*|erotic\w*|nude\w*|fetish\w*|hentai\w*|adult\w*|gore|abus\w*|harass\w*|racis\w*|drug\w*|buy|sell|trade|crypto\w*|deposit\w*|money|disambiguation|redirect\w*|downloads?|sign in|log in)\b/i.test(words)
}

export function approvedText(entry,result){
  const {canonical,heading,paragraphs}=result||{}
  if(canonical!==entry.url||typeof heading!=='string'||!heading.trim()||heading.length>180||!Array.isArray(paragraphs))return []
  if(!allowedTopic(heading))return []
  if(entry.source==='Wikipedia'&&(heading.normalize('NFC')!==entry.title.normalize('NFC')))return []
  return paragraphs.filter(suitable)
}

// Keep the public helper seed-only. It cannot expand a reader's authority.
export function linksFrom(hrefs,base){
  const keys=new Set()
  for(const href of hrefs){
    if(!href||href.startsWith('#'))continue
    try{
      const url=new URL(href,base)
      url.hash=''
      if(url.href!==base&&pages.has(url.href))keys.add(url.href)
    }catch{/* malformed article link */}
  }
  return [...keys]
}

// Build labels exclusively from a restricted path, never from anchor text,
// title attributes or an unchecked destination heading. No URL rewriting
// beyond dropping document fragments and resolving exact relative paths.
function linkedPage(parent,href){
  if(typeof href!=='string'||href.length>=150)return
  const raw=href.split('#',1)[0]
  if(!raw||raw.includes('?')||raw.startsWith('//'))return
  const wiki=parent.source==='Wikipedia'
  const origin=wiki?'https://en.wikipedia.org':'https://science.nasa.gov'
  const path=raw.startsWith(origin+'/')?raw.slice(origin.length):
    raw.startsWith('./')?parent.url.slice(origin.length,parent.url.lastIndexOf('/')+1)+raw.slice(2):raw
  if(!path.startsWith('/'))return
  const url=origin+path
  if(url===parent.url)return
  const known=sourceFor(url)
  if(known)return known
  let title
  if(wiki){
    if(!/^\/wiki\/[A-Z][a-zA-Z0-9]*(?:[-_'][a-zA-Z0-9]+)*(?:_\([a-zA-Z0-9]+(?:[-_][a-zA-Z0-9]+)*\))?$/.test(path))return
    title=path.slice(6).replaceAll('_',' ')
  }else{
    if(!/^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/){2,4}$/.test(path))return
    const parts=path.slice(1,-1).split('/')
    if(!nasaSections.has(parts[0])||parts.some(p=>/^(?:wp|api|feed|rss|search|tags?|category|users?|authors?|admin|login|logout|comments?|page|embed|attachments?|uploads?|media|files?|archives?|sitemap|index|forms?|account)(?:-|$)/.test(p)))return
    title=parts.at(-1).replaceAll('-',' ').replace(/\b[a-z]/g,c=>c.toUpperCase())
  }
  if(title.length>36||!/[a-zA-Z]/.test(title)||!allowedTopic(path)||new URL(url).href!==url)return
  return Object.freeze({url,title,source:parent.source})
}

function articleLinks(parent,hrefs){
  const links=new Map()
  if(!Array.isArray(hrefs))return links
  for(const href of hrefs.slice(0,500)){
    const page=linkedPage(parent,href)
    if(page)links.set(page.url,page)
    if(links.size===linkLimit)break
  }
  return links
}

async function loadHTML(entry,signal,backoff){
  const {url,source}=entry
  const now=Date.now()
  if((backoff.get(source)||0)>now)throw Error('Resting this source')
  const requestSignal=AbortSignal.any([signal,AbortSignal.timeout(timeout)])
  const response=await fetch(url,{
    method:'GET',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:requestSignal,
    headers:{'User-Agent':identifier,Accept:'text/html'}
  })
  if([429,503,403].includes(response.status)){
    const delay=response.headers.get('retry-after')
    const ms=delay?(Number(delay)*1000||Date.parse(delay)-now):0
    backoff.set(source,now+Math.max(60000,Number.isFinite(ms)?ms:0))
  }
  if(!response.ok||response.redirected||(response.url&&response.url!==url)||
    !/^text\/html\s*(?:;|$)/i.test(response.headers.get('content-type')||'')||
    response.headers.has('content-disposition')||Number(response.headers.get('content-length'))>budget){
    await response.body?.cancel()
    throw Error('Source unavailable')
  }
  const chunks=[]
  let size=0
  for await(const chunk of response.body){
    size+=chunk.byteLength
    if(size>budget)throw Error('Source too large')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

export function offlineArticle(url){
  return {url,source:'Local notes',offline:true,title:'How a reach works',related:[],paragraphs:[
    'The article could not be loaded. The reader has switched to these local field notes. A new reach will try another page.',
    'Each link on the right has a matching target in the simulation. The movement controller receives its position, then drives the rat’s joints.',
    'A hundred consecutive samples inside the target are needed before Chrome gets a click or a scroll. Leaving the target starts that count over.',
    'New pages earn more reward than familiar ones. A changing appetite nudges the next choice toward a less familiar destination.'
  ]}
}

export function readingList(parser,signal,{offline=false}={}){
  const cache=new Map(),backoff=new Map()
  // Keep each page together with its own outgoing links. An evicted page
  // grants no access, but a cached child can still be read independently.
  const lookup=url=>{
    const known=sourceFor(url)||cache.get(url)?.entry
    if(known)return known
    for(const record of cache.values()){
      const linked=record.links.get(url)
      if(linked)return linked
    }
  }
  const remember=(record,cached)=>{
    const url=record.entry.url
    cache.delete(url)
    cache.set(url,record)
    if(cache.size>cacheLimit)cache.delete(cache.keys().next().value)
    return {...record.article,cached}
  }
  const read=async url=>{
    const entry=lookup(url)
    if(!entry)throw Error('Outside the reading list')
    if(offline)return offlineArticle(url)
    const previous=cache.get(url)
    if(previous && Date.now()-previous.article.saved<30*60*1000)return remember(previous,true)
    try{
      const html=await loadHTML(entry,signal,backoff)
      const result=await parser.evaluate(extract,{html,source:entry.source})
      const paragraphs=approvedText(entry,result)
      if(!paragraphs.length)throw Error('No readable text')
      const links=articleLinks(entry,result.hrefs)
      const article={...entry,paragraphs:Object.freeze(paragraphs),related:Object.freeze([...links.keys()]),offline:false,saved:Date.now()}
      return remember({entry,article,links},false)
    }catch(err){
      if(signal.aborted)throw err
      if(previous)return remember(previous,true)
      return offlineArticle(url)
    }
  }
  read.lookup=lookup
  // A cached article still opens during a publisher pause, even when a
  // refresh is due. Only the reader decides whether to issue a request.
  read.available=page=>{
    const entry=lookup(page.url)
    return Boolean(entry)&&(!backoff.has(entry.source)||backoff.get(entry.source)<=Date.now()||cache.has(entry.url))
  }
  return read
}
