// A fixed set of hole conditions: the pines shelter 10, 12 and 15,
// while the last three shots across open water need a deliberate line.
// Vectors point downwind on the course map (+x right, -z up), in mph.
// A replay and a practice round face the same challenge as the scorecard.
const winds = {
  1:[-2.1,-.6],2:[1.6,1.2],3:[-3.3,1.1],
  4:[3.7,-1.9],5:[-2.8,-2.1],6:[1.2,.5],
  7:[-3.1,-.8],8:[4.1,.9],9:[-2.3,1.2],
  10:[ 1.8,-1.2], 11:[-3.0,  .9], 12:[-1.0,-1.8],
  13:[ 4.2, 1.8], 14:[-3.8,-1.5], 15:[ 2.1, 1.3],
  16:[ 6.4,-2.4], 17:[ 5.4, 1.5], 18:[-6.8,-2.6]
}
export function breeze(number){
  const [x,z]=winds[number]
  return {x,z}
}

// Yards of drift per mph. A chip spends most of its flight down in the
// lee of the turf; don't let a short pitch blow backwards in a headwind.
// The predictor, impact curve and full flight all use this same amount.
export const driftFactor=(d,time)=>.42*time*Math.min(1,d/80)

// Coarse caddie read, relative to the selected line, not an ideal target.
// The main compass stays in map coordinates even in the side camera.
export function windRead(shot,wind,aim){
  const k=driftFactor(shot.d,shot.time), c=Math.cos(aim),s=Math.sin(aim)
  const across=Math.round(k*(wind.x*c+wind.z*s))
  const along=Math.round(k*(wind.x*s-wind.z*c))
  const parts=[]
  if(across)parts.push(Math.abs(across)+(across>0?' right':' left'))
  if(along)parts.push(Math.abs(along)+(along>0?' long':' short'))
  return parts.length?parts.join(' · '):'<1'
}
