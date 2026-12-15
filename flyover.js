import {artPilot} from './creek-art.js'
// The camera follows a smoothed fairway centreline, including the carry
// between the tee and the first fairway cut. #17 has a straight water carry.
const sheet=document.createElement('link')
sheet.rel='stylesheet'
sheet.href=new URL('./flyover.css',import.meta.url).href
document.head.append(sheet)

const flight=4.8,duration=5.4
function smooth(t){
 t=Math.min(1,Math.max(0,t))
 return t*t*(3-2*t)
}
export function flyover(hole,skip){
 const route=[...(hole.fairway||[[0,0]]),[0,hole.yards]]
 function xAt(z){
   if(z<=0||z>=hole.yards)return 0
   const i=route.findIndex(row=>row[1]>=z)
   const [x,a]=route[i-1],[y,b]=route[i]
   return x+(y-x)*(z-a)/(b-a)
 }
 function centre(z){
   // A wider smoothing kernel at cruising height prevents fast pans
   // when two short routing segments meet at the corner of a dogleg.
   const step=Math.min(11,z/4,(hole.yards-z)/4)
   if(step<=0)return 0
   let x=0
   for(let i=-4;i<=4;i++)x+=xAt(z+i*step)*(5-Math.abs(i))
   return x/25
 }
 const deck=document.createElement('div')
 deck.id='holeFlyover'
 deck.innerHTML=`<div class="flyCaption">
   <div>Hole ${hole.number} <i></i> Par ${hole.par} <i></i> ${hole.yards} yd</div>
   <strong></strong>
  </div>
  <button type="button" id="skipFlyover">Skip <span aria-hidden="true">→</span></button>
  <div class="flyProgress"></div>`
 deck.querySelector('strong').textContent=hole.title
 const strategy=artPilot(hole.number)?.tip
 if(strategy){
   const note=document.createElement('p')
   note.className='flyStrategy'
   note.textContent=strategy
   deck.querySelector('.flyCaption').append(note)
 }
 const progress=deck.querySelector('.flyProgress')
 deck.querySelector('button').onclick=skip
 const playing=document.getElementById('playing')
 playing.inert=true
 playing.style.visibility='hidden'
 document.body.append(deck)
 let still
 return {
   duration,
   camera(time,eye,target){
     const t=smooth(time/flight)
     // Clear the galleries, skim the landing area, then settle just
     // short of the putting surface with the flag centred in frame.
     const z=(hole.yards+18)*(1-t)+23*t
     const reach=Math.min(82,hole.yards*.3)
     const look=Math.max(0,z-reach)
     const elevation=21+Math.min(37,hole.yards*.085)*Math.sin(Math.PI*t)+7*(1-t)
     eye.set(centre(z)-9*(1-t),elevation,z)
     target.set(centre(look),0,look)
     progress.style.transform='scaleX('+Math.min(1,time/duration)+')'
     if(still)still.style.opacity=1-smooth((time-flight)/(duration-flight))
     return !still
   },
   afterRender(time,frame){
     // Hold just one rendered green frame for the dissolve. Returning
     // down the entire fairway in half a second is disorienting.
     if(time<flight||still)return
     still=document.createElement('canvas')
     still.width=frame.width;still.height=frame.height
     still.getContext('2d').drawImage(frame,0,0)
     deck.prepend(still)
   },
   close(){
     deck.remove()
     playing.style.removeProperty('visibility')
     playing.inert=false
   }
 }
}
