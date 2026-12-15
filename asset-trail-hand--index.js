import * as T from './three.module.js'
import {coords,indices,pigment} from './asset-trail-hand--skin.js'

// One uncapped mesh. The first twenty rings are driven by the wrist arc;
// the next ring follows the tangent into the Blender hand's open edge.
export function trailHand(hand){
 const decode=(s,F)=>new F(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(Float32Array.from(decode(coords,Int16Array),n=>n*.01),3))
 g.setIndex(new T.BufferAttribute(decode(indices,Uint16Array),1))
 hand.palm=g
 hand.circulation=Float32Array.from(decode(pigment,Uint8Array),n=>n/128)
 hand.join=20*32
 return hand
}
