import * as T from './three.module.js'
import {pilot,woodlandTint} from './course-art.js'
import {hole as h} from './holes.js'
import {groundHeight} from './routing.js'

// Shared only by the visual skirt and its planting. The physics surface
// and the stakes remain in routing.js.
export function scenicHeight(x,z){
 const outside=Math.max(Math.abs(x)-148,-z-91,z-h.yards-85)
 const ridge=T.MathUtils.smoothstep(outside,0,110)*
   (6+1.7*Math.sin(x*.021+z*.04)+1.5*Math.sin(z*.012-x*.071)+1.1*Math.cos(x*.038+z*.021))
 return groundHeight(x,z)+ridge
}

// Closed, scalloped volumes, never camera-facing cards. Each represents
// several overlapping tree crowns, at least 75 yd beyond the pin.
function hummock(rand){
 const pos=[],colors=[],indices=[],bud=[]
 function lobe(x,y,z,r,t,sides,tone){
   const start=pos.length/3
   function point(a,b,c,brightness){
     pos.push(a,b,c)
     bud.push((a-x)/r,(b-y)/t,(c-z)/r)
     const v=brightness*tone
     const canopy=Math.max(0,Math.min(1,(b+.04)/1.19))
     colors.push(v*(.72+.30*canopy),v*(.90+.10*canopy),v*(.87-.18*canopy))
   }
   point(x,y-t,z,.40)
   const phase=rand()*6
   for(let j=0;j<sides;j++){
     const a=phase+j*2*Math.PI/sides,d=r*(1.02+.19*rand())
     point(x+d*Math.cos(a),y+t*(.20+.39*rand()),z+d*Math.sin(a),.64+.29*rand())
     const u=start+j+1,v=start+(j+1)%sides+1
     indices.push(start,u,v,start+sides+1,v,u)
   }
   point(x+r*(rand()-.5)*.38,y+1.13*t,z+r*(rand()-.5)*.38,1.15)
 }
 lobe(0,.17,0,.55,.61,8,.82)
 for(let j=0;j<7;j++){
   const a=j*2.4,d=.13+rand()*.21
   lobe(Math.cos(a)*d,.42+rand()*.22,Math.sin(a)*d,.17+.10*rand(),.31+.16*rand(),5,.84+rand()*.27)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('bud',new T.Float32BufferAttribute(bud,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(indices);g.computeVertexNormals()
 return g
}

function leafLight(sun,rand){
 // Fixed world detail gives parallax during ball flight. Mip filtering
 // resolves the speckle into broader patches as crowns recede.
 const size=128,noise=new Uint8Array(size*size)
 for(let j=0;j<noise.length;j++)noise[j]=rand()*256
 const grain=new T.DataTexture(noise,size,size,T.RedFormat)
 grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter
 grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.generateMipmaps=true;grain.needsUpdate=true
 const m=new T.MeshBasicMaterial({vertexColors:true})
 m.onBeforeCompile=s=>{
   s.uniforms.horizonSun={value:sun}
   s.uniforms.leaves={value:grain}
   s.vertexShader='uniform vec3 horizonSun;attribute vec3 bud;varying vec3 canopyUV,vBud;\n'+s.vertexShader.replace('#include <project_vertex>',`
     #include <project_vertex>
     vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
     canopyUV=p*.029;vBud=bud;
     mat3 b=mat3(instanceMatrix);
     vec3 n=normalize(b*(normal/vec3(dot(b[0],b[0]),dot(b[1],b[1]),dot(b[2],b[2]))));
     // The canopy is green even in shade. Carry blue skylight mostly
     // into the outer layers rather than turning nearby trees teal.
     float sunlit=smoothstep(-.28,1.,dot(n,horizonSun));
     vColor.rgb*=mix(vec3(.71,.81,.91),vec3(1.32,1.26,1.10),sunlit);
     // Horizontal range keeps the woodland consistent when the camera
     // gets high enough to see several belts at once.
     float depth=.26*smoothstep(118.,365.,length(cameraPosition.xz-p.xz));
     vColor.rgb=mix(vColor.rgb,vec3(.129,.179,.180),depth);
   `)
   s.fragmentShader='uniform sampler2D leaves;varying vec3 canopyUV,vBud;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float patina=texture2D(leaves,canopyUV.xy+canopyUV.z*vec2(.67,.29),-.32).r-.5;
     float clusters=texture2D(leaves,(canopyUV.zy+canopyUV.x*vec2(.76,.21))*.24).r-.5;
     // Erode the outermost twigs in 3D; the solid core remains opaque
     // and the sky can peek between boughs from any viewing direction.
     if(dot(vBud.xz,vBud.xz)*.71+pow(max(0.,vBud.y),2.)>.92+.6*patina+.28*clusters)discard;
     float crown=clamp(vBud.y+.36,0.,1.);
     diffuseColor.rgb*=1.+(.42+.19*crown)*patina+.58*clusters;
     diffuseColor.rgb*=mix(vec3(.92,.97,1.04),vec3(1.08,1.02,.91),crown);
   `)
 }
 return m
}

const sites={3:[-48,-49],5:[41,-56],9:[-6,-56],11:[-51,-52],13:[-59,-50],16:[26,-50],18:[5,-51]}

export function horizon(scene,c,sun){
 let state=14383+h.number*391
 const rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
 // Vary the skyline of the outer forest only. No changes to geometry
 // inside the stakes, tree positions, the terrain or the lodges.
 const skyline=pilot?.kind==='pine'?1.18:pilot?.kind==='open'?.78:pilot?.kind==='creek'?1.06:.88
 const material=leafLight(sun,rand)
 const geometry=[hummock(rand),hummock(rand)]
 // Staggered woods with clearings. The outer bands are wider and lower
 // contrast. Split the four banks so off-screen woods can be culled.
 for(const side of [-1,1])for(const flank of [true,false]){
   const rows=[],phase=rand()*6.28
   for(const [offset,step] of [[0,10],[24,14],[58,16],[100,20],[159,24],[228,29]]){
     const length=flank?h.yards+172+2*offset:272+2*offset
     for(let i=0;i<length;i+=step){
       const u=i+step*rand()-length/2
       const scallop=Math.sin(.053*u+phase+offset*.04)+.5*Math.cos(.13*u-2*phase)
       if(scallop<-.79&&rand()<.61)continue
       const edge=offset+step*(.95*rand()+.58*scallop)
       const x=flank?side*(151+edge):u
       const z=flank?u+h.yards/2:(side>0?h.yards+82+edge:-92-edge)
       const high=(9.7+rand()*6.8+2.1*scallop-offset*.014)*skyline
       const width=step*(1.52+rand()*.82)
       const angle=rand()*Math.PI*2
       const matrix=new T.Matrix4().makeRotationY(angle)
         .scale(new T.Vector3(width,high,width*(.65+rand()*.54)))
         .setPosition(x,scenicHeight(x,z)-.8,z)
       const moss=rand(),b=.81+rand()*.36
       // Green oak clusters and cooler pine bands use the same existing
       // batches. The broad variation follows the course, not the view.
       const woodland=.5+.5*Math.sin(.034*x+.022*z+phase)
       const color=new T.Color().setRGB(.032+.050*moss+.027*woodland,
         .078+.061*moss+.023*woodland,.036+.013*(1-moss)-.008*woodland).multiplyScalar(b)
       rows.push([matrix,woodlandTint(color,x,z,woodland<.5)])
     }
   }
   // Reuse the green-side batch for clipped plantings beside the steps.
   const site=sites[h.number]
   if(!flank&&side<0&&site){
     const [cx,cz]=site,home=h.number===18||h.number===9
     for(const sign of [-1,1])for(let i=0;i<(home?15:4);i++){
       const u=(home?6.5:3.6)+i*(home?2.19:1.58)
       const x=cx+sign*u,z=cz+(u<12?6.6:u<26?9.6:5.9)
       const matrix=new T.Matrix4().makeRotationY(i*2.4)
         .scale(new T.Vector3(home?4.2:3,1.37+.39*Math.sin(i),2.7))
         .setPosition(x,groundHeight(x,z)-.15,z)
       rows.push([matrix,new T.Color(0x425d29)])
     }
   }
   const bank=new T.InstancedMesh(geometry[Number(flank)],material,rows.length)
   bank.name='Hammock forest • '+h.number
   rows.forEach(([matrix,color],i)=>{bank.setMatrixAt(i,matrix);bank.setColorAt(i,color)})
   scene.add(bank)
 }
 return lodges(scene,c,sun)
}

// The final green looks up at the members' veranda. On selected earlier
// holes only low outbuildings show through the tree line.
function lodges(scene,c,sun){
 const site=sites[h.number]
 if(!site)return ()=>false
 const [cx,cz]=site,home=h.number===18
 const base=groundHeight(cx,cz),boxes=[],roof=[],clay=[]
 const stucco=0xe5d5b7,trim=0xfff2d5,glass=0x344844,shadow=0x655545
 function block(x,y,z,w,t,d,color){
   const matrix=new T.Matrix4().makeScale(w,t,d).setPosition(cx+x,base+y,cz+z)
   boxes.push([matrix,new T.Color(color)])
 }
 function hip(x,y,z,w,d,rise){
   const a=w*.5+.48,b=d*.5+.48,r=Math.max(0,a-b)
   const corners=[[-a,b],[a,b],[a,-b],[-a,-b]]
   function face(p,q,ridge,tint){
     const color=new T.Color(0xa85338).multiplyScalar(tint)
     for(const [i,j,k=0] of [p,q,ridge]){
       roof.push(cx+x+i,base+y+k,cz+z+j);clay.push(color.r,color.g,color.b)
     }
   }
   for(let j=0;j<4;j++){
     const p=corners[j],q=corners[(j+1)%4],top=[Math.sign(q[0])*r,0,rise]
     face(p,q,top,1)
     if(p[0]!==q[0]&&r)face(p,top,[-top[0],0,rise],.96)
   }
   block(x,y-.13,z,w+.96,.26,d+.96,shadow)
   if(r)block(x,y+rise,z,r*2+.15,.18,.25,0xac6341)
 }
 function wing(x,z,w,d,floors){
   const H=4.1*floors,front=z+d/2
   block(x,(H-1.4)/2,z-.8,w,H+1.4,d-1.6,stucco)
   for(let j=0;j<floors;j++){
     const y=j*4.1
     block(x,y+2,front-1.6,w-.65,3.55,.07,shadow)
     block(x,y+.18,front-.8,w+.35,.4,2.1,trim)
     block(x,y+1.2,front,w,.13,.13,trim)
     const bays=Math.round(w/3.4)
     for(let i=0;i<=bays;i++){
       const u=x+(i/bays-.5)*(w-.4)
       block(u,y+2,front-.14,.37,4.08,.38,trim)
       block(u,y+3.59,front-.14,.66,.46,.56,stucco)
       if(i===bays)break
       const v=u+(w-.4)/bays/2
       block(v,y+1.87,front-1.49,2.5,2.96,.19,glass)
       block(v,y+1.88,front-1.38,.12,2.98,.08,trim)
       block(v,y+2.46,front-1.36,2.5,.10,.08,trim)
     }
     for(const side of [-1,1])for(let i=0;i<3;i++)
       block(x+side*w/2,y+2,z-3+i*2.5,.1,2.1,1.24,glass)
   }
   hip(x,H,z,w,d,2.5)
 }
 wing(0,0,home?24:17,10,home?2:1)
 if(home){
   for(const side of [-1,1]){
     wing(19*side,2,14,12,2)
     wing(32*side,-1,12,9,1)
     block(side*19,10,0,2,3.8,1.35,stucco)
     block(side*19,11.93,0,2.42,.32,1.65,shadow)
   }
   block(0,11,0,5.3,5,5.3,stucco)
   for(const s of [-1,1])for(const i of [-1,0,1]){
     block(i*1.28,12,s*2.66,.89,1.95,.12,glass)
     block(s*2.66,12,i*1.28,.12,1.95,.89,glass)
   }
   hip(0,13.6,0,5.6,5.6,2.62)
   block(0,16.64,0,.15,1.42,.15,shadow)
 }
 for(let i=0;i<5;i++)block(0,.22-i*.145,5.32+i*.49,(home?9:3.1)+i*.5,.4,.58,stucco)
 const walls=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),boxes.length)
 boxes.forEach(([matrix,color],i)=>{walls.setMatrixAt(i,matrix);walls.setColorAt(i,color)})
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(roof,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(clay,3));geo.computeVertexNormals()
 const roofs=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true}))
 walls.name='Club veranda';roofs.name='Terracotta hips';scene.add(walls,roofs)
 const width=home?76:17,lift=(home?8:4)/sun.y
 c.save();c.fillStyle='rgba(0,0,0,.63)'
 c.fillRect(cx-width/2,cz-5,width,11)
 c.beginPath()
 const dx=-sun.x*lift,dz=-sun.z*lift,left=cx-width/2
 c.moveTo(left,cz+5);c.lineTo(left+dx,cz+5+dz);c.lineTo(left+dx,cz-5+dz)
 c.lineTo(left+width+dx,cz-5+dz);c.lineTo(left+width,cz-5);c.lineTo(left,cz-5);c.fill();c.restore()
 return (x,z,H)=>Math.abs(x-cx)<width/2+H*.24&&Math.abs(z-cz)<9+H*.23
}
