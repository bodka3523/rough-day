import * as T from './three.module.js'
import {hole as h} from './holes.js'
import {waterEdge,greenRatio,bunkerRatio,fairEdge} from './routing.js'
import {scenicHeight} from './routed-horizon.js'

export function gridIndices(n,m){
 const ix=new Uint32Array((n-1)*(m-1)*6)
 let k=0
 for(let j=1;j<m;j++)for(let i=1;i<n;i++){
   const u=j*n+i
   ix[k++]=u-n-1;ix[k++]=u-1;ix[k++]=u
   ix[k++]=u-n-1;ix[k++]=u;ix[k++]=u-n
 }
 return ix
}
// Variable-resolution grid. The putting surface is sampled every 9 inches;
// outlying scenery eases to a broad skirt past the local white stakes.
function axis(start,end,step){
 const points=[]
 for(let n=start;n<=end;n+=step(n))points.push(n)
 return points
}
function gridAxes(){
 return [
   axis(-560,560,x=>Math.abs(x)>134?14:Math.abs(x)>88?2:Math.abs(x)>23?.86:.34),
   axis(-490,h.yards+510,z=>z< -78||z>h.yards+60?13:Math.abs(z)<25?.25:Math.abs(z-h.yards)<12?.35:.87)
 ]
}
export function computeRoutedGrid(){
 const [X,Z]=gridAxes()
 const n=X.length,m=Z.length,xyz=new Float32Array(n*m*3),cuts=new Float32Array(n*m*4)
 const index=gridIndices(n,m)
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){
   const x=X[i],z=Z[j],u=j*n+i
   // Lift the empty skirt beyond the stakes into wooded, overlapping
   // ridges. No height or collision changes within the playing boundary.
   xyz[u*3]=x;xyz[u*3+1]=scenicHeight(x,z);xyz[u*3+2]=z
   cuts[u*4]=greenRatio(x,z);cuts[u*4+1]=bunkerRatio(x,z)
   cuts[u*4+2]=Math.min(15,fairEdge(x,z));cuts[u*4+3]=waterEdge(x,z)

 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(xyz,3))
 geo.setAttribute('cutEdges',new T.BufferAttribute(cuts,4))
 geo.setIndex(new T.BufferAttribute(index,1))
 geo.computeVertexNormals()
 return {n,m,xyz,cuts,normals:geo.attributes.normal.array,index}
}

// Five raw Float32 fields. XY axes are deterministic and not repeated
// in the file. XOR neighbors and shuffle bytes so gzip can skip unchanged bits.
export function encodeRoutedGrid({n,m,xyz,cuts}){
 const count=n*m,out=new Uint8Array(12+20*count),h=new DataView(out.buffer)
 h.setUint32(0,0x52444732,true);h.setUint32(4,n,true);h.setUint32(8,m,true)
 const p=new Uint32Array(xyz.buffer),c=new Uint32Array(cuts.buffer)
 for(let k=0;k<5;k++){
  let last=0,i0=12+4*k*count
  for(let i=0;i<count;i++){
   const u=k===0?p[i*3+1]:c[i*4+k-1],d=u^last
   last=u
   out[i0+i]=d;out[i0+count+i]=d>>>8;out[i0+2*count+i]=d>>>16;out[i0+3*count+i]=d>>>24
  }
 }
 return out
}
export function decodeRoutedGrid(raw){
 const hdr=new DataView(raw),n=hdr.getUint32(4,true),m=hdr.getUint32(8,true),count=n*m
 const [X,Z]=gridAxes()
 if(hdr.getUint32(0,true)!==0x52444732||X.length!==n||Z.length!==m||raw.byteLength!==12+20*count)return null
 const b=new Uint8Array(raw),xyz=new Float32Array(count*3),cuts=new Float32Array(count*4)
 const p=new Uint32Array(xyz.buffer),c=new Uint32Array(cuts.buffer)
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){
  const k=(j*n+i)*3;xyz[k]=X[i];xyz[k+2]=Z[j]
 }
 for(let k=0;k<5;k++){
  let u=0,i0=12+k*4*count
  if(k===0)for(let i=0;i<count;i++){
   u^=b[i0+i]|(b[i0+count+i]<<8)|(b[i0+2*count+i]<<16)|(b[i0+3*count+i]<<24);p[3*i+1]=u
  }
  else for(let i=0;i<count;i++){
   u^=b[i0+i]|(b[i0+count+i]<<8)|(b[i0+2*count+i]<<16)|(b[i0+3*count+i]<<24);c[4*i+k-1]=u
  }
 }
 return {n,m,xyz,cuts,index:gridIndices(n,m)}
}
export async function bakedRoutedGrid(){
 if(!globalThis.roughDayPrebaked)return null
 if(typeof DecompressionStream!=='function')return null
 try{
  const r=await fetch(new URL('./assets/startup/terrain-'+h.number+'.bin.gz',import.meta.url),{cache:'force-cache'})
  if(!r.ok||!r.body)return null
  const raw=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  return decodeRoutedGrid(raw)
 }catch{return null}
}
