// Present the actual recorded trajectory as a restrained broadcast trace.
// The 3D ball, cup, and yardage map stay independent of this overlay.
const life=2.8
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}

export function drawBroadcastTrace(ctx,cam,samples,opacity,time,ball,cup,reducedMotion){
 // Let the water plume briefly take over, instead of drawing the
 // tracer through the drops after the ball has submerged.
 if(ball&&!ball.visible){
   opacity*=1-smooth((time-samples[samples.length-1].at)/.15)
   if(!opacity)return
 }
 const width=innerWidth,height=innerHeight
 const q=samples[0].clone()
 const project=p=>{
   q.copy(p).project(cam)
   if(q.z<=-1||q.z>=1||!Number.isFinite(q.x+q.y))return null
   return [(1+q.x)*width/2,(1-q.y)*height/2]
 }
 let smallBall=null
 const clear=[]
 const keepVisible=(p,r,padding)=>{
   const xy=project(p)
   if(!xy)return
   const depth=-q.copy(p).applyMatrix4(cam.matrixWorldInverse).z
   const px=.5*height*cam.projectionMatrix.elements[5]*r/depth
   clear.push([...xy,Math.max(2,px)+padding])
   if(!reducedMotion&&p===ball?.position&&px<5)
     smallBall={xy,r:Math.max(2,px)+padding,alpha:smooth((5-px)/2.7)}
 }
 if(ball?.visible)keepVisible(ball.position,.026*ball.scale.x,3)
 if(cup)keepVisible(cup,.078,2)
 // Group adjacent samples by age instead of re-stroking the whole arc
 // for each point. Never bridge a break behind the chase camera.
 const runs=[]
 let run=[]
 // Skip expired samples early, especially on a high-refresh-rate display.
 let start=samples.length
 while(start>0&&time-samples[start-1].at<life)start--
 for(let j=start;j<samples.length;j++){
   const sample=samples[j],age=time-sample.at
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
   [['#102522',5.1,.52],['#ff9b30',3.35,.97],['#fff9dd',1.25,.97]]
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
       // A warm slender tail and a pronounced head, without bloom or
       // a full-size post-process. Decay rapidly behind the first bounce.
       const taper=smooth(freshness)
       const head=1-smooth((first.age+points[i].age)*.85)
       ctx.lineWidth=weight*(.12+.52*taper+.36*head)
       ctx.globalAlpha=opacity*ink*taper*(.72+.28*head)
       ctx.stroke()
     }
   }
 }
 ctx.restore()
 // Separate a distant ball from bright cloud, sand and gallery clothing.
 // Draw outside its silhouette (but inside the trace clearance), including
 // the first hop. Never cover the cup or draw a synthetic white ball.
 if(smallBall){
   const {xy:[x,y],r,alpha}=smallBall
   const outer=r+2.25
   ctx.save()
   if(clear.length>1){
     const [cx,cy,cr]=clear[1]
     ctx.beginPath();ctx.rect(0,0,width,height)
     ctx.moveTo(cx+cr,cy);ctx.arc(cx,cy,cr,0,Math.PI*2)
     ctx.clip('evenodd')
   }
   const edge=ctx.createRadialGradient(x,y,0,x,y,outer)
   edge.addColorStop(0,'#0a211e00')
   edge.addColorStop((r-3)/outer,'#0a211e00')
   edge.addColorStop((r-2.35)/outer,'#0a211e9d')
   edge.addColorStop((r-.9)/outer,'#0a211e52')
   edge.addColorStop(1,'#0a211e00')
   ctx.globalAlpha=opacity*alpha
   ctx.fillStyle=edge;ctx.fillRect(x-outer,y-outer,outer*2,outer*2)
   ctx.restore()
 }
}
