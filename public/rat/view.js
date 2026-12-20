import * as T from 'three'
import {v,tau,clamp,mix} from './geometry.js'
import {readPose,buildAnimal,tailNodes} from './animal.js'

// An infinite pale studio sweep. Project a group of penumbras and contact
// shadows under the animal. Each penumbra widens as its joint lifts.
function laboratory(scene) {
  const light=new T.DirectionalLight(0xfff2e7,1.76)
  light.position.set(.8,-.6,1)
  const rim=new T.DirectionalLight(0xfff5df,1.9)
  rim.position.set(-.3,.8,.76)
  scene.add(rim,light,new T.HemisphereLight(0xf6faff,0xe1cabb,1.48))

  const spots=Array.from({length:33},()=>new T.Vector4())
  const uniforms={spots:{value:spots}}
  const plane=new T.Mesh(new T.PlaneGeometry(6000,6000),new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec2 xy;
      void main(){
        xy=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 xy;
      uniform vec4 spots[33];
      void main(){
        float occlusion=0.;
        for(int i=0;i<33;i++){
          vec4 source=spots[i];
          vec2 d=(xy-source.xy)/source.z;
          occlusion+=exp2(-dot(d,d)*1.5)*source.w;
        }
        vec2 uv=gl_FragCoord.xy;
        float grain=fract(52.982*fract(dot(uv,vec2(.06711056,.00584))))-.5;
        float sky=smoothstep(-185.,280.,dot(xy,normalize(vec2(-.59,.91))));
        vec3 c=mix(vec3(.24,.285,.328),vec3(.062,.085,.12),sky);
        c=c*(vec3(.18,.19,.20)+vec3(.82,.81,.80)*exp(-occlusion))+grain*.014;
        gl_FragColor=vec4(c,1.);
      }`
  }))
  scene.add(plane)
  return j=>{
    let i=0
    function shadow(a,r,strength,z,drift=.14){
      const h=Math.max(0,a.z-z)
      spots[i++].set(a.x-h*drift,a.y+h*drift*.58,r+.49*h,strength*r/(r+.62*h))
    }
    for(const a of [j.pelvis,mix(j.pelvis,j.torso,.5),j.torso]){
      shadow(a,27,.239,31,.67)
      shadow(a,19,.22,29)
    }
    shadow(j.skull,23,.27,16,.38)
    for(const s of ['L','R']){
      shadow(j['lower_leg_'+s],16,.66,14)
      shadow(j['foot_'+s],7,1.16,4.25)
      shadow(j['toe_'+s],6.73,1.02,4)
      shadow(j['finger_'+s],5.06,.74,3)
      for(const key of ['frontpad_', 'pad_']){
        const tip=j[key+s].clone()
        shadow(tip,5.21,1.59,1.3)
      }
    }
    const tail=tailNodes.map(k=>j[k]||j.pelvis)
    tail.forEach((p,k)=>shadow(p,8.53-k*.35,.44,4))
    for(let k=3;k<tail.length-1;k++)shadow(mix(tail[k],tail[k+1],.5),7,.34,4)
  }
}

function cameraRig(camera) {
  camera.up.set(0,0,1)
  let aim,distance,prev,prevTorso,prevHeight,prevAspect
  return (j,aspect,t,worldTorso)=>{
    const headHeight=j.skull.z
    const height=Math.max(headHeight+31,j.torso.z+38,j.pelvis.z+45)
    const lift=clamp((headHeight-78)/97,0,1)
    const x=mix(j.pelvis,j.skull,.46)
    x.z=height*(.444+.043*lift)
    x.x-=4+2*(1-lift)
    const field=Math.max(height*1.27,151,254/aspect)
    const radius=field/(2*Math.tan(camera.fov*tau/720))
    // Teleports between trials should cut directly to the new framing.
    // The display-space skeleton has had the world translation removed.
    const jump=worldTorso&&prevTorso&&Math.hypot(
      worldTorso[0]-prevTorso[0],worldTorso[1]-prevTorso[1],worldTorso[2]-prevTorso[2]
    )>.4
    const snap=!aim||jump||prevHeight-headHeight>90||t<prev||t-prev>.26||prevAspect!==aspect
    prevTorso=worldTorso?.slice()
    prevHeight=headHeight
    prevAspect=aspect
    const dt=snap?0:Math.max(.001,t-prev)
    const k=snap?1:1-Math.exp(-dt*(headHeight>105?27:16))
    if(!aim){aim=x.clone();distance=radius}
    aim.lerp(x,k)
    distance+=(radius-distance)*k
    const yaw=.82+.07*lift,elevation=.173-.037*lift
    const direction=v(Math.sin(yaw)*Math.cos(elevation),-Math.cos(yaw)*Math.cos(elevation),Math.sin(elevation))
    camera.position.copy(direction).multiplyScalar(distance).add(aim)
    camera.lookAt(aim)
    prev=t
  }
}

/**
 * Render a world-space DM Control rat pose. The host owns scheduling, pause
 * and playback. The viewer never advances time or creates controller input.
 */
export function mountRat(container){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(22.5,1,2,6000)
  scene.background=new T.Color(0x10161f)
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})
  const canvas=renderer.domElement
  canvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none'
  canvas.setAttribute('role','img')
  canvas.setAttribute('aria-label','Virtual white laboratory rat, animated from the simulation’s joint positions')
  container.appendChild(canvas)
  const compact=matchMedia('(max-width: 650px)').matches
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  // Use a smaller, fully batched coat where no hardware rasterizer is available.
  const gl=renderer.getContext()
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  const software=Boolean(info&&/swiftshader|llvmpipe|softpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))
  scene.userData.software=software
  const place=buildAnimal(scene,software ? .29 : compact ? .59 : 1)
  const shade=laboratory(scene)
  const follow=cameraRig(camera)
  let current,closed=false
  function update(frame){
    if(closed)return
    current=frame
    const t=Number.isFinite(frame?.t)?frame.t:0
    const j=readPose(frame)
    place(j,reduce.matches?0:t,clamp(frame?.speed||0,0,1))
    shade(j)
    follow(j,camera.aspect,t,frame?.joints?.torso)
    renderer.render(scene,camera)
  }
  function size(w,h){
    if(closed||!w||!h)return
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    const scale=Math.min(software?1.23:2,Math.max(1.64,devicePixelRatio||1),1536/w,1120/h)
    renderer.setSize(Math.round(w*scale),Math.round(h*scale),false)
    update(current)
  }
  const ro=new ResizeObserver(entries=>{
    const {width,height}=entries[0].contentRect
    size(width,height)
  })
  ro.observe(container)
  size(container.clientWidth,container.clientHeight)
  return {update,destroy(){
    if(closed)return
    closed=true
    ro.disconnect()
    scene.traverse(obj=>{
      obj.geometry?.dispose()
      obj.material?.dispose()
    })
    renderer.dispose()
    canvas.remove()
  }}
}
