import { catalog, sourceFor } from './sources.mjs'

const clamp=n=>Math.min(1,Math.max(0,n))
const round=n=>Math.round(n*10000)/10000

// A selector outside the frozen movement model. It gets no wallet information,
// semantic model, article prose or arbitrary destinations.
export class Drive {
  constructor(random=Math.random){
    this.random=random
    this.familiar=new Map()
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
  advance(seconds){this.hunger=clamp(this.hunger+.018*seconds)}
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
      this.novelty=0
      this.pay(-.60)
      return
    }
    this.novelty=this.noveltyOf(article.url)
    this.familiar.set(article.url,(this.familiar.get(article.url)||0)+1)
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
    for(let i=0;i<3;i++){
      const linked=i<2 && article.related.filter(url=>!seen.has(url)).map(sourceFor).filter(Boolean)
      const candidates=linked?.length?linked:catalog.filter(p=>!seen.has(p.url) && (i<2 || p.source!==article.source))
      const page=this.sample(candidates,p=>.01+this.noveltyOf(p.url)**2)
      picks.push({...page,kind:linked?.length?'related':'discover',id:'go'+i})
      seen.add(page.url)
    }
    return picks
  }
  choose(options,canScroll){
    const actions=canScroll?[...options,{id:'wheel',kind:'scroll',title:'Scroll down'}]:options
    return this.sample(actions,a=>{
      const factor=a.id===this.lastFailed ? .04 : 1
      // Fresh text is initially cheap. As the page runs out and hunger rises,
      // unseen destinations become more attractive than reading another screen.
      if(a.kind==='scroll')return factor*(this.depth===0?6.8:1.2)*(1-this.depth)*(1-.85*this.hunger)
      return factor*(a.kind==='related'?1:.52)*(.10+this.noveltyOf(a.url))*(.38+this.hunger*1.3)
    })
  }
  status(){
    return Object.fromEntries(['hunger','novelty','reward','feedback','visits','scrolls','total','depth'].map(k=>[k,round(this[k])]))
  }
}
