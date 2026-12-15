// A signed field is shared by the lie, grass, shoreline, map and elevation.
import {hole as h,island17} from './holes.js'
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
function oval([cx,cz,rx,rz,angle]){
 const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
 const extent=Math.max(rx,rz)*1.23
 return (x,z)=>{
   x-=cx;z-=cz
   if(Math.abs(x)>extent||Math.abs(z)>extent)return 2
   const u=(c*x+s*z)/rx,v=(c*z-s*x)/rz
   const t=Math.atan2(v,u)
   return Math.sqrt(u*u+v*v)/(1+.058*Math.sin(3*t+cx)+.047*Math.sin(2*t+cz)+.024*Math.cos(5*t))
 }
}
export function greenRatio(x,z){
 const [rx,rz,angle]=h.green
 const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
 const u=(c*x+s*z)/rx,v=(c*z-s*x)/rz,t=Math.atan2(v,u)
 return Math.hypot(u,v)/(1+.058*Math.sin(3*t)+.047*Math.sin(2*t)+.024*Math.cos(5*t))
}
const sand=(h?.bunkers||[]).map(oval)
export function bunkerRatio(x,z){
 let d=2
 for(let k=0;k<sand.length;k++)d=Math.min(d,sand[k](x,z))
 return d
}
function polygon(points){
 const edges=points.map(([x,z],i)=>{
   const [a,b]=points[(i+1)%points.length],dx=a-x,dz=b-z
   return {x,z,a,b,dx,dz,len:dx*dx+dz*dz||1}
 })
 const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
 const l=Math.min(...xs)-6,r=Math.max(...xs)+6,b=Math.min(...zs)-6,t=Math.max(...zs)+6
 return (x,z)=>{
   if(x<l||x>r||z<b||z>t)return 8
   let d=64,inside=false
   for(const e of edges){
     const u=x-e.x,v=z-e.z
     if((e.z>z)!==(e.b>z)&&u<v*e.dx/e.dz)inside=!inside
     const k=clamp((u*e.dx+v*e.dz)/e.len)
     d=Math.min(d,(u-k*e.dx)**2+(v-k*e.dz)**2)
   }
   return (inside?-1:1)*Math.sqrt(d)
 }
}
const ponds=(h?.water||[]).map(polygon)
export function waterEdge(x,z){
 let d=8
 for(const pond of ponds)d=Math.min(d,pond(x,z))
 return d
}
// White-staked local game limits, independent of rendering and map extents.
export const boundary=h&&!island17?[[-81,-48],[96,-48],[102,h.yards*.58],[84,h.yards+29],[-72,h.yards+29],[-85,h.yards*.53]]:[]
const perimeter=boundary.length&&polygon(boundary)
const exclusions=(h?.ob||[]).map(polygon)
export function out(x,z,radius=.026){
 return !!perimeter&&(perimeter(x,z)>radius||exclusions.some(fn=>fn(x,z)<-radius))
}
export function corridor(z){
 const rows=h.fairway
 // Keep the short par-3 apron intact; trim only the landing corridors.
 const cut=h.par>3?.93:1
 for(let i=1;i<rows.length;i++){
   const [x0,z0,w0]=rows[i-1],[x1,z1,w1]=rows[i]
   if(z>=z0&&z<=z1){
     const t=(z-z0)/(z1-z0)
     return [x0+t*(x1-x0),cut*(w0+t*(w1-w0))]
   }
 }
 return [0,0]
}
export function fairEdge(x,z){
 const [cx,w]=corridor(z)
 if(w<=0)return 60
 return Math.abs(x-cx)-w*(1+.055*Math.sin(.125*z+.07*x)+.026*Math.cos(.41*z))
}
export function routedLie(x,z){
 if(Math.abs(x)<3.25&&Math.abs(z-h.yards-1.6)<4.6)return 'Tee'
 if(waterEdge(x,z)<0)return 'Water'
 if(greenRatio(x,z)<=1)return 'Green'
 if(bunkerRatio(x,z)<1)return 'Bunker'
 const d=fairEdge(x,z)
 if(d<0)return 'Fairway'
 return d>10&&greenRatio(x,z)>1.45&&Math.hypot(x,z-h.yards)>12?'Deep rough':'Rough'
}
export function groundHeight(x,z){
 const dist=Math.hypot(x,z-h.yards)
 if(dist<6)return .68
 const edge=greenRatio(x,z),[gx,gz,roll]=h.slope
 const putting=gx*x+gz*z+roll*(Math.sin(.26*x+.12*z)+.68*Math.sin(.39*z-.08*x))
 if(edge<=1)return putting
 let y=.48+.29*Math.sin(.065*z+.027*x)+.26*Math.sin(.09*x-.023*z)
 for(const [cx,cz,m,rx,rz] of h.hills)y+=m*Math.exp(-(((x-cx)/rx)**2+((z-cz)/rz)**2))
 const blend=smooth((edge-1)/.53)
 y=putting*(1-blend)+y*blend
 const sandDepth=1-smooth((bunkerRatio(x,z)-.63)/.44)
 y=Math.max(-.68,y-.61*sandDepth*smooth((edge-1)*8))
 const water=waterEdge(x,z)
 if(water<0)return -.93+Math.max(-1,water*.8)
 y=-.93+(y+.93)*smooth(water/3.8)
 return .68+(y-.68)*smooth((dist-6)/10)
}
// Prefer the longest useful line through the landing area. A golfer can
// still aim anywhere or carry a dogleg by overriding this starting line.
export function targetFor(p,maxCarry){
 const distance=Math.hypot(p.x,p.z)
 if(distance<=maxCarry)return [0,0]
 let best=-Infinity,target=[0,0]
 for(let z=0;z<p.z;z+=2){
   const [cx,width]=corridor(z)
   if(width<4)continue
   for(const x of [cx,cx-width*.5,cx+width*.5]){
     const d=Math.hypot(x-p.x,z-p.z)
     if(d>maxCarry||routedLie(x,z)!=='Fairway')continue
     const score=distance-Math.hypot(x,z)+Math.min(13,-fairEdge(x,z))*.6
       if(score>best){best=score;target=[x,z]}
   }
 }
 if(Number.isFinite(best))return target
 // A shorter club or heavy grass may make the first fairway shelf
 // unreachable. Seek a dry, in-bounds layup instead of aiming at the cup.
 const forward=Math.atan2(-p.x,p.z)
 for(let a=-7;a<=7;a++){
   const heading=forward+a*.10
   for(const fraction of [.96,.83,.67,.48,.28,.13]){
     const d=maxCarry*fraction
     const x=p.x+d*Math.sin(heading),z=p.z-d*Math.cos(heading)
     const surface=routedLie(x,z)
     if(out(x,z)||!['Fairway','Rough','Deep rough','Tee'].includes(surface))continue
     const progress=distance-Math.hypot(x,z)
     if(progress<=.01)continue
     const score=progress+(surface==='Fairway'?18:surface==='Rough'?9:0)-.6*Math.abs(a)
     if(score>best){best=score;target=[x,z]}
   }
 }
 return target
}
