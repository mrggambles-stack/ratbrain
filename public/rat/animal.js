import * as T from 'three'
import {v,tau,up,mix,clamp,mesh,segment,basis,group,ellipsoid,strand,lattice} from './geometry.js'
import {loft,fur} from './coat.js'
import {face} from './face.js'

const limbs=['L','R']
const sign=side=>side==='L'?1:-1
export const tailNodes=[1,4,8,12,16,20,24,27,30].map(i=>'vertebra_C'+i)

// A neutral, stationary studio pose, used only before a run is connected.
export function rest(){
  const j = {torso:v(23,0,56), pelvis:v(-36,0,52), skull:v(85,0,55),
    vertebra_3:v(-12,0,78), vertebra_cervical_5:v(50,0,55), vertebra_atlant:v(59,0,54)}
  const tail=[[ -53,0,39],[-61,0,24],[-76,0,9],[-94,-10,4],[-116,-20,3],[-139,-23,3],[-159,-12,2],[-175,-3,1],[-187,6,1]]
  tailNodes.forEach((key,i)=>j[key]=v(...tail[i]))
  for(const s of limbs){
    const a=sign(s)
    const step=a*5
    j['upper_leg_'+s]=v(-41,a*12,43)
    j['lower_leg_'+s]=v(-25,a*27,23)
    j['foot_'+s]=v(-55+step,a*25,5.35)
    j['toe_'+s]=v(-33+step,a*31,2.8)
    j['upper_arm_'+s]=v(53,a*13,46)
    j['lower_arm_'+s]=v(37+step,a*21,27)
    j['hand_'+s]=v(54+step,a*24,7)
    j['finger_'+s]=v(58+step,a*26,2.92)
  }
  j.forward=v(1,0,.06).normalize()
  j.left=v(0,1,0)
  return j
}

// Remove translation and follow the heading in the plane only. Rearing,
// shoulder roll, yaw of the skull and foot positions remain measured.
export function readPose(frame){
  const src=frame?.joints
  if(!src?.torso||!src.pelvis||!src.skull) return rest()
  const j={}
  for(const [key,xyz] of Object.entries(src)){
    if(!xyz || !Number.isFinite(xyz[0]+xyz[1]+xyz[2]))continue
    j[key]=v(...xyz).multiplyScalar(1000)
  }
  if(!j.skull||!j.torso||!j.pelvis)return rest()
  const left=j.upper_leg_L&&j.upper_leg_R?j.upper_leg_L.clone().sub(j.upper_leg_R):v(0,1,0)
  left.z=0
  left.normalize()
  const heading=v(left.y,-left.x,0)
  const along=j.torso.clone().sub(j.pelvis); along.z=0
  along.normalize()
  if(along.dot(heading)<0)along.copy(heading)
  along.lerp(heading,.39)
  const yaw=Math.atan2(along.y,along.x)
  const center=mix(j.pelvis,j.torso,.55)
  center.z=0
  for(const p of Object.values(j))p.sub(center).applyAxisAngle(up,-yaw)
  j.forward=frame.skullX?v(...frame.skullX).applyAxisAngle(up,-yaw).normalize():
    j.skull.clone().sub(j.vertebra_atlant||j.torso).normalize()
  const dz=j.jaw?j.skull.clone().sub(j.jaw):up
  j.left=v().crossVectors(dz,j.forward).normalize()
  if(j.left.lengthSq()<.2)j.left.set(0,1,0)
  return j
}

function torso(root,density){
  const row=()=>({value:Array.from({length:33},()=>v())})
  const spine={centers:row(),laterals:row(),dorsals:row(),occluders:{value:Array.from({length:5},()=>new T.Vector4())}}
  const profile=loft([
    [-64,.4,.75,0,.81,.19,2.4],
    [-61,13,13.7,0,.99,.06,4.2],
    [-55,21.4,21,0,1,.03,5.6],
    [-42,27.7,27,0,1,.02,5.45],
    [-29,29,30.3,0,.993,.01,6.1],
    [-15,27.9,30.74,0,1,0,5.74],
    [2,27.2,29.2,0,1,0,5.45],
    [15,26.2,28,0,1,0,5.23],
    [30,25.2,27.8,0,1,0,5.64],
    [43,23.4,25.4,0,1,0,5],
    [56,20.1,21.1,0,.99,.03,4.4],
    [67,17.5,18.8,0,.96,.03,3.5],
    [75,10,13,0,.88,.16,3],
    [80,.1,.2,0,.87,.2,1.9]
  ],(p,a)=>{
    // Fill out the underside at the haunches and imply scapular ridges.
    const bulk=Math.exp(-Math.pow((p.x+36)/19,2))
    const shoulder=Math.exp(-Math.pow((p.x-36)/12,2))
    const f=(1-Math.sin(a))*.5
    p.z-=4.4*f*bulk+2.62*f*shoulder
    p.y*=1+.142*f*bulk+.065*shoulder*f
    p.shade-=Math.pow(f,3)*.122
    return p
  })
  fur(root,profile,Math.round(density*82400),spine,98,59)
  return j=>{
    const blockers=[j.lower_leg_L,j.lower_leg_R,j.lower_arm_L,j.lower_arm_R,j.skull]
    blockers.forEach((p,i)=>spine.occluders.value[i].set(p.x,p.y,p.z,[13,13,8,8,17][i]))
    const hip=j.pelvis,chest=j.torso
    const left1=j.upper_leg_L.clone().sub(j.upper_leg_R).normalize()
    const left2=j.upper_arm_L.clone().sub(j.upper_arm_R).normalize()
    const back=chest.clone().sub(hip).normalize()
    const dorsal=v().crossVectors(back,mix(left1,left2,.5)).normalize()
    const base=hip.clone().addScaledVector(dorsal,-6.5)
    const origin=base.clone().addScaledVector(back,-28.4)
    const mid=mix(base,chest,.46)
    if(j.vertebra_3) mid.lerp(j.vertebra_3.clone().addScaledVector(dorsal,-16),.64)
    const shoulder=chest.clone().addScaledVector(dorsal,-1)
    const neck=(j.vertebra_cervical_5||mix(chest,j.skull,.44)).clone().addScaledVector(dorsal,-2.4)
    const nape=mix(neck,j.skull,.44)
    const final=mix(neck,j.skull,.77)
    const curve=new T.CatmullRomCurve3([origin,base,mid,shoulder,neck,nape,final],false,'catmullrom',.47)
    const checks=[.0,.201,.398,.619,.826,.924,1]
    for(let i=0;i<=32;i++){
      const q=clamp((i*5-16)/144,0,1)
      const k=clamp(checks.findLastIndex(x=>q>=x),0,5)
      const u=(k+(q-checks[k])/(checks[k+1]-checks[k]))/6
      const a=spine.centers.value[i]
      curve.getPoint(u,a)
      const x=curve.getTangent(u)
      const y=spine.laterals.value[i].copy(left1).lerp(left2,clamp((q-.25)*2.1,0,1))
        .lerp(j.left,clamp((q-.72)*3.55,0,1))
      const z=spine.dorsals.value[i].crossVectors(x,y).normalize()
      y.crossVectors(z,x).normalize()
    }
  }
}

// Glabrous distal paws, lightly pigmented nail beds, curved digits.
function paw(root,rear,side){
  const palm=group(root), digits=group(root)
  const dermis=new T.MeshStandardMaterial({color:0xe7aa9f,roughness:.86})
  const bone=new T.MeshStandardMaterial({color:0xf0b9a6,roughness:.68})
  const nail=new T.MeshStandardMaterial({color:0xffe9ce,roughness:.4})
  const length=rear?22:7.3, width=rear?4.71:3.72
  const pos=length*.52
  ellipsoid(palm,dermis,v(pos,0,0),v(pos+2.1,width*.82,2.2))
  ellipsoid(palm,dermis,v(length-.5,0,-.43),v(3.73,width,1.55))
  ellipsoid(palm,bone,v(.9,0,0),v(3.1,width*.67,2.57))
  // Raised tendons lead into the individual knuckles.
  for(let i=0;i<(rear?5:4);i++){
    const spread=(i-(rear?2:1.5))*.5, y=spread*width
    const tip=(rear?11.7:8.89)-3.69*spread*spread
    strand(palm,bone,[v(1,y*.22,1.16),v(pos,y*.48,1.5),v(length-1,y*.82,.3)],t=>.37+.62*t,8,6)
    const points=[v(-1,.71*y,-.52),v(2.5,y,.29),v(tip-2.64,1.24*y,-.3),v(tip,1.39*y,-1.13)]
    strand(digits,bone,points,t=>1.21-.49*t+.18*Math.sin(t*11),12,8)
    ellipsoid(digits,dermis,points.at(-1),v(1.08,.76,.76))
    strand(digits,nail,[points.at(-1),v(tip+1,y*1.43,-1.08),v(tip+2.11,y*1.46,-1.94)],t=>.71*(1.04-t),8,5)
  }
  return j=>{
    const p=j[(rear?'foot_':'hand_')+side].clone(), dest=j[(rear?'toe_':'finger_')+side]
    const knuckle=dest.clone()
    p.z=Math.max(p.z,2.72)
    const d=knuckle.clone().sub(p)
    if(!rear) {
      d.x=Math.max(d.x,5)
      d.y*=.66
    }
    d.z=Math.max(d.z,2.12-p.z)
    // The toe joint can point almost straight down in the simulation.
    // Flex the last phalanges independently to rest on the ground plane.
    const forward=v(Math.max(d.x,6),d.y*.57,0).normalize()
    const lateral=v().crossVectors(up,forward).normalize()
    palm.position.copy(p)
    digits.position.copy(p).add(d)
    palm.scale.x=clamp(d.length()/length,.6,1.14)
    basis(palm,d.normalize(),lateral)
    const flex=clamp(d.z-.3,Math.max(-.85,(1.82-digits.position.z)/9),.28)
    forward.z=flex
    basis(digits,forward.normalize(),lateral)
    // Track the render-only distal pad for a matching contact shadow.
    const pad=digits.position.clone().addScaledVector(forward,rear?8.12:6.5)
    pad.z-=1.55
    j[(rear?'pad_':'frontpad_')+side]=pad
  }
}

// SCAMPER suppresses collision between the thin distal tail and the floor,
// so some recorded tail segments extend below ground. Preserve the measured
// bones above the floor and lay any excess length along a soft trailing arc.
// This cosmetic correction is isolated from the controller and its sensors.
function supportTail(j){
  let heading=Math.PI
  let p0=j.pelvis, held=p0
  for(let i=0;i<tailNodes.length;i++){
    const k=tailNodes[i], p=j[k]
    if(!p)continue
    const delta=p.clone().sub(p0)
    const low=4.24-i*.37
    const reach=delta.length()
    const falling=clamp((low+8-p.z)/14,0,1)
    const angle=Math.atan2(delta.y,delta.x)
    const turn=Math.atan2(Math.sin(angle-heading),Math.cos(angle-heading))
    const guide=clamp(turn,-.32,.32)
    const bend=-.29*Math.cos(i*.92)-.068
    heading+=guide*(1-falling*.68)+falling*bend
    heading+=(Math.PI-heading)*falling*.34
    const dz=clamp(p.z-held.z,Math.max(low-held.z,-reach*.94),reach*.94)
    const flat=Math.sqrt(Math.max(0,reach*reach-dz*dz))
    const next=held.clone().add(v(Math.cos(heading)*flat,Math.sin(heading)*flat,dz))
    // Ease the transition to the floor without creating a sharp corner.
    const smooth=clamp((17-p.z)/13,0,1)
    const drift=1-smooth
    if(i>0)next.lerp(p,drift)
    else next.copy(p)
    next.z=Math.max(next.z,low)
    // Keep the upper tail behind the hocks in the standing silhouette.
    const rear=clamp((j.pelvis.z-57)/27,0,1)
    next.x=Math.min(next.x,j.pelvis.x-(i+1)*4.55*rear)
    held=j[k]=next
    p0=p
  }
  const ring=tailNodes.map(k=>j[k])
  for(let i=1;i<ring.length-1;i++){
    const p=ring[i]
    if(p&&ring[i-1]&&ring[i+1])j[tailNodes[i]]=mix(p,mix(ring[i-1],ring[i+1],.5),.44)
  }
}

function leg(root,side,rear,density){
  const a=group(root),b=group(root)
  const width=rear?14.76:8.35,h=rear?21:17
  const coat={limb:{value:1},occluders:{value:Array.from({length:5},()=>new T.Vector4())}}
  const thigh=loft([
    [-h-7,.3,.3,0,.9,.13,1.5],
    [-h, width*.74,width*.69,0,.98,.10,3.3],
    [-5,width,width,0,.97,.04,3.8],
    [5,width*.94,width*.99,0,1,.03,3.3],
    [h,width*.71,width*.72,0,.93,.06,2.34],
    [h+5,.3,.3,0,.76,.12,2]
  ])
  fur(a,thigh,Math.round(density*(rear?10400:5390)),coat,34,34)
  const r=rear?6.78:4.21,l=rear?20:16
  const radius=loft([
    [-l-4,.4,.5,0,.82,.27,1.2],
    [-l, r,r,0,.9,.11,2.2],
    [-4,1.06*r,r,0,.94,.09,2.34],
    [7,.825*r,r*.86,0,1,.15,1.73],
    [l-2,.56*r,.65*r,0,.97,.38,1.52],
    [l+1,.52*r,.51*r,0,.84,.63,.94],
    [l+3,.3,.2,0,.81,.71,.61]
  ])
  fur(b,radius,Math.round(density*(rear?5800:3620)),coat,30,25)
  const foot=paw(root,rear,side)
  return j=>{
    const from=j[(rear?'upper_leg_':'upper_arm_')+side].clone()
    const joint=j[(rear?'lower_leg_':'lower_arm_')+side].clone()
    const ankle=j[(rear?'foot_':'hand_')+side]
    const offset=sign(side)
    from.y+=offset*(rear?4:2.68)
    from.z+=rear?1:4.7
    joint.y-=rear?offset*1.77:0
    const other=side==='L'?'R':'L'
    const blockers=[j.pelvis,j.torso,mix(j.torso,j.pelvis,.44),j[(rear?'lower_leg_':'lower_arm_')+other],j.skull]
    blockers.forEach((p,i)=>coat.occluders.value[i].set(p.x,p.y,p.z,[24,24,28,rear?13:9,17][i]))
    segment(a,from,joint,1.28,h*2)
    segment(b,joint,ankle,1,l*2)
    foot(j)
  }
}

function tail(root){
  const n=96, m=15
  const geometry=lattice(n,m)
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      varying vec2 st; varying vec3 N; varying float h;
      void main(){
        st=uv; h=position.z;
        N=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 st; varying vec3 N; varying float h;
      void main(){
        vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
        float t=st.x;
        float ring=cos(t*1150.+.29*sin(94.*st.y));
        float fine=.5+.5*sin(st.y*113.+ring);
        float light=.823+.16*dot(n,normalize(vec3(.48,-.52,1.)))+.024*ring+.014*fine;
        vec3 base=mix(vec3(.83,.56,.5),vec3(1.08,.8,.74),smoothstep(.1,.47,t));
        gl_FragColor=vec4(base*light*(.75+.25*smoothstep(-1.,5.,h)),1.);
      }`
  })
  mesh(root,geometry,mat).frustumCulled=false
  return j=>{
    const base = j.pelvis.clone().addScaledVector(v(-1,0,-.34),4)
    let points=tailNodes.map(key=>j[key]).filter(Boolean)
    if(points.length<3)points=tailNodes.map((_,i)=>v(base.x-i*17-13,24*Math.sin(i*.56),Math.max(2,base.z-(i+1)*15)))
    const c=new T.CatmullRomCurve3([base,...points])
    const normals=c.computeFrenetFrames(n,false)
    const p=geometry.attributes.position
    for(let i=0;i<=n;i++){
      const f=i/n,x=c.getPointAt(f),r=(4.68-3.54*f**.88)*(i===n?.23:1)
      x.z=Math.max(r-.15,x.z)
      for(let k=0;k<=m;k++){
        const a=tau*k/m
        const w=x.clone().addScaledVector(normals.normals[i],r*Math.cos(a)).addScaledVector(normals.binormals[i],r*Math.sin(a))
        p.setXYZ(i*(m+1)+k,w.x,w.y,w.z)
      }
    }
    p.needsUpdate=true
    geometry.computeVertexNormals()
  }
}

export function buildAnimal(root,density){
  const body=torso(root,density), head=face(root,Math.round(39600*density))
  const limbs4=limbs.flatMap(s=>[leg(root,s,true,density),leg(root,s,false,density)])
  const tailPose=tail(root)
  return (j,t,activity)=>{
    body(j)
    head.skull.position.copy(j.skull)
    basis(head.skull,j.forward,j.left)
    head.tick(t,activity)
    for(const update of limbs4)update(j)
    supportTail(j)
    tailPose(j)
  }
}
