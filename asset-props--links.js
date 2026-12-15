import * as T from './three.module.js'
import {hardware,palette} from './asset-props--links-data.js'

// Keep the two copies of a marker / canopy in one draw. All positions are
// measured in course units, independent of the physics or collision surfaces.
const cache=new Map(),colors=palette.map(c=>new T.Color('#'+c))
function unpack(name){
 if(cache.has(name))return cache.get(name)
 const [scale,count,encoded]=hardware[name]
 const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
 const view=new DataView(bytes.buffer),geo=new T.BufferGeometry()
 const pos=new Float32Array(count*3),norm=new Int8Array(count*3),color=new Float32Array(count*3)
 for(let i=0;i<count;i++){
   for(let j=0;j<3;j++){
     pos[i*3+j]=view.getInt16(i*10+j*2,true)/scale
     norm[i*3+j]=view.getInt8(i*10+6+j)
   }
   colors[bytes[i*10+9]].toArray(color,i*3)
 }
 geo.setAttribute('position',new T.BufferAttribute(pos,3))
 geo.setAttribute('normal',new T.BufferAttribute(norm,3,true))
 geo.setAttribute('color',new T.BufferAttribute(color,3))
 geo.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer,count*10),1))
 cache.set(name,geo)
 return geo
}
export function links(scene,name,placements){
 const cloth=name==='Hospitality bay',marker=name==='Links marker'
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:cloth?.87:.52,metalness:cloth?0:.14,side:cloth?T.DoubleSide:T.FrontSide})
 const batch=new T.InstancedMesh(unpack(name),mat,placements.length)
 batch.name='Blender • '+name
 placements.forEach(([x,y,z,yaw=0],i)=>batch.setMatrixAt(i,new T.Matrix4().makeRotationY(yaw).setPosition(x,y,z)))
 batch.castShadow=marker;batch.receiveShadow=!marker
 scene.add(batch)
}
