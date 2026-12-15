import * as T from './three.module.js'
import {scenicHeight as ground} from './course.js'

// The far gallery sits in a notch in the grove. Step a low loggia and
// belvedere back behind its white marquees; keep the tower off the pin line.
export function islandLodge(scene,box,canopy){
 const stucco=0xecd5ac,trim=0xffedce,iron=0x363e38,soffit=0x764837
 const points=[],colors=[]
 function face(color,a,b,c,d){
   const tone=new T.Color(color)
   for(const point of d?[a,b,c,a,c,d]:[a,b,c]){
     points.push(...point);colors.push(tone.r,tone.g,tone.b)
   }
 }
 // True hips with a ridge rather than a pyramid stretched to the wing width.
 function roof(x,y,z,w,d,h){
   const left=x-w/2,right=x+w/2,front=z+d/2,back=z-d/2
   const a=[left,y,front],b=[right,y,front],c=[right,y,back],e=[left,y,back]
   const l=[left+d*.45,y+h,z],r=[right-d*.45,y+h,z]
   face(0xb76546,a,b,r,l);face(0xa14e34,b,c,r)
   face(0x9b4838,c,e,l,r);face(0xbd7350,e,a,l)
   box(soffit,x,y-.09,z,w,.18,d)
   box(0xd08b62,x,y+h,z,w-d*.9+.1,.17,.19)
 }
 function arcade(x,y,z,bays,pitch){
   const w=pitch*bays
   box(trim,x,y,z+.36,w+.9,.36,.9)
   box(iron,x,y+.9,z+.76,w,.1,.1)
   for(let i=0;i<bays;i++){
     const cx=x+(i-(bays-1)/2)*pitch,r=pitch*.39
     const arch=t=>[cx+r*Math.cos(t),y+2.25+r*Math.sin(t),z+.38]
     const glass=i%3===1?0x3f524e:0x304040
     face(glass,[cx-r,y,z+.38],[cx+r,y,z+.38],arch(0),arch(Math.PI))
     for(let j=0;j<8;j++)face(glass,[cx,y+2.25,z+.38],arch(j*Math.PI/8),arch((j+1)*Math.PI/8))
     box(iron,cx,y+.46,z+.76,.07,.86,.07)
   }
   for(let i=0;i<=bays;i++){
     const cx=x+(i-bays/2)*pitch
     box(trim,cx,y+1.89,z+.34,.4,3.78,.36)
     box(trim,cx,y+2.28,z+.34,.64,.22,.52)
   }
 }
 function wing(x,z,y,bays,depth){
   const width=3*bays+.5
   box(stucco,x,(y-1)/2,z,width,y+1,depth)
   box(trim,x,y-.4,z,width+.48,.41,depth+.54)
   for(const dy of [4.3,8.5])arcade(x,y-dy,z+depth/2,bays,3)
   roof(x,y,z,width+1.35,depth+1.35,depth*.24)
 }
 wing(-19,-80,14.1,6,10)
 wing(1,-83,13.4,7,10)
 wing(21,-80,14.8,5,10)
 wing(-6.35,-78,16.5,3,9)
 wing(12,-78,16,3,9)
 // A louvered lantern with a finial and a recessed top floor.
 box(stucco,-6.35,18.75,-78,5,5,5)
 arcade(-6.35,17.25,-75.5,2,2.25)
 box(trim,-6.35,21,-78,5.5,.45,5.5)
 roof(-6.35,21.35,-78,6.35,6.35,2.48)
 box(soffit,-6.35,24.3,-78,.13,1.35,.13)
 // Massed shrubs soften the plinths without occupying the walking path.
 // Vary the silhouette as well as the colour; the blooms read as flecks
 // within rounded leaves rather than a stripe painted across the slope.
 let seed=14161
 const random=()=>((seed=48271*seed%2147483647)/2147483647)
 const shade=canopy.image.getContext('2d')
 shade.save()
 shade.setTransform(8,0,0,8,112*8,72*8)
 function shrub(x,z,r){
   const y=ground(x,z),h=r*(.61+random()*.32)
   const crown=[x,y+h,z],ring=[]
   for(let i=0;i<7;i++){
     const a=i*2*Math.PI/7,dx=r*Math.cos(a),dz=r*.75*Math.sin(a)
     ring.push([[x+dx*.48,y-.36,z+dz*.48],[x+dx*.69,y+h*(.54+random()*.19),z+dz*.69]])
   }
   for(let i=0;i<7;i++){
     const [base,tip]=ring[i],[next,edge]=ring[(i+1)%7]
     face(0x51693a,base,tip,edge,next)
     face(0x566e32,tip,crown,edge)
   }
   const bloom=random()<.6
   for(let j=0;j<48;j++){
     const a=j*2.4,t=Math.sqrt(random()),dx=Math.cos(a)*r*t,dz=Math.sin(a)*r*t*.78
     const u=x+dx,v=y+h*Math.sqrt(1-t*t),w=z+dz
     const bud=bloom&&random()<.34,width=bud ? .16 : .23
     const color=bud?(j%2?0xe98c81:0xffc9a8):(j%2?0x94ae59:0x658844)
     face(color,[u-width,v-.1,w],[u,v+width,w+width],[u+width,v-.08,w],[u,v-.05,w-width])
   }
   const g=shade.createRadialGradient(x,z,0,x,z,r*1.55)
   g.addColorStop(0,'rgba(0,0,0,.9)');g.addColorStop(1,'rgba(0,0,0,0)')
   shade.fillStyle=g;shade.fillRect(x-r*1.55,z-r*1.55,r*3.1,r*3.1)
 }
 for(const [x,z,count] of [[-11,-41.6,5],[-4,-44,7],[3,-45,11],[19,-43,6],[26,-44,5]]){
   for(let i=0;i<count;i++)shrub(x+i*.98,z+random()*1.35,.81+random()*.55)
 }
 shade.restore()
 canopy.needsUpdate=true
 // Split radial fronds with a high midrib catch the directional light on
 // alternating folds. Draw as one static batch with the roofs and archways.
 function palm(x,z,h,lean,seed){
   const base=ground(x,z)-.15,X=x+lean,Y=base+h
   box(0x79624b,x+lean/2,base+h/2,z,.34,Math.hypot(h,lean),.34,-Math.atan2(lean,h))
   for(let i=0;i<18;i++){
     const a=i*2.4+seed,dx=Math.cos(a),dz=Math.sin(a),s=h*.18
     const elevation=(i%6)*.22-.54,length=s*(.82+.18*Math.sin(i*1.73))
     function at(t,side){
       const w=side*s*.15*Math.sin(t*Math.PI)
       return [X+dx*t*length-dz*w,Y+length*t*(1.24+elevation-1.48*t)-Math.abs(w)*.7,z+dz*t*length+dx*w]
     }
     for(let j=0;j<5;j++){
       const t=j/5,u=(j+1)/5
       for(const side of [-1,1]){
         const color=(i%6)<2?0x425023:side<0?0x526427:0x77853b
         if(j===0)face(color,at(t,0),at(u,side),at(u,0))
         else if(j===4)face(color,at(t,0),at(t,side),at(u,0))
         else face(color,at(t,0),at(t,side),at(u,side),at(u,0))
       }
     }
   }
 }
 for(const [i,[x,z,h,lean]] of [[-23,-66,17.1,1.35],[-19,-63,14.8,-.6],[-3,-68,15.3,1.1],[5,-66,17.2,-1.2],[20,-67,17.5,1.7],[24,-64,14.6,-.85]].entries())palm(x,z,h,lean,i)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.computeVertexNormals()
 const detail=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1}))
 detail.name='Island loggia and palms'
 scene.add(detail)
}
