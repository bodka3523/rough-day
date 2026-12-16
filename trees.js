import {furrows} from './tree-bark.js'
import {sprayMap} from './sprays.js'
import * as T from './three.module.js'
import {scenicHeight,islet,shore} from './course.js'
import {makeOakGeometry} from './tree-oak.js'
import {pineGeometry} from './tree-pine.js'

let barkMap
function barkTexture(){
 if(!barkMap){
   barkMap=new T.DataTexture(furrows(),128,128,T.RedFormat)
   barkMap.wrapS=barkMap.wrapT=T.RepeatWrapping
   barkMap.generateMipmaps=true
   barkMap.minFilter=T.LinearMipmapLinearFilter
   barkMap.magFilter=T.LinearFilter
   barkMap.needsUpdate=true
 }
 return barkMap
}

// Blender-baked folded sprays need both faces. Their lighting is based
// on the crown and twig, never the view, so the lake sees the same tree.
export function groveMaterial(sun,pine){
 const sprig=sprayMap(pine)
 const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 mat.onBeforeCompile=s=>{
   s.uniforms.treeSun={value:sun}
   s.uniforms.sprig={value:sprig}
   s.uniforms.barkFurrows={value:barkTexture()}
   s.fragmentShader='uniform sampler2D sprig,barkFurrows;varying vec2 leafUV;varying vec3 bark;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     if(leafUV.x>=0.){
       // Ease the alpha threshold across mip levels. Filtering holds
       // foliage at a distance but doesn't reveal the fan's outer rim.
       vec4 shoot=texture2D(sprig,leafUV,-.23);
       vec2 dv=fwidth(leafUV);
       float span=max(dv.x,dv.y);
       // A spray seen nearly edge-on must not collapse into an opaque
       // line when its entire texture averages to a single texel.
       vec2 q=abs(2.*leafUV-1.);
       float support=1.-smoothstep(.80,1.01,q.x+.72*q.y);
       if(shoot.a*support<mix(.43,.29,smoothstep(.025,.16,span))+.25*smoothstep(.26,.74,span))discard;
       diffuseColor.rgb*=.19+1.21*shoot.r;
     }else if(leafUV.x< -1.5){
       // Circumferential relief stays locked to the trunk, even on
       // curved oaks. Mips suppress detail at distance and grazing angles.
       float relief=texture2D(barkFurrows,leafUV).r;
       diffuseColor.rgb*=mix(vec3(.16,.14,.13),vec3(1.56,1.68,1.79),relief);
     }else{
       float relief=texture2D(barkFurrows,vec2(dot(bark.xz,vec2(.41,.63)),bark.y*.83)).r;
       diffuseColor.rgb*=.48+.62*relief;
     }
   `)
   s.vertexShader='uniform vec3 treeSun;varying vec2 leafUV;varying vec3 bark;\n'+s.vertexShader.replace('#include <project_vertex>',`
     #include <project_vertex>
     leafUV=uv;
     if(uv.x< -1.5){
       leafUV=vec2(uv.x,uv.y*5.8)-fract(instanceMatrix[3].xz*.37);
     }
     bark=(instanceMatrix*vec4(position,1.)).xyz;
     mat3 m=mat3(instanceMatrix);
     vec3 N=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
     vec3 delta=bark-instanceMatrix[3].xyz;
     float facing=dot(N,treeSun);
     float outside=dot(treeSun.xz,delta.xz)/length(m[1]);
     float crown=smoothstep(.31,.97,position.y+.96*outside);
     if(uv.x>=0.){
       // Upturned sprays catch sky light on both sides. Give the sunlit
       // top and the open edge priority over a single polygon's normal.
       float tip=smoothstep(.04,.97,uv.y);
       float lit=smoothstep(-.12,1.12,.53*abs(facing)+.84*crown+.36*tip-.54);
       vec3 shade=vec3(.37,.46,.63)+vec3(.10,.13,.14)*tip;
       vec3 light=vec3(1.62,1.46,1.25)+vec3(.41,.28,.05)*tip;
       // Vary whole trees, not separate facets. Static under camera motion.
       float tint=fract(dot(instanceMatrix[3].xz,vec2(.297,.436)))-.5;
       vColor.rgb*=mix(shade,light,lit)*(vec3(1.)+tint*vec3(.39,.145,-.27));
     }else{
       float lit=smoothstep(-.21,.95,facing);
       vColor.rgb*=mix(vec3(.38,.47,.59),vec3(.88,.92,.84)+.78*crown,lit);
     }
     vColor.rgb*=mix(vec3(.51,.61,.72),vec3(1.),smoothstep(.0,.24,position.y));
     // Bridge the distant treeline to the scene fog. No veil
     // at approach, carry or low flyby distance; none tied to altitude.
     float haze=.165*smoothstep(67.,268.,length(cameraPosition-instanceMatrix[3].xyz));
     vColor.rgb=mix(vColor.rgb,vec3(.114,.18,.213),haze);
   `)
 }
 return mat
}

// Stamp the actual projected mesh into the existing bank shadow atlas at
// load time. Only upward-facing triangles are needed for the closed crowns.
function castGrove(ctx,geo,matrix,sun,x,z,w,h){
 if(x< -112-w || x>144+w+h*sun.x/sun.y || z< -72-w || z>184+w+h*sun.z/sun.y)return
 const contact=ctx.createRadialGradient(x,z,0,x,z,w*.32)
 contact.addColorStop(0,'rgba(0,0,0,.85)')
 contact.addColorStop(1,'rgba(0,0,0,0)')
 ctx.fillStyle=contact
 ctx.fillRect(x-w*.32,z-w*.32,w*.64,w*.64)
 const points=geo.attributes.position,idx=geo.index.array
 const p=new T.Vector3(),u=[],v=[]
 for(let j=0;j<points.count;j++){
   p.fromBufferAttribute(points,j).applyMatrix4(matrix)
   const lift=(p.y-matrix.elements[13])/sun.y
   u.push(p.x-lift*sun.x);v.push(p.z-lift*sun.z)
 }
 ctx.beginPath()
 for(let j=0;j<idx.length;j+=3){
   const a=idx[j],b=idx[j+1],c=idx[j+2]
   if((u[b]-u[a])*(v[c]-v[a])>=(u[c]-u[a])*(v[b]-v[a]))continue
   ctx.moveTo(u[a],v[a]);ctx.lineTo(u[b],v[b]);ctx.lineTo(u[c],v[c]);ctx.closePath()
 }
 ctx.fillStyle='rgba(0,0,0,.76)'
 ctx.fill()
}
// Hole 17's shadow layout is deterministic. Restore the original painted
// atlas before adding the gallery, plants, or flag effects. On failure, draw
// the exact same canopy paths locally.
export async function readIslandTreeAtlas(){
 try{
   if(!globalThis.roughDayPrebaked)return null
   const res=await fetch(new URL('./assets/startup/island-tree-shadows.png',import.meta.url),{cache:'force-cache'})
   if(res.ok){
     const map=await createImageBitmap(await res.blob(),{colorSpaceConversion:'none'})
     if(map.width===2048&&map.height===2048)return map
     map.close()
   }
 }catch{}
 return null
}
export function trees(scene,random,sun,treeAtlas=null){
 // Project the canopy alpha onto a static 256-yard patch. This leaves
 // the high-resolution dynamic shadow map available for the player.
 const atlas=document.createElement('canvas')
 atlas.width=atlas.height=2048
 const ctx=atlas.getContext('2d',{willReadFrequently:true})
 if(treeAtlas){
   ctx.drawImage(treeAtlas,0,0)
   treeAtlas.close()
 }
 ctx.scale(8,8);ctx.translate(112,72)

 let seed=500
 const rand=()=>random(seed++)
 const groups=Array.from({length:7},()=>[])
 // Low evergreen understory closes the gaps below the pine canopy.
 for(let i=0;i<290;i++){
   const t=i*2.4,r=.99+rand()*.17
   const x=16+87*r*Math.cos(t),z=55+106*r*Math.sin(t)
   if(!(z<16 && x>-27 && x<28))groups[4+i%2].push([x,z,4.7+rand()*9,1.65+rand()*.3])
 }
 for(let i=0;i<320;i++){
   const t=i*2.4,r=1+rand()*.65
   const x=15+106*r*Math.cos(t),z=54+114*r*Math.sin(t)
   if(!(z<15 && x>-29 && x<30))groups[i%6].push([x,z,10+rand()*18])
 }
 for(let i=0;i<98;i++){
   const x=i<42?-72+rand()*165:i%2?-45-rand()*24:92+rand()*19
   const z=i<42?-49-rand()*22:-20+rand()*170
   if(!(z<0 && x>-28 && x<32))groups[i%6].push([x,z,10+rand()*16])
 }
 // Low shrubs catch light above the shaded bases of the trees.
 for(let i=0;i<200;i++){
   const t=i*2.4,r=.99+rand()*.12
   const x=16+85*r*Math.cos(t),z=55+106*r*Math.sin(t)
   if(!(z<20 && x>-30 && x<33))groups[6].push([x,z,2.8+rand()*5,1.45+rand()*.3])
 }
 // Loose canopy groups on the outside banks frame the view, but don't
 // obscure the green or its background. Avoid a planted-looking straight row.
 for(const [cx,cz,spreadX,spreadZ,count] of [[-54,95,13,22,13],[-52,10,15,21,14],[102,100,12,25,12],[104,6,14,18,11]]){
   for(let j=0;j<count;j++){
     const x=cx+(rand()-.5)*spreadX*2,z=cz+(rand()-.5)*spreadZ*2
     groups[j%6].push([x,z,12+rand()*15,.85+rand()*.35])
   }
 }
 groups[4].push([islet.x,islet.z,15])
 // A broken line of understory ties the bank groves to the ground.
 // Stay behind the walk and out of the playable and spectator areas.
 for(let j=0;j<58;j++){
   const edge=j%2===0?-1:1,z=12+random(7400+j)*103
   const path=-40+21*Math.sin((z-75)*.029)
   const x=edge===-1?Math.min(path-3,shore(z)[0]-17)-random(7500+j)*12:
     Math.max(shore(z)[1]+10,87)+random(7500+j)*17
   groups[6].push([x,z,1.3+random(7600+j)*3.2,1.55+random(7700+j)*.8])
 }
 const pine=groveMaterial(sun,true),oak=groveMaterial(sun,false)
 for(const [i,list] of groups.entries()){
   const levels=[[],[],[],[]]
   list.forEach(([x,z,h,width],j)=>{
     const y=x===islet.x?.25:scenicHeight(x,z)-(i===6?h*.36:0)
     const w=h*(width||(.87+rand()*.51))
     const brightness=(i===6?.43:.68)+rand()*.37
     const color=new T.Color().setRGB(brightness,brightness,brightness)
     const tint=random(8667+j+i*1013)-.5
     color.r+=tint*.23;color.b-=tint*.2
     const angle=6.283185*random(57392+j+i*1024)
     const depth=w*(.84+.26*random(71526+j+i*1024))
     const matrix=new T.Matrix4().makeRotationY(angle)
       .scale(new T.Vector3(w,h,depth)).setPosition(x,y-.16,z)
     // Static distance from the playable corridor, so no shot-camera pops.
     const distance=Math.min(Math.hypot(x,z-T.MathUtils.clamp(z,0,128)),Math.hypot(x+36,z+17))
     const byTee=x<0&&Math.hypot(x,z-120)<51
     const close=i<4?(distance<24||byTee):i<6&&distance<26
     const lod=x===islet.x?2:close?3:distance<(i===6?38:55)?0:1
     levels[lod].push({matrix,color,x,z,w,h})
   })
   levels.forEach((rows,lod)=>{
     if(!rows.length)return
     const geo=i<4?pineGeometry(i,lod===3?-1:lod,random):makeOakGeometry(i,[0,1,-1,-2][lod])
     // Cull distant banks independently. Every instance keeps its original
     // transform and shade regardless of which camera is active.
     const sectors=new Map()
     // The oak crowns used to grow into the covered island gallery.
     // Keep the canopy behind its roof and seats without replacing trees or
     // changing the game surface. The startup shadow bake uses these positions.
     geo.computeBoundingBox()
     const stand=new T.Box3(new T.Vector3(-31.65,5.25,-52.25),new T.Vector3(-6.35,13.45,-41.65))
     const bounds=new T.Box3()
     for(const row of rows){
       if(row.x> -64&&row.x< -7&&row.z> -73&&row.z< -21){
         bounds.copy(geo.boundingBox).applyMatrix4(row.matrix)
         if(bounds.intersectsBox(stand)){
           row.z-=bounds.max.z-stand.min.z+.50
           const t=row.matrix.elements
           t[13]=scenicHeight(row.x,row.z)-(i===6?row.h*.36:0)-.16
           t[14]=row.z
         }
       }
       const key=(row.x<0?0:1)+(row.z<10?0:row.z<80?2:4)
       if(!sectors.has(key))sectors.set(key,[])
       sectors.get(key).push(row)
     }
     for(const sector of sectors.values()){
       const grove=new T.InstancedMesh(geo,i<4?pine:oak,sector.length)
       grove.name='Grove '+i+' '+['near','bank','islet','approach'][lod]
       sector.forEach(({matrix,color,x,z,w,h},j)=>{
         grove.setMatrixAt(j,matrix)
         grove.setColorAt(j,color)
         if(!treeAtlas)castGrove(ctx,geo,matrix,sun,x,z,w,h)
       })
       scene.add(grove)
     }
   })
 }
 const shade=new T.CanvasTexture(atlas)
 shade.flipY=false
 return shade
}
