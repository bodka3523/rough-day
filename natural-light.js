import * as T from './three.module.js'

// One display transform for all cameras, including the chase and overhead.
// Keep the sun vector in game.js shared with the course and reflection bakes.
export function gradeDaylight(renderer){
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=.87
}
export function dayRig(scene){
 // Broad blue skylight and grass bounce lift the golfer's unlit side.
 // The weak opposite fill separates dark crowns from the tree line.
 scene.add(new T.HemisphereLight(0xbddaff,0xc4b794,.86))
 const bounce=new T.DirectionalLight(0xbad8f8,.36)
 bounce.position.set(-4,2,-5)
 scene.add(bounce)
 const sun=new T.DirectionalLight(0xffe8cc,3.45)
 scene.add(sun,sun.target)
 return sun
}
