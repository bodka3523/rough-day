// Fixed scenery beyond the greens. The existing daylight bake supplies the
// contact shadows. No player physics, camera callbacks or shared RNG here.
import * as T from './three.module.js'
import {hole} from './holes.js'
import {height} from './course.js'
import kit from './asset-closing-signatures--kit.js'

// [asset, x, z, turn, scale, foundation adjustment], in course yards.
const sites={
 16:[['Lookout',-5.5,-29.3,.21,1,.13],
     ['Planter',-7.17,-25.62,.21,.84,-.13],['Planter',-3.03,-26.48,.21,.84,-.13]],
 17:[['Timekeeper',-28.32,-25.70,.62,.76,.06],
     ['Planter',-27.94,-24.89,.62,.9,-.105],['Planter',-30.17,-23.43,.62,.86,-.11]],
 18:[['Veranda',-16.8,-33.9,.15,1],['Veranda',-12.38,-34.54,.15,1],
     ['Veranda',-7.96,-35.22,.15,1],
     ...[-18.55,-16.05,-13.55,-11.05,-8.55,-6.05].map(x=>['Planter',x,-31.84-(x+18.55)*.15,.15,1,-.075])]
}
export function closingSignature(scene){
 const xyz=[],rgb=[],index=[],decoded={}
 for(const [name,x,z,a,s,lift=0] of sites[hole.number]||[]){
   const [palette,n,data]=kit[name]
   const [view,colors]=decoded[name]??=[new DataView(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer),
     palette.map(c=>new T.Color('#'+c))]
   const base=xyz.length/3,c=Math.cos(a)*s/2500,t=Math.sin(a)*s/2500,y=height(x,z)+lift
   for(let i=0;i<7*n;i+=7){
     const dx=view.getInt16(i,true),dz=view.getInt16(i+4,true)
     xyz.push(x+c*dx+t*dz,y+view.getInt16(i+2,true)*s/2500,z+c*dz-t*dx)
     const color=colors[view.getUint8(i+6)]
     rgb.push(color.r,color.g,color.b)
   }
   for(let i=7*n;i<view.byteLength;i+=2)index.push(base+view.getUint16(i,true))
 }
 if(!index.length)return
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setIndex(index);g.computeVertexNormals()
 const m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true}))
 m.name='Closing landmark '+hole.number
 scene.add(m)
}
