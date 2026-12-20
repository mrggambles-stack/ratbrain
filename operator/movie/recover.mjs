// Rebuild an interrupted export from the original capture. No approval, signing or send path.
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {createConnection,verifyFinalized} from '../../issuer/index.mjs'
import {uri} from '../../site/details.mjs'
import {renderLaunch} from './render.mjs'

const folder=fileURLToPath(new URL('../../.operator/',import.meta.url))
const attempt=JSON.parse(readFileSync(join(folder,'attempt.json')))
if(!attempt.captureRef||attempt.uri!==uri)throw Error('No recording for this deployment.')
const {signature,wallet,mint}=attempt
const connection=createConnection(process.env.RAT_SOLANA_RPC||undefined)
const confirmed=await verifyFinalized({connection,signature,wallet,mint,uri})
console.log(await renderLaunch(folder,confirmed))
