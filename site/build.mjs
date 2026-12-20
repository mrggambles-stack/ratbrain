import { build } from 'esbuild'
import { mkdirSync,writeFileSync,readFileSync,copyFileSync,cpSync,readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join,extname } from 'node:path'
import { metadata,repo } from './details.mjs'
const out='site/dist'
mkdirSync(out,{recursive:true})
const html=readFileSync('public/index.html','utf8')
  .replace('<html lang="en">','<html lang="en" data-spectator data-theme="dark">')
  .replace(/  <script type="importmap".*<\/script>/,'')
  .replace('  <title>', `  <link rel="canonical" href="${metadata.website}">
  <meta property="og:url" content="${metadata.website}">
  <meta property="og:title" content="Ratbrain | A rat at the controls">
  <meta property="og:image" content="${metadata.image}">
  <title>`)
  .replace('Watch a simulated rat steer a cursor through an offline Solana launch rehearsal. Inspect the movements and download the evidence.', 'Watch a virtual rat move a cursor, explore the web and earn a click. See its movement networks at work.')
  .replaceAll('href="/source.zip"','href="'+repo+'" target="_blank" rel="noopener noreferrer"')
  .replaceAll(' download>','>').replace('Download source code as ZIP','View source code on GitHub').replace('Download source','View on GitHub')
  .replace('<p>A virtual rat','<p id="caption">A virtual rat')
  .replace('<div class="instruments">','<div id="broadcast" class="notice" role="status" hidden></div><div class="instruments">')
  .replace('<span>Local rehearsal only. No coin is issued and no funds move.</span>','<span id="afterword">Recorded rehearsal. No transaction was submitted.</span>')
  .replace('<p>Compare the cursor','<p id="proof-caption">Compare the cursor')
  .replace('<h2>Rehearsal record','<h2 id="proof-head">Rehearsal record')
  .replace('<h2>Local receipt','<h2 id="receipt-head">Local receipt')
  .replace('<p>The receipt’s','<p id="explain-digest">The receipt’s')
  .replace(/<p>After a run, choose.*?<\/p>/,'<p>The website plays a recorded run when the experiment is offline. During a launch attempt, the live feed takes over. The observer cannot move the pointer or interact with a wallet.</p>')
  .replace(/<p>The final click prepares.*?<\/p>/,'<p>In a rehearsal, the last hold checks an unsigned Pump instruction. During an authorized launch it releases one wallet-approved creation transaction. Only a verified on-chain result counts as a launch.</p>')
for(const id of ['caption','afterword','broadcast','proof-caption','proof-head','receipt-head','explain-digest'])if(!html.includes('id="'+id+'"'))throw Error(id)
writeFileSync(out+'/index.html',html)
writeFileSync(out+'/ratbrain.json',JSON.stringify(metadata))
for(const name of ['mark.svg','site.css','desk.css','network.css','studio.css','fonts'])cpSync('public/'+name,out+'/'+name,{recursive:true})
for(const name of ['artwork.png','replay.bin'])copyFileSync('site/'+name,out+'/'+name)
await build({entryPoints:['public/app.js'],outfile:out+'/app.js',bundle:true,format:'esm',minify:true,legalComments:'inline',target:'es2022'})
const manifest={}
for(const key of readdirSync(out,{recursive:true,withFileTypes:true})){
  if(!key.isFile())continue
  const path=join(key.parentPath,key.name).replaceAll('\\','/').slice(out.length)
  if(!/^\/(index\.html|app\.js|site\.css|desk\.css|network\.css|studio\.css|artwork\.png|mark\.svg|ratbrain\.json|replay\.bin|fonts\/(plex|schibsted|instrument|italic|archivo)(-LICENSE\.txt|\.woff2))$/.test(path))throw Error('Unexpected asset '+path)
  const b=readFileSync(out+path)
  manifest[path]={hash:createHash('sha256').update(b.toString('base64')+extname(path).slice(1)).digest('hex').slice(0,32),size:b.length}
}
writeFileSync('site/manifest.tmp',JSON.stringify(manifest))
console.log('Public assets',Object.keys(manifest))
