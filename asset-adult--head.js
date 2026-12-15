import * as T from './three.module.js'
import data from './asset-adult--geometry.js'
const vector=(...a)=>new T.Vector3(...a)
function unpack(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
const pointSet=new Int16Array(unpack(data.position).buffer), tones=unpack(data.color), indices=new Uint16Array(unpack(data.faces).buffer)
const ribbon=10, cols=data.neck.length, offset=pointSet.length/3
const lut=Array.from({length:256},(_,i)=>new T.Color().setRGB(i/255,0,0,T.SRGBColorSpace).r)
function sculpt(){
 const pos=new Float32Array((offset+cols*ribbon)*3), c=new Float32Array(pos.length)
 for(let i=0;i<pointSet.length;i++){pos[i]=pointSet[i]/160000;c[i]=lut[tones[i]]}
 const idx=Array.from(indices),g=new T.BufferGeometry()
 const under=new T.Color(0xc98a67),from=new T.Color(),color=new T.Color()
 for(let j=0;j<ribbon;j++)for(let i=0;i<cols;i++){
   const a=offset+j*cols+i,b=offset+j*cols+(i+1)%cols
   const u=j?a-cols:data.neck[i],w=j?b-cols:data.neck[(i+1)%cols]
   pos.set(pos.subarray(data.neck[i]*3,data.neck[i]*3+3),a*3)
   from.fromArray(c,data.neck[i]*3)
   color.copy(from).lerp(under,(j+1)/ribbon).multiplyScalar(1-.25*(j/ribbon)**3).toArray(c,a*3)
   idx.push(u,w,a,a,w,b)
 }
 g.setAttribute('position',new T.BufferAttribute(pos,3))
 g.setAttribute('color',new T.BufferAttribute(c,3))
 g.setIndex(idx);g.computeVertexNormals()
 return g
}
function neckFit(g,head){
 const point=g.attributes.position,normal=g.attributes.normal
 const units=data.neck.map((ix,i)=>{
  const top=vector().fromBufferAttribute(point,ix).multiply(head.scale)
  const side=vector(top.x+.010,0,top.z).normalize()
  return {top,side}
 })
 const rel=new T.Quaternion(),inv=new T.Quaternion(),p=vector(),start=vector(),end=vector(),base=vector(),direction=vector(),a=vector(),b=vector(),c=vector(),d=vector()
 const last=new T.Quaternion(),old=vector(99,99,99)
 return body=>{
   inv.copy(body.quaternion).invert()
   rel.multiplyQuaternions(inv,head.quaternion)
   base.subVectors(head.position,body.position).applyQuaternion(inv)
   if(base.distanceToSquared(old)<1e-12&&1-Math.abs(rel.dot(last))<1e-11)return
   old.copy(base);last.copy(rel);inv.copy(rel).invert()
   direction.set(1,0,0).applyQuaternion(rel)
   const yaw=Math.atan2(-direction.z,direction.x),co=Math.cos(yaw),si=Math.sin(yaw)
   for(let i=0;i<cols;i++){
    const {side,top}=units[i],x=co*side.x+si*side.z,z=co*side.z-si*side.x
    start.set(.009+.074*x,.447-.019*x,.072*z)
    end.copy(top).applyQuaternion(rel).add(base)
    const span=start.distanceTo(end)
    direction.set(-.09,1,0).applyQuaternion(rel).normalize()
    for(let j=0;j<ribbon;j++){
      const t=(j+1)/ribbon,r=1-t
      p.lerpVectors(end,start,t*t*(3-2*t))
      p.addScaledVector(direction,-span*t*r*r*.88)
      p.y+=span*t*t*r*.90
      p.x+=span*t*t*r*(.09-.20*x)
      p.z-=span*t*t*r*.18*z
      p.sub(base).applyQuaternion(inv).divide(head.scale)
      point.setXYZ(offset+j*cols+i,p.x,p.y,p.z)
    }
   }
   for(let j=0;j<ribbon;j++)for(let i=0;i<cols;i++){
    const k=offset+j*cols+i
    a.fromBufferAttribute(point,offset+j*cols+(i+1)%cols);b.fromBufferAttribute(point,offset+j*cols+(i+cols-1)%cols)
    c.fromBufferAttribute(point,j===ribbon-1?k:k+cols);d.fromBufferAttribute(point,j?k-cols:data.neck[i])
    a.sub(b).cross(c.sub(d)).normalize()
    normal.setXYZ(k,a.x,a.y,a.z)
   }
   point.needsUpdate=normal.needsUpdate=true
 }
}
function eyeSurface(mat){
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 gaze;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngaze=position;')
  s.fragmentShader='varying vec3 gaze;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 r=gaze.zy+vec2(0.,.128);
    float d=length(r),edge=max(.012,fwidth(d)*.55);
    float ray=sin(42.*atan(r.y,r.x)+d*3.);
    vec3 eye=mix(vec3(.036,.033,.020),vec3(.095,.115,.096),smoothstep(.16,.39,d))*(1.+.09*ray);
    eye=mix(eye,vec3(.010,.013,.012),smoothstep(.347,.409,d));
    eye=mix(vec3(.003,.004,.005),eye,smoothstep(.15-edge,.15+edge,d));
    vec3 white=vec3(.165,.136,.117)*(.93-.33*smoothstep(.21,1.,abs(r.x)));
    eye=mix(eye,white,smoothstep(.42-edge,.42+edge,d));
    eye*=1.-.68*smoothstep(-.02,.34,r.y);
    eye+=vec3(.37,.44,.42)*(1.-smoothstep(.015,.073,length(r-vec2(.12,.10))));
    outgoingLight=eye;
    #include <opaque_fragment>`)
 }
}
function skinSurface(mat){
 mat.vertexColors=true;mat.roughness=.76
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 faceP,faceN;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfaceP=position*1000.;faceN=normal;')
  s.fragmentShader='varying vec3 faceP,faceN;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 p=faceP; float d=abs(p.z);
     float front=smoothstep(32.,68.,p.x);
     float yy=-11.8-.0072*(d-43.)*(d-43.)+.65*sign(p.z);
     float bb=(1.-smoothstep(1.4,4.5,abs(p.y-yy)*(1.+.88*smoothstep(45.,65.,d))))*smoothstep(10.,19.,d)*(1.-smoothstep(55.,68.,d));
     float hairline=-26.+19.*smoothstep(-50.,16.,p.x)-42.*(1.-smoothstep(-98.,-33.,p.x))-25.*exp(-pow(abs(p.x-8.)/11.,2.));
     float hair=smoothstep(-6.,5.,p.y-hairline)*(1.-smoothstep(9.,29.,p.x))*(1.-smoothstep(73.,84.,d));
     float variation=fract(sin(dot(floor(vec2(p.z+.34*p.y,p.y+.28*p.x)*1.5),vec2(12.88,79.15)))*48901.);
     vec3 hairColor=vec3(.032,.017,.011)*(.77+.55*variation);
     outgoingLight+=diffuseColor.rgb*vec3(.22,.19,.17)*(.80+.20*front);
     vec3 wn=normalize(faceN);
     float key=dot(wn,normalize(vec3(.38,.82,.35)));
     outgoingLight*=.96+.32*key;
     outgoingLight=mix(outgoingLight,hairColor,bb*front*.88);
     outgoingLight=mix(outgoingLight,hairColor,hair*.97);
     #include <opaque_fragment>`)
 }
}
export function adult(head,mesh){
 head.scale.set(.94,.96,.89)
 const g=sculpt(),face=mesh(head,g,0xffffff)
 face.name='Laurent • anatomical portrait';face.frustumCulled=false
 head.fitNeck=neckFit(g,head)
 skinSurface(face.material)
 const geo=new T.SphereGeometry(1,32,20)
 for(const side of [-1,1]){
   const eye=mesh(head,geo,0xc6b8a3,.08230,-.02485,side*.03558)
   eye.name='Laurent • eye'
   eye.scale.set(.0145,.01316,.0151)
   eyeSurface(eye.material)
 }
}
