import * as T from './three.module.js'
import parts from './asset-eyewear--traverse.js'

const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
function geometry({p,i,c}){
 const g=new T.BufferGeometry()
 const xyz=Float32Array.from(new Int16Array(bytes(p).buffer),x=>x/160000)
 g.setAttribute('position',new T.BufferAttribute(xyz,3))
 g.setIndex(new T.BufferAttribute(new Uint16Array(bytes(i).buffer),1))
 if(c){
  const lut=Array.from({length:256},(_,i)=>new T.Color().setRGB(i/255,0,0,T.SRGBColorSpace).r)
  g.setAttribute('color',new T.BufferAttribute(Float32Array.from(bytes(c),v=>lut[v]),3))
 }
 g.computeVertexNormals()
 return g
}
const [frames,lenses]=parts.map(geometry)

export function traverseEyewear(head,mesh){
 const frame=mesh(head,frames,0xffffff)
 frame.name='Traverse • satin carbon'
 Object.assign(frame.material,{vertexColors:true,roughness:.42,metalness:.14})
 const lens=mesh(head,lenses,0x1d2729)
 lens.name='Traverse • smoke'
 lens.castShadow=false
 Object.assign(lens.material,{transparent:true,opacity:.71,depthWrite:false,roughness:.48,side:T.DoubleSide,forceSinglePass:true})
 lens.material.onBeforeCompile=s=>{
  s.vertexShader='varying float lensGrade;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlensGrade=smoothstep(-.046,-.009,position.y);')
  s.fragmentShader='varying float lensGrade;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
     // A broad sky wash with a small grazing reflection, not a chrome mirror.
     vec3 viewRay=normalize(vViewPosition);
     vec3 R=inverseTransformDirection(reflect(-viewRay,normal),viewMatrix);
     float edge=pow(1.-clamp(dot(normal,viewRay),0.,1.),3.);
     float sky=smoothstep(-.15,.45,R.y+.055*sin(15.*R.x+5.*R.z));
     vec3 wash=mix(vec3(.007,.015,.014),vec3(.046,.068,.088),sky);
     float glint=pow(max(0.,dot(R,normalize(vec3(.48,.84,.22)))),50.);
     outgoingLight=vec3(.012,.019,.023)*lensGrade*lensGrade+outgoingLight*.32+wash*(.72+1.9*edge)+vec3(.09,.107,.118)*glint;
     diffuseColor.a+=.18*edge+.10*lensGrade;
     #include <opaque_fragment>`)
 }
}
