// Fixed calibration, in CSS pixels per metre. The animal gets a 3D cue,
// never a button ID. The inverse transform uses the actual head samples.
export const labels = ['Name','Ticker','Description','Artwork','Review','Rehearse']
export const fields = ['name','ticker','description','art','review','arm']
export const words = ['Ratbrain','RATBRAIN','A virtual rat at the controls.']
export function target(box, attempt=1) {
  const offset=[0,-.052,.049,-.09,.085,-.116,.118,-.036,.023,-.072][attempt-1]
  if (offset===undefined) throw Error('No successful hold in ten trials. Restart to try again.')
  // On a miss, move the cue to another point inside the same control.
  const x=Math.min(box.x+box.width-19,Math.max(box.x+19,348+offset*350))
  const y=box.y+box.height/2
  return [x/350,(184-y)/1150,.2]
}
export function point([x,y]) {
  return [Math.max(0, Math.min(499, Math.round(x*350))), Math.max(0, Math.min(339, Math.round(184-y*1150)))]
}
export function onControl(box,[x,y]) {
  return x>=box.x && x<box.x+box.width && y>=box.y && y<box.y+box.height
}
export function track(start, goal, box, path) {
  let count=start
  for (const [x,y,z] of path){
    const held=Math.hypot(x-goal[0],y-goal[1])<=.014 && Math.abs(z-goal[2])<=.027
    count=held && onControl(box,point([x,y])) ? count+1 : 0
  }
  return count
}
