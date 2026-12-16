import {grandstand} from './asset-grandstands--stands.js'
import {islandPatrons,routedPatrons} from './gallery-patrons.js'
import * as T from './three.module.js'
import {islandLodge} from './island-lodge.js'
import {islandBanks} from './island-banks.js'
import {scenicHeight as ground} from './course.js'

// Static scenery on the far bank. Batch by primitive, including the
// architecture, so crowd size doesn't multiply renderer submissions.
export function gallery(scene,random,canopy,sun){
 const boxes=[],crowd=[],peaks=[],dummy=new T.Object3D()
 const pine=0x123631,ink=0x102426,ivory=0xf8f5e9,gold=0xffce49
 function add(list,color,x,y,z,w,h,d,roll=0,lean=0){
   dummy.position.set(x,y,z);dummy.rotation.set(lean,0,roll)
   dummy.scale.set(w,h,d);dummy.updateMatrix()
   list.push([dummy.matrix.clone(),color])
 }
 const box=(...args)=>add(boxes,...args)
 const shirts=[0x376286,0xf6f3dd,0xe56a49,0x1d5262,0x579377,0x88b9dd,0xfaf9eb,0x263f58,0xeeb649,0xb93d46,0xc7e4cf,0x29445d]
 const skin=[0xf4be8b,0xd89762,0x713c26,0xa66042,0xe0a47a]
 let seed=442
 const rnd=()=>random(seed++)
 const choose=a=>a[Math.floor(rnd()*a.length)]
 // Maintain the existing seed sequence for the grandstands and banks.
 function spectator(x,y,z,shade=1,marshal=false,seated=false,heading=0){
   const h=.87+.17*rnd(),yaw=heading+(rnd()-.5)*.3,cs=Math.cos(yaw),sn=Math.sin(yaw)
   const shirt=marshal?gold:choose(shirts),face=choose(skin)
   const pants=choose([ink,0x29384c,0xaaa08c,0x514e44,0x697467])
   const hair=choose([0x30251f,0x473429,0x625244,0x2f2924,0x77766a])
   const turn=(rnd()-.5)*.88,width=.91+.18*rnd()
   let pose=0,shoes
   for(let i=0;i<2;i++){
     shoes=choose([0xe4e1d6,0x292f31,0xb1a591])
     const raised=marshal||rnd()<.1,bent=raised||rnd()<.32
     if(raised)pose=1
     else if(bent&&!pose)pose=3
   }
   const hasCap=marshal||rnd()<.48,cap=marshal?pine:choose([ivory,ink,0x698276,0x6d3c36,ivory])
   const glasses=!!heading&&(hasCap||rnd()<.52)
   const id=crowd.length
   crowd.push({u:x,h:y,v:z,angle:yaw,turn,scale:h,size:h,wide:width,seat:seated,shirt,skin:face,hair,trouser:pants,
     cap:hasCap?cap:0,pose,glasses,mane:!hasCap&&id%3===0,stripe:id%4?0:ivory,shoes,shade,rope:!!heading,shorts:id%3===1})
 }

 function sign(x,y,z,w,h,paint){
   const canvas=document.createElement('canvas')
   canvas.width=w>14?2048:1024;canvas.height=Math.round(canvas.width*h/w)
   paint(canvas.getContext('2d'),canvas.width,canvas.height)
   const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
   const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4}))
   panel.position.set(x,y,z);scene.add(panel)
 }
 function stand(cx,cz,width,rows,roof,label){
   const base=ground(cx,cz)+.85,front=cz+rows*.55
   const rise=.53
   box(ink,cx,base-1.5,cz,width,3,rows*1.1)
   // Thin timber-composite cladding and recessed joints turn the temporary
   // undercroft into a purposeful grandstand without adding draw calls.
   box(0x233a36,cx,base-1.48,front+.026,width-.16,2.82,.045)
   box(0x0a1b1a,cx,base-2.76,front+.055,width,.19,.07)
   box(0x45605a,cx,base-.22,front+.058,width,.075,.08)
   for(let seam=-width/2+.35;seam<width/2;seam+=1.35){
     box(0x122c29,cx+seam,base-1.50,front+.06,.052,2.58,.043)
     box(0x59706a,cx+seam+.038,base-1.5,front+.065,.018,2.55,.03)
   }
   // Discreet backstage service panel and frame rather than a black wall.
   const service=cx-width*.32
   box(0x102a26,service,base-1.78,front+.09,1.5,1.82,.045)
   for(const dx of [-.77,.77])box(0x79918a,service+dx,base-1.78,front+.12,.045,1.88,.05)
   box(0x79918a,service,base-.84,front+.12,1.58,.045,.05)
   box(0xd3c9a7,service+.48,base-1.8,front+.14,.07,.09,.035)
   const frontSeats=[]
   for(let row=0;row<rows;row++){
     const y=base+row*rise,z=front-.55-row*1.1

     for(let offset=-width/2+.48;offset<width/2-.32;offset+=.69){
       if(Math.abs(offset)<.8||rnd()<.075)continue
       const x=cx+offset+.12*(rnd()-.5),drift=.045*(rnd()-.5),seated=rnd()<.53
       spectator(x,y+.016,z+drift+(seated?-.16:.17),roof ? .79-.22*row/(rows-1)+.12*Math.pow(2*offset/width,4) : 1,false,seated)
       const viewer=crowd[crowd.length-1]
       // A gently fanned gallery follows play instead of facing a wall.
       viewer.angle-=Math.atan2(x,42)*.64
       viewer.turn-=Math.atan2(x,42)*.24
       if(seated)viewer.size=1
       // Closest row of the main grandstand uses the same detailed patrons
       // as routed holes, with its own distance switch for fly-throughs.
       if(label&&roof&&row===0){
         viewer.frontSeat=true
         frontSeats.push({...viewer,u:x-cx,h:viewer.h-base,v:viewer.v-cz,glasses:!!viewer.cap})
       }
     }
   }
   if(frontSeats.length)routedPatrons(scene,frontSeats,cx,base,cz,0)
   grandstand(scene,{cx,base,cz,width,rows,covered:roof,island:true,label:!!label})
   const ceiling=base+rows*rise+2.35
   if(label)sign(cx,roof?ceiling-.58:base+.17,roof?cz+rows*.6+.86:front+.16,width-.2,roof?.815:.49,(c,w,h)=>{
     c.fillStyle='#07382f';c.fillRect(0,0,w,h)
     c.fillStyle='#fff6e9';c.textAlign='center';c.textBaseline='middle'
     const title=label.includes('R O U G H')?'Rough Day':'North Coast'
     c.font='600 '+Math.round(h*.80)+'px Iowan Old Style, Baskerville, Georgia, serif'
     c.fillText(title,w/2,h*.52,w*.88)
   })
 }
 stand(-19,-47,24,7,true,'R O U G H    D A Y')
 stand(-41,-49,18,5,true)
 stand(30,-51,20,6,false,'NORTH COAST')
 stand(47,-52,13,4,true)
 // Two stepped grass terraces bracket a continuous walking path.
 const path=x=>-38.6+2.5*Math.sin(x*.075)
 const level=(x,z)=>ground(x,z)+.38
 // Bake the shadows of the fixed terrace patrons onto two narrow ribbons
 // together. No shadow map casters, transparent layers or per-frame work.
 const walk=document.createElement('canvas')
 walk.width=1536;walk.height=128
 const ctx=walk.getContext('2d'),vertices=[],uv=[],tris=[]
 const step=75/walk.width
 for(let tier=0;tier<2;tier++){
   const width=tier?2:2.8
   const back=tier?1.1:width/2,lip=width/2
   ctx.save()
   ctx.beginPath();ctx.rect(0,64*tier,walk.width,64);ctx.clip()
   const grass=ctx.createLinearGradient(0,64*tier,0,64*(tier+1))
   grass.addColorStop(0,tier?'#525e35':'#8b7965')
   grass.addColorStop(.25,tier?'#728646':'#bfad93')
   grass.addColorStop(.88,tier?'#809957':'#c8b799')
   grass.addColorStop(1,tier?'#697c46':'#ad9c7f')
   ctx.fillStyle=grass;ctx.fillRect(0,tier*64,walk.width,64)
   ctx.translate(36.5/step,tier*64+64*back/(lip+back));ctx.scale(1/step,64/(lip+back))
   function shade(x,d,h){
     // The short cast shadow follows the existing key light, with a
     // broader, darker stamp directly under both feet.
     const dx=-sun.x*h/sun.y,dz=-sun.z*h/sun.y+path(x)-path(x+dx)
     ctx.save();ctx.translate(x,d);ctx.rotate(Math.atan2(dz,dx))
     const l=Math.hypot(dx,dz)
     ctx.fillStyle='rgba(19,29,29,.31)';ctx.beginPath()
     ctx.moveTo(0,-.14);ctx.lineTo(l*.52,-.17);ctx.lineTo(l*.82,-.255)
     ctx.lineTo(l*.91,-.102);ctx.arc(l,0,.117,-Math.PI/2,Math.PI/2)
     ctx.lineTo(l*.91,.12);ctx.lineTo(l*.82,.23);ctx.lineTo(l*.52,.17)
     ctx.lineTo(0,.14);ctx.lineTo(0,.025);ctx.lineTo(l*.46,0);ctx.lineTo(0,-.025)
     ctx.fill();ctx.restore()
     const falloff=ctx.createRadialGradient(x,d,0,x,d,.41)
     falloff.addColorStop(0,'rgba(15,22,19,.67)');falloff.addColorStop(1,'rgba(15,22,19,0)')
     ctx.fillStyle=falloff;ctx.fillRect(x-.42,d-.42,.84,.84)
   }
   for(let i=0;i<=75;i++){
     const x=i-36.5,z=path(x)+tier*2.5,n=vertices.length/3
     const y=level(x,z)-.01
     vertices.push(x,y,z-back,x,y,z+lip)
     uv.push(i/75,tier/2+.006,i/75,(tier+1)/2-.006)
     if(i)tris.push(n-2,n-1,n,n,n-1,n+1)
   }
   for(let x=-36;x<39;x++){
     const z=path(x)+tier*2.5,y=level(x,z)
     const slope=Math.atan((level(x+.5,path(x+.5)+tier*2.5)-level(x-.5,path(x-.5)+tier*2.5)))
     box(tier?0x57653e:0x927e65,x,y-.14,z,1.1,.14,width,slope)
     box(0x564f40,x,y-.5,z+width/2,1.12,1,.18,slope)
     box(0xd7ceac,x,y,z+width/2,1.1,.09,.23,slope)
     if(Math.abs(x)<3||Math.abs(x+29)<1)continue
     box(tier?gold:0xb9c5b8,x,y+.96,z+width*.44,1.1,.054,.074,slope)
     if(x%3===0)box(pine,x,y+.49,z+width*.44,.083,1,.083)
     if((x+41+tier*3)%9<2||rnd()<.13)continue
     const marshal=tier&&x%8===0
     const guest=(u,v,s)=>{
       const center=path(u)+tier*2.5
       spectator(u,level(u,center)-.01,v,s,marshal)
       shade(u,v-center,crowd[crowd.length-1].size*1.52)
     }
     guest(x+rnd()*.28,z+.25,1)
     if(!tier&&rnd()<.75)guest(x+.44,z-.57,.87)
   }
   ctx.restore()
 }
 // Low-contrast grain breaks up smooth turf without touching the game RNG.
 const grain=ctx.getImageData(0,0,walk.width,walk.height),pixels=grain.data
 let seedWalk=1729
 for(let i=0;i<pixels.length;i+=4){
   seedWalk=(Math.imul(seedWalk,1664525)+1013904223)>>>0
   const v=(seedWalk/4294967296-.5)*(i<pixels.length/2?12:23)
   pixels[i]+=v;pixels[i+1]+=v;pixels[i+2]+=v
 }
 ctx.putImageData(grain,0,0)
 const strip=new T.BufferGeometry(),walkMap=new T.CanvasTexture(walk)
 strip.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 strip.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 strip.setIndex(tris);strip.computeVertexNormals()
 walkMap.flipY=false;walkMap.colorSpace=T.SRGBColorSpace;walkMap.anisotropy=4
 const terrace=new T.Mesh(strip,new T.MeshStandardMaterial({map:walkMap,roughness:1}))
 terrace.name='Gallery terraces • baked shadows'
 scene.add(terrace)
 // Low marquees on the ridge. Leave a break between roofs at the pin.
 for(const [x,z,size] of [[-12,-57,8],[-5,-56,6],[1,-58,5.7],[6,-57,4.6],[16,-59,7],[23,-61,6]]){
   const y=ground(x,z)+3.3
   box(0xa4ada1,x,y-2.2,z,size-.24,4.4,size-.3)
   box(0x405751,x,y-1.2,z+size/2-.13,size-.38,1.8,.08)
   // Dark glazing is divided into small sections behind the canvas marquee.
   for(let dx=-size/2+.4;dx<size/2-.3;dx+=1.15){
     box(0xd0d4c4,x+dx,y-1.2,z+size/2-.075,.05,1.85,.06)
   }
   box(0xc1c9ba,x,y-2.16,z+size/2-.075,size-.3,.06,.06)
   box(ivory,x,y,z,size+.2,.46,size+.2)
   add(peaks,ivory,x,y+size*.21,z,size,size*.42,size)
   for(let i=-1;i<=1;i++)box(ivory,x+i*(size/2-.15),y-1.6,z+size/2,.1,3.2,.12)
 }
 // Twin posts carry the leaderboard clear of the public walkway.
 const bx=8.6,bz=-47,by=ground(bx,bz)+5.4
 for(const dx of [-3.6,3.6])box(pine,bx+dx,by-3.9,bz,.58,6,.65)
 box(ink,bx,by,bz,10.7,6.9,.72)
 box(gold,bx,by+3.46,bz,10.82,.16,.79)
 sign(bx,by,bz+.37,10.4,6.65,(c,w,h)=>{
   // Scoreboard typography mirrors the editorial scorecard: generous serif
   // hole number, calm club-green field and legible aligned player results.
   c.fillStyle='#092d27';c.fillRect(0,0,w,h)
   c.fillStyle='#e3e9cc';c.fillRect(0,0,w,164)
   c.fillStyle='#173d34';c.textBaseline='alphabetic';c.textAlign='left'
   c.font='600 142px Iowan Old Style, Baskerville, Georgia, serif';c.fillText('17',36,136)
   c.fillStyle='#698078';c.fillRect(251,31,3,105)
   c.fillStyle='#173d34';c.font='600 78px Avenir Next, Avenir, Segoe UI, sans-serif';c.fillText('Island',289,112)
   const names=['HALE','MORI','WEST']
   names.forEach((name,i)=>{
     const y=303+i*147
     c.textAlign='left';c.fillStyle='#f4f3e7';c.font='600 94px Avenir Next, Avenir, Segoe UI, sans-serif';c.fillText(name,48,y)
     c.textAlign='right';c.fillStyle='#dce9bf';c.font='600 112px Iowan Old Style, Baskerville, Georgia, serif';c.fillText('−'+(8-i),965,y)
     if(i<2){c.fillStyle='#c2d3bf55';c.fillRect(48,y+28,w-96,2)}
   })
 })
 for(const [x,z] of [[-36,-23],[-38,-22],[-37,-24],[-39,-24],[-35,-22.5]])spectator(x,ground(x,z),z,1,x===-35)
 // Club pennants along the outer rooflines.
 for(const [x,y,z] of [[-29,13,-47],[-20,13,-47],[-9,13,-47],[23,10.2,-54],[35,10.2,-54]]){
   box(ivory,x,y+1,z,.064,5,.064)
   box(x===-20||x===35?gold:pine,x+.91,y+2.97,z,1.82,1.02,.06,.055)
   box(ivory,x+.4,y+2.94,z+.04,.13,1.02,.07,.055)
 }
 islandBanks(scene,canopy,sun,spectator,box)
 islandLodge(scene,box,canopy)
 islandPatrons(scene,crowd.filter(p=>!p.frontSeat))
 const material=new T.MeshStandardMaterial({roughness:1})
 for(const [list,geometry] of [[boxes,new T.BoxGeometry()],[peaks,new T.ConeGeometry(Math.SQRT1_2,1,4).rotateY(Math.PI/4)]]){
   const mesh=new T.InstancedMesh(geometry,material,list.length)
   list.forEach(([matrix,color],i)=>{
     mesh.setMatrixAt(i,matrix)
     mesh.setColorAt(i,color.isColor?color:new T.Color(color))
   })
   scene.add(mesh)
 }
}
