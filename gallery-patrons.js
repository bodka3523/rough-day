import * as T from './three.module.js'
import {palette,parts} from './gallery-parts.js'

// Indexed Blender wardrobe. Local +Z is forward; units are yards.
const cache=new Map()
function read(name){
 if(cache.has(name))return cache.get(name)
 const bytes=Uint8Array.from(atob(parts[name]),s=>s.charCodeAt(0))
 const data=new DataView(bytes.buffer),n=data.getUint16(0,true)
 const xyz=new Float32Array(n*3),slot=new Uint8Array(n),idx=[]
 let p=2
 for(let i=0;i<n;i++){
   for(let j=0;j<3;j++,p+=2)xyz[i*3+j]=data.getInt16(p,true)/10000
   slot[i]=bytes[p++]
 }
 for(;p<data.byteLength;p+=2)idx.push(data.getUint16(p,true))
 const result={xyz,slot,idx}
 cache.set(name,result)
 return result
}
const fabric=new T.MeshLambertMaterial({vertexColors:true})
function batch(people,detail,origin){
 const pos=[],colors=[],indices=[]
 for(const p of people){
   const {u,h,v,angle,turn,scale,size,seat,wide,shirt,skin,hair,trouser,cap,pose,mane,glasses,stripe,shoes}=p
   // Stable garment choices in local stand coordinates; the high and low
   // mesh variants share the same style without advancing any game RNG.
   const key=(Math.imul(Math.round(u*100),73856093)^Math.imul(Math.round(v*100),19349663)^shirt)>>>0
   const brim=cap?(key%5===0?'sun':key%5===1?'visor':'cap'):''
   const banded=!!stripe||key%11===2
   const trim=stripe&&stripe!==shirt?stripe:shirt>0xbcbcbc?0x234b54:0xf2e7cb
   const shades=glasses||key%7<2
   const headWidth=.94+.018*((key>>5)&7)
   const shape=.91+.022*((key>>9)&7)
   const colorset=[skin,shirt,trouser,shoes,hair,cap||hair,banded?trim:shirt,...palette.slice(7)].map(value=>new T.Color(value).multiplyScalar(p.shade??1))
   function part(name,head=false,torso=false){
     const {xyz,slot,idx}=read(name),base=pos.length/3
     const a=angle+(head?turn:0),c=Math.cos(a),s=Math.sin(a)
     const w=(head?headWidth:wide*shape)*scale
     for(let i=0;i<slot.length;i++){
       const x=xyz[i*3]*w,y=xyz[i*3+1]-(seat&&torso?.345:0),z=xyz[i*3+2]*scale
       pos.push(u+x*c+z*s-origin.x,h+y*size-origin.y,v+z*c-x*s-origin.z)
       const rgb=colorset[slot[i]]
       colors.push(Math.min(255,Math.round(rgb.r*255)),Math.min(255,Math.round(rgb.g*255)),Math.min(255,Math.round(rgb.b*255)))
     }
     for(let i=0;i<idx.length;i++)indices.push(idx[i]+base)
   }
   if(!detail||p.backRow){
     part(seat?'farSeat':'far')
     part('fieldShirt',false,true)
     if(banded)part('fieldStripe',false,true)
     part('fieldArms'+(seat?1:pose===3?2:pose?1:0),false,true)
     part('fieldHead',true,true)
     if(mane)part('fieldMane',true,true)
     if(!brim||brim==='visor')part('fieldHair',true,true)
     if(brim)part(brim==='sun'?'fieldSun':brim==='visor'?'fieldVisor':'fieldHat',true,true)
     if(shades)part('fieldGlasses',true,true)
     continue
   }
   part('polo',false,true);part('waist',false,true);part('arms'+(seat?1:pose%4),false,true)
   part(seat?'sitting':p.shorts?'shorts':'trousers')
   part('head',true,true)
   if(banded)part('stripe',false,true)
   if(mane)part(key%2?'mane':'tail',true,true)
   if(!mane&&key%6===0)part('beard',true,true)
   if(!cap||brim==='visor')part('swept',true,true)
   if(cap)part(brim==='sun'?'sunhat':brim==='visor'?'visor':'hat',true,true)
   if(shades)part('glasses',true,true)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true))
 geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere()
 const mesh=new T.Mesh(geo,fabric)
 mesh.name=detail?'Gallery | detailed':'Gallery | distance'
 return mesh
}
export function routedPatrons(scene,patrons,cx,cy,cz,yaw){
 if(!patrons.length)return
 const lod=new T.LOD();lod.position.set(cx,cy,cz);lod.rotation.y=yaw
 // The back rows of the large closing-hole stands are screened by the front.
 const front=Math.max(...patrons.map(p=>p.v))
 const people=patrons.map((p,i)=>({...p,backRow:patrons.length>50&&front-p.v>1.75,wide:.95+.35*(p.wide-1),shorts:i%3===2}))
 lod.addLevel(batch(people,true,new T.Vector3()),0)
 lod.addLevel(batch(people,false,new T.Vector3()),34,.12)
 scene.add(lod)
}
export function islandPatrons(scene,crowd){
 // Split at natural breaks along the rope so the flight camera only sees
 // the nearest groups in high detail. The far stands use one cheap batch.
 for(const people of [crowd.filter(p=>!p.rope),crowd.filter(p=>p.rope&&p.v<80),crowd.filter(p=>p.rope&&p.v>=80)]){
   if(!people.length)continue
   if(!people[0].rope){scene.add(batch(people,false,new T.Vector3()));continue}
   const origin=people.reduce((v,p)=>v.add(new T.Vector3(p.u,p.h,p.v)),new T.Vector3()).divideScalar(people.length)
   const lod=new T.LOD();lod.position.copy(origin)
   lod.addLevel(batch(people,true,origin),0)
   lod.addLevel(batch(people,false,origin),45,.13)
   scene.add(lod)
 }
}
