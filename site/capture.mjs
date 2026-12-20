// Record the actual experiment. No wallet, RPC connection or operator code.
import { chromium } from 'playwright-core'
import { writeFileSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { Experiment } from '../computer/run.mjs'
import { verifyRun } from '../tools/verify.mjs'
const frames=[]
let lastScreen, start
const trial=new Experiment({publish(s){
  if(!s.pose)return
  start??=performance.now()
  const dt=Math.round(performance.now()-start)
  const screen=trial.image===lastScreen?undefined:trial.image
  lastScreen=trial.image
  frames.push(JSON.stringify({dt,...s,screen},(k,v)=>typeof v==='number'?+v.toFixed(6):v))
}})
try{
  await trial.run()
  const record=trial.export()
  console.log(verifyRun(record))
  const pack=gzipSync('{"record":'+JSON.stringify(record)+',"frames":['+frames.join(',')+']}',{level:9})
  console.log('Rehearsal',frames.length,'frames',pack.length,'bytes')
  writeFileSync('site/replay.bin',pack)
}finally{await trial.close()}
const browser=await chromium.launch({channel:process.env.RAT_BROWSER||'chrome',chromiumSandbox:true})
try{
  const page=await browser.newPage({viewport:{width:512,height:512},offline:true})
  const logo=readFileSync('public/mark.svg','utf8')
  await page.setContent('<style>body{margin:0;display:grid;place-items:center;height:100vh;background:#080c12}svg{width:80%}</style>'+logo)
  await page.screenshot({path:'site/artwork.png'})
}finally{await browser.close()}
