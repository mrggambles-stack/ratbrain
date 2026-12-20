import { catalog, sourceFor } from './sources.mjs'

const clamp=n=>Math.min(1,Math.max(0,n))
const round=n=>Math.round(n*10000)/10000
const retrySeconds=30*60
// Session-only history for the selector. The reader separately determines
// which destinations are still reachable, regardless of past visits.
function remember(history,url,value){
  history.delete(url)
  history.set(url,value)
  if(history.size>4096)history.delete(history.keys().next().value)
}

// A selector outside the frozen movement model. It gets no wallet information,
// semantic model, article prose or arbitrary destinations.
export class Drive {
  constructor(random=Math.random,available=()=>true,lookup=sourceFor){
    this.random=random
    this.available=available
    this.lookup=lookup
    this.familiar=new Map()
    this.retryAt=new Map()
    this.elapsed=0
    this.lastGood=null
    this.hunger=.38
    this.novelty=0
    this.reward=0
    this.feedback=0
    this.depth=0
    this.visits=0
    this.scrolls=0
    this.total=0
    this.lastFailed=''
  }
  noveltyOf(url){return 1/(1+(this.familiar.get(url)||0))}
  // A failed page may be retried, but it does not compete as an unseen page
  // until a successful read. Its first real visit still earns the full reward.
  interest(url){return this.retryAt.has(url)?0:this.noveltyOf(url)}
  ready(page){return (this.retryAt.get(page.url)||0)<=this.elapsed && this.available(page)}
  advance(seconds){
    this.elapsed+=seconds
    this.hunger=clamp(this.hunger+.018*seconds)
  }
  pay(value){
    this.feedback=value
    this.reward=clamp(value)
    this.hunger=clamp(this.hunger-.55*this.reward)
    this.total+=value
  }
  entered(article,initial=false){
    this.depth=0
    this.lastFailed=''
    if(article.offline){
      remember(this.retryAt,article.url,this.elapsed+retrySeconds)
      this.novelty=0
      this.pay(-.60)
      return
    }
    this.lastGood=this.lookup(article.url)
    this.retryAt.delete(article.url)
    this.novelty=this.noveltyOf(article.url)
    remember(this.familiar,article.url,(this.familiar.get(article.url)||0)+1)
    this.visits++
    this.pay(initial?0:this.novelty)
  }
  scrolled(depth){
    const delta=clamp(depth)-this.depth
    this.depth=clamp(depth)
    this.scrolls++
    this.lastFailed=''
    this.pay(.25*Math.max(delta,0))
  }
  missed(id){this.lastFailed=id;this.pay(-.25)}
  sample(list,weight){
    const probs=list.map(weight)
    let r=this.random()*probs.reduce((a,b)=>a+b,0)
    return list.find((_,i)=>(r-=probs[i])<0) || list.at(-1)
  }
  options(article){
    // Real article outlinks are preferred. A visibly distinct jump to a new
    // article from another source lets the rat leave a site or a dead end.
    const picks=[],seen=new Set([article.url])
    const usable=catalog.filter(p=>!seen.has(p.url)&&this.ready(p))
    const related=article.related.map(this.lookup).filter(p=>p&&this.ready(p))
    for(let i=0;i<3;i++){
      if(i===0&&article.offline&&this.lastGood&&!seen.has(this.lastGood.url)&&this.lookup(this.lastGood.url)){
        picks.push({...this.lastGood,kind:'discover',id:'go0'})
        seen.add(this.lastGood.url)
        continue
      }
      const linked=i<2?related.filter(p=>!seen.has(p.url)):[]
      let candidates=linked.length?linked:usable.filter(p=>!seen.has(p.url))
      if(i===2){
        const other=candidates.filter(p=>p.source!==article.source)
        if(other.length)candidates=other
      }
      // Keep all three controls populated even if both publishers are down.
      if(!candidates.length)candidates=catalog.filter(p=>!seen.has(p.url))
      const page=this.sample(candidates,p=>.01+this.interest(p.url)**2)
      picks.push({...page,kind:linked.length?'related':'discover',id:'go'+i})
      seen.add(page.url)
    }
    return picks
  }
  choose(options,canScroll){
    const ready=options.filter(p=>this.ready(p))
    const actions=ready.length?ready:[...options]
    if(canScroll)actions.push({id:'wheel',kind:'scroll',title:'Scroll down'})
    return this.sample(actions,a=>{
      const factor=a.id===this.lastFailed ? .04 : 1
      // Fresh text is initially cheap. As the page runs out and hunger rises,
      // unseen destinations become more attractive than reading another screen.
      if(a.kind==='scroll')return factor*(this.depth===0?6.8:1.2)*(1-this.depth)*(1-.85*this.hunger)
      return factor*(a.kind==='related'?1:.52)*(.10+this.interest(a.url))*(.38+this.hunger*1.3)
    })
  }
  status(){
    return Object.fromEntries(['hunger','novelty','reward','feedback','visits','scrolls','total','depth'].map(k=>[k,round(this[k])]))
  }
}
