import {shotOutlook} from './shot-outlook.js'
import {hole} from './holes.js'
import {waterEdge,routedLie,out,fairEdge} from './routing.js'

const LIVE_LIES=new Set(['Fairway','Rough','Deep rough','Bunker'])
const TITLE='Second-shot options'
const roughYards=d=>'~'+Math.max(5,5*Math.round(d/5))
const leftYards=p=>roughYards(Math.hypot(p.x,p.z))+' left'
export function approachStrategy(position,heading,stockCarry,strokes,lie,spread=.04){
 if(hole?.number!==9||strokes!==1||!LIVE_LIES.has(lie)||position.z<202||position.z>385||
    Math.cos(heading)<.28||!Number.isFinite(stockCarry)||stockCarry<25)return null
 const p=position,s=Math.sin(heading),c=Math.cos(heading)
 const point=(d,across=0)=>({x:p.x+s*d+c*across,z:p.z-c*d+s*across,d})
 const cast=Math.min(420,Math.max(stockCarry+32,(p.z+10)/c))
 let entry=null,exit=null,bunker=null,inStartingBunker=lie==='Bunker'
 for(let d=1;d<=cast;d++){
   const {x,z}=point(d),water=waterEdge(x,z)<0
   if(water&&entry===null)entry=d
   if(!water&&entry!==null&&exit===null)exit=d
   const inSand=!water&&routedLie(x,z)==='Bunker'
   if(!inSand)inStartingBunker=false
   if(!inStartingBunker&&inSand&&bunker===null&&(entry===null||exit!==null))bunker=d
 }
 const targetLie=q=>out(q.x,q.z,0)?'OB':routedLie(q.x,q.z)
 const cap=Math.floor(stockCarry/5)*5
 let attack=point(cap)
 attack.lie=targetLie(attack)
 // Mark hazards in the carry footprint and first 20 yards of possible
 // release rather than promising a center-line finish. Not a roll forecast.
 const side=Math.max(8,cap*spread),rise=Math.max(8,cap*spread)
 const risks=new Set()
 for(const d of [cap-rise,cap,cap+rise,cap+20]){
   for(const a of [-side,0,side])risks.add(targetLie(point(d,a)))
 }
 attack.risk=risks.has('Water')?'water risk':risks.has('OB')?'OB risk':
   risks.has('Bunker')?'sand risk':risks.has('Deep rough')?'deep rough nearby':attack.lie.toLowerCase()
 if(entry!==null&&(exit===null||cap<exit+3))attack=null
 const desired=cap-40,limit=attack?cap-25:cap
 let layup=null,best=Infinity
 for(let d=25;d<=limit;d+=5){
   const q=point(d)
   if(targetLie(q)!=='Fairway'||fairEdge(q.x,q.z)>-2||waterEdge(q.x,q.z)<3||
      [-4,4].some(a=>['Bunker','Water','OB'].includes(targetLie(point(d,a))))||
      [-4,4].some(a=>['Bunker','Water','OB'].includes(targetLie(point(d+a)))))continue
   const score=Math.abs(d-desired)
   if(score<best){layup={...q,lie:'Fairway'};best=score}
 }
 return {entry,exit,bunker,layup,attack}
}

export function attachApproachStrategy(chart,choose){
 const style=document.createElement('link')
 style.rel='stylesheet';style.href=new URL('./approach-strategy.css',import.meta.url).href
 document.head.append(style)
 const finish=document.createElement('div')
 finish.id='rdFinish';finish.hidden=true
 chart.append(finish)
 let panel,cacheKey='',last=null
 if(hole?.number===9){
   panel=document.createElement('div')
   panel.id='approachStrategy'
   panel.hidden=true
   panel.setAttribute('role','group')
   panel.setAttribute('aria-label',TITLE)
   panel.innerHTML='<strong>'+TITLE+'</strong><span></span>'+
     '<button type="button" class="rdLay"></button><button type="button" class="rdAttack"></button>'
   chart.append(panel)
   for(const [i,key] of ['layup','attack'].entries()){
     panel.children[2+i].onclick=()=>{
       if(!panel.hidden&&last?.[key])choose(last[key].d)
     }
   }
 }
 return (position,heading,stockCarry,strokes,lie,show,spread,preview,distance,club,wind)=>{
   finish.hidden=!preview
   if(preview){
     const {run,result,risk,hint}=preview
     finish.classList.toggle('atRisk',!!risk)
     const label=risk==='Bank'?'OB':risk==='Bunker'?'Sand':risk
     finish.textContent=(hint?label+' risk · '+hint:
       'Roll ~'+run+' yd · '+(risk?label+' risk':result))
     finish.title='Clean strike estimate: open circle = carry with wind, dot = end of roll. Dispersion varies.'
   }
   if(!panel)return null
   if(!show){panel.hidden=true;return null}
   const key=[position.x,position.z,heading,stockCarry,strokes,lie,spread,club,wind.x,wind.z].join('|')
   if(cacheKey!==key){
     cacheKey=key
     last=approachStrategy(position,heading,stockCarry,strokes,lie,spread)
     if(last){
       const {entry,exit,layup,attack}=last
       panel.children[1].textContent=entry===null?'No creek on line':exit===null?
         'Creek: no exit':'Clear creek: '+roughYards(exit)+' yd'
       for(const [i,q] of [layup,attack].entries()){
         const b=panel.children[i+2]
         const look=q&&shotOutlook(position,club,q.d/stockCarry,heading,wind)
         const surface=look?.risk||look?.result
         const risk=surface==='Bunker'?'Sand risk':look?.risk?surface+' risk':surface
         b.disabled=!look
         b.innerHTML='<b>'+(i?'Attack':'Lay up')+'</b> '+(q?q.d+' yd':'')+
           '<span>'+(look?risk+' · '+leftYards(look.end):i?'Beyond carry':'No clear shelf')+'</span>'
       }
     }
   }
   panel.hidden=!last
   if(!last)return null
   for(const [i,q] of [last.layup,last.attack].entries())
     panel.children[2+i].setAttribute('aria-pressed',String(!!q&&Math.abs(distance-q.d)<.01))
   return last
 }
}
