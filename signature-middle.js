import * as T from './three.module.js'
import {forms} from './signature-middle-data.js'
import {hole} from './holes.js'
import {groundHeight,waterEdge,bunkerRatio,greenRatio,fairEdge,targetFor,routedLie} from './routing.js'

// Blender-authored kit; only unpack shapes actually used by the selected hole.
function unpack(name){
 const [palette,n,data]=forms[name],raw=atob(data),b=new DataView(Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer)
 const index=[],rgb=[],pos=[]
 for(let i=0;i<n*6;i+=2)pos.push(b.getInt16(i,true)/8192)
 const colors=palette.map(h=>new T.Color(h))
 for(let i=n*6;i<b.byteLength;i+=7){
   index.push(b.getUint16(i,true)*3,b.getUint16(i+2,true)*3,b.getUint16(i+4,true)*3)
   rgb.push(colors[b.getUint8(i+6)])
 }
 return {pos,index,rgb}
}
export function signatureMiddle(scene){
 const {number,yards}=hole
 if(number<13||number>15)return
 const [tx,tz]=targetFor({x:0,z:yards},245),heading=Math.atan2(tx,yards-tz)
 const tee=(u,t)=>[u*Math.cos(heading)+t*Math.sin(heading),yards-t*Math.cos(heading)+u*Math.sin(heading)]
 let seed=number*821
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const kit={},pieces=[]
 let count=0
 function place(name,x,z,s=1,yaw=rand()*6.28){
   // Preserve the standing room of Palm Cove’s tee marshals.
   if(number===13&&Math.hypot(x+6.44,z-145.45)<1.03)return
   if(!['Rough','Deep rough'].includes(routedLie(x,z))||waterEdge(x,z)<.85||greenRatio(x,z)<1.3||bunkerRatio(x,z)<1.22||fairEdge(x,z)<2.2)return
   const model=kit[name]??=unpack(name)
   pieces.push({model,x,z,s,yaw,h:groundHeight(x,z),shade:.83+rand()*.32})
   count+=model.index.length
 }
 function drift(name,x,z,w,d,n,size){
   for(let i=0;i<n;i++){
     const t=(i+.5)/n-.5
     place(name,x+t*w+(rand()-.5)*.42,z+t*d+(rand()-.5)*.92,size*(.67+.53*rand()))
   }
 }
 if(number===13){
   // Palm Cove: wind-turned palmettos and exposed coquina along the cove.
   drift('coquina',-5.1,144.95,1.1,1.5,4,.95)
   drift('fan',-5.15,144.41,1.15,1.4,5,1.29)
   drift('coquina',5.15,144,2,-2,5,.84)
   drift('fan',5.35,143,2.6,-2.5,6,1.08)
   drift('coquina',-9,10,6,6,8,.98)
   drift('fan',-11,8,5,4,6,1.39)
   drift('fan',23,16,3,9,8,1.68)
 }else if(number===14){
   // White Ribbon: pale sea oats trace the ridge above the long waste area.
   drift('oats',...tee(-8,14),6,5,20,.9)
   drift('oats',...tee(-6,11),4,3,14,.68)
   drift('oats',...tee(5.4,12),3,-4,14,.76)
   drift('oats',-19,231,5,-13,22,1.28)
   drift('oats',-23,172,1,14,26,1.43)
   drift('oats',-23,9,6,12,19,1.58)
   drift('oats',-9,-22,14,-2,22,1.34)
 }else{
   // Pine Gate: a weathered rail and fern verge mark the spectator side.
   for(const [u,t,angle] of [[-6.65,10.9,-.45],[5.85,11.1,.45]]){
     const [x,z]=tee(u,t)
     place('cedar',x,z,1.14,angle-heading)
     drift('fern',x,z+.55,3.2,-Math.sin(angle)*2.5,13,1.34)
   }
   drift('fern',-62,134,9,-14,10,1.92)
   drift('fern',-10,126,7,-15,12,2.08)
   drift('fern',18,20,4,12,12,1.71)
   drift('fern',-8,-22,13,-2,14,1.51)
 }
 if(!count)return
 const positions=new Float32Array(count*3),colors=new Float32Array(count*3)
 let k=0
 for(const {model:{pos,index,rgb},x,z,h,s,yaw,shade} of pieces){
   const a=s*Math.cos(yaw),b=s*Math.sin(yaw)
   for(let i=0;i<index.length;i++){
     const j=index[i],c=rgb[Math.floor(i/3)],v=pos[j+1],light=shade*(.61+.52*Math.min(1,v*1.8))
     positions[k]=x+a*pos[j]+b*pos[j+2];colors[k++]=c.r*light
     positions[k]=h+s*v-.018;colors[k++]=c.g*light
     positions[k]=z+a*pos[j+2]-b*pos[j];colors[k++]=c.b*light
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(positions,3))
 g.setAttribute('color',new T.BufferAttribute(colors,3))
 g.computeVertexNormals()
 const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}))
 m.name='Middle course · '+hole.title
 scene.add(m)
}
