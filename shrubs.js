import {art} from './course-art.js'
import * as T from './three.module.js'
import {makeOakGeometry} from './tree-oak.js'
import {shore,scenicHeight} from './course.js'

// Paint small leafy sprigs, then distribute them around each shrub's crown.
function sprig(rand,flowering){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=256
 const c=canvas.getContext('2d')
 for(let i=0;i<122;i++){
   const a=rand()*Math.PI*2,r=Math.sqrt(rand())*100
   c.save()
   c.translate(128+Math.cos(a)*r,128+Math.sin(a)*r)
   c.rotate(a+rand()*2-1)
   const l=11+rand()*16,w=l*(.31+.2*rand())
   c.beginPath()
   c.moveTo(-l,0);c.quadraticCurveTo(0,-2*w,l,0);c.quadraticCurveTo(0,2*w,-l,0)
   c.fillStyle=['#123c32','#1f4831','#37662c','#49783a','#73954c'][Math.floor(rand()*5)]
   c.fill()
   c.fillStyle='#d3ea763d';c.beginPath();c.moveTo(-l,0);c.quadraticCurveTo(0,-2*w,l,0);c.fill()
   c.restore()
 }
 if(flowering){
   for(let j=0;j<3;j++){
     const a=j*2.4,r=18+rand()*64,x=128+r*Math.cos(a),y=128+r*Math.sin(a)
     for(let i=0;i<9;i++){
       const t=i*2.4,d=Math.sqrt(i)*13
       c.save()
       c.translate(x+d*Math.cos(t),y+d*Math.sin(t))
       c.rotate(rand()*6)
       const size=6+rand()*4
       for(let k=0;k<5;k++){
         c.rotate(2*Math.PI/5)
         c.fillStyle=['#a62243','#cf314a','#f14351','#ff8474','#e6384f'][k]
         c.beginPath();c.ellipse(size*.72,0,size,size*.72,0,0,Math.PI*2);c.fill()
       }
       c.fillStyle='#ffd290';c.fillRect(-1.5,-1.5,3,3)
       c.restore()
     }
   }
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 return map
}

export function floweringBank(scene,random,canopy){
 let seed=85312
 const rand=()=>random(seed++)
 const base=[],foliage=[[],[]]
 const shadows=canopy.image.getContext('2d')
 shadows.save();shadows.globalAlpha=art.ink
 shadows.setTransform(8,0,0,8,112*8,72*8)
 const up=new T.Vector3(0,0,1),o=new T.Object3D()
 for(let i=0;i<58;i++){
   const z=75+i*.52+rand()*.26
   const border=Math.sqrt(1-((z-90)/16)**2)
   const x=shore(z)[0]-12+(i%2?1:-1)*border*(.42+.72*rand())
   const y=scenicHeight(x,z)
   const w=(.87+rand()*.61)*border+.15,h=(.48+rand()*.46)*(.52+.48*border)
   const shadow=shadows.createRadialGradient(x,z,0,x,z,w*1.55)
   shadow.addColorStop(0,'#000');shadow.addColorStop(.56,'#000b');shadow.addColorStop(1,'#0000')
   shadows.fillStyle=shadow;shadows.fillRect(x-2*w,z-2*w,w*4,w*4)
   o.position.set(x,y-.05,z);o.scale.set(w*1.98,h*1.01,w*1.98);o.rotation.set(0,2.4*i,0);o.updateMatrix()
   base.push([o.matrix.clone(),.68+.3*rand()])
   // Blooms form loose drifts rather than covering every crown equally.
   const flowers=.13+.23*rand()+.47*(.5+.5*Math.sin(z*1.13+.59*Math.sin(z*1.97)))
   for(let j=0;j<96;j++){
     const t=j*2.4+rand()*.36,ny=j<72?rand():.03+rand()*.19,r=Math.sqrt(1-ny*ny)
     const normal=new T.Vector3(r*Math.cos(t),ny,r*Math.sin(t))
     const offset=.93+rand()*.26
     o.position.set(x+normal.x*w*offset,y+h*ny*offset,z+normal.z*w*offset)
     o.quaternion.setFromUnitVectors(up,normal);o.rotateZ(rand()*Math.PI*2)
     const scale=(.29+.39*rand())*Math.sqrt(w)
     o.scale.set(scale,scale,1);o.updateMatrix()
     const bloom=rand()<art.bloom*flowers*(.26+1.1*ny)
     foliage[+bloom].push([o.matrix.clone(),(.47+.57*ny+.13*normal.x-.06*normal.z)*(.75+.49*rand())])
   }
 }
 // Low, leafy shoots around the skirts break the repeated dome shapes
 // and soften their meeting with the grass. No extra draw call.
 for(let i=0;i<120;i++){
   const z=76+rand()*28,border=Math.sqrt(1-((z-90)/16)**2)
   const x=shore(z)[0]-12+(i%2?1:-1)*border*(1.6+1.2*rand())
   const h=.09+rand()*.17
   const shadow=shadows.createRadialGradient(x,z,0,x,z,h*2.9)
   shadow.addColorStop(0,'#000b');shadow.addColorStop(1,'#0000')
   shadows.fillStyle=shadow;shadows.fillRect(x-3*h,z-3*h,6*h,6*h)
   for(let j=0;j<3;j++){
     o.position.set(x+rand()*.11,scenicHeight(x,z)+h*.53,z+rand()*.12)
     o.rotation.set(-.85,rand()*6.28,rand()*6.28)
     o.scale.set(h*2.2,h*1.9,1);o.updateMatrix()
     foliage[0].push([o.matrix.clone(),.64+.3*rand()])
   }
 }
 shadows.restore();canopy.needsUpdate=true
 function plant(list,geo,material){
   const plants=new T.InstancedMesh(geo,material,list.length)
   list.forEach(([matrix,light],i)=>{
     plants.setMatrixAt(i,matrix)
     plants.setColorAt(i,new T.Color().setScalar(light))
   })
   scene.add(plants)
 }
 plant(base,makeOakGeometry(6,1),new T.MeshBasicMaterial({vertexColors:true}))
 // Curl the outer leaves back into the bush so they also read in profile.
 const tuft=new T.PlaneGeometry(1,1,2,2)
 const points=tuft.attributes.position
 for(let i=0;i<points.count;i++)points.setZ(i,i===4?.1:-.19+.13*Math.sin(i*2.4))
 foliage.forEach((list,i)=>plant(list,tuft,new T.MeshBasicMaterial({
   map:sprig(rand,i),side:T.DoubleSide,alphaTest:.32
 })))
}
