import {artPilot} from './creek-art.js'
import {hole} from './holes.js'
import {early} from './art-early.js'
import {middle} from './art-middle.js'
import {closing} from './art-closing.js'

// Loaded once per hole. All art direction uses the course coordinate system.
// Individual cuts and outer shade keep the open water holes distinct
// from the enclosed corridors. Coordinates stay fixed to the terrain.
const front=[
  // mow, angle, warmth, first cut, shade, blossoms, contact
  [.95,.25,.12,1.08,.71,.62,.83],
  [.84,-.32,-.19,1.16,.67,.46,.80],
  [.78,.43,.16,.95,.69,.64,.78],
  [.85,-.21,-.15,.96,.78,.55,.8],
  [1,.32,.09,1.08,.73,.57,.81],
  [.88,-.38,-.20,1.15,.57,.42,.75],
  [.94,.08,.17,1,.68,.48,.84],
  [.8,-.28,-.06,1.19,.66,.58,.8],
  [.92,.38,.10,1.06,.71,.55,.83]
]
const courses={...early,...middle,...closing}
front.forEach(([mow,angle,warmth,cut,shade,bloom,ink],i)=>{
 courses[i+1]={mow,angle,warmth,cut,shade,bloom,ink}
})
export const pilot=artPilot(hole?.number)
const base=courses[hole?.number]??courses[17]
export const art=pilot?{...base,mow:base.mow*pilot.mow,green:pilot.green}:base
