// Present the actual recorded trajectory as a restrained broadcast trace.
// The 3D ball, cup, and yardage map stay independent of this overlay.
const life=2.8
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}

export function drawBroadcastTrace(ctx,cam,samples,opacity,time,ball,cup,reducedMotion){
 const width=innerWidth,height=innerHeight
 const q=samples[0].clone()
 const project=p=>{
   q.copy(p).project(cam)
   if(q.z<=-1||q.z>=1||!Number.isFinite(q.x+q.y))return null
   return [(1+q.x)*width/2,(1-q.y)*height/2]
 }
 const clear=[]
 const keepVisible=(p,r,padding)=>{
   const xy=project(p)
   if(!xy)return
   const depth=-q.copy(p).applyMatrix4(cam.matrixWorldInverse).z
   const px=.5*height*cam.projectionMatrix.elements[5]*r/depth
   clear.push([...xy,Math.max(2,px)+padding])
 }
 if(ball?.visible)keepVisible(ball.position,.026*ball.scale.x,3)
 if(cup)keepVisible(cup,.078,2)
 // Group adjacent samples by age instead of re-stroking the whole arc
 // for each point. Never bridge a break behind the chase camera.
 const runs=[]
 let run=[]
 for(const sample of samples){
   const age=time-sample.at
   if(age>=life)continue
   const xy=project(sample)
   if(!xy){if(run.length>1)runs.push(run);run=[];continue}
   run.push({x:xy[0],y:xy[1],age})
 }
 if(run.length>1)runs.push(run)
 if(!runs.length)return
 ctx.save()
 for(const [x,y,r] of clear){
   // Clip each guard independently so overlapping ball/cup masks
   // can't accidentally draw through their intersection.
   ctx.beginPath()
   ctx.rect(0,0,width,height)
   ctx.moveTo(x+r,y)
   ctx.arc(x,y,r,0,Math.PI*2)
   ctx.clip('evenodd')
 }
 ctx.lineCap='round'
 ctx.lineJoin='round'
 const layers=reducedMotion?
   [['#172625',3.1,.42],['#f2d7c3',1.65,.86]]:
   [['#172625',3.7,.43],['#e5a181',2.45,.92],['#fff4de',.85,.78]]
 for(const [color,weight,ink] of layers){
   ctx.strokeStyle=color
   for(const points of runs){
     let i=0
     while(i<points.length-1){
       const first=points[i]
       ctx.beginPath()
       ctx.moveTo(first.x,first.y)
       do{
         i++
         ctx.lineTo(points[i].x,points[i].y)
       }while(i<points.length-1&&first.age-points[i].age<.18)
       const freshness=1-(first.age+points[i].age)*.5/life
       const taper=smooth(freshness)
       ctx.lineWidth=weight*(.18+.82*taper)
       ctx.globalAlpha=opacity*ink*taper
       ctx.stroke()
     }
   }
 }
 ctx.restore()
}
