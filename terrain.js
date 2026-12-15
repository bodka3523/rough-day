import {broadcastTower} from './broadcast-tower.js'
import {art} from './course-art.js'
import {hole} from './holes.js'
import {growthMap,roughSkirt,roughSurface} from './rough-grass.js'
import {cutGrass} from './bentgrass.js'
import {teeBox} from './tee-box.js'
import {gallery} from './gallery.js'
import * as T from './three.module.js'
import {access,islet,shore,halfWidth,height,lie,scenicHeight,radius} from './course.js'
import {floweringBank} from './shrubs.js'
import {trees} from './trees.js'
import {mesh} from './golfer.js'

// Filtered grain in world coordinates keeps the grass quiet at oblique angles.
const noise=new Uint8Array(512*512)
for(let i=0;i<noise.length;i++)noise[i]=Math.random()*256
export const grain=new T.DataTexture(noise,512,512,T.RedFormat)
grain.wrapS=grain.wrapT=T.RepeatWrapping
grain.generateMipmaps=true
grain.minFilter=T.LinearMipmapLinearFilter
grain.magFilter=T.LinearFilter
grain.anisotropy=4
grain.needsUpdate=true
export const flagShadow={value:new T.Vector3()}
const leaves=cutGrass(),growth=growthMap()
export const roughAddress=new T.Vector4()
// Licensed CC0 short lawn, combined with the procedural bentgrass rather
// than stretched over the entire green as a single flat image.
const lawnReady={value:0}
const loader=new T.TextureLoader()
function lawnMap(url,onload){
 const map=loader.load(url,()=>onload&&onload())
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter;map.anisotropy=8
 return map
}
// Linear Cycles bake. The regular procedural cut stays active if this is missing.
const greenReady={value:0}
const greenNap=lawnMap('./texture-green-nap.jpg',()=>{greenReady.value=1})
let lawnLoaded=0
const ready=()=>{if(++lawnLoaded===2)lawnReady.value=1}
const lawnColor=lawnMap('./texture-grass005-color.jpg',ready)
const lawnNormal=lawnMap('./texture-grass005-normal-gl.jpg',ready)
export const pitchMark=new T.Vector4(100,100,0,1)
export const stance=new T.Vector4()
// The grid interpolates the minimum of overlapping bunker distances.
// At joins that can bridge a sliver of playable turf. Only the narrow
// margin needs routing.js's oval equation evaluated per fragment.
function sandContour(shader){
 const shapes=hole.bunkers
 const rotation=a=>new T.Vector2(Math.cos(a*Math.PI/180),Math.sin(a*Math.PI/180))
 shader.uniforms.sandOvals={value:shapes.map(([x,z,w,h])=>new T.Vector4(x,z,1/w,1/h))}
 shader.uniforms.sandAxes={value:shapes.map(shape=>rotation(shape[4]))}
 const [w,h,a]=hole.green
 shader.uniforms.puttingOval={value:new T.Vector4(1/w,1/h,...rotation(a).toArray())}
 return `
 uniform vec4 sandOvals[${shapes.length}],puttingOval;
 uniform vec2 sandAxes[${shapes.length}];
 vec2 ovalUV(vec2 q,vec2 radii,vec2 axis){
   return vec2(dot(q,axis),dot(q,vec2(-axis.y,axis.x)))*radii;
 }
 float ovalRatio(vec2 q,vec2 phase){
   float t=atan(q.y,q.x);
   return length(q)/(1.+.058*sin(3.*t+phase.x)+.047*sin(2.*t+phase.y)+.024*cos(5.*t));
 }
 float sandRatio(vec2 p,float estimate){
   if(estimate<.89||estimate>1.27)return estimate;
   float nearest=2.;
   for(int i=0;i<${shapes.length};i++){
     vec4 oval=sandOvals[i];
     vec2 q=ovalUV(p-oval.xy,oval.zw,sandAxes[i]);
     if(dot(q,q)<1.44)nearest=min(nearest,ovalRatio(q,oval.xy));
   }
   return nearest;
 }
 `
}
export function turf(m,canopy=null,route=null){
 const bank=!!canopy&&!route
 m.material.customProgramCacheKey=()=>route?"routed":bank?"bank":"island"
 m.material.onBeforeCompile=shader=>{
   const angle=.79+(art.angle??0)
   shader.uniforms.mowAxis={value:new T.Vector2(Math.cos(angle),Math.sin(angle))}
   shader.uniforms.mowGain={value:art.mow??1}
   shader.uniforms.greenMow={value:art.green??1}
   shader.uniforms.cutWidth={value:art.cut??1}
   shader.uniforms.warmth={value:art.warmth??0}
   shader.uniforms.flagShadow=flagShadow
   shader.uniforms.leaves={value:leaves}
   shader.uniforms.growth={value:growth}
   shader.uniforms.lawnColor={value:lawnColor}
   shader.uniforms.lawnNormal={value:lawnNormal}
   shader.uniforms.lawnReady=lawnReady
   shader.uniforms.greenReady=greenReady
   shader.uniforms.greenNap={value:greenNap}
   shader.uniforms.pitchMark={value:pitchMark}
   shader.uniforms.grain={value:grain}
   shader.uniforms.stance={value:stance}
   shader.uniforms.canopy={value:canopy}
   shader.vertexShader='varying vec2 field;varying float elevation;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfield=position.xz;elevation=position.y;')
   if(route){
     shader.vertexShader='attribute vec4 cutEdges;varying vec4 borders;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nborders=cutEdges;')
     shader.uniforms.yards={value:route.yards}
   }
   shader.fragmentShader='uniform vec2 mowAxis;uniform float mowGain,greenMow,cutWidth,warmth;\n'+(route?sandContour(shader):'')+(route?'varying vec4 borders;uniform float yards;\n':'')+'varying vec2 field;varying float elevation;uniform sampler2D grain,growth,canopy,leaves,lawnColor,lawnNormal,greenNap;uniform float lawnReady,greenReady;uniform vec4 pitchMark;uniform vec4 stance;uniform vec3 flagShadow;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    vec2 p=field;
    // Two unequal world-space scales prevent a visible texture tile; filtered
    // fine grain reads as clipped grass rather than black speckle at distance.
    float blade=texture2D(grain,p*vec2(.67,.24)).r-.5;
    float patchy=texture2D(grain,p*.025+vec2(.23,.61)).r-.5;
    float fleck=texture2D(grain,p*.18+vec2(.37,.13)).r-.5;
    float mottling=texture2D(grain,p*.006+vec2(.59,.31)).r-.5;
    // Two scales of leaf clusters, rotated into the mowing direction.
    // Mip filtering keeps the distant green quiet during the chase.
    mat2 cut=mat2(.84,.54,-.54,.84);
    vec2 uvCut=cut*p+.016*vec2(mottling,patchy*.24);
    vec4 fine=texture2D(leaves,uvCut*.78);
    vec4 tufts=texture2D(leaves,vec2(-uvCut.y,uvCut.x)*.34);
    vec2 relief=(fine.rg-.5)+vec2(tufts.g-.5,.5-tufts.r)*.49;
    float tips=(fine.b-.54)*.43+(tufts.b-.54)*.16;
    float hue=(fine.a-.50)*.39+(tufts.a-.50)*.20;
    // Two differently rotated texture scales break up repetition. Fine
    // leaf detail fades naturally through hardware mipmaps; the broader
    // scale remains readable from the overhead camera.
    vec2 lawnUV=cut*p*.095;
    vec3 lawnA=texture2D(lawnColor,lawnUV).rgb;
    vec3 lawnB=texture2D(lawnColor,vec2(-lawnUV.y,lawnUV.x)*.42+.317).rgb;
    float lawnDetail=(dot(lawnA,vec3(.299,.587,.114))-.39)*1.05+
                     (dot(lawnB,vec3(.299,.587,.114))-.39)*.66;
    vec2 lawnLean=texture2D(lawnNormal,lawnUV).rg*2.-1.;
    // Interleaved fine blade and softened middle-scale nap detail reads
    // through a moving camera without coarse contrast or a checker pattern.
    float grass=1.+.15*blade+.10*fleck+.052*patchy+.045*mottling+tips;
    vec3 dye=vec3(1.)+vec3(.52,.23,-.29)*hue;
    float leafCover=1.;
    vec2 sandRelief=vec2(0.);
    ${roughSurface}
    if(${bank?'true':'false'}){
      float bands=.025*sin(.55*p.x+.27*p.y);
      float shade=smoothstep(38.,59.,max(abs(p.x-17.)*.85,abs(p.y-55.)*.56));
      diffuseColor.rgb=rough*(1.+bands-.35*shade);
      // The wheel tracks follow the bend, with softer, grass-frayed shoulders.
      float across=p.x+40.-21.*sin((p.y-75.)*.029);
      float path=max(abs(across)-1.25,abs(p.y-54.)-112.);
      float aggregate=texture2D(grain,p*.058).r-.5;
      float grit=texture2D(grain,p*.19).r-.5;
      float wear=texture2D(grain,vec2(across*.014,p.y*.0011)).r-.5;
      float wheel=abs(abs(across+.046*mottling)-.58);
      float tracks=1.-smoothstep(.06,.26,wheel+.052*patchy);
      leafCover=smoothstep(-.05,.05,path);
      float shoulder=smoothstep(-.27,.03,path+.08*patchy);
      vec3 gravel=mix(vec3(.44,.374,.265),vec3(.56,.49,.373),tracks);
      gravel*=1.+.54*aggregate+.36*grit+.23*patchy+.11*mottling+.23*wear-.29*shoulder;
      float edgeNoise=.075*aggregate+.1*patchy+.078*mottling;
      diffuseColor.rgb=mix(gravel,diffuseColor.rgb,smoothstep(-.05,.05,path+edgeNoise));
      if(p.y>119.&&abs(p.x)<8.){
      vec2 edge=abs(p-vec2(0.,130.))-vec2(3.25,4.6);
      float border=max(edge.x,edge.y)+.022*fleck;
      float teeCut=.05*mowGain*sin(2.4*p.x+.48*p.y);
      wild=smoothstep(-.022,.022,border);
      float surround=1.-smoothstep(.21,.39,border+.05*mottling);
      vec3 collar=mix(rough,vec3(.111,.265,.047)*dye*(grass+.09*teeCut),surround*.61);
      diffuseColor.rgb=mix(vec3(.143,.337,.083)*dye*(grass+teeCut),collar,wild);
    }
    }else{
      vec2 gp=p/vec2(13.4,9.4);
      float gt=atan(gp.y,gp.x);
      float edge=length(gp)/(1.+.04*sin(gt)+.11*sin(2.*gt)-.09*cos(3.*gt));
      ${route?'edge=borders.x;if(abs(edge-1.)<.04)edge=ovalRatio(ovalUV(p,puttingOval.xy,puttingOval.zw),vec2(0.));':''}
      // A rolled cut catches light differently along each return pass.
      vec2 across=normalize(mix(vec2(.84,.54),mowAxis,.52));
      float lane=dot(p,across)+.05*sin(p.y*.41)+.018*patchy;
      float nap=sin(lane*1.52);
      float direction=smoothstep(-.18,.18,nap+.095*mottling+.045*patchy)*2.-1.;
      vec3 eye=normalize(cameraPosition-vec3(p.x,elevation,p.y));
      float stripes=mowGain*greenMow*(direction*(.029+.018*dot(eye.xz,vec2(-.54,.84)))+.019*nap);
      relief.x+=.055*direction*greenMow;
      float rolling=texture2D(grain,p*.00087+vec2(.41,.71)).r-.5;
      float broad=texture2D(grain,p*.00025+vec2(.15,.46)).r-.5;
      // Soft mid-scale nap variation remains legible from overhead without
      // turning the green into a sharp, perfectly repeating checkerboard.
      float grainFlow=dot(texture2D(lawnColor,cut*p*.045+.49).rgb,vec3(.299,.587,.114))-.39;
      float turfLight=1.+.13*rolling+.14*broad+.08*mottling+
        lawnReady*.48*grainFlow+.025*sin(.23*p.x+.18*p.y)*sin(.14*p.y-.07*p.x);
      // Sunlight skims the slopes. Keep the broad terrain normals and
      // the shorter blade tilt in the same world-space frame.
      vec3 slope=normalize(vNormal*mat3(viewMatrix));
      turfLight*=1.+1.28*dot(slope.xz,vec2(.84,-.42));
      vec3 green=vec3(.127,.309,.099)*dye*(grass+stripes);
      green=mix(green,green*vec3(1.055,1.035,.93),clamp(.26+patchy*.45,0.,.5));
      // The linked Blender tile follows the reel, not the camera. Keep distance
      // filtering stable across the fringe by evaluating gradients before branching.
      vec2 alongCut=vec2(-across.y,across.x);
      vec2 cutCoord=vec2(dot(p,alongCut),dot(p,across))+.014*vec2(rolling,broad);
      vec2 cutX=dFdx(cutCoord),cutY=dFdy(cutCoord);
      float greenMix=greenReady*(1.-smoothstep(.975,1.002,edge));
      if(greenMix>0.){
        // Unequal scales and a slight skew keep individual clumps from repeating.
        mat2 skew=mat2(.93,.29,-.29,.93);
        float blades=textureGrad(greenNap,cutCoord*1.91,cutX*1.91,cutY*1.91).r-.3525;
        float groups=textureGrad(greenNap,skew*cutCoord*1.06+.23,skew*cutX*1.06,skew*cutY*1.06).r-.3525;
        float fiber=.67*blades+.32*groups;
        float sheen=direction*dot(eye.xz,alongCut);
        green*=1.+greenMix*(fiber*(1.+.15*sheen)+.026*greenMow*sheen-.16*stripes-.35*tips);
        lawnDetail*=1.-.55*greenMix;
        lawnLean*=1.-.52*greenMix;
      }
      // A close-cut collar catches light between the green and the longer
      // rough. Keep its nap quiet so it reads as turf, not a painted ring.
      // Finer longitudinal reel tracks and a second cross-cut reflected
      // in the nap, not a change to the green shape or elevation.
      float reel=dot(p,alongCut)+.013*region.r;
      float napFade=1.-smoothstep(.05,.23,fwidth(reel));
      float returnPass=sin(reel*1.67+.026*mottling);
      float doubleCut=smoothstep(-.29,.29,returnPass)-.5;
      float finePass=sin(lane*9.12+.09*patchy)*(1.-smoothstep(.075,.31,fwidth(lane)));
      green*=1.+greenMow*(.058*doubleCut*napFade+.017*finePass)+.05*clump.r+.047*spread.g;
      float collarNap=.026*sin(lane*.83+.26*patchy)+.16*clump.g+.085*region.r;
      vec3 fringe=vec3(.074,.191,.058)*dye*(grass+.09*fleck+.16*tips+collarNap+.09*spread.r);
      float collarEdge=edge+.002*fleck+.003*patchy;
      wild=smoothstep(1.061,1.102,collarEdge+.012*region.r+.006*spread.g);
      ${route?route.fairway:'diffuseColor.rgb=mix(mix(green,fringe,smoothstep(.992,1.006,collarEdge)),rough,wild);'}
      ${route?`
      // A light return cut on fairways only; existing route masks keep
      // its grain off the surrounding rough, water and putting surfaces.
      float shortGrass=(1.-longCut)*smoothstep(1.03,1.12,edge)*smoothstep(.75,3.2,borders.w);
      float reelBand=.34*mow+.082*spread.g+.057*clump.r+.032*doubleCut*napFade;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.947,.993,1.018)*(1.+reelBand),shortGrass);
      `:''}
      diffuseColor.rgb*=clamp(turfLight,.63,1.26);
      ${route?`
      float r=edge<=1.?2.:sandRatio(p,borders.y);
      `:`
      vec2 d=vec2((p.x-6.5+.25*(p.y-10.2))/2.25,(p.y-10.2)/1.18);
      float r=length(d)/(1.+.12*sin(2.*atan(d.y,d.x)));
      `}
      // Curving groomer passes on the bowl, compressed sand on its walls.
      // Estimate yards to the routed lip from world and screen derivatives;
      // the original lie-distance field alone still decides which side is sand.
      vec2 sandX=dFdx(p),sandZ=dFdy(p);
      float drx=dFdx(r),drz=dFdy(r);
      float rake=p.y+.31*p.x+.68*sin(.20*p.x+.104*p.y)+.32*sin(.31*p.x-.16*p.y);
      float footprint=fwidth(rake);
      float lipAA=clamp(.82*(abs(drx)+abs(drz)),.003,.038);
      leafCover=smoothstep(1.-lipAA,1.,r);
      if(r<1.){
        float area=abs(sandX.x*sandZ.y-sandX.y*sandZ.x);
        float gradient=length(drx*sandZ-drz*sandX)/max(.00000001,area);
        float gap=(1.-r)/clamp(gradient,.037,1.16);
        float wall=smoothstep(.65,.985,r);
        float sandGrain=textureGrad(grain,p*.62,sandX*.62,sandZ*.62).r-.5;
        float sandMedium=textureGrad(grain,p*.16+vec2(.39,.62),sandX*.16,sandZ*.16).r-.5;
        float grit=.405*sandGrain+.255*sandMedium+.185*fleck+.120*patchy;
        float packing=.29*region.r+.28*spread.g+.145*rolling+.14*mottling+.09*broad;
        // Each pass overlaps slightly. Clip the fine tines first as the
        // camera rises and retain the coarser changes in compaction.
        float track=rake*1.18+.08*region.y+.026*spread.r;
        float trough=abs(fract(track)-.5);
        float passFade=1.-smoothstep(.072,.34,footprint);
        float toothFade=1.-smoothstep(.007,.026,footprint);
        float comb=smoothstep(.12,.56,gap)*(.83+.34*clump.b)*(1.-.62*wall);
        float rail=1.-smoothstep(.003,.045+.4*footprint,trough);
        float pass=sin(track*6.283)*.059-.135*rail+.031*cos(track*12.566);
        float tinePhase=track*81.681+1.55*spread.g+.57*clump.r;
        float tine=sin(tinePhase);
        float furrow=.105*tine-.086*tine*tine+.018;
        float lipNoise=.11*clump.r+.047*patchy+.022*fleck;
        float shoulder=1.-smoothstep(.015,.38,gap+lipNoise);
        float crimp=1.-smoothstep(.0,.063+.4*footprint,gap+.12*lipNoise);
        vec3 sand=mix(vec3(.79,.646,.454),vec3(.485,.323,.185),wall*.70);
        sand*=1.+grit+packing+comb*(furrow*toothFade+pass*passFade);
        sand*=1.+.67*clamp(dot(slope.xz,vec2(.91,.40)),-.44,.30)*wall;
        sand*=1.-.19*shoulder-.32*crimp;
        sandRelief=vec2(.32,.95)*(.15*cos(tinePhase)*toothFade+.049*cos(track*6.283)*passFade)*comb
                  +vec2(sandMedium,sandGrain)*.18;
        ${art.green?`
        // Soft shadow within the turf lip and darker settled sand on the wall.
        float undercut=(1.-smoothstep(.03,.91,gap+.53*lipNoise))*
          (.68+.25*clamp(dot(slope.xz,vec2(.87,-.49))+.44,0.,1.));
        sand=mix(sand,vec3(.235,.154,.092)*(1.+.30*sandMedium),
          undercut*.45);
        sandRelief+=vec2(.12,.16)*sandGrain*shoulder;
      `:''}
        diffuseColor.rgb=mix(sand,diffuseColor.rgb,leafCover);
      }
      ${route?route.edges:''}
      // Depressed centre and raised lip of the most recent pitch mark.
      vec2 delta=p-pitchMark.xy;
      vec2 travel=pitchMark.zw;
      vec2 localMark=vec2(dot(delta,travel),dot(delta,vec2(-travel.y,travel.x)));
      float dent=length(localMark/vec2(.046,.034))+.1*fleck;
      float hollow=1.-smoothstep(.22,1.,dent);
      float lip=1.-smoothstep(.0,.40,abs(dent-.98));
      diffuseColor.rgb*=1.-.43*hollow+.14*lip;
      relief+=delta*(lip-hollow)*16.;
      // Trace the sunlight from the actual surface to the vertical
      // flag plane. The shadow stays put across chase and address views.
      if(flagShadow.z>.5){
        vec2 light=flagShadow.xy;
        float along=-dot(p,light)/dot(light,light);
        float dist=length(p+light*along);
        float penumbra=.008+.015*max(along,0.)+fwidth(dist)*.55;
        float pole=(1.-smoothstep(.0,.018+penumbra,dist))*
          min(1.,.036/penumbra)*step(0.,along)*step(along+elevation,2.5);
        float ray=-p.y/light.y;
        vec2 cloth=abs(vec2(p.x+ray*light.x-.39,elevation+ray-2.25))-vec2(.40,.23);
        vec2 blur=vec2(.085)+fwidth(cloth)*.55;
        vec2 mask=1.-smoothstep(-blur,blur,cloth);
        // The animated flag can point anywhere; retain the stable pole
        // shadow rather than rendering an incorrect fixed cloth silhouette.
        diffuseColor.rgb*=mix(vec3(1.),vec3(.38,.47,.60),pole);
      }
    }
    if(${bank?'true':'false'}){
      float cloud=smoothstep(.08,.8,sin(.072*p.x+.095*p.y)*.49+sin(.115*p.x-.061*p.y)*.51);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.73,.78,.87),cloud);
      float shade=texture2D(canopy,(p+vec2(112.,72.))/256.,1.3).a;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.39,.49,.62),shade*${art.shade.toFixed(3)});
    }
    // Texture affects grass only, leaving the sand, path and pitch mark
    // visible and the underlying green/bunker classification untouched.
    diffuseColor.rgb*=1.+lawnReady*leafCover*clamp(lawnDetail,-.24,.24)*.84;
    diffuseColor.rgb*=1.+vec3(.094,.006,-.086)*warmth*leafCover;
    vec2 rel=p-.5*(stance.xy+stance.zw);
    vec2 axis=stance.zw-stance.xy;
    float span=max(.01,length(axis));
    axis/=span;
    vec2 local=vec2(dot(rel,vec2(axis.y,-axis.x)),dot(rel,axis));
    vec2 shoe=(vec2(local.x,abs(local.y)-span*.5))/vec2(.19,.078);
    diffuseColor.rgb*=1.-.58*exp(-dot(shoe,shoe))-.16*exp(-7.*dot(local,local));
   `)
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
     #include <normal_fragment_begin>
     // Filtered blade lean in world space, transformed to the lighting frame.
     vec2 lean=vec2(blade+.3*fleck,texture2D(grain,p.yx*vec2(.44,.26)+.14).r-.5);
     vec2 slopeDetail=(relief*cut*.64+lean*.085+lawnReady*(lawnLean*cut)*.18)*leafCover;
     slopeDetail+=(1.-leafCover)*sandRelief;
     slopeDetail+=wild*leafCover*(.34*lawnReady*(wildLean*cut)+.16*vec2(clump.g,spread.b));
     normal=normalize(normal+mat3(viewMatrix)*vec3(slopeDetail.x,0.,slopeDetail.y));
   `)
 }
}
export function landscaping(scene,batch,sun,treeAtlas=null){
 const random=n=>{let q=Math.sin(n*127.1+73.37)*43758.5453;return q-Math.floor(q)}
 const canopy=trees(scene,random,sun,treeAtlas)
 // A timber retaining wall, not a ring of raw stakes: the horizontal
 // weathered planks sit proud of the older concealed piling foundation.
 // Everything here is visual only; course.js still owns shore collisions.
 const segments=220, boards=new T.InstancedMesh(
   new T.BoxGeometry(1,.18,.09),
   new T.MeshStandardMaterial({color:0xc1a889,roughness:.98}),segments*4)
 const caps=new T.InstancedMesh(new T.BoxGeometry(1,.085,.31),
   new T.MeshStandardMaterial({color:0x9b8a6d,roughness:.97}),segments)
 const posts=new T.InstancedMesh(new T.BoxGeometry(.11,1.12,.13),
   new T.MeshStandardMaterial({color:0xb0a287,roughness:.98}),segments)
 const moss=new T.InstancedMesh(new T.BoxGeometry(1,.095,.014),
   new T.MeshStandardMaterial({color:0x4a5140,roughness:1}),segments)
 const piece=new T.Object3D(),shade=new T.Color()
 const place=(inst,index,x,y,z,angle,length,variation)=>{
   piece.position.set(x,y,z);piece.rotation.set(0,angle,0)
   piece.scale.set(length,1,1);piece.updateMatrix();inst.setMatrixAt(index,piece.matrix)
   inst.setColorAt(index,shade.setScalar(variation))
 }
 for(let i=0;i<segments;i++){
   const t=(i+.5)*Math.PI*2/segments, r=radius(t)+.18,
     x=r*Math.cos(t),z=r*Math.sin(t),h=height(x,z),
     t0=i*Math.PI*2/segments,t1=(i+1)*Math.PI*2/segments,
     x0=radius(t0)*Math.cos(t0),z0=radius(t0)*Math.sin(t0),
     x1=radius(t1)*Math.cos(t1),z1=radius(t1)*Math.sin(t1),
     length=Math.hypot(x1-x0,z1-z0)*1.035,
     angle=Math.atan2(-(z1-z0),x1-x0),
     gap=x< -10&&Math.abs(z-access.z(x))<halfWidth+.32,
     y=gap?-15:h, variation=.76+.2*random(i+121)
   for(let j=0;j<4;j++)
     place(boards,i*4+j,x,y-.25-j*.19,z,angle,length,variation+.03*random(i*5+j))
   place(caps,i,x,y-.12,z,angle,length,variation)
   place(moss,i,x,y-.98,z,angle,length,variation)
   // Sparse, pale vertical structural piles interrupt the planks.
   place(posts,i,x+Math.cos(t)*.055,i%6===0?y-.56:-15,z+Math.sin(t)*.055,angle,1,variation)
 }
 for(const layer of [boards,caps,posts,moss]){
   layer.castShadow=false;layer.receiveShadow=true;scene.add(layer)
 }
 gallery(scene,random,canopy,sun)
 // Camera platform is intentionally on the right of the central pin.
 const tower=broadcastTower(),tx=17,tz=-48
 tower.position.set(tx,scenicHeight(tx,tz)-.35,tz);scene.add(tower)
 // Both banks meet at the ends of the lake. The first column drops
 // below water to close the cut face along the shoreline.
 for(const side of [-1,1]){
   const nx=102,nz=574,width=nx+1
   const verts=new Float32Array(width*(nz+1)*3),faces=new Uint32Array(nx*nz*6)
   const lateral=Float64Array.from({length:width},(_,i)=>{
     const d=Math.max(0,i-1)
     return d*.45+.011*d*d+9*Math.max(0,d-96)**2
   })
   let v=0,f=0
   for(let j=0;j<=nz;j++){
     const z=-84+(j-7)*.5+7*(Math.max(0,j-567)**2-Math.max(0,7-j)**2)
     const edges=shore(z),edge=edges[side===1?1:0]
     for(let i=0;i<=nx;i++){
       const x=edge+side*lateral[i]
       const y=i===0&&z>=-32&&z<=139?-1.25:scenicHeight(x,z,edges)
       verts[v++]=x;verts[v++]=y;verts[v++]=z
       if(i<nx&&j<nz){
         const k=j*width+i
         faces[f++]=k;faces[f++]=k+width;faces[f++]=k+1
         faces[f++]=k+1;faces[f++]=k+width;faces[f++]=k+width+1
       }
     }
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.BufferAttribute(verts,3))
   geo.setIndex(new T.BufferAttribute(side===1?faces:faces.reverse(),1));geo.computeVertexNormals()
   const m=mesh(scene,geo,0xffffff);m.castShadow=false;turf(m,canopy)
 }
 // Set each timber against the waterline, including the tight tee bend.
 const pilings=[]
 for(let z=-25;z<135;z+=.1){
   const x=shore(z)[0],last=pilings.at(-1)
   if(!last||Math.hypot(x-last[0],z-last[1])>.21)pilings.push([x,z])
 }
 batch(new T.CylinderGeometry(.175,.19,1.28,8),0x745438,pilings.length,(o,i)=>{
   const [x,z]=pilings[i]
   o.position.set(x,scenicHeight(x,z)-.68,z)
 })
 const {x:cx,z:cz,rx,rz}=islet
 const bed=mesh(scene,new T.CylinderGeometry(1,1.04,1.4,64),0x5a692b,cx,-.45,cz)
 bed.scale.set(rx,1,rz)
 batch(new T.CylinderGeometry(.19,.2,1.4,7),0x76543b,144,(o,i)=>{
   const t=i*Math.PI/72
   o.position.set(cx+rx*Math.cos(t),-.46,cz+rz*Math.sin(t))
 })
 floweringBank(scene,random,canopy)
 // Grass causeway behind the green, with timber piling on both sides.
 const span=access.end-access.start
 const deck=new T.BoxGeometry(span,1.3,halfWidth*2)
 for(let i=0;i<deck.attributes.position.count;i++){
   const x=deck.attributes.position.getX(i)+access.start+span/2
   deck.attributes.position.setX(i,x)
   deck.attributes.position.setZ(i,deck.attributes.position.getZ(i)+access.z(x))
 }
 deck.computeVertexNormals()
 deck.translate(0,-.512,0)
 const causeway=mesh(scene,deck,0xffffff)
 turf(causeway,canopy)
 for(const side of [-1,1])batch(new T.CylinderGeometry(.16,.17,1.25,8),0x825e43,91,(o,i)=>{
   const x=access.start+i*span/90
   if(lie(x,access.z(x)+side*halfWidth)==="Rough"){o.scale.setScalar(0);return}
   o.position.set(x,-.53,access.z(x)+side*halfWidth)
 })
 teeBox(scene)
 roughSkirt(scene,stance,roughAddress)
}

// Clip every torn edge to the same playable surface as the strike.
export function wear(scene,teeYards=128){
 const fresh=[],regrowth=new T.Color(0x648149)
 function scar(x,z,angle,length,isNew){
   const pts=[],colors=[],triangles=[],s=Math.sin(angle),c=Math.cos(angle)
   function point(u,w,color){
     const a=x+length*(u*s+w*c),b=z+length*(-u*c+w*s)
     pts.push(a,height(a,b)+.001,b)
     const soil=new T.Color(color)
     if(!isNew)soil.lerp(regrowth,.58)
     colors.push(...soil.multiplyScalar(.7+Math.random()*.45).toArray())
     return lie(a,b)===lie(x,z)
   }
   for(let j=0;j<=22;j++){
     let u=j/22,width=Math.sin(Math.PI*u)**.42*(.12+.08*Math.random())
     for(let k=0;k<5;k++){
       let w=[-1.19,-.89,0,.9,1.16][k]*width+.034*Math.sin(u*9)
       if(!point(u,w,k===0||k===4?0x6d713a:k===2?0x514632:0x67583b))return
       const i=j*5+k
       if(k&&j)triangles.push(i-6,i-5,i,i,i-1,i-6)
     }
   }
   for(let i=0;i<17;i++){
     const u=.4+Math.random()*.9,w=(Math.random()-.5)*.63,k=pts.length/3
     const col=i%3?0x727d43:0x61543a
     if(point(u,w,col)&&point(u+.052,w+.015,col)&&point(u+.065,w-.03,col))triangles.push(k,k+1,k+2)
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   geo.setIndex(triangles)
   const m=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}))
   scene.add(m)
   if(isNew){fresh.push(m);if(fresh.length>12)remove(fresh.shift())}
 }
 function remove(m){scene.remove(m);m.geometry.dispose();m.material.dispose()}
 for(const [x,z] of [[.48,128.09],[.56,127.88],[-.22,127.43],[-.29,127.23],[-1.26,128.12],[1.19,127.15],[1.1,127.04],[-.13,128.56],[.77,128.39],[-.97,126.8]]){
   scar(x,z+teeYards-128,Math.random()*.27-.135,.14+.095*Math.random(),false)
 }
 return {fresh,clear(){fresh.splice(0).forEach(remove)},strike(p,aim,club,power){
   const surface=lie(p.x,p.z)
   if(club==='Putter'||(club==='Driver'&&surface==='Tee')||power<.045||!['Tee','Fairway','Rough','Deep rough'].includes(surface))return
   scar(p.x+.048*Math.sin(aim),p.z-.048*Math.cos(aim),aim,.16+.16*power,true)
 }}
}

// Expand the projected ground samples in screen pixels so a grazing view
// doesn't collapse the ribbon. Depth still comes from the actual playing surface.
export function guide(scene){
 const group=new T.Group()
 scene.add(group)
 for(const [color,width] of [[0x0a2933,4],[0xfff483,1.9]]){
   const mat=new T.ShaderMaterial({
     uniforms:{ink:{value:new T.Color(color)},width:{value:width},screenSize:{value:new T.Vector2()}},
     polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3,side:T.DoubleSide,depthWrite:false,
     vertexShader:`
       attribute vec3 along;
       uniform vec2 screenSize;
       uniform float width;
       void main(){
         vec4 a=projectionMatrix*modelViewMatrix*vec4(position,1.);
         vec4 b=projectionMatrix*modelViewMatrix*vec4(along,1.);
         vec2 d=normalize((b.xy/b.w-a.xy/a.w)*screenSize);
         a.xy+=vec2(-d.y,d.x)*width*(2.*uv.x-1.)*a.w/screenSize;
         gl_Position=a;
       }`,
     fragmentShader:`uniform vec3 ink;
       void main(){
         gl_FragColor=vec4(ink,1.);
         #include <colorspace_fragment>
       }`
   })
   const geo=new T.PlaneGeometry(1,1,1,56)
   geo.setAttribute('along',geo.attributes.position.clone())
   const m=new T.Mesh(geo,mat)
   m.onBeforeRender=()=>mat.uniforms.screenSize.value.set(innerWidth,innerHeight)
   m.renderOrder=width===4?1:2
   m.frustumCulled=false;group.add(m)
 }
 return {group,show(p,aim,putt){
   roughAddress.set(p.x,p.z,putt?Math.sin(aim):0,putt?-Math.cos(aim):0)
   group.visible=putt
   if(!putt)return
   const s=Math.sin(aim),c=Math.cos(aim)
   let length=Math.min(1.65,Math.max(.09,Math.hypot(p.x,p.z)*.6))
   for(let d=.045;d<length;d+=.01){
     const x=p.x+s*d,z=p.z-c*d
     if(lie(x,z)==='Water'||Math.hypot(x,z)<.078){length=d;break}
   }
   for(const m of group.children){
     const {position,along}=m.geometry.attributes
     for(let i=0;i<position.count;i++){
       const d=.045+Math.floor(i/2)/56*(length-.045)
       const x=p.x+s*d,z=p.z-c*d
       position.setXYZ(i,x,height(x,z)+.005,z)
       const a=x+.01*s,b=z-.01*c
       along.setXYZ(i,a,height(a,b)+.005,b)
     }
     position.needsUpdate=along.needsUpdate=true
   }
 }}
}
