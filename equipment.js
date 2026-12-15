import {forged} from './blender-equipment.js'
import {lofts} from './bag.js'
import * as T from './three.module.js'

// Horizontal reach and drop from the grip centre to the hosel in metres.
// The grip butt adds 108 mm. A longer club also sits flatter at address.
const fits={
 'Driver':[.600,.838], '3 Wood':[.532,.815], '5 Wood':[.495,.804],
 '3 Hybrid':[.464,.792], '4 Hybrid':[.441,.786],
 '4 Iron':[.423,.781], '5 Iron':[.408,.778], '6 Iron':[.393,.775],
 '7 Iron':[.378,.771], '8 Iron':[.364,.768], '9 Iron':[.350,.764],
 'Pitching wedge':[.336,.760], 'Sand wedge':[.316,.755], 'Putter':[.190,.750]
}
const length=Math.hypot(.35,.764)
export function clubFit(name){return fits[name]??fits['9 Iron']}

// A studio reflection gradient keeps narrow polished edges readable in shade.
function steelFinish(head=false){
 // Broad satin mids on the blade, a narrow sky highlight and a cool
 // lower reflection. Keep the original shaft and socket response intact.
 const colors=head?[0x35403e,0x899897,0xe9edeb,0x596667,0x93a0a8,0xfbfcfb,0xa1acaf,0xe9f0f4]:[0x38464e,0xa9b4b9,0xf7fcff,0x7d898d,0x48565f,0xe8ebeb,0x9ca8ad,0xffffff]
 const pixels=new Uint8Array(128*128*4)
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
   const t=Math.min(6.999,7*(head?.86*y+.14*x:.8*y+.2*x)/127)
   const c=new T.Color(colors[Math.floor(t)]).lerp(new T.Color(colors[Math.ceil(t)]),t%1)
   pixels.set([255*c.r,255*c.g,255*c.b,255],4*(128*y+x))
 }
 const matcap=new T.DataTexture(pixels,128,128)
 matcap.magFilter=matcap.minFilter=T.LinearFilter
 matcap.needsUpdate=true
 return new T.MeshMatcapMaterial({matcap})
}

export function equipment(root){
 const steel=steelFinish(),dark=new T.MeshStandardMaterial({color:0x172226}),rubber=new T.MeshStandardMaterial({color:0x202827})
 const satin=steelFinish(true);satin.vertexColors=true
 const paint=new T.MeshStandardMaterial({color:0xefefe4})
 function piece(parent,geo,material,x=0,y=0,z=0){
   const m=new T.Mesh(geo,material)
   m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m
 }
 const shaft=new T.Group(),iron=new T.Group()
 root.add(shaft,iron)
 function taper(start,end,r1,r2,material){
   return piece(shaft,new T.CylinderGeometry(r2,r1,end-start,24),material,0,(start+end)/2)
 }
 // Mipmapped diamond grain on the tapered rubber wrap.
 const size=128,data=new Uint8Array(size*size*4)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const shade=(x+y)%16<3||(x-y+size)%16<3?135:247
   data.set([shade,shade,shade,255],4*(y*size+x))
 }
 const wrap=new T.DataTexture(data,size,size)
 wrap.wrapS=wrap.wrapT=T.RepeatWrapping
 wrap.repeat.set(3,9)
 wrap.generateMipmaps=true
 wrap.minFilter=T.LinearMipmapLinearFilter
 wrap.magFilter=T.LinearFilter
 wrap.needsUpdate=true
 rubber.map=wrap
 taper(-.104,.144,.0148,.011,rubber)
 taper(-.108,-.102,.0155,.0155,dark)
 for(const y of [-.097,.131,.136])taper(y,y+.0016,y<0?.0149:.0115,y<0?.0149:.0115,paint)
 const shaftTube=taper(.144,length-.058,.0072,.0048,steel)
 const graphite=new T.MeshStandardMaterial({color:0x26363d,roughness:.31,metalness:.25})
 const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.21})
 const ferrules=[taper(length-.082,length-.065,.0058,.008,dark),
   taper(length-.069,length-.067,.008,.008,steel),
   taper(length-.066,length+.009,.008,.0095,steel)]
 for(const part of ferrules)part.userData.baseY=part.position.y
 // The contact origin is the centre of the ball. Build each face tangent
 // to the ball, with the shaft terminating at the heel rather than mid-face.
 const heads=new Map()
 // The indexed Blender files are Y-up, with Z=0 at contact. Keep the
 // split normals along the machined bevels. Decode each design once.
 const decoded=new Map()
 function unpack(str,Type){
   const bytes=atob(str),raw=new Uint8Array(bytes.length)
   for(let i=0;i<raw.length;i++)raw[i]=bytes.charCodeAt(i)
   return new Type(raw.buffer)
 }
 function clubParts(kind){
   if(!decoded.has(kind))decoded.set(kind,forged[kind].map(([p,n,c,i])=>{
     const rgb=unpack(c,Uint8Array),linear=new Float32Array(rgb.length)
     const color=new T.Color()
     for(let j=0;j<rgb.length;j+=3)
       color.setRGB(rgb[j]/255,rgb[j+1]/255,rgb[j+2]/255,T.SRGBColorSpace).toArray(linear,j)
     return {points:unpack(p,Int16Array),normals:unpack(n,Int8Array),linear,index:unpack(i,Uint16Array)}
   }))
   return decoded.get(kind)
 }
 for(const [name,loft] of Object.entries(lofts)){
   const head=new T.Group()
   heads.set(name,head);iron.add(head)
   const face=new T.Group();head.add(face)
   const angle=loft*Math.PI/180
   face.rotation.x=angle
   face.position.set(0,-.026*Math.sin(angle),.026*Math.cos(angle))
   const hollow=name==='Driver'||name.endsWith('Wood')||name.endsWith('Hybrid')
   head.userData.graphite=hollow
   const hybrid=name.endsWith('Hybrid')
   const kind=name==='Putter'?'Putter':name==='Driver'?'Driver':hollow?'Wood':loft>38?'Wedge':'Iron'
   // Rotate the shell behind the face into the turf plane, keeping
   // the striking surface and all lofts on the original tangent.
   const sx=hybrid?.89:1,sy=hybrid?.88:1,sz=hybrid?.73:1
   const shear=hollow?Math.tan(angle):0
   const sn=Math.sin(angle),cs=Math.cos(angle)
   clubParts(kind).forEach(({points,normals,linear,index},j)=>{
     const pos=new Float32Array(points.length),norm=new Float32Array(points.length)
     const n=new T.Vector3()
     for(let i=0;i<points.length;i+=3){
       const x=points[i]*sx/1e5,z=points[i+2]*sz/1e5
       const y=points[i+1]*sy/1e5+z*shear
       const sole=(kind==='Putter'?-.0215:-.025)+.003*(x/.05)**2
       const lift=Math.max(0,sole-(cs*y-sn*(z+.026)))
       pos[i]=x;pos[i+1]=y+lift*cs;pos[i+2]=z-lift*sn
       n.set(normals[i]/sx,normals[i+1]/sy,normals[i+2]/sz-shear*normals[i+1]/sy)
       if(lift>0&&n.y*cs-n.z*sn<-.1)n.set(.12*x/.05,-cs,sn)
       n.normalize().toArray(norm,i)
     }
     const geometry=new T.BufferGeometry()
     geometry.setAttribute('position',new T.BufferAttribute(pos,3))
     geometry.setAttribute('normal',new T.BufferAttribute(norm,3))
     geometry.setAttribute('color',new T.BufferAttribute(linear,3))
     geometry.setIndex(new T.BufferAttribute(index,1))
     piece(face,geometry,j?finish:satin).name='Forged '+name+(j?' • finish':' • steel')
   })
   // Forged neck blends the heel into the sole.
   // Run the final segment into the real lofted heel. On the 54°
   // wedge the old fixed open tube protruded through the face.
   face.updateMatrix()
   const end=new T.Vector3(-.038,kind==='Putter'?0:.012,.005).applyMatrix4(face.matrix)
   const join=new T.CatmullRomCurve3([new T.Vector3(-.049,.009,.018),
     new T.Vector3(-.044,-.002,.019),end])
   const socket=new T.TubeGeometry(join,12,.0088,18,false)
   const positions=socket.attributes.position
   for(let k=7;k<=12;k++){
     const center=join.getPointAt(k/12)
     for(let i=k*19;i<(k+1)*19;i++){
       const point=new T.Vector3().fromBufferAttribute(positions,i).lerp(center,((k-7)/5)**2*.92)
       positions.setXYZ(i,point.x,point.y,point.z)
     }
   }
   piece(head,socket,steel)
 }
 const address=new T.Vector3(.35,-.764,0).normalize()
 const up=new T.Vector3(0,1,0),axis=new T.Vector3()
 const rest=new T.Quaternion().setFromUnitVectors(address,up)
 const frame=new T.Matrix4()
 // Pivot the shaft about the heel, not the face. The grip rotates in
 // hand space; the inverse turn below keeps the original dynamic loft.
 const faceRest=rest.clone()
 let selected,span=length
 function fit(name,grip){
   const [run,drop]=clubFit(name)
   if(name!==selected){
     selected=name
     span=Math.hypot(run,drop)
     shaftTube.scale.y=(span-.058-.144)/(length-.058-.144)
     shaftTube.position.y=(span-.058+.144)/2
     for(const part of ferrules)part.position.y=part.userData.baseY+span-length
     faceRest.setFromAxisAngle(new T.Vector3(0,0,1),Math.atan2(.35,.764)-Math.atan2(run,drop)).multiply(rest)
   }
   const turn=Math.atan2(run,drop)-Math.atan2(.35,.764)
   grip.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),turn))
 }
 function set(mid,dir,across,name){
   for(const [key,part] of heads)part.visible=key===name
   shaftTube.material=heads.get(name).userData.graphite?graphite:steel
   shaft.position.copy(mid)
   // Roll the wrap and clubhead together, including when the shaft
   // passes through vertical. A direction alone has no axial roll.
   frame.makeBasis(axis.crossVectors(dir,across),dir,across)
   shaft.quaternion.setFromRotationMatrix(frame)
   iron.quaternion.copy(shaft.quaternion).multiply(faceRest)
   iron.position.set(.045,0,-.018).applyQuaternion(iron.quaternion).add(mid).addScaledVector(dir,span)
 }
 // Express the hosel offset in the hand basis (across, shaft, normal).
 const hosel=new T.Vector3(.045,0,-.018).applyQuaternion(rest)
 const gripToHead=new T.Vector3(hosel.z,length+hosel.y,-hosel.x)
 return {iron,shaft,set,fit,gripToHead}
}
