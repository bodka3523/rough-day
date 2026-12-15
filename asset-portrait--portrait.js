// Ring indices stay in the authored order. Only the unmodeled collar extension
// at the bottom of the head is added here, for the kinetic neck solver.
import * as T from './three.module.js'
import {spec,portraitData} from './asset-portrait--mesh.js'
export function portraitGeometry(index,pad=0){
 const n=spec[index?2:0],rows=spec[index?3:1]
 const [p,c]=portraitData[index].map(str=>Uint8Array.from(atob(str),s=>s.charCodeAt(0)))
 const q=new Int16Array(p.buffer)
 const count=(rows+pad)*n,xyz=new Float32Array(count*3),color=new Float32Array(count*3),density=new Float32Array(count)
 const indexBuffer=new Uint16Array(6*(rows+pad-1)*n)
 for(let j=0;j<rows+pad;j++)for(let i=0;i<n;i++){
   const k=j*n+i,source=Math.max(0,j-pad)*n+i
   for(let d=0;d<3;d++){
     xyz[k*3+d]=q[source*3+d]/160000
     color[k*3+d]=(c[source*4+d]/255)**2
   }
   density[k]=c[source*4+3]/255
   if(j){
     const l=j*n+(i+1)%n
     indexBuffer.set(index===1?[k-n,l,k,l,k-n,l-n]:[k-n,k,l,l,l-n,k-n],(k-n)*6)
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(xyz,3))
 g.setAttribute('color',new T.BufferAttribute(color,3))
 g.setAttribute('density',new T.BufferAttribute(density,1))
 g.setIndex(new T.BufferAttribute(indexBuffer,1)); g.computeVertexNormals()
 return {g,n}
}
