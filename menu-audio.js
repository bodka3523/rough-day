// Sunday Turn: original 16-bar, 90 bpm fingerpicked guitar, bass and keys.
// This module is initialized by the clubhouse only. No course audio or controls here.
export function startClubhouseAudio(){
  const menu=document.querySelector('#clubhouse')
  const Audio=window.AudioContext||window.webkitAudioContext
  if(!Audio||!menu||menu.hidden||document.getElementById('clubhouseSound'))return

  const button=document.createElement('button')
  button.id='clubhouseSound'
  button.type='button'
  button.setAttribute('aria-keyshortcuts','M')
  button.append(document.querySelector('#sound svg').cloneNode(true))
  menu.querySelector('.courseCover').append(button)

  let context,music,master,trackRequested=false,muted=false,departing=false
  function syncPreference(){
    try{muted=localStorage.getItem('roughDayMuted')==='1'}catch{}
  }
  function update(){
    const audible=!muted&&context?.state==='running'
    const label=audible?'Mute sound':'Enable sound'
    button.setAttribute('aria-pressed',String(audible))
    button.setAttribute('aria-label',label)
    button.title=label+' (M)'
  }
  // Never transfer the backing track until a real player gesture unlocks
  // audio. Menu arrival can render without creating an AudioContext.
  function startTrack(){
    if(trackRequested||muted||departing||document.hidden||context?.state!=='running')return
    trackRequested=true
    fetch(new URL('./audio-sunday-turn.wav',import.meta.url))
      .then(response=>response.arrayBuffer())
      .then(data=>context.decodeAudioData(data))
      .then(buffer=>{
        const source=context.createBufferSource()
        source.buffer=buffer;source.loop=true;source.connect(music);source.start()
      }).catch(()=>{}) // Missing backing track must never block play.
  }
  function unlock(leaving=false){
    if(muted||departing||document.hidden)return
    if(!context){
      try{context=new Audio()}catch{return}
      master=context.createGain()
      master.connect(context.destination)
      music=context.createGain()
      music.gain.value=.18
      music.connect(master)
      context.onstatechange=()=>{update();startTrack()}
    }
    master.gain.setTargetAtTime(1,context.currentTime,.012)
    if(context.state!=='running')context.resume().catch(()=>{})
    update();if(!leaving)startTrack()
  }
  // Two short damped wood resonances; the tee-off resolves to a bright D.
  function cue(start=false){
    if(muted||!context||document.hidden)return
    const now=context.currentTime
    function pluck(hz,offset,volume,length){
      const tone=context.createOscillator()
      const env=context.createGain()
      const t=now+offset
      tone.frequency.setValueAtTime(hz*1.04,t)
      tone.frequency.exponentialRampToValueAtTime(hz,t+.014)
      env.gain.setValueAtTime(0,t)
      env.gain.linearRampToValueAtTime(volume,t+.002)
      env.gain.exponentialRampToValueAtTime(.0001,t+length)
      tone.connect(env).connect(master)
      tone.start(t)
      tone.stop(t+length)
    }
    pluck(461,0,.115,.066)
    pluck(1249,0,.054,.037)
    if(start){
      // Keep the two-note resolution, with a quick release before leaving.
      pluck(440,.004,.12,.081)
      pluck(587.33,.03,.11,.075)
    }
  }
  function toggle(){
    if(departing)return
    muted=!muted&&context?.state==='running'
    try{localStorage.setItem('roughDayMuted',muted?'1':'0')}catch{}
    if(muted)master.gain.setTargetAtTime(0,context.currentTime,.009)
    else{unlock();cue()}
    update()
  }
  const startsHole=target=>target.closest('#playQuick,#playNine,.holeLink,#instructions a[href^="?hole="]')
  button.onclick=toggle
  document.addEventListener('pointerdown',e=>{
    // Starting a hole needs its cue, not a fresh backing-track download.
    if(!button.contains(e.target)&&!startsHole(e.target))unlock()
  })
  document.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
    if(e.key.toLowerCase()==='m')toggle()
    else if(e.key==='Enter'&&(e.defaultPrevented||startsHole(e.target)))return
    else if(e.key!=='Tab'&&!button.contains(e.target))unlock()
  })
  document.addEventListener('click',e=>{
    const target=e.target.closest('a,button')
    if(!target||target===button||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.button!==0)return
    if(!startsHole(target)){unlock();cue();return}
    if(departing){e.preventDefault();return}
    unlock(true)
    if(!context||context.state==='closed'||muted)return
    e.preventDefault()
    departing=true
    music.gain.setTargetAtTime(0,context.currentTime,.021)
    cue(true)
    setTimeout(()=>location.assign(target.href),122)
  })
  function pause(){context?.suspend().catch(()=>{})}
  function enter(){
    departing=false
    syncPreference()
    if(music){
      music.gain.cancelScheduledValues(0)
      music.gain.setValueAtTime(.18,context.currentTime)
    }
    update()
    if(context)unlock()
  }
  document.addEventListener('visibilitychange',()=>document.hidden?pause():context&&unlock())
  window.addEventListener('pagehide',pause)
  window.addEventListener('pageshow',event=>{if(event.persisted)enter()})
  enter()
}
