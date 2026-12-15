// Run with Node >=22 from the staged directory. One repeatable green,
// real course.js drag and grade, then synthetic slopes in this process only.
import assert from 'node:assert/strict'
import {mouth,sweepRoll,carryIntoCup} from './cup-physics.js'
globalThis.location={search:'?hole=10'}
const {hole}=await import('./holes.js')
const {groundStep,groundTick,roll}=await import('./course.js')

const regular=[1/60]
const clocks=[regular,[1/30],[1/90],[1/144],[.008,.017,.05,.011,.02]]
const tick=groundTick
const putt=(x,speed,z=.36)=>({x,z,u:0,w:-speed})
const hop={x:.040,z:.115,h:.035,v:-1.5,u:0,w:-2.3}

function run(start,clock=regular,mode=start.h?'bounce':'roll'){
 const p={...start}
 let carry=0,entry=0,exit='',apex=0,frames=0,ticks=0,minH=0,peakRim=0
 while(ticks<2400){
   carry+=clock[frames++%clock.length]
   while(carry+1e-12>=tick){
     const x=p.x,z=p.z,h=p.h||0
     const speed=Math.hypot(p.u,p.w,p.v||0)
     carry-=tick
     const next=groundStep(p,mode)
     ticks++
     const distance=Math.hypot(p.x-x,p.z-z,(p.h||0)-h)
     // No jump larger than free travel plus gravity and a sub-mm surface tolerance.
     assert(distance<=(speed+10.72*tick)*tick+.0011)
     if(next==='cup'&&!entry)entry=ticks
     if(mode==='cup'&&next!=='cup')exit=next
     if(exit==='bounce')apex=Math.max(apex,p.h)
     minH=Math.min(minH,p.h||0)
     peakRim=Math.max(peakRim,p.rim||0)
     if(next==='Captured'||next==='Stopped'){
       if(next==='Captured'){
         assert(p.h<=-.115)
         assert(Math.hypot(p.x,p.z)<mouth-.0259)
       }else assert(Math.hypot(p.x,p.z)>=mouth)
       return {next,entry,exit,apex,ticks,minH,peakRim,x:p.x,z:p.z}
     }
     assert(['bounce','roll','cup'].includes(next))
     mode=next
   }
 }
 assert.fail('Unsettled after 10 s '+JSON.stringify({start,mode,p}))
}

function legacy(start){
 const p={...start}
 for(let t=0;t<2400;t++){
   const speed=Math.hypot(p.u,p.w)
   if(roll(p,tick))return 'Stopped'
   if(speed<2.35&&p.x*p.x+p.z*p.z<mouth**2*(1-(speed/2.35)**2))return 'Snap'
 }
 assert.fail('Legacy timeout')
}

const samples=[
 ['Gentle',putt(.020,.90),'Captured'],
 ['Curl',putt(.050,1.80),'Captured'],
 ['Lip out',putt(.050,2.00),'Stopped'],
 ['Cross',putt(0,3.10),'Stopped'],
 ['Near miss',putt(.085,2.5),'Stopped'],
 ['Airborne hop',hop,'Stopped']
]
const rows=[]
for(const [name,start,want] of samples){
 const result=run(start)
 for(const clock of clocks.slice(1))assert.deepEqual(run(start,clock),result)
 assert.equal(result.next,want)
 if(name==='Airborne hop')assert(result.apex>.02&&result.peakRim>1)
 if(name==='Curl')assert(result.x<0&&result.peakRim>.5)
 if(name==='Lip out')assert(result.x<-.35&&result.peakRim>.5)
 if(name==='Cross')assert(result.z<-.10&&result.exit==='bounce')
 if(name==='Near miss')assert(!result.entry&&!result.peakRim)
 rows.push({name,legacy:start.h?'No rim':legacy(start),...result})
}
console.table(rows)

// Synthetic long step over the complete opening and an exact tangent.
const fast=putt(0,5,-.12)
assert.equal(sweepRoll(fast,0,.12,.048),'bounce')
assert(fast.rim>0&&fast.z<0)
const tangent=putt(mouth,5,-.12)
assert.equal(sweepRoll(tangent,mouth,.12,.048),'roll')
assert.deepEqual(tangent,putt(mouth,5,-.12))

// Direct flight entry and a hop clearing the whole cup.
const carry={x:0,z:0}
carryIntoCup(carry,{dx:0,dz:-10,curveX:0,curveZ:0,time:2},0)
assert.equal(run(carry,regular,'cup').next,'Captured')
const fly=run({...putt(0,2,.10),h:.20,v:.2})
assert(!fly.entry&&!fly.peakRim)

// Very low inward speeds used to hang at the top of the rounded rim.
// Also rotate a matched approach through the four cardinal directions.
const originalSlope=hole.slope
hole.slope=[0,0,0]
for(const speed of [.00001,.0001,.001,.005,.01,.02]){
 const creep=run({...putt(0,speed,mouth-.0000001),h:0,v:0},regular,'cup')
 assert.equal(creep.next,'Captured')
 assert(creep.ticks<240)
}
for(const start of [putt(.04,1.55),putt(.04,2.25),putt(.081,2.5)]){
 const ref=run(start)
 let {x,z,u,w}=start
 for(let i=0;i<3;i++){
   const priorX=x,priorU=u
   x=-z;z=priorX;u=-w;w=priorU
   const actual=run({x,z,u,w})
   assert.equal(actual.next,ref.next)
   assert.equal(actual.ticks,ref.ticks)
   assert(Math.abs(actual.minH-ref.minH)<1e-10)
 }
}
hole.slope=originalSlope

const speeds=[.24,.45,.7,1,1.3,1.6,2,2.5,3.2,4]
const offsets=[0,.015,.030,.042,.050,.056,.060,.065,.071,.075,.077,.078,.079,.083,.092]
const slopes=[hole.slope,[0,0,0],[.020,-.030,0],[-.020,.030,0]]
let checks=0,captures=0,escapes=0,misses=0
for(const slope of slopes){
 hole.slope=slope
 for(const speed of speeds){
   for(const x of offsets){
     let other
     for(const sign of x?[-1,1]:[1]){
       const start=putt(x*sign,speed,.096)
       const result=run(start)
       if(result.next==='Captured')captures++
       else if(result.entry)escapes++
       else misses++
       if(slope===slopes[1]){
         if(x>=mouth)assert(!result.entry&&!result.peakRim)
         if(other){
           assert.equal(other.next,result.next)
           assert(Math.abs(other.x+result.x)<1e-10)
           assert(Math.abs(other.z-result.z)<1e-10)
         }
       }
       for(const clock of clocks.slice(1))assert.deepEqual(run(start,clock),result)
       checks+=clocks.length
       other=result
     }
   }
 }
}
hole.slope=slopes[0]
console.log({checks,captures,escapes,misses,slopes,speeds,offsets,clocks})
