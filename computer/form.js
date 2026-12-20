// Always a local file in the separate, offline browser context.
const buttons = ['name','ticker','description','art','review','arm'].map(id => document.getElementById(id))
const [token,symbol,description,artwork,review,arm] = buttons
const data = {clicks:[],step:0}
window.trace = data
function next() {
  buttons[data.step].disabled=true
  data.step++
  if(buttons[data.step]) buttons[data.step].disabled=false
}
for(const [i,b] of buttons.entries()){
  b.addEventListener('click',event=>{
    if(i!==data.step || !event.isTrusted) return
    data.clicks.push({control:b.id, x:event.clientX,y:event.clientY, trusted:event.isTrusted})
  })
}
for (const b of [token,symbol,description]) {
  b.addEventListener('keydown',event=>{
    if(!event.isTrusted||event.key!=='Enter'||!b.value.trim()||data.clicks.at(-1)?.control!==b.id)return
    next()
  })
}
artwork.onclick=event=>{
  if(!event.isTrusted||data.step!==3)return
  artwork.classList.add('selected')
  artwork.append('ratbrain.svg')
  next()
}
review.onclick=event=>{
  if(!event.isTrusted||data.step!==4)return
  document.querySelector('main').hidden=true
  document.getElementById('summary').style.display='block'
  data.draft={name:token.value, symbol:symbol.value, description:description.value, artwork:'ratbrain.svg'}
  document.getElementById('summary-title').textContent=token.value+' ($'+symbol.value+')'
  document.getElementById('details').textContent=description.value
  next()
}
arm.onclick=event=>{
  if(!event.isTrusted||data.step!==5)return
  arm.hidden=true
  arm.style.display='none'
  document.getElementById('status').textContent=document.documentElement.dataset.launch?'Final hold captured. Checking the run…':'Checking the local instruction…'
  next()
}
