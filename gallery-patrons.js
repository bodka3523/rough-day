import * as T from './three.module.js'
import {galleryReaction} from './crowd-performance.js'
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
// Four compact per-vertex bytes: hip-to-head influence, spectator phase,
// and the local left/right clap direction. Both LODs use the same pose key;
// the renderer updates one shared uniform, never the geometry or draw list.
const reduceMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
const clock=new T.Vector4()
fabric.onBeforeRender=()=>{
 if(reduceMotion?.matches){clock.set(0,0,0,0);return}
 const now=performance.now(),r=galleryReaction,elapsed=(now-r.started)*.001
 const active=elapsed>=0&&elapsed<r.duration
 clock.set(now*.001,active?elapsed:0,r.duration,active?r.strength:0)
}
fabric.onBeforeCompile=shader=>{
 shader.uniforms.galleryClock={value:clock}
 shader.vertexShader=`
   attribute vec4 galleryMotion;
   uniform vec4 galleryClock;
 `+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float weight=galleryMotion.x,seed=galleryMotion.y;
   float cycle=galleryClock.x*(.81+seed*.49);
   float phase=seed*18.85;
   // Quiet shifts of weight while watching. Anchor both feet and seats.
   transformed.x+=.018*weight*(sin(cycle+phase)-sin(phase));
   if(galleryClock.w>0.){
     float beat=galleryClock.y-.36*seed;
     float energy=galleryClock.w*smoothstep(0.,.32,beat)
                 *smoothstep(0.,.65,galleryClock.z-galleryClock.y);
     float clap=.5-.5*cos(beat*(18.+seed*8.));
     vec2 hands=galleryMotion.zw;
     transformed.xz+=hands*(.085*clap*energy);
     transformed.y+=energy*(weight*(.034+.008*clap)+length(hands)*(.12+.024*clap));
   }
 `)
}
const shoe=[[-.077,0,-.084],[.077,0,-.084],[-.069,0,.205],[.069,0,.205],[-.072,.103,-.02],[.072,.103,-.02]]
const sole=[0,5,1,0,4,5,4,3,5,4,2,3,0,2,4,1,5,3]
const clamp01=v=>Math.max(0,Math.min(1,v))
function batch(people,detail,origin){
 const pos=[],colors=[],indices=[],motion=[]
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
   const shape=.9+.029*((key>>9)&7)
   const phase=(key^(key>>>13))&127
   const hip=seat?.53:.85,forward=(seat?.11:.016)+.013*((key>>14)&7)+(p.lean||0)*.42
   const shift=(((key>>17)&15)-7.5)*.011,stagger=(((key>>21)&7)-3.5)*.022
   const nod=(((key>>24)&7)-3.5)*.042,clasp=seat||pose%4===1||pose%4===2
   const rest=(((key>>27)&7)-3.5)*.032,ca=Math.cos(angle),sa=Math.sin(angle)
   const colorset=[skin,shirt,trouser,shoes,hair,cap||hair,banded?trim:shirt,...palette.slice(7)].map(value=>new T.Color(value).multiplyScalar(p.shade??1))
   // Reflected sky under the roof keeps faces readable in the back tiers.
   const shade=1-(p.shade??1)
   if(shade>0)for(const rgb of colorset){
     rgb.r+=.012*shade
     rgb.g+=.021*shade
     rgb.b+=.032*shade
   }
   // Soften the primary-colour jersey wall while keeping marshals legible.
   const jersey=colorset[1],weave=.83+.026*((key>>3)&7)
   // Sky fill on cotton and skin keeps the shaded side out of silhouette.
   // Tint by fabric, not footwear: a dark jersey shouldn't turn grey just
   // because the same spectator is wearing white shoes.
   const linen=.025+.012*((key>>19)&7)
   if(shirt!==0xffce49&&shirt!==0xf4b63b){
     const lum=.25*jersey.r+.62*jersey.g+.13*jersey.b
     jersey.lerp(new T.Color().setRGB(.85*lum+.04,lum+.08,lum+.1),linen+.09)
   }
   jersey.multiplyScalar(weave)
   const skinTone=colorset[0]
   skinTone.r+=.027;skinTone.g+=.018;skinTone.b+=.014
   if(!banded)colorset[6].copy(jersey)
   function part(name,head=false,torso=false){
     const {xyz,slot,idx}=read(name),base=pos.length/3
     const a=angle+(head?turn:0),c=Math.cos(a),s=Math.sin(a)
     const w=(head?headWidth:wide*shape)*scale
     const joined=clasp&&(name==='arms1'||name==='arms2'||name==='fieldArms1')
     // The wardrobe stores a complete left arm before the right, including
     // interlocking fingers crossing x=0. Move each hand as a unit.
     let side=-127
     for(let i=0;i<slot.length;i++){
       const X=xyz[i*3],Y=xyz[i*3+1],Z=xyz[i*3+2]
       // Relax the rigid shoulder line and alter stance without shifting the
       // seat joint. Keep hats, glasses and hair pivoting with the neck.
       const lift=torso?clamp01((Y-.86)*1.35):0,feet=seat||torso?0:clamp01(1-Y/.82)
       const wrist=joined?clamp01((.236-Math.abs(X))*5.6)*clamp01(Z*7):0
       // Carry the same dropped shoulder and slight waist taper through
       // cuffs and stripes at both LODs, without moving elbows off the hands.
       const top=torso&&!head?clamp01((Y-1.31)*8):0
       const waist=torso&&!head?clamp01((1.21-Y)*4)*clamp01((Y-.84)*8):0
       const x=X*w*(1-.072*waist)+(X<0?-1:1)*feet*shift*.38
       const y=Y-(seat&&torso?.345:0)-shift*X*lift+rest*wrist-(head?Z*nod:0)-top*Math.abs(X)*.17
       const z=(Z+(head?(Y-1.5)*nod:0)+(X<0?-1:1)*feet*stagger)*scale
       const sway=lift*shift,lean=lift*forward
       pos.push(u+x*c+z*s+sway*ca+lean*sa-origin.x,h+y*size-origin.y,v+z*c-x*s+lean*ca-sway*sa-origin.z)
       if(joined&&X>.12)side=127
       const direction=side*wrist
       motion.push(Math.round(127*clamp01((y-hip)*1.12)),phase,Math.round(ca*direction),Math.round(-sa*direction))
       // Baked contact at the floor, under cuffs and beneath cap brims.
       const rgb=colorset[slot[i]]
       let occlusion=torso?.76+.24*clamp01((Y-.88)*1.82):.55+.45*clamp01(Y*2.4)
       if(head&&slot[i]===0)occlusion*=.76+.24*clamp01((Y-1.49)*7)-.18*(cap?clamp01((Y-1.62)*10):0)
       if(torso&&!head&&(slot[i]===1||slot[i]===6)){
         const seam=clamp01((Math.abs(X)-.113)*8)*clamp01((.104-Math.abs(Z))*9)
         const bib=clamp01((Y-1.33)*8)*clamp01((.125-Math.abs(X))*10)
         occlusion*=1-.26*seam-.28*bib-.12*waist
       }
       const gain=occlusion*255
       colors.push(Math.min(255,Math.round(rgb.r*gain)),Math.min(255,Math.round(rgb.g*gain)),Math.min(255,Math.round(rgb.b*gain)))
     }
     for(let i=0;i<idx.length;i++)indices.push(idx[i]+base)
   }
   if(!detail||p.backRow){
     part(seat?'farSeat':'far')
     // The low-detail leg mesh ends at the ankle. Complete exposed
     // silhouettes with a tapered six-vertex shoe; back tiers are occluded.
     if(!seat&&!p.backRow)for(const sign of [-1,1]){
       const base=pos.length/3,c=colorset[3]
       for(const [dx,dy,dz] of shoe){
         const x=(.117*sign+dx)*wide*shape*scale+sign*shift*.38
         const z=(dz+sign*stagger)*scale
         pos.push(u+x*ca+z*sa-origin.x,h+dy*size-origin.y,v+z*ca-x*sa-origin.z)
         const k=dy>.05?204:95
         colors.push(Math.round(k*c.r),Math.round(k*c.g),Math.round(k*c.b))
         motion.push(0,phase,0,0)
       }
       for(const i of sole)indices.push(base+i)
     }
     part('fieldShirt',false,true)
     if(banded)part('fieldStripe',false,true)
     part('fieldArms'+(clasp?1:pose===3?2:0),false,true)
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
 geo.setAttribute('galleryMotion',new T.Int8BufferAttribute(motion,4,true))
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
