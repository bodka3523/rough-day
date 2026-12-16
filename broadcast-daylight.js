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
 // A small, fixed footprint in light space is stable as the camera moves.
 // On touch devices leave the filtering to the hardware's single PCF tap.
 const softEdges=!matchMedia('(pointer: coarse)').matches
 for(const material of turf){
   const compile=material.onBeforeCompile
   material.onBeforeCompile=function(shader,r){
     compile.call(this,shader,r)
     shader.uniforms.sceneryDepth={value:depth}
     shader.uniforms.sunAxis={value:new T.Vector2(sun.x,sun.z).normalize()}
     shader.uniforms.sunProjection={value:projector}
     shader.uniforms.shadowStep={value:new T.Vector2(1/w,1/h)}
     shader.fragmentShader=`
       uniform highp sampler2DShadow sceneryDepth;
       uniform mat4 sunProjection;
       uniform vec2 shadowStep,sunAxis;
       float sceneryShadow(vec3 world){
         vec3 q=(sunProjection*vec4(world,1.)).xyz*.5+.5;
         vec2 edge=abs(q.xy-.5);
         float fade=1.-smoothstep(.46,.5,max(edge.x,edge.y));
         // Retain the low-frequency canopy atlas at extreme minification;
         // don't let individual leaf shadows shimmer in a moving flyover.
         fade*=1.-smoothstep(1.75,7.,max(fwidth(q.x)/shadowStep.x,fwidth(q.y)/shadowStep.y));
         if(fade<=0.)return 0.;
         q.z-=.00085;
         ${softEdges?`
         // Four rotated bilinear taps; don't pay for another shadow pass.
         vec2 a=shadowStep*vec2(.78,.34),b=shadowStep*vec2(-.34,.78);
         float light=texture(sceneryDepth,q+vec3(a,0.))+texture(sceneryDepth,q-vec3(a,0.))
                    +texture(sceneryDepth,q+vec3(b,0.))+texture(sceneryDepth,q-vec3(b,0.));
         return fade*(1.-.25*light);`:`
         return fade*(1.-texture(sceneryDepth,q));`}
       }
     `+shader.fragmentShader.replace('#include <normal_fragment_begin>',`
       // Patchy skylight in yards, independent of the camera. Use the
       // existing filtered grain atlas instead of a periodic sine lattice.
       vec2 skyUV=mat2(.8,.6,-.6,.8)*field+vec2(${(yards*.73).toFixed(2)},0.);
       float skyPatch=.68*texture2D(grain,(skyUV*vec2(.021,.034)+vec2(31.,224.))/512.).r
                     +.32*texture2D(grain,(field*vec2(.075,.056)+vec2(121.,74.))/512.).r;
       // Let ribbons of sunlight cross the playing corridor. Cloud penumbra
       // varies with the terrain's world position, never the view or clock.
       // A clearing around both ends keeps cues on the tee and cup legible.
       float cloud=smoothstep(.30,.68,skyPatch);
       float openPlay=smoothstep(7.,24.,length(field))
                     *smoothstep(4.,17.,length(field-vec2(0.,${Number(yards).toFixed(2)})));
       float pool=cloud*(.255+.745*openPlay);
       // Lift the sun-facing shoulders of the swales, not the blade noise.
       // Evaluate the unperturbed normal in the same frame as the sun.
       vec3 landNormal=normalize(vNormal*mat3(viewMatrix));
       float reliefKey=clamp(dot(landNormal.xz,sunAxis)*3.12,-.34,.29);
       float occlusion=sceneryShadow(vec3(field.x,elevation,field.y));
       // Occlusion and cloud cover attenuate the same direct light. A
       // tree shadow cannot increase light beneath a passing cloud.
       float beam=(1.-.61*pool)*(1.-${art.shade.toFixed(3)}*occlusion);
       vec3 terrainKey=(1.+reliefKey)*beam*mix(vec3(1.015,1.,1.06),vec3(.81,.96,1.24),pool);
       // Broad forward scattering from the tips of sunlit grass. Use the
       // macro normal rather than the leaf map to avoid sparkling in flight.
       vec3 toEye=normalize(vViewPosition)*mat3(viewMatrix);
       float grazing=1.-smoothstep(0.,.55,dot(landNormal,toEye));
       float through=.5-.5*dot(toEye.xz,sunAxis);
       float sheen=grazing*leafCover*(.05+.27*through*through);
       terrainKey*=1.+vec3(1.3,1.,.75)*sheen;
       vec3 grassLight=mix(vec3(1.07,1.,1.24),vec3(.78,.80,1.17),wild);
       diffuseColor.rgb*=mix(vec3(1.),grassLight,leafCover);
       diffuseColor.rgb*=1.+leafCover*clamp(.17*patchy+.26*relief.x+.08*mottling,-.15,.15);
       #include <normal_fragment_begin>
     `).replace('#include <lights_fragment_end>',`
       // Filter directional light only. Open sky and indirect bounce still
       // illuminate the ground in shade; don't paint dark stains on albedo.
       reflectedLight.directDiffuse*=terrainKey;
       reflectedLight.directSpecular*=terrainKey;
       #include <lights_fragment_end>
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
