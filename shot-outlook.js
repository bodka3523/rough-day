// Read-only planning. A clean center strike is a reference, not a promise.
// Never sample a scored swing's dispersion seed or run during a timed stroke.
import {island17,hole} from './holes.js'
import {lie,plan,groundStep,greenRelease} from './course.js'
import {mouth} from './cup-physics.js'
import {out} from './routing.js'
import {landing} from './bag.js'

const ground=q=>out(q.x,q.z)?'OB':lie(q.x,q.z)
const danger=['OB','Water','Bank','Bunker']

// Advance an independent ball through the game's normal bounce and roll.
// Stop at the cup; this view never forecasts a putt or a hole-out.
function release(carry,shot,club){
 const g=lie(carry.x,carry.z)
 if(g==='Water'||Math.hypot(carry.x,carry.z)<mouth)return carry
 const legacy=island17&&['9 Iron','Pitching wedge','Sand wedge'].includes(club)
 const {speed,vertical}=legacy?{
   speed:g==='Bunker'?.35:g==='Rough'?1.6:shot.soft?1.48:2.72,
   vertical:g==='Bunker'?.24:shot.soft?.68:1.46
 }:landing(shot,g)
 const run=speed*(g==='Green'?greenRelease(club,shot):1)
 const q={...carry,h:0,v:vertical,u:shot.dx/shot.d*run,w:shot.dz/shot.d*run}
 let phase='bounce'
 for(let i=0;i<2400;i++){
   phase=groundStep(q,phase)
   if(phase!=='bounce'&&phase!=='roll')break
 }
 return {x:q.x,z:q.z}
}

export function shotOutlook(p,club,power,aim,wind){
 if(club==='Putter')return null
 const surface=lie(p.x,p.z)
 const shot=plan(club,power,aim,wind,surface)
 if(shot.d<25-1e-6)return null
 const carry={x:p.x+shot.dx,z:p.z+shot.dz}
 const end=release(carry,shot,club)
 const dx=end.x-carry.x,dz=end.z-carry.z
 const run=Math.round(Math.hypot(dx,dz))
 const result=ground(end)
 // Screen the edge of the clean-strike footprint and the release corridor
 // for nearby trouble. This is a warning, not a calculated probability.
 const near=new Set([result,ground(carry)])
 for(let i=0;i<12;i++){
   const a=i*Math.PI/6
   const s=plan(club,power,aim,wind,surface,.65*Math.sin(a),.65*Math.cos(a))
   for(const f of [0,.5,1])near.add(ground({x:p.x+s.dx+f*dx,z:p.z+s.dz+f*dz}))
 }
 const risk=danger.find(d=>near.has(d))
 let hint=''
 if(risk==='Water'&&(hole.number===16||hole.number===18)){
   // A direction is only offered when a nearby line reaches dry fairway.
   // Never move the player's aim or change the selected club for them.
   for(const deg of [3,-3,6,-6,10,-10]){
     const s=plan(club,power,aim+deg*Math.PI/180,wind,surface)
     const q={x:p.x+s.dx,z:p.z+s.dz}
     if(ground(q)==='Fairway'&&ground(release(q,s,club))==='Fairway'){
       hint=deg>0?'Try right':'Try left'
       break
     }
   }
   if(!hint)hint='Re-aim'
 }
 return {carry,end,run,result,risk,hint}
}

// The same key on the map and in Aim View: yellow = aim, open circle =
// wind-adjusted first contact, solid dot = approximate end of release.
export function traceOutlook(ctx,preview,aim,carry,end,size=1){
 const ink=preview.risk?'#ff9b73':'#8dffea'
 const path=(a,b,dashed)=>{
   ctx.setLineDash(dashed?[3*size,3*size]:[])
   ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y)
   for(const [color,w] of [['#112e2c',3.7],[ink,1.8]]){
     ctx.lineWidth=w*size;ctx.strokeStyle=color;ctx.stroke()
   }
 }
 ctx.save()
 ctx.lineCap='round'
 path(aim,carry,true);path(carry,end,false)
 ctx.beginPath();ctx.arc(carry.x,carry.y,4*size,0,Math.PI*2)
 ctx.lineWidth=3.6*size;ctx.strokeStyle='#112e2c';ctx.stroke()
 ctx.lineWidth=1.6*size;ctx.strokeStyle=ink;ctx.stroke()
 if(Math.hypot(carry.x-end.x,carry.y-end.y)>5*size){
   ctx.beginPath();ctx.arc(end.x,end.y,3.3*size,0,Math.PI*2)
   ctx.fillStyle=ink;ctx.fill()
   ctx.lineWidth=1.5*size;ctx.strokeStyle='#112e2c';ctx.stroke()
 }
 ctx.restore()
}
