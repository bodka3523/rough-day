import {traceOutlook} from './shot-outlook.js'
import {radius,greenEdge,sand,access,halfWidth,shore,islet} from './course.js'

import {hole,island17} from './holes.js'
import {routedLie,boundary,out} from './routing.js'

// Sample the actual lie function, including scalloped edges and water
// priority. A second, tighter plate keeps the putting surface sharp.
function routeArt(){
 const plates=[]
 function plate(x,z,width,height,res){
   const art=document.createElement('canvas')
   art.width=width*res;art.height=height*res
   const ctx=art.getContext('2d')
   const image=ctx.createImageData(art.width,art.height)
   const ink={'Deep rough':[47,92,57],Rough:[72,119,61],Water:[27,100,118],
     Fairway:[134,173,83],Green:[187,217,120],Bunker:[255,222,159],Tee:[192,224,141]}
   let k=0
   for(let j=0;j<art.height;j++){
     const b=z+(j+.5)/res
     for(let i=0;i<art.width;i++){
       const a=x+(i+.5)/res,lie=routedLie(a,b),rgb=ink[lie]
       const stripe=lie==='Fairway'?Math.floor((b+.46*a)/8)%2*10:
         lie==='Green'?Math.floor((b-.46*a)/3)%2*6:0
       // Keep water blue. Dry land beyond the staked limit is dark with a
       // restrained diagonal grain; ordinary deep rough stays plain green.
       const dryOB=lie!=='Water'&&out(a,b,0)
       const hatch=(a-b+5000)%6<1.15
       for(let n=0;n<3;n++){
         image.data[k++]=dryOB?((rgb[n]+stripe)*.34+(hatch?9:1)):(rgb[n]+stripe)
       }
       image.data[k++]=255
     }
   }
   ctx.putImageData(image,0,0)
   plates.push({art,x,z,width,height})
 }
 plate(-125,-61,250,hole.yards+110,1.5)
 plate(-32,-32,64,64,6)
 return (ctx,zoom)=>{
   for(const {art,x,z,width,height} of plates){
     if(width<100&&zoom<1.3)continue
     ctx.drawImage(art,x*zoom,z*zoom,width*zoom,height*zoom)
   }
   ctx.beginPath()
   for(const loop of [boundary,...(hole.ob||[])]){
     ctx.moveTo(loop[0][0]*zoom,loop[0][1]*zoom)
     for(const [a,b] of loop)ctx.lineTo(a*zoom,b*zoom)
     ctx.closePath()
   }
   // Alternating white marks read as stakes; the dark keyline survives
   // both bright fairway and dark woods at phone-sized map scales.
   ctx.strokeStyle='#131c19';ctx.lineWidth=2.6;ctx.stroke()
   ctx.strokeStyle='#fff6dd';ctx.lineWidth=1.25
   ctx.setLineDash([3.5,3]);ctx.stroke();ctx.setLineDash([])
 }
}

function contour(distance,x=0,z=0){
 const path=new Path2D()
 for(let i=0;i<240;i++){
   const t=i*Math.PI/120,r=distance(t)
   path.lineTo(x+r*Math.cos(t),z+r*Math.sin(t))
 }
 path.closePath()
 return path
}

// Paint once in course coordinates so moving the target only redraws the overlay.
function courseArt(){
 const art=document.createElement('canvas')
 art.width=art.height=2048
 const c=art.getContext('2d')
 c.setTransform(10,0,0,10,1024,540)
 c.fillStyle='#427643';c.fillRect(-103,-54,206,205)
 const lake=new Path2D()
 for(let z=-32;z<=139;z+=.5)lake.lineTo(shore(z)[0],z)
 for(let z=139;z>=-32;z-=.5)lake.lineTo(shore(z)[1],z)
 lake.closePath()
 const water=c.createLinearGradient(-20,-24,18,25)
 water.addColorStop(0,'#134650');water.addColorStop(.56,'#21727a');water.addColorStop(1,'#104651')
 c.fillStyle=water;c.fill(lake)
 let seed=17
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 // The wider view reveals the gallery banks and path beside the tees.
 c.save()
 const banks=new Path2D(lake)
 banks.rect(-103,-54,206,205)
 c.clip(banks,'evenodd')
 c.strokeStyle='#659349';c.lineWidth=6
 for(let x=-240;x<140;x+=12){
   c.beginPath();c.moveTo(x,-55);c.lineTo(x+120,155);c.stroke()
 }
 c.beginPath()
 for(let z=-54;z<=150;z++)c.lineTo(-40+21*Math.sin((z-75)*.029),z)
 c.strokeStyle='#d7cb9b';c.lineWidth=2.5;c.stroke()
 for(let i=0;i<1800;i++){
   const x=random()*205-103,z=random()*204-54
   if(z>-36&&z<142&&x>-49&&x<86)continue
   c.beginPath();c.arc(x,z,2+random()*3,0,7)
   c.fillStyle=i%2?'#214f37':'#2b5d3a';c.fill()
 }
 c.fillStyle='#aaca61';c.fillRect(-3.25,125.4,6.5,9.2)
 c.restore()
 c.save();c.clip(lake)
 for(let i=0;i<14000;i++){
   const x=random()*120-38,z=random()*171-32
   c.fillStyle=i%3?'#b9fff51b':'#062c3938'
   c.fillRect(x,z,.24+random()*1.8,.065+random()*.08)
 }
 c.restore()
 c.beginPath();c.ellipse(islet.x,islet.z,islet.rx,islet.rz,0,0,7)
 c.fillStyle='#e4ba40';c.fill()
 c.beginPath();c.arc(islet.x,islet.z,4,0,7);c.fillStyle='#295836';c.fill()
 const island=contour(radius)
 const green=contour(t=>1/greenEdge(Math.cos(t),Math.sin(t)))
 const bunker=contour(t=>{
   let lo=0,hi=4
   for(let i=0;i<12;i++){
     const r=(lo+hi)/2
     if(sand(6.5+r*Math.cos(t),10.2+r*Math.sin(t))<1)lo=r
     else hi=r
   }
   return hi
 },6.5,10.2)
 const bridge=new Path2D()
 bridge.moveTo(access.start,access.z(access.start));bridge.lineTo(access.end,access.z(access.end))
 for(const [width,color] of [[3.1,'#93e3d326'],[1.8,'#90e2d53a'],[1.1,'#193e30'],[.68,'#99784a']]){
   c.strokeStyle=color;c.lineWidth=width;c.stroke(island)
   c.lineWidth=width+2*halfWidth;c.stroke(bridge)
 }
 c.lineWidth=2*halfWidth;c.strokeStyle='#53863d';c.stroke(bridge)
 const rough=c.createLinearGradient(0,-13,0,14)
 rough.addColorStop(0,'#6b9c44');rough.addColorStop(1,'#326434')
 c.fillStyle=rough;c.fill(island)
 c.strokeStyle='#245e30';c.lineWidth=1.65;c.stroke(green)
 c.strokeStyle='#83b74a';c.lineWidth=1.25;c.stroke(green)
 const grass=c.createLinearGradient(-8,-10,10,12)
 grass.addColorStop(0,'#c1db78');grass.addColorStop(1,'#76af45')
 c.fillStyle=grass;c.fill(green)
 c.save();c.clip(green);c.rotate(.56)
 c.fillStyle='#346b2730'
 for(let i=-20;i<=20;i+=5){
   c.fillRect(i,-20,2.5,40);c.fillRect(-20,i,40,2.5)
 }
 c.restore()
 c.lineWidth=.43;c.strokeStyle='#52642b';c.stroke(bunker)
 c.fillStyle='#ffdfa0';c.fill(bunker)
 c.save();c.clip(island)
 for(let i=0;i<18000;i++){
   c.fillStyle=i%2?'#18462222':'#fcffe936'
   c.fillRect(random()*40-20,random()*30-15,.13,.13)
 }
 c.restore()
 return art
}

// Compare the actual flight with the original aim only as far as the
// ball has travelled. Never project the future landing or a putt break.
function trackFlight(c,trail,aim,scale){
 if(trail.length<2)return
 const start=trail[0],end=trail[trail.length-1]
 const dx=end.x-start.x,dz=end.z-start.z
 const sin=Math.sin(aim),cos=Math.cos(aim)
 const lateral=Math.abs(dx*cos+dz*sin)*scale
 const along=dx*sin-dz*cos
 c.save()
 c.lineCap='round';c.lineJoin='round'
 if(lateral>2&&along>0){
   c.globalAlpha=.84*Math.min(1,(lateral-2)/5)
   c.beginPath()
   c.moveTo(start.x*scale,start.z*scale)
   c.lineTo((start.x+sin*along)*scale,(start.z-cos*along)*scale)
   c.setLineDash([2.4,3.6])
   c.strokeStyle='#10292dbe';c.lineWidth=2.65;c.stroke()
   c.strokeStyle='#ffda74';c.lineWidth=1.25;c.stroke()
   c.setLineDash([])
   c.globalAlpha=1
 }
 c.beginPath()
 for(const pt of trail)c.lineTo(pt.x*scale,pt.z*scale)
 c.strokeStyle='#0d3034ba';c.lineWidth=3.3;c.stroke()
 c.strokeStyle='#fffbe5';c.lineWidth=1.7;c.stroke()
 c.restore()
}

export function yardageMap(canvas){
 const labelFace=getComputedStyle(document.documentElement).getPropertyValue('--rd-ui').trim()||'system-ui'
 const routed=hole&&!island17,art=routed?routeArt():courseArt(),c=canvas.getContext('2d')
 const w=216,h=172
 canvas.width=w*3;canvas.height=h*3
 return (ball,target,aim,spread,trail,options=null,outlook=null)=>{
   const focus=target||ball
   // Keep the most recent stretch of flight in frame during the approach.
   const tail=trail.length?trail[Math.floor((trail.length-1)*.75)]:focus
   const left=Math.min(-18,focus.x,tail.x),right=Math.max(18,focus.x,tail.x)
   const top=Math.min(-14,focus.z,tail.z),bottom=Math.max(14,focus.z,tail.z)
   // For long shots keep the entire line from ball to pin in view.
   // Once the ball settles the next approach naturally zooms in.
   let l=left,r=right,t=top,b=bottom
   if(routed){
     l=Math.min(-22,ball.x,focus.x);r=Math.max(22,ball.x,focus.x)
     t=Math.min(-22,ball.z,focus.z);b=Math.max(22,ball.z,focus.z)
     for(const p of trail){
       l=Math.min(l,p.x);r=Math.max(r,p.x);t=Math.min(t,p.z);b=Math.max(b,p.z)
     }
     if(b>hole.yards-6){t=Math.min(t,-48);b=Math.max(b,hole.yards+29)}
     for(const q of [options?.layup,options?.attack,outlook?.carry,outlook?.end]){
       if(!q)continue
       l=Math.min(l,q.x-8);r=Math.max(r,q.x+8);t=Math.min(t,q.z-12);b=Math.max(b,q.z+8)
     }
   }
   const zoom=routed?Math.min(4.1,184/(r-l),128/(b-t)):Math.min(5.25,190/(right-left),143/(bottom-top))
   c.setTransform(3,0,0,3,0,0)
   const split=routed&&zoom<.46&&(r-l)*zoom<80
   c.fillStyle=routed?'#19321f':'#427643';c.fillRect(0,0,w,h)
   const cx=(split?51:w/2)-(l+r)*zoom/2,cy=(routed?Math.max(28,82-(t+b)*zoom/2):83-(top+bottom)*zoom/2)
   c.save();c.translate(cx,cy)
   if(routed){
     if(split){c.beginPath();c.rect(-cx,-cy,100,172);c.clip()}
     art(c,zoom)
   }
   else c.drawImage(art,-102.4*zoom,-54*zoom,204.8*zoom,204.8*zoom)
   const x=focus.x*zoom,y=focus.z*zoom
   trackFlight(c,trail,aim,zoom)
   if(target){
     c.beginPath();c.moveTo(ball.x*zoom,ball.z*zoom);c.lineTo(x,y)
     c.setLineDash([4,4])
     for(const [color,width] of [['#16322699',3],['#fffdee',1.5]]){
       c.strokeStyle=color;c.lineWidth=width;c.stroke()
     }
     c.setLineDash([])
     c.save();c.translate(x,y);c.rotate(aim)
     const r=Math.max(routed?5:8,spread*zoom)
     c.beginPath();c.ellipse(0,0,r*.68,r,0,0,Math.PI*2)
     c.fillStyle='#fff97350';c.fill()
     c.lineWidth=3.4;c.strokeStyle='#163f32';c.stroke()
     c.lineWidth=1.8;c.strokeStyle='#fff66b';c.stroke()
     c.restore()
   }
   // The base of the flag is the cup, even when the aim is dead centre.
   c.beginPath();c.moveTo(0,0);c.lineTo(0,-24)
   c.lineWidth=3.2;c.strokeStyle='#173b32';c.stroke()
   c.lineWidth=1.5;c.strokeStyle='white';c.stroke()
   c.beginPath();c.moveTo(0,-25);c.lineTo(15,-20);c.lineTo(0,-15);c.closePath()
   c.fillStyle='#ef4931';c.fill();c.lineWidth=1;c.stroke()
   function dot(a,b,r,fill){
     c.beginPath();c.arc(a,b,r,0,7);c.fillStyle=fill;c.fill()
     c.lineWidth=1.4;c.strokeStyle='#163b30';c.stroke()
   }
   dot(0,0,2.6,'#fff')
   if(outlook){
     const scaled=q=>({x:q.x*zoom,y:q.z*zoom})
     traceOutlook(c,outlook,{x,y},scaled(outlook.carry),scaled(outlook.end))
   }
   if(target)dot(x,y,2.8,'#fff66b')
   dot(ball.x*zoom,ball.z*zoom,3.6,'white')
   if(options)for(const [q,letter,color] of [[options.layup,'L','#d6f0bd'],[options.attack,'A','#ffcf56']]){
     if(!q)continue
     const x=q.x*zoom,y=q.z*zoom
     dot(x,y,7,color)
     c.save();c.textAlign='center';c.textBaseline='middle'
     c.font='800 9px '+labelFace;c.fillStyle='#102724';c.fillText(letter,x,y+.7);c.restore()
   }
   c.restore()
   // A separate magnifier prevents long tee shots reducing the true
   // dispersion ellipse to a dot. Both views use the same hazards.
   if(split){
     const scale=1.65,ox=155,oy=81
     c.save()
     c.beginPath();c.arc(ox,oy,52,0,Math.PI*2);c.clip()
     c.fillStyle='#19321f';c.fillRect(ox-52,oy-52,104,104)
     c.translate(ox,oy);c.scale(scale,scale)
     c.translate(-focus.x,-focus.z);art(c,1)
     if(trail.length>1){
       c.save();c.scale(1/scale,1/scale)
       trackFlight(c,trail,aim,scale)
       c.restore()
     }
     dot(0,0,1.8,'#fff')
     if(target){
       c.save();c.translate(focus.x,focus.z);c.rotate(aim)
       const radius=Math.max(2,spread)
       c.beginPath();c.ellipse(0,0,radius*.68,radius,0,0,Math.PI*2)
       c.fillStyle='#fff97350';c.fill()
       c.lineWidth=2.1;c.strokeStyle='#163f32';c.stroke()
       c.lineWidth=1;c.strokeStyle='#fff66b';c.stroke()
       c.restore()
       if(outlook){
         const map=q=>({x:q.x,y:q.z})
         traceOutlook(c,outlook,map(focus),map(outlook.carry),map(outlook.end),.7)
       }
       dot(focus.x,focus.z,1.6,'#fff66b')
     }else dot(focus.x,focus.z,2,'#fff')
     c.restore()
     c.beginPath();c.arc(ox,oy,52,0,Math.PI*2)
     c.strokeStyle='#f8f5deaa';c.lineWidth=1;c.stroke()
     const now=out(focus.x,focus.z)?'Out of bounds':routedLie(focus.x,focus.z)
     c.save();c.textAlign='center';c.fillStyle='#fffef3'
     c.font='600 12px '+labelFace
     c.fillText(target?(outlook?.risk?outlook.risk+' risk':outlook?.result||now):'Tracking',ox,150)
     c.restore()
   }
   const yards=zoom>=4?5:zoom>=2?10:zoom>=1?20:zoom>=.45?50:100
   const end=11+yards*zoom
   c.font='600 10px '+labelFace
   const label=yards+' yd',width=end+7+Math.ceil(c.measureText(label).width)
   if(!split&&x+cx<w/2)c.translate(w-width-10,0)
   c.fillStyle='#072c34ba' 
   c.beginPath();c.roundRect(5,148,width,19,3);c.fill()
   c.shadowColor='#0b2927';c.shadowBlur=4
   c.strokeStyle='#fffef3';c.lineWidth=1.3
   c.beginPath();c.moveTo(11,157);c.lineTo(11,161);c.lineTo(end,161);c.lineTo(end,157);c.stroke()
   c.fillStyle='#fffef3';c.fillText(label,end+6,162)
   c.shadowBlur=0
 }
}
