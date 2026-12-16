import {artPilot} from './creek-art.js'
import {hole} from './holes.js'
import {early} from './art-early.js'
import {middle} from './art-middle.js'
import {closing} from './art-closing.js'

// Loaded once per hole. All art direction uses the course coordinate system.
// Individual cuts and outer shade keep the open water holes distinct
// from the enclosed corridors. Coordinates stay fixed to the terrain.
// "lane" is a single mower pass in yards, not a full light/dark pair.
// Alternate forehand and reverse diagonals so adjacent drives never
// present the same pattern. Par threes get quieter, shorter passes.
const front=[
 // mow, angle, warmth, cut, shade, bloom, ink, lane
 [1.00,  .13,  .55, 1.10, .63, .62, .83, 6.8], // Opening Bend
 [ .91,-1.24, -.32, 1.22, .57, .46, .80, 7.6], // The Elbow
 [ .73,  .57,  .32,  .95, .63, .64, .78, 5.2], // Crescent
 [ .97, -.66, -.49, 1.04, .69, .55, .80, 6.1], // Cross Creek
 [1.04,  .20,  .64, 1.12, .67, .57, .81, 7.1], // Twin Lakes
 [ .95,-1.12, -.62, 1.18, .45, .42, .75, 5.7], // The Glade
 [1.00, -.51,  .36,  .97, .63, .48, .84, 5.1], // Between the Banks
 [ .76,-1.46, -.46, 1.19, .59, .58, .80, 4.8], // The Horseshoe
 [1.05,  .26,  .49, 1.10, .63, .55, .83, 7.9]  // The Crossing
]
const courses={...early,...middle,...closing}
front.forEach(([mow,angle,warmth,cut,shade,bloom,ink,lane],i)=>{
 courses[i+1]={mow,angle,warmth,cut,shade,bloom,ink,lane}
})
export const pilot=artPilot(hole?.number)
const base=courses[hole?.number]??courses[17]
export const art=pilot?{...base,mow:base.mow*pilot.mow,green:pilot.green}:base

// A cool evergreen canopy on the enclosed holes, honey-tipped oaks on
// open ground. Color in broad stands rather than adding noise per leaf.
// Applied once, to existing instance colors. The world-space phase joins
// the playable groves to the forest on the far side of the white stakes.
export function woodlandTint(color,x,z,pine=false){
 const phase=(hole?.number??17)*2.4
 const stand=.62*Math.sin(.046*x+.021*z+phase)+.38*Math.cos(.031*x-.063*z+phase)
 const falloff=pilot?.kind==='pine'?-.23:pilot?.kind==='open'?.18:0
 const warmth=.54*art.warmth+.49*stand+falloff+(pine?-.32:.16)
 const value=1.+.10*stand+(pine?-.06:.03)
 color.r*=value*(1.+.28*warmth)
 color.g*=value
 color.b*=value*(1.-.32*warmth)
 return color
}
