import * as T from './three.module.js'

import {knit,twill,weaveShader,clothFinish} from './blender-weave.js'

export function fabric(m,kind,rows,side=1){
 const pants=kind==='pants', sleeve=kind==='sleeve'
 const coords=[]
 for(const [f] of rows)for(let i=0;i<32;i++){
   const a=i*Math.PI/16
   coords.push(Math.cos(a),side*Math.sin(a),f)
 }
 m.geometry.setAttribute('tailor',new T.Float32BufferAttribute(coords,3))
 m.material.roughness=.98
 m.material.customProgramCacheKey=()=>kind
 m.material.onBeforeCompile=s=>{
   s.uniforms.weave={value:pants?twill:knit}
   s.vertexShader='attribute vec3 tailor; varying vec3 cut;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncut=tailor;')
   s.fragmentShader='varying vec3 cut; uniform sampler2D weave;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float f=cut.z;
     float a=atan(cut.x,cut.y);
     vec2 cloth=vec2(a*${pants?'.083':sleeve?'.08':'.168'},f*${pants?'.40':sleeve?'.317':'1.'});
     ${weaveShader(pants,sleeve)}
     ${pants?`
       // Twin-needle outside seam, slash pocket and rear welt.
       float seam=abs(a-.06-.045*sin(f*3.));
       float hem=abs(f-1.99);
       float slash=abs(a+.17+1.6*(f+.13));
       float pocket=1.-smoothstep(.013,.046,slash);
       pocket*=smoothstep(-.19,-.14,f)*(1.-smoothstep(.17,.21,f));
       float welt=(1.-smoothstep(.008,.022,abs(f-.028-.045*a)))*smoothstep(.67,.72,a)*(1.-smoothstep(1.49,1.54,a));
       dye*=1.-.25*(1.-smoothstep(.006,.038,seam))-.18*(1.-smoothstep(.002,.009,hem))-.52*pocket-.54*welt;
       dye+=.16*(1.-smoothstep(.004,.018,abs(seam-.052)))*smoothstep(-.4,.4,sin(f*580.));
       dye*=.72+.28*smoothstep(-.22,-.075,f);
       dye*=1.-.23*(1.-smoothstep(-.98,-.4,cut.y))*(1.-smoothstep(.1,1.3,f));
       dye*=1.-.10*exp(-pow(abs(f-.98)*6.,2.))*(1.-smoothstep(-1.,.2,cut.x));
       dye*=1.-.13*smoothstep(1.94,2.05,f);
     `:`
       float stripe=abs(fract(cloth.y*66.)-.5);
       float fade=1.-smoothstep(.18,.7,fwidth(cloth.y)*66.);
       dye+=.105*fade*(1.-smoothstep(.025,.115,stripe));
       dye*=1.-.19*(1.-smoothstep(0.,.028,abs(a)));
       ${sleeve?`
         dye*=1.-.19*smoothstep(.39,.58,f);
       `:`
         // Bound side gussets and a deeper yoke accent keep the torso
         // readable as the shoulder turns from sun to open shade.
         float panel=smoothstep(.79,.96,abs(cut.y))*(1.-smoothstep(.24,.41,f));
         diffuseColor.rgb*=mix(vec3(1.),vec3(.56,.72,.78),panel);
         dye*=.62+.38*smoothstep(.005,.105,f);
         dye*=1.-.25*smoothstep(.425,.48,f);
         float yoke=f-.374-.028*cut.x;
         dye*=1.-.38*(1.-smoothstep(.0006,.0026,abs(yoke)));
         dye+=.14*(1.-smoothstep(.0006,.0015,abs(yoke+.004)));
       `}
     `}
     diffuseColor.rgb*=dye;
   `)
   s.fragmentShader=clothFinish(s.fragmentShader)
 }
 return m
}

// Map leather panels by length and fractional height above the welt.
export function leather(){
 const canvas=document.createElement('canvas')
 canvas.width=1200;canvas.height=400
 const c=canvas.getContext('2d')
 c.fillStyle='#fffcf2';c.fillRect(0,0,1200,400)
 function panel(d,color,thread){
   const path=new Path2D(d)
   c.fillStyle=color;c.fill(path)
   c.save();c.clip(path)
   c.strokeStyle='#423b3559';c.lineWidth=12;c.stroke(path)
   c.strokeStyle=thread;c.lineWidth=2;c.setLineDash([7,5]);c.translate(0,12);c.stroke(path)
   c.restore()
 }
 for(let j=0;j<17;j++)for(let i=0;i<45;i++){
   const x=18+i*27+(j%2)*13,y=12+j*22
   c.fillStyle='#acaaa1';c.beginPath();c.arc(x,y,3.6,0,7);c.fill()
 }
 panel('M-20 -20H300Q265 181 495 425H-20Z','#e2e2d7','#fffdf8')
 panel('M-20 130Q160 151 264 235L405 420H-20Z','#18524c','#a0c9b3')
 panel('M230 420Q470 320 540 85L754 85Q684 256 600 420Z','#eeede3','#b6ad99')
 panel('M329 405Q538 288 596 139L677 139Q616 265 488 405Z','#174a44','#b4cfc1')
 panel('M890 421Q879 283 1018 198L1220 91V421Z','#edeee7','#b9b6ac')
 panel('M378 -25H805L728 125Q705 151 658 151H480Z','#e4e3d9','#fffdf0')
 c.fillStyle='#c4bcae';c.fillRect(0,381,1200,19)
 c.strokeStyle='#fffdf4';c.setLineDash([9,5]);c.lineWidth=4;c.beginPath();c.moveTo(0,388);c.lineTo(1200,388);c.stroke()
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return map
}
