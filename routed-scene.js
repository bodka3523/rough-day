import {teeGallery} from './tee-gallery.js'
import {addCourseService} from './course-service.js'
import {understory} from './understory.js'
import {boundaryCut,markLimits} from './boundary-reading.js'
import {yardageSeat} from './asset-fixtures--fixtures.js'
import {closingGallery} from './closing-gallery.js'
import {bakedRoutedGrid,computeRoutedGrid} from './routed-grid.js'
import {art,pilot,woodlandTint} from './course-art.js'
import {signedBanks,directShortCut} from './creek-art.js'
import {horizon,scenicHeight} from './routed-horizon.js'
import {grounds} from './route-furniture.js'
import * as T from './three.module.js'
import {hole as h} from './holes.js'
import {waterEdge,greenRatio,bunkerRatio,fairEdge,groundHeight as height,routedLie,targetFor} from './routing.js'
import {turf,grain,stance,roughAddress} from './terrain.js'
import {teeBox} from './tee-box.js'
import {lake} from './lake.js'
import {groveMaterial} from './trees.js'
import {makeOakGeometry} from './tree-oak.js'
import {pineGeometry} from './tree-pine.js'
import {bladeFan,tuftMaterial} from './rough-grass.js'

// Same leaf normals, grain, pitch impressions, flag and contact shadows as
// the island. Four interpolated distance fields replace its fixed cut lines.
const landing=pilot?.shelf??targetFor({x:0,z:h.yards},h.par===3?h.yards:239)
const fairway=`
 // Follow the actual fairway seam. Only the outer transitions wander,
 // using the existing slow growth fields rather than per-blade noise.
 float seam=borders.z+.032*patchy+.025*clump.g;
 float widthAA=clamp(.55*fwidth(seam),.06,.55);
 float longCut=smoothstep(-widthAA,widthAA,seam);
 float fromTee=yards-p.y;
 float surround=min(length(vec2(p.x,fromTee))-12.,(edge-1.45)*13.);
 float shoulder=smoothstep(8.25,11.75,min(seam,surround+10.)+1.75*region.r+spread.g);
 float firstCut=1.-smoothstep(1.45,4.8,seam/cutWidth+2.4*region.g+.76*spread.x);
 // Gently bow the cut into the dogleg. Follow just part of the
 // lateral offset, leaving the player to choose their landing line.
 float run=p.y/yards;
 float arc=${(1.44*landing[0]).toFixed(2)}*run*(1.-run);
 float swath=dot(p-vec2(arc,0.),mowAxis)+.52*sin(.047*p.y)+.15*region.g;
 float wave=${(Math.PI/art.lane).toFixed(4)}*swath;
 float fade=1.-smoothstep(.72,2.85,fwidth(wave));
 float stripe=sin(wave);
 float mow=(.069*(2.*smoothstep(-.6,.6,stripe)-1.)+.024*stripe)*fade*mowGain;
 float swale=texture2D(growth,p*.011+.065*region.xy).g-.5;
 float dapple=.13*swale+.065*rolling+.076*region.x;
 vec3 fair=vec3(.137,.313,.088)*dye*(grass+mow+.072*grainFlow+.046*spread.r+.48*dapple);
 ${pilot?directShortCut(pilot,...landing):''}
 vec3 semi=vec3(.103,.249,.072)*dye*(grass+.12*spread.g+.09*clump.r);
 vec3 longGrass=mix(rough,semi,.23+.53*firstCut);
 longGrass*=mix(vec3(1.),vec3(.82,.84,.94),shoulder);
 longGrass*=1.+dapple+.06*grainFlow+.06*spread.y;
 // Low-contrast wheel wear on the walk out from the tee.
 float trackSide=${h.number===12||h.number===15?'-1.':'1.'};
 float track=p.x*trackSide-(10.8+.34*fromTee+3.4*sin(.059*fromTee));
 float walkway=(1.-smoothstep(.78,1.7,abs(track+.22*patchy+.27*spread.x)))*
   smoothstep(-25.,-10.,fromTee)*(1.-smoothstep(76.,114.,fromTee))*
   smoothstep(1.,4.,borders.w)*smoothstep(2.,6.,seam);
 float wheel=1.-smoothstep(.08,.32,abs(abs(track+.035*mottling)-.62));
 longGrass=mix(longGrass,vec3(.155,.219,.084)*(grass+.10*wheel+.09*fleck),walkway*.54);
 float dryBank=1.-smoothstep(.65,3.1,borders.w+.27*patchy+.38*spread.b);
 longGrass=mix(longGrass,vec3(.157,.211,.078)*(grass+.22*clump.r),dryBank*.68);
 vec3 apron=mix(fair,longGrass,longCut);
 green*=1.+.085*grainFlow;
 diffuseColor.rgb=mix(mix(green,fringe,smoothstep(.994,1.006,collarEdge)),apron,wild);
 wild*=longCut;`
const edges=`
 vec2 teeEdge=abs(p-vec2(0.,yards+1.6))-vec2(3.25,4.6);
 float border=max(teeEdge.x,teeEdge.y)+.022*fleck;
 if(border<.46){
   float teeLane=2.54*(p.x+(.22+.27*mowAxis.y)*(p.y-yards))+.039*patchy;
   float teeCut=mowGain*(.043*sin(teeLane)+.071*(smoothstep(-.46,.46,sin(teeLane))-.5))+.105*grainFlow+.058*spread.g;
   wild=smoothstep(-.022,.022,border);
   vec3 collar=mix(vec3(.073,.201,.042)*dye*(grass+.11*clump.r),diffuseColor.rgb,smoothstep(.24,.42,border));
   diffuseColor.rgb=mix(vec3(.132,.314,.087)*dye*(grass+teeCut),collar,wild);
 }
 float shore=borders.w+.1*patchy+.21*spread.g;
 vec3 silt=mix(vec3(.079,.06,.036),vec3(.243,.185,.109),smoothstep(.0,.49,shore));
 diffuseColor.rgb=mix(silt*(1.+.45*fleck+.28*mottling),diffuseColor.rgb,smoothstep(.28,.68,shore));
 ${pilot?.bank?signedBanks(pilot.bank):''}
 ${boundaryCut()}
 vec2 atlasUV=(p+vec2(128.,80.))/vec2(256.,yards+144.);
 float shadow=texture2D(canopy,clamp(atlasUV,vec2(0.),vec2(1.)),.65).a;
 vec2 atlasEdge=min(atlasUV,1.-atlasUV)*vec2(256.,yards+144.);
 shadow*=smoothstep(0.,4.,min(atlasEdge.x,atlasEdge.y));
 diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.52,.65),shadow*(.76+.16*clump.g+.06*patchy));
 float wooded=smoothstep(.49,.64,max(abs(atlasUV.x-.5),abs(atlasUV.y-.5)));
 vec3 distantPine=vec3(.031,.086,.051)*(1.+.55*rolling+.26*broad+.45*region.y+.32*spread.x);
 diffuseColor.rgb=mix(diffuseColor.rgb,distantPine,wooded);
`

function fairways(scene,canopy,data){
 const {xyz,cuts,normals,index}=data||computeRoutedGrid()
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(xyz,3))
 geo.setAttribute('cutEdges',new T.BufferAttribute(cuts,4))
 geo.setIndex(new T.BufferAttribute(index,1))
 if(normals)geo.setAttribute('normal',new T.BufferAttribute(normals,3));else geo.computeVertexNormals()
 const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({roughness:1}))
 mesh.name='Routed turf • '+h.number;mesh.receiveShadow=true
 turf(mesh,canopy,{fairway,edges,yards:h.yards})
 scene.add(mesh)
 return geo.attributes.position
}

// Mirror only the pond envelope. A distance texture provides fetch and
// shallow-water colour; the same submerged fairway bed determines the coast.
function pond(){
 const vertices=h.water.flat()
 if(!vertices.length)return null
 const xs=vertices.map(p=>p[0]),zs=vertices.map(p=>p[1])
 const x0=Math.floor(Math.min(...xs))-1,z0=Math.floor(Math.min(...zs))-1
 const width=Math.ceil(Math.max(...xs))-x0+1,length=Math.ceil(Math.max(...zs))-z0+1
 const w=width*3,l=length*3,bytes=new Uint8Array(w*l)
 for(let j=0;j<l;j++)for(let i=0;i<w;i++){
   const d=waterEdge(x0+(i+.5)/3,z0+(j+.5)/3)
   bytes[j*w+i]=T.MathUtils.clamp(-24*d,0,255)
 }
 const depth=new T.DataTexture(bytes,w,l,T.RedFormat)
 depth.minFilter=depth.magFilter=T.LinearFilter;depth.needsUpdate=true
 return {cx:x0+width/2,cz:z0+length/2,width,length,depth}
}

function canopy(scene,rand,sun){
 const map=document.createElement('canvas');map.width=1024;map.height=2048
 const c=map.getContext('2d')
 c.scale(map.width/256,map.height/(h.yards+144));c.translate(128,80)
 const onDeck=grounds(scene,c,sun),reserved=horizon(scene,c,sun)
 teeGallery(scene,c,sun)
 const groups=new Map(),geos=new Map(),pine=groveMaterial(sun,true),oak=groveMaterial(sun,false)
 // For an obstructed address, cut only foreground wood inside a narrow
 // lane from the eye to the ball. Trees beyond the ball stay opaque.
 const sight=scene.userData.addressLane=new T.Vector4(0,0,0,0)
 for(const mat of [pine,oak]){
   const treeShader=mat.onBeforeCompile
   mat.onBeforeCompile=shader=>{
     treeShader(shader)
     shader.uniforms.addressLane={value:sight}
     shader.fragmentShader='uniform vec4 addressLane;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       if(addressLane.w>0.){
         vec2 offset=bark.xz-cameraPosition.xz;
         float along=dot(offset,addressLane.xy);
         float across=abs(dot(offset,vec2(-addressLane.y,addressLane.x)));
         if(along>=0.&&along<addressLane.w && across<.39+.36*along
             && bark.y<addressLane.z+2.65)discard;
       }
     `)
   }
 }
 function shade(x,z,r,alpha){
   alpha*=art.shade
   const gradient=c.createRadialGradient(x,z,0,x,z,r)
   gradient.addColorStop(0,'rgba(0,0,0,'+alpha+')')
   gradient.addColorStop(.64,'rgba(0,0,0,'+(alpha*.76)+')')
   gradient.addColorStop(1,'rgba(0,0,0,0)')
   c.fillStyle=gradient;c.fillRect(x-r,z-r,r*2,r*2)
 }
 function plant(x,z,H,shrub=false,back=false,signature=false){
   const view=pilot?.view
   if(view&&!back&&!shrub&&!signature&&z<h.yards-12&&z>view[1]+20){
     const center=view[0]*(h.yards-z)/(h.yards-view[1])
     // Keep the drive's visual corridor open. Only touch trees in dry,
     // deep grass; the trees either side continue to frame the tee.
     if(Math.abs(x-center)<view[2]&&routedLie(x,z)==='Deep rough')return
   }
   if(!back&&(onDeck(x,z,H)||waterEdge(x,z)<2||greenRatio(x,z)<1.48||bunkerRatio(x,z)<1.19||
     fairEdge(x,z)<4||Math.hypot(x,z-h.yards)<14))return
   const conifer=!shrub&&(signature||rand()<(pilot?.kind==='pine'?.68:pilot?.kind==='marsh'?.36:.56))
   const type=conifer?(rand()<.55?0:2):(rand()<.5?4:5)
   const close=!back&&!shrub&&(Math.hypot(x,z-h.yards)<32||Math.hypot(x,z)<30||fairEdge(x,z)<10)
   const lod=close?0:1
   const id=type+':'+lod,sector=id+':'+Math.floor(z/115)
   if(!geos.has(id))geos.set(id,conifer?pineGeometry(type,lod,rand):makeOakGeometry(type,lod))
   if(!groups.has(sector))groups.set(sector,{geo:geos.get(id),material:conifer?pine:oak,rows:[]})
   const W=H*(shrub?1.85:.91+.36*rand()),D=W*(.78+.33*rand())
   const matrix=new T.Matrix4().makeRotationY(rand()*Math.PI*2)
      .scale(new T.Vector3(W,H,D)).setPosition(x,height(x,z)-(shrub?H*.34:.14),z)
   const b=(shrub?.56:.72)+rand()*.31,t=(rand()-.5)*.23
   if(back&&reserved(x,z,H))return
   const tint=new T.Color().setRGB(b+t,b,b-t)
   groups.get(sector).rows.push([matrix,woodlandTint(tint,x,z,conifer)])
   if(back){
     const reach=H*.7/sun.y
     shade(x,z,W*.25,.78)
     shade(x-sun.x*reach,z-sun.z*reach,W*(conifer?.28:.39),.65)
     return
   }
   const lift=(conifer?.77:.65)*H/sun.y
   const sx=x-sun.x*lift,sz=z-sun.z*lift,r=W*(conifer?.23:.4)
   shade(x,z,W*.185,.78);shade(sx,sz,r,.83)
   c.strokeStyle='rgba(0,0,0,.46)';c.lineWidth=H*.022
   c.beginPath();c.moveTo(x,z);c.lineTo(sx,sz);c.stroke()
   for(let i=0;i<7;i++)shade(sx+.62*r*Math.cos(2.4*i),sz+.62*r*Math.sin(2.4*i),r*(.38+.28*rand()),.61)
 }
 for(const [x,z,r,count] of h.groves){
   for(let i=0;i<count;i++){
     const a=i*2.4+.5*rand(),d=Math.sqrt(rand())*r
     const px=x+d*Math.cos(a),pz=z+d*Math.sin(a)
     plant(px,pz,9+rand()*13)
     if(i%2===0)plant(px+rand()*6,pz+rand()*5,2+rand()*4,true)
   }
 }
 // Irregular, three-dimensional tree lines behind the local perimeter.
 for(const side of [-1,1]){
   for(let i=0;i<(h.yards+150)/4;i++){
     const z=-68+4*i+4*rand()
     if(pilot){
       const bend=(pilot.kind==='open'?20:15)*Math.sin(.029*z+side*.8+h.number*.19)+8*Math.cos(.083*z+side*1.1)
       const glade=Math.sin(z*.052+side*2.)
       // Reposition this band rather than adding a wall of trees.
       if(glade>.59&&i%3!==0)continue
       plant(side*(112+bend+rand()*34),z,8+rand()*17+(glade<-.55?4:0),false,true)
     }else plant(side*(112+rand()*32),z,9+rand()*17,false,true)
   }
   for(let i=0;i<62;i++){
     const x=i*4-123,z=side<0?-55-rand()*28:h.yards+38+rand()*34
     plant(x,z,9+rand()*15,false,true)
     plant(x,z+(side<0?4:-4),4+rand()*5,true,true)
   }
 }
 if(pilot)for(const [x,z,y] of pilot.hero){
   if(routedLie(x,z)==='Deep rough'&&fairEdge(x,z)>7&&waterEdge(x,z)>3&&bunkerRatio(x,z)>1.35){
     plant(x,z,y,false,false,true)
     plant(x-2.3,z+1.1,2.0,true)
   }
 }
 if(pilot)for(const [cx,cz,r] of pilot.creek){
   for(let i=0;i<14;i++){
     const a=i*2.4,d=Math.sqrt(rand())*r
     const x=cx+d*Math.cos(a),z=cz+d*Math.sin(a)
     if(pilot.clear.some(([u,v,s])=>Math.hypot(u-x,v-z)<s))continue
     if(waterEdge(x,z)<2.5||waterEdge(x,z)>7.0||routedLie(x,z)!=='Deep rough')continue
     plant(x,z,8+rand()*9,false,false,true)
     plant(x+1.2,z-1.3,1.2+rand()*1.05,true)
   }
 }
 for(const {geo,material,rows} of groups.values()){
   const trees=new T.InstancedMesh(geo,material,rows.length)
   trees.name='Routed woodlands'
   rows.forEach(([matrix,color],i)=>{trees.setMatrixAt(i,matrix);trees.setColorAt(i,color)})
   scene.add(trees)
 }
 addCourseService(scene,c,sun)
 const atlas=new T.CanvasTexture(map);atlas.flipY=false
 return atlas
}

function furniture(scene){
 teeBox(scene,h.yards)
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=480
 const pen=canvas.getContext('2d')
 pen.fillStyle='#12392e';pen.fillRect(0,0,768,480)
 pen.strokeStyle='#d9c18c';pen.lineWidth=12;pen.strokeRect(18,18,732,444)
 pen.fillStyle='#fff7df';pen.textAlign='center'
 pen.font='bold 210px Georgia';pen.fillText(String(h.number),188,301)
 pen.font='bold 126px sans-serif';pen.fillText(String(h.yards),524,228)
 pen.font='bold 59px sans-serif';pen.fillText('YARDS',524,310)
 pen.fillStyle='#d9c18c';pen.fillRect(343,96,7,275)
 const plate=new T.CanvasTexture(canvas);plate.colorSpace=T.SRGBColorSpace;plate.anisotropy=8
 const plaque=new T.Mesh(new T.PlaneGeometry(.78,.54),new T.MeshStandardMaterial({map:plate}))
 plaque.position.set(-3.65,.69,h.yards-2.15);plaque.rotation.order='YXZ'
 plaque.rotation.set(-Math.PI/2,Math.PI/2,0);plaque.receiveShadow=true;scene.add(plaque)
 yardageSeat(scene,plaque)
}

// Reuse a single buffer around the current lie, instead of planting millions
// of blades from the tee to the green. Every square yard has a stable seed.
function closeRough(scene){
 const fan=bladeFan(true),g=new T.InstancedBufferGeometry(),n=20,count=n*n*63
 const roots=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
 const tufts=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
 g.index=fan.index
 for(const name of ['position','normal','color'])g.setAttribute(name,fan.attributes[name])
 g.setAttribute('roots',roots);g.setAttribute('tuft',tufts)
 const patch=new T.Mesh(g,tuftMaterial(stance,roughAddress))
 patch.frustumCulled=false;patch.receiveShadow=true
 scene.add(patch)
 let previousX,previousZ
 return cam=>{
   const X=Math.round(roughAddress.x),Z=Math.round(roughAddress.y)
   patch.visible=cam.position.y<13&&Math.hypot(cam.position.x-X,cam.position.z-Z)<16
   if(!patch.visible||X===previousX&&Z===previousZ)return
   previousX=X;previousZ=Z
   let i=0
   for(let u=X-n/2;u<X+n/2;u++)for(let v=Z-n/2;v<Z+n/2;v++){
     let seed=1+((u+500)*4987+(v+500)*8219)%2147483646
     const rand=()=> (seed=seed*16807%2147483647)/2147483647
     for(let j=0;j<63;j++){
       const x=u+rand(),z=v+rand(),kind=routedLie(x,z)
       if(kind!=='Rough'&&kind!=='Deep rough'||greenRatio(x,z)<1.09||waterEdge(x,z)<.58)continue
       if(Math.abs(x+3.65)<.3&&Math.abs(z-h.yards+2.15)<.42)continue
       const border=Math.max(Math.abs(x)-3.25,Math.abs(z-h.yards-1.6)-4.6)
       const gap=Math.min(border,fairEdge(x,z),7*(bunkerRatio(x,z)-1))
       const length=(kind==='Deep rough'?.076:.047)*(.65+.72*rand())*(.42+.58*T.MathUtils.smoothstep(gap,0,.6))
       roots.setXYZ(i,x,height(x,z)-.005,z)
       tufts.setXYZW(i++,(kind==='Deep rough'?-1:1)*(.115+.051*rand()),length,Math.PI*2*rand(),2*rand()-1)
     }
   }
   g.instanceCount=i;roots.needsUpdate=true;tufts.needsUpdate=true
 }
}

// Low reed clumps collect in broken patches along the water, not a uniform
// hedge obscuring the landing area. All stems share one instanced draw call.
function marsh(scene,rand){
 const rows=[]
 for(const points of h.water)points.forEach(([x,z],i)=>{
   const [a,b]=points[(i+1)%points.length],dist=Math.hypot(a-x,b-z)
   for(let t=0;t<dist;t+=2+rand()*4){
     const u=x+t*(a-x)/dist,v=z+t*(b-z)/dist
     if(greenRatio(u,v)<1.4||fairEdge(u,v)<1.2||rand()<.45)continue
     for(let j=0;j<32;j++){
       const px=u+rand()*2.9-1.45,pz=v+rand()*2.9-1.45
       const edge=waterEdge(px,pz)
       if(edge<-.19||edge>.77)continue
       rows.push([px,height(px,pz)-.04,pz,.18+rand()*.43])
     }
   }
 })
 if(!rows.length)return
 const geo=bladeFan(),mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 const reeds=new T.InstancedMesh(geo,mat,rows.length)
 rows.forEach(([x,y,z,l],i)=>{
   reeds.setMatrixAt(i,new T.Matrix4().makeRotationY(rand()*6.28).scale(new T.Vector3(.56,l,.56)).setPosition(x,y,z))
   reeds.setColorAt(i,new T.Color().setRGB(.9+rand(),.65+rand()*.5,.68))
 })
 scene.add(reeds)
}

function creekStones(scene){
 if(!pilot)return
 let k=pilot.seed
 const noise=()=>((k=(Math.imul(k,1664525)+1013904223)>>>0)/4294967296)
 const samples=[]
 for(const [cx,cz,r] of pilot.creek)for(let i=0;i<65;i++){
   const a=i*2.39996,d=Math.sqrt(noise())*r,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d
   const water=waterEdge(x,z)
   if(water<.15||water>1.2||greenRatio(x,z)<1.6||fairEdge(x,z)<2||bunkerRatio(x,z)<1.12)continue
   samples.push([x,z,noise()])
 }
 if(!samples.length)return
 const g=new T.IcosahedronGeometry(1,1),m=new T.MeshStandardMaterial({roughness:.94})
 const rocks=new T.InstancedMesh(g,m,samples.length)
 rocks.name='Creek • low limestone and peat shelves'
 const transform=new T.Matrix4(),tint=new T.Color(),scale=new T.Vector3()
 samples.forEach(([x,z,n],i)=>{
   transform.makeRotationY(n*6.283).scale(scale.set(.32+.42*n,.10+.10*n,.32+.22*(1-n)))
     .setPosition(x,height(x,z)-.021,z)
   rocks.setMatrixAt(i,transform)
   rocks.setColorAt(i,tint.setRGB(.21+.12*n,.19+.10*n,.125+.10*n))
 })
 rocks.receiveShadow=true
 scene.add(rocks)
}
export async function buildRoutedScene(scene,random,sun){
 const data=bakedRoutedGrid()
 const shade=canopy(scene,random,sun)
 closingGallery(scene)
 const turfPositions=fairways(scene,shade,await data)
 furniture(scene);markLimits(scene,shade,sun,turfPositions)
 marsh(scene,random);creekStones(scene)
 understory(scene,shade)
 if(h.number>=10&&h.number<=12)(await import('./signature-early.js')).signatureEarly(scene,shade)
 else if(h.number>=13&&h.number<=15)(await import('./signature-middle.js')).signatureMiddle(scene)
 const blades=closeRough(scene),reflect=lake(scene,grain,sun,pond())
 return (renderer,cam,now)=>{
   blades(cam)
   reflect(renderer,cam,now)
 }
}
