// Two local field recordings, independent of the shot samples. See audio/AMBIENCE-CREDITS.md.
export function createAmbience(){
 // Bring the outdoor bed up for small speakers without boosting shot effects.
 const windTrim=10**(8/20),birdTrim=10**(7/20)
 let context,enabled=false,breeze,birds,loop,call,last=-1,level=.032*windTrim
 // Don't consume the shot / course RNG when choosing an ambient cue.
 const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296
 function conditions(wind,lie){
   const exposure=lie==='Flight'?.74:lie==='Green'?.84:lie==='Rough'?1.1:1
   level=windTrim*(.022+.0045*Math.min(4,Math.hypot(wind.x,wind.z)))*exposure
   loop?.gain.gain.setTargetAtTime(level,context.currentTime,.55)
 }
 async function load(name){
   try{
     const response=await fetch(new URL('./audio-ambient-'+name+'.wav',import.meta.url))
     if(!response.ok)return
     const buffer=await context.decodeAudioData(await response.arrayBuffer())
     if(name==='breeze')breeze=buffer
     else birds=buffer
   }catch{return} // Missing scenery must not delay or disable gameplay sounds.
   sync()
 }
 function voice(buffer,volume){
   const source=context.createBufferSource(),gain=context.createGain()
   source.buffer=buffer
   gain.gain.value=volume
   source.connect(gain);gain.connect(context.destination)
   return {source,gain}
 }
 function release(track){
   if(!track)return
   track.source.onended=null
   track.source.stop()
   track.source.disconnect()
   track.gain.disconnect()
 }
 function sync(){
   if(!enabled||document.hidden||context.state!=='running'){
     release(loop);release(call)
     loop=call=null
     return
   }
   if(breeze&&!loop){
     loop=voice(breeze,0)
     loop.source.loop=true
     loop.gain.gain.setTargetAtTime(level,context.currentTime,.48)
     loop.source.start(0,random()*breeze.duration)
   }
   if(birds&&!call){
     // Four 4-second field takes. Always leave a quiet stretch between calls.
     const first=last===-1
     last=first?Math.floor(random()*4):(last+1+Math.floor(random()*3))%4
     const wait=first?1.2+random()*3:8+random()*16
     call=voice(birds,birdTrim*(last===3?.020:.034)*(.85+random()*.3))
     call.source.onended=()=>{
       call.gain.disconnect()
       call=null
       sync()
     }
     call.source.start(context.currentTime+wait,last*4,4)
   }
 }
 function start(ctx){
   if(!context){
     context=ctx
     document.addEventListener('visibilitychange',sync)
     context.addEventListener('statechange',sync)
     load('breeze')
     load('birds')
   }
   enabled=true
   sync()
 }
 function stop(){enabled=false;sync()}
 return {start,stop,conditions}
}
