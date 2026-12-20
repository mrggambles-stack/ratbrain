// Compare the two offline recordings. Regenerate the README figure with --figure.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {track} from '../computer/control.mjs'
import {verifyRun} from '../tools/verify.mjs'

const read = file => JSON.parse(readFileSync(new URL(file,import.meta.url),'utf8'))
const original=read('run.json')
const shuffled=read('shuffled.json')
for (const run of [original,shuffled]) verifyRun(run)

// Compare by position in the viewport, not the order in which fields were requested.
function fourthRow(run){
  const rows=run.trials.filter(t=>t.attempt===1 && ['name','ticker','description','art'].includes(t.control))
  const field=rows.sort((a,b)=>a.box.y-b.box.y)[3].control
  return run.trials.filter(t=>t.control===field)
}
const a=fourthRow(original), b=fourthRow(shuffled)
assert.notEqual(a[0].control,b[0].control)
assert.equal(a.length,2)
assert.equal(b.length,2)

const series=a.map(({heads,goal,box,click},i)=>{
  assert.deepEqual(goal,b[i].goal)
  assert.deepEqual(heads,b[i].heads)
  let held=0
  const counts=[0,...heads.map(head=>held=track(held,goal,box,[head]))]
  const peak=Math.max(...counts)
  return {counts,peak,i,clicked:!!click}
})
console.log('Fourth row in the two recordings:',a[0].control,'and',b[0].control)
for(const {i,counts,peak,clicked} of series){
  console.log('Attempt',i+1,'|',(counts.length-1)/original.hz,'seconds |',peak,'consecutive samples |',clicked?'click':'no click')
}

if(process.argv.includes('--figure')){
  const panels=series.map(({counts,peak,i,clicked})=>{
    const x=k=>58+1.48*k, y=v=>158-v
    // Omit only points on straight segments. Preserve every reset and peak.
    const knots=counts.flatMap((v,k)=>{
      if(2*v===counts[k-1]+counts[k+1])return []
      return [x(k).toFixed(2)+','+y(v)]
    })
    const px=x(counts.indexOf(peak)), py=y(peak)
    const ink=clicked?'#b63210':'#181816'
    return `<g transform="translate(0 ${i*192})">
      <text x="58" y="32" font-size="20" font-weight="700">Attempt ${i+1}</text>
      <text x="798" y="32" text-anchor="end" font-size="19" fill="${ink}">${peak} samples · ${clicked?'click':'no click'}</text>
      <path d="M58 58H798" stroke="#65635f" stroke-dasharray="6 5"/>
      <path d="M58 108H798 M58 158H798" stroke="#deded9"/>
      <g fill="#65635f" text-anchor="end">
        <text x="48" y="63">100</text>
        <text x="48" y="113">50</text>
        <text x="48" y="163">0</text>
      </g>
      <g fill="#65635f" text-anchor="middle">${[0,1,2,3,4,5].map(t=>`<text x="${x(t*100)}" y="181">${t}s</text>`).join('')}</g>
      <polyline points="${knots.join(' ')}" fill="none" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="${px.toFixed(2)}" cy="${py}" r="5" fill="${ink}"/>
    </g>`
  })
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 830 392" width="830" height="392">
  <title>Consecutive samples on target in row four</title>
  <desc>One hundred consecutive samples are required. Both recordings show the same first attempt and retry.</desc>
  <rect width="830" height="392" rx="10" fill="#fafaf8"/>
  <g font-family="Arial, sans-serif" font-size="16" fill="#181816">
    ${panels.join('\n    ')}
  </g>
</svg>\n`
  writeFileSync(new URL('holds.svg',import.meta.url),svg)
}
