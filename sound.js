import {cueGallery} from './crowd-performance.js'
import {galleryAudio} from './gallery-audio.js'
import {createAmbience} from './ambience.js'

// Local CC0 and CC BY 3.0 recordings; sources and edits are listed in audio/CREDITS.md.
// Tuples: sample, gain, optional playback rate. Keep the user's timed 9-iron take unmodified.
const clips={
 Driver:['driver',.82],
 '3 Wood':['wood',.78],
 '5 Wood':['wood',.74,1.055],
 '3 Hybrid':['hybrid',.73],
 '4 Hybrid':['hybrid',.70,1.045],
 '4 Iron':['iron',.76],
 '5 Iron':['iron',.73],
 '6 Iron':['iron',.71],
 '7 Iron':['iron',.69],
 '8 Iron':['iron',.66],
 '9 Iron':['iron',.72],
 'Pitching wedge':['pitch',.74],
 'Sand wedge':['wedge',.64],
 Putter:['putt',.40],
 downswing:['downswing',.048],
 divot:['turf',.64],
 sandStrike:['sand-strike',.42],
 Green:['green-hit',.43],
 Tee:['fairway-hit',.40,1.08],
 Fairway:['fairway-hit',.40],
 Walkway:['fairway-hit',.39,1.16],
 Fringe:['fairway-hit',.39,.94],
 Rough:['rough-hit',.39],
 'Deep rough':['rough-hit',.38,.88],
 'Deep Rough':['rough-hit',.38,.88],
 Bunker:['sand-hit',.38],
 Cup:['cup',.40],
 Water:['water',.32]
}

export function soundboard(button){
 const ambience=createAmbience(),gallery=galleryAudio()
 let context,muted=false
 try{muted=localStorage.getItem('roughDayMuted')==='1'}catch{}
 const buffers=new Map(),active=new Set()
 function label(){
   button.setAttribute('aria-pressed',String(!muted))
   const waiting=context?.state==='suspended'
   button.title=muted?'Enable sound (M)':waiting?'Click the course for sound · M to mute':'Mute sound (M)'
   button.setAttribute('aria-label',button.title)
 }
 async function load(name){
   try{
     const response=await fetch(new URL('./audio-'+name+'.wav',import.meta.url))
     if(!response.ok)return
     buffers.set(name,await context.decodeAudioData(await response.arrayBuffer()))
   }catch{
     // A missing sample must never block a shot or play after contact.
   }
 }
 function unlock(initial=false){
   if(muted||!window.AudioContext)return
   if(!context){
     context=new AudioContext({latencyHint:'interactive'})
     context.addEventListener('statechange',label)
     const names=new Set(Object.values(clips).map(([name])=>name))
     names.forEach(load)
     load('gallery')
   }
   // An allowed context runs on construction. If autoplay is blocked,
   // do not queue a resume on a later gesture that might be a mute.
   if(!initial&&context.state==='suspended')context.resume().catch(()=>{})
   ambience.start(context)
 }
 function react(tier){
   cueGallery(tier) // Muting audio should not freeze the gallery.
   return !muted&&gallery.react(context,buffers.get('gallery'),tier)
 }
 function clear(){
   gallery.stop()
   for(const source of active)source.stop()
   active.clear()
 }
 function play(event,level=1,offset=0){
   if(muted||context?.state!=='running'||!clips[event])return
   const [name,volume,rate=1]=clips[event],buffer=buffers.get(name)
   if(!buffer||offset>=buffer.duration)return
   const source=context.createBufferSource(),gain=context.createGain()
   source.buffer=buffer
   source.playbackRate.value=rate
   if(event==='divot'){
     // The recording starts with 14 ms of lead-in. Keep that bite behind
     // the face contact, then shorten the root tear for shallow chips.
     const now=context.currentTime
     const bite=volume*(.13+.87*level)
     gain.gain.setValueAtTime(bite,now)
     gain.gain.setValueAtTime(bite,now+.035+.095*level)
     gain.gain.linearRampToValueAtTime(0,now+.075+.142*level)
   }else gain.gain.value=volume*level
   source.connect(gain);gain.connect(context.destination)
   active.add(source)
   source.onended=()=>{active.delete(source);gain.disconnect()}
   source.start(0,offset)
   return true
 }
 button.onclick=()=>{
   muted=!muted;label()
   try{localStorage.setItem('roughDayMuted',muted?'1':'0')}catch{}
   if(muted){clear();ambience.stop()}
   else unlock()
   button.blur()
 }
 function activate(e){
   if(muted||!e.isTrusted||context?.state==='running'||button.contains(e.target))return
   if(e.type==='keydown'&&(e.repeat||e.metaKey||e.ctrlKey||e.altKey||e.key.toLowerCase()==='m'))return
   unlock()
 }
 // Mouse activation is on pointerdown; touch/pen activation is on release.
 for(const event of ['pointerdown','pointerup','keydown'])window.addEventListener(event,activate,true)
 unlock(true)
 label()
 return {unlock,play,react,clear,conditions:ambience.conditions}
}

