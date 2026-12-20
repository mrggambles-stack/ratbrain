// Double-click entry point for the installed Windows project.
import {spawn} from 'node:child_process'
import {localServer} from '../server.mjs'
const port=4737
let server
try {
  server=await localServer(port)
  console.log('Ratbrain is running at '+server.origin+'\nLeave this window open while watching. Press Ctrl+C to stop.')
  process.once('SIGINT',async()=>{await server.close();process.exit()})
} catch(e) {
  if(e.code!=='EADDRINUSE')throw e
  const page=await fetch('http://127.0.0.1:'+port,{redirect:'error',signal:AbortSignal.timeout(3000)})
  if(!(await page.text()).includes('<title>Ratbrain |'))throw Error('Local port 4737 is being used by another app.')
}
spawn('explorer.exe',['http://127.0.0.1:'+port],{stdio:'ignore',windowsHide:true}).unref()
