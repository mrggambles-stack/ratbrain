import { getWallets } from '@wallet-standard/app'

const $ = id => document.getElementById(id)
const text = (id, value) => {
  if ($(id).textContent !== value) $(id).textContent = value
}
const visible = (id, show) => { $(id).hidden = !show }
const units = new Intl.NumberFormat(undefined, {maximumFractionDigits:9})
const amount = n => Number.isSafeInteger(n) && n >= 0 ? units.format(n / 1e9) + '\u00a0SOL' : 'Unavailable'
const chain = 'solana:mainnet'
const sign = 'solana:signTransaction'
const registry = getWallets()
const terminal = phase => ['submitted','finalized','failed','uncertain'].includes(phase)
let state, session, operation, warning = '', online = false, revision = 0

function appearance(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  $('theme').setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode')
  $('theme').querySelector('use').setAttribute('href', dark ? '#sun' : '#moon')
  document.querySelector('meta[name="theme-color"]').content = dark ? '#080b10' : '#fafaf8'
}
appearance(true)
$('theme').onclick = () => appearance(document.documentElement.dataset.theme !== 'dark')

function link(id, url) {
  const allowed = typeof url === 'string' && /^(https:\/\/|http:\/\/127\.0\.0\.1:)/.test(url)
  if (allowed) $(id).href = url
  else $(id).removeAttribute('href')
  visible(id, allowed)
  return allowed
}
function currentAccount() {
  return session?.wallet.accounts.find(account => account.address === session.address && supportedAccount(account))
}
function validReview(s) {
  const r = s?.review
  return s?.phase === 'review' && s.mode === 'mainnet' && s.wallet === currentAccount()?.address &&
    r?.wallet === s.wallet && r.name === 'Ratbrain' && r.symbol === 'RATBRAIN' &&
    r.name === s.metadata.name && r.symbol === s.metadata.symbol && r.uri === s.metadata.uri &&
    typeof r.uri === 'string' && r.uri.startsWith('https://') && r.mint && r.unsignedBase64 &&
    Number.isSafeInteger(s.expiresAt) && s.expiresAt > Date.now() &&
    [r.costLamports, r.feeLamports, r.balanceLamports, s.maxLamports].every(n => Number.isSafeInteger(n) && n >= 0) &&
    r.costLamports >= r.feeLamports && r.costLamports <= r.balanceLamports &&
    r.costLamports <= s.maxLamports && s.maxLamports <= 20_000_000
}

const stages = {
  standby: [0,'Connect a wallet','This wallet will pay the creation costs and receive creator fees. Connecting only shares its public address.'],
  connected: [0,'Wallet connected','Waiting for launch authorization. You’ll review the costs before signing.'],
  authorized: [1,'Ready to prepare','Build and simulate one creation on Solana. This step sends no funds.'],
  preparing: [1,'Preparing the launch','The first five clicks fill the form. The desk will simulate the cost before you sign.'],
  review: [1,'Review the launch','Signing approves one creation. If the rat holds the final target, the desk will submit it without another prompt.'],
  running: [2,'Rat at the controls','Your wallet has approved the creation. The last click releases the transaction.'],
  submitted: [3,'Waiting for Solana…','The transaction was submitted. Wait for a finalized result.'],
  finalized: [4,'Launch finalized','Solana confirmed the creation. Check the mint and transaction below.'],
  failed: [3,'Creation failed','Solana finalized a failed transaction. Review the signature and any network fee. The desk will not retry.'],
  uncertain: [3,'Result unconfirmed','Check this signature on Solana before taking any further action.'],
  error: [0,'Launch stopped','Check the details below. Disconnect to start again.']
}

function render() {
  if (!state) {
    if (!online) text('guide','Start the local launch desk to continue. Retrying…')
    return
  }
  const {phase, mode, wallet, review, metadata, progress, signature} = state
  const mainnet = mode === 'mainnet'
  const stopped = terminal(phase)
  const mint = state.mint || review?.mint || ''
  const active = wallet && wallet === currentAccount()?.address
  const [index, heading, guide] = stages[phase]
  text('network',mainnet ? 'Solana mainnet' : 'Test only')
  $('network').classList.toggle('test',!mainnet)
  text('description',metadata.description)
  text('limit',amount(state.maxLamports))
  link('watch',state.observer)
  visible('uri-row',link('uri',metadata.uri))
  text('uri',metadata.uri || '')
  visible('creator-row', wallet)
  text('creator',wallet || '')
  visible('mint-row',mint)
  text('mint',mint)
  for (const [i, step] of [...$('steps').children].entries()) {
    step.classList.toggle('done',i < index)
    if (index === i) step.setAttribute('aria-current','step')
    else step.removeAttribute('aria-current')
  }
  text('stage',!mainnet ? 'Test session' : heading)
  text('guide',!mainnet ? 'Signing and submission are disabled here.' :
    operation?.name === 'sign' ? 'Confirm in your wallet. Verify the mint and amount before you approve.' : guide)
  const reviewing = phase === 'review'
  visible('review',reviewing && review)
  let problem = !online ? 'Connection lost. Waiting for the local desk…' : state.error || warning
  if (reviewing && review) {
    text('balance',amount(review.balanceLamports))
    text('fee',amount(review.feeLamports))
    text('deposits',amount(review.costLamports - review.feeLamports))
    text('total',amount(review.costLamports))
    const seconds = Math.ceil((state.expiresAt - Date.now())/1000)
    text('remaining',seconds > 0 ? 'Approval window · ' + seconds + ' s' : 'Approval expired')
    if (active && !validReview(state)) problem ||= 'This review is invalid or expired. Cancel it and prepare a fresh transaction.'
  }
  visible('run',['preparing','running'].includes(phase) && progress)
  if (['preparing','running'].includes(phase) && progress) {
    const hold = Math.min(1, Math.max(0,progress.hold))
    $('hold').value = hold
    text('timing',hold.toFixed(2) + ' / 1 s')
    text('target',(progress.step + 1) + ' / 6 · ' + progress.label)
    text('clicks',progress.clicks + (progress.clicks === 1 ? ' click' : ' clicks') + ' recorded')
  }
  visible('receipt',signature && mainnet)
  text('signature',signature || '')
  link('chain',mainnet && signature && 'https://explorer.solana.com/tx/' + encodeURIComponent(signature))
  link('pump',mainnet && phase === 'finalized' && mint && 'https://pump.fun/coin/' + encodeURIComponent(mint))
  const movie = mainnet && phase === 'finalized' && state.movie
  visible('movie-status',movie)
  text('movie-status',movie === 'ready' ? 'Launch recording ready.' : movie === 'failed'
    ? 'Launch confirmed. Video export failed. Keep the recording and use the recovery command.' : 'Preparing your 1080p recording…')
  visible('movie-links',movie === 'ready')

  const reconnect = !active && ['standby','connected','authorized','review'].includes(phase)
  const button = reconnect ? (wallet ? 'Reconnect wallet' : 'Connect wallet') :
    phase === 'authorized' ? 'Prepare transaction' : reviewing ? 'Sign with wallet' : ''
  const cancel = ['connected','authorized','preparing','review','running'].includes(phase)
  if (mainnet && reconnect && wallet && !problem) problem = 'Reconnect the creator wallet shown here or disconnect to reset.'
  text('issue',problem)
  visible('issue',problem)
  text('do',operation?.name === 'sign' ? 'Waiting for wallet…' : operation?.name === 'prepare' ? 'Preparing…' : button)
  visible('connect-icon',reconnect)
  visible('primary',button && mainnet)
  $('primary').disabled = !online || !!operation || (!reconnect && reviewing && !validReview(state))
  visible('cancel',mainnet && cancel)
  text('cancel',phase === 'running' ? 'Cancel run' : 'Cancel')
  visible('disconnect',!stopped && (wallet || session))
  $('cancel').disabled = $('disconnect').disabled = !online || ['disconnect','cancel'].includes(operation?.name)
  visible('actions',!stopped && (button && mainnet || cancel && mainnet || wallet || session))
}

async function api(path = 'state', body) {
  const r = await fetch('/api/' + path,{
    method:body ? 'POST' : 'GET', cache:'no-store', redirect:'error',
    headers:body ? {'Content-Type':'application/json','X-Ratbrain':'1'} : {},
    body:body ? JSON.stringify(body) : undefined,
    signal:AbortSignal.timeout(body ? 45000 : 4500)
  })
  const data = await r.json()
  if (!r.ok) throw new Error(data.error || 'The local desk rejected this action.')
  if (!Object.hasOwn(stages,data.phase) || !data.metadata) throw new Error('Unexpected local response.')
  return data
}
function install(data) {
  if (data.phase !== state?.phase) warning = ''
  if (session && (terminal(data.phase) || data.wallet !== session.address)) release()
  state = data
  online = true
  render()
}
async function refresh() {
  const ticket = revision
  try {
    const updated = await api()
    if (ticket === revision) install(updated)
  } catch {
    if (ticket === revision) { online=false; render() }
  }
}
async function poll() {
  await refresh()
  setTimeout(poll,700)
}
async function act(name, work) {
  const token = {name}
  operation = token
  warning = ''
  revision++
  render()
  const current = () => operation === token
  try {
    const data = await work(current)
    if (current() && data) install(data)
  } catch (err) {
    if (current()) {
      warning = err.message || 'Couldn’t complete the action. Check the local desk.'
      await refresh()
    }
  } finally {
    if (current()) {
      revision++
      operation = null
      render()
    }
  }
}

function supportedWallet(w) {
  return w.chains?.includes(chain) && w.features?.['standard:connect']?.connect &&
    w.features['standard:events']?.on && w.features[sign]?.signTransaction &&
    w.features[sign].supportedTransactionVersions?.includes(0)
}
function supportedAccount(a) {
  return a.chains?.includes(chain) && a.features?.includes(sign) && a.publicKey?.length === 32
}
function release() {
  const old = session
  session = null
  old?.off?.()
  return old
}
function disconnect(changed = false) {
  const old = release()
  if (terminal(state?.phase)) return
  if (!changed && old) void Promise.resolve().then(() => old.wallet.features['standard:disconnect']?.disconnect()).catch(()=>{})
  return act('disconnect',async current => {
    const next = await api('disconnect',{})
    if (changed && current()) {
      install(next)
      warning='The wallet changed or disconnected. Select a wallet again.'
    }
    return next
  })
}
registry.on('unregister',(...removed)=>{
  if (session && removed.includes(session.wallet)) void disconnect(true)
  if ($('picker').open) chooseWallet()
})
registry.on('register',()=>{ if ($('picker').open && !operation) chooseWallet() })

const dialog = $('picker')
$('close').onclick = () => dialog.close()
dialog.addEventListener('close',()=>{
  if (operation?.name === 'connect') {
    operation=null
    revision++
    render()
  }
})
function choice(label, select) {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'secondary'
  b.textContent = label
  b.onclick = select
  $('options').append(b)
}
function chooseWallet() {
  const wallets = registry.get().filter(supportedWallet)
  text('picker-title','Choose a wallet')
  $('options').replaceChildren()
  text('picker-help',wallets.length ? 'Select a Solana wallet to share its public address.' :
    'No compatible wallet detected. Enable a Solana wallet extension that supports versioned transactions and reload.')
  wallets.forEach(wallet=>choice(wallet.name,()=>connect(wallet)))
  if (!dialog.open) dialog.showModal()
}
function connect(wallet) {
  if (operation) return
  return act('connect', async current => {
    $('options').replaceChildren()
    text('picker-help','Waiting for ' + wallet.name + '…')
    let accounts
    try {
      accounts = (await wallet.features['standard:connect'].connect()).accounts.filter(supportedAccount)
    } catch {
      if (current()) {
        chooseWallet()
        text('picker-help','Connection canceled. Choose a wallet to try again.')
      }
      return
    }
    if (!current() || !dialog.open) return
    if (state.wallet) accounts = accounts.filter(a=>a.address===state.wallet)
    if (!accounts.length) {
      chooseWallet()
      text('picker-help','Select a compatible account matching the creator address and try again.')
      return
    }
    const select = account => {
      dialog.close()
      return act('use',async active => {
        const next = state.wallet === account.address ? await api() : await api('connect',{wallet:account.address})
        if (!active() || next.wallet !== account.address || terminal(next.phase)) return next
        session = {wallet,address:account.address}
        session.off = wallet.features['standard:events'].on('change',({accounts,chains,features})=>{
          if (accounts && !accounts.some(a=>a.address===account.address && supportedAccount(a)) ||
            chains && !chains.includes(chain) || features && !features[sign]) void disconnect(true)
        })
        if (!currentAccount()) return disconnect(true)
        return next
      })
    }
    if (accounts.length === 1) return select(accounts[0])
    text('picker-title','Choose an account')
    text('picker-help','This address pays the creation costs and receives creator fees.')
    for (const a of accounts) choice(a.address,()=>select(a))
  })
}

async function approve(current) {
  const original = state
  if (!validReview(original)) throw new Error('This review is no longer available.')
  const matches = s => validReview(s) && s.review.unsignedBase64 === original.review.unsignedBase64 &&
    s.review.mint === original.review.mint && s.review.costLamports === original.review.costLamports
  const latest = await api()
  if (!current()) return
  if (!matches(latest) || !matches(state)) throw new Error('The review changed. Check the details again.')
  const tx = Uint8Array.from(atob(original.review.unsignedBase64), c=>c.charCodeAt(0))
  if (tx.length > 1232 || !tx.length) throw new Error('Unexpected transaction format.')
  let bytes
  try {
    const output = await session.wallet.features[sign].signTransaction({account:currentAccount(),chain,transaction:tx})
    bytes = output[0]?.signedTransaction
  } catch {
    throw new Error('Signature declined or unavailable. Retry while the review is valid or cancel.')
  }
  if (!current()) return
  if (!matches(state) || !matches(await api())) throw new Error('The review changed. The signature was discarded.')
  if (!current()) return
  if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > 1232) throw new Error('The wallet returned an invalid response.')
  // Only the operator checks and uses this partial signature. Never broadcast from this page.
  return api('signed',{signedBase64:btoa(String.fromCharCode(...bytes))})
}

$('primary').onclick = () => {
  if (operation || !online || state.mode !== 'mainnet') return
  if (!currentAccount()) return chooseWallet()
  if (state.phase === 'authorized') return act('prepare',()=>api('prepare',{}))
  if (state.phase === 'review') return act('sign',approve)
}
$('cancel').onclick = () => act('cancel',()=>api('cancel',{}))
$('disconnect').onclick = () => disconnect()
setInterval(()=>{ if (state?.phase === 'review') render() },250)
poll()
