import * as T from './three.module.js'
import {segments as n,section} from './cup-section.js'

// Turn the evaluated Blender cross-section into a single inward-facing shell.
// Draw from the socket out so the turned lip is last at overlapping samples.
// This is a visual portal: the putting surface and scoring rule stay intact.
export function cutCup(scene,height,sun,pin){
 const pos=[],colors=[],index=[]
 for(const [r,d,red,green,blue] of section){
  for(let i=0;i<n;i++){
   const a=i*Math.PI*2/n
   pos.push(r*Math.cos(a),-d,r*Math.sin(a))
   colors.push(red,green,blue)
  }
 }
 for(let j=section.length-2;j>=0;j--)for(let i=0;i<n;i++){
  const a=j*n+i,b=j*n+(i+1)%n
  index.push(a,a+n,b)
  if(j<section.length-2)index.push(a+n,b+n,b)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(index)
 const r=section[0][0],dx=(height(r,0)-height(-r,0))/(2*r),dz=(height(0,r)-height(0,-r))/(2*r)
 const shader=new T.ShaderMaterial({
  uniforms:{ballAt:{value:new T.Vector3(0,2,0)},pole:{value:0},grade:{value:new T.Vector2(dx,dz)},sunDir:{value:sun},radius:{value:r}},
  vertexColors:true,polygonOffset:true,polygonOffsetFactor:-.25,polygonOffsetUnits:-1,
  vertexShader:`
   uniform vec2 grade;
   varying vec2 entry;
   varying vec3 liner,paint;
   void main(){
    liner=position;paint=color;
    vec3 eye=cameraPosition-modelMatrix[3].xyz;
    float high=eye.y-dot(grade,eye.xz);
    // Project each real ring along its view ray onto the local tangent
    // plane. No stencil buffer, cut in terrain, or extra scene render.
    entry=mix(eye.xz,position.xz,max(high,0.)/max(.0001,high-position.y));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(entry.x,dot(grade,entry),entry.y,1.);
   }`,
  fragmentShader:`
   uniform vec3 sunDir,ballAt;
   uniform float radius,pole;
   uniform vec2 grade;
   varying vec2 entry;
   varying vec3 liner,paint;
   void main(){
    float d=-liner.y;
    vec2 x=liner.xz;
    float range=length(x);
    float width=max(.0001,length(fwidth(entry)));
    float fine=1.-smoothstep(.0006,.004,width);
    float phase=atan(entry.y,entry.x+.000001);
    float trim=.00035*fine*(sin(81.*phase)+.57*sin(177.*phase));
    float lip=radius-length(entry)+trim;
    if(lip<0.)discard;
    // Compute the sunlit patch through the same opening. Penumbra widens
    // down the liner. The base is kept dark even in overhead green read.
    float projected=length(x+d*sunDir.xz/sunDir.y);
    float sun=1.-smoothstep(.061,.084,projected);
    float side=clamp(-dot(x,sunDir.xz)/max(.001,range),0.,1.);
    vec3 dye=paint*(vec3(.34,.39,.43)+vec3(.82,.78,.65)*sun*(.2+side));
    if(d>.114 && range<.065){
     float angle=atan(x.y,x.x+.000001);
     vec2 drain=vec2(range-.046,.046*sin(4.*angle)*.25);
     dye*=mix(1.,.15,(1.-smoothstep(.004,.005+width,length(drain)))*fine);
    }
    float grains=fract(sin(dot(floor(liner*1500.),vec3(7.52,37.31,11.69)))*3348.);
    dye*=1.+(grains-.5)*fine*mix(.34,.026,smoothstep(.003,.012,d));
    dye=mix(vec3(.046,.085,.024),dye,smoothstep(0.,.0014,lip));
    // At putting distance keep a legible dark target rather than an
    // unresolved, flickering stripe of bright paint.
    dye=mix(dye,vec3(.012,.023,.016),smoothstep(.003,.014,width)*.94);
    // Continue the flagstick through the opening analytically so it
    // never competes for the same depth sample with the inner wall.
    if(pole>.5){
     vec2 ray=entry-cameraPosition.xz;
     float tail=length(ray);
     vec2 way=ray/max(.000001,tail);
     float sideDist=dot(entry,vec2(-way.y,way.x));
     float span=.018*.018-sideDist*sideDist;
     float along=-dot(entry,way)-sqrt(max(0.,span));
     float drop=along*(cameraPosition.y-dot(grade,cameraPosition.xz))/max(.000001,tail);
     if(span>0. && drop>=0. && drop<.115){
      vec2 nor=(entry+along*way)/.018;
      dye=vec3(.72,.71,.69)*(.55+.45*max(0.,dot(nor,sunDir.xz)))*exp(-drop*29.);
     }
    }
    // The terrain depth plane hides the submerged part of the ball.
    // Continue its sphere down the same view ray inside the cup portal.
    if(ballAt.y<.029 && dot(ballAt.xz,ballAt.xz)<.011){
     vec3 origin=vec3(entry.x,dot(entry,grade),entry.y);
     vec3 ray=normalize(origin-cameraPosition);
     vec3 offset=origin-ballAt;
     float t=-dot(ray,offset);
     float chord=.026*.026-dot(offset,offset)+t*t;
     if(chord>0.){
       float hit=t-sqrt(chord);
       vec3 pt=origin+hit*ray;
       float depth=dot(pt.xz,grade)-pt.y;
       if(hit>-.001 && depth<=d+.001){
         vec3 norm=normalize(pt-ballAt);
         float light=(.57+.42*max(dot(norm,sunDir),0.))*exp(-max(depth,0.)*15.);
         dye=vec3(1.,.99,.96)*light;
       }
     }
    }
    gl_FragColor=vec4(dye,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 const m=new T.Mesh(g,shader)
 m.name='Blender • recessed greens cup'
 m.position.y=height(0,0)+.00044
 m.onBeforeRender=()=>{
   shader.uniforms.pole.value=pin.visible?1:0
   const ball=m.userData.ball, pos=shader.uniforms.ballAt.value
   if(ball?.visible)pos.copy(ball.position).sub(m.position)
   else pos.y=2
 }
 scene.add(m)
 return m
}
