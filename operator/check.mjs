// Read-only service check. No wallet and no transaction construction.
import { createConnection } from '../issuer/index.mjs'
import { cap, verifyMetadata } from './flow.mjs'
import { metadata, uri } from '../site/details.mjs'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
if(process.argv.includes('--desk')){
  for(const file of ['once.json','attempt.json','finalized.json']){
    if(existsSync(new URL('../.operator/'+file,import.meta.url)))throw Error('Inspect the existing operator record before continuing.')
  }
  const get=path=>fetch('http://127.0.0.1:4740/'+path,{redirect:'error',signal:AbortSignal.timeout(4000)})
  const res=await get('api/state')
  if(!res.ok)throw Error('The local desk is unavailable.')
  const state=await res.json()
  if(!state.recorderEnabled)throw Error('Restart the idle desk to load the launch recorder.')
  for(const binary of ['ffmpeg','ffprobe']){
    execFileSync(binary,['-version'],{stdio:'ignore',windowsHide:true,timeout:6000})
  }
  await import('./movie/render.mjs')
  console.log('Launch recording enabled. Renderer, FFmpeg and FFprobe available.')
  if(state.mode!=='mainnet'||!['standby','connected'].includes(state.phase)||state.review||state.signature||
     state.mint||state.maxLamports!==cap)throw Error('Inspect the local desk before continuing.')
  if(state.observer!==metadata.website||state.metadata?.uri!==uri||state.metadata.name!==metadata.name||
     state.metadata.symbol!==metadata.symbol||state.metadata.description!==metadata.description)
    throw Error('The local desk is using different metadata. Check its version and restart it while idle.')
  const image=await get('artwork.png')
  if(!image.ok||!readFileSync(new URL('../site/artwork.png',import.meta.url)).equals(Buffer.from(await image.arrayBuffer())))
    throw Error('The launch desk artwork differs from the draft.')
  console.log('Desk and metadata agree.',{phase:state.phase,uri,limit:cap})
}
const {PublicKey}=createRequire(new URL('../issuer/package.json',import.meta.url))('@solana/web3.js')
const rpc=createConnection(process.env.RAT_SOLANA_RPC||undefined)
await verifyMetadata()
if(await rpc.getGenesisHash()!=='5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d')throw Error('Unexpected cluster')
const account=await rpc.getAccountInfo(new PublicKey('6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P'),'confirmed')
if(!account?.executable)throw Error('The Pump program is unavailable')
const latest=await rpc.getLatestBlockhash('confirmed')
console.log('Solana mainnet, executable Pump program, public metadata and artwork verified.',{expiryHeight:latest.lastValidBlockHeight})
