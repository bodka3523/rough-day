import * as T from './three.module.js'

// A seamless bed of overlapping, clipped leaves. Store the surface slope
// in RG, the height of the cut in B and leaf colour variation in A.
export function cutGrass(){
 const size=512,mask=size-1
 const top=new Float32Array(size*size),tone=new Float32Array(size*size)
 let seed=571
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const index=(x,y)=>(x&mask)+size*(y&mask)
 for(let tuft=0;tuft<7200;tuft++){
   const x=rand()*size,y=rand()*size
   const flow=.47+.64*Math.sin(x*.123+y*.043)+.45*Math.cos(y*.14)+1.4*(rand()-.5)
   const green=rand(),cut=.6+.4*rand()
   for(let j=0;j<7;j++){
     const a=flow+(rand()-.5)*2.2,dx=Math.cos(a),dy=Math.sin(a)
     const ox=x+rand()*7,oy=y+rand()*7
     const len=3+rand()*6,w=.65+rand()*.88
     const h=cut*(.54+.46*rand()),tint=.6*green+.4*rand()
     for(let u=Math.floor(ox-len);u<=ox+len;u++){
       for(let v=Math.floor(oy-len);v<=oy+len;v++){
         const t=((u-ox)*dx+(v-oy)*dy)/len
         if(t<0||t>1)continue
         const side=Math.abs((v-oy)*dx-(u-ox)*dy)/w
         if(side>1-.31*t)continue
         const k=index(u,v)
         const z=h*(.36+.64*t)*(1-.33*side)
         if(z>top[k]){top[k]=z;tone[k]=tint}
       }
     }
   }
 }
 const data=new Uint8Array(size*size*4)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const k=index(x,y)
   data[4*k]=128+125*(top[index(x-1,y)]-top[index(x+1,y)])
   data[4*k+1]=128+125*(top[index(x,y-1)]-top[index(x,y+1)])
   data[4*k+2]=255*top[k]
   data[4*k+3]=255*tone[k]
 }
 const map=new T.DataTexture(data,size,size)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.anisotropy=8;map.needsUpdate=true
 return map
}
