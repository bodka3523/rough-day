import * as T from './three.module.js'
import {height,lie} from './course.js'

const lakeY=-.93

// One active contact at a time. Reuse the same fragments and soft masks for
// every shot, without consuming any of the simulation's random numbers.
export function impacts(scene,ball,sun){
 const group=new T.Group()
 scene.add(group)
 const material=new T.MeshPhongMaterial({shininess:24})
 const chips=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),material,22)
 chips.instanceMatrix.setUsage(T.DynamicDrawUsage)
 chips.frustumCulled=false
 group.add(chips)
 const parts=Array.from({length:chips.count},()=>({}))
 const pivot=new T.Object3D(),tint=new T.Color()
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=64
 const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32)
 grad.addColorStop(0,'white');grad.addColorStop(.32,'#ffffffba');grad.addColorStop(1,'#ffffff00')
 ctx.fillStyle=grad;ctx.fillRect(0,0,64,64)
 const soft=new T.CanvasTexture(canvas)
 const dust=Array.from({length:3},()=>{
   const m=new T.Sprite(new T.SpriteMaterial({map:soft,color:0xeedbc3,depthWrite:false}))
   group.add(m)
   return m
 })
 // The static player shadow map does not follow the ball downrange.
 const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
   map:soft,color:0x182112,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2
 }))
 scene.add(shadow)
 const up=new T.Vector3(0,0,1),normal=new T.Vector3()
 const age={value:0}
 const rings=new T.Mesh(new T.PlaneGeometry(1.7,1.7),new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{age,light:{value:new T.Vector2(sun.x,-sun.z).normalize()}},
   vertexShader:`varying vec2 local;
     void main(){local=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 local;
     uniform float age;
     uniform vec2 light;
     void main(){
       float d=length(local);
       vec2 n=local/max(.001,d);
       float radius=.034+age*(1.36-.55*age);
       float offset=radius-d+.004*sin(dot(n,vec2(6.,4.))+age*9.);
       float width=.007+age*.008+.65*fwidth(d);
       // A small, sun-facing glint on each crest and a soft trough behind it.
       vec3 x=(offset-vec3(0.,.063,.119))/width;
       vec3 y=x-.015/width;
       vec3 weight=vec3(1.,.48,.19);
       float crest=dot(exp(-x*x),weight);
       float trough=dot(exp(-y*y),weight);
       float glint=.42+.58*pow(max(0.,dot(n,light)),3.);
       float foam=exp(-d*d*195.-age*14.);
       float fade=1.-smoothstep(.04,.66,age);
       float shine=crest*glint+foam;
       float shade=.45*trough;
       vec3 tint=mix(vec3(.012,.062,.081),vec3(.84,.94,1.),shine/max(.001,shine+shade));
       gl_FragColor=vec4(tint,min(.77,(shine+shade)*fade*.82));
       #include <colorspace_fragment>
     }`
 }))
 rings.rotation.x=-Math.PI/2
 group.add(rings)
 let cut=false,escaping=false,sand=false,water=false,strength=0,forward=0,side=0,duration=0
 function clear(){group.visible=shadow.visible=false}
 clear()
 // Triggered only by a newly cut scar. Start just beyond the ball, in
 // the grass lifted by the leading edge, not up at the ball's centre.
 function divot(p,aim,power){
   emit('Cut',p,Math.sin(aim),-Math.cos(aim),power)
 }
 // Keep the same 22-fragment, three-sprite pool. A rebound replaces
 // only a few grains: never erase the primary cloud on the first hop.
 function sandStrike(p,aim,power){
   emit('Sand strike',p,Math.sin(aim),-Math.cos(aim),power)
 }
 function sandBounce(p,repeat){
   const speed=Math.hypot(p.u,p.w,p.v)
   if(!repeat||!sand||!group.visible){
     emit('Bunker',p,p.u,p.w,Math.min(.23,speed/20))
     return
   }
   const start=age.value,gain=Math.min(1,speed*1.6)
   for(let i=0;i<4;i++){
     const part=parts[i],a=i*2.4+start
     part.start=start;part.x=p.x-group.position.x;part.z=p.z-group.position.z
     part.y=height(p.x,p.z)+.004-group.position.y
     part.u=.27*p.u+.54*gain*Math.cos(a);part.w=.27*p.w+.54*gain*Math.sin(a)
     part.v=(.76+.09*i)*gain;part.size=.004*gain
   }
 }
 function sandRoll(p){
   emit('Bunker',p,p.u,p.w,Math.min(.12,Math.hypot(p.u,p.w)/36))
 }
 function land(surface,p,dx,dz,carry,speed){
   if(surface!=='Water'&&surface!=='Bunker'&&(carry<10||!['Green','Fairway','Rough','Deep rough','Tee'].includes(surface)))return
   emit(surface,p,dx,dz,Math.min(1,surface==='Bunker'?speed/46:carry/90))
 }
 function emit(surface,p,dx,dz,energy){
   cut=surface==='Cut'
   const green=surface==='Green'
   escaping=surface==='Sand strike'
   water=surface==='Water';sand=escaping||surface==='Bunker'
   const len=Math.hypot(dx,dz)||1
   forward=dx/len;side=dz/len
   strength=.42+.58*Math.sqrt(energy)
   const x=p.x+(cut?.09*forward:0),z=p.z+(cut?.09*side:0)
   group.position.set(x,water?lakeY+.005:height(x,z)+.003,z)
   age.value=0
   duration=water?.66:escaping?.58:sand?.38:cut?.34:green?.19:.25
   group.visible=true;rings.visible=water
   rings.scale.setScalar(strength)
   for(const [i,m] of dust.entries()){
     m.visible=sand
     if(sand)m.material.color.set([0xa47649,0xffedc8,0xfff6de][i])
   }
   material.specular.set(water?0xc2e8ff:0x0c0c08)
   chips.count=escaping?22:Math.ceil((water?22:sand?18:cut?17:green?8:10)*strength)
   let seed=123+Math.floor(len*103+x*37+z*13)
   const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
   const spread=water?.92:escaping?3.45:sand?1.5:cut?1.02:green?.86:.91
   const lift=water?2.46:escaping?5.1:sand?2.15:cut?1.77:green?1.04:1.23
   const drift=water?.20:escaping?3.1:sand?.54:cut?1.67:.45
   for(let i=0;i<chips.count;i++){
     const a=random()*Math.PI*2,r=(.25+.75*random())*strength*spread
     const c=Math.cos(a)*r+drift*strength,s=Math.sin(a)*r
     const u=c*forward-s*side,w=c*side+s*forward
     const v=(.42+.58*random())*lift*strength
     const soil=!water&&!sand&&!green&&i%3===0
     const size=(.6+.6*random())*(water?.006:escaping?.012:sand?.007:soil?.008:cut?.005:green?.004:.0047)
     const aspect=water?1.6:escaping?1.55:sand?1.18:soil?1.65:3.1
     Object.assign(parts[i],{u,v,w,size,aspect,start:0,x:0,y:0,z:0,spin:(random()-.5)*43})
     tint.set(water?0xa7d8e9:sand?(i%3===0?0xffedcd:i%3===1?0x9d7141:0xc49b62):soil?0x725032:i%2?0x91b54b:0x648636).multiplyScalar(.62+.54*random())
     // A small cohesive plug of turf tumbles ahead of the iron. Its
     // grass cap and soil underside share an axis, launch and angular rate.
     if(cut&&i<2){
       Object.assign(parts[i],{u:(2.85*forward-.48*side)*strength,w:(2.85*side+.48*forward)*strength,v:1.80*strength})
       tint.set(i===0?0x523622:0x89a246)
     }else if(green){
       // The pitch mark releases short, low flecks, not a second divot.
       parts[i].aspect=1.95
       tint.set(i%3===0?0x456025:i%3===1?0xb7ce6b:0x698633)
     }
     chips.setColorAt(i,tint)
   }
   chips.instanceColor.needsUpdate=true
 }
 function update(dt){
   shadow.visible=false
   if(ball.visible&&ball.position.y<2){
     const {x,y,z}=ball.position
     const gap=Math.max(0,y-.026-height(x,z))
     if(gap<.68&&lie(x,z)!=='Water'){
       const a=x-gap*sun.x/sun.y,b=z-gap*sun.z/sun.y,h=height(a,b)
       normal.set(h-height(a+.01,b),.01,h-height(a,b+.01)).normalize()
       shadow.quaternion.setFromUnitVectors(up,normal)
       shadow.position.set(a,h+.002,b)
       shadow.scale.setScalar(.095+.128*gap)
       shadow.material.opacity=.62*(1-gap/.68)**1.6
       shadow.visible=true
     }
   }
   if(!group.visible)return
   const t=age.value+=dt
   if(t>duration){group.visible=false;return}
   chips.visible=t<(sand?duration:(water?.46:duration)*strength)
   if(chips.visible){
     for(let i=0;i<chips.count;i++){
       const {u,v,w,size,aspect,spin,start,x,y,z}=parts[i],elapsed=t-start
       const lift=elapsed*(v-5.36*elapsed)
       pivot.position.set(x+u*elapsed,y+lift,z+w*elapsed)
       const k=size*T.MathUtils.smoothstep(lift,0,.018)*(sand?1-T.MathUtils.smoothstep(t,duration*.6,duration):1)
       pivot.scale.set(k,k*aspect,k*(water?.93:.63))
       if(cut&&i<2){
         const turn=25*elapsed,kick=strength*T.MathUtils.smoothstep(lift,0,.036)
         pivot.rotation.set(turn,Math.atan2(-forward,-side),0,'YXZ')
         pivot.scale.set(.022*kick,(i===1 ? .006 : .011)*kick,(i===1 ? .051 : .044)*kick)
         if(i) pivot.translateY(.009*kick)
       }else if(water)pivot.rotation.set(w*.52,0,-u*.52,'XYZ')
       else pivot.rotation.set(i+t*spin,i*5,t*spin*.63,'XYZ')
       pivot.updateMatrix();chips.setMatrixAt(i,pivot.matrix)
     }
     chips.instanceMatrix.needsUpdate=true
   }
   if(sand)dust.forEach((m,i)=>{
     const f=t/duration,drift=t*(1-.52*f)*strength
     const dx=(.33+.37*i)*(escaping?3.1:1),dz=(i===1?-1:i===2?1:0)*(escaping?1.46:.64)
     const rise=(.26+.34*i)*(escaping?3.5:1)
     m.position.set((dx*forward-dz*side)*drift,.016+rise*drift,(dx*side+dz*forward)*drift)
     const width=(.14+(escaping?4.7:1.81)*drift)*strength
     m.scale.set(width*1.45,width*(i===0?.56:1),1)
     m.material.opacity=(escaping?.86:.68)*strength*(1-f)**1.65
   })
 }
 return {divot,land,sandStrike,sandBounce,sandRoll,update,clear}
}
