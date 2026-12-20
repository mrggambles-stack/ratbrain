// A live inspection of the SCAMPER controller. Nothing here simulates activity.
// Inputs can be a fresh state or a frame from a recorded run, in any order.
const stages = [
  ['Target policy', '16 adjustments', 'Uses the target and body state to adjust the predicted movement.'],
  ['Motion prior', '16 predictions', 'Predicts the next movement from the body’s recent state.'],
  ['Motor decoder', '38 commands', 'Turns the adjusted prediction and body state into motor commands.']
]

// The actuator order is fixed by simulation/rodent_no_tail_collisions.xml.
// Use body regions rather than imply a commanded torque is an angle or force.
const regions = [
  [3, 'Lower back'], [6, 'Neck'], [8, 'Tail'], [11, 'Left hip'],
  [12, 'Left knee'], [13, 'Left ankle'], [14, 'Left toe'], [17, 'Right hip'],
  [18, 'Right knee'], [19, 'Right ankle'], [20, 'Right toe'], [21, 'Head'],
  [22, 'Jaw'], [27, 'Left shoulder'], [28, 'Left elbow'], [29, 'Left wrist'],
  [30, 'Left paw'], [35, 'Right shoulder'], [36, 'Right elbow'], [37, 'Right wrist'],
  [38, 'Right paw']
]
const text = (node, value) => {
  if (node.textContent !== value) node.textContent = value
}
const ms = us => (us / 1000).toFixed(2) + ' ms'
const shape = n => Array.isArray(n) && n.length === 3
const vector = (v, count) => Array.isArray(v) && v.length === count && v.every(Number.isFinite)
const valid = n => n && vector(n.us, 3) && shape(n.output) && shape(n.hidden) &&
  n.output.every((v,i) => vector(v,i === 2 ? 38 : 16)) &&
  n.hidden.every(columns => shape(columns) && columns.every(values => vector(values,8)))

function stageMarkup([name, width, description]) {
  const dots = Array.from({length:24}, (_,i) =>
    '<circle cx="' + (6 + 16 * Math.floor(i/8)) + '" cy="' + (3 + 6 * (i%8)) + '" r="2.3"/>').join('')
  return '<button type="button" class="nn-stage" aria-pressed="false" aria-label="' + name + '. ' + width + '. ' + description + '">' +
    '<span class="nn-name">' + name + '<span>' + width + '</span></span>' +
    '<svg class="nn-dots" viewBox="0 0 44 48" aria-hidden="true">' + dots + '</svg>' +
    '<svg class="nn-bars" viewBox="0 -1 1 2" preserveAspectRatio="none" aria-hidden="true">' +
      '<path class="nn-zero" d="M0 0H1"/><path class="nn-plus"/><path class="nn-minus"/>' +
    '</svg></button>'
}

function paint(button) {
  const dots = button.querySelectorAll('circle')
  const bars = button.querySelector('.nn-bars')
  const positive = button.querySelector('.nn-plus')
  const negative = button.querySelector('.nn-minus')
  const zero = button.querySelector('.nn-zero')
  return (hidden, output, scale) => {
    // One column per hidden layer. Dots encode mean activation magnitude
    // within eight equal, consecutive groups. The color scale saturates at 1.
    for(let c=0;c<3;c++)for(let j=0;j<8;j++){
      dots[8*c+j].style.opacity = Math.min(1,hidden[c][j]).toFixed(2)
    }
    // The motion prior is unbounded. Its axis expands to accommodate outliers.
    const n=output.length
    bars.setAttribute('viewBox','0 -1 '+n+' 2')
    zero.setAttribute('d','M0 0H'+n)
    let plus='',minus=''
    output.forEach((v,i)=>{
      const line='M'+(i+0.5)+' 0V'+(-v/scale).toFixed(4)
      if (v>0) plus+=line
      if (v<0) minus+=line
    })
    positive.setAttribute('d',plus)
    negative.setAttribute('d',minus)
  }
}

export function mountNetwork(container) {
  container.classList.add('movement-net')
  container.innerHTML = `
    <div class="instrument-title">
      <h2>
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <circle cx="4" cy="6" r="2.5"/><circle cx="4" cy="18" r="2.5"/>
          <circle cx="19" cy="12" r="2.5"/><path d="m6.5 6 4 6h6M6.5 18l4-6"/>
        </svg>
        Neural networks
      </h2>
      <div class="nn-toolbar">
        <span class="nn-time"></span>
        <button class="nn-freeze" type="button" disabled>Freeze</button>
      </div>
    </div>
    <div class="nn-flow">
      ${stages.map(stageMarkup).join('')}
      <span aria-hidden="true" class="nn-merge">
        <svg viewBox="0 0 80 140" preserveAspectRatio="none">
          <path d="M0 35H14C34 35 22 70 40 70H80M0 105H14C34 105 22 70 40 70"/>
        </svg>
        <span>+</span>
      </span>
    </div>
    <div class="nn-info"><span class="nn-caption"></span><span class="nn-value"></span></div>`

  const buttons = [...container.querySelectorAll('.nn-stage')]
  const freeze = container.querySelector('.nn-freeze')
  const time = container.querySelector('.nn-time')
  const caption = container.querySelector('.nn-caption')
  const value = container.querySelector('.nn-value')
  const painters = buttons.map(paint)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const hover = matchMedia('(hover:hover) and (pointer:fine)')
  let fixed = -1, pointed = -1, focused = -1, frozen = false
  let latest, displayed, run, previousPhase, previousTick
  let lastDraw = 0, lastText = 0, pending
  const scale = (n,index) => index === 1 ? Math.max(12,Math.ceil(Math.max(...n.output[1].map(Math.abs)))) : 1

  function inspect(){
    const i=pointed>=0 ? pointed : focused>=0 ? focused : fixed
    const n=displayed
    if(!n)return
    const j=i===-1?2:i
    const output=n.output[j]
    const peak=output.reduce((high,v,k)=>Math.abs(v)>Math.abs(output[high])?k:high,0)
    const label=j===2?regions.find(([limit])=>peak<limit)[1]:'Output '+(peak+1)
    const number=output[peak]
    const signed=(number<0?'−':'+') + Math.abs(number).toFixed(2)
    text(caption,i===-1?'Dots show hidden activity. Bars show outputs. Select a stage to inspect it.':stages[j][2])
    text(value,(i===-1?'Peak command':ms(n.us[i])+'   Scale ±'+scale(n,i))+'   '+label+' '+signed)
    text(time,'CPU '+ms(n.us[0]+n.us[1]+n.us[2]))
    buttons.forEach((button,index)=>{
      button.toggleAttribute('data-detail',index===i)
      button.setAttribute('aria-pressed',String(fixed===index))
    })
    lastText=performance.now()
  }
  function refresh(){
    clearTimeout(pending)
    pending=undefined
    if(!latest||frozen)return
    const first=!displayed
    displayed=latest
    painters.forEach((draw,i)=>draw(displayed.hidden[i],displayed.output[i],scale(displayed,i)))
    lastDraw=performance.now()
    if(first||lastDraw-lastText>250||previousPhase!=='running')inspect()
  }
  function setFrozen(on){
    frozen=on
    text(freeze,on?'Unfreeze':'Freeze')
    freeze.setAttribute('aria-label',on?'Unfreeze network readings':'Freeze network readings')
    if(!on)refresh()
  }
  function unavailable(message){
    latest=displayed=null
    pointed=focused=-1
    clearTimeout(pending)
    pending=undefined
    setFrozen(false)
    freeze.disabled=true
    text(caption,message)
    text(time,'')
    text(value,'')
    container.toggleAttribute('data-waiting',true)
    buttons.forEach(button=>{button.disabled=true})
  }
  freeze.addEventListener('click',()=>setFrozen(!frozen))
  buttons.forEach((button,i)=>{
    button.addEventListener('pointerenter',event=>{
      if(hover.matches&&event.pointerType==='mouse'){pointed=i;inspect()}
    })
    button.addEventListener('pointerleave',()=>{pointed=-1;inspect()})
    button.addEventListener('focus',()=>{
      if(button.matches(':focus-visible')){focused=i;inspect()}
    })
    button.addEventListener('blur',()=>{focused=-1;inspect()})
    button.addEventListener('click',()=>{
      fixed=fixed===i?-1:i
      if(fixed===-1)pointed=focused=-1
      inspect()
    })
    button.addEventListener('keydown',event=>{
      if(event.key==='Escape'){
        fixed=pointed=focused=-1
        inspect()
      }
    })
  })
  unavailable('Waiting for network readings…')
  return state=>{
    const n=state.pose?.network
    const sameRun=run===state.runId&&!(state.t<previousTick)
    const change=previousPhase!==state.phase
    previousTick=state.t
    previousPhase=state.phase
    run=state.runId
    if(!sameRun||state.phase==='loading'||state.phase==='error'){
      unavailable(state.phase==='error'?'Network readings interrupted.':'Waiting for network readings…')
      if(state.phase==='error'||state.phase==='loading')return
    }
    if(!valid(n)){
      if(n===null&&displayed)return
      unavailable(state.mode==='replay'?'No network readings in this recording.':'Waiting for network readings…')
      return
    }
    if(!latest){
      container.removeAttribute('data-waiting')
      buttons.forEach(button=>{button.disabled=false})
      freeze.disabled=false
    }
    latest=n
    if(frozen)return
    const delay=(reduced.matches?500:64)-(performance.now()-lastDraw)
    if(!displayed||change||delay<=0)refresh()
    else pending??=setTimeout(refresh,delay)
  }
}
