// An original anatomical illustration made from 3D particles. These dots
// sample the volume of a rat. They never stand for measured neurons.
import * as T from 'three'
export function specimen(node){
  const reduce=matchMedia('(prefers-reduced-motion:reduce)')
  const small=matchMedia('(max-width:700px)').matches
  let a=7419
  const rand=()=>((a=Math.imul(1664525,a)+1013904223>>>0)/4294967296)
  const gauss=()=>rand()+rand()+rand()+rand()-2
  const geom=new T.BufferGeometry(),coords=[],color=[],radius=[],alpha=[]
  const coord=(x,y,z,tint,amt,sz)=>{
    const c=new T.Color(tint)
    coords.push(x,y,z)
    color.push(c.r,c.g,c.b)
    radius.push(sz*(.7+rand()*.74))
    alpha.push(amt*(.36+rand()*.9))
  }
  const frost=0xccedff,sky=0x6dd4f4,bone=0xf5fbff,warm=0xffc3a1
  const v=(...x)=>new T.Vector3(...x)
  const ball=(c,r,n,tint,opacity=.6,angle=0,detail=0)=>{
    const [x,y,z]=c,[w,h,d]=r
    for(let i=0;i<n*(small?.64:1);i++){
      const l=rand()*2-1,lat=rand()*Math.PI*2,m=Math.sqrt(1-l*l)
      const k=rand()<.77?1+.033*gauss():Math.cbrt(rand())
      const dx=l*w*k,dy=Math.sin(lat)*h*m*k,dz=Math.cos(lat)*d*m*k
      coord(x+dx*Math.cos(angle)-dy*Math.sin(angle),y+dx*Math.sin(angle)+dy*Math.cos(angle),z+dz,tint,opacity*(.7+.3*dy/h),detail||1.17)
    }
  }
  function wire(points,start,end,n,tint,brightness=.77,dot=1.02){
    const curve=new T.CatmullRomCurve3(points.map(p=>v(...p)))
    const basis=curve.computeFrenetFrames(85,false)
    const tmp=v()
    for(let i=0;i<n;i++){
      const t=rand(),j=Math.floor(t*85),angle=rand()*Math.PI*2,r=(start+(end-start)*t)*(.92+gauss()*.13)
      curve.getPointAt(t,tmp)
      tmp.addScaledVector(basis.normals[j],Math.sin(angle)*r)
      tmp.addScaledVector(basis.binormals[j],Math.cos(angle)*r)
      coord(tmp.x,tmp.y,tmp.z,tint,brightness,dot)
    }
  }
  // Taper the flank into the neck, cheek and wedge-shaped snout.
  const section=[[-119,2,.5,1],[-113,2,6,6],[-103,3,10,10],[-94,6,15,14],[-82,7,21,19],[-67,6,23,22],[-52,7,19,21],[-37,3,25,26],[-20,3,32,30],[3,6,34,34],[23,3,39,37],[45,-1,37,34],[60,-8,32,30],[71,-15,23,22],[78,-22,9,9],[80,-23,2,2]]
  const shape=new T.CatmullRomCurve3(section.map(([x,y,h])=>v(x,y,h)))
  for(let i=0;i<(small?22000:39000);i++){
    const p=rand(),idx=p*(section.length-1),j=Math.floor(idx)
    const {x,y,z:h}=shape.getPoint(p)
    const d=T.MathUtils.lerp(section[j][3],section[j+1][3],idx-j)
    const t=rand()*Math.PI*2
    const shell=rand()<.78
    const k=shell?1+.032*gauss():Math.sqrt(rand())
    const dy=Math.sin(t),dz=Math.cos(t)
    const yy=y+h*dy*k,zz=d*dz*k
    if(Math.hypot(x+89,yy-12)<5.1)continue
    const bright=.22+.44*Math.pow(Math.abs(dy),2)+.14*dy
    coord(x+gauss(),yy,zz,rand()>.54?frost:sky,(shell?bright:.13)*(x< -60?1.33:.84),1.15)
  }
  for(const side of [-1,1]){
    const z=side*16
    ball([-65,27,z],[10.5,14.5,3.2],1350,bone,.62,-.5)
    ball([-65,27,z+side*1.9],[8,11,2],620,warm,.55,-.5)
    ball([-89,12,z],[4,4.2,3],420,0x18485e,.25)
    ball([-90,13,z+side*2.5],[1.4,1.1,1],70,bone,.93)
    const offset=side===1?0:18
    ball([41+offset,-17,side*20],[24,24,13],1950,frost,.35,.54)
    wire([[41+offset,-17,z],[32+offset,-32,z],[50+offset,-43,z],[31+offset,-47,z+side*4]],10,2.3,1200,frost,.52)
    wire([[-23,-9,z],[-16+offset,-26,z],[-33+offset,-41,z],[-41+offset,-46,z+side*2]],8,2.6,1200,frost,.55)
    for(let k=-2;k<=2;k++){
      for(const start of [31,-40])wire([[start+offset,-46,z+2*side],[start-6+offset,-47,z+k*2],[start-10+Math.abs(k)+offset,-49,z+k*3]],1,.22,95,bone)
    }
    for(let k=0;k<14;k++){
      const a=rand()*34-21
      wire([[-104+rand()*5,6+gauss()*4,side*9],[-118,6+a*.45,side*24],[-129-rand()*16,5+a,side*(38+rand()*25)]],.18,.04,43,frost,.67,.88)
    }
  }
  ball([-119,2,0],[3.7,3.2,4],340,warm,.89)
  wire([[67,-18,0],[86,-29,-3],[117,-37,-14],[146,-36,-8],[167,-22,6],[164,-3,13],[149,6,16],[136,2,16],[131,-5,14]],4.7,.25,3500,frost,.6)
  // Fine anatomical contours along the shoulder, ear ridge and back.
  wire([[-98,18,2],[-81,28,2],[-62,27,2],[-31,30,1],[-2,39,1],[28,41,0],[57,28,0],[74,0,0]],.96,1.2,670,bone,.39)
  for(const [key,array,size] of [['position',coords,3],['tint',color,3],['radius',radius,1],['strength',alpha,1]]){
    geom.setAttribute(key,new T.Float32BufferAttribute(array,size))
  }
  const renderer=new T.WebGLRenderer({alpha:true,powerPreference:'low-power'})
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-185,185,70,-70,.1,900)
  cam.position.set(0,0,400)
  const shader=new T.ShaderMaterial({
    uniforms:{dpr:{value:1},time:{value:0}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute float strength,radius; attribute vec3 tint; varying vec4 tone;
      uniform float dpr,time;
      void main(){
        vec3 p=position;
        float sniff = smoothstep(86.,120.,-p.x);
        p.y+=sniff*(sin(time*5.)*.68+sin(time*11.)*.31);
        p.y+=sin(time*2.62)*smoothstep(-12.,38.,p.y)*(1.-smoothstep(5.,83.,abs(p.x)))*1.1;
        p.z+=smoothstep(74.,154.,p.x)*sin(time*.89)*3.1;
        vec4 q=modelViewMatrix*vec4(p,1.);
        float light=.23+.79*smoothstep(-21.,18.,q.z+400.);
        tone=vec4(tint,strength*light);
        gl_Position=projectionMatrix*q;gl_PointSize=dpr*radius;
      }`,
    fragmentShader:`varying vec4 tone;void main(){float d=length(gl_PointCoord-.5); gl_FragColor=vec4(tone.rgb,tone.a*(1.-smoothstep(.27,.51,d)));}`
  })
  const cloud=new T.Points(geom,shader)
  cloud.position.x=-9
  scene.add(cloud)
  node.append(renderer.domElement)
  let mx=0,my=0,last=0,visible=false,request
  const paint=()=>renderer.render(scene,cam)
  function tick(ms){
    request=0
    if(!visible||document.hidden||reduce.matches)return
    if(ms-last>1000/30){
      last=ms
      shader.uniforms.time.value=ms/1000
      cloud.rotation.y+=((.06+Math.sin(ms*.00043)*.11+mx*.23)-cloud.rotation.y)*.09
      cloud.rotation.x+=((.04+my*.16)-cloud.rotation.x)*.08
      paint()
    }
    request=requestAnimationFrame(tick)
  }
  const start=()=>{if(!request)request=requestAnimationFrame(tick)}
  node.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse')return
    const r=node.getBoundingClientRect()
    mx=(e.clientX-r.left)/r.width-.5
    my=(e.clientY-r.top)/r.height-.5
  })
  node.addEventListener('pointerleave',()=>{mx=0;my=0})
  function size(){
    const w=node.clientWidth,h=node.clientHeight
    if(!w||!h)return
    const dpr=Math.min(2,Math.max(1.5,devicePixelRatio))
    const range=Math.max(124,353*h/w)
    cam.top=range*.5;cam.bottom=-cam.top;cam.right=cam.top*w/h;cam.left=-cam.right
    cam.updateProjectionMatrix()
    shader.uniforms.dpr.value=dpr*Math.max(.74,Math.min(1.2,w/560))
    renderer.setPixelRatio(dpr)
    renderer.setSize(w,h)
    paint()
  }
  new ResizeObserver(size).observe(node)
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;start()}).observe(node)
  document.addEventListener('visibilitychange',start)
  reduce.addEventListener('change',start)
  size()
}
