import * as T from './three.module.js'
import cut from './pin-tailoring.js'

// Double-sided print: only the club crest reverses, not the hoist or fly.
function print(reverse){
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=576
 const c=canvas.getContext('2d'),pine='#084735',ivory='#fff7e1',gold='#d69d3b'
 const band=(x,w,color)=>{c.fillStyle=color;c.fillRect(x,0,w,576)}
 band(0,1024,ivory);band(0,44,'#e8ddbd')
 band(44,9,pine);band(63,6,gold)
 band(857,9,gold);band(885,139,pine);band(987,4,gold)
 c.save();c.translate(472,288)
 if(reverse)c.scale(-1,1)
 // An original arched club shield, with the flagstick as its centre line.
 function shield(k,color){
   c.save();c.scale(k,k);c.fillStyle=color;c.beginPath()
   c.moveTo(-204,-151);c.quadraticCurveTo(0,-255,204,-151)
   c.lineTo(198,0);c.bezierCurveTo(193,112,100,184,0,224)
   c.bezierCurveTo(-100,184,-193,112,-198,0);c.closePath();c.fill();c.restore()
 }
 shield(1.05,pine);shield(1,ivory);shield(.958,pine)
 c.fillStyle=ivory;c.font='bold 188px Georgia,serif';c.textAlign='center'
 c.fillText('RD',0,56)
 c.fillStyle=gold;c.beginPath();c.moveTo(-7,-157);c.lineTo(68,-132);c.lineTo(-7,-112);c.fill()
 c.fillRect(-11,-157,6,67)
 c.beginPath();c.ellipse(-8,-90,32,5,0,0,2*Math.PI);c.fill()
 for(const s of [-1,1]){
   c.save();c.scale(s,1);c.strokeStyle=gold;c.lineWidth=5;c.lineCap='round'
   c.beginPath();c.moveTo(-76,88);c.lineTo(62,146);c.stroke()
   c.beginPath();c.moveTo(60,148);c.quadraticCurveTo(83,113,92,133)
   c.quadraticCurveTo(89,150,60,148);c.fill();c.restore()
 }
 c.restore()
 // Twill, narrow rolled hems and two parallel rows of lockstitch.
 c.fillStyle='#68482812'
 for(let y=0;y<576;y+=3)c.fillRect(0,y,1024,1)
 c.fillStyle='#fffade19'
 for(let x=0;x<1024;x+=4)c.fillRect(x,0,1,576)
 c.lineWidth=13;c.strokeStyle='#56381320';c.strokeRect(6,6,1012,564)
 c.lineWidth=1.8;c.setLineDash([5,4])
 for(const inset of [8,15]){
   c.strokeStyle='#54351564';c.strokeRect(39,inset,985-inset,576-2*inset)
   c.strokeStyle='#fff7df90';c.strokeRect(904,inset,120-inset,576-2*inset)
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return map
}

function unpack(data,Type=Int16Array){
 return new Type(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer)
}
function hardware(){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(Float32Array.from(unpack(cut.pos),x=>x*.0001),3))
 geo.setAttribute('color',new T.BufferAttribute(unpack(cut.colors,Uint8Array),3,true))
 geo.setIndex(new T.BufferAttribute(unpack(cut.idx,Uint16Array),1))
 geo.computeVertexNormals()
 return new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.53,metalness:.14}))
}
export function windFlag(pin){
 // Nonuniform Blender pattern: denser edge loops retain the sewn profile.
 const {xs,ys}=cut,fold=unpack(cut.fold),cols=xs.length-1,rows=ys.length-1
 const geo=new T.PlaneGeometry(.8,.46,cols,rows)
 const pos=geo.getAttribute('position'),uv=geo.getAttribute('uv')
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   uv.setXY(j*xs.length+i,(xs[i]-xs[0])/800,1-(ys[0]-ys[j])/460)
 }
 pos.setUsage(T.DynamicDrawUsage)
 geo.getAttribute('normal').setUsage(T.DynamicDrawUsage)
 geo.boundingSphere=new T.Sphere(new T.Vector3(.36,1.97,0),.85)
 function panel(reverse){
   const map=print(reverse)
   return new T.Mesh(geo,new T.MeshStandardMaterial({
     map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.33,
     color:0xe1dfda,roughness:.94,side:reverse?T.BackSide:T.FrontSide
   }))
 }
 const cloth=panel(false),swivel=new T.Group()
 swivel.add(cloth,panel(true),hardware());pin.add(swivel)
 let angle=0,lastSpeed=-1,lastTime=-1
 function update(wind,seconds,reduced=false){
   const speed=Math.hypot(wind.x,wind.z)
   if(speed>.06)angle=Math.atan2(-wind.z,wind.x)
   swivel.rotation.y=angle
   const tension=T.MathUtils.smoothstep(speed,.02,1.27)
   const strength=Math.min(1,speed/5)
   const t=reduced||!tension?0:seconds*(3.2+strength*2.6)
   if(speed===lastSpeed&&t===lastTime)return
   lastSpeed=speed;lastTime=t
   // Integrate the thread tangent, including the sculpted relief slope.
   // Keep each thread's length fixed as the gust travels toward the fly.
   for(let j=0;j<=rows;j++){
     const v=(ys[0]-ys[j])/460,first=j*xs.length
     let x=xs[0]*.001,y=ys[j]*.001,z=0
     pos.setXYZ(first,x,y,z)
     for(let i=1;i<=cols;i++){
       const step=(xs[i]-xs[i-1])*.001,u=((xs[i]+xs[i-1])*.5-xs[0])/800
       const phase=t-u*8.8+v*.92,roll=Math.sin(phase)+.32*Math.sin(1.77*phase-2.8*v)
       const relief=(fold[first+i]-fold[first+i-1])*.00001/step
       const flutter=u*u*.19*Math.sin(phase*2.25-v*3.1+t*.16)
       const yaw=(1-tension)*1.08*Math.sin(u*17+v*.64)+
          tension*((.25+.29*strength)*(.62+.52*u)*roll+flutter)+relief*(1-.32*strength)
       const drop=(1-tension)*(.83+.47*u)+tension*(
         .045+(.29-.21*strength)*u+.067*Math.sin(phase+.8)+.045*v*u+.38*flutter)
       const span=step*Math.cos(drop)
       x+=span*Math.cos(yaw);z+=span*Math.sin(yaw);y-=step*Math.sin(drop)
       pos.setXYZ(first+i,x,y,z)
     }
   }
   pos.needsUpdate=true;geo.computeVertexNormals()
 }
 update({x:0,z:0},0)
 return {cloth,swivel,update}
}
