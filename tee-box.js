import * as T from './three.module.js'
import {height} from './course.js'

import {blueTees} from './asset-fixtures--fixtures.js'

export function teeBox(scene,yards=128){
 const markerZ=yards-1.2
 blueTees(scene,[-1.8,1.8].map(x=>[x,height(x,markerZ),markerZ]))
 // Older repaired turf marks blend into the cut grass. The live impact system
 // draws separate, darker fresh scars and continues to clear only those on reset.
 const patches=[[-1.52,129.3,.20,.047],[-.76,130.5,.15,.034],[1.58,129.14,.18,.040],[-1.77,126.96,.16,.035],[1.72,130.45,.20,.042],[-.51,131.2,.14,.035]]
 const scarMat=new T.MeshBasicMaterial({color:0x89965e,transparent:true,opacity:.48,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2})
 for(const [x,base,length,width] of patches){
  const z=base+yards-128
  const vertices=[x,height(x,z)+.004,z],tri=[]
  for(let k=0;k<15;k++){
   const a=k*Math.PI*2/14,rough=1+.19*Math.sin(k*7.7+x*3)
   const px=x+Math.cos(a)*width*rough,pz=z+Math.sin(a)*length*rough
   vertices.push(px,height(px,pz)+.004,pz)
   if(k)tri.push(0,k,k+1)
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(tri)
  scene.add(new T.Mesh(geo,scarMat))
 }
}
