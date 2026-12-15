import opening from './front-a.js'
import turn from './front-b.js'
import outward from './front-c.js'
import first from './holes-a.js'
import middle from './holes-b.js'
import last from './holes-c.js'
const island={number:17,par:3,yards:128,title:'Island Green',tip:'Choose the middle of the island. Water guards the entire green.'}
export const holes=[...opening,...turn,...outward,...first,...middle,...last,island].sort((a,b)=>a.number-b.number)
const id=Number(new URLSearchParams(location.search).get('hole'))
export const hole=holes.find(h=>h.number===id)||null
export const island17=hole===island
