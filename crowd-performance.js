// Score the result, not the swing animation. A ball which only flies over the
// green, plugs in a bunker or rolls into water shouldn't get applause.
export function goodShot({start,end,from,to,putt,carry,timing}){
 if(putt)return false
 const remaining=Math.hypot(end.x,end.z)
 const previous=Math.hypot(start.x,start.z)
 if(to==='Green'){
   // A nice wedge save and a close full approach both earn a short reaction.
   const radius=previous>=100?5:previous>=48?3.6:2
   return previous>=10&&carry>=8&&remaining<=radius&&remaining<previous*.34
 }
 if(to!=='Fairway'||from!=='Tee'||Math.abs(timing)>.12||carry<205)return false
 const travel=Math.hypot(end.x-start.x,end.z-start.z)
 return travel>=218&&previous-remaining>=200
}

export function scoreReaction(strokes,par){
 if(strokes===1||strokes<=par-2)return 'eagle'
 if(strokes<par)return 'birdie'
 if(strokes===par)return 'par'
 return 'bogey'
}
