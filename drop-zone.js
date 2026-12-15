// Rough Day local option, not a simulation of an official tournament ruling.
// The mainland end of the existing path has a playable grass apron; use the
// same surveyed spot as its far-end path relief, but only AFTER a water penalty.
import {access,pathRelief,lie} from './course.js'
const zone=pathRelief(access.start,access.z(access.start))
const distance=Math.hypot(zone.x,zone.z)
export function islandDropOption(island17,notice,choose){
 const choices=document.createElement('div')
 choices.id='waterChoices'
 choices.setAttribute('role','group')
 choices.setAttribute('aria-label','Water relief options')
 function action(id,text,detail,place){
   const button=document.createElement('button')
   button.id=id;button.type='button'
   const label=document.createElement('span')
   label.textContent=text
   const location=document.createElement('span')
   location.className='relief-detail'
   location.textContent=detail
   button.append(label,location)
   button.onclick=()=>choose(place)
   return button
 }
 choices.append(
   action('takeDrop','Drop','Drop zone · '+Math.round(distance)+' yd',zone),
   action('stayHere','Stay','Replay from here',null)
 )
 return {
   eligible(p){
     // No back-and-forth on the same penalty, and no offer from the zone itself.
     return island17&&lie(zone.x,zone.z)==='Rough'&&Math.hypot(p.x-zone.x,p.z-zone.z)>.01
   },
   show(enabled){
     if(enabled&&!choices.isConnected)notice.append(choices)
     if(!enabled&&choices.isConnected)choices.remove()
   }
 }
}
