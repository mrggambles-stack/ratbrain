// Original instrument tones. Nothing is captured from the microphone or desktop.
export function sound(frames,seconds,card){
  const rate=48000
  const wave=new Float32Array(Math.round(seconds*rate))
  function note(start,hz,duration,vol,decay=4,attack=.008,slide=0){
    const first=Math.round(rate*start),n=Math.round(rate*duration)
    for(let i=0;i<n&&first+i<wave.length;i++){
      const t=i/rate
      const a=Math.min(t/attack,1)*Math.exp(-decay*t/duration)*Math.min(1,(duration-t)*30)
      wave[first+i]+=vol*a*Math.sin(2*Math.PI*(hz*t+slide*t*t/2))
    }
  }
  const chords=[[146.83,220,277.18,329.63],[110,164.81,246.94,329.63],[123.47,185,220,293.66],[98,146.83,220,293.66]]
  for(let i=0;i*.625<card-.35;i++){
    const t=i*.625,b=chords[Math.floor(i/8)%4]
    if(i%8===0)b.forEach((p,j)=>note(t+j*.03,p,Math.min(5.7,card-t),.037,1.8,.4))
    if(i%2===0)note(t,b[0]/2,.95,.079,4,.045)
    note(t+.04,b[[1,3,2,1,3,2,1,2][i%8]]*2,.56,.022,5,.012)
    if(i%4===0)note(t,86,.14,.095,5,.006,-234)
  }
  frames.forEach((f,i)=>{
    if(f.hold===1&&frames[i-1]?.hold!==1){
      const t=f.ms/1000
      note(t,1360,.054,.12,6,.002,-8300)
      note(t+.04,520,.08,.092,5,.002)
      note(t+.014,[587,659,740,880,988,1175][f.step],.47,.057)
    }
  })
  ;[73.416,146.83,220,293.66,369.99,440,587.33].forEach((p,i)=>note(card+.052*i,p,5.9,.098-i*.007,4,.034))
  const pcm=Buffer.alloc(wave.length*2)
  wave.forEach((v,i)=>pcm.writeInt16LE(Math.round(32766*Math.tanh(v*2.18)),i*2))
  return pcm
}
