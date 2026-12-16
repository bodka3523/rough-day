import {driftFactor} from './breeze.js'
// Blue tees. These are design presets in yards for a skilled amateur.
// A stock carry is a full clean strike in still air, measured to FIRST
// contact. Putter's number is a flat-green stopping distance instead.
export const stockProfile='Skilled amateur · Stock carry in yards · Clean lie, no wind'
const bag=[
 // Name, code, carry, loft, flight seconds / sqrt(yd), clean spread,
 // horizontal + vertical bounce velocity (yd/s), rough + deep rough factors.
 // Ordinary rough costs about 20% of clean carry. Long clubs lose a
 // little more; hybrids remain the best long recovery from deep rough.
 // Lower retention already widens the landing ellipse in plan().
 ['Driver',        'D', 245,10.5,.318,.044,10.40,2.23,.76,.25],
 ['3 Wood',       '3W', 228,15,  .350,.039, 8.70,2.28,.77,.35],
 ['5 Wood',       '5W', 213,18,  .371,.036, 7.36,2.11,.78,.42],
 ['3 Hybrid',     '3H', 204,20,  .380,.031, 6.14,1.98,.81,.61],
 ['4 Hybrid',     '4H', 192,23,  .405,.029, 5.10,1.76,.82,.66],
 ['4 Iron',       '4i', 194,22,  .352,.037, 6.60,2.05,.78,.45],
 ['5 Iron',       '5i', 185,25,  .368,.034, 5.84,1.94,.79,.49],
 ['6 Iron',       '6i', 176,28,  .385,.030, 5.02,1.84,.80,.53],
 ['7 Iron',       '7i', 166,31,  .400,.027, 4.24,1.70,.80,.57],
 ['8 Iron',       '8i', 156,34,  .415,.024, 3.50,1.56,.81,.62],
 ['9 Iron',       '9i', 146,38,  .430,.022, 2.72,1.46,.81,.66],
 ['Pitching wedge','PW',130,46,  .490,.021, 2.13,1.08,.82,.70],
 ['Sand wedge',   'SW',  92,54,  .620,.020, 1.48, .68,.83,.74],
 ['Putter',       'PT',  24, 3,  0,   .004, 0,    0,  .82,.57]
]
const specs=new Map(bag.map(([name,code,carry,loft,flight,spread,run,hop,rough,deep])=>
 [name,{code,carry,loft,flight,spread,run,hop,rough,deep}]))
const field=key=>Object.fromEntries([...specs].map(([name,c])=>[name,c[key]]))
export const clubs=field('carry'), shortNames=field('code'), lofts=field('loft')

// Shared by the normal bag and the island's high, soft sand shots.
export const bunkerCarryFactor=.95
function lieFactor(c,ground){
 switch(ground){
   case 'Bunker':return bunkerCarryFactor
   case 'Deep rough':
   case 'Deep Rough':return c.deep
   case 'Rough':return c.rough
   case 'Fringe':return .97
   default:return 1
 }
}

// Select the shortest playable stock carry with a sliver of meter headroom.
// A 4H can be the longest playable option in heavy grass.
export function recommend(distance,ground){
 if(ground==='Green')return 'Putter'
 let best,longest=0,nearest=Infinity
 for(const [name,c] of specs){
   if(name==='Putter'||(name==='Driver'&&ground!=='Tee'))continue
   const available=c.carry*lieFactor(c,ground)
   if(available*.98>=distance&&available<nearest){
     nearest=available
     best=name
   }else if(nearest===Infinity&&available>longest)best=name
   longest=Math.max(longest,available)
 }
 return best
}

export function plan(club,power,aim,wind,ground,error=0,side=0){
 const c=specs.get(club)
 const putt=club==='Putter', bunker=ground==='Bunker'
 const factor=lieFactor(c,ground)
 // One loss, applied here and only here. The recommendation, landing
 // ellipse and shot all go through this same function with the raw power.
 const spread=c.spread+(1-factor)*.26
 const d=c.carry*power*factor*(1+error*spread)
 const angle=aim+side*spread*.68
 const time=putt?0:Math.sqrt(d)*c.flight
 // On a small pitch, less speed survives the initial turf impact.
 const drift=driftFactor(d,time)
 const energy=Math.min(1,Math.sqrt(d/75))
 const soft=club==='Sand wedge'
 return {
   dx:d*Math.sin(angle)+wind.x*drift,
   dz:-d*Math.cos(angle)+wind.z*drift,
   time,d,spread,soft,
   bounceSpeed:c.run*(bunker&&!soft?.88:1)*energy,
   bounceHeightSpeed:c.hop*energy
 }
}

export function landing(shot,ground){
 const speed=shot.bounceSpeed,vertical=shot.bounceHeightSpeed
 switch(ground){
   case 'Bunker':return {speed:Math.min(.35,speed*.20),vertical:Math.min(.24,vertical*.26)}
   case 'Deep rough':
   case 'Deep Rough':return {speed:speed*.30,vertical:vertical*.32}
   case 'Rough':return {speed:speed*.59,vertical:vertical*.66}
   case 'Fringe':return {speed:speed*.84,vertical:vertical*.85}
   default:return {speed,vertical}
 }
}

export function resistance(ground){
 switch(ground){
   case 'Green':return 1.05
   case 'Fringe':return 1.95
   case 'Fairway':return 2.8
   case 'Walkway':return 1.7
   case 'Bunker':return 10
   case 'Deep Rough':
   case 'Deep rough':return 7.8
   default:return 5
 }
}
