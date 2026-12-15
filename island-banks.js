import * as T from './three.module.js'
import {shore,scenicHeight,islet} from './course.js'

// Outside the playing surfaces. Reuse gallery instances and the terrain
// shadow atlas. Keep the bank population independent of shot randomness.
export function islandBanks(scene,canopy,sun,spectator,box){
 let seed=17832
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const pick=colors=>colors[Math.floor(rand()*colors.length)]
 const shadow=canopy.image.getContext('2d')
 shadow.save()
 shadow.setTransform(8,0,0,8,112*8,72*8)
 function stamp(x,z,r,opacity){
   const g=shadow.createRadialGradient(x,z,0,x,z,r)
   g.addColorStop(0,'rgba(0,0,0,'+opacity+')');g.addColorStop(1,'rgba(0,0,0,0)')
   shadow.fillStyle=g;shadow.fillRect(x-r,z-r,r*2,r*2)
 }
 const points=[],colors=[],indices=[]
 function vert(x,y,z,c,k=1){
   points.push(x,y,z);colors.push(c.r*k,c.g*k,c.b*k)
   return points.length/3-1
 }
 // Stitched, gently scalloped sunshades on the rear of several groups.
 function parasol(x,z,r,tint){
   const y=scenicHeight(x,z),tip=y+2.92
   box(0x76684e,x,y+1.48,z,.047,2.96,.047)
   box(0xb49f66,x,tip+.035,z,.084,.09,.084)
   for(let panel=0;panel<8;panel++){
     const c=new T.Color(panel%2?tint:0xf1ead6)
     const center=vert(x,tip,z,c)
     for(let j=0;j<=4;j++){
       const a=(panel+j/4)*Math.PI/4,dx=Math.cos(a)*r,dz=Math.sin(a)*r
       const dip=Math.sin(j*Math.PI/4),light=.8+.17*Math.cos(a-.4)
       const mid=vert(x+dx*.62,tip-.15*r,z+dz*.62,c,light+.06)
       const edge=vert(x+dx*(1-.035*dip),tip-(.39+.025*dip)*r,z+dz*(1-.035*dip),c,light)
       const hem=vert(x+dx*(1-.035*dip),tip-(.455+.055*dip)*r,z+dz*(1-.035*dip),c,light*.78)
       if(j)indices.push(center,mid-3,mid,mid-3,edge-3,mid,mid,edge-3,edge,edge-3,hem-3,edge,edge,hem-3,hem)
     }
   }
   stamp(x-2.4*sun.x/sun.y,z-2.4*sun.z/sun.y,r*1.6,.95)
 }
 // Follow the curvature of the existing left-hand rope and keep natural
 // breaks for circulation, the azaleas and the tee's dedicated marshal.
 for(const [start,count,offset] of [[52,9,3.45],[64,7,3.7],[73,8,3.5],[85,6,3.8],[94,10,3.4],[105,6,3.6]]){
   for(let i=0;i<count;i++){
     const z=start+i*.86+rand()*.15,x=shore(z)[0]-offset-rand()*.48
     const y=scenicHeight(x,z)
     spectator(x,y,z,1,i===0&&start%3===1,false,Math.atan2(-x,(i%3?128:0)-z))
     stamp(x,z,.58,.95)
     for(let j=1;j<=5;j++)stamp(x-sun.x/sun.y*j*.31,z-sun.z/sun.y*j*.31,.51,.72)
   }
   if(start===64||start===85||start===105){
     const z=start+2,x=shore(z)[0]-5.59
     parasol(x,z,1.54,start===85?0x874337:0x13463e)
   }
 }
 // Tapered arching leaves. One double-sided mesh for all drifts and
 // parasols; blade roots are shaded and the tips pick up sunlight.
 const dark=[0x35532a,0x445e32,0x274628,0x6c8035],light=[0x7b883d,0xa89b50,0x87994d,0x526727]
 function sedge(x,y,z,h,n){
   const base=new T.Color(pick(rand()<.32?light:dark))
   for(let k=0;k<n;k++){
     const a=k*2.4+rand()*.5,u=Math.sin(a),v=Math.cos(a)
     const width=(.032+.039*rand())*h,r=(.2+.67*rand())*h
     const top=h*(.8+.45*rand())-.45*r
     const b=vert(x-width*v,y,z+width*u,base,.34)
     vert(x+width*v,y,z-width*u,base,.42)
     vert(x+r*u*.38-width*v*.77,y+top*.79,z+r*v*.38+width*u*.77,base,.85)
     vert(x+r*u*.38+width*v*.77,y+top*.79,z+r*v*.38-width*u*.77,base,1.11)
     vert(x+r*u,y+top,z+r*v,base,1.7)
     indices.push(b,b+1,b+2,b+1,b+3,b+2,b+2,b+3,b+4)
   }
 }
 // Perennial drifts against the lakeside, never on the aiming line or
 // around the causeway's exit. Closer plantings have finer blades.
 for(const [side,start,length,depth,scale] of [
   [0,107,11,1.4,.57],[0,78,6,1.22,.7],[0,34,14,2.5,1.05],[0,3,12,1.9,.88],
   [1,-31.8,2.6,2.25,.92],[1,-29,5,2.3,1.05],[1,-23,16,3.3,.99],[1,-2,14,2.2,1.12],
   [0,-31.9,3,2,.96],[0,-28,4,2.4,.93]]){
   const steps=Math.round(length*(start<0?18:5))
   for(let i=0;i<steps;i++){
     const t=(i+rand())/steps,z=start+length*t
     const envelope=Math.sin(t*Math.PI)**.55
     const x=shore(z)[side]+(side?1:-1)*(.23+rand()*depth*envelope)
     const h=scale*(.52+.67*rand())*(.42+.58*envelope)
     sedge(x,scenicHeight(x,z)-.055,z,h,start>100?19:11)
     stamp(x,z,h*1.27,.72)
   }
 }
 // Grey limestone riprap protects the far bank where the player's
 // timber wall stops. Follow the same half-yard shore samples as the
 // original bank mesh (important at the sharply curved north inlet).
 const stones=[0x867e69,0x685f50,0x928775,0x8a8370,0x656555]
 for(const side of [0,1]){
   for(let j=-64;j<(side?170:-50);j++){
     const z=j*.5,x=shore(z)[side],delta=shore(z+.5)[side]-x
     const count=Math.ceil(Math.hypot(delta,.5)/.59)
     for(let i=0;i<count;i++){
       const t=(i+.33*rand())/count
       const cx=x+delta*t+(side?-1:1)*.11,cz=z+.5*t
       const c=new T.Color(pick(stones)),w=.35+.26*rand(),d=.42+.23*rand()
       const top=.06+.15*rand(),b=vert(cx,top,cz,c,1.11)
       for(let k=0;k<6;k++){
         const a=(k+rand()*.35)*Math.PI/3,u=w*Math.cos(a),v=d*Math.sin(a)
         const light=.62+.34*Math.cos(a-.34)
         const e=vert(cx+u*.87,top-.13-rand()*.17,cz+v*.87,c,light)
         vert(cx+u*1.24,-1.07,cz+v*1.24,c,light*.36)
         const next=b+1+2*((k+1)%6)
         indices.push(b,e,next,e,e+1,next,next,e+1,next+1)
       }
     }
   }
 }
 shadow.restore();canopy.needsUpdate=true
 // Low foliage beneath the solitary tree. Swathes of marigolds and cream
 // daisies leave a dark collar at the trunk and an irregular green border.
 const {x:cx,z:cz,rx,rz}=islet
 for(let i=0;i<1140;i++){
   const a=i*2.4,r=.089+.88*Math.sqrt(rand()),x=cx+rx*r*Math.cos(a),z=cz+rz*r*Math.sin(a)
   const density=.49+.21*Math.sin(.96*x+.35*z)+.22*Math.cos(z*1.43-.55*x)
   const h=(.33+.28*rand())*(1.14-.42*r)+.15*density
   sedge(x,.235,z,h,8)
   if(r>.91||density<.24)continue
   const c=new T.Color(pick(density>.7?[0xffdf68,0xffb126,0xfec12c]:[0xfad17c,0xffebac,0xe59535]))
   for(let k=0;k<4;k++){
     const px=x+(rand()-.5)*.55,pz=z+(rand()-.5)*.55,py=.25+h*(.79+.17*rand())
     const b=vert(px,py,pz,c,.63),w=.078+rand()*.075
     for(let j=0;j<5;j++){
       const t=j*Math.PI*.4+a
       vert(px+w*Math.cos(t),py+w*(.14+.42*rand()),pz+w*Math.sin(t),c,.84+.4*rand())
       indices.push(b,b+j+1,b+1+(j+1)%5)
     }
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(indices)
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}))
 mesh.name='Island • gallery canopies and waterside planting'
 scene.add(mesh)
}
