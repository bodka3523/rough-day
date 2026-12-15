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

export function attachApproachStrategy(chart){
 let panel,cacheKey='',last=null,renderedKey=''
 if(hole?.number===9){
   panel=document.createElement('div')
   panel.id='approachStrategy'
   panel.hidden=true
   panel.setAttribute('aria-label',TITLE)
   chart.append(panel)
   const style=document.createElement('link')
   style.rel='stylesheet';style.href=new URL('./approach-strategy.css',import.meta.url).href
   document.head.append(style)
 }
 return (position,heading,stockCarry,strokes,lie,show,spread)=>{
   if(!panel)return null
   if(!show){panel.hidden=true;return null}
   const key=[position.x,position.z,heading,stockCarry,strokes,lie,spread].join('|')
   if(cacheKey!==key){
     cacheKey=key
     last=approachStrategy(position,heading,stockCarry,strokes,lie,spread)
   }
   panel.hidden=!last
   if(!last)return null
   if(renderedKey!==key){
     renderedKey=key
     const {entry,exit,bunker,layup,attack}=last
     const hitWater=entry===null?'No creek on this line':exit===null?
       'Creek starts '+roughYards(entry)+' yd · no exit on this line':
       'Creek '+roughYards(entry)+' yd · clear '+roughYards(exit)+' yd'
     const sand=bunker===null?'': 'Sand on line '+roughYards(bunker)+' yd'
     const lay=layup?roughYards(layup.d)+' yd · fairway · '+leftYards(layup):'No safe shelf on this line'
     const go=attack?roughYards(attack.d)+' yd · '+attack.risk+' · '+leftYards(attack):'Beyond this club’s carry'
     panel.innerHTML='<strong>'+TITLE+'</strong><span>'+hitWater+'</span>'+
       (sand?'<span>'+sand+'</span>':'')+
       '<span><b class="rdLay">Lay up</b> '+lay+'</span>'+
       '<span><b class="rdAttack">Attack</b> '+go+'</span>'+
       '<small>Carry estimate · risk includes runout</small>'
   }
   return last
 }
}
