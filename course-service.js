import * as T from './three.module.js'
import {hole} from './holes.js'
import {groundHeight,waterEdge,greenRatio,bunkerRatio,routedLie,out} from './routing.js'
import data from './course-service-data.js'

// Two hospitality loading bays and the veranda. No new obstruction surface,
// shared random draws, shadow pass, or per-frame updates.
const bays={11:[17,-32,-1.08],15:[25.6,-24.1,-1.29],18:[-5,-39,1.19]}
export function addCourseService(scene,atlas,sun){
 const site=bays[hole.number]
 if(!site)return
 const [x,z,yaw]=site,a=Math.cos(yaw),b=Math.sin(yaw)
 const at=(u,v)=>[x+u*a+v*b,z-u*b+v*a]
 for(const u of [-.82,0,.82])for(const v of [-1.48,0,1.48]){
   const q=at(u,v)
   if(routedLie(...q)!=='Deep rough'||out(...q,-1)||waterEdge(...q)<3.8||greenRatio(...q)<1.55||bunkerRatio(...q)<1.4)return
 }
 const y=(u,v)=>groundHeight(...at(u,v)),w=.53,d=.81
 const A=y(-w,-d),B=y(w,-d),C=y(-w,d),D=y(w,d)
 const dx=(B+D-A-C)/(4*w),dz=(C+D-A-B)/(4*d)
 if(Math.hypot(dx,dz)>.14||Math.abs(A+D-B-C)>.05)return
 const read=(s,F)=>new F(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
 const geo=new T.BufferGeometry()
 const linear=Float32Array.from({length:256},(_,i)=>new T.Color(i/255,0,0).convertSRGBToLinear().r)
 geo.setAttribute('position',new T.BufferAttribute(Float32Array.from(read(data.v,Int16Array),v=>v*.0005),3))
 geo.setAttribute('normal',new T.BufferAttribute(read(data.n,Int8Array),3,true))
 geo.setAttribute('color',new T.BufferAttribute(Float32Array.from(read(data.c,Uint8Array),v=>linear[v]),3))
 geo.setIndex(new T.BufferAttribute(read(data.i,Uint16Array),1))
 const cart=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.67,metalness:.08}))
 cart.name='Tournament supply cart'
 cart.position.set(x,(A+B+C+D)/4-.012,z)
 cart.rotation.set(-Math.atan(dz),yaw,Math.atan(dx),'YXZ')
 scene.add(cart)
 function shade(X,Z,W,H,alpha){
   atlas.save();atlas.translate(X,Z);atlas.rotate(-yaw);atlas.scale(W,H)
   const g=atlas.createRadialGradient(0,0,0,0,0,1)
   g.addColorStop(0,'rgba(0,0,0,'+alpha+')');g.addColorStop(.65,'rgba(0,0,0,'+.84*alpha+')');g.addColorStop(1,'rgba(0,0,0,0)')
   atlas.fillStyle=g;atlas.fillRect(-1,-1,2,2);atlas.restore()
 }
 shade(x,z,.99,1.65,.88)
 shade(x-1.86*sun.x/sun.y,z-1.86*sun.z/sun.y,1.05,1.44,.59)
 for(const u of [-w,w])for(const v of [-d,d])shade(...at(u,v),.23,.36,.9)
}
