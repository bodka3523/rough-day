import {art} from './course-art.js'
import * as T from './three.module.js'

// One distant-light cascade, independent of the player shadow camera. Bake
// the actual scenery once, before the player, ball and animated flag exist.
// A sheared ortho projection gives the available texels to the long axis of
// the hole; the third coordinate still records the height of the blocker.
export function courseDaylight(scene,renderer,sun,yards){
 if(!renderer.capabilities.isWebGL2)return
 const length=yards+124,width=202,centre=yards*.5-10
 const w=1280,h=Math.min(2560,Math.round(length*w/width))
 const target=new T.WebGLRenderTarget(w,h,{format:T.RedFormat})
 const depth=target.depthTexture=new T.DepthTexture(w,h)
 depth.compareFunction=T.LessEqualCompare
 depth.minFilter=depth.magFilter=T.LinearFilter
 const camera=new T.OrthographicCamera(-width/2,width/2,length/2,-length/2,.1,96)
 const sx=sun.x/sun.y,sz=sun.z/sun.y
 camera.position.set(64*sx,64,centre+64*sz)
 camera.up.set(0,0,-1)
 camera.lookAt(camera.position.x,0,camera.position.z)
 camera.projectionMatrix.elements[8]=-2*sx/width
 camera.projectionMatrix.elements[9]=2*sz/length
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 camera.updateMatrixWorld()
 const projector=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 const solid=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 const turf=new Set(),hidden=[],replaced=[]
 const previous=renderer.getRenderTarget(),shadows=renderer.shadowMap.enabled
 try{
   scene.traverse(obj=>{
     if(!obj.visible||!obj.material)return
     const m=obj.material,key=m.customProgramCacheKey?.()
     const grass=key==='island'||key==='bank'||key==='routed'
     if(grass)turf.add(m)
     if(grass||!obj.isMesh||m.isShaderMaterial||m.transparent||obj.geometry.isInstancedBufferGeometry){
       hidden.push(obj);obj.visible=false
     }else if(!obj.name.startsWith('Grove ')&&obj.name!=='Routed woodlands'){
       // Retain alpha-tested leaf cutouts, not the opaque supporting quads.
       replaced.push([obj,m]);obj.material=solid
     }
   })
   renderer.shadowMap.enabled=false
   renderer.setRenderTarget(target)
   renderer.render(scene,camera)
 }finally{
   renderer.setRenderTarget(previous)
   renderer.shadowMap.enabled=shadows
   for(const obj of hidden)obj.visible=true
   for(const [obj,m] of replaced)obj.material=m
   solid.dispose()
 }
 for(const material of turf){
   const compile=material.onBeforeCompile
   material.onBeforeCompile=function(shader,r){
     compile.call(this,shader,r)
     shader.uniforms.sceneryDepth={value:depth}
     shader.uniforms.sunProjection={value:projector}
     shader.uniforms.shadowStep={value:new T.Vector2(1/w,1/h)}
     shader.fragmentShader=`
       uniform highp sampler2DShadow sceneryDepth;
       uniform mat4 sunProjection;
       uniform vec2 shadowStep;
       float sceneryShadow(vec3 world){
         vec3 q=(sunProjection*vec4(world,1.)).xyz*.5+.5;
         vec2 edge=abs(q.xy-.5);
         float fade=1.-smoothstep(.46,.5,max(edge.x,edge.y));
         // Retain the low-frequency canopy atlas at extreme minification;
         // don't let individual leaf shadows shimmer in a moving flyover.
         fade*=1.-smoothstep(1.75,7.,max(fwidth(q.x)/shadowStep.x,fwidth(q.y)/shadowStep.y));
         if(fade<=0.)return 0.;
         q.z-=.00085;
         // One hardware-filtered comparison (bilinear 2x2 PCF).
         return fade*(1.-texture(sceneryDepth,q));
       }
     `+shader.fragmentShader.replace('#include <normal_fragment_begin>',`
       // Broken sunlight in course coordinates, never a camera vignette.
       // The close-cut putting surface retains even light for reading lines.
       float sunBreak=.55*sin(dot(field,vec2(.082,.061))+.67*sin(field.y*.103))
                     +.45*sin(dot(field,vec2(.139,-.083))+.41*sin(field.x*.251));
       float cloudCover=smoothstep(.05,.89,sunBreak+.18*patchy)*smoothstep(9.,30.,length(field));
       cloudCover*=smoothstep(3.,14.,length(field-vec2(0.,${Number(yards).toFixed(2)})));
       float glint=smoothstep(.18,.96,-sunBreak+.12*patchy);
       // Keep the first cut cool and dark next to short, sunlit turf.
       // Use the existing filtered blade slope, avoiding new texture taps.
       vec3 grassLight=mix(vec3(1.09,1.,1.22),vec3(.86,.84,1.12),wild);
       grassLight+=glint*vec3(.145,.12,.045);
       diffuseColor.rgb*=mix(vec3(1.),grassLight,leafCover);
       diffuseColor.rgb*=1.+leafCover*clamp(.17*patchy+.26*relief.x+.08*mottling,-.15,.15);
       float underTree=sceneryShadow(vec3(field.x,elevation,field.y));
       diffuseColor.rgb*=mix(vec3(1.),vec3(.60,.70,.84),cloudCover);
       diffuseColor.rgb*=mix(vec3(1.),vec3(.53,.64,.82),underTree*${art.shade.toFixed(3)});
       #include <normal_fragment_begin>
     `)
   }
 }
 // Queue scene programs while CPU work on the golfer and yardage map is
 // still ahead. Three selects linear shaders on an offscreen target and
 // tone-mapped shaders on the display. Reuse the bake target for selection
 // only: compile() never draws or modifies the baked shadow texture.
 if(renderer.extensions.has('KHR_parallel_shader_compile')){
   try{
     renderer.setRenderTarget(target)
     renderer.compile(scene,camera)
   }finally{
     renderer.setRenderTarget(previous)
   }
   renderer.compile(scene,camera)
   renderer.getContext().flush()
 }
}
