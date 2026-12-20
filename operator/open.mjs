import {spawn} from 'node:child_process'
import {start} from './server.mjs'
const url='http://127.0.0.1:4740/'
try{await start()}catch(error){
  if(error.code!=='EADDRINUSE')throw error
  const page=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(3000)})
  if(!(await page.text()).includes('<title>Ratbrain | Launch desk</title>'))throw Error('Port 4740 is occupied.')
}
spawn('explorer.exe',[url],{stdio:'ignore',windowsHide:true}).unref()
