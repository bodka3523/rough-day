import * as T from './three.module.js'
import {height,scenicHeight,shore} from './course.js'

// Decorative course furniture only: no ball or golfer collision changes.
export function courseDetails(scene){
 const group=new T.Group();scene.add(group)
 const matte=(color,roughness=.95)=>new T.MeshStandardMaterial({color,roughness})
 const bronze=matte(0x685a3d),ivory=matte(0xe3d8bd),ink=matte(0x203932)
 const place=(geo,material,x,y,z)=>{
   const m=new T.Mesh(geo,material);m.position.set(x,y,z)
   m.receiveShadow=true;group.add(m);return m
 }
 // Flat in-ground yardage plate, just outside the left edge of the tee.
 // Tee runs from x=-3.25 to x=3.25. With the long axis rotated to
 // parallel the left edge, even the near side remains outside that cut.
 const sx=-3.65,sz=125.85,sy=height(sx,sz)
 const plaque=new T.Group();plaque.position.set(sx,sy+.006,sz);plaque.rotation.y=Math.PI/2;group.add(plaque)
 const width=.70,depth=.54
 const stone=new T.Mesh(new T.PlaneGeometry(width,depth),matte(0xbeb39d))
 stone.rotation.x=-Math.PI/2;stone.receiveShadow=true;plaque.add(stone)
 const sign=document.createElement('canvas');sign.width=1024;sign.height=512
 const c=sign.getContext('2d')
 c.fillStyle='#12392e';c.fillRect(0,0,1024,512)
 c.strokeStyle='#f2e9d3';c.lineWidth=12;c.strokeRect(12,12,1000,488)
 c.fillStyle='#f0e6ce';c.textAlign='center';c.textBaseline='middle'
 c.font='bold 225px Georgia,serif';c.fillText('17',222,250)
 c.fillStyle='#d6c692';c.fillRect(402,86,9,340)
 c.fillStyle='#fff8e9';c.font='bold 184px sans-serif';c.fillText('128',680,220)
 c.font='bold 87px sans-serif';c.fillText('YARDS',680,365)
 const texture=new T.CanvasTexture(sign);texture.colorSpace=T.SRGBColorSpace
 texture.anisotropy=8;texture.generateMipmaps=true
 texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter
 const face=new T.Mesh(new T.PlaneGeometry(width-.035,depth-.035),new T.MeshStandardMaterial({
   map:texture,roughness:.9,side:T.DoubleSide}))
 face.position.y=.0015;face.rotation.x=-Math.PI/2;plaque.add(face)
 // Flush irrigation cover in the rough. The etched cross stays grounded
 // and cannot catch a ball.
 const dx=-3.35,dz=130.8,dy=height(dx,dz)+.009
 place(new T.CylinderGeometry(.15,.15,.015,24),ink,dx,dy,dz)
 const rim=place(new T.TorusGeometry(.139,.008,5,24),bronze,dx,dy+.01,dz)
 rim.rotation.x=Math.PI/2
 for(const a of [0,Math.PI/2]){
   const slit=place(new T.BoxGeometry(.18,.004,.009),ivory,dx,dy+.018,dz)
   slit.rotation.y=a
 }
 // Discreet rope guidance along the left lakeside pedestrian boundary.
 // Samples follow the actual land edge and rise with the bank.
 const points=[]
 for(let i=0;i<17;i++){
   const z=51+i*4.35,x=shore(z)[0]-2.1,y=scenicHeight(x,z)
   points.push(new T.Vector3(x,y,z))
 }
 const poles=new T.InstancedMesh(new T.CylinderGeometry(.025,.032,.92,7),bronze,points.length)
 const caps=new T.InstancedMesh(new T.SphereGeometry(.041,7,5),ivory,points.length)
 const dummy=new T.Object3D()
 points.forEach((p,i)=>{
   dummy.position.set(p.x,p.y+.46,p.z);dummy.updateMatrix();poles.setMatrixAt(i,dummy.matrix)
   dummy.position.set(p.x,p.y+.93,p.z);dummy.updateMatrix();caps.setMatrixAt(i,dummy.matrix)
 })
 group.add(poles,caps)
 const ropePoints=[]
 for(let i=0;i<points.length-1;i++){
   const a=points[i],b=points[i+1]
   for(let j=0;j<8;j++){
     const t=j/8,v=a.clone().lerp(b,t);v.y+=.80-.09*Math.sin(Math.PI*t)
     ropePoints.push(v)
   }
 }
 const last=points.at(-1).clone();last.y+=.80;ropePoints.push(last)
 const rope=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(ropePoints),192,.009,4,false),ivory)
 group.add(rope)
}
