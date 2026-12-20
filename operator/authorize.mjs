// For the operator only, after a separate explicit request to start ONE launch.
// This command never handles keys or signatures. A matching wallet still needs to sign.
import { writeFileSync,renameSync,existsSync } from 'node:fs'
import { uri,metadata } from '../site/details.mjs'
const [flag,wallet,...extra]=process.argv.slice(2)
if(flag!=='--approve-one-create'||!wallet||extra.length)throw Error('Supply the expressly approved creator wallet and one-create flag.')
const response=await fetch('http://127.0.0.1:4740/api/state',{redirect:'error',signal:AbortSignal.timeout(4000)})
const state=await response.json()
if(!response.ok||state.mode!=='mainnet'||state.phase!=='connected'||state.wallet!==wallet||
  state.metadata.uri!==uri||state.metadata.name!==metadata.name||state.metadata.symbol!==metadata.symbol||
  state.maxLamports!==20000000||!state.session)throw Error('No matching connected wallet in standby.')
const path=name=>new URL('../.operator/'+name,import.meta.url)
if(existsSync(path('attempt.json'))||existsSync(path('once.json')))throw Error('Inspect the previous attempt.')
const temp=path('intent-'+state.session+'.tmp')
writeFileSync(temp,JSON.stringify({action:'authorize-one-creation',session:state.session,wallet,cap:state.maxLamports,
  expiresAt:Date.now()+15000}),{mode:0o600,flag:'wx'})
renameSync(temp,path('once.json'))
console.log('One preparation requested. Review the exact cost and transaction in the wallet desk.')
