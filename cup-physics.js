import {section} from './cup-section.js'

// All dimensions are in world yards, including the slightly enlarged
// Blender opening and the visible ball. The green is the local y = 0 plane.
export const mouth=section[0][0]
const radius=.026, gravity=10.72, depth=.115

// As with a fairway landing, use the club's release scale at touchdown,
// retaining the angle of descent. Raw carry velocities can exceed 50 yd/s
// and would send a rejected long iron across the entire green.
export function carryIntoCup(p,shot,drop){
 const u=(shot.dx+shot.curveX)/shot.time,w=(shot.dz+shot.curveZ)/shot.time
 const v=-drop/shot.time-.5*gravity*shot.time
 const scale=Math.min(1,Math.max(4,shot.bounceSpeed||0)/Math.hypot(u,w,v))
 p.u=u*scale;p.w=w*scale;p.h=0;p.v=v*scale
}

// Solve for the first inward crossing of the lip, including short glances
// with both endpoints outside. Merely touching the tangent still has support.
export function sweepRoll(p,x,z,dt){
 const dx=p.x-x,dz=p.z-z
 if(Math.abs(x)>mouth+Math.abs(dx)||Math.abs(z)>mouth+Math.abs(dz))return 'roll'
 const a=dx*dx+dz*dz, b=x*dx+z*dz, c=x*x+z*z-mouth*mouth
 if(c>=0&&(b>=0||a===0||b*b<=a*(c+1e-15)))return 'roll'
 const fraction=c<0?0:c/(-b+Math.sqrt(b*b-a*c))
 if(fraction>=1)return 'roll'
 p.x=x+dx*fraction;p.z=z+dz*fraction
 p.h=p.v=0
 return stepCup(p,(1-fraction)*dt)
}

// For a hop the first possible contact is when the bottom of the ball
// reaches the local green. A ball passing overhead never hits the lip.
export function sweepHop(p,x,z,h,dt){
 const f=h>0?h/(h-p.h):0
 const a=x+(p.x-x)*f,b=z+(p.z-z)*f
 if(a*a+b*b>=mouth*mouth)return null
 const remaining=(1-f)*dt
 p.x=a;p.z=b;p.h=0;p.v+=gravity*remaining
 return stepCup(p,remaining)
}

// Gravity and a sphere against the circular turf edge, then the inside
// wall when the centre falls below the rim. The radial component takes
// the impact. Tangential momentum carries a glancing ball around the lip.
// Bound travel per slice to <1/10 ball radius, even for a descending chip.
export function stepCup(p,dt){
 while(dt>1e-12){
   const speed=Math.hypot(p.u,p.w,p.v)
   const step=Math.min(dt,1/1200,.0025/(speed+.001))
   dt-=step
   p.x+=p.u*step;p.z+=p.w*step
   p.h+=(p.v-.5*gravity*step)*step
   p.v-=gravity*step
   const r=Math.hypot(p.x,p.z),inset=mouth-r
   if(inset<=0){
     p.x+=p.u*dt;p.z+=p.w*dt
     p.h+=(p.v-.5*gravity*dt)*dt;p.v-=gravity*dt
     // A descending ball can reach the grass during the same slice.
     if(p.h<0){
       p.h=0
       if(p.v<-.15){
         p.rim=-p.v;p.v*=-.24;p.u*=.86;p.w*=.86
       }
     }
     if(p.h>.001||p.v>.15)return 'bounce'
     p.h=p.v=0
     return 'roll'
   }
   const above=Math.max(0,p.h+radius)
   const dist=Math.hypot(inset,above)
   if(dist<radius){
     const nx=-p.x/r*inset/dist,nz=-p.z/r*inset/dist,ny=above/dist
     const overlap=radius-dist
     p.x+=overlap*nx;p.z+=overlap*nz;p.h+=overlap*ny
     const normal=p.u*nx+p.w*nz+p.v*ny
     if(normal<0){
       // Inelastic support at low speed prevents chatter. Limit friction
       // there too, so a putt dying on the inside lip can still tip in.
       const bounce=-normal>.15?.24:0
       const keep=1-Math.min(.14,-.20*normal/Math.max(speed,.5))
       const kick=-normal*(bounce+keep)
       p.u=p.u*keep+kick*nx
       p.w=p.w*keep+kick*nz
       p.v=p.v*keep+kick*ny
       if(above>0&&-normal>.12)p.rim=Math.max(-normal,p.rim||0)
     }
   }
   if(p.h<=-depth)return 'Captured'
 }
 return 'cup'
}
