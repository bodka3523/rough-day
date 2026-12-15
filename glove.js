import * as T from './three.module.js'

// Cut the leather patterns in millimetres. Mipmaps soften the punched
// holes and thread at playing distance without extra meshes per stitch.
function pattern(width,height,draw){
 const canvas=document.createElement('canvas')
 canvas.width=width*5;canvas.height=height*5
 const ctx=canvas.getContext('2d')
 ctx.scale(5,5)
 ctx.fillStyle='#fafbfc';ctx.fillRect(0,0,width,height)
 ctx.lineCap='round'
 function seam(path){
   ctx.save()
   ctx.strokeStyle='#d0d4d6';ctx.lineWidth=1.05;ctx.stroke(path)
   ctx.setLineDash([1.65,1.1])
   ctx.strokeStyle='#929b9e';ctx.lineWidth=.84;ctx.stroke(path)
   ctx.translate(-.12,-.14)
   ctx.strokeStyle='#ffffff';ctx.lineWidth=.52;ctx.stroke(path)
   ctx.restore()
 }
 function vent(x,y){
   ctx.beginPath();ctx.arc(x,y+.22,.83,0,2*Math.PI)
   ctx.fillStyle='#ffffff';ctx.fill()
   ctx.beginPath();ctx.arc(x,y,.72,0,2*Math.PI)
   ctx.fillStyle='#888e92';ctx.fill()
   ctx.beginPath();ctx.arc(x,y-.08,.51,0,2*Math.PI)
   ctx.fillStyle='#303739';ctx.fill()
 }
 draw(seam,vent,ctx)
 const map=new T.CanvasTexture(canvas)
 map.flipY=false
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 return map
}

// Open the UV seam while retaining the smooth normals of the closed rings.
function wrap(mesh,map,along,n=32){
 const source=mesh.geometry,geo=source.toNonIndexed()
 const uv=[],index=source.index.array
 for(let i=0;i<index.length;i+=3){
   const edge=index[i]%n===n-1||index[i+2]%n===n-1
   for(let j=i;j<i+3;j++){
     const k=index[j],col=k%n
     uv.push(edge&&col===0?1:col/n,along(source.attributes.position.getY(k),Math.floor(k/n)))
   }
 }
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 mesh.geometry=geo
 mesh.material.map=map
 mesh.material.color.set(0xf3f6f7)
}

export function gloveDetails(){
 const finger=pattern(56,116,(seam,vent)=>{
   seam(new Path2D('M 4 12 Q 6 56 4 103 M 24 12 Q 22 56 24 103'))
   for(let y=24;y<=94;y+=5){
     if(y===54||y===79)continue
     vent(11.6,y);vent(16.4,y)
   }
 })
 return {
   finger(mesh,rings){wrap(mesh,finger,(_,i)=>rings[i][0],16)},
   palm(mesh){
     const map=pattern(176,128,(seam,vent,ctx)=>{
       seam(new Path2D('M 32 22 Q 35 55 60 70 T 78 116 M 106 27 Q 107 63 95 80 T 92 113'))
       for(let y=80;y<111;y+=5){
         vent(82,y);vent(87,y)
       }
       // Sew the closure onto the moving leather so it rolls with the
       // wrist. A rigid floating button used to pass through the cuff.
       const flap=new Path2D()
       flap.ellipse(73,64,14,17,-.28,0,2*Math.PI)
       ctx.fillStyle='#e2e5df';ctx.fill(flap);seam(flap)
       for(const [r,color] of [[9,'#174341'],[6,'#f4f7ef']]){
         ctx.beginPath();ctx.arc(73,64,r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill()
       }
     })
     // Reconstruct the cylindrical seam after interpolation so that the
     // moving wrist shares vertices across the back of the glove.
     mesh.material.onBeforeCompile=shader=>{
       shader.uniforms.leather={value:map}
       shader.vertexShader='attribute vec3 leatherPanel; varying vec3 panel;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npanel=leatherPanel;')
       shader.fragmentShader='varying vec3 panel; uniform sampler2D leather;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
         #include <color_fragment>
         vec2 uvPanel=vec2(fract(atan(panel.y,panel.x+0.00001)/6.2831853),panel.z);
         diffuseColor.rgb*=mix(vec3(1.),texture2D(leather,uvPanel).rgb,smoothstep(.01,.12,panel.z));
       `)
     }
   },
   thumb(mesh){
     const map=pattern(108,110,(seam,vent)=>{
       seam(new Path2D('M 12 14 Q 31 45 15 86 M 46 18 Q 33 38 41 91'))
       for(let y=49;y<84;y+=5)vent(29,y)
     })
     wrap(mesh,map,y=>(y+57)/110)
   }
 }
}
