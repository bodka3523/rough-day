// Seconds in gallery.wav. The five stereo clips include natural fade-outs
// and a silent guard. Timing belongs to Web Audio, not a wall-clock timer.
const takes=new Map([
 ['bogey', [0,1.36]],
 ['great', [1.43,2.12]],
 ['par',   [3.62,2.53]],
 ['birdie',[6.22,3.35]],
 ['eagle', [9.64,4.17]]
])
export function galleryAudio(){
 let current,variation=0
 function stop(){
   if(!current)return
   const {source}=current
   current=null
   source.stop()
   source.disconnect()
 }
 function react(context,buffer,tier){
   const take=takes.get(tier)
   if(!take||!buffer||context?.state!=='running'||document.hidden)return false
   // Final scores replace any applause from the previous approach. A shot
   // can never play over the result, nor can repeated callbacks double it.
   if(current&&(tier==='great'||tier===current.tier))return false
   stop()
   const [offset,length]=take
   const source=context.createBufferSource()
   source.buffer=buffer
   // Subtle variation independent of the shot RNG.
   source.playbackRate.value=[1,.981,1.014,.991][variation++%4]
   source.connect(context.destination)
   current={source,tier}
   source.onended=()=>{
     if(current?.source===source)current=null
     source.disconnect()
   }
   // Let the cup's transient speak before the first claps.
   source.start(context.currentTime+(tier==='great'?.095:.28),offset,length)
   return true
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 window.addEventListener('pagehide',stop)
 return {react,stop}
}
