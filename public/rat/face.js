import * as T from 'three'
import {v,clamp,tau,mesh,group,ellipsoid,strand,surface,random} from './geometry.js'
import {loft,fur} from './coat.js'

const skin=(color,roughness=.7)=>new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide})

// Concave pinna. The curved rim and inner folds catch different soft lights.
// Veinlets are branches in the membrane's own coordinates.
function ear(skull,side) {
  const base=group(skull,v(-10.13,side*13.16,7.22))
  function shape(r,a){
    const u=r*Math.cos(a)*side,h=r*Math.sin(a)
    const x=(9.14+.94*h)*u +.85*h*h
    const z=(9.76*h+8.81)
    const bowl=2.28*r*r + .49*Math.sin(4*u+2*h)*(1-r*r) - 2.2
      + .97*Math.exp(-Math.pow((r-.905)*11,2)) + .71*Math.sin(h*3+u*2)
      - .71*Math.exp(-Math.pow((u+.33+.3*h)*7,2))*Math.exp(-Math.pow(2*h,2))
    const ridge = -1.13*Math.exp(-Math.pow((r-.805)*16,2))*(1-u)*.17
    const y=(bowl+ridge+.45*Math.sin(a*4)*r+.114*Math.sin(a*10)*r**6)*side
    return v(x*.87+y*side*.49-2.48*(h+1),
      (y*side*.84-x*.49+4.13*(h+1))*side,z-.424*r*r-.34*u)
  }
  const g=surface(29,59,(r,a)=>shape(r,a*tau))
  const membrane=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      varying vec3 n;
      varying vec2 q;
      void main(){
        q=uv.x*vec2(cos(uv.y*6.28318531),sin(uv.y*6.28318531));
        n=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 n;
      varying vec2 q;
      void main(){
        float r=length(q);
        float lit=abs(dot(normalize(n),normalize(vec3(1.,-.25,1.3))));
        float base=mix(.44,1.,smoothstep(-.84,.38,q.y));
        vec3 pink=mix(vec3(.737,.389,.342),vec3(1.02,.752,.691),r);
        pink=mix(pink,vec3(1.,.831,.758),smoothstep(.861,.95,r));
        pink-=vec3(.023,.063,.061)*exp(-pow(abs(r-.805)*16.,2.));
        // Translucent vascular web, branching toward the pinna rim.
        vec2 d=q-vec2(-.04,-.72);
        float a=atan(d.y,d.x);
        float b=length(d);
        float capillary=abs(sin(a*8.+.28*sin(17.*b+2.*a)+.67*sin(b*4.)));
        float branch=abs(sin(a*23.+.4*sin(21.*b+a*3.)+.6*sin(4.*b)+b*5.));
        float vein=(1.-smoothstep(.04,.18,capillary))*.71+(1.-smoothstep(.02,.28,branch))*.29;
        pink-=vec3(.041,.136,.127)*vein*smoothstep(.28,.42,b)*(1.-smoothstep(.68,.99,r));
        float grain=fract(56.184*fract(dot(q,vec2(112.32,174.57))))-.5;
        gl_FragColor=vec4(pink*(.79+.28*base+.12*lit)+grain*.091,1.);
      }`
  })
  mesh(base,g,membrane)
  const path=(a,b,r)=>Array.from({length:39},(_,i)=>shape(r,a+(b-a)*i/38))
  strand(base,skin(0xf1c5b6),path(0,tau,.991),.303,67,7)
  const tissue=skin(0xe7a79b)
  ellipsoid(base,tissue,v(-.78,side*.64,1),v(2.7,1.16,2.37))
  strand(base,tissue,[v(1,side*.8,2),v(-1.2,side*1.48,4),v(-4,side*2.6,6),v(-6.77,side*4.04,9.66)],u=>.15+.86*(1-u),17,8)
  strand(base,skin(0xe2a396),[v(.62,side*.36,1.4),v(2.92,side*.56,2.61),v(3.31,side*.79,5),v(3.4,side*.58,6.6)],u=>.18+.83*Math.sin(u*Math.PI),13,7)
  return base
}

function eye(skull,side) {
  const base=group(skull,v(2.8,14.36*side,4.13))
  base.rotation.z=side*-.35
  const globe=new T.ShaderMaterial({
    vertexShader:`
      varying vec3 W,N;
      void main(){
        N=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
        W=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
      }`,
    fragmentShader:`
      varying vec3 W,N;
      void main(){
        vec3 eye=normalize(cameraPosition-W), n=normalize(N);
        vec3 ray=reflect(-eye,n);
        float f=pow(1.-max(0.,dot(n,eye)),4.);
        float area=dot(ray,normalize(vec3(.35,-.9,1.1)));
        float strip=dot(ray,normalize(vec3(-.73,-.45,.66)));
        float spot=dot(ray,normalize(vec3(.95,-.4,.11)));
        float iris=smoothstep(.02,.7,-n.z);
        vec3 c=mix(vec3(.088,.031,.034),vec3(.35,.093,.077),iris);
        c+=vec3(.19,.23,.26)*smoothstep(.09,1.,ray.z);
        c+=vec3(.78,.84,.9)*(smoothstep(.914,.94,area)+.5*smoothstep(.972,.997,strip)+.9*smoothstep(.981,.994,spot));
        gl_FragColor=vec4(c+.37*f,1.);
      }`
  })
  ellipsoid(base,globe,v(),v(4.02,3.44,3.8))
  // Two separate lids, subtly asymmetric at the lacrimal duct.
  const lid=skin(0xb97463,.42)
  for(const h of [-1,1]){
    const pts=[]
    for(let i=0;i<16;i++){
      const a=Math.PI*i/15
      pts.push(v(4.27*Math.cos(a),side*(.41+.71*Math.sin(a)),h*(h>0?3.62:3.61)*Math.sin(a)-.32*Math.cos(a)))
    }
    strand(base,lid,pts,t=>.26+.21*Math.sin(Math.PI*t),24,7)
  }
  return base
}

function whiskerFan(sniffer,side){
  const rng=random(7169+side)
  // Muted graphite roots, white tips. Slender taper keeps them fine at
  // high zoom and gives a natural gradual fade against the floor.
  const wires=[0xc6c1b5,0xf5f3e8,0xfffcf0,0xc4b9ac].map((color,i)=>new T.MeshBasicMaterial({
    color,transparent:true,opacity:i%3===0?.62:.92,depthWrite:false
  }))
  const root=group(sniffer,v(22,side*6,-8))
  for(let i=0;i<25;i++){
    const w=i/25
    const dx=(rng()-.41)*57
    const reach=19+(1-w)*20+rng()*11
    const dz=(w-.51)*24+(rng()-.44)*11
    const start=v(w*8+(rng()-.5)*3,side*(3-w*3),-1.4+rng()*4)
    const bend=1-2*rng()
    const end=v(dx,side*reach,dz)
    const pts=[start,v(start.x+dx*.24+1.9,(side*reach)*.34,start.z+dz*.31+2.1),v(dx*.56+7,side*reach*.7,dz*.76+bend+2),end]
    strand(root,wires[i%4],pts,u=>(.099+.024*rng())*(1.08-u*.89),12,3)
  }
  for(let i=0;i<5;i++){
    const a=i*.59
    strand(sniffer,wires[i%4],[v(8,side*11,7),v(13,side*15,14),v(21+4*Math.cos(a),side*(23+i),22+5*Math.sin(a))],t=>.1*(1-.75*t),10,3)
  }
  return root
}

export function face(root,hairs) {
  const skull=group(root)
  const profile=loft([
    [-39, .7, 1, -3,.87,0,5],
    [-33,14,13.6,-2,.98,.05,4.2],
    [-21,18.3,17.2,-.9,1,0,3.9],
    [-14,19,18,-.6,.99,0,3.2],
    [-6,17.7,16.5,-.9,1,.08,2.6],
    [1,16.7,14.4,-1.4,1,.06,1.98],
    [8,14,12.2,-2.3,1,.09,1.94],
    [15,11,10.1,-3.6,1,.17,1.46],
    [19,10.1,9.1,-4.9,1,.18,1.29],
    [24.5,9.15,7.8,-6.1,1,.26,1.12],
    [29,7.44,6,-6.77,1,.46,1.0],
    [33,4.45,4.65,-6.7,1,.75,.69],
    [34.9,.45,.6,-6.6,.94,.95,.58],
  ],(p,a)=>{
    const eye=Math.exp(-Math.pow((p.x-3)/6.5,2)-Math.pow((p.z-4.2)/6.68,2))
    const ear=Math.exp(-Math.pow((p.x+13)/9,2)-Math.pow((p.z-9)/8,2))
    const cheek=Math.exp(-Math.pow((p.x-24)/5.8,2)-Math.pow((p.z+8)/5,2))
    const jaw=clamp(-p.z*.077,0,1)
    p.y*=1-.13*eye-.094*jaw*jaw+.083*cheek
    p.shade-=.197*eye+.204*ear+.08*jaw
    p.rose+=.65*eye+.56*ear
    p.lengthMM*=1-.94*eye-.24*ear
    return p
  })
  fur(skull,profile,hairs,{},92,76)
  const snout=group(skull)
  const nose=skin(0xe79a8a,.42),fold=skin(0x98483d)
  ellipsoid(snout,nose,v(34.25,0,-6.4),v(2.74,4.27,3.21))
  const parts=[-1,1].map(side=>{
    const rim=ellipsoid(snout,nose,v(34.9,side*2.9,-6),v(1.86,1.5,2.19))
    rim.rotation.x=.45*side
    const naris=ellipsoid(snout,fold,v(36.53,side*2.36,-6.25),v(.52,.73,1.14))
    naris.rotation.x=.67*side
    strand(snout,skin(0xf6b9ad),[v(36.58,side*1.7,-6.65),v(36.74,side*2.47,-5.98),v(36.61,side*3.52,-6.37)],t=>.28*(1.16-t),9,6)
    strand(skull,fold,[v(32.42,0,-10.84),v(31.68,side*2.76,-11.02),v(28,side*5.83,-11.19),v(24,side*7.56,-11.05),v(20,side*8.33,-11.23)],u=>.213*(1.1-u),18,5)
    return {side,eye:eye(skull,side),ear:ear(skull,side),whiskers:whiskerFan(snout,side)}
  })
  strand(snout,fold,[v(37,0,-6.85),v(36,0,-8.89),v(34,0,-10.25),v(32,0,-11.1)],.124)
  return {skull,tick(t,activity){
    const sniff=.64*Math.sin(t*35)+.36*Math.cos(t*47)
    snout.position.z=sniff*(.33+.22*activity)
    for(const p of parts){
      const phase=t*2.11+p.side
      p.ear.rotation.x=p.side*(.036*Math.sin(phase)*Math.pow(Math.max(0,Math.cos(t*1.4)),4)+.025*Math.cos(phase))
      p.ear.rotation.z=p.side*.05*Math.cos(phase)
      p.whiskers.rotation.z=.12*sniff*p.side
      p.whiskers.rotation.x=.08*Math.sin(phase*4)*p.side
      const shut=Math.max(0,1-Math.abs((t+.4)%4.62-2.31)*16)
      p.eye.scale.z=1-.81*shut
    }
  }}
}
