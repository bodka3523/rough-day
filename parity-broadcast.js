import * as T from './three.module.js'
import {hole} from './holes.js'
import {groundHeight,waterEdge,greenRatio,bunkerRatio,out,fairEdge} from './routing.js'
import data from './parity-broadcast-data.js'

// Outside the greenside gallery ends, facing the flag. Only the larger
// spectator banks merit a temporary riser; 17 keeps its permanent tower.
// [world X, world Z, riser height in yards]; no shared RNG or play changes.
const spots={
 10:[26.8,-3.4,0],11:[-36.3,3.2,.91],12:[7.5,-22.8,0],
 13:[-4.5,-25.3,1.04],14:[25.8,-16.3,0],15:[6,-29,0],
 16:[-38,14.1,.94],18:[22.5,-25.6,1.14]
}
export function broadcastPoint(scene,ink){
 const site=spots[hole?.number]
 if(!site)return
 const [x,z,rise]=site,raised=rise>0,yaw=Math.atan2(-x,-z)
 let high=-Infinity,low=Infinity
 // Test the oriented footprint plus a small safety margin. A future
 // course edit should quietly withhold a station rather than move a hazard.
 for(const u of [-1,0,1])for(const v of [-1,0,1]){
   const w=raised?1.3:.93,d=raised?1.35:1.1
   const a=x+Math.cos(yaw)*u*w+Math.sin(yaw)*v*d
   const b=z-Math.sin(yaw)*u*w+Math.cos(yaw)*v*d
   if(out(a,b,-1)||waterEdge(a,b)<2.5||bunkerRatio(a,b)<1.25||greenRatio(a,b)<1.47||fairEdge(a,b)<4)return
   const h=groundHeight(a,b)
   high=Math.max(high,h);low=Math.min(low,h)
 }
 if(high-low+rise+.045>(raised?1.65:.365))return
 const unpack=(s,Ctor)=>new Ctor(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
 const geo=new T.BufferGeometry()
 const linear=Float32Array.from({length:256},(_,i)=>new T.Color(i/255,0,0).convertSRGBToLinear().r)
 geo.setAttribute('position',new T.BufferAttribute(Float32Array.from(unpack(data.v,Int16Array),x=>x*.0005),3))
 geo.setAttribute('normal',new T.BufferAttribute(unpack(data.n,Int8Array),3,true))
 geo.setAttribute('color',new T.BufferAttribute(Float32Array.from(unpack(data.c,Uint8Array),x=>linear[x]),3))
 const indices=unpack(data.i,Uint16Array)
 geo.setIndex(new T.BufferAttribute(raised?indices:indices.subarray(0,data.fieldCount),1))
 const platform=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.06}))
 platform.name='RD TV • Greenside'
 platform.userData.raised=raised
 platform.rotation.y=yaw
 platform.position.set(x,high+.045+rise,z)
 scene.add(platform)
 ink?.(x,z,raised?1.98:1.38,raised?1.87:1.5,yaw,.82)
 return platform
}
