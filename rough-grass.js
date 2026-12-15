// Grass005 and the short-cut lawn remain owned by terrain.js. The long cut
// has its own world-space patch map, stem groups and surface shading.
import {roughCrown} from './blender-rough.js'
import * as T from './three.module.js'
import {greenEdge,halfWidth,access,height,lie,sand,scenicHeight,shore} from './course.js'

function sequence(seed){
 return ()=> (seed=seed*16807%2147483647)/2147483647
}

// Periodic, smooth patch masks, not random noise evaluated on each frame.
// R: broad growth, G: grass lying in swathes, B: dry crowns and small gaps.
export function growthMap(){
 const n=256,rgba=new Uint8Array(n*n*4),rand=sequence(29131)
 const fields=Array.from({length:6},(_,k)=>{
   const side=4<<k,mask=side-1,values=Float32Array.from({length:side*side},rand)
   return (u,v)=>{
     const x=u*side,y=v*side,i=Math.floor(x),j=Math.floor(y)
     const a=i&mask,b=(i+1)&mask,c=(j&mask)*side,d=((j+1)&mask)*side
     const s=x-i,t=y-j,f=s*s*(3-2*s),g=t*t*(3-2*t)
     return (1-g)*((1-f)*values[c+a]+f*values[c+b])+g*((1-f)*values[d+a]+f*values[d+b])
   }
 })
 const [a,b,c,d,e,f]=fields
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const u=i/n,v=j/n,k=4*(i+n*j)
   const s=u+.07*b(u,v),t=v+.055*c(u,v)
   rgba[k]=255*(.51*a(s,t)+.32*b(s,t)+.17*d(s,t))
   rgba[k+1]=255*(.51*c(s,t)+.29*d(s,t)+.2*f(s,t))
   rgba[k+2]=255*(.49*d(u,v)+.29*e(u,v)+.22*f(u,v))
   rgba[k+3]=255
 }
 const tex=new T.DataTexture(rgba,n,n)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true;tex.magFilter=T.LinearFilter
 tex.minFilter=T.LinearMipmapLinearFilter;tex.anisotropy=4;tex.needsUpdate=true
 return tex
}

export const roughSurface=`
    // The base stays legible beyond the tuft draw distance. Warp one of
    // the fields by the other, at unrelated scales and orientations.
    vec2 land=cut*p;
    vec3 region=texture2D(growth,land/34.).rgb-.5;
    vec3 spread=texture2D(growth,vec2(-land.y,land.x)/9.3+.035*region.xy).rgb-.5;
    vec3 clump=texture2D(growth,p*vec2(.29,.39)+.026*spread.yz).rgb-.5;
    vec2 wildUv=vec2(-land.y,land.x)*.305+spread.xy*.048;
    vec3 longer=texture2D(lawnColor,wildUv).rgb;
    float leafLuma=dot(longer,vec3(.299,.587,.114))-.39;
    float dry=smoothstep(.065,.46,.6*region.r+.76*region.g+.52*spread.g+.36*clump.r);
    float straw=smoothstep(.045,.27,longer.r-longer.g+.15)*lawnReady;
    // Keep large growth masses subdued: the intermediate clumps remain
    // visible from the chase camera without cloud-shaped green smudges.
    float crown=.15*region.r+.09*region.g+.20*spread.r+.19*spread.g+.25*clump.g+.19*clump.b;
    // Long-cut nap catches light in curved passes along the bank.
    float passes=land.x*.89+.43*sin(land.y*.32)+.3*region.g+.16*spread.g;
    float lay=smoothstep(-.42,.42,sin(passes)+.30*spread.r)-.5;
    vec3 rough=mix(vec3(.047,.157,.043),vec3(.101,.215,.052),.47+region.b*.24);
    rough=mix(rough,vec3(.157,.225,.066),dry*.32+straw*.12);
    float grassNap=dot(normalize(cameraPosition-vec3(p.x,elevation,p.y)).xz,vec2(.79,-.57));
    rough*=1.+crown+(.10+.045*grassNap)*lay+.13*grassNap*spread.b+.24*tips+.36*blade+.22*fleck+
           lawnReady*clamp(leafLuma*1.30,-.24,.23);
    // Low stem shadows and a folded nap continue past the 3D draw range.
    // Reuse the existing mipmapped growth mask, leaving short cuts alone.
    vec3 crownBed=texture2D(growth,land*1.28+.041*spread.xy).rgb-.5;
    rough*=vec3(.94,.95,.96)*(1.+.42*crownBed.g+.32*crownBed.b+.18*clump.g);
    vec2 wildLean=(texture2D(lawnNormal,wildUv).gr*2.-1.)*vec2(1.,-1.);
    float wild=1.;
`

// Short open fans of clipped leaves, not intersecting sheets. Each ribbon
// has a dark, broad base and leans outwards to catch sunlight at its tip.
export function bladeFan(longCut=false){
 if(longCut)return roughCrown()
 const p=[],color=[],indices=[],rand=sequence(1777)
 for(let i=0;i<6;i++){
   const direction=i*2.4+.8*rand(),r=.08+.18*rand()
   const x=r*Math.cos(direction),z=r*Math.sin(direction)
   const bend=direction+.7*rand()-.35
   const dx=Math.cos(bend),dz=Math.sin(bend)
   const width=.024+.021*rand(),reach=.064+.205*rand(),h=.57+.43*rand()
   const j=p.length/3
   p.push(x-dz*width,0,z+dx*width,x+dz*width,0,z-dx*width,
     x+dx*reach-dz*width*.18,h,z+dz*reach+dx*width*.18,
     x+dx*reach+dz*width*.18,h*.96,z+dz*reach-dx*width*.18)
   const root=[.032,.082,.019],tip=i===2?[.232,.297,.078]:[.134,.279,.053]
   color.push(...root,...root,...tip,...tip)
   indices.push(j,j+1,j+2,j+2,j+1,j+3)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
 geo.setIndex(indices);geo.computeVertexNormals()
 return geo
}

export function tuftMaterial(stance,address){
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:1})
 mat.onBeforeCompile=shader=>{
   shader.uniforms.stance={value:stance}
   shader.uniforms.address={value:address}
   shader.vertexShader=`
     attribute vec3 roots;
     attribute vec4 tuft;
     uniform vec4 stance,address;
   `+shader.vertexShader.replace('#include <beginnormal_vertex>',`
     float c=cos(tuft.z),s=sin(tuft.z);
     mat2 rotate=mat2(c,s,-s,c);
     // Deep rough uses the sign of the footprint, no extra instance stream.
     float deep=1.-step(0.,tuft.x);
     vec2 lean=rotate*position.xz;
     vec3 objectNormal=normalize(vec3(.93*lean.x,1.,.93*lean.y));
   `).replace('#include <begin_vertex>',`
     float d=distance(cameraPosition,roots);
     float cut=1.-smoothstep(4.8+1.65*tuft.w,10.4+tuft.w,d);
     float heel=min(length(roots.xz-stance.xy),length(roots.xz-stance.zw));
     // Protect the ball, not a bare disc: test each blade rather than
     // clearing whole crowns even where their tips bend away.
     vec2 offset=lean*abs(tuft.x);
     vec2 rel=roots.xz+offset-address.xy;
     vec2 towardsEye=normalize(cameraPosition.xz-address.xy+vec2(.00001,0.));
     // A blade just in front of the ball can hide it from a low camera.
     // Follow that sightline only for the last few inches before impact.
     float lieClear=length(rel-towardsEye*clamp(dot(rel,towardsEye),0.,.135+.073*deep));
     float lineDist=length(roots.xz-address.xy-address.zw*
       clamp(dot(roots.xz-address.xy,address.zw),0.,1.65));
     cut*=mix(.11,1.,smoothstep(.08,.2,heel)*smoothstep(.034,.082,lieClear));
     if(dot(address.zw,address.zw)>.5)cut*=smoothstep(.036,.085,lineDist);
     vec3 transformed=roots;
     transformed.xz+=offset*min(1.,cut*12.);
     transformed.y+=position.y*tuft.y*cut*(1.34+.04*deep);
     vColor*=(1.+.21*tuft.w)*mix(vec3(1.),vec3(.81,.89,.83),deep);
   `)
   // Both sides of a thin leaf see the same soft skylight.
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
     #include <normal_fragment_begin>
     normal*=faceDirection;
   `)
 }
 return mat
}

export function roughSkirt(scene,stance,address){
 const material=tuftMaterial(stance,address)
 const rand=sequence(44009)
 // Cull by tile, not by grass blade. Geometry is only needed where the
 // player can stand. The growth map underneath extends to the tree line.
 const unit=bladeFan(true)
 function tile(x0,z0,tee){
   const roots=[],tufts=[],size=5
   for(let i=0;i<2700;i++){
     const x=x0+size*rand(),z=z0+size*rand()
     let margin,y
     if(tee){
       margin=Math.max(Math.abs(x)-3.25,Math.abs(z-130)-4.6)
       if(margin<.03||x>shore(z)[0]-.16||Math.abs(x+40-21*Math.sin((z-75)*.029))<1.33)continue
       y=scenicHeight(x,z)
     }else{
       margin=(greenEdge(x,z)-1.09)*10
       if(margin<.03||sand(x,z)<1.075||lie(x,z)!=='Rough')continue
       if(x<access.end&&Math.abs(z-access.z(x))<halfWidth)continue
       y=height(x,z)
     }
     const stand=.5+.25*Math.cos(3.7*x-4.9*z)+.25*Math.sin(9.9*x+3*z)
     const cut=.58+.42*T.MathUtils.smoothstep(margin,.07,.54)
     const tall=(.024+rand()*.028+.017*stand)*cut
     roots.push(x,y-.004,z)
     tufts.push(.083+.053*rand(),tall,Math.PI*2*rand(),rand()*2-1)
   }
   if(!roots.length)return
   const geo=new T.InstancedBufferGeometry()
   geo.index=unit.index
   for(const key of ['position','normal','color'])geo.setAttribute(key,unit.attributes[key])
   geo.setAttribute('roots',new T.InstancedBufferAttribute(new Float32Array(roots),3))
   geo.setAttribute('tuft',new T.InstancedBufferAttribute(new Float32Array(tufts),4))
   const count=geo.instanceCount=roots.length/3
   const center=new T.Vector3(x0+size*.5,0,z0+size*.5)
   geo.boundingSphere=new T.Sphere(center,4)
   const mesh=new T.Mesh(geo,material)
   mesh.receiveShadow=true
   mesh.onBeforeRender=(renderer,scene,cam)=>{
     geo.instanceCount=cam.position.y>0&&center.distanceToSquared(cam.position)<232?count:0
   }
   scene.add(mesh)
 }
 for(let x=-15;x<15;x+=5)for(let z=115;z<140;z+=5)tile(x,z,true)
 for(let x=-20;x<20;x+=5)for(let z=-15;z<20;z+=5)tile(x,z,false)
}

