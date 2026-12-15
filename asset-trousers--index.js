import * as T from './three.module.js'
import {twill,clothFinish} from './blender-weave.js'
import {block,faces} from './asset-trousers--rest.js'

const decode=(s,C)=>new C(Uint8Array.from(atob(s),v=>v.charCodeAt(0)).buffer)
const rest=Float32Array.from(decode(block,Int16Array),v=>v/32000)
const indices=decode(faces,Uint16Array)
const {smoothstep}=T.MathUtils
const v=()=>new T.Vector3()
function cloth(color){
 const m=new T.MeshStandardMaterial({color,roughness:.93})
 m.customProgramCacheKey=()=> 'rd-tournament-twill'
 m.onBeforeCompile=sh=>{
   sh.uniforms.rdTwill={value:twill}
   sh.vertexShader='attribute vec3 blockPosition; varying vec3 blockPoint;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nblockPoint=blockPosition;')
   sh.fragmentShader='uniform sampler2D rdTwill; varying vec3 blockPoint;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     // Millimetre coordinates travel with the cloth. Antialias the weave
     // and the two rows of stitching before they become subpixel.
     vec3 p=blockPoint*1000.;
     float x=p.x,z=abs(p.z),h=-p.y;
     float aa=max(.25,.5*length(fwidth(p)));
     vec2 tc=vec2(p.z+.74*p.x,h+.23*p.x);
     vec2 dyed=tc*.0042+.036*vec2(sin(.061*h),sin(.045*x));
     float dye=.98+.78*(texture2D(rdTwill,tc*.023).r-.502)+.17*(texture2D(rdTwill,dyed).r-.502);
     float outside=smoothstep(114.,144.,z);
     float seam=abs(x+5.+7.*smoothstep(190.,236.,h));
     float pocket=abs(x-20.-.57*(h+21.));
     float slash=outside*smoothstep(-27.,-21.,h)*(1.-smoothstep(67.,74.,h));
     dye-=outside*.35*(1.-smoothstep(.45,1.45+aa,seam));
     dye+=outside*.085*(1.-smoothstep(.2,1.+aa,abs(seam-2.7)));
     dye-=slash*.44*(1.-smoothstep(.45,2.0+aa,pocket));
     dye+=slash*.10*(1.-smoothstep(.1,1.7+aa,abs(pocket-3.)));
     // Narrow, low-contrast double welt on the seat, not painted bars.
     float back=(1.-smoothstep(-98.,-80.,x))*smoothstep(24.,31.,z)*(1.-smoothstep(129.,136.,z));
     float y=h-37.+.056*(z-80.);
     dye-=back*(.42*(1.-smoothstep(.5,2.45+aa,abs(y)))+.17*(1.-smoothstep(.1,1.3+aa,abs(y-6.))));
     dye+=back*.12*(1.-smoothstep(.3,1.8+aa,abs(y-2.35)));
     float seat=(1.-smoothstep(-92.,-40.,x))*(1.-smoothstep(80.,130.,h));
     dye-=.15*seat*(1.-smoothstep(.4,1.5+aa,z));
     float fly=smoothstep(81.,111.,x)*(1.-smoothstep(77.,100.,h));
     dye-=fly*(.24*(1.-smoothstep(.3,1.5+aa,z))+.11*(1.-smoothstep(.15,1.2+aa,abs(p.z+18.*(1.-smoothstep(64.,91.,h))))));
     dye-=.19*(1.-smoothstep(.14,1.1+aa,abs(h-837.)));
     dye*=.79+.21*smoothstep(-36.,-8.,h);
     dye*=1.-.12*(1.-smoothstep(0.,52.,z))*smoothstep(92.,145.,h)*(1.-smoothstep(210.,350.,h));
     diffuseColor.rgb*=dye;
   `)
   sh.fragmentShader=clothFinish(sh.fragmentShader)
 }
 return m
}

// The waist and both legs share one indexed surface, including the saddle.
// Store the tailor's coordinates separately so pocket and seam placement
// cannot slide when the hip rotates or the player lifts a heel.
export function tournamentTwill(hips,color){
 const g=new T.BufferGeometry(),p=new T.BufferAttribute(rest.slice(),3)
 g.setIndex(new T.BufferAttribute(indices,1))
 g.setAttribute('position',p.setUsage(T.DynamicDrawUsage))
 g.setAttribute('blockPosition',new T.BufferAttribute(rest,3))
 const suit=new T.Mesh(g,cloth(color))
 suit.name='Tournament twill';suit.castShadow=suit.receiveShadow=true;suit.frustumCulled=false
 hips.add(suit)
 const count=p.count,weights=new Float32Array(count*6)
 for(let i=0;i<count;i++){
   const x=rest[3*i],z=rest[3*i+2],a=Math.abs(z),h=-rest[3*i+1]
   const f=(h-.032)/.407,r=f-1,d=Math.max(0,.21-Math.abs(r))
   weights[6*i]=smoothstep(h,-.013,.285)
   weights[6*i+5]=smoothstep(h,.048,.348)
   weights[6*i+1]=smoothstep(a,0,.079)
   weights[6*i+2]=d*d/.84
   const dart=r-.95*(a-.101)+.026*Math.sign(z)
   weights[6*i+3]=.0062*Math.exp(-((dart/.175)**2))*Math.sin(38*dart+9*x)*smoothstep(-x,-.023,.056)
     +.0032*Math.exp(-(((r+.12)/.17)**2))*Math.sin(27*r-27*(a-.101))*smoothstep(a,.09,.162)
     +.005*Math.exp(-(((r+.065)/.13)**2))*smoothstep(x,.04,.079)
   weights[6*i+4]=smoothstep(f,.79,1.21)
 }
 function frame(){return {thigh:v(),shin:v(),bend:v(),flex:0}}
 const left=frame(),right=frame(),inv=new T.Quaternion(),axis=v(),turn=new T.Quaternion(),down=new T.Vector3(0,-1,0),a=v(),b=v()
 function place(out,s,leg,i){
   const x=rest[3*i],y=rest[3*i+1],z=rest[3*i+2]
   const f=(-y-.032)/.407
   axis.lerpVectors(leg.thigh,leg.shin,weights[6*i+4]).normalize()
   turn.setFromUnitVectors(down,axis)
   out.set(x-weights[6*i+3]*leg.flex,0,z-s*.101).applyQuaternion(turn)
   out.addScaledVector(leg.thigh,f).addScaledVector(leg.bend,Math.max(0,f-1)+weights[6*i+2])
   out.y-=.032;out.z+=s*.101
 }
 function pose(){
   for(let i=0;i<count;i++){
     const x=rest[3*i],y=rest[3*i+1],z=rest[3*i+2]
     const w=weights[6*i]
     if(!w)continue
     const s=z>0?1:-1
     place(a,s,s>0?right:left,i)
     const side=weights[6*i+1]
     if(side<1&&y>-.29){
       place(b,-s,s>0?left:right,i)
       a.lerp(b,.5*(1-side)*(1-smoothstep(-y,.115,.29)))
     }
     p.setXYZ(i,x+(a.x-x)*w,y+(a.y-y)*weights[6*i+5],z+(a.z-z)*w)
   }
   p.needsUpdate=true;g.computeVertexNormals()
 }
 // swingMotion evaluates lead then trail. Pose once both targets are known.
 return s=>(hip,knee,ankle)=>{
   const leg=s<0?left:right
   inv.copy(hips.quaternion).invert()
   leg.thigh.subVectors(knee,hip).applyQuaternion(inv)
   leg.shin.subVectors(ankle,knee).applyQuaternion(inv)
   leg.bend.subVectors(leg.shin,leg.thigh)
   leg.flex=Math.min(1,3.2*leg.bend.length())
   if(s>0)pose()
 }
}
