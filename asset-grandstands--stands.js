import * as T from './three.module.js'
import {kit,paint} from './asset-grandstands--kit.js'

// One static, indexed batch per structure; no per-seat objects or animation.
const meshes=new Map(),surface=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
const palette=Object.values(paint),colors=new Map()
function color(hex){
 if(!colors.has(hex)){
   const c=new T.Color(hex)
   colors.set(hex,[c.r,c.g,c.b].map(v=>Math.round(255*v)))
 }
 return colors.get(hex)
}
function read(name){
 if(meshes.has(name))return meshes.get(name)
 const d=new DataView(Uint8Array.from(atob(kit[name]),s=>s.charCodeAt(0)).buffer)
 const n=d.getUint16(0,true),p=[],idx=[],slots=[],lut=new Map()
 for(let j=2+6*n;j<d.byteLength;j+=7){
   const slot=d.getUint8(j+6)
   for(let k=0;k<3;k++){
     const i=d.getUint16(j+k*2,true),id=i*32+slot
     if(!lut.has(id)){
       lut.set(id,slots.length);slots.push(palette[slot])
       for(let a=0;a<3;a++)p.push(d.getInt16(2+i*6+a*2,true)/1e4)
     }
     idx.push(lut.get(id))
   }
 }
 const piece={p,idx,slots};meshes.set(name,piece)
 return piece
}
export function grandstand(scene,{cx,base,cz,yaw=0,width,rows,covered,island=false,seats=0,label=false}){
 const xyz=[],rgb=[],indices=[],v=new T.Vector3(),up=new T.Vector3(0,1,0),rotation=new T.Quaternion()
 function part(name,x,y,z,w=1,h=1,d=1,tint,rot){
   const {p,slots,idx}=read(name),start=xyz.length/3
   for(let i=0;i<slots.length;i++){
     v.set(p[3*i]*w,p[3*i+1]*h,p[3*i+2]*d)
     if(rot)v.applyQuaternion(rot)
     xyz.push(v.x+x,v.y+y,v.z+z)
     // Shade the seating bowl, not the sunlit roof and fascia. A cool
     // skylight wash reaches exposed aisle ends and the open front.
     const finish=tint??slots[i],c=color(finish)
     const inset=Math.min(1,Math.max(0,(front-v.z-z)*.56),Math.max(0,(width*.5-Math.abs(x+v.x))*.69))
     const shelter=covered&&name!=='canvas'&&v.y+y<top+2.1?inset:0
     // Bake material response in the existing vertex colours. The awning
     // picks up light on its ridgelines and loses it in the fabric valleys;
     // the low cedar skirt sits in the shadow of the projecting front rail.
     const a=p[3*i],b=p[3*i+1],t=p[3*i+2]
     let finishGain=1
     if(name==='canvas'){
       const valance=.86+.12*b+.12*Math.abs(a)
       finishGain=finish===paint.seam?.76:valance-(finish===paint.stone?.16:0)
     }else if(name==='trim')finishGain=.28+.25*(.5-b)
     else if(name==='front')finishGain=finish===paint.forest?.88+.66*(.5+b):.84+.12*b
     else if(name==='back')finishGain=.48+.55*b
     else if(name==='bench'||name==='deck')finishGain=.69+.46*t
     else if(name==='step')finishGain=.79+.34*t
     else if(name==='block'&&finish===paint.shade)finishGain=1.14-.32*b
     const shade=finishGain*(1-.15*inset-.36*shelter)
     const bounce=tint===paint.shade?5:0
     rgb.push(Math.min(255,Math.round(c[0]*shade+bounce)),Math.min(255,Math.round(c[1]*(shade+.045*shelter)+bounce*1.6)),
       Math.min(255,Math.round(c[2]*(shade+.13*shelter)+bounce*1.8)))
   }
   for(const i of idx)indices.push(start+i)
 }
 const beam=(x,y,z,w,h,d,c)=>part('block',x,y,z,w,h,d,c)
 function rod(a,b,r,c=paint.alum){
   const axis=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=axis.length()
   part('tube',a[0]+axis.x/2,a[1]+axis.y/2,a[2]+axis.z/2,r,len,r,c,rotation.setFromUnitVectors(up,axis.normalize()))
 }
 const rise=island?.53:.47,depth=island?1.1:1.06,front=depth*rows*.5
 const aisle=island?0:(Math.floor(seats*.49)-(seats-1)*.5)*.73
 const half=island?.59:.345,railZ=front+.1,top=(rows-1)*rise
 // Timber benches, steel runners and individual backrests. Preserve an
 // uninterrupted clear gangway centered over the actual skipped seat.
 for(let j=0;j<rows;j++){
   const y=j*rise,z=front-(j+.5)*depth
   beam(0,y/2-.127,z,width,y+.195,depth,paint.gun)
   part('deck',0,y,z,width,1,depth)
   for(const s of [-1,1]){
     const end=s*(width*.5-.095),start=aisle+s*half
     const w=Math.abs(end-start),u=(start+end)*.5
     part('bench',u,y,z-.174,w)
     const count=Math.ceil(w/1.92)
     for(let k=0;k<=count;k++)part('foot',u+(k/count-.5)*(w-.24),y,z-.174)
     const places=Math.max(1,Math.round(w/.71))
     if(j===rows-1||!island||j===0){
       for(let i=0;i<places;i++)part('back',u+((i+.5)/places-.5)*w,y,z-.174,w/places/.7)
     }else{
       beam(u,y+.602,z-.39,w,.27,.062,paint.leaf)
       beam(u,y+.754,z-.39,w,.037,.067,paint.oak)
       for(let k=0;k<=count;k++)beam(u+(k/count-.5)*(w-.15),y+.44,z-.363,.044,.26,.045,paint.gun)
     }
     const x=s*(width/2-.03)
     rod([x,y,z+.325],[x,y+1.07,z+.325],.045)
   }
   if(j<rows-1)for(let k=1;k<=2;k++)part('step',aisle,y+.019+k*rise/3,z-depth*(k-.5)/4,2*half,k*rise/3,depth*.25)
 }
 for(const side of [-1,1]){
   const x=side*(width/2-.03)
   for(const a of [.49,1.01])rod([x,a,railZ],[x,a+top+.27,-front],.055)
   rod([x,top,-front],[x,top+1.28,-front],.052)
   if(rows>2){
     const u=aisle+side*(half-.04)
     rod([u,.878,front-depth*.48],[u,top+.878,-front+depth*.52],.045,paint.steel)
     for(let j=0;j<rows;j+=2)rod([u,j*rise,front-(j+.48)*depth],[u,j*rise+.885,front-(j+.48)*depth],.042)
     if(rows%2===0)rod([u,top,-front+.52*depth],[u,top+.878,-front+.52*depth],.042)
   }
 }
 // Stamped enamel roundels on framed fascia panels, cedar pilasters,
 // brushed metal guardrails and continuous handrail above the nosing.
 const bays=Math.max(3,Math.round((width/3.1-1)/2)*2+1),pitch=width/bays
 for(let i=0;i<bays;i++){
   const x=(i+.5-bays/2)*pitch
   part('front',x,.224,front+.023,pitch-.012,.76)
   if(!(island&&label&&!covered)){
     part('roundel',x,.235,front+.088,.93,.93,.93)
     for(const s of [-1,1])beam(x+s*(pitch*.235+.09),.232,front+.085,pitch*.35,.016,.019,paint.brass)
   }
   if(!island){
     beam(x,-1.03,front+.028,pitch-.03,1.82,.067,paint.gun)
     part('trim',x,-.539,front+.069,pitch*.95,.65,1)
   }
 }
 for(let i=0;i<=bays;i++){
   const x=(i-bays/2)*(width-.061)/bays
   rod([x,.57,railZ],[x,.989,railZ],.051)
   if(i<bays)rod([x+pitch*.5,.57,railZ],[x+pitch*.5,.988,railZ],.034)
   if(i>0&&i<bays)beam(x,.2,front+.085,.057,.763,.04,paint.shade)
 }
 for(const a of [.784,.978])rod([-width/2,a,railZ],[width/2,a,railZ],a>.9?.058:.026,a>.9?paint.bone:paint.alum)
 if(!covered){
   for(const a of [.5,1.22])rod([-width/2,top+a,-front],[width/2,top+a,-front],.056)
   for(let i=1;i<bays;i++)rod([(i-bays/2)*pitch,top,-front],[(i-bays/2)*pitch,top+1.22,-front],.044)
 }else{
   const ceiling=rows*rise+(island?2.35:1.99),eave=front+(island?rows*.05+.76:.56),peak=island?1.14:.82
   const spans=Math.ceil(width/3),span=(width+.74)/spans
   for(let i=0;i<spans;i++)part('canvas',(i+.5-spans/2)*span,ceiling,0,span,peak,eave*2)
   const fascia=island&&label?1.16:.465
   part('front',0,ceiling-fascia*.5,eave,width+.75,fascia)
   for(const s of [-1,1]){
     beam(0,ceiling-.092,s*(front+.085),width+.67,.144,.158,paint.steel)
     for(let i=0;i<=spans;i++){
       const x=(i-spans/2)*span
       rod([x,ceiling-.052,s*eave],[x,ceiling+peak-.058,0],.066,paint.bone)
       rod([x,ceiling-.133,s*(front+.07)],[x,ceiling-.133,0],.058,paint.alum)
       rod([x,ceiling-.133,s*front*.66],[x,ceiling+peak-.058,0],.052,paint.steel)
     }
   }
   beam(0,ceiling+peak,0,width+.78,.091,.102,paint.bone)
   const pillars=bays
   for(let i=0;i<=pillars;i++){
     const x=(i-pillars/2)*(width-.11)/pillars
     for(const s of [-1,1]){
       const z=s*(front+.136),baseY=s<0?top:0
       rod([x,baseY,z],[x,ceiling,z],.108,paint.bone)
       part('bracket',x,ceiling-.133,z,i===0||i===pillars?.58:1)
     }
   }
   beam(0,(ceiling+top)/2,-front-.094,width,ceiling-top,.077,paint.shade)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('color',new T.Uint8BufferAttribute(rgb,3,true));g.setIndex(indices)
 g.computeVertexNormals();g.computeBoundingSphere()
 const mesh=new T.Mesh(g,surface)
 mesh.name='Grandstand • '+rows+' tiers'+(covered?' · tension canopy':' · open')
 mesh.position.set(cx,base,cz);mesh.rotation.y=yaw;scene.add(mesh)
}
