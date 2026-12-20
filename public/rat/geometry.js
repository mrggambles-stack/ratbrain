import * as T from 'three';

// All distances in renderer space are millimetres. X is anterior, Y left, Z up.
export const v = (x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const up = v(0,0,1)
export const mix = (a,b,t)=>a.clone().lerp(b,t)
export const clamp = (x,a,b)=>Math.min(b, Math.max(a,x))
export const tau = Math.PI*2
export function random(seed){
  return ()=>{ seed = (Math.imul(seed,1664525) + 1013904223) >>> 0; return seed / 4294967296 }
}
export function mesh(root,geom,mat){
  const object = new T.Mesh(geom, mat)
  root.add(object)
  return object
}
export function group(root, pos=v()){
  const obj = new T.Group()
  obj.position.copy(pos)
  obj.userData.software=root.userData.software
  root.add(obj)
  return obj
}
export function ellipsoid(root,mat,pos,size){
  const obj = mesh(root,new T.SphereGeometry(1,28,20),mat)
  obj.position.copy(pos)
  obj.scale.copy(size)
  return obj
}
export function strand(root,mat,points,radius,steps=9,sides=6) {
  const frames = new T.CatmullRomCurve3(points).computeFrenetFrames(steps,false)
  const curve = new T.CatmullRomCurve3(points)
  return mesh(root,surface(steps,sides,(u,w)=>{
    const i = Math.round(u*steps), a = w*tau
    const r = typeof radius==='function' ? radius(u) : radius
    return curve.getPointAt(u).addScaledVector(frames.normals[i], r*Math.cos(a))
      .addScaledVector(frames.binormals[i], r*Math.sin(a))
  }),mat)
}
export function lattice(n,m) {
  const geom = new T.BufferGeometry()
  const uv=[],indices=[]
  for(let i=0; i<=n; ++i){
    for(let j=0; j<=m; ++j){
      uv.push(i/n,j/m)
      if(i&&j){
        const a = i*(m+1)+j,b=a-m-1
        indices.push(b-1,b,a-1,a-1,b,a)
      }
    }
  }
  geom.setIndex(indices)
  geom.setAttribute('position',new T.BufferAttribute(new Float32Array((n+1)*(m+1)*3),3))
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  return geom
}
export function surface(n,m,fn){
  const g=lattice(n,m)
  for(let i=0; i<=n; i++) for(let j=0; j<=m; j++){
    const p=fn(i/n,j/m)
    g.attributes.position.setXYZ(i*(m+1)+j,p.x,p.y,p.z)
  }
  g.computeVertexNormals()
  return g
}
export function basis(obj,x,left){
  const z = v().crossVectors(x,left).normalize()
  const y = v().crossVectors(z,x).normalize()
  obj.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
}
export function segment(obj,from,to,stretch=1,length=2){
  obj.position.copy(mix(from,to,.5))
  const delta = to.clone().sub(from)
  obj.scale.x = delta.length()*stretch/length
  obj.quaternion.setFromUnitVectors(v(1,0,0),delta.normalize())
}
