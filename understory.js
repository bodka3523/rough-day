import * as T from './three.module.js'
import {hole as h} from './holes.js'
import {count,fan} from './understory-data.js'
import {groundHeight,waterEdge,bunkerRatio,greenRatio,fairEdge,targetFor,out} from './routing.js'

// A single solid, pleated palm mesh. The slight curl and parted leaf tips
// remain visible from the reverse side, without alpha or billboard overdraw.
function geometry(){
 const bytes=Uint8Array.from(atob(fan),c=>c.charCodeAt(0)),data=new DataView(bytes.buffer)
 const pos=new Float32Array(count*3),rgb=new Uint8Array(count*3)
 for(let i=0;i<count;i++)for(let j=0;j<3;j++){
   pos[i*3+j]=data.getInt16(i*9+j*2,true)/18000
   rgb[i*3+j]=bytes[i*9+6+j]
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(pos,3))
 g.setAttribute('color',new T.BufferAttribute(rgb,3,true))
 g.setIndex(new T.BufferAttribute(new Uint16Array(bytes.slice(9*count).buffer),1))
 g.computeVertexNormals()
 return g
}

export function understory(scene,atlas){
 // No shared RNG: tree silhouettes, baked turf and holes stay identical.
 let seed=13931+h.number*919
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const Z=h.yards,[tx,tz]=targetFor({x:0,z:Z},245),a=Math.atan2(tx,Z-tz),c=Math.cos(a),s=Math.sin(a)
 const rows=[]
 function plant(x,z,size){
   if(waterEdge(x,z)<size+1.55||bunkerRatio(x,z)<1.35||greenRatio(x,z)<1.62||
      fairEdge(x,z)<5||out(x,z)||Math.hypot(x,z-Z)<11.3)return
   if(rows.some(p=>Math.hypot(x-p.x,z-p.z)<.53*(size+p.size)))return
   const y=groundHeight(x,z)
   if([[-1,0],[1,0],[0,1],[0,-1]].some(([dx,dz])=>Math.abs(groundHeight(x+dx*size,z+dz*size)-y)>.25*size))return
   rows.push({x,y,z,size,yaw:rand()*Math.PI*2,silver:rand()})
 }
 function bed(u,t,size){plant(u*c+t*s,Z-t*c+u*s,size)}
 // Dwarf palms feather one end of the existing beds, with an uneven
 // juvenile skirt. Keep the line to the pin and yardage face unobstructed.
 const left=h.number%3===0?1.13:.94
 bed(-8.99,12.87,left);bed(-8.15,12.14,.66);bed(-9.64,12.37,.54)
 if(h.number!==13)bed(-7.5,12.98,.78)
 bed(6.95,12.86,.84);bed(7.64,12.24,.57)
 if(h.number%2===0)bed(6.07,13.21,.69)
 // Sparse dry-bank clumps, never the continuous fringing reed layer.
 const candidates=[]
 for(const polygon of h.water)for(const [x,z] of polygon){
   if(Math.hypot(x,z)<25||Math.hypot(x,z-Z)<28)continue
   for(let i=0;i<6;i++){
     const ang=i*Math.PI/3,px=x+4.1*Math.cos(ang),pz=z+4.1*Math.sin(ang)
     if(waterEdge(px,pz)<3.7||fairEdge(px,pz)<13||Math.abs(px)<15||out(px,pz))continue
     candidates.push([px,pz,ang]);break
   }
 }
 for(let i=0;i<2&&candidates.length;i++){
   const [x,z,ang]=candidates[Math.floor((i+.26+.4*rand())*candidates.length/2)]
   plant(x,z,.98);plant(x+Math.sin(ang)*1.02,z-Math.cos(ang)*1.02,.71)
 }
 if(!rows.length)return
 const batch=new T.InstancedMesh(geometry(),new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}),rows.length)
 batch.name='Blender • Saw palmettos'
 const ctx=atlas.image.getContext('2d')
 ctx.save();ctx.setTransform(atlas.image.width/256,0,0,atlas.image.height/(Z+144),atlas.image.width/2,80*atlas.image.height/(Z+144))
 rows.forEach(({x,y,z,size,yaw,silver},i)=>{
   const m=new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(size,size*(.96+.16*silver),size*(.94+.11*rand())))
   batch.setMatrixAt(i,m.setPosition(x,y-.019,z))
   batch.setColorAt(i,new T.Color().setRGB(.85+.27*silver,.87+.16*silver,.76+.35*silver))
   const r=size*1.02,contact=ctx.createRadialGradient(x,z,0,x,z,r)
   contact.addColorStop(0,'#000d');contact.addColorStop(.5,'#0007');contact.addColorStop(1,'#0000')
   ctx.fillStyle=contact;ctx.fillRect(x-r,z-r,2*r,2*r)
 })
 ctx.restore();atlas.needsUpdate=true;scene.add(batch)
}
