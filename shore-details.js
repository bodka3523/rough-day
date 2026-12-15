import {cypress} from './asset-causeway--cypress.js'
import * as T from './three.module.js'
import {shore,scenicHeight,access,halfWidth} from './course.js'

// Supplemental visual joinery only. Existing shore geometry and course.js
// remain authoritative for land, water, ball, and player collision.
export function shoreDetails(scene){
 const boardMat=new T.MeshStandardMaterial({color:0x927c68,roughness:1})
 boardMat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 timberLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntimberLocal=position;')
   shader.fragmentShader='varying vec3 timberLocal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     float fiber=sin(timberLocal.y*92.+sin(timberLocal.x*18.)*1.3)*.034;
     fiber+=sin(timberLocal.y*217.+sin(timberLocal.x*51.)*.8)*.012;
     float ends=smoothstep(.32,.49,abs(timberLocal.x));
     diffuseColor.rgb*=1.+fiber-.10*ends;
   `)
 }
 const capMat=new T.MeshStandardMaterial({color:0xb2a38b,roughness:1})
 const tideMat=new T.MeshStandardMaterial({color:0x485645,roughness:1})
 const postMat=new T.MeshStandardMaterial({color:0xb8a994,roughness:1})
 const count=320,boards=new T.InstancedMesh(new T.BoxGeometry(1,.185,.048),boardMat,count*4)
 const caps=new T.InstancedMesh(new T.BoxGeometry(1,.075,.23),capMat,count)
 const waterline=new T.InstancedMesh(new T.BoxGeometry(1,.052,.012),tideMat,count)
 const posts=new T.InstancedMesh(new T.BoxGeometry(.08,.90,.075),postMat,Math.ceil(count/7))
 const dummy=new T.Object3D(),color=new T.Color()
 const rand=i=>{const a=Math.sin(i*91.731+7.1)*45217.17;return a-Math.floor(a)}
 function put(mesh,i,x,y,z,ang,len,tint){
   dummy.position.set(x,y,z);dummy.rotation.set(0,ang,0);dummy.scale.set(len,1,1);dummy.updateMatrix()
   mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,color.setScalar(tint))
 }
 for(let i=0;i<count;i++){
   const z0=-25+i*160/count,z1=-25+(i+1)*160/count,z=(z0+z1)/2
   const x0=shore(z0)[0],x1=shore(z1)[0],x=(x0+x1)/2,dx=x1-x0,dz=z1-z0,L=Math.hypot(dx,dz)
   const nx=dz/L,nz=-dx/L,ang=Math.atan2(-dz,dx),h=scenicHeight(x,z)
   const ox=x+nx*.186,oz=z+nz*.186,variation=.66+.29*rand(i)
   for(let j=0;j<4;j++)put(boards,i*4+j,ox,h-.19-j*.198,oz,ang,L*1.015,variation+.028*rand(i*5+j))
   put(caps,i,x+nx*.065,h-.095,z+nz*.065,ang,L*1.018,variation)
   put(waterline,i,x+nx*.215,h-.86,z+nz*.215,ang,L*1.01,.68+.13*rand(i+1400))
   if(i%7===0)put(posts,Math.floor(i/7),x+nx*.24,h-.48,z+nz*.24,ang,1,.79+.13*rand(i+710))
 }
 for(const m of [boards,caps,waterline,posts]){m.receiveShadow=true;scene.add(m)}
 cypress(scene,access,halfWidth)
}
