import * as T from './three.module.js'
import data from './broadcast-tower-data.js'

// 242 editable Blender parts, one static draw. Keep specular highlights
// restrained at the tiny angles seen from the tee and over the lake.
export function broadcastTower(){
 const unpack=(s,Ctor)=>new Ctor(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
 const geo=new T.BufferGeometry()
 const linear=Float32Array.from({length:256},(_,i)=>new T.Color(i/255,0,0).convertSRGBToLinear().r)
 geo.setAttribute('position',new T.BufferAttribute(Float32Array.from(unpack(data.v,Int16Array),x=>x*.0005),3))
 geo.setAttribute('normal',new T.BufferAttribute(unpack(data.n,Int8Array),3,true))
 geo.setAttribute('color',new T.BufferAttribute(Float32Array.from(unpack(data.c,Uint8Array),x=>linear[x]),3))
 geo.setIndex(new T.BufferAttribute(unpack(data.i,Uint16Array),1))
 const platform=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.06}))
 platform.name='RD TV • Hole 17'
 return platform
}
