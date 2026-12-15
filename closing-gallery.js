// Spectator terraces, reusing the Blender gallery wardrobe and its distance LOD.
// No course surface edits, shared RNG, shadow pass or per-frame callbacks.
import * as T from './three.module.js'
import {hole} from './holes.js'
import {groundHeight as y,greenRatio,bunkerRatio,waterEdge,fairEdge} from './routing.js'
import {routedPatrons} from './gallery-patrons.js'

export function closingGallery(scene){
 if(hole?.number!==16&&hole?.number!==18)return
 const home=hole.number===18
 const [start,end,R,tx,tz]=home?[.055,1.36,22.6,22.5,-25.6]:[-1.81,-.46,22,-38,14.1]
 let seed=hole.number*235
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const pick=a=>a[Math.floor(rand()*a.length)]
 const at=(a,r)=>[Math.sin(a)*r,-Math.cos(a)*r]
 const safe=([x,z])=>greenRatio(x,z)>1.23&&waterEdge(x,z)>3&&fairEdge(x,z)>3&&
   bunkerRatio(x,z)>1.32&&Math.hypot(x-tx,z-tz)>4.5
 // Check both verges every ~20 cm before laying out the walk.
 for(let i=0;i<=160;i++)for(const dr of [-2.1,0,2.2]){
   if(!safe(at(start+(end-start)*i/160,R+dr)))return
 }
 const xyz=[],rgb=[],color=new T.Color()
 function triangle(a,b,c,tint){
   xyz.push(...a,...b,...c);color.setHex(tint)
   for(let k=0;k<3;k++)rgb.push(color.r,color.g,color.b)
 }
 function quad(a,b,c,d,tint){triangle(a,b,c,tint);triangle(c,d,a,tint)}
 const point=(a,r,h)=>{const [x,z]=at(a,r);return [x,y(x,z)+h,z]}
 const box=new T.BoxGeometry(),v=new T.Vector3()
 function timber(x,h,z,w,d,l,angle,tint){
   const positions=box.attributes.position
   function vert(i){
     v.fromBufferAttribute(positions,box.index.getX(i))
     return [x+v.x*w*Math.cos(angle)+v.z*l*Math.sin(angle),h+v.y*d,z+v.z*l*Math.cos(angle)-v.x*w*Math.sin(angle)]
   }
   for(let j=0;j<box.index.count;j+=3)triangle(vert(j),vert(j+1),vert(j+2),tint)
 }
 const angle=i=>start+(end-start)*i/10
 for(let i=0;i<=10;i++){
   const a=angle(i),[x,z]=at(a,R-1.36)
   timber(x,y(x,z)+.455,z,.068,1.04,.068,-a,0x224438)
   timber(x,y(x,z)+.974,z,.077,.054,.077,-a,0xe5c58a)
   if(!i)continue
   for(let j=0;j<8;j++){
     const u=angle(i-1+j/8),w=angle(i-1+(j+1)/8)
     const sag=t=>.86-.145*Math.sin(t*Math.PI/8)
     quad(point(u,R-1.36,sag(j)),point(w,R-1.36,sag(j+1)),point(w,R-1.36,sag(j+1)+.032),point(u,R-1.36,sag(j)+.032),0xe3d5a5)
     for(const [near,far,tint] of [[.1,1.83,0xb8a684],[.0,.1,0x796a52],[1.83,1.93,0x796a52]]){
       quad(point(u,R+near,.038),point(w,R+near,.038),point(w,R+far,.038),point(u,R+far,.038),tint)
     }
   }
 }
 const [cx,cz]=at((start+end)/2,R),base=y(cx,cz),people=[]
 for(let i=0;i<33;i++){
   const a=start+(end-start)*(i+.4+rand()*.2)/33
   if([5,6,14,21,22,29].includes(i))continue
   const [x,z]=at(a,R-.71+rand()*.42)
   people.push({u:x-cx,v:z-cz,h:y(x,z)-base+.008,angle:-a+(rand()-.5)*.68,turn:(rand()-.5)*.92,
     scale:.93+rand()*.14,size:.89+rand()*.19,wide:.87+rand()*.27,seat:false,pose:i%4,
     shirt:pick([0x91b3cd,0xf4e3cb,0x234456,0x396f64,0xc66647,0xedeae3,0xe3b05d]),skin:pick([0xc38159,0xeab991,0x784930,0xc68e64]),
     hair:pick([0x382923,0x765144,0x988262]),trouser:pick([0xdacdb5,0x344154,0x454c4d]),cap:pick([0,0xfff0db,0x243948,0x184334,0]),
     shoes:0xe8e3d4,stripe:i%3?0:0xe4ded2,mane:i%5===0,glasses:i%4===0})
 }
 const bank=new T.Group()
 routedPatrons(bank,people,cx,base,cz,0)
 // The green cameras look across this bank, not from beside it.
 bank.children[0].levels[1].distance=13
 scene.add(bank)
 // Low drifts of coastal foliage below the rope, with breaks for sight lines.
 for(const offset of [.04,.39,.72,.93])for(let i=0;i<52;i++){
   const a=start+(end-start)*offset+(rand()-.5)*.114,r=R-1.69+rand()*.27
   const [x,z]=at(a,r),h=y(x,z),b=rand()*6.28
   const tip=[x+.26*Math.cos(b),h+.18+rand()*.31,z+.26*Math.sin(b)]
   triangle([x-.07*Math.sin(b),h-.025,z+.07*Math.cos(b)],[x+.07*Math.sin(b),h-.025,z-.07*Math.cos(b)],tip,pick([0x395c29,0x638239,0x8f9a49,0x5b7138]))
 }
 if(home){
   const x=12,z=-24.7,h=y(x,z),yaw=-.23
   if([x-3,x,x+3].every(q=>safe([q,z]))){
     for(const side of [-2,2]){
       const u=x+side*Math.cos(yaw),w=z-side*Math.sin(yaw)
       timber(u,h+1.33,w,.18,3.7,.18,yaw,0x18382d)
     }
     timber(x-.14*Math.sin(yaw),h+2.42,z-.14*Math.cos(yaw),5.8,2.55,.11,yaw,0x163b33)
     const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=448
     const c=canvas.getContext('2d')
     c.fillStyle='#103c35';c.fillRect(0,0,1024,448);c.strokeStyle='#dfbc70';c.lineWidth=7;c.strokeRect(16,16,992,416)
     c.fillStyle='#f6eed6';c.font='bold 275px Georgia';c.fillText('18',58,317)
     c.font='italic 103px Georgia';c.fillText('Home Bend',402,205,550)
     c.fillStyle='#e6c783';c.font='bold 61px Georgia';c.fillText('PAR 4    /    426 YD',408,310,548)
     const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
     const panel=new T.Mesh(new T.PlaneGeometry(5.78,2.53),new T.MeshBasicMaterial({map,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}))
     panel.rotation.y=yaw;panel.position.set(x+.099*Math.sin(yaw),h+2.42,z+.099*Math.cos(yaw));panel.name='Home Bend | finishing board';scene.add(panel)
   }
 }
 box.dispose()
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geo.computeVertexNormals()
 const verge=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 verge.name='Closing gallery | spectator walk and rope'
 scene.add(verge)
}
