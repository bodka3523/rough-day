import * as T from './three.module.js'
import {palette,count,bytes} from './asset-causeway--bay.js'

// One 12-bay run per side. The inner return follows the former timber edge,
// the outer edge caps the original pilings. No rail through the shot window.
export function cypress(scene,access,halfWidth){
 const raw=Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)),d=new DataView(raw.buffer)
 const p=new Float32Array(3*count),n=new Int8Array(3*count),c=new Float32Array(3*count),wood=new Float32Array(count)
 const colors=palette.map(x=>new T.Color('#'+x))
 for(let i=0;i<count;i++){
   for(let j=0;j<3;j++){
     p[3*i+j]=d.getInt16(i*10+2*j,true)/25000
     n[3*i+j]=d.getInt8(i*10+6+j)
   }
   const slot=raw[10*i+9]
   colors[slot].toArray(c,i*3);wood[i]=slot<3?1:0
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(p,3))
 g.setAttribute('normal',new T.BufferAttribute(n,3,true))
 g.setAttribute('color',new T.BufferAttribute(c,3))
 g.setAttribute('wood',new T.BufferAttribute(wood,1))
 g.setIndex(new T.BufferAttribute(new Uint16Array(raw.buffer,count*10),1))
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.89})
 mat.onBeforeCompile=s=>{
   s.vertexShader='attribute float wood; varying vec4 timber;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     timber=vec4(position.x,position.z+position.y*.52,wood,instanceColor.r*67.);`)
   s.fragmentShader='varying vec4 timber;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     float u=timber.x, v=timber.y, seed=timber.w;
     vec2 delta=vec2((u-.46*sin(seed))*.37,v-.11-.043*cos(seed));
     float knot=length(delta);
     float q=v+.002*sin(9.*u+seed)+.004*sin(3.*u+seed)+delta.y*exp(-470.*knot*knot)*1.45;
     float fade=1.-smoothstep(.002,.012,fwidth(q));
     float fibres=.072*sin(q*263.+seed)+.034*sin(q*487.+sin(2.*u+seed))+.045*sin(110.*q-seed);
     float finish=1.+fade*fibres-.27*exp(-4000.*knot*knot)-.14*smoothstep(.96,1.08,abs(u));
     diffuseColor.rgb*=mix(1.,finish,timber.z);`)
 }
 const run=new T.InstancedMesh(g,mat,24),step=(access.end-access.start)/12
 run.name='Blender • Cypress causeway'
 for(let i=0;i<24;i++){
   const x=access.start+(i%12+.5)*step,side=i<12?1:-1
   const yaw=Math.atan2(-.55,1)+(side<0?Math.PI:0)
   run.setMatrixAt(i,new T.Matrix4().makeRotationY(yaw).setPosition(x,0,access.z(x)+side*halfWidth))
   run.setColorAt(i,new T.Color().setScalar(.78+.12*Math.sin(i*75.3)))
 }
 run.receiveShadow=true;scene.add(run)
}
