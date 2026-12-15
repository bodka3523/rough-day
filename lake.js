import * as T from './three.module.js'
import {radius,shore,islandDistance,access,halfWidth,islet} from './course.js'

const width=132,length=194,cx=20,cz=54

// Seed the sub-texel waterline at the outside face of the piles. Keep
// a broad distance field for shelter, without stepping the contact edge.
function shoreDepth(){
 const w=width*4,h=length*4,data=new Uint8Array(w*h)
 for(let j=0;j<h;j++){
   const z=cz+(j+.5-h/2)*.25,[left,right]=shore(z)
   for(let i=0;i<w;i++){
     const x=cx+(i+.5-w/2)*.25
     let gap=Math.min(x-left-.17,right-x)
     if(gap>0&&Math.abs(x)<19&&Math.abs(z)<16)
       gap=Math.min(gap,Math.hypot(x,z)-radius(Math.atan2(z,x))-.2)
     if(gap>0&&Math.abs(x-islet.x)<9&&Math.abs(z-islet.z)<7)
       gap=Math.min(gap,(islandDistance(x,z)-1)*islet.rz-.19)
     if(x>=access.start&&x<=access.end)
       gap=Math.min(gap,(Math.abs(z-access.z(x))-halfWidth)*.88-.16)
     data[j*w+i]=gap>.55?255:Math.max(0,Math.round(gap*24))
   }
 }
 // 24 units per yard, quarter-yard spacing.
 for(const step of [1,-1]){
   for(let i=step>0?w+1:data.length-w-2;i>=w+1&&i<data.length-w-1;i+=step){
     if(!data[i])continue
     const prev=i-step*w
     data[i]=Math.min(data[i],data[i-step]+6,data[prev]+6,data[prev-1]+9,data[prev+1]+9)
   }
 }
 const map=new T.DataTexture(data,w,h,T.RedFormat)
 map.magFilter=map.minFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}

// Store the derivatives of a periodic field of travelling wavelets. Each
// slope is normal to its crest; mipmaps flatten unresolved ripples at range.
function waveSlopes(){
 const size=256,mask=size-1,sine=Float32Array.from({length:size},(_,i)=>Math.sin(i*2*Math.PI/size))
 const slopes=new Float32Array(size*size*2)
 let seed=855
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<48;i++){
   const k=3+random()**1.6*26,angle=(random()-.5)*1.38
   const dx=Math.round(k*Math.sin(angle)),dz=Math.round(k*Math.cos(angle))
   const amp=22/(k*Math.sqrt(1+k*.05)),offset=Math.floor(random()*size)
   let index=0
   for(let z=0;z<size;z++){
     let phase=offset+z*dz
     for(let x=0;x<size;x++,phase+=dx){
       const v=sine[phase&mask]*amp
       slopes[index++]+=dx*v
       slopes[index++]+=dz*v
     }
   }
 }
 const bytes=new Uint8Array(slopes.length)
 for(let i=0;i<slopes.length;i++)bytes[i]=Math.max(0,Math.min(255,Math.round(127.5+.61*slopes[i])))
 const map=new T.DataTexture(bytes,size,size,T.RGFormat)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true
 map.magFilter=T.LinearFilter
 map.minFilter=T.LinearMipmapLinearFilter
 map.anisotropy=4
 map.needsUpdate=true
 return map
}

// Reflect the real shoreline and sky into a reduced resolution lake texture.
export function lake(scene,grain,sun,pond){
 const sky=new T.Mesh(new T.SphereGeometry(500,40,24),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,
   uniforms:{sun:{value:sun},grain:{value:grain}},
   vertexShader:`varying vec3 dir;
     void main(){
       dir=position;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
       // Force the sky to the far plane so the depth buffer can reject
       // its expensive cloud pixels behind the course, even overhead.
       gl_Position.z=gl_Position.w;
     }`,
   fragmentShader:`uniform vec3 sun;uniform sampler2D grain;
     varying vec3 dir;
     float noise(vec2 p){
       vec2 f=fract(p);
       return texture2D(grain,(floor(p)+f*f*(3.-2.*f)+.5)/512.).r;
     }
     void main(){
       vec3 d=normalize(dir);
       float h=max(d.y,0.);
       vec3 c=mix(vec3(.88,.93,.96),vec3(.18,.51,.78),pow(smoothstep(0.,.54,h),.45));
       float alignment=max(dot(d,sun),0.);
       c+=vec3(.21,.14,.065)*pow(alignment,5.);
       vec2 p=d.xz/(h+.04)*1.65;
       float f=.53*noise(p)+.26*noise(p*2.1)+.13*noise(p*4.3)+.06*noise(p*9.)+.03*noise(p*18.);
       float cloud=smoothstep(.49,.68,f)*smoothstep(.015,.13,h);
       c=mix(c,mix(vec3(.73,.81,.87),vec3(.99,.98,.94),smoothstep(.45,.7,f+h*.29)),cloud);
       c=mix(c,vec3(1.,.99,.91),pow(alignment,240.));
       gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
       #include <colorspace_fragment>
     }`
 }))
 // Render after opaque depth writers. The sky also works for the mirror.
 sky.renderOrder=120
 scene.add(sky)
 if(pond===null)return (_,cam)=>sky.position.copy(cam.position)
 const pool=pond||{width,length,cx,cz,depth:shoreDepth()}
 const target=new T.WebGLRenderTarget(768,432)
 const mirror=new T.PerspectiveCamera()
 const reflectionView=new T.Matrix4()
 const clock={value:0}
 const water=new T.Mesh(new T.PlaneGeometry(pool.width,pool.length),new T.ShaderMaterial({
   uniforms:{sun:{value:sun},grain:{value:grain},waves:{value:waveSlopes()},depthMap:{value:pool.depth},reflection:{value:target.texture},reflectionView:{value:reflectionView},clock},
   vertexShader:`varying vec3 world;
     varying vec4 clip;varying vec2 lakeUV;
     void main(){
       lakeUV=vec2(uv.x,1.-uv.y);
       world=(modelMatrix*vec4(position,1.)).xyz;
       clip=projectionMatrix*viewMatrix*vec4(world,1.);
       gl_Position=clip;
     }`,
   fragmentShader:`uniform vec3 sun;uniform sampler2D reflection,grain,waves,depthMap;
     uniform float clock;
     uniform mat4 reflectionView;
     varying vec3 world;
     varying vec4 clip;varying vec2 lakeUV;
     void main(){
       vec3 sight=normalize(cameraPosition-world);
       vec2 p=world.xz;
       // At a grazing angle a single screen pixel can span several crests.
       // Filter the two short wave bands first; keep the broad swell visible.
       float footprint=max(length(dFdx(p)),length(dFdy(p)));
       float resolved=1.-smoothstep(.046,.49,footprint);
       float depth=texture2D(depthMap,lakeUV).r;
       ${pond?'if(depth<=0.)discard;':''}
       // The depth contact band hugs the actual timbers. The larger fetch
       // out in the lake allows chop; behind banks the image settles.
       float basin=texture2D(grain,p*.00019).r;
       float gust=texture2D(grain,p*vec2(.00019,.00036)-clock*vec2(.00013,.00005)).r;
       float openWater=smoothstep(.012,.8,depth*(.81+.44*basin));
       float fetch=smoothstep(.0,.36,depth);
       // A low retaining edge shelters shallow water on the lee side.
       // Sample the same bank field toward the sun rather than outlining
       // the island with a uniform ring. Both terms are anchored in world space.
       float reach=texture2D(depthMap,lakeUV+sun.xz/sun.y/vec2(${pool.width.toFixed(2)},${pool.length.toFixed(2)})*.95).r;
       float shadow=1.-smoothstep(.0,.079,reach);
       float edge=1.-smoothstep(.0,.22,depth);
       vec2 q=p+vec2(.28,.17)*gust;
       mat2 crossWind=mat2(.8,-.6,.6,.8);
       mat2 leeWind=mat2(.92,.392,-.392,.92);
       vec2 swell=texture2D(waves,q*.078-clock*vec2(.007,.050)).rg-.5;
       vec2 chop=(texture2D(waves,crossWind*q*.201-clock*vec2(.019,.092)).rg-.5)*crossWind;
       vec2 small=(texture2D(waves,leeWind*q*.548-clock*vec2(-.018,.149)).rg-.5)*leeWind;
       vec2 slope=(.168*swell+(.087+.055*resolved)*chop+.085*resolved*small)
          *mix(.38,1.,fetch)*(.57+.81*gust);
       vec3 waveNormal=normalize(vec3(slope.x,1.,slope.y));
       // Project world-space tilts along the sightline rather than dragging
       // reflections in the same screen direction at every camera heading.
       vec2 axis=normalize(sight.xz+vec2(0.,.00001));
       vec2 tilt=vec2(dot(slope,vec2(axis.y,-axis.x)),dot(slope,axis));
       vec2 offset=tilt*vec2(.21,.51)*(.69+min(.49,10./clip.w));
       // Reproject against the camera that produced the cached texture,
       // so highlights stay anchored to the water during camera movement.
       vec4 memory=reflectionView*vec4(world,1.);
       vec2 mirrorUV=memory.xy/max(memory.w,.001)*.5+.5+offset*(1.-.72*edge);
       vec2 margin=min(mirrorUV,1.-mirrorUV);
       float valid=step(.001,memory.w)*smoothstep(-.03,.019,min(margin.x,margin.y));
       // Broaden the footprint along the reflected vertical. This samples
       // the existing mirror, never the frame currently being drawn.
       float blur=(.0006+.009*(1.-resolved)+.004*gust)*(.34+.66*fetch);
       vec2 fan=vec2(.18*blur,blur);
       vec3 reflected=.44*texture2D(reflection,mirrorUV).rgb+
         .28*(texture2D(reflection,mirrorUV+fan).rgb+texture2D(reflection,mirrorUV-fan).rgb);
       reflected=mix(vec3(.20,.32,.37),reflected,valid);
       float grazing=1.-clamp(dot(sight,waveNormal),0.,1.);
       float fresnel=.087+.73*pow(grazing,3.75);
       vec3 deep=mix(vec3(.009,.049,.068),vec3(.024,.138,.157),basin);
       // Submerged silt warms only the narrow shoal; roll off into the
       // cool body colour rather than painting a dark stroke around a lake.
       vec3 shallow=mix(vec3(.034,.085,.074),vec3(.077,.147,.096),basin);
       float shelf=1.-smoothstep(.014,.133+.063*(basin-.5),depth);
       shallow+=shelf*vec3(.029,.009,.001)*(1.-.68*shadow);
       vec3 body=mix(shallow,deep,openWater);
       body*=.82+.36*gust+2.64*dot(slope,sun.xz);
       body*=1.-.41*shadow;
       // Retain reflected timber, not a bright halo of reflected clouds.
       float wall=1.-smoothstep(.08,.25,reflected.g);
       vec3 color=mix(body,reflected*vec3(.6,.81,.94),mix(fresnel,max(.32,fresnel),edge*wall));
       float glint=max(dot(reflect(-sight,waveNormal),sun),0.);
       color+=vec3(1.,.93,.78)*((.44+.69*resolved)*pow(glint,260.+160.*resolved)+.05*pow(glint,18.));
       // Thin facets pick up bright sky, strongest on the sunward side.
       // The short-wavelength field is mip-filtered, so distant crests fade.
       float crest=dot(slope,vec2(.39,.92));
       float skyLight=.34+.66*smoothstep(-.9,.12,dot(-sight.xz,sun.xz));
       color+=vec3(.30,.36,.39)*skyLight*smoothstep(.083,.178,crest);
       color*=1.-.32*exp(-depth*38.)-.11*shadow;
       gl_FragColor=vec4(color,1.);
       #include <colorspace_fragment>
     }`
 }))
 water.rotation.x=-Math.PI/2
 water.position.set(pool.cx,-.93,pool.cz)
 scene.add(water)
 const look=new T.Vector3(),capturePos=new T.Vector3(),captureAim=new T.Quaternion()
 const captureProjection=new T.Matrix4(),viewProjection=new T.Matrix4(),frustum=new T.Frustum()
 let captured=-Infinity
 return (renderer,cam,now)=>{
   clock.value=now*.001
   sky.position.copy(cam.position)
   frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
   if(!frustum.intersectsObject(water))return
   const elapsed=now-captured
   const travel=capturePos.distanceToSquared(cam.position)
   const turn=1-Math.abs(captureAim.dot(cam.quaternion))
   const changedProjection=!captureProjection.equals(cam.projectionMatrix)
   // Still views don't need a second scene pass every frame. Update faster
   // during a flight, and refresh immediately on a camera cut or zoom jump.
   const fovDiff=Math.abs(captureProjection.elements[5]-cam.projectionMatrix.elements[5])
   const jump=travel>=16||turn>.0024||changedProjection&&fovDiff>.19
   if(!jump&&elapsed<(travel<.001&&turn<.000004&&!changedProjection?142:29))return
   captured=now;capturePos.copy(cam.position);captureAim.copy(cam.quaternion)
   captureProjection.copy(cam.projectionMatrix)
   // Keep the reflected sky at the same angular height as the real
   // horizon. The water reacts to the sight line, not camera altitude.
   mirror.projectionMatrix.copy(cam.projectionMatrix)
   mirror.position.copy(cam.position)
   mirror.position.y=2*water.position.y-cam.position.y
   cam.getWorldDirection(look);look.y*=-1
   mirror.lookAt(look.add(mirror.position))
   mirror.updateMatrixWorld()
   reflectionView.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
   sky.position.copy(mirror.position)
   water.visible=false
   const shadowAuto=renderer.shadowMap.autoUpdate
   renderer.shadowMap.autoUpdate=false
   renderer.setRenderTarget(target)
   renderer.render(scene,mirror)
   renderer.setRenderTarget(null)
   renderer.shadowMap.autoUpdate=shadowAuto
   sky.position.copy(cam.position)
   water.visible=true
 }
}
