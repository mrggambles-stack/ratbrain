const byId = id => document.getElementById(id)
const text = (id, value) => {
  const target = byId(id)
  if (target.textContent !== value) target.textContent = value
}
const dec = (n, precision) => Number.isFinite(n) ? n.toFixed(precision) : '–'
const pad = n => String(n).padStart(2, '0')
function elapsed(seconds) {
  const t = Math.max(0, Math.floor((seconds || 0) * 10))
  return pad(Math.floor(t / 600)) + ':' + pad(Math.floor(t / 10) % 60) + '.' + t % 10
}

function initPages() {
  const sections = [...document.querySelectorAll('[data-page]')]
  const links = [...document.querySelectorAll('.mast nav a')]
  const route = () => {
    const page = sections.find(el => '#' + el.dataset.page === location.hash) || sections[0]
    for (const el of sections) el.hidden = el !== page
    for (const a of links) {
      if (a.hash === '#' + page.dataset.page) a.setAttribute('aria-current', 'page')
      else a.removeAttribute('aria-current')
    }
    document.title = 'Ratbrain | ' + page.querySelector('h1').textContent
    return page
  }
  route()
  addEventListener('hashchange', () => {
    if (location.hash === '#content') return
    if (location.hash === '#instruments') {
      route()
      byId('instruments').scrollIntoView({block:'start'})
      byId('instruments').focus({preventScroll:true})
      return
    }
    const title = route().querySelector('h1')
    scrollTo(0, 0)
    title.tabIndex = -1
    title.focus({preventScroll: true})
  })
  document.querySelector('.skip').addEventListener('click', e => {
    e.preventDefault()
    byId('content').focus()
  })
}

function initAppearance(repaint) {
  const button = byId('appearance')
  const apply = dark => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    const paper = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()
    document.querySelector('meta[name="theme-color"]').content = paper
    button.querySelector('use').setAttribute('href', dark ? '#i-sun' : '#i-moon')
    button.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode')
    repaint()
  }
  let dark = true
  try { dark = localStorage.getItem('ratbrain-theme') !== 'light' } catch {}
  apply(dark)
  button.hidden = false
  button.addEventListener('click', () => {
    dark = !dark
    apply(dark)
    try { localStorage.setItem('ratbrain-theme', dark ? 'dark' : 'light') } catch {}
  })
}

// Keep a fixed eight-second history. Missing frames stay blank, never filled
// with generated values. One column is the latest readout in a 40 ms interval.
function initRaster() {
  const canvas = byId('motors')
  const brush = canvas.getContext('2d')
  const columns = 200
  const samples = new Array(columns)
  let accent
  let newest = -1
  let previousRun
  const paint = () => {
    if (!brush) return
    const width = canvas.width / columns
    brush.clearRect(0, 0, canvas.width, canvas.height)
    brush.fillStyle = accent
    const first = newest - columns + 1
    for (let i = Math.max(0, first); i <= newest; i++) {
      const sample = samples[i % columns]
      if (sample?.tick !== i) continue
      const height = canvas.height / sample.data.length
      for (let row = 0; row < sample.data.length; row++) {
        const amplitude = sample.data[row]
        if (!Number.isFinite(amplitude)) continue
        brush.globalAlpha = Math.max(0, Math.min(1, amplitude))
        brush.fillRect((i - first) * width, row * height, width, Math.max(1, height - 1))
      }
    }
    brush.globalAlpha = 1
  }
  const update = ({runId, t, activations, phase, samples:between}) => {
    const tick = Math.round(t * 25)
    if (runId !== previousRun || tick < newest || (phase === 'loading' && newest >= 0)) {
      previousRun = runId
      newest = -1
      samples.fill(null)
      text('channels', '')
      byId('waiting').hidden = false
      text('waiting', 'Waiting for motor commands…')
      paint()
    }
    if (!brush || phase === 'error') {
      text('waiting', brush ? 'Motor signal paused' : 'Canvas unavailable')
      byId('waiting').hidden = newest >= 0
      return
    }
    if (!activations?.length || phase === 'loading' || !Number.isFinite(tick) || tick === newest) return
    byId('waiting').hidden = true
    for (const item of between||[]) {
      if(item.tick>newest && item.tick<tick && item.data.length===32)samples[item.tick%columns]=item
    }
    newest = tick
    samples[tick % columns] = {tick, data: Float32Array.from(activations)}
    text('channels', activations.length + ' channels')
    paint()
  }
  new ResizeObserver(([{contentRect: box}]) => {
    if (!box.width) return
    const density = Math.min(devicePixelRatio, 2)
    canvas.width = Math.round(box.width * density)
    canvas.height = Math.round(box.height * density)
    paint()
  }).observe(canvas)
  return {
    update,
    theme() {
      accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()
      paint()
    }
  }
}

function writeEvents(id, events, empty) {
  const list = byId(id)
  if (!events.length) {
    const item = document.createElement('li')
    item.className = 'empty'
    item.textContent = empty
    list.replaceChildren(item)
    return
  }
  list.replaceChildren(...events.map(event => {
    const item = document.createElement('li')
    const time = document.createElement('time')
    time.textContent = elapsed(event.t)
    time.dateTime = 'PT' + (event.t || 0).toFixed(1) + 'S'
    const message = document.createElement('span')
    message.textContent = event.text
    item.append(time, message)
    return item
  }))
}

function writeSequence(steps, step, complete) {
  const progress = byId('steps')
  progress.replaceChildren(...steps.map((label, i) => {
    const item = document.createElement('li')
    const name = document.createElement('span')
    name.textContent = label
    item.append(name)
    if (complete || i < step) item.className = 'done'
    else if (i === step) item.setAttribute('aria-current', 'step')
    return item
  }))
  const target = steps[step]
  text('current', complete ? (steps.at(-1)==='Launch'?'Final hold complete':'Rehearsal complete')
    : target ? 'Step ' + (step + 1) + ' of ' + steps.length + ' / ' + target : 'Waiting for the first target…')
}

export function initUI({onExport, onPause, onRestart, onShuffle}) {
  initPages()
  const raster = initRaster()
  initAppearance(raster.theme)
  const toggle = byId('pause')
  const restart = byId('restart')
  const save = byId('export')
  const status = byId('mode')
  const warning = byId('warning')
  toggle.addEventListener('click', () => toggle.dataset.finished ? onShuffle() : onPause())
  restart.addEventListener('click', () => onRestart())
  save.addEventListener('click', () => onExport())

  let lastPhase, lastStep, lastLog, lastReceipt
  const draw = state => {
    const {
      phase, mode, t, speed, height, hold, x, y, step, steps = [], events = [],
      clicks = 0, attempt, runId, receipt, error
    } = state
    const ready = phase !== 'loading' && phase !== 'error'
    const done = phase === 'complete'
    const replay = mode === 'replay'
    const paused = phase === 'paused'
    const phaseKey = [phase, mode, error].join('-')
    if (phaseKey !== lastPhase) {
      lastPhase = phaseKey
      const stateDescription = {
        loading: 'Connecting…',
        running: replay ? 'Replay' : 'Simulation running',
        paused: replay ? 'Replay paused' : 'Simulation paused',
        complete: replay ? 'Replay complete' : 'Run complete',
        error: 'Run interrupted'
      }[phase] || 'Waiting'
      text('mode', stateDescription)
      text('run-state', stateDescription)
      status.dataset.state = phase
      toggle.disabled = !ready
      toggle.dataset.finished = done ? 'yes' : ''
      restart.disabled = phase === 'loading'
      toggle.querySelector('span').textContent = done ? 'Shuffle' : paused ? 'Resume' : 'Pause'
      toggle.querySelector('use').setAttribute('href', done ? '#i-shuffle' : paused ? '#i-play' : '#i-pause')
      if (done) toggle.title = 'Rearrange the four input rows and start a fresh run'
      else toggle.removeAttribute('title')
      byId('loading-note').hidden = phase !== 'loading'
      byId('desktop').toggleAttribute('data-unavailable',phase === 'error')
      warning.hidden = phase !== 'error'
      text('warning', phase === 'error' ? (error || 'The experiment stopped.') +
        (/reconnecting|restart/i.test(error || '') ? '' : ' Try restarting the rehearsal.') : '')
      text('receipt-note', done && !receipt ? 'No local receipt was returned for this run.'
        : phase === 'error' ? 'The experiment stopped before a receipt was available.'
        : 'The receipt appears when the rehearsal finishes.')
    }
    text('run-id', runId || 'Pending')
    save.disabled = !runId || !(events.length || receipt)
    if (receipt !== lastReceipt) {
      lastReceipt = receipt
      byId('receipt-view').hidden = !receipt
      byId('receipt-note').hidden = Boolean(receipt)
      text('instruction', receipt?.instruction || 'Unavailable')
      text('digest', receipt?.sha256 || receipt?.mint || 'Unavailable')
      text('receipt', receipt ? JSON.stringify(receipt, null, 2) : '')
    }
    const time = elapsed(t)
    text('clock', time)
    text('run-time', time)
    text('speed', ready ? dec(speed, 2) : '–')
    text('height', ready ? dec(height * 100, 1) : '–')
    text('held', ready ? dec(hold, 2) : '–')
    byId('meter').style.transform = 'scaleX(' + (ready ? Math.min(1, Math.max(0, hold || 0)) : 0) + ')'
    text('coords', ready && Number.isFinite(x) && Number.isFinite(y)
      ? 'x ' + Math.round(x * 500) + '  y ' + Math.round(y * 340) + ' px' : '')
    text('clicks', clicks + (clicks === 1 ? ' click' : ' clicks'))
    text('run-clicks', String(clicks))
    text('attempt', attempt && !done ? 'Target attempt ' + pad(attempt) : '')
    const seq = [step, ...steps, done].join('/')
    if (seq !== lastStep) {
      writeSequence(steps, step, done)
      lastStep = seq
    }
    const log = [runId, events.length, events.at(-1)?.t, events.at(-1)?.text, phase].join('/')
    if (lastLog !== log) {
      lastLog = log
      const empty = phase === 'error' ? 'No events were recorded.' : 'Waiting for the first event…'
      writeEvents('events', events.slice(-4).reverse(), empty)
      writeEvents('history', events, empty)
    }
    raster.update(state)
  }
  draw({phase:'loading'})
  return draw
}
