// A fresh run of the real offline form. This entry point has no wallet or RPC.
import { Experiment } from '../../computer/run.mjs'
import { outputs,recording,checkTape,readCapture } from './capture.mjs'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

const folder=join(outputs,'rehearsal')
const movie=recording()
const trial=new Experiment({publish(s){if(s.pose)movie.add(s,trial.image)}})
let ref
try{
  await trial.run()
  const record=trial.export()
  if(record.mode==='launch'||record.receipt?.submitted!==false||record.receipt.signatures!==0)
    throw Error('A completed unsigned rehearsal is required')
  ref=movie.save(folder,record)
  writeFileSync(join(folder,'rehearsal.json'),JSON.stringify(ref))
  const tape=readCapture(folder,ref)
  console.log('Recorded rehearsal',checkTape(tape),tape.frames.length,'poses',tape.screens.length,'screens')
}finally{await trial.close()}
if(!process.argv.includes('--capture-only')){
  const {renderRehearsal}=await import('./render.mjs')
  await renderRehearsal()
}
