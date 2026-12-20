// Read-only service check. No wallet and no transaction construction.
import { createConnection } from '../issuer/index.mjs'
import { verifyMetadata } from './flow.mjs'
import { createRequire } from 'node:module'
const {PublicKey}=createRequire(new URL('../issuer/package.json',import.meta.url))('@solana/web3.js')
const rpc=createConnection(process.env.RAT_SOLANA_RPC||undefined)
await verifyMetadata()
if(await rpc.getGenesisHash()!=='5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d')throw Error('Unexpected cluster')
const account=await rpc.getAccountInfo(new PublicKey('6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P'),'confirmed')
if(!account?.executable)throw Error('The Pump program is unavailable')
const latest=await rpc.getLatestBlockhash('confirmed')
console.log('Solana mainnet, executable Pump program, public metadata and artwork verified.',{expiryHeight:latest.lastValidBlockHeight})
