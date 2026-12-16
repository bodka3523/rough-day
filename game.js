import {quickDispersion} from "./quick-three.js"
import {islandDropOption} from './drop-zone.js'
import {gradeDaylight,dayRig} from './natural-light.js'
import {readCheckpoint,saveCheckpoint} from './hole-checkpoint.js'
import {mouth,carryIntoCup} from './cup-physics.js'
import {cutCup} from './green-cup.js'
import {readIslandTreeAtlas} from './trees.js'
import {courseDaylight} from './broadcast-daylight.js'
import {goodShot,scoreReaction} from './crowd-performance.js'
import {greenRead,slopeSamples} from './green-read.js'
import {breeze,windRead} from './breeze.js'
import {flyover} from './flyover.js'
import {installClubPicker} from './club-picker.js'
import {hole,island17} from './holes.js'
import {out,targetFor} from './routing.js'
import {recommend,landing,shortNames as clubNames} from './bag.js'
import {soundboard} from './sound.js'
import {courseDetails} from './course-details.js'
import {shoreDetails} from './shore-details.js'
import {windFlag} from './flag.js'
import {golfBall} from './golf-ball.js'
import {yardageMap} from './yardage.js'
import {shotOutlook,traceOutlook} from './shot-outlook.js'
import {attachApproachStrategy} from './approach-strategy.js'
import {Footwork} from './footwork.js'
import {impacts} from './impacts.js'
import {lake} from './lake.js'
import {pitchMark,flagShadow,stance,grain,turf,landscaping,wear,guide} from './terrain.js'
import {resistance,access,halfWidth,pathRelief} from './course.js'
import {formatPower,Meter,drawMeter,applyStrike} from './meter.js'
import {drawBroadcastTrace} from './broadcast-trace.js'
import * as T from './three.module.js'
import {v,mesh,golfer,addressFor} from './golfer.js'
import {clubs,radius,lie,height,plan,groundStep,groundTick,greenRelease} from './course.js'
// menu.js starts the selected hole through a lazy import. It has completed
// evaluation before this hook runs, so there is no cyclic top-level await.
const {finishHole,renderRecovery,isQuickThree}=await import('./menu.js')
const $=id=>document.getElementById(id),scene=new T.Scene(),cam=new T.PerspectiveCamera(43,1,.015,650)
const audio=soundboard($('sound'))
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
const touchdown=new T.Vector3()
const islandTreeAtlas=island17?readIslandTreeAtlas():null
const renderer=new T.WebGLRenderer({antialias:true})
gradeDaylight(renderer)
document.body.append(renderer.domElement)
let pausedRender=false
renderer.domElement.addEventListener('webglcontextlost',event=>{
 event.preventDefault()
 pausedRender=true
 renderRecovery('The course renderer stopped. Finished holes are saved.')
})
renderer.domElement.addEventListener('webglcontextrestored',()=>{
 // The terrain's one-time shadow bake also lived in the old graphics context.
 // Reload a fresh tee automatically; don't discard an in-progress hole.
 if($('count').textContent==='0'){
   try{
     const key='roughday-render-recovery:'+location.search
     if(Date.now()-Number(sessionStorage.getItem(key))>30000){
       sessionStorage.setItem(key,String(Date.now()));location.reload()
     }
   }catch{}
 }
})
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
onresize=()=>{renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};onresize()
// Fixed daylight for every camera. Only blend the far terrain into the sky;
// even a long aerial sightline across the playable hole stays haze-free.
scene.fog=island17?new T.Fog(0xc5ddee,210,525):new T.Fog(0xc5ddee,290,635)
scene.background=new T.Color(0xc5ddee)
// Stable late-morning side light, shared by the water, sky, golfer and
// canopy. Leave exposure fixed as the camera follows the shot.
const sunlight=v(8,7,3).normalize()
// Keep visual variation stable between visits without affecting shot RNG.
let seed=hole.number*7919
const random=()=> (seed=seed*16807%2147483647)/2147483647
const reflect=island17?lake(scene,grain,sunlight):
 await (await import('./routed-scene.js')).buildRoutedScene(scene,random,sunlight)
// Separate the cooler sky fill from the warmer direct sun. Keep bounce
// restrained so fabric and contours remain legible without flat shadows.
const sun=dayRig(scene)
renderer.shadowMap.enabled=true
// The radius-aware PCF kernel softens the penumbra without a second
// shadow pass or a larger texture. Widen the local box for long finishes.
renderer.shadowMap.type=T.PCFShadowMap
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
Object.assign(sun.shadow.camera,{left:-3.7,right:3.7,top:3.7,bottom:-3.7,near:.1,far:28})
sun.shadow.bias=-.00014;sun.shadow.normalBias=.004;sun.shadow.radius=4.35
function surface(){
 const N=240,M=152,pts=new Float32Array(N*(M+1)*3),idx=new Uint32Array(N*M*6)
 const ring=Array.from({length:N},(_,i)=>{
   const t=i*Math.PI*2/N
   return [radius(t),Math.cos(t),Math.sin(t)]
 })
 let u=0,f=0
 for(let j=0;j<=M;j++)for(let i=0;i<N;i++){
   const [outer,c,s]=ring[i],r=j/M*outer,x=r*c,z=r*s,k=j*N+i,l=j*N+(i+1)%N
   pts[u++]=x;pts[u++]=height(x,z);pts[u++]=z
   if(j){idx[f++]=k-N;idx[f++]=l;idx[f++]=k;idx[f++]=l-N;idx[f++]=l;idx[f++]=k-N}
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(pts,3));g.setIndex(new T.BufferAttribute(idx,1));g.computeVertexNormals()
 const m=mesh(scene,g,0xffffff);turf(m);m.castShadow=false
}

if(island17){
 surface()
 landscaping(scene,batch,sunlight,await islandTreeAtlas)
 courseDetails(scene)
 shoreDetails(scene)
}
const divots=wear(scene,hole.yards),aimLine=guide(scene)
function batch(geo,color,n,place){
 let m=new T.InstancedMesh(geo,new T.MeshStandardMaterial({color,flatShading:true}),n)
 let o=new T.Object3D()
 for(let i=0;i<n;i++){place(o,i);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,new T.Color().setScalar(.68+Math.random()*.32))}
 scene.add(m)
}
if(island17)batch(new T.CylinderGeometry(.177,.18,1,8),0x936846,354,(o,i)=>{
 let t=i/354*Math.PI*2,r=radius(t),x=r*Math.cos(t),z=r*Math.sin(t),h=height(x,z)
 o.position.set(x,h/2-.5,z);o.scale.y=1.14+h
 if(x< -10&&Math.abs(z-access.z(x))<halfWidth+.18)o.position.y-=.16
})
if(hole.number>=16) (await import('./signature-closing.js')).closingSignature(scene)
courseDaylight(scene,renderer,sunlight,hole.yards)
let pin=new T.Group();scene.add(pin)
let cup=cutCup(scene,height,sunlight,pin)
mesh(pin,new T.CylinderGeometry(.018,.018,2.5),0xffffff,0,1.25)
const flag=windFlag(pin)
// The flag has a fixed, terrain-conforming penumbra in the turf shader.
// Reserve the small high-resolution shadow camera for the golfer.
pin.children.forEach(part=>part.castShadow=false)
flagShadow.value.set(sunlight.x/sunlight.y,sunlight.z/sunlight.y,1)
let ball=golfBall(scene),player=golfer(scene)
cup.userData.ball=ball
// One turned tee; bury more of the stem for a fairway wood. Its origin
// sits at the bottom of the ball, not the ground, so the cup never floats.
const tee=mesh(scene,new T.LatheGeometry([
 [.002,-.056],[.003,-.013],[.004,-.008],[.008,-.003],[.009,.0016],[.007,.001],[0,-.001]
].map(([r,h])=>new T.Vector2(r,h)),24),0xffda92)
let teeRise=0
const effects=impacts(scene,ball,sunlight)
let lines=new T.Group();scene.add(lines)
function line(points,color,parent=scene){
 let l=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color,transparent:true,opacity:.75}));parent.add(l);return l
}
let dots=[]
const gridExtent=island17?18:Math.ceil(1.14*Math.max(...hole.green.slice(0,2)))
const fallLines=slopeSamples(gridExtent,height,lie)
const samples=5*(gridExtent+1)
for(let j=-gridExtent;j<=gridExtent;j++)for(let axis of [0,1]){
 let pts=[]
 const segment=()=>{
   if(pts.length>1)line(pts,0xedffce,lines).userData.coarse=j%2===0
   pts=[]
 }
 for(let k=-samples;k<=samples;k++){
 let x=axis?j:k/5,z=axis?k/5:j
 if(lie(x,z)!=='Green'){if(pts.length)segment();continue}
 let h=height(x,z);pts.push(v(x,h+.016,z))
 if(axis&&k%5===0)dots.push([x,z,h-height(x+.1,z),h-height(x,z+.1)])
 }
 segment()
}
let flow=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(new Float32Array(dots.length*3),3)),new T.PointsMaterial({color:0x153c32,size:.069}));lines.add(flow)
let ring=line(Array.from({length:81},()=>v()),0xfffc83)
let p,strokes,aim,wind,phase,time,shot,view,read,preview,base,penalties
let club=$('club'), meter, lastPress=-Infinity, trace=[], landedAt=0
const ctx=$('overlay').getContext('2d')
const active=()=>phase==='ready'&&meter.stage!=='ready'
let aimDistance, maxRange, aimPoint
const minRange=.05, maxTarget=clubs.Driver+15
function units(d){
 if(putting()||d<1)return (3*d).toFixed(d<1?2:1)+' ft'
 return Number(d.toFixed(2))+' yd'
}
function moveRange(sign,fast=false){
 const distance=aimDistance+sign*.00001
 const step=distance>35?1:distance>maxRange+.5?.5:putting()?(distance<1?1/36:1/12):distance<5?.1:.5
 aimDistance=T.MathUtils.clamp(aimDistance+sign*step*(fast?5:1),minRange,maxTarget)
}
for(const [name,carry] of Object.entries(clubs)){
 const range=name==='Putter'?carry*3+' ft':carry+' yd'
 club.add(new Option(name+' · '+range,name))
}
const ground=()=>lie(p.x,p.z),dist=()=>Math.hypot(p.x,p.z),putting=()=>club.value==='Putter'
const feet=new Footwork()
let cameraAimPoint=null,cameraAim=0,cameraPace=0,aimView=false,aimBlend=0,aimExit=null
const previousCameraTarget=new T.Vector3()
let crossed=false,arrival='',dropOffered=false
const waterChoice=islandDropOption(island17,$('notice'),zone=>{
 if(!dropOffered||phase!=='ready'||active()||!waterChoice.eligible(p))return
 // Water has already been counted. This changes position, not score.
 if(zone)p={...zone}
 ready((zone?'Drop zone · Rough':'Staying here')+' · Playing shot '+(strokes+1))
 $('hit').focus({preventScroll:true})
})
function waterReplayLabel(){return 'Water · +1 already counted · Shot '+(strokes+1)}
function showStrokes(){
 $('count').textContent=strokes
 $('strokeLabel').textContent=strokes===1?'Stroke':'Strokes'
}
const golferName=$('golferName')
try{golferName.value=localStorage.getItem('golferName')||golferName.defaultValue}catch{}
golferName.onfocus=()=>{golferName.defaultValue=golferName.value;golferName.select()}
golferName.onblur=()=>{
 golferName.value=golferName.value.trim()||golferName.defaultValue
 try{localStorage.setItem('golferName',golferName.value)}catch{}
}
golferName.onkeydown=e=>{
 e.stopPropagation()
 if(e.key==='Escape')golferName.value=golferName.defaultValue
 if(e.key==='Escape'||e.key==='Enter')golferName.blur()
}
let intro
function skipIntro(){
 if(!intro)return
 intro.close();intro=null
 phase='ready';time=0
 controls();drawMap()
}
function checkpoint(message,{spot=p,offer=dropOffered,done=false}={}){
 const {x,z}=spot
 saveCheckpoint(strokes?{number:hole.number,x,z,lie:lie(x,z),strokes,penalties,crossed,done,message,dropOffered:offer}:null)
}
function restart(){startHole(null)}
function startHole(saved){
 skipIntro()
 audio.clear()
 pitchMark.set(100,100,0,1)
 crossed=false;divots.clear();effects.clear()
 wind=breeze(hole.number)
 $('wind').innerHTML='<i style="transform:rotate('+Math.atan2(wind.x,-wind.z)+'rad)">↑</i>'+Math.hypot(wind.x,wind.z).toFixed(1)+' mph'
 $('done').hidden=true
 p=saved?{x:saved.x,z:saved.z}:{x:0,z:hole.yards}
 strokes=saved?.strokes??0;penalties=saved?.penalties??0;crossed=saved?.crossed??false
 ready(saved?.dropOffered?waterReplayLabel():saved?'Resumed last settled shot'+(saved.message?' · '+saved.message:''):'',!!saved,!!(saved?.dropOffered&&!saved.done&&saved.penalties>0))
 if(saved?.done){
   phase='done';ball.visible=false;$('notice').textContent=''
   finishHole(strokes)
 }
}
function ready(message,alreadySaved=false,water=false){
 dropOffered=water&&waterChoice.eligible(p)
 if(!alreadySaved)checkpoint(message)
 audio.conditions(wind,ground())
 phase='ready';time=0;read=null;view=0;$('skip').hidden=true
 const lieHere=ground()
 // Rough Day house rule: only the putter is available on the green.
 for(const option of club.options)option.disabled=lieHere==='Green'&&option.value!=='Putter'
 // On 17, pick recovery clubs by remaining distance in grass or sand.
 // Preserve the established island tee and other short-game defaults.
 club.value=lieHere==='Green'?'Putter':
   island17&&lieHere==='Tee'?'9 Iron':
   island17&&!['Rough','Deep rough','Deep Rough','Bunker'].includes(lieHere)?'Sand wedge':
   recommend(dist(),lieHere)
 // Long holes open on a reachable fairway target, not on a pin well
 // beyond the selected club. Calculate the budget from the current lie.
 const carry=rangeOf(forecast(0,0,1,false,0))
 const [x,z]=island17||putting()?[0,0]:targetFor(p,carry)
 aim=Math.atan2(x-p.x,p.z-z)
 feet.reset(aim);cameraAimPoint=null;aimView=false;aimBlend=0;aimExit=null
 const distance=Math.hypot(x-p.x,p.z-z)
 aimDistance=Math.max(minRange,island17||putting()?distance:Math.min(distance,carry))
 trace=[];landedAt=0
 $('notice').textContent=message
 ball.rotation.set(0,-aim,0)
 ball.visible=true;player.root.visible=true
 refresh()
}
function forecast(e=0,s=0,power=meter.power,actualWind=false,heading=aim){return plan(club.value,power,heading,actualWind?wind:{x:0,z:0},ground(),e,s)}
function rangeOf(f){
 // v² = 2 * 1.05 * d at putter impact. Ignore slope and break, but
 // use the starting surface's actual drag for the level pace estimate.
 return putting()?1.05*f.d/resistance(ground()):Math.hypot(f.dx,f.dz)
}
function targetPower(){
 maxRange=rangeOf(forecast(0,0,1))
 if(aimDistance>=maxRange)return 1
 let lo=0,hi=1
 for(let i=0;i<26;i++){
   const mid=(lo+hi)/2
   if(rangeOf(forecast(0,0,mid))<aimDistance)lo=mid
   else hi=mid
 }
 return hi
}
function pose(t){
 sun.shadow.needsUpdate=true
 const heading=feet.heading
 player.root.rotation.y=-heading
 player.root.position.copy(base).addScaledVector(v(Math.cos(heading),0,Math.sin(heading)),-.78)
 const address=addressFor(club.value,aimDistance)
 address.teeRise=teeRise
 address.lie=lie(base.x,base.z)
 address.distance=aimDistance
 player.pose(t,putting(),s=>{
   const angle=feet.feet[s<0?0:1]
   const foot=v(address.closer-.78,0,s*address.width+address.offset).applyAxisAngle(v(0,1,0),-angle).add(base)
   return height(foot.x,foot.z)-base.y
 },meter.power,club.value,feet,address)
 for(const {shoe,s} of player.limbs){
   const center=v(-.14,0,0).applyQuaternion(shoe.quaternion).add(shoe.position)
   center.applyQuaternion(player.root.quaternion).add(player.root.position)
   const i=s<0?0:2
   stance.setComponent(i,center.x);stance.setComponent(i+1,center.z)
 }
}
const distanceLabel=$('distance'),riseLabel=$('rise')
function updateReadout(){
 const yards=phase==='done'?0:dist(),y=height(p.x,p.z)
 const distance=yards>30?yards.toFixed(0)+' yd':(yards*3).toFixed(yards<1?2:1)+' ft'
 const rise=Math.abs(y)<.005?'Level':(y>0?'↓ ':'↑ ')+Math.abs(y*36).toFixed(1)+' in'
 if(distanceLabel.textContent!==distance)distanceLabel.textContent=distance
 if(riseLabel.textContent!==rise)riseLabel.textContent=rise
}
function refresh(){
 let h=height(p.x,p.z)
 base=v(p.x,h,p.z);meter=new Meter(putting(),targetPower(),ground(),club.value)
 teeRise=ground()!=='Tee'?0:club.value==='Driver'?.043:club.value.endsWith(' Wood')?.016:0
 tee.visible=teeRise>0
 tee.position.set(p.x,h+teeRise,p.z)
 ball.position.copy(tee.position).y+=.026
 $('yards').textContent=units(aimDistance)
 $('limit').textContent=aimDistance>maxRange+.00001?'Out of range · Max '+units(maxRange):''
 pose(0)
 aimLine.show(p,aim,putting())
 sun.target.position.copy(base);sun.position.copy(base).addScaledVector(sunlight,12)
 pin.visible=!putting();flagShadow.value.z=pin.visible?1:0;ring.visible=false
 showStrokes()
 $('lie').textContent=ground()
 $('name').textContent=clubNames[club.value]
 $('type').textContent=putting()?'Putt':aimDistance<20?'Chip':aimDistance<35?'Pitch':'Full'
 updateReadout()
 let deg=(aim-Math.atan2(-p.x,p.z))*180/Math.PI
 $('angle').textContent=(((deg+180)%360+360)%360-180).toFixed(1)+'°'
 controls()
 estimate()
}
let outlook=null
function estimate(){
 preview=forecast()
 outlook=phase==='ready'&&!active()&&!dropOffered?shotOutlook(p,club.value,meter.power,aim,wind):null
 const scale=putting()?rangeOf(preview)/preview.d:1
 const tx=p.x+preview.dx*scale,tz=p.z+preview.dz*scale
 aimPoint=v(tx,lie(tx,tz)==='Water'?-.82:height(tx,tz)+.012,tz)
 for(let i=0;i<=80;i++){
 let a=i*Math.PI/40,f=forecast(Math.sin(a),Math.cos(a)),x=p.x+f.dx,z=p.z+f.dz
 ring.geometry.attributes.position.setXYZ(i,x,lie(x,z)==='Water'?-.78:height(x,z)+.07,z)
 }
 ring.geometry.attributes.position.needsUpdate=true;ring.frustumCulled=false
 $('strength').textContent=formatPower(meter.power)
 $('legend').textContent=putting()?'Putting line':outlook?'○ Carry  ● Roll':'Landing zone'
 $('metric').textContent=putting()?'Flat pace':'No-wind carry'
 $('estimate').textContent=units(rangeOf(preview))
 if(!putting())$('drift').textContent=windRead(preview,wind,aim)
 drawMap()
}
const paintMap=yardageMap($('map'))
const showApproach=attachApproachStrategy($('chart'),distance=>{
 if(aimView&&!dropOffered)change(()=>aimDistance=distance)()
})
let lastMap=-Infinity
function drawMap(tracking=false){
 const now=performance.now()
 if(tracking&&now-lastMap<36)return
 lastMap=now
 const show=hole.number===9&&phase==='ready'&&aimView&&!active()&&!dropOffered
 const guide=phase==='ready'&&!active()&&!dropOffered?outlook:null
 const options=showApproach(p,aim,maxRange,strokes,show?ground():null,show,preview.spread,guide,aimDistance,club.value,wind)
 paintMap(ball.position,phase==='ready'?aimPoint:null,aim,preview.d*preview.spread,trace,options,guide)
}
function controls(){
 const busy=phase!=='ready'
 club.disabled=$('grid').disabled=$('left').disabled=$('right').disabled=$('aimView').disabled=busy||active()
 $('aimView').setAttribute('aria-pressed',String(aimView))
 $('aimViewLabel').firstChild.nodeValue=aimView?'Address ':'Aim view '
 syncClubPicker()
 $('near').disabled=busy||active()||aimDistance<=minRange
 $('far').disabled=busy||active()||aimDistance>=maxTarget
 $('limit').hidden=busy
 $('driftRead').hidden=busy||putting()
 $('hit').disabled=busy||dropOffered
 $('cue').textContent=busy?meter.stage:dropOffered?'Choose relief':({ready:'Start',power:'Lock power',strike:'Strike'})[meter.stage]
 $('powerLabel').textContent=meter.stage==='ready'?'Suggested':meter.stage==='power'?'Power':'Locked'
 $('cancel').hidden=!active()
 waterChoice.show(dropOffered&&!busy&&!active())
 $('dial').style.strokeDasharray=(meter.position(meter.power)*100)+' 100'
 $('legend').textContent=busy?'Shot tracker':putting()?'Putting line':outlook&&!active()?'○ Carry  ● Roll':'Landing zone'
}
function cancel(message){
 if(!active())return
 if(dropOffered)message=waterReplayLabel()
 $('notice').textContent=message
 refresh()
}
function press(){
 const now=performance.now()
 if(phase!=='ready'||dropOffered||now-lastPress<160)return
 if(meter.expired(now)){cancel('Timed out · Start again');return}
 audio.unlock()
 lastPress=now
 $('notice').textContent=''
 if(aimView||aimBlend>0){
   // Return from the last rendered view, even if Start interrupted the
   // outbound camera move or Aim was opened over a different C camera.
   if(!reducedMotion.matches)
     aimExit={eye:cam.position.clone(),target:previousCameraTarget.clone(),fov:cam.fov,t:0}
   aimView=false;aimBlend=0;view=0
   drawMap()
 }
 if(meter.press(now)){
   dropOffered=false
   // Finish the visual address before the first takeaway frame. The
   // player has already been settling faster during the power/strike taps.
   // Never hold a timed stroke waiting for footwork or change its aim.
   feet.reset(aim)
   phase='swing';time=0;view=view===2?0:view;lines.visible=ring.visible=false
   const [angleSample,spreadSample]=isQuickThree?quickDispersion(hole.number,strokes):[Math.random(),Math.random()]
   let a=angleSample*Math.PI*2,r=Math.sqrt(spreadSample)
   // A clean airborne strike clusters inside the displayed envelope.
   // Preserve the full lie penalty and never steer towards the hole.
   if(!putting())r*=.65+.35*Math.min(1,Math.abs(meter.error)*4)
   shot=forecast(r*Math.sin(a),r*Math.cos(a),meter.power,true)
   shot.tempo=putting()?1:1+.65*(1-T.MathUtils.smoothstep(meter.power,0,.78))
   $('type').textContent=putting()?'Putt':shot.d<20?'Chip':meter.power<.78?'Pitch':'Full'
   const timingLabel=applyStrike(shot,meter,wind)
   $('notice').textContent=meter.stage+timingLabel+' · '+formatPower(meter.power)
   drawMap()
 }else if(meter.stage==='strike')estimate()
 controls()
}
function replay(reason){
 strokes++;penalties++
 p={x:base.x,z:base.z}
 ready(reason+' · +1 penalty stroke · Replay from previous spot')
}
let sandTouched=false
function land(){
 let g=ground()
 // A shot can fly, bounce or roll back in. Check the entire ball only
 // when it stops, or when water ends play outside the stake line.
 if(!island17&&(phase!=='flight'||g==='Water')&&out(p.x,p.z)){
   replay('Out of bounds · White stakes');return
 }
 if(g==='Water'){
   // The splash is only presentation. Save the legal replay position,
   // not the ball in the lake, with the penalty and pending choice intact.
   strokes++;penalties++
   const offer=waterChoice.eligible(base)
   arrival=offer?waterReplayLabel():'Water · +1 penalty stroke · Replay from previous spot'
   checkpoint(arrival,{spot:base,offer})
 }
 audio.conditions(wind,g)
 if(phase==='flight'){
   touchdown.set(p.x,height(p.x,p.z)+.026,p.z)
   if(p.x*p.x+p.z*p.z<mouth*mouth){
     // Carry can end over the opening. No turf bounce or pitch mark
     // here. Continue on the incoming tangent until the rim or liner.
     landedAt=time
     carryIntoCup(p,shot,base.y+teeRise-height(p.x,p.z))
     phase='cup'
     return
   }
   audio.play(g,.52+.48*Math.min(1,shot.d/90))
 }else if(g==='Water')audio.play('Water')
 // Use the tangent of the curved flight at f=1, or the current roll velocity.
 if(phase==='flight'&&g==='Green'&&shot.d>25){
   const x=shot.dx+shot.curveX,z=shot.dz+shot.curveZ,len=Math.hypot(x,z)||1
   pitchMark.set(p.x,p.z,x/len,z/len)
 }
 if(phase==='flight'){
   // The end tangent of the ballistic arc, in yards/sec, not club distance.
   const dx=shot.dx+shot.curveX,dz=shot.dz+shot.curveZ
   sandTouched=g==='Bunker'
   const down=sandTouched?5.36*shot.time+(base.y+teeRise-height(p.x,p.z))/shot.time:0
   effects.land(g,p,dx,dz,shot.d,sandTouched?Math.hypot(dx/shot.time,dz/shot.time,down):0)
 }
 if(g==='Water'){
   if(phase!=='flight')effects.land(g,p,p.u,p.w,0)
   landedAt=time;phase='splash';ball.visible=false;ball.position.set(p.x,-.93,p.z)
   showStrokes();return
 }
 if(phase==='flight'){
 landedAt=time
 const legacy=island17&&['9 Iron','Pitching wedge','Sand wedge'].includes(club.value)
 const {speed,vertical}=legacy?{
   speed:g==='Bunker'?.35:g==='Rough'?1.6:shot.soft?1.48:2.72,
   vertical:g==='Bunker'?.24:shot.soft?.68:1.46
 }:landing(shot,g)
 // On a mishit the bounce follows the curved approach, with less energy.
 const run=speed*(shot.runFactor??1)*(g==='Green'?greenRelease(club.value,shot):1)
 const length=shot.runLength??shot.d
 p.u=(shot.dx+(shot.runX??0))/length*run
 p.w=(shot.dz+(shot.runZ??0))/length*run
 p.h=0;p.v=vertical*(shot.hopFactor??1);phase='bounce'
 }else{
   let message=''
   if(g==='Bank'){
     // Scenery (including the flower islet) is out of play. Only penalize
     // once the ball settles: a roll into the lake is handled above.
     replay('Out of play')
     return
   }
   if(goodShot({start:base,end:p,from:lie(base.x,base.z),to:g,putt:putting(),carry:shot.d,timing:meter.error}))
     audio.react?.('great')
   if(g==='Walkway'){
     p=pathRelief(p.x,p.z)
     message='Free relief · Moved off the access path'
     if(p.x<access.start){ready(message);return}
   }
   // Commit the stopped ball once. Reload skips the optional sand and
   // crossing shots; neither can change the lie, relief or stroke count.
   shot.crossing=island17&&!crossed&&p.z<60
   if(shot.crossing)crossed=true
   arrival=message
   checkpoint(arrival)
   if(g==='Bunker'&&landedAt&&time-landedAt<.38){
     phase='settling';ball.position.set(p.x,height(p.x,p.z)+.026,p.z);return
   }
   showArrival()
 }
}
function showArrival(){
 if(!shot.crossing){ready(arrival,true);return}
 phase='crossing';time=0;trace=[]
 player.root.visible=false;$('skip').hidden=false
 $('notice').textContent='Crossing to the island'
}
function onBounce(g,vertical){
 if(g==='Bunker'){
   effects.sandBounce(p,sandTouched)
   sandTouched=true
 }
 if(vertical<-.85)audio.play(g,Math.min(.42,-vertical*.21))
}
function update(dt){
 if(phase==='flyover'){
   time+=dt
   if(time>=intro.duration||reducedMotion.matches)skipIntro()
   return
 }
 if(phase==='ready'&&feet.advance(aim,dt,reducedMotion.matches,active()))pose(0)
 // Speed up only the shorter stroke. Flight and roll run in real seconds.
 time+=phase==='swing'?dt*shot.tempo:dt
 if(phase==='ready'||phase==='done')return
 if(phase==='settling'){if(time-landedAt>=.38)showArrival();return}
 if(phase==='splash'){
   if(time-landedAt>=.7){
     // Water was charged at splashdown. Return to the original lie,
     // including on 17, without charging again or skipping the crossing.
     p={x:base.x,z:base.z}
     ready(arrival,true,true)
   }
   return
 }
 if(phase==='crossing'){if(time>=2.4)ready(arrival,true);return}
 const poseTime=phase==='swing'?Math.min(time,1.22):1.22+(time-1.22)*shot.tempo
 // All body/grip tracks are held after their last 2.16 s key. Don't
 // rebuild skin and inverse kinematics throughout the remaining flight.
 if(!shot.finishPosed){
   pose(Math.min(2.16,poseTime))
   shot.finishPosed=poseTime>=2.16
 }else if((p.x-base.x)**2+(p.z-base.z)**2<64){
   sun.shadow.needsUpdate=true // the ball can still move through the local shadow box
 }
 if(phase==='swing'){
 if(time<1.22){
   // Trim only the air movement to fit the frame; the strike below always
   // starts on actual club contact, even if a frame is delayed.
   const remaining=(1.22-time)/shot.tempo
   if(!putting()&&remaining<=.136&&remaining+dt>.136){
     audio.play('downswing',meter.power,.136-remaining)
   }
   return
 }
 aimLine.group.visible=false
 // Compare the newest scar, not the count: the divot pool caps at 12.
 const previousCut=divots.fresh.at(-1)
 tee.visible=false
 if(!teeRise)divots.strike(p,aim,club.value,meter.power)
 // If a frame skipped the lead-in, start directly at the attack.
 if(!shot.ironStarted)audio.play(club.value,.42+.58*Math.sqrt(meter.power))
 sandTouched=ground()==='Bunker'
 if(sandTouched&&!putting()){
   audio.play('sandStrike',.55+.45*Math.sqrt(meter.power))
   effects.sandStrike(p,aim,meter.power)
 }
 else if(divots.fresh.at(-1)!==previousCut){
   audio.play('divot',meter.power)
   effects.divot?.(p,aim,meter.power)
 }
 time=1.22;strokes++;showStrokes();p.rim=0
 if(putting()){
 phase='roll';let speed=Math.sqrt(2.1*shot.d)
 p.u=speed*shot.dx/shot.d;p.w=speed*shot.dz/shot.d
 }else {
   phase='flight';trace=[Object.assign(ball.position.clone(),{at:time})]
   audio.conditions(wind,'Flight')
 }
 return
 }
 if(phase==='flight'){
 let f=Math.min(1,(time-1.22)/shot.time)
 p.x=base.x+shot.dx*f-shot.curveX*f*(1-f)
 p.z=base.z+shot.dz*f-shot.curveZ*f*(1-f)
 let end=lie(base.x+shot.dx,base.z+shot.dz)==='Water'?-.91:height(base.x+shot.dx,base.z+shot.dz)
 ball.position.set(p.x,.026+(base.y+teeRise)*(1-f)+end*f+5.36*shot.time**2*f*(1-f),p.z)
 trace.push(Object.assign(ball.position.clone(),{at:time}))
 if(f===1)land()
 }else{
 shot.groundTime=(shot.groundTime||0)+dt
 while(shot.groundTime+1e-12>=groundTick){
   shot.groundTime-=groundTick
   if(phase==='roll'&&!sandTouched&&ground()==='Bunker'){
     sandTouched=true
     effects.sandRoll(p)
   }
   const next=groundStep(p,phase,onBounce)
   if(p.rim&&!shot.rimHeard){
     // The short putter click marks a lip strike. Reserve the liner
     // recording and gallery reaction for confirmed capture only.
     audio.play('Putter',Math.min(.48,.10+.16*p.rim))
     shot.rimHeard=true
   }
   if(next==='Captured'){
     checkpoint('',{done:true})
     ball.position.set(p.x,height(p.x,p.z)+.026+p.h,p.z)
     audio.play('Cup')
     audio.react?.(scoreReaction(strokes,hole.par))
     phase='done';trace=[];$('notice').textContent='';ball.visible=false
     finishHole(strokes);return
   }
   if(next==='Stopped'||next==='Water'){land();return}
   phase=next
 }
 const priorX=ball.position.x,priorZ=ball.position.z
 ball.position.set(p.x,height(p.x,p.z)+.026+(p.h||0),p.z)
 if(phase==='roll'||phase==='cup')ball.rollFrom(priorX,priorZ)
 }
 drawMap(true)
}
function camera(dt){
 let heading=feet.heading,fov=43
 const paceTarget=aimDistance
 const desiredAimBlend=aimView&&phase==='ready'?1:0
 aimBlend=reducedMotion.matches?desiredAimBlend:
   T.MathUtils.clamp(aimBlend+dt*(desiredAimBlend?2.45:-3.3),0,1)
 if((view!==2&&!aimBlend)||!cameraAimPoint||reducedMotion.matches){
   if(cameraAimPoint)cameraAimPoint.copy(aimPoint)
   else cameraAimPoint=aimPoint.clone()
   cameraAim=aim;cameraPace=paceTarget
 }else{
   // Ease just the framing; the target marker, shot and read stay exact.
   const alpha=1-Math.exp(-dt*14)
   cameraAimPoint.lerp(aimPoint,alpha)
   cameraAim+=(aim-cameraAim)*alpha
   cameraPace+=(paceTarget-cameraPace)*alpha
 }
 let front=v(Math.sin(heading),0,-Math.cos(heading)),across=v(Math.cos(heading),0,Math.sin(heading))
 let eye=base.clone(),target=base.clone(),elapsed=time-1.22
 const shortLandscape=innerWidth>=460&&innerWidth<=720&&innerHeight<=420
 if(view===2&&(shortLandscape||(innerWidth<=510&&innerHeight>=innerWidth))&&putting()&&lie(base.x,base.z)==='Green'){
   // Allow for the side map in landscape and the stacked portrait rails.
   // Frame the ball, cup and selected target *between* the HUD rows.
   // Use the selected pace so the camera cannot pump during the meter.
   const pace=Math.min(cameraPace,maxRange)
   const x=base.x+Math.sin(cameraAim)*pace,z=base.z-Math.cos(cameraAim)*pace
   const left=Math.min(0,base.x,x),right=Math.max(0,base.x,x)
   const top=Math.min(0,base.z,z),bottom=Math.max(0,base.z,z)
   const w=innerWidth-(shortLandscape?304:96)
   const h=Math.max(shortLandscape?75:90,innerHeight-(shortLandscape?248:440))
   const scale=Math.max((right-left)/w,(bottom-top)/h)
   const lens=innerHeight/(2*Math.tan(fov*Math.PI/360))
   const boom=Math.max(6,scale*lens)
   target.x=(left+right)/2
   target.z=(top+bottom)/2+(shortLandscape?0:36)*boom/lens
   eye.copy(target);eye.y+=boom;eye.z+=.01
 }else if(view===2&&!island17){
   // Frame both the lie and the aimed carry on the overhead camera.
   // Fit their extents to the actual viewport, including portrait screens.
   target.lerp(cameraAimPoint,.5)
   const span=Math.max(Math.abs(base.x-cameraAimPoint.x)/cam.aspect,Math.abs(base.z-cameraAimPoint.z))
   eye.copy(target);eye.y+=Math.max(6,span*1.7);eye.z+=.01
 }else if(view===2){if(base.z>60){
   const offset=Math.hypot(cameraAimPoint.x,cameraAimPoint.z)
   eye.set(0,Math.max(48,offset*2.95),.01);target.set(0,0,0)
 }else{eye.y+=Math.max(6,Math.max(dist(),cameraPace)*2.95);eye.z+=.01}}
 else if(view===1&&putting()&&lie(base.x,base.z)==='Green'){
   // A fixed side-on axis keeps the cup visible while the player reads
   // the break. Leave the right third clear for the power arc and HUD.
   const span=Math.hypot(base.x,base.z)
   const line=v(-base.x,0,-base.z).normalize()
   const side=v(-line.z,0,line.x)
   const width=2*Math.tan(fov*Math.PI/360)*cam.aspect
   const boom=Math.max(4.15,1.72/width,span/(.42*width))
   target.addScaledVector(line,span*.5+.115*width*boom)
   target.y+=(height(0,0)-base.y)*.5+.105*boom
   eye.copy(target).addScaledVector(side,boom)
   eye.y+=.23*boom
 }else if(view===1){eye.addScaledVector(across,4.15);eye.y+=1.05;target.addScaledVector(across,-.56);target.y+=.84}
 else{
 eye.addScaledVector(front,-3.85).addScaledVector(across,.39);eye.y+=1.36
 if(base.z>60){eye.y+=.38;target.y+=.17}
 target.addScaledVector(front,1.5).addScaledVector(across,-.16);target.y+=.68
 // Keep the pin in frame for the long shot from the mainland drop.
 if(putting()||(island17?base.z<30&&base.x>=access.start:Math.hypot(base.x,base.z)<30)){
 eye.y+=2.3;target.y-=.43
 if(putting()){
 let extra=base.z>60?0:Math.max(0,Math.min(15,Math.hypot(base.x,base.z))-3)
 eye.addScaledVector(front,-.5*extra);eye.y+=.43*extra
 target.addScaledVector(front,.19*extra)
 // Frame the near ball above the controls without moving the cup
 // behind the upper strip. Keep this pose through impact.
 if(shortLandscape){target.y-=.53;fov=54}
 }
 }
 if(innerWidth<=510&&innerHeight>innerWidth&&!putting()){
   // Fit a 3.1 yd stance/club width and 2 yd height between the portrait
   // HUD rails. Leave room below the ball for the feet and bottom inset.
   const lens=1/(2*Math.tan(fov*Math.PI/360))
   const ballY=Math.min(.69,1-240/innerHeight)
   const room=Math.max(.24,ballY-166/innerHeight)
   const boom=lens*Math.max(3.1/cam.aspect,2/room)
   // Centre the ball just left of the meter. Lower the horizon on short
   // phones to clear the map, retaining the higher eye for greenside shots.
   const lift=Math.max(eye.y-base.y,Math.min(.32,(ballY-196/innerHeight)/lens)*boom)
   const tilt=Math.atan(lift/boom)-Math.atan((ballY-.5)/lens)
   eye.copy(base).addScaledVector(front,-boom).addScaledVector(across,.25)
   eye.y+=lift
   target.copy(base).addScaledVector(across,.085)
   target.y+=lift-boom*Math.tan(tilt)
 }
 }
 if(aimBlend>0&&(phase==='ready'||phase==='swing')){
   const blend=T.MathUtils.smootherstep(aimBlend,0,1)
   const direction=v(Math.sin(cameraAim),0,-Math.cos(cameraAim))
   const side=v(Math.cos(cameraAim),0,Math.sin(cameraAim))
   const radius=putting()?0:preview.d*preview.spread
   const pinDistance=Math.hypot(cameraAimPoint.x,cameraAimPoint.z)
   const nearbyPin=1-T.MathUtils.smoothstep(pinDistance,12,30)
   const focus=cameraAimPoint.clone()
   // Include the nearby flag without mistaking it for the landing target.
   focus.x*=1-.25*nearbyPin;focus.z*=1-.25*nearbyPin
   let boom=Math.max(putting()?6:13,2.45*radius,1.06*pinDistance*nearbyPin)*
      Math.max(1,.84/cam.aspect)
   // Leave room for the hazard, not just the aim ellipse. Include the
   // wind-shifted landing and projected runout inside the same frame.
   if(outlook&&!putting()){
     const end=outlook.end
     const dx=end.x-aimPoint.x,dz=end.z-aimPoint.z
     focus.x+=dx*.4;focus.z+=dz*.4
     const context=Math.max(32,Math.min(64,preview.d*.32),nearbyPin*50,
       2.2*Math.hypot(dx,dz)+2.4*radius)
     boom=Math.max(boom,context*Math.max(1,.94/cam.aspect))
     // Keep the rollout marker clear of the side-by-side shot presets.
     if(shortLandscape&&innerWidth<=620&&hole.number===9&&!$('approachStrategy').hidden)
       focus.addScaledVector(side,.15*boom).addScaledVector(direction,.11*boom)
   }
   const aimEye=focus.clone().addScaledVector(direction,-.68*boom).addScaledVector(side,.22*boom)
   aimEye.y+=.83*boom
   const travel=eye.distanceTo(aimEye)
   eye.lerp(aimEye,blend)
   // Arc above the course rather than tracking through intervening turf.
   eye.y+=Math.sin(Math.PI*blend)*Math.min(23,travel*.25)
   eye.y=Math.max(eye.y,height(eye.x,eye.z)+1.1)
   target.lerp(focus,blend);fov=T.MathUtils.lerp(fov,44,blend)
 }
 let returning=0
 if(aimExit){
   const exit=aimExit
   exit.t=reducedMotion.matches?1:Math.min(1,exit.t+dt*3.6)
   const blend=T.MathUtils.smootherstep(exit.t,0,1)
   returning=1-blend
   eye.lerp(exit.eye,returning)
   eye.y=Math.max(eye.y,height(eye.x,eye.z)+1.1)
   target.lerp(exit.target,returning);fov=T.MathUtils.lerp(fov,exit.fov,returning)
   if(exit.t===1)aimExit=null
 }
 if(phase==='flight'){
 // Tilt to keep the rising ball in frame before the chase camera takes over.
 // A wedge can put the splash below the frame in under 100 ms. Ease
   // out just during launch, then rejoin the standard chase unchanged.
   if(sandTouched&&!reducedMotion.matches&&elapsed<.34){
     fov+=8*T.MathUtils.smoothstep(elapsed,0,.12)*(1-T.MathUtils.smoothstep(elapsed,.12,.34))
     target.lerp(ball.position,T.MathUtils.smoothstep(elapsed,0,.26))
   }else target.lerp(ball.position,T.MathUtils.smoothstep(elapsed,0,.18))
 }
 if(phase==='flight'&&elapsed<.34&&!reducedMotion.matches){
   const pulse=Math.sin(Math.PI*elapsed/.34)**2
   eye.addScaledVector(front,.094*pulse*Math.sqrt(meter.power))
 }
 if(shot&&['flight','bounce','roll','cup','settling','splash','done'].includes(phase)&&elapsed>.34){
 let blend=T.MathUtils.smootherstep(elapsed,.34,1.18)
 // Follow the descent into a closer, low broadcast angle. Linger on
 // the first bounce, then pick up the rolling ball without pausing play.
 const remaining=phase==='flight'?Math.max(0,shot.time-elapsed):0
 const close=putting()||reducedMotion.matches?0:
   T.MathUtils.smoothstep(shot.d,4,22)*(1-T.MathUtils.smootherstep(remaining,0,1.18))
 const focus=ball.position.clone()
 if(landedAt&&phase!=='splash'){
   const hold=close*(1-T.MathUtils.smootherstep(time-landedAt,.18,1.16))
   focus.lerp(touchdown,hold*.84)
 }
 let follow=focus.clone().addScaledVector(front,-(putting()?2.35:5-2.14*close))
 if(!putting()){
   // Ease out of the wide orbit over the descent, before the last
   // few yards. Using height alone made the camera dive at the cup.
   const flight=phase==='flight'?Math.min(1,elapsed/shot.time):1
   const wide=Math.min(1,shot.d/65)*T.MathUtils.smoothstep(flight,0,.27)
     *(1-T.MathUtils.smootherstep(flight,.60,1))
   // Keep the island in frame behind the ball. A short trailing boom
   // avoids throwing the ball 48 yards away at the top of the arc.
   const offset=reducedMotion.matches?6:10
   follow.addScaledVector(front,-19*wide).addScaledVector(across,offset*wide+.46*close)
   follow.y+=10*wide
   if(!reducedMotion.matches)fov-=8*wide*blend
   // Track ground height during the bounce instead of bobbing with
   // the ball. Keep the tilt continuous as the shot returns to turf.
   if(phase==='bounce')follow.y=ball.position.y-(p.h||0)
 }
 follow.y+=putting()?1.75:3.2-1.64*close
 eye.lerp(follow,blend);target.lerp(focus.addScaledVector(front,putting()?.5:1.4-.83*close),blend)
 }
 if(phase==='crossing'){
   const t=T.MathUtils.smoothstep(time,0,2.4)
   eye.set(-33+19*t,3.25+1.8*t,-18+10*t)
   target.set(-14+14*t,.35,-7+7*t)
 }
 if(intro){
   const eyeFly=eye.clone(),targetFly=target.clone()
   if(intro.camera(time,eyeFly,targetFly)){
     eye.copy(eyeFly);target.copy(targetFly);fov=52
   }
 }
 // The yardage view looks straight down. Measure haze from the field
 // rather than the camera so a 245 yd carry does not disappear in fog.
 // Keep normal daylight fixed throughout the flight and landing.
 const overhead=phase==='ready'?(view===2?eye.y:eye.y*Math.max(aimBlend,returning)):0
 const near=Math.max(.015,overhead*.01,intro?eye.y*.007:0),far=Math.max(650,overhead+100)
 scene.fog.near=(island17?210:290)+overhead
 scene.fog.far=(island17?525:635)+overhead
 if(cam.fov!==fov||cam.far!==far||cam.near!==near){
   cam.fov=fov;cam.far=far;cam.near=near;cam.updateProjectionMatrix()
 }
 cam.position.copy(eye);cam.lookAt(target);previousCameraTarget.copy(target)
 const remaining=phase==='flight'?Math.max(0,shot.time-elapsed):0
 const scale=1+1.25*T.MathUtils.smoothstep(remaining,0,.46)
 ball.scale.setScalar(scale)
}
function change(fn){return ()=>{if(phase==='ready'&&!active()){
 audio.unlock();fn()
 if(reducedMotion.matches)feet.reset(aim)
 refresh()
}}}
$('skip').onclick=()=>{if(phase==='crossing')ready(arrival,true)}
$('restart').onclick=$('again').onclick=restart
$('grid').onclick=change(()=>read=!readGreen())
$('view').onclick=()=>{if(phase==='ready'){
 aimView=false;view=(view+1)%3;cameraAimPoint=null;controls();drawMap()
}}
$('aimView').onclick=()=>{if(phase==='ready'&&!active()){
 aimView=!aimView;cameraAimPoint=null;controls();drawMap()
}}
$('hit').onclick=e=>{if(e.detail<2||performance.now()-lastPress>=240)press()}
$('cancel').onclick=()=>cancel('Cancelled')
$('near').onclick=change(()=>moveRange(-1))
$('far').onclick=change(()=>moveRange(1))
$('left').onclick=change(()=>aim-=Math.PI/360)
$('right').onclick=change(()=>aim+=Math.PI/360)
function enforceGreenClub(){
 if(phase==='ready'&&ground()==='Green')club.value='Putter'
}
club.oninput=enforceGreenClub
club.onchange=()=>{
 enforceGreenClub()
 change(()=>club.blur())()
}
// Pointer adjustments hand Space back to the course. Native keyboard clicks
// have detail 0, so repeated Space on a tabbed control keeps its focus.
document.addEventListener('click',e=>{
 const button=e.target.closest('button')
 if(e.detail>0&&button===document.activeElement)button.blur()
})
onkeydown=e=>{
 // Browser shortcuts (especially Reload) must not trigger game actions.
 if(e.metaKey||e.ctrlKey||e.altKey)return
 if(intro&&['Space','Escape'].includes(e.code)){
   e.preventDefault()
   if(!e.repeat)skipIntro()
   return
 }
 if(e.target===club||e.target===golferName)return
 if(e.key==='Enter'&&e.repeat){e.preventDefault();return}
 if(phase==='crossing'&&['Space','Escape'].includes(e.code)){e.preventDefault();if(!e.repeat)$('skip').click();return}
 if(e.code==='Space'&&e.target instanceof HTMLButtonElement&&e.target!==$('hit'))return
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)press();return}
 if(e.key==='Escape'){
   if(aimView){aimView=false;controls();drawMap()}else cancel('Cancelled')
   return
 }
 const key=e.key.toLowerCase()
 if(['s','w','arrowup','arrowdown'].includes(key)){
   e.preventDefault()
   change(()=>moveRange(key==='w'||key==='arrowup'?1:-1,e.shiftKey))()
   return
 }
 if(key==='a'||key==='d')change(()=>aim+=(key==='a'?-1:1)*Math.PI/360*(e.shiftKey?5:1))()
 if(e.repeat)return
 if(key==='m')$('sound').click()
 if(key==='c')$('view').click()
 if(key==='v')$('aimView').click()
 if(key==='g')$('grid').click()
 if(key==='r')restart()
 if((key==='q'||key==='e')&&!club.disabled&&ground()!=='Green')change(()=>club.selectedIndex=(club.selectedIndex+(key==='q'?-1:1)+club.length)%club.length)()
}
function readGreen(){return read??(view===2)}
function updateGreenRead(){
 const overhead=view===2
 const visible=phase==='ready'&&readGreen()
 lines.visible=visible
 flow.visible=!overhead
 if(visible)for(const l of lines.children){
   if(l===flow)continue
   l.visible=!overhead||l.userData.coarse
   l.material.opacity=overhead?.28:.75
 }
 const gridText=readGreen()?'Hide grid':'Read green'
 if($('gridText').textContent!==gridText)$('gridText').textContent=gridText
 if($('grid').getAttribute('aria-pressed')!==String(readGreen()))$('grid').setAttribute('aria-pressed',String(readGreen()))
}
function drawTarget(){
 // Use a minimum screen size when the actual projected oval is too small.
 const q=aimPoint.clone().project(cam)
 if(q.z>1||q.z< -1)return
 if(outlook&&!active()&&!putting()&&(aimBlend>.5||view===2)){
   const project=point=>{
     const pt=v(point.x,lie(point.x,point.z)==='Water'?-.82:height(point.x,point.z)+.04,point.z).project(cam)
     return {x:(1+pt.x)*innerWidth/2,y:(1-pt.y)*innerHeight/2}
   }
   const start=project(aimPoint)
   traceOutlook(ctx,outlook,start,project(outlook.carry),project(outlook.end),1.35)
   ctx.save()
   ctx.beginPath();ctx.arc(start.x,start.y,4.5,0,Math.PI*2)
   ctx.fillStyle='#fff66b';ctx.fill()
   ctx.strokeStyle='#163f32';ctx.lineWidth=2;ctx.stroke()
   ctx.restore()
 }
 const depth=aimPoint.distanceTo(cam.position)
 const projected=preview.d*preview.spread*innerHeight*Math.abs(cam.position.y-aimPoint.y)/(depth*depth)
 ring.visible=!putting()&&projected>5
 if(ring.visible)return
 ctx.save()
 ctx.translate((1+q.x)*innerWidth/2,(1-q.y)*innerHeight/2)
 ctx.beginPath()
 ctx.ellipse(0,0,putting()?7:12,putting()?3:4,0,0,Math.PI*2)
 ctx.fillStyle='#fff78938';ctx.fill()
 ctx.strokeStyle='#293715a0';ctx.lineWidth=3.6;ctx.stroke()
 ctx.strokeStyle='#fff483';ctx.lineWidth=2;ctx.stroke()
 ctx.restore()
}
function hud(now){
 const scale=renderer.getPixelRatio()
 if(ctx.canvas.width!==renderer.domElement.width||ctx.canvas.height!==renderer.domElement.height){
   ctx.canvas.width=renderer.domElement.width;ctx.canvas.height=renderer.domElement.height
   ctx.canvas.style.width=innerWidth+'px';ctx.canvas.style.height=innerHeight+'px'
   ctx.setTransform(scale,0,0,scale,0,0)
 }
 ctx.clearRect(0,0,innerWidth,innerHeight)
 if(phase==='ready'){
   if(meter.expired(now))cancel('Timed out · Start again')
   if(meter.stage==='power'){
     meter.power=meter.powerAt(now)
     estimate()
   }
   if(active())$('dial').style.strokeDasharray=100*(meter.stage==='power'?meter.position(meter.power):Math.max(0,1-meter.progress(now)*.79))+' 100'
   if(view===2&&lines.visible)greenRead(ctx,cam,fallLines,v,innerWidth,innerHeight)
   drawTarget()
   if(active())drawMeter(ctx,meter,now,view!==0,putting())
   else if(view!==2&&aimBlend<1){
     // The idle swing arc belongs to the address view, not the green.
     // Keep the Start button and all live meter input/UI unchanged.
     ctx.save()
     ctx.globalAlpha=1-T.MathUtils.smoothstep(aimBlend,.12,.58)
     drawMeter(ctx,meter,now,view!==0,putting())
     ctx.restore()
   }
 }else{
   if((phase==='flight'||phase==='roll')&&!reducedMotion.matches&&time<1.39){
     const beat=(time-1.22)/.17
     const origin=base.clone().add(v(0,.026+teeRise,0)).project(cam)
     ctx.save()
     ctx.translate((1+origin.x)*innerWidth/2,(1-origin.y)*innerHeight/2)
     ctx.strokeStyle='rgba(255,255,224,'+(.84*(1-beat)**2)+')'
     ctx.lineWidth=1.8
     ctx.beginPath()
     const radius=(putting()?6:11)*(1+beat*2)
     ctx.ellipse(0,0,radius,radius*.54,0,0,Math.PI*2)
     ctx.stroke();ctx.restore()
   }
   if(trace.length>1){
     const opacity=landedAt?1-T.MathUtils.smootherstep(time-landedAt,.025,.53):1
     if(opacity){
       const nearCup=Boolean(landedAt)||(phase==='flight'&&shot.time+1.22-time<.60)
       drawBroadcastTrace(ctx,cam,trace,opacity,time,ball,nearCup?cup.position:null,reducedMotion.matches)
     }else trace=[]
   }
   if(phase!=='swing'&&phase!=='crossing'){
     let traveled=Math.hypot(ball.position.x-base.x,ball.position.z-base.z)
     $('metric').textContent=putting()?'Rolled':'Traveled'
     $('estimate').textContent=putting()?(traveled*3).toFixed(1)+' ft':traveled.toFixed(1)+' yd'
   }
 }
}
const syncClubPicker=installClubPicker(club,ground)
// Geometry around the golfer is stationary until the next pose, stroke or lie.
sun.shadow.autoUpdate=false
const savedHole=readCheckpoint(hole,lie)
startHole(savedHole)
if(!savedHole&&!reducedMotion.matches){
 intro=flyover(hole,skipIntro)
 phase='flyover';controls()
}
let last=performance.now(),reflectionFailed=false,firstDraw=true
function render(now){
 if(pausedRender)return
 try{drawFrame(now)}catch(error){
   console.error('Rough Day render frame failed:',error)
   if(intro){
     // A failed introductory frame shouldn't prevent playing the hole.
     skipIntro()
     requestAnimationFrame(render)
   }else{
     pausedRender=true
     renderRecovery('The course could not draw. Finished holes are saved.')
   }
 }
}
// An independent hold target occupies the disabled strike button's footprint.
// Releasing a long touch when the next shot appears must never start its meter.
const playback=installPlayback()
function installPlayback(){
 const button=document.createElement('button')
 button.id='hurry';button.type='button';button.hidden=true
 button.setAttribute('aria-label','Hold to fast-forward the shot at triple speed')
 button.setAttribute('aria-keyshortcuts','Space')
 button.innerHTML='<small>Hold Space</small><b>3×</b>'
 $('hit').before(button)
 const available=()=>phase==='flight'||phase==='bounce'||phase==='roll'
 let pointer=null,key=null
 function paint(){
   button.setAttribute('aria-pressed',String(pointer!==null||key!==null))
 }
 function reset(){pointer=key=null;paint()}
 reset()
 button.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary||!available())return
   e.preventDefault()
   button.setPointerCapture(e.pointerId)
   pointer=e.pointerId;paint()
 }
 button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
   if(e.pointerId===pointer){pointer=null;paint()}
 }
 // Cancel compatibility mouse events before the touch target disappears;
 // otherwise a long press can synthesize a click on the next shot's Start.
 button.addEventListener('touchstart',e=>e.preventDefault(),{passive:false})
 button.oncontextmenu=e=>e.preventDefault()
 window.addEventListener('keydown',e=>{
   if(!available()||e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented)return
   if(e.target!==button&&e.target!==document.body&&e.target!==$('hit')&&e.target!==renderer.domElement)return
   if(e.code!=='Space'&&!(e.target===button&&e.code==='Enter'))return
   e.preventDefault()
   // Holding the last strike key through contact is not a new command.
   if(!e.repeat){key=e.code;paint()}
 },true)
 window.addEventListener('keyup',e=>{
   if(e.code===key){key=null;paint()}
 },true)
 window.addEventListener('blur',reset)
 document.addEventListener('visibilitychange',reset)
 return dt=>{
   // Repeat the same bounded ticks, never scale a physics step or skip a
   // collision. Stop at the cup, splash, relief, or a new playable state.
   const steps=available()&&(pointer!==null||key!==null)?3:1
   for(let i=0;i<steps;i++){
     update(dt);effects.update(dt)
     if(!available())break
   }
   const hide=!available()
   if(button.hidden!==hide){
     button.hidden=hide
     if(hide)reset()
   }
 }
}
function drawFrame(now){
 // Run the introduction on elapsed time, not the physics step cap.
 // The first RAF timestamp can precede scene setup. Never move the clock backwards.
 const frame=Math.max(now,last)
 let dt=Math.min(intro?intro.duration:.05,(frame-last)/1000);last=frame
 playback(dt);flag.update(wind,now/1000,reducedMotion.matches);updateReadout();camera(dt);updateGreenRead()
 if(lines.visible&&flow.visible){
 let attr=flow.geometry.attributes.position
 dots.forEach(([x,z,dx,dz],i)=>{let f=now%1600/1600*120;x+=dx*f;z+=dz*f;attr.setXYZ(i,x,height(x,z)+.025,z)})
 attr.needsUpdate=true;flow.frustumCulled=false
 }
 cam.updateMatrixWorld()
 if(!intro)hud(performance.now())
 if(!reflectionFailed&&reflect){
   try{reflect(renderer,cam,now)}catch(error){
     reflectionFailed=true
     console.warn('Rough Day water reflection disabled:',error)
     renderer.setRenderTarget(null)
   }
 }
 // The mirror has already rendered. Only clear the near sightline
 // while addressing in rough; never expose trees past the shot origin.
 const lane=scene.userData.addressLane
 if(lane&&view!==2&&(phase==='ready'||phase==='swing'||(phase==='flight'&&time<1.56))){
   const surface=lie(base.x,base.z)
   if(surface==='Deep rough'||surface==='Rough'){
     const x=base.x-cam.position.x,z=base.z-cam.position.z,d=Math.hypot(x,z)
     if(d>.1&&d<5)lane.set(x/d,z/d,base.y,d)
   }
 }
 renderer.render(scene,cam)
 if(lane)lane.w=0
 if(firstDraw){firstDraw=false;renderer.domElement.dataset.courseFrame='ready'}
 intro?.afterRender(time,renderer.domElement)
 requestAnimationFrame(render)
}
requestAnimationFrame(render)
