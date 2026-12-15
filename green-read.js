// The arrows describe the local fall line, not a recommended putt path.
export function slopeSamples(extent,height,lie){
 const samples=[]
 for(let z=-extent;z<=extent;z++)for(let x=-extent;x<=extent;x++){
   if(x*x+z*z<.6||lie(x,z)!=='Green')continue
   const y=height(x,z)
   // Same .01-yd finite difference as roll() in course.js.
   const dx=(y-height(x+.01,z))*100,dz=(y-height(x,z+.01))*100
   const grade=Math.hypot(dx,dz)
   if(grade>=.005)samples.push({x,y,z,dx:dx/grade,dz:dz/grade,grade})
 }
 return samples
}

export function greenRead(ctx,cam,samples,v,width,height){
 const anchor=v(0,0,0).project(cam),one=v(1,0,0).project(cam)
 const pixel=Math.abs(anchor.x-one.x)*width/2
 // Keep labels legible and arrows separated as the camera zooms in/out.
 const step=Math.max(1,Math.min(6,Math.ceil(28/Math.max(.1,pixel))))
 const head=v(),direction=v()
 ctx.save()
 ctx.lineCap='round';ctx.lineJoin='round'
 ctx.beginPath()
 for(const {x,y,z,dx,dz,grade} of samples){
   if(x%step||z%step)continue
   head.set(x,y+.027,z).project(cam)
   const sx=(head.x+1)*width/2,sy=(1-head.y)*height/2
   if(head.z < -1||head.z>1||sx<8||sx>width-8||sy<8||sy>height-8)continue
   direction.set(x+dx,y+.027-grade,z+dz).project(cam)
   const vx=(direction.x-head.x)*width/2,vy=(head.y-direction.y)*height/2
   const n=Math.hypot(vx,vy)||1,a=vx/n,b=vy/n
   const l=5+11*Math.min(1,grade/.055),wing=Math.min(4,l*.30)
   const hx=sx+a*l*.5,hy=sy+b*l*.5
   ctx.moveTo(sx-a*l*.5,sy-b*l*.5);ctx.lineTo(hx,hy)
   ctx.moveTo(hx-a*wing-b*wing*.7,hy-b*wing+a*wing*.7);ctx.lineTo(hx,hy)
   ctx.lineTo(hx-a*wing+b*wing*.7,hy-b*wing-a*wing*.7)
 }
 ctx.lineWidth=3.15;ctx.strokeStyle='rgba(14,35,23,.78)';ctx.stroke()
 ctx.lineWidth=1.45;ctx.strokeStyle='#eff9c6';ctx.stroke()
 ctx.restore()
}
