import * as T from 'three'
import {v, tau, clamp, random, mesh, surface} from './geometry.js'

// Cross sections: longitudinal position, half width, half height, height
// offset, ambient occlusion, warm tint and guard hair length. Smooth
// interpolation keeps the profile continuous between dissimilar sections.
export function loft(rings,shape=(p)=>p) {
  const curve = rings.map((row,i)=>row.map((x,j)=>{
    const a = rings[Math.max(0,i-1)], b = rings[Math.min(i+1,rings.length-1)]
    return (b[j]-a[j]) / (b[0]-a[0])
  }))
  return (u,w)=>{
    const x = rings[0][0] + u*(rings.at(-1)[0]-rings[0][0])
    const i = clamp(rings.findLastIndex(r=>r[0]<=x),0,rings.length-2)
    const a = rings[i], b = rings[i+1], d = b[0]-a[0], t=(x-a[0])/d
    const h = t*t*(3-2*t)
    function blend(k) {
      return (1-h)*a[k]+h*b[k]+d*t*(1-t)*((1-t)*curve[i][k]-t*curve[i+1][k])
    }
    const p = v(x,blend(1)*Math.cos(w*tau),blend(2)*Math.sin(w*tau)+blend(3))
    p.shade=blend(4)
    p.rose=blend(5)
    p.lengthMM=blend(6)
    return shape(p,w*tau)
  }
}

const vertex = /* glsl */ `
varying vec3 N, W, local;
varying vec3 shade;
attribute vec3 appearance;
#ifdef SPINE
  // A moving orthonormal basis sampled along the torso midline.
  uniform vec3 centers[33], laterals[33], dorsals[33];
  mat3 frame(int i){
    return mat3(cross(laterals[i],dorsals[i]),laterals[i],dorsals[i]);
  }
#endif
#ifdef GUARD_HAIR
  attribute vec3 root;
  attribute vec3 skinNormal;
  attribute vec3 growth;
  attribute float thickness;
#endif
void main(){
  shade=appearance;
  #ifdef GUARD_HAIR
    vec3 p=root, n=skinNormal, bend=growth;
    // A slightly darker root and a fine light-catching tip.
    shade.x+=position.y*.07-.026;
  #else
    vec3 p=position,n=normal;
  #endif
  local=p;
  #ifdef SPINE
    float slot=clamp((p.x+80.)*.2,0.,31.999);
    int k=int(slot);
    float t=fract(slot);
    mat3 b=frame(k)*(1.-t)+frame(k+1)*t;
    p=mix(centers[k],centers[k+1],t)+b*vec3(0.,p.yz);
    n=b*n;
    #ifdef GUARD_HAIR
      bend=b*bend;
    #endif
  #endif
  W=(modelMatrix*vec4(p,1.)).xyz;
  N=normalize((vec4(normalMatrix*n,0.)*viewMatrix).xyz);
  #ifdef GUARD_HAIR
    vec3 tangent=mat3(modelMatrix)*bend;
    vec3 right=normalize(cross(tangent,cameraPosition-W));
    W+=tangent*position.y+right*position.x*thickness;
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
}`

// Soft-box key, opposing rim and warm floor return. All lighting in
// this study is authored in display space for the web canvas.
const fragment = /* glsl */ `
varying vec3 N,W,local,shade;
#ifdef FALLOFF
  uniform vec4 occluders[5];
#endif
float noise(vec3 p){
  p=fract(p*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
void main(){
  vec3 n=normalize(N);
  vec3 eye=normalize(cameraPosition-W);
  vec3 key=normalize(vec3(.58,-.52,1.));
  float face=max(0.,dot(eye,n));
  float d=dot(n,key);
  float sky=max(0.,n.z);
  float rim=pow(1.-face,3.) * (.5+.5*max(0.,n.y));
  float ao=smoothstep(-5.,20.,W.z);
  float light=.793+.143*d+.041*sky + .155*rim + .038*pow(max(0.,dot(eye,reflect(-key,n))),8.);
  #ifdef FALLOFF
    float blocker=0.;
    for(int i=0;i<5;i++){
      vec3 site=occluders[i].xyz-W;
      float r=occluders[i].w;
      float len=max(.1,length(site));
      float inner=clamp(.56+.72*dot(n,site)/len,.11,1.);
      blocker=max(blocker,inner*exp(-max(0.,(len-r)*.071)));
    }
    light*=1.-.26*blocker;
  #endif
  light=light*(.72+.28*ao)*shade.x;
  #ifdef GUARD_HAIR
    light+=.023*shade.z;
  #else
    light+=.07*(noise(floor(local*4.))-.5)-.026;
  #endif
  vec3 white=vec3(1.025,1.,.957);
  vec3 under=vec3(.983,.963,.95);
  vec3 albedo=mix(mix(under,white,smoothstep(-.45,.84,n.z)),vec3(1.115,.881,.817),clamp(shade.y,0.,1.));
  gl_FragColor=vec4(min(vec3(1.),albedo*light),1.);
}`

// One triangle per tapered strand, normally sharing a single set of root attributes.
// Guard hairs are seeded so grooming never shimmers between frames.
export function fur(root,fn,count,uniforms={},n=64,m=56) {
  const rng=random(54823+count)
  const options = uniforms.centers ? {SPINE:1} : {}
  if(uniforms.occluders)options.FALLOFF=1
  const makeMat=(hair)=>new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,defines:hair?{...options,GUARD_HAIR:1}:options,
    vertexShader:vertex,fragmentShader:fragment
  })
  const base=[]
  const surfaceGeo = surface(n,m,(u,w)=>{
    const p=fn(u,w)
    base.push(p.shade,p.rose,0)
    return p
  })
  surfaceGeo.setAttribute('appearance',new T.Float32BufferAttribute(base,3))
  mesh(root,surfaceGeo,makeMat(false)).frustumCulled=false
  const software=root.userData.software
  const geom=software?new T.BufferGeometry():new T.InstancedBufferGeometry()
  const triangle=[-1,0,0,1,0,0,0,1,0]
  if(software){
    // CPU WebGL backends may issue a draw per instance. Expand each
    // glyph in the buffer once, preserving the same shader and pose.
    const packed=new Float32Array(count*9)
    for(let i=0;i<count;i++)packed.set(triangle,i*9)
    geom.setAttribute('position',new T.BufferAttribute(packed,3))
  }else geom.setAttribute('position',new T.Float32BufferAttribute(triangle,3))
  const roots=[],normals=[],growth=[],thickness=[],appearance=[]
  for(let i=0;i<count;i++){
    const u=.002+rng()*.996, w=rng(), p=fn(u,w)
    const dx=fn(u+.001,w).sub(fn(u-.001,w)).normalize()
    const arc=fn(u,w+.001).sub(fn(u,w-.001)).normalize()
    const normal=arc.clone().cross(dx).normalize()
    // Groom the hairs in small locks following the contour, with
    // occasional guard hairs standing just proud of the underfur.
    const direction=uniforms.limb ? .91 : -.85
    const wave=Math.sin(2.7*w*tau+.16*p.x)+.6*Math.sin(22*w*tau+.27*p.x)
    const strand = dx.multiplyScalar(direction).addScaledVector(normal,.19+rng()*.61)
      .addScaledVector(arc,.13*wave + .5*(rng()-.5))
    const length=p.lengthMM*(.45+rng()*.70+Math.pow(rng(),12)*.78)
    strand.normalize().multiplyScalar(length)
    roots.push(p.x,p.y,p.z)
    normals.push(normal.x,normal.y,normal.z)
    growth.push(strand.x,strand.y,strand.z)
    thickness.push(.065+.081*rng())
    const shade=(rng()+rng()-1)*.155+.023*wave
    appearance.push(p.shade+shade,p.rose,rng()-.5)
  }
  for(const [key,list] of Object.entries({root:roots,skinNormal:normals,growth,appearance,thickness})){
    const stride=key==='thickness'?1:3
    if(software){
      const packed=new Float32Array(list.length*3)
      for(let i=0;i<list.length;i++){
        const at=i*3-2*(i%stride)
        packed[at]=packed[at+stride]=packed[at+2*stride]=list[i]
      }
      geom.setAttribute(key,new T.BufferAttribute(packed,stride))
    }else geom.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(list),stride))
  }
  if(!software)geom.instanceCount=count
  mesh(root,geom,makeMat(true)).frustumCulled=false
}
