import * as T from './three.module.js'
import {cups,ink} from './blender-ball.js'

// Bake the 362 Blender cup centres to tangent space, never to the collision
// sphere. Iterate only covered texels and preserve the wrap at the UV seam.
function cover(){
 const w=512,h=256,step=Math.PI/h
 const normals=new Uint8Array(w*h*4),paint=new Uint8Array(w*h*4)
 new Uint32Array(normals.buffer).fill(0xffff8080)
 paint.fill(255)
 const sin=new Float32Array(w),cos=new Float32Array(w)
 for(let i=0;i<w;i++){sin[i]=Math.sin((i+.5)*step);cos[i]=Math.cos((i+.5)*step)}
 for(const [cx,cy,cz,r] of cups){
   const center=Math.asin(-cz),lon=Math.atan2(cy,-cx)
   const start=Math.max(0,Math.floor(h/2+(center-r)/step)-1)
   const stop=Math.min(h,Math.ceil(h/2+(center+r)/step)+1)
   for(let j=start;j<stop;j++){
     const lat=(j+.5-h/2)*step,s=Math.sin(lat),c=Math.cos(lat)
     const span=Math.min(Math.PI,1.8*r/c)
     const first=Math.floor((lon-span)/step),last=Math.min(first+w,Math.ceil((lon+span)/step))
     for(let i=first;i<last;i++){
       const u=i&(w-1),k=(j*w+u)*4
       const dx=-cos[u]*c-cx,dy=sin[u]*c-cy,dz=-s-cz
       const d=1-(dx*dx+dy*dy+dz*dz)/(r*r)
       if(d<=0)continue
       const slope=-.028*d/(r*r)
       const nx=(dx*sin[u]+dy*cos[u])*slope
       const ny=((dx*cos[u]-dy*sin[u])*s-dz*c)*slope
       normals[k]=Math.round(127.5*(1+nx))
       normals[k+1]=Math.round(127.5*(1+ny))
       normals[k+2]=Math.round(127.5*(1+Math.sqrt(1-nx*nx-ny*ny)))
       paint[k]=paint[k+1]=paint[k+2]=Math.round(255-15*d*d)
     }
   }
 }
 // Supersampled ink projected onto the top of the dimpled urethane.
 for(const [width,id,points] of ink){
   const rgb=id===1?[17,47,58]:[191,84,33]
   for(let n=1;n<points.length;n++){
     const [x,z]=points[n-1],[a,b]=points[n],dx=a-x,dz=b-z
     const start=Math.floor(h/2-Math.asin(Math.max(z,b)+width+.01)/step)
     const stop=Math.ceil(h/2-Math.asin(Math.min(z,b)-width-.01)/step)
     for(let j=start;j<stop;j++){
       const lat=(j+.5-h/2)*step,c=Math.cos(lat),v=-Math.sin(lat)-z
       const first=Math.floor(w/4+Math.asin((Math.min(x,a)-width-.01)/c)/step)
       const last=Math.ceil(w/4+Math.asin((Math.max(x,a)+width+.01)/c)/step)
       for(let i=first;i<last;i++){
         const u=-cos[i]*c-x,t=Math.min(1,Math.max(0,(u*dx+v*dz)/(dx*dx+dz*dz)))
         const alpha=Math.min(1,.5+(width/2-Math.hypot(u-t*dx,v-t*dz))/step)
         if(alpha<=0)continue
         const k=(j*w+i)*4
         for(let f=0;f<3;f++)paint[k+f]=Math.round(paint[k+f]*(1-alpha)+rgb[f]*alpha)
       }
     }
   }
 }
 function map(bytes){
   const tex=new T.DataTexture(bytes,w,h)
   tex.wrapS=T.RepeatWrapping
   tex.generateMipmaps=true
   tex.minFilter=T.LinearMipmapLinearFilter
   tex.magFilter=T.LinearFilter
   tex.needsUpdate=true
   return tex
 }
 const color=map(paint)
 color.colorSpace=T.SRGBColorSpace
 return {map:color,normalMap:map(normals)}
}

export function golfBall(scene){
 // Keep the alignment mark on the UV equator, away from the pole seam.
 const shell=new T.SphereGeometry(.026,48,32).rotateX(-Math.PI/2)
 const ball=new T.Mesh(shell,
   new T.MeshStandardMaterial({...cover(),roughness:.37}))
 ball.castShadow=ball.receiveShadow=true
 scene.add(ball)
 const axis=new T.Vector3()
 // Roll about the tangent perpendicular to the real path, never a timer.
 ball.rollFrom=(x,z)=>{
   axis.set(ball.position.z-z,0,x-ball.position.x)
   const distance=axis.length()
   if(distance>0)ball.rotateOnWorldAxis(axis.normalize(),distance/.026)
 }
 return ball
}

