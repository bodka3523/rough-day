import {MathUtils} from './three.module.js'

const stride=.25,epsilon=1e-5
const near=(a,b)=>Math.abs(a-b)<epsilon

// The support shoe remains planted while the other shoe pivots around
// the ball. The midpoint is shared by the hips, club address and camera.
export class Footwork {
  reset(angle) {
    this.feet = [angle, angle]
    this.step = null
    this.lift = 0
    this.shift = 0
  }

  get heading() {
    return (this.feet[0] + this.feet[1]) / 2
  }

  destination(index, target) {
    const support=this.feet[1-index]
    return index===0
      ?MathUtils.clamp(target,support,support+stride)
      :MathUtils.clamp(target,support-stride,support)
  }

  begin(target) {
    const [left, right] = this.feet
    if (near(left,target)&&near(right,target)) return
    const preferred=near(left,right)?(target>this.heading?0:1):
      (Math.abs(target-left)>Math.abs(target-right)?0:1)
    const index=near(this.feet[preferred],this.destination(preferred,target))?1-preferred:preferred
    const from=this.feet[index],to=this.destination(index,target)
    if(near(from,to))return
    const amplitude=Math.min(1,Math.sqrt(Math.abs(to-from)/.15))
    this.step={index,from,to,elapsed:0,start:0,amplitude,duration:.105+.1*amplitude}
  }

  advance(target,dt,reduced=false,commit=false) {
    if(reduced){
      if(!this.step&&this.feet.every(angle=>near(angle,target)))return false
      this.reset(target);return true
    }
    if (!this.step) this.begin(target)
    if (!this.step) return false
    const step=this.step
    const to=this.destination(step.index,target)
    if(!near(to,step.to)){
      // Retarget in place without resetting lift or stance pressure. The
      // first sample starts exactly where the moving shoe already is.
      step.from=this.feet[step.index]
      step.to=to
      step.start=Math.min(.9,step.elapsed/step.duration)
    }
    const remaining=Math.abs(target-this.heading)
    const rate=commit?4.5+6*MathUtils.smoothstep(remaining,.18,.7):1+2.8*MathUtils.smoothstep(remaining,.06,.42)
    step.elapsed+=Math.max(0,dt)*rate
    const t=Math.min(1,step.elapsed/step.duration)
    const travel=MathUtils.smootherstep(t,Math.max(step.start,.07),Math.max(step.start+.06,.94))
    const rise=Math.sin(Math.PI*t)**2*step.amplitude
    this.feet[step.index]=MathUtils.lerp(step.from,step.to,travel)
    this.lift=.047*rise
    this.shift=(step.index===0?1:-1)*.037*rise
    if(t===1){
      this.feet[step.index]=step.to
      this.step=null
      this.lift=this.shift=0
    }
    return true
  }
}
