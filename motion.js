import * as T from './three.module.js'
import {height} from './course.js'
import {clubFit} from './equipment.js'
const v=(...p)=>new T.Vector3(...p)
const up=v(0,1,0)
// Project the lowest tread onto the local slope. Once the foot plants
// the support plane is fixed until a pivot, step or change of lie.
function soleContact(shoe,root,heel){
 const prev=shoe.contact
 if(prev&&prev.rotation.equals(shoe.quaternion)&&prev.at.equals(shoe.position)&&
    prev.root.equals(root.position)&&prev.heading.equals(root.quaternion))return prev.rise
 const world=new T.Matrix4().compose(shoe.position,shoe.quaternion,v(1,1,1))
 world.premultiply(new T.Matrix4().compose(root.position,root.quaternion,v(1,1,1)))
 let low=Infinity
 const pt=v(),sn=Math.sin(heel),cs=Math.cos(heel)
 for(const tread of shoe.sole){
   // As the heel rises only the toe can remain in ground contact.
   if(tread.y*cs-tread.x*sn>.022)continue
   pt.copy(tread).applyMatrix4(world)
   low=Math.min(low,pt.y-height(pt.x,pt.z))
 }
 const rise=Number.isFinite(low)?.00015-low:0
 shoe.contact={rotation:shoe.quaternion.clone(),at:shoe.position.clone(),
   root:root.position.clone(),heading:root.quaternion.clone(),rise}
 return rise
}
function joint(a,b,pole,len){
 let d=b.clone().sub(a),h=Math.sqrt(Math.max(0,len*len-d.lengthSq()/4))
 d.normalize();return a.clone().lerp(b,.5).addScaledVector(pole.addScaledVector(d,-pole.dot(d)).normalize(),h)
}
export function swingMotion({root,hips,body,head,drape,club,limbs,polo,addressFor}){
// Time, pelvis turn, chest turn, grip centre, shaft direction, heel angle, spine tilt, weight shift toward the left foot (metres).
// Address, chest-led takeaway, shaft parallel, lead arm up, coil,
// then pelvis recentering before the club reverses. The shaft points
// from grip to clubhead; positive Z goes away from the target.
const frames=[
[0,0,0,.43,.79,0,.35,-.764,0,0,.506,0],
[.18,-.039,-.17,.429,.795,.122,.375,-.733,.180,0,.505,-.010],
[.39,-.218,-.59,.396,.895,.367,.302,-.398,.770,0,.503,-.029],
[.64,-.499,-1.092,.278,1.246,.552,.156,.480,.790,0,.494,-.038],
[.78,-.605,-1.363,.203,1.484,.521,.153,.859,-.123,0,.480,-.021],
[.87,-.532,-1.466,.225,1.572,.469,.222,.535,-.815,0,.476,.005],
[.968,-.278,-1.357,.236,1.484,.475,.185,.751,-.473,0,.490,.035],
[1.063,.017,-.997,.245,1.231,.537,.153,.603,.617,.009,.514,.063],
[1.126,.262,-.479,.337,.953,.414,.178,.029,.826,.043,.529,.089],
[1.181,.476,-.028,.416,.806,.191,.314,-.556,.548,.096,.529,.111],
[1.22,.614,.234,.43,.79,0,.35,-.764,0,.154,.521,.124],
[1.267,.788,.618,.434,.836,-.303,.327,-.53,-.573,.274,.504,.144],
[1.345,.973,1.034,.367,1.028,-.573,.212,.042,-.822,.536,.441,.167],
[1.465,1.167,1.428,.17,1.339,-.688,-.053,.545,-.651,.83,.313,.184],
[1.615,1.323,1.667,-.067,1.583,-.587,-.532,.646,.01,1.009,.182,.191],
[1.824,1.419,1.822,-.192,1.655,-.467,-.543,.218,.72,1.148,.096,.223],
[2.16,1.379,1.77,-.170,1.626,-.451,-.542,.202,.73,1.102,.111,.213]]
// Hermite tangents use seconds, so velocity is continuous even where
// the downswing keys are much closer together than the takeaway keys.
function track(values,limit){
 const slopes=values.map((row,i)=>row.map((value,k)=>{
   if(!i||i===values.length-1)return 0
   const left=frames[i][0]-frames[i-1][0],right=frames[i+1][0]-frames[i][0]
   const before=(value-values[i-1][k])/left,after=(values[i+1][k]-value)/right
   if(limit&&before*after<=0)return 0
   const rate=(before*right+after*left)/(left+right)
   return limit?Math.sign(rate)*Math.min(Math.abs(rate),2*Math.abs(before),2*Math.abs(after)):rate
 }))
 return (i,t)=>{
   const h=frames[i][0]-frames[i-1][0],u=1-t
   return values[i-1].map((a,k)=>a*u*u*(1+2*t)+values[i][k]*t*t*(1+2*u)
     +h*t*u*(slopes[i-1][k]*u-slopes[i][k]*t))
 }
}
const movement=track(frames.map(row=>row.slice(1)),true)
// Direction across the knuckles at each swing key. Projecting this
// onto the grip plane avoids a sudden roll when the club points up.
const wristAxes=[
 v(0,0,1),v(-.105,.16,.98),v(-.49,.53,.72),v(-.99,-.083,.14),
 v(-.995,-.02,.063),v(-.97,.16,.061),v(-.975,.16,.088),v(-.97,-.03,.24),
 v(-.86,.27,.46),v(-.46,.49,.84),v(0,0,1),v(.48,-.53,.74),
 v(.86,-.52,.11),v(.93,-.27,-.22),v(.82,.42,-.11),
 v(.72,.53,.17),v(.76,.55,.21)
]
// Interpolate the entire grip frame together. Blending shaft and hand
// axes separately can briefly reverse the wrist as the shaft goes vertical.
function gripFrame(dir,across){
 const x=across.addScaledVector(dir,-across.dot(dir)).normalize()
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,dir,v().crossVectors(x,dir)))
}
const grips=frames.map((f,i)=>gripFrame(v(...f.slice(6,9)).normalize(),wristAxes[i].clone()))
// Neighbouring orientations must lie on the same quaternion hemisphere.
for(let i=1;i<grips.length;i++){
 const q=grips[i]
 if(grips[i-1].dot(q)<0)q.set(-q.x,-q.y,-q.z,-q.w)
}
const rotation=track(grips.map(q=>q.toArray()),false)
function pose(t,putt=false,footLevel=()=>0,power=1,name=putt?'Putter':'9 Iron',feet=null,address=addressFor(name,128)){
 const {smoothstep:smooth,smootherstep:ease,lerp:mix,clamp}=T.MathUtils
 const sand=!putt&&address.lie==='Bunker',driver=name==='Driver'
 const pitch=putt?0:sand?.48+.48*smooth(power,.15,.94):smooth(power,.24,.77)
 const strength=pitch*ease(t,0,.44)
 // Scale the wrap after release. At half distance the player finishes
 // arms extended, without interpolating through the shoulder.
 const post=Math.max(0,t-1.28)
 const sampled=t-(1-pitch)*post*post/(.085+post)
 let i=1
 while(i<frames.length-1&&frames[i][0]<sampled)i++
 const fraction=T.MathUtils.clamp((sampled-frames[i-1][0])/(frames[i][0]-frames[i-1][0]),0,1)
 let [pel,ch,x,y,z,a,b,c,lift,tilt,transfer]=movement(i,fraction)
 const grip=new T.Quaternion().fromArray(rotation(i,fraction)).normalize()
 const knuckles=v(0,0,1)
 let rock=0
 if(putt){
   // Rock the shoulders around a quiet head. Power changes the
   // two endpoints while the same tangent passes through the ball.
   const arc=.05+.35*clamp(power,0,1)**.72
   rock=t<.8?mix(.044,arc,ease(t,0,.8)):
     -arc*1.16*Math.sin(Math.PI*.5*clamp((t-1.22)/.42,-1,1))*
     (1-.138*(1-ease(t,.8,1.22)))
   const sn=Math.sin(rock),cs=Math.cos(rock)
   pel=lift=transfer=0;ch=-.54*rock;tilt=.754
   x=.43;y=.79+.50*(1-cs)+.018*sn;z=.50*sn+.018*(cs-1)
   a=.35;b=-.764*cs;c=.764*sn
   knuckles.set(0,sn,cs)
 }else{
   // Small pitches stay below the shoulders. Sand shots set the wrists
   // earlier and take a longer, steeper path even on a short recovery.
   const length=.12+1.36*Math.sqrt(power)
   const earlyTurn=(1-pitch)*ease(t,0,.25)*(1-ease(t,.48,.75))
   const wave=t<.81?ease(t,0,.81):Math.cos(Math.PI*.5*clamp((t-.81)/.41,0,2))
   const angle=length*wave
   const turn=ease(t,.71,1.52)
   const blend=(short,long)=>mix(short,long,pitch)
   knuckles.set(-.48*angle,0,1)
   const hinge=angle*(sand?1.48:.88+.38*power)
   pel=blend(-.15*angle+.28*length*turn,pel)
   ch=blend(-.48*angle+.18*length*turn,ch)-.065*earlyTurn*Math.sqrt(power)
   x=blend(.43-.065*angle*angle,x)
   y=blend(.79+(sand?.196:.136)*angle*angle,y)
   z=blend(.445*Math.sin(.95*angle),z)
   a=.35-.074*angle*angle;b=-.764*Math.cos(hinge);c=.764*Math.sin(hinge)
   transfer=blend(.039*length*turn,transfer)
   lift=blend(.094*length*ease(t,1.22,1.65),lift)
   tilt=blend(.506-.052*length*turn,tilt)
 }
 // Recenter before the club comes down, then post up over the lead leg.
 const load=T.MathUtils.smoothstep(transfer,0,.048)*(1-T.MathUtils.smoothstep(transfer,.048,.138))
 const extension=T.MathUtils.smoothstep(transfer,.075,.19)
 const {closer,width,flare,offset}=address
 const hinge=1-T.MathUtils.smootherstep(t,1.22,1.72)
 const chip=putt?0:1-smooth(address.distance??128,12,80)
 const settle=sand?.029:.011*chip
 tilt+=sand?.047:driver?-.057:.009*chip
 const levels=[footLevel(-1),footLevel(1)]
 const stanceRise=T.MathUtils.clamp((levels[0]+levels[1])*.5,-.07,.07)
 const shift=(feet?.shift??0)-transfer+offset
 hips.position.set(closer-.107+.065*extension,.931+stanceRise-settle-.024*load+.014*extension-(feet?.lift??0)*.16,shift)
 hips.rotation.set(0,pel+(sand?.115:.04*chip)*hinge,-.14*hinge,'YXZ')
 // Turn about an inclined spine. Counter-bend against the pressure shift
 // keeps the head quiet until the chest follows the ball through.
 const release=strength*ease(sampled,1.234,1.75)
 const shoulderSlope=putt?.05:.064+1.24*transfer-.31*release+(driver?.076:0)*hinge
 body.position.copy(hips.position).y+=.045
 body.rotation.set(shoulderSlope,ch+(sand?.059:.026*chip)*hinge,-tilt,'ZXY')
 drape(ch-pel)
 // Pitch at the joint under the ears, independently of the chest turn.
 const look=T.MathUtils.smootherstep(t,1.26,1.81)
 head.rotation.set(.078*shoulderSlope,-.094*ease(t,.15,.8)*(1-ease(t,.92,1.22))*pitch+
   look*Math.max(0,ch-.21),(putt?-1.002:-.684)+lift*.526,'ZYX')
 // Move about the skull base, not a point high above the collar.
 // A few millimetres of counter-translation follow the head tilt without
 // the jaw dragging the entire neck around the turning trunk.
 head.position.set(.012,.556+.007*release,0).applyQuaternion(body.quaternion).add(body.position)
   .add(v(.026,.060,0).applyQuaternion(head.quaternion))
 head.fitNeck(body,putt?0:T.MathUtils.smootherstep(t,1.22,1.37))
 // Set the face behind the ball until the takeaway.
 const rest=putt?0:1-T.MathUtils.smootherstep(t,0,.52)
 const mid=v(x-.045-.026*rest,y,z+.018),dir=v(a,b,c).normalize()
 if(pitch<1){
   const compact=gripFrame(dir,knuckles)
   if(compact.dot(grips[0])<0)compact.set(-compact.x,-compact.y,-compact.z,-compact.w)
   // Stay on the authored quaternion hemisphere throughout the release.
   // Flipping to a shortest arc per sample can turn the grip inside out.
   grip.set(mix(compact.x,grip.x,pitch),mix(compact.y,grip.y,pitch),
     mix(compact.z,grip.z,pitch),mix(compact.w,grip.w,pitch)).normalize()
 }
 if(rest>0)grip.multiply(new T.Quaternion().setFromAxisAngle(v(0,0,1),-.047*rest))
 dir.set(0,1,0).applyQuaternion(grip)
 // Pivot the handle toward the lead thigh without moving the clubhead.
 const press=putt?0:(driver?.024:.045+.022*chip)*rest
 if(press){
   const headOffset=club.gripToHead.clone()
   const before=headOffset.clone().applyQuaternion(grip)
   grip.premultiply(new T.Quaternion().setFromAxisAngle(v(1,0,0),-press))
   mid.add(before).sub(headOffset.applyQuaternion(grip))
   dir.set(0,1,0).applyQuaternion(grip)
 }
 // Move the hands with the torso away from impact. At address and
 // strike, solve backwards from the original hosel position instead.
 // Both hands and the arm IK then use the same fitted shaft frame.
 const [run,drop]=clubFit(name)
 const carry=v(-.88*(run-.35),stanceRise*.68-settle,offset-.012)
 // Convert the address-space displacement into the animated hand basis.
 const atRest=grips[0].clone().invert()
 const anchored=v(.35-run,drop-.764,0).applyQuaternion(atRest).applyQuaternion(grip)
 const blend=putt?1:1-ease(Math.hypot(mid.y-.79,mid.z-.018),.066,.445)
 // Raise the shared handle and face together close to the teed ball.
 anchored.y+=address.teeRise??0
 mid.add(carry.lerp(anchored,blend))
 club.fit(name,grip)
 dir.set(0,1,0).applyQuaternion(grip)
 const acrossGrip=v(1,0,0).applyQuaternion(grip)
 const normal=v().crossVectors(acrossGrip,dir).normalize()
 // Preserve arm length on waist-high pitches. Swing the handle out from
 // the lead socket, fading the constraint before ground contact.
 const arcWeight=ease(Math.hypot(mid.y-.79,mid.z-.018),.15,.42)
 if(!putt){
   const shoulder=v(.008,.386,-.19).applyQuaternion(body.quaternion).add(body.position)
   const arm=mid.clone().sub(shoulder).addScaledVector(dir,-.09)
     .addScaledVector(acrossGrip,-.043).addScaledVector(normal,-.014)
   const extension=.545-arm.length()
   const reach=.5*(extension+Math.hypot(extension,.012))
   mid.addScaledVector(arm.normalize(),arcWeight*reach*(1-.65*strength))
 }
 // Let the trail elbow fold beneath the grip and unwind before contact.
 const tuck=strength*T.MathUtils.smoothstep(t,.3,.8)*(1-T.MathUtils.smoothstep(t,.99,1.19))
 function armPose(s){
   let shoulder=v(.008,.386,s*.19).applyQuaternion(body.quaternion).add(body.position)
   const palm=mid.clone().addScaledVector(dir,s*.033)
   const wrist=palm.clone().addScaledVector(acrossGrip,s*.043)
     .addScaledVector(normal,-.014).addScaledVector(dir,-.057)
   // Let the shoulder blade glide around the ribcage as the arm
   // reaches across; the sleeve, skin and elbow share this socket.
   if(putt)shoulder.y+=.106*s*rock
   else{
     const reachLocal=wrist.clone().sub(shoulder).applyQuaternion(body.quaternion.clone().invert())
     const cross=T.MathUtils.smootherstep(-s*reachLocal.z,.16,.48)
     const raise=T.MathUtils.smootherstep(reachLocal.y,-.32,.1)
     shoulder.add(v(.032*cross+.01*raise,.033*raise,-s*.021*cross).applyQuaternion(body.quaternion))
   }
   // The bend plane follows the swing, rather than pointing through
   // the shoulder/wrist line and swapping sides just after release.
   let elbow
   if(putt){
     const pole=v(-.65,-1,s*.8).applyAxisAngle(up,ch)
     elbow=joint(shoulder,wrist,pole,.317).lerp(shoulder.clone().lerp(wrist,.51),.56)
   }else{
     const roll=T.MathUtils.smootherstep(sampled,1.115,1.63)*strength
     const pole=s<0?v(.12,-.68,-.88).lerp(v(-.48,-.37,-1.35),roll):
       v(-.76,-.55,.49).lerp(v(-.70,-1.06,.29),tuck).lerp(v(.82,-.53,-.27),roll)
     const line=wrist.clone().sub(shoulder),span=line.length()
     line.normalize()
     pole.addScaledVector(line,-line.dot(pole)).normalize()
     // Soft reach instead of snapping straight at full extension. The
     // leading arm stays long until the hands pass through the ball.
     const bend=s<0?.046+.204*release:.105+.115*tuck+.018*release
     const spare=.29**2-.25*span*span
     const allowance=.00065+.5*(Math.hypot(spare,.0025)+spare)
     const depth=bend*Math.sqrt(allowance/(allowance+bend*bend*.41))
     elbow=shoulder.clone().lerp(wrist,.51).addScaledVector(pole,depth)
   }
   return {shoulder,elbow,wrist,palm}
 }
 // Check the lead forearm in the handle basis. Open the hinge
 // when the predicted forearm would fold back against the shaft.
 if(!putt&&arcWeight>0){
   const {elbow,wrist}=armPose(-1)
   const forearm=wrist.sub(elbow).normalize()
   const closed=.175-forearm.dot(dir)
   // At the top, an acute shaft/forearm angle is the intended wrist
   // set, not a fold to remove. Restore the original guard by delivery.
   const set=strength*ease(t,.64,.82)*(1-ease(t,.94,1.075))
   const adjust=arcWeight*.82*(1-.80*set)*(Math.hypot(closed,.04)+closed)
   grip.multiply(new T.Quaternion().setFromAxisAngle(v(1,0,0),-adjust))
   dir.set(0,1,0).applyQuaternion(grip)
   normal.crossVectors(acrossGrip,dir)
 }
 club.set(mid,dir,acrossGrip,name)

 for(let {s,shoe,fit,reach,sleeve,hand} of limbs){
 const index=s<0?0:1
 const delta=feet?feet.feet[index]-feet.heading:0
 const rise=feet?.step?.index===index?feet.lift:0
 // Rotate around the ball in root space, keeping the support shoe fixed.
 shoe.position.set(.194+closer-.78,levels[index]+rise*.74,s*width+offset).applyAxisAngle(up,-delta)
 shoe.position.x+=.78
 const heel=s>0?Math.max(0,lift):0
 const swivel=.36*T.MathUtils.smoothstep(heel,.08,1.22)
 shoe.rotation.set(0,(s<0?flare:-.09+swivel)-delta,-heel-rise*2,'YXZ')
 // Sample the turf just ahead, behind and to either side of the toe.
 // Keep this pivot independent of heel release so the toe never slides.
 if(feet){
   const anchor=shoe.position.clone().applyQuaternion(root.quaternion).add(root.position)
   const h=height(anchor.x,anchor.z)
   const grade=(dx,dz)=>T.MathUtils.clamp((height(anchor.x+dx,anchor.z+dz)-height(anchor.x-dx,anchor.z-dz))/.2,-.36,.36)
   const groundNormal=v(-grade(.1,0),1,-grade(0,.1)).normalize().applyQuaternion(root.quaternion.clone().invert())
   shoe.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(up,groundNormal))
   shoe.position.y=h-root.position.y
   shoe.position.y+=soleContact(shoe,root,heel)+rise*.74
 }else{
   const sn=Math.sin(heel),cs=Math.cos(heel)
   let low=Infinity
   for(const point of shoe.sole)low=Math.min(low,point.y*cs-point.x*sn)
   shoe.position.y-=low
 }
 let ankle=v(-.19,.115,0).applyQuaternion(shoe.quaternion).add(shoe.position)
 let hip=v(0,-.032,s*.101).applyQuaternion(hips.quaternion).add(hips.position)
 const drive=s>0?1.15*T.MathUtils.smoothstep(transfer,0,.17):0
 // Keep a little residual flex instead of abruptly locking the knee
 // the instant the stance crosses the nominal leg length.
 const spare=.407**2-.25*hip.distanceToSquared(ankle)
 const length=Math.sqrt(.407**2+.5*(Math.hypot(spare,.003)-spare))
 let knee=joint(hip,ankle,v(1,0,-pel*.65+s*.18-drive),length)
 fit(hip,knee,ankle,pel)
 const {shoulder,elbow,wrist,palm}=armPose(s)
 hand.position.copy(palm)
 hand.quaternion.copy(grip)
 sleeve.fit(shoulder,elbow)
 reach(shoulder,elbow,wrist,0)
 }
 polo.geometry.computeVertexNormals()
 for(const {sleeve} of limbs)sleeve.stitch()
}
return pose
}
