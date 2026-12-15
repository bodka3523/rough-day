import {driftFactor} from './breeze.js'
let meterFont;
// Fixed sweep per shot type. Reserve more time for delicate strikes without
// recentering the recommendation every time the player moves their target.
export const formatPower=n=>n>0&&n<.0001?'<0.01%':Number((n*100).toFixed(n<.01?2:1))+'%'
// Half-width of the normal swing's clean window in milliseconds.
const lieWindow = {Rough:60, 'Deep Rough':45, 'Deep rough':45, Bunker:27}
export class Meter {
  constructor(putt, target, lie, club='9 Iron') {
    this.target = target
    this.putt = putt
    this.band = this.position(target)
    this.out = putt ? 2300 : 1800
    this.back = putt ? 1500 : 1200
    this.baseWindow = lieWindow[lie] ?? 90
    // Long shafts punish a full send. A controlled swing with a hybrid
    // or wedge buys time, but never cancels the lie's recovery penalty.
    this.fullWindow = club==='Driver' ? 68 : club.endsWith(' Wood') ? 72 :
      club.endsWith(' Hybrid') ? 80 : /^[45] Iron$/.test(club) ? 75 : 78
    this.window = this.contactWindow(target)
    this.stage = 'ready'
    this.power = target
  }
  contactWindow(power) {
    if(this.putt)return Math.round(155*(this.baseWindow/90))
    const width=86+(this.fullWindow-86)*power*power
    return Math.round(width*this.baseWindow/90)
  }
  position(power) {
    if(this.putt)return .32*power+.68*power**.21
    // Spread the first few percent across the lower arc. A short lead-in
    // keeps even a tiny downwind pitch beyond the double-press guard.
    return .14*Math.min(1,power/.000001)+.46*power+.4*Math.log1p(1000*power)/Math.log(1001)
  }
  powerAt(now) {
    const t=this.progress(now)
    if(t>=1)return 1
    let lo=.000001,hi=1
    for(let i=0;i<24;i++){
      const mid=(lo+hi)/2
      if(this.position(mid)<t)lo=mid
      else hi=mid
    }
    return hi
  }
  progress(now) {
    const elapsed=now-this.start
    if(this.stage!=='power')return elapsed/this.back
    if(this.putt||elapsed<=this.out)return elapsed/this.out
    // A brief forgiving apex, then the displayed power smoothly falls
    // back toward 92%. Both HUDs and the actual lock use this same value.
    const late=Math.max(0,Math.min(1,(elapsed/this.out-1.04)/.18))
    return this.position(1-.08*late*late*(3-2*late))
  }
  expired(now) {
    return this.stage === 'power' ? (now-this.start)/this.out > 1.22 :
      this.stage === 'strike' && this.progress(now) > 1.29
  }
  press(now) {
    if (this.stage === 'ready') {
      this.stage = 'power'
    } else if (this.stage === 'power') {
      this.power = this.powerAt(now)
      this.window = this.contactWindow(this.power)
      this.stage = 'strike'
    } else {
      const delta = now - (this.start + this.back)
      const miss = Math.max(0, Math.abs(delta) - this.window)
      // Keep the old worst-case error and saturation point. The change
      // affects near-misses, not the maximum hook or slice.
      const span=this.putt ? 260 : 260+this.baseWindow-this.window
      this.error = Math.sign(delta) * Math.min(1, miss / span)
      this.stage = miss ? delta < 0 ? 'Early' : 'Late' : 'Clean'
      return true
    }
    this.start = now
    return false
  }
}

// Apply face timing only after power, lie and normal dispersion are locked.
// Rotate the still-air vector, never the wind. A miss shortens flight, so
// the wind also gets less time to move the ball. Putts have no airborne bend.
export function applyStrike(shot, meter, wind) {
  const e = meter.error, miss = Math.abs(e)
  const drift = driftFactor(shot.d,shot.time)
  shot.curveX = wind.x * drift
  shot.curveZ = wind.z * drift
  if (!miss) return ''
  const putt = meter.putt
  const severity = miss * (.52 + .48 * miss)
  const turn = Math.sign(e) * severity * (putt ? .14 : .39)
  const heading = Math.atan2(shot.dx - wind.x * drift, wind.z * drift - shot.dz)
  const retained = 1 - severity * (putt ? .19 : .36)
  shot.d *= retained
  shot.time *= Math.sqrt(retained) * (1 - .14 * severity)
  const adjusted = driftFactor(shot.d,shot.time)
  const cross = wind.x * adjusted, along = wind.z * adjusted
  shot.dx = shot.d * Math.sin(heading + turn) + cross
  shot.dz = -shot.d * Math.cos(heading + turn) + along
  // The flight interpolator subtracts curve*f*(1-f). Start with a pulled
  // or pushed launch, then let spin turn the ball further towards the miss.
  const bend = putt ? 0 : shot.d * Math.sin(turn) * .67
  shot.curveX = cross + Math.cos(heading) * bend
  shot.curveZ = along + Math.sin(heading) * bend
  shot.runX = Math.cos(heading) * bend
  shot.runZ = Math.sin(heading) * bend
  shot.runLength = Math.hypot(shot.dx - cross + shot.runX, shot.dz - along + shot.runZ)
  shot.runFactor = 1 - severity * (e < 0 ? .24 : .52)
  shot.hopFactor = 1 - severity * .42
  if (!putt && severity > .35) return e < 0 ? ' · Hook' : ' · Slice'
  return e < 0 ? ' · Pull bias' : ' · Push bias'
}

export function drawMeter(ctx, meter, now, side, putt) {
  const landscape = innerWidth >= 460 && innerWidth <= 720 && innerHeight <= 420
  const h = Math.min(innerHeight * (landscape ? .34 : .39), innerWidth * .27)
  const radius = h * .79
  // Clear the stacked club panel on short phones, including the low
  // Strike label and the bottom end of the cursor arc.
  const portrait = innerWidth <= 510 && innerHeight >= innerWidth
  // On short landscape displays the map and Start share a column.
  // Keep the full sweep in the gap on their left, above the button row.
  const y = landscape ? innerHeight * .40 : portrait ? Math.min(innerHeight * .61, Math.max(innerHeight * .48, innerHeight - 248 - .63 * radius)) : innerHeight * .61
  // The raised arc must stay to the right of an intermediate putt.
  const x = landscape ? innerWidth - (innerHeight <= 350 ? 208 : 230) : innerWidth * (portrait && putt && y < innerHeight * .61 ? .68 : side ? .64 : putt ? .585 : .545)
  const center = x - radius * .78
  const returning = meter.stage === 'strike'
  const moving = meter.stage !== 'ready'
  const value = moving ? Math.min(1, meter.progress(now)) : 0
  const target = returning ? .21 : meter.band
  const zone = returning ? meter.window / meter.back * .79 : putt ? .032 : .017
  const cursor = returning ? 1 - meter.progress(now) * .79 : value
  const angle = n => .68 - n * 1.36
  const xy = (n,dr=0) => [center + (radius+dr)*Math.cos(angle(n)), y + (radius+dr)*Math.sin(angle(n))]
  ctx.save()
  ctx.shadowBlur = 4
  ctx.shadowColor = '#10281d'
  function arc(a,b,color,width) {
    ctx.beginPath()
    ctx.arc(center,y,radius,angle(b),angle(a))
    ctx.strokeStyle=color
    ctx.lineWidth=width
    ctx.stroke()
  }
  function tick(n,size,width,color) {
    ctx.beginPath()
    ctx.moveTo(...xy(n,-size))
    ctx.lineTo(...xy(n,size))
    ctx.strokeStyle=color
    ctx.lineWidth=width
    ctx.stroke()
  }
  arc(0,1,'#17363299',5)
  arc(0,1,'white',1.6)
  for(let n=0;n<=10;n++)tick(n/10,n%5?3:6,1,'white')
  arc(Math.max(0,target-zone),Math.min(1,target+zone),'#e6ff76',10)
  tick(target,8,2,'#18362b')
  if(moving)arc(returning?Math.max(0,cursor):0,returning?1:cursor,'white',3)
  tick(cursor,12,4,'white')
  const [tx,ty]=xy(target,18)
  meterFont ||= '700 13px '+(getComputedStyle(document.documentElement).getPropertyValue('--rd-ui').trim()||'system-ui');
  ctx.font=meterFont
  ctx.fillStyle='white'
  ctx.textBaseline='middle'
  const label=returning?'Strike':formatPower(meter.target)
  ctx.fillText(label,tx,ty)
  ctx.restore()
}

// Project only recorded positions, discarding segments behind the broadcast camera.
export function drawTrace(ctx,cam,samples,opacity,time){
  const points=[]
  for(const sample of samples){
    const age=time-sample.at
    if(age>2.8)continue
    const q=sample.clone().project(cam)
    if(q.z>1||q.z< -1){points.length=0;continue}
    const weight=1-Math.min(1,age/2.8)
    points.push({x:(1+q.x)*innerWidth/2,y:(1-q.y)*innerHeight/2,weight})
  }
  if(points.length<2)return
  ctx.save()
  ctx.lineCap=ctx.lineJoin='round'
  // Short overlapping runs approximate a ribbon, including when the
  // camera is looking along the shot and the projected curve doubles back.
  for(const [color,width,alpha] of [['#652516',9,.34],['#ff5823',6.3,1],['#fff4ad',2.4,1]]){
    let i=0
    while(i<points.length-1){
      const start=points[i]
      ctx.beginPath();ctx.moveTo(start.x,start.y)
      do{
        i++
        ctx.lineTo(points[i].x,points[i].y)
      }while(i<points.length-1&&points[i].weight-start.weight<.04)
      const weight=(start.weight+points[i].weight)*.5
      ctx.globalAlpha=opacity*alpha*Math.sqrt(weight)
      ctx.strokeStyle=color
      ctx.lineWidth=width*(.1+.9*weight)
      ctx.stroke()
    }
  }
  ctx.restore()
}
