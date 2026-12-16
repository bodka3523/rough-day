import * as T from './three.module.js'

// One display transform for all cameras, including the chase and overhead.
// Keep the sun vector in game.js shared with the course and reflection bakes.
export function gradeDaylight(renderer){
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=.87
}
export function dayRig(scene){
 // A warm key and a cooler sky keep contours readable in shade. The
 // reflected ground is olive rather than a second blue fill on the golfer.
 scene.add(new T.HemisphereLight(0xa3ccff,0xc5b287,.89))
 const bounce=new T.DirectionalLight(0xadd8ff,.325)
 bounce.position.set(-4,2,-5)
 scene.add(bounce)
 const sun=new T.DirectionalLight(0xfff0d2,4.32)
 scene.add(sun,sun.target)
 return sun
}
