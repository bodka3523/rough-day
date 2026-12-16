import {sweepRoll,sweepHop,stepCup} from './cup-physics.js'
import {driftFactor} from './breeze.js'
import {island17} from './holes.js'
import {groundHeight,routedLie} from './routing.js'
import {clubs,lofts,bunkerCarryFactor,plan as bagPlan,resistance as bagResistance} from './bag.js'
export {clubs}
const islandClubs=new Set(['9 Iron','Pitching wedge','Sand wedge','Putter'])
// The original hole keeps its established shot envelope with the original
// clubs; new clubs and other holes use the new bag's lie and flight profiles.
export function plan(club,power,aim,wind,ground,error=0,side=0){
 if(!island17||!islandClubs.has(club))return bagPlan(club,power,aim,wind,ground,error,side)
 // Match the bag's rough recovery on #17, but keep the island's legacy
 // bounce and release (no bag bounceSpeed on these original clubs).
 if(club!=='Putter'&&(ground==='Rough'||ground==='Deep rough'||ground==='Deep Rough')){
   const {dx,dz,time,d,spread,soft}=bagPlan(club,power,aim,wind,ground,error,side)
   return {dx,dz,time,d,spread,soft}
 }
 let putt=club==='Putter',bunker=ground==='Bunker',rough=ground==='Rough'
 // Only airborne bunker carry changes. Keep the original putter pace and sand release.
 const factor=bunker?(putt?.45:bunkerCarryFactor):rough?.84:1
 let spread=putt?.004:bunker?.094:.022
 let d=clubs[club]*power*factor*(1+error*spread),angle=aim+side*spread*.68
 let time=putt?0:Math.sqrt(d)*(club==='Sand wedge'||bunker?.62:club==='9 Iron'?.43:.49)
 const drift=driftFactor(d,time)
 return {dx:d*Math.sin(angle)+wind.x*drift,dz:-d*Math.cos(angle)+wind.z*drift,time,d,spread,soft:bunker||club==='Sand wedge'}
}
export function resistance(ground){
 return island17?(ground==='Green'?1.05:ground==='Bunker'?10:ground==='Walkway'?1.7:5):bagResistance(ground)
}
// Asymmetric long-axis island based on the official #17 routing plate.
export const radius=t=>{
 const a=Math.atan2(Math.sin(t-1.72),Math.cos(t-1.72))
 return 1/Math.hypot(Math.cos(t)/17.4,Math.sin(t)/11.4)*(1+.05*Math.sin(t)+.09*Math.sin(2*t)-.05*Math.sin(3*t))+2.7*Math.exp(-((a/.43)**2))
}
export function greenEdge(x,z){
 const u=x/13.4,w=z/9.4,t=Math.atan2(w,u)
 return Math.hypot(u,w)/(1+.04*Math.sin(t)+.11*Math.sin(2*t)-.09*Math.cos(3*t))
}
export function sand(x,z){
 const w=(z-10.2)/1.18,u=(x-6.5+.25*(z-10.2))/2.25,t=Math.atan2(w,u)
 return Math.hypot(u,w)/(1+.12*Math.sin(2*t))
}
// Shoreline sections in yards, measured along the 128-yard sightline.
// z, left water edge, right water edge
const sections=[
 [-32,6,6],[-30,-10,24],[-26,-23,36],[-20,-32,47],[-12,-37,62],
 [2,-36,76],[20,-31,81],[46,-23,78],[67,-20,73],[81,-11,67],
 [94,-9,65],[106,-8,61],[116,-6,55],[121,-2,53],[125,6,52],[130,10,51],[136,20,46],[139,33,33]
]
const smooth=t=>t*t*(3-2*t)
export function shore(z){
 const i=sections.findIndex(row=>row[0]>=z)
 if(i<=0)return i===0?sections[0].slice(1):sections.at(-1).slice(1)
 const a=sections[i-1],b=sections[i],t=(z-a[0])/(b[0]-a[0])
 return [1,2].map(k=>{
   const prev=sections[Math.max(0,i-2)],next=sections[Math.min(sections.length-1,i+1)]
   const m=(b[k]-prev[k])/(b[0]-prev[0]),n=(next[k]-a[k])/(next[0]-a[0])
   return a[k]+(b[k]-a[k])*smooth(t)+t*(1-t)*(b[0]-a[0])*(m*(1-t)-n*t)
 })
}
export const islet={x:22,z:44,rx:8,rz:6}
export const islandDistance=(x,z)=>Math.hypot((x-islet.x)/islet.rx,(z-islet.z)/islet.rz)
export const access={start:-36,end:-13.3,z:x=>.55*x}
export const halfWidth=1.65
// Two clear grass drops at opposite ends of the causeway. The mainland
// spot (40.26 yd) is beyond the farthest playable part of the path (38.51).
const islandDrop={x:-15.9,z:-4.5},mainlandDrop={x:-36.5,z:-17}
export function pathRelief(x,z){
 const spot=Math.hypot(x,z)<=Math.hypot(islandDrop.x,islandDrop.z)?islandDrop:mainlandDrop
 return {...spot}
}
export function scenicHeight(x,z,shoreline){
 const hill=(a,b,w,d)=>Math.exp(-(((x-a)/w)**2+((z-b)/d)**2))
 const hills=6*hill(-50,-25,29,32)+7*hill(30,-52,60,18)+5*hill(-48,66,22,60)+6*hill(100,45,20,65)
 const tee=smooth(Math.min(1,Math.max(0,(Math.hypot(x,z-128)-6)/14)))
 const [l,r]=shoreline||shore(z)
 const rise=smooth(Math.min(1,Math.max(0,l-x,x-r,-32-z,z-139)/22))
 return tee*(.15+rise*(hills+.32*Math.sin(x*.11+z*.052)+.26*Math.sin(z*.13)))
}
function bank(x,z){
 if(z< -32||z>139)return true
 const [l,r]=shore(z)
 return x<=l||x>=r
}
export function lie(x,z){
 if(!island17)return routedLie(x,z)
 if(Math.abs(x)<3.25&&Math.abs(z-130)<4.6)return 'Tee'
 if(Math.hypot(x,z-131)<7&&bank(x,z))return 'Rough'
 if(Math.hypot(x,z)<=radius(Math.atan2(z,x))){
   if(sand(x,z)<1)return 'Bunker'
   return greenEdge(x,z)<1?'Green':'Rough'
 }
 // The small grass apron alongside the path is playable, unlike the
 // surrounding spectator bank. Do not extend the apron over the water.
 if(Math.hypot(x-mainlandDrop.x,z-mainlandDrop.z)<1.25&&bank(x,z))return 'Rough'
 if(bank(x,z)||islandDistance(x,z)<=1)return 'Bank'
 if(x>=access.start&&x<=access.end&&Math.abs(z-access.z(x))<=halfWidth)return 'Walkway'
 return 'Water'
}
export function height(x,z){
 if(!island17)return groundHeight(x,z)
 if(islandDistance(x,z)<=1)return .25
 if(bank(x,z))return scenicHeight(x,z)
 const turf=.026*x+.118*Math.sin(z*.31)+.07*Math.sin(x*.42+z*.18)-.42*Math.exp(-(sand(x,z)**6)/1.14)
 const mix=smooth(Math.min(1,Math.max(0,(-x-9)/4.25)))
 return turf+(.15-turf)*mix
}
// A shallow iron releases further on firm greens than a high wedge.
// Adjust only the initial forward speed, never carry or putter distance.
// Short pitches get a scaled response; sand shots retain their high flight.
export function greenRelease(club,shot){
 const loft=shot.soft?54:lofts[club]??54
 const low=Math.max(0,Math.min(1,(54-loft)/30))
 const energy=Math.min(1,Math.sqrt(shot.d/65))
 // Woods and long irons already have a long first hop. Limit their
 // extra energy instead of making them impossible to land on a green.
 const speed=shot.bounceSpeed??0
 return 1+Math.min(.025+.085*low, .09*(4.3/Math.max(4.3,speed))**4)*energy
}

export function roll(p,dt){
 let ground=lie(p.x,p.z)
 if(ground==='Water')return 'Water'
 let speed=Math.hypot(p.u,p.w),drag=resistance(ground)
 if(speed<drag*dt)return 'Stopped'
 // Green rolls follow the existing terrain and grid. Keep flat
 // putt calibration unchanged and strengthen only the downhill pull.
 const h=height(p.x,p.z)
 const dx=height(p.x+.01,p.z)-h,dz=height(p.x,p.z+.01)-h
 // Do not amplify existing steep fall lines (e.g. the 17th pin).
 const grade2=(dx*dx+dz*dz)*10000
 const gravity=ground==='Green'?7.6+.5*Math.max(0,1-grade2/.0025):7.6
 p.u-=dt*(drag*p.u/speed+gravity*dx*100)
 p.w-=dt*(drag*p.w/speed+gravity*dz*100)
 p.x+=p.u*dt;p.z+=p.w*dt
}

// Step on the same clock at every refresh rate. Keep regular bounce,
// sand and roll calibration outside the opening unchanged.
export const groundTick=1/240
export function groundStep(p,phase,onBounce){
 const x=p.x,z=p.z,h=p.h
 if(phase==='cup')return stepCup(p,groundTick)
 if(phase==='roll')return roll(p,groundTick)||sweepRoll(p,x,z,groundTick)
 p.x+=p.u*groundTick;p.z+=p.w*groundTick
 p.v-=10.72*groundTick;p.h+=p.v*groundTick
 const g=lie(p.x,p.z)
 if(g==='Water')return 'Water'
 if(p.h>0)return 'bounce'
 const entry=sweepHop(p,x,z,h,groundTick)
 if(entry)return entry
 onBounce?.(g,p.v)
 p.h=0;p.v*=-.33;p.u*=.86;p.w*=.86
 return p.v<.25?'roll':'bounce'
}
