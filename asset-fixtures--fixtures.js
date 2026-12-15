import * as T from './three.module.js'
import {assets,palette} from './asset-fixtures--fixtures-data.js'

const linear=palette.map(hex=>new T.Color('#'+hex))
function fixture(name){
 const unpack=(bytes,Type)=>new Type(Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)).buffer)
 const {v,n,c,i}=assets[name],geo=new T.BufferGeometry()
 const colors=new Float32Array(atob(c).length*3)
 unpack(c,Uint8Array).forEach((id,j)=>linear[id].toArray(colors,j*3))
 geo.setAttribute('position',new T.BufferAttribute(Float32Array.from(unpack(v,Int16Array),x=>x*.00002),3))
 geo.setAttribute('normal',new T.BufferAttribute(unpack(n,Int8Array),3,true))
 geo.setAttribute('color',new T.BufferAttribute(colors,3))
 geo.setIndex(new T.BufferAttribute(unpack(i,Uint16Array),1))
 return geo
}

export function blueTees(scene,placements){
 const markers=new T.InstancedMesh(fixture('Blue tee'),new T.MeshStandardMaterial({
   vertexColors:true,roughness:.38,metalness:.19
 }),placements.length)
 markers.name='Blender • Links marker'
 placements.forEach(([x,y,z],i)=>{
   markers.setMatrixAt(i,new T.Matrix4().makeRotationY(-.23*Math.sign(x)).setPosition(x,y,z))
 })
 markers.castShadow=true
 scene.add(markers)
}

export function tournamentStakes(scene,posts){
 const sticks=new T.InstancedMesh(fixture('Boundary'),new T.MeshStandardMaterial({
   vertexColors:true,roughness:.81
 }),posts.length)
 sticks.name='RD • Tournament stakes'
 const matrix=new T.Matrix4(),tint=new T.Color()
 posts.forEach(([x,y,z,red],i)=>{
   const H=red?.68:.94
   // The previous box height, center line, clearance and red/white coding
   // stay exact. Only the paint value varies slightly between adjacent stakes.
   sticks.setMatrixAt(i,matrix.makeScale(1,H,1).setPosition(x,y+.45*H,z))
   sticks.setColorAt(i,tint.setHex(red?0xc83126:0xfaf6eb).multiplyScalar(.979+.021*Math.sin(53*i)))
 })
 scene.add(sticks)
}

export function yardageSeat(scene,plaque){
 const bezel=new T.Mesh(fixture('Yardage seat'),new T.MeshStandardMaterial({
   vertexColors:true,roughness:.63,metalness:.16
 }))
 bezel.name='RD • Flush yardage seat'
 bezel.position.copy(plaque.position)
 bezel.rotation.y=plaque.rotation.y
 bezel.receiveShadow=true
 scene.add(bezel)
}
