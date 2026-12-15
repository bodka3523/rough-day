import * as T from './three.module.js'
import {hole} from './holes.js'
import {groundHeight,waterEdge,bunkerRatio,fairEdge,out,targetFor,routedLie} from './routing.js'
import {routedPatrons} from './gallery-patrons.js'
import hardware from './asset-tee-gallery--geometry.js'

// Selected dry tee shoulders, local to the shot heading. Each pair is yards
// across / forward; the third field marks the gold-shirted course volunteers.
// The par-three cove has room only for a marshal and a guest, not a public line.
const runs={
 12:{line:[[8.7,52],[7.1,54],[5.8,56],[5.3,59]],people:[
  [5.05,60,1],[9.35,52.7],[8.7,53.65],[8.15,54.7],[7.3,55.53],[6.8,56.57],[6.55,57.84],[6.17,58.98]]},
 13:{people:[[-6.44,10.55,1],[-8.15,9.65]]},
 16:{line:[[-9.3,14.8],[-8.3,18],[-8.1,21],[-7.8,24]],people:[
  [-10.05,15.8],[-9.65,16.64],[-10.42,17.46],[-9.25,17.85],[-9.15,19.27],
  [-9,21.85],[-9.81,22.42],[-8.9,23.1],[-7.28,24.75,1]]},
 18:{line:[[-8.65,15.4],[-8.22,18.3],[-7.44,21],[-7.23,24],[-7.75,27.1]],people:[
  [-7.3,14.17,1],[-9.4,16],[-9.36,16.9],[-10.76,16.7],[-9,18.3],
  [-8.37,21.2],[-9.75,21.08],[-8.17,22.35],[-8.1,23.25],[-9.68,23.4],
  [-8.38,25.3],[-9.27,25.6],[-8.8,26.57],[-7.2,27.81,1]]}
}
export function teeGallery(scene,atlas,sun){
 const run=runs[hole.number]
 if(!run)return
 const Z=hole.yards,[tx,tz]=targetFor({x:0,z:Z},245),a=Math.atan2(tx,Z-tz)
 const point=([u,t])=>{
   const x=u*Math.cos(a)+t*Math.sin(a),z=Z-t*Math.cos(a)+u*Math.sin(a)
   return new T.Vector3(x,groundHeight(x,z),z)
 }
 const safe=({x,z})=>!out(x,z,-1)&&waterEdge(x,z)>2.5&&bunkerRatio(x,z)>1.35&&
   fairEdge(x,z)>5&&['Rough','Deep rough'].includes(routedLie(x,z))
 const line=(run.line||[]).map(point),group=run.people.map(point)
 if(!group.every(safe))return
 for(let i=1;i<line.length;i++)for(let n=0;n<=16;n++)
   if(!safe(line[i].clone().lerp(line[i-1],n/16)))return
 const centre=group.reduce((s,p)=>s.add(p),new T.Vector3()).divideScalar(group.length)
 let seed=217*hole.number
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const pick=list=>list[Math.floor(rand()*list.length)]
 const people=group.map(({x,y,z},i)=>{
   const marshal=run.people[i][2],size=marshal?1.035:.9+rand()*.17
   const face=Math.atan2(-x,Z-z)
   atlas.save();atlas.lineCap='round';atlas.beginPath();atlas.moveTo(x,z)
   atlas.lineTo(x-1.65*size*sun.x/sun.y,z-1.65*size*sun.z/sun.y)
   atlas.lineWidth=.43;atlas.strokeStyle='rgba(0,0,0,.61)';atlas.stroke()
   atlas.fillStyle='rgba(0,0,0,.65)';atlas.beginPath();atlas.arc(x,z,.34,0,Math.PI*2);atlas.fill();atlas.restore()
   const angle=face+(rand()-.5)*1.28
   return {u:x-centre.x,v:z-centre.z,h:y-centre.y,angle,turn:face-angle+.36*(rand()-.5),
     size,scale:size,wide:.88+.2*rand(),seat:false,pose:marshal?3:pick([0,1,0,2,3]),
     shirt:marshal?0xf4b63b:pick([0x256995,0xe0674b,0xece6ce,0x498f81,0xf9f3df,0x93bfdf,0xbf4850]),
     skin:pick([0x713f2f,0xd49b71,0xe8b68e,0xf4bf94,0xba7652]),
     cap:marshal?0x144337:pick([0xf3eddb,0x1e384c,0x803737,0xf6efce,0,0]),
     hair:pick([0x27221d,0x844931,0xad895e,0x544038]),mane:!marshal&&rand()<.28,
     trouser:marshal?0x293e47:pick([0x2a4248,0x887e6b,0xd7c4a2,0xeae3ce]),
     stripe:marshal?0:rand()<.27?0xfbf3d6:0,glasses:rand()<.53,shoes:pick([0xf4f3e8,0x33362c])}
 })
 routedPatrons(scene,people,centre.x,centre.y,centre.z,0)
 if(!line.length)return
 // Bend the Blender line to each slope. The hardware is one static draw
 // and shares the original terrain atlas; nothing enters the physics scene.
 const xyz=[],rgb=[],indices=[]
 function add(name,p,q=p){
   const [tint,verts,faces]=hardware[name],color=new T.Color('#'+tint),base=xyz.length/3
   for(let i=0;i<verts.length;i+=3){
     const t=verts[i]/3,v=verts[i+2]
     if(p===q)xyz.push(p.x+verts[i],p.y+verts[i+1],p.z+v)
     else xyz.push(p.x+t*(q.x-p.x)-v*(q.z-p.z)/3,p.y+verts[i+1]+t*(q.y-p.y),p.z+t*(q.z-p.z)+v*(q.x-p.x)/3)
     rgb.push(color.r,color.g,color.b)
   }
   for(const idx of faces)indices.push(idx+base)
 }
 line.forEach((p,i)=>{add('Post',p);add('Brass',p);if(i)add('Rope',line[i-1],p)})
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(indices);g.computeVertexNormals()
 const rope=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true}))
 rope.name='Tee ropes • Gallery-Line';scene.add(rope)
}
