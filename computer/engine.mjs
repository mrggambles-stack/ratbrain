import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'
const path=rel=>fileURLToPath(new URL('../'+rel,import.meta.url))
export function startEngine(){
  const local=path(process.platform==='win32'?'.venv/Scripts/python.exe':'.venv/bin/python')
  const python=process.env.RAT_PYTHON||(existsSync(local)?local:process.platform==='win32'?'python':'python3')
  const child=spawn(python,['-u',path('simulation/engine.py')],{stdio:['pipe','pipe','inherit'],windowsHide:true})
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]()
  let failure
  child.on('error',e=>{failure=e})
  child.stdin.on('error',e=>{failure=e})
  return {
    async query(data){
      if(failure)throw failure
      child.stdin.write(JSON.stringify(data)+'\n')
      const r=await lines.next()
      if (r.done)throw Error('The physics engine stopped. Check the local Python installation.')
      return JSON.parse(r.value)
    },
    close(){child.stdin.end();child.kill()}
  }
}
