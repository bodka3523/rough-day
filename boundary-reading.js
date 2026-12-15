import {artPilot,edgeDressing} from './creek-art.js'
// Paint and furniture only. The white line follows the rule polygons;
// an ordinary grove, shoreline or change in grass length is NOT OB.
import * as T from './three.module.js'
import {hole as h} from './holes.js'
import {boundary,out,waterEdge,groundHeight as height} from './routing.js'
import {tournamentStakes} from './asset-fixtures--fixtures.js'
import {bladeFan} from './rough-grass.js'
const rings=boundary.length?[boundary,...h.ob]:[]
function edges(ring){
 return ring.map(([x,z],i)=>{
   const [a,b]=ring[(i+1)%ring.length],length=Math.hypot(a-x,b-z)
   const dx=(a-x)/length,dz=(b-z)/length
   return {x,z,length,dx,dz}
 })
}
// Exact six half-space tests, independent of grid resolution or texture mips.
// Only use the fast path on convex rings; never draw a chord over a dogleg.
function field(ring){
 const faces=edges(ring),terms=[]
 for(const {x,z,dx,dz} of faces){
   let lo=0,hi=0
   for(const [u,v] of ring){
     const d=(u-x)*dz-(v-z)*dx;lo=Math.min(lo,d);hi=Math.max(hi,d)
   }
   if(lo<-.0001&&hi>.0001)return null
   const sense=lo<-.0001?1:-1
   terms.push('dot(vec3(p,1.),vec3('+[dz,-dx,z*dx-x*dz].map(x=>(x*sense).toFixed(9)).join(',')+'))')
 }
 return terms.reduce((a,b)=>'max('+a+','+b+')')
}
export function boundaryCut(){
 const fields=rings.map(field)
 if(!fields.length||fields.some(v=>!v))return ''
 const distance=fields.slice(1).reduce((a,b)=>'max('+a+',-('+b+'))',fields[0])
 return `
    float limitDistance=${distance};
    float limitPixel=clamp(.55*fwidth(limitDistance),.003,3.);
    // A cutter-width maintenance pass, worn at its edge. Stop before the
    // water lip. Paint is integral to the ground, never a hovering ribbon.
    float bankDry=smoothstep(1.12,2.25,borders.w);
    ${artPilot(h.number)?edgeDressing(artPilot(h.number).kind):`
    float tangle=limitDistance+.22*patchy+.28*region.g+.085*mottling;
    float margin=smoothstep(-1.28,-.93,tangle)*(1.-smoothstep(.23,.40,tangle));
    vec3 mown=vec3(.155,.267,.078)*(grass+.10*grainFlow+.12*clump.b);
    diffuseColor.rgb=mix(diffuseColor.rgb,mown,margin*.78*bankDry);
    float outside=smoothstep(.04,.58,tangle)*(1.-smoothstep(14.,31.,limitDistance));
    vec3 scrub=mix(vec3(.081,.123,.033),vec3(.235,.212,.072),
       clamp(.47+.97*region.b+.62*spread.r+.64*patchy+.21*fleck,0.,1.));
    diffuseColor.rgb=mix(diffuseColor.rgb,scrub*(grass+.19*rolling+.14*clump.g),outside*.82*bankDry);
    // Windblown pine duff: use the existing coarse canopy mip to gather
    // litter under tree groups. No geometry pass or new material sampler.
    float needlePixel=length(fwidth(p));
    if(limitDistance>.11&&limitDistance<18.&&borders.w>2.9){
      vec2 litterUV=(p+vec2(128.,80.))/vec2(256.,yards+144.);
      float cover=textureLod(canopy,litterUV,4.7).a;
      float canopyMass=smoothstep(.014,.39,cover);
      float drift=.67*region.g+.48*region.b+.54*spread.y+.29*spread.b;
      float scatter=.46*clump.r+.21*clump.b+.13*patchy+.058*fleck;
      float radius=limitDistance-.54+1.32*drift+.50*scatter;
      float bed=smoothstep(.0,.43,radius)*(1.-smoothstep(3.,17.,radius));
      float litter=smoothstep(.08,.23,limitDistance)*smoothstep(2.9,4.5,borders.w)
        *smoothstep(-.095,.17,drift+scatter+.31*canopyMass+.19*bed-.15)
        *(.29+.64*bed+.34*canopyMass)*(1.-smoothstep(12.,18.,limitDistance));
      // Dark leaf mould, broken bark, and lighter dry ridges. Individual
      // needles fade at distance instead of sparkling in the chase camera.
      vec3 duff=mix(vec3(.076,.044,.024),vec3(.290,.162,.075),
        clamp(.39+.87*clump.g+.84*spread.x+.58*patchy+.42*fleck+.25*blade,0.,1.));
      duff*=1.+.88*tips+.52*leafLuma+.18*rolling+.34*mottling;
      if(needlePixel<.09&&litter>.025){
        // Three interleaved winds. Work in yard space so strands stay
        // rooted on slopes; jitter both length and lay within each cell.
        vec3 u=vec3(.94*p.x+.342*p.y,-.44*p.x+.898*p.y,.70*p.x-.714*p.y)*vec3(4.4,5.7,4.9);
        vec3 v=vec3(.94*p.y-.342*p.x,-.44*p.y-.898*p.x,.70*p.y+.714*p.x)*vec3(23.,16.,19.);
        vec3 seed=fract(floor(u)*.1073+floor(v)*.0931);
        seed=fract(seed*(seed+23.13)*(seed*2.+5.71));
        vec3 run=fract(u)-.5;
        vec3 crosswind=fract(v)-.5+(seed-.5)*(.33+run*1.28);
        vec3 span=max(vec3(0.),.98-abs(run)*(2.+seed));
        float aa=min(.30,needlePixel*5.);
        vec3 strawMask=(1.-smoothstep(vec3(.055-aa),vec3(.104+aa),abs(crosswind)))*span;
        float fibers=dot(strawMask,seed*1.84-.45)*(1.-smoothstep(.020,.09,needlePixel));
        duff+=vec3(.375,.251,.118)*fibers;
      }
      diffuseColor.rgb=mix(diffuseColor.rgb,max(vec3(.007),duff),min(.97,litter));
    }
    `}
    float pigment=abs(limitDistance)+.006*fleck+.003*mottling;
    float paintAA=min(limitPixel,.34);
    float stripeWidth=.045+.26*paintAA;
    float chalk=(1.-smoothstep(stripeWidth-paintAA,stripeWidth+paintAA,pigment))*
      (1.-smoothstep(.23,1.15,limitPixel));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.807,.715)*(.94+.25*fleck+.10*patchy),bankDry*chalk*.91);
 `
}
function plates(scene,entries){
 if(!entries.length)return
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256
 const c=canvas.getContext('2d')
 c.fillStyle='#fcf9e9';c.fillRect(0,0,512,256)
 c.fillStyle='#113930';c.fillRect(9,9,494,238)
 c.strokeStyle='#c7b276';c.lineWidth=4;c.strokeRect(22,22,468,212)
 c.fillStyle='#fffef3';c.font='bold 116px Georgia';c.textAlign='center';c.fillText('O.B.',256,136)
 c.font='bold 37px sans-serif';c.fillText('OUT OF BOUNDS',256,202)
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
 const board=new T.InstancedMesh(new T.PlaneGeometry(.74,.37),new T.MeshBasicMaterial({map:texture}),entries.length)
 board.name='OB • inward-facing course plates'
 const m=new T.Matrix4()
 entries.forEach(([x,y,z,nx,nz],i)=>board.setMatrixAt(i,m.makeRotationY(Math.atan2(-nx,-nz)).setPosition(x-.092*nx,y+.83,z-.092*nz)))
 scene.add(board)
}
// The shoreline triangles are coarser than the lie field near the outer
// apron. Seat the posts on those exact triangles rather than floating
// above a shelf (notably the right bank at 12). No physics writeback.
function surfaceOf(g){
 let width=1
 while(width<g.count&&g.getZ(width)===g.getZ(0))width++
 function lower(target,stride,isZ){
   let lo=0,hi=(isZ?g.count/width:width)-1
   while(hi-lo>1){
     const mid=(hi+lo)>>1
     if((isZ?g.getZ(mid*stride):g.getX(mid))>target)hi=mid;else lo=mid
   }
   return lo*stride
 }
 return (x,z)=>{
   const k=lower(x,1,false)+lower(z,width,true)
   const u=(x-g.getX(k))/(g.getX(k+1)-g.getX(k))
   const v=(z-g.getZ(k))/(g.getZ(k+width)-g.getZ(k))
   const far=g.getY(k+width+1),base=g.getY(k)
   return u<v?(1-v)*base+(v-u)*g.getY(k+width)+u*far:(1-u)*base+(u-v)*g.getY(k+1)+v*far
 }
}
export function markLimits(scene,atlas,sun,turfPositions){
 if(!rings.length)return
 const posts=[],signs=[],tufts=[],trees=[],surface=surfaceOf(turfPositions)
 const m=new T.Matrix4()
 scene.traverse(o=>{
   if(o.name!=='Routed woodlands'||!o.isInstancedMesh)return
   for(let i=0;i<o.count;i++){
     o.getMatrixAt(i,m)
     const e=m.elements,x=e[12],z=e[14]
     if(Math.abs(x)<65&&z>-36&&z<h.yards+18)continue
     trees.push([x,z,Math.min(2.5,Math.hypot(e[0],e[2])*.056+.45)])
   }
 })
 let seed=23971+h.number
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const c=atlas.image.getContext('2d')
 c.save();c.setTransform(atlas.image.width/256,0,0,atlas.image.height/(h.yards+144),0,0);c.translate(128,80)
 // The shared Blender batch varies paint by index. Keep the exact old
 // seed offset for the red stakes while increasing only the white count.
 let originalWhite=0
 for(const ring of rings)for(const {x,z,dx,dz,length} of edges(ring)){
   const old=Math.ceil(length/14)
   for(let i=0;i<old;i++)if(waterEdge(x+dx*length*i/old,z+dz*length*i/old)>=0)originalWhite++
   const n=Math.ceil(length/7.85)
   for(let i=0;i<n;i++){
     const s=length*i/n
     for(const shift of i?[0,.86,-.86,1.72,-1.72]:[0]){
       const u=x+dx*(s+shift),v=z+dz*(s+shift)
       if(waterEdge(u,v)<1.85||trees.some(([a,b,r])=>(u-a)**2+(v-b)**2<r*r))continue
       // At a corner the ball is still on the legal line. For overlaps of
       // rule polygons, render only a true separation of dry land.
       const sense=out(u+.25*dz,v-.25*dx,0)?1:-1
       const nx=sense*dz,nz=-sense*dx
       if(i&&out(u-.25*nx,v-.25*nz,0))continue
       const y=surface(u,v)
       posts.push([u,y,v,false])
       if(i%5===2&&waterEdge(u,v)>3.5)signs.push([u,y,v,nx,nz])
       const reach=1.15/sun.y
       c.strokeStyle='rgba(0,0,0,.46)';c.lineWidth=.155;c.beginPath();c.moveTo(u,v)
       c.lineTo(u-sun.x*reach,v-sun.z*reach);c.stroke()
       c.fillStyle='rgba(0,0,0,.52)';c.beginPath();c.arc(u,v,.19,0,2*Math.PI);c.fill()
       break
     }
   }
   // Seed-head clusters on the unmaintained side of the cut, never in play.
   for(let s=1;s<length-1;s+=1.4+3.8*rand()){
     const px=x+dx*s,pz=z+dz*s
     const sense=out(px+.25*dz,pz-.25*dx,0)?1:-1
     if(out(px-sense*.25*dz,pz+sense*.25*dx,0))continue
     const away=.66+rand()*1.56,scale=.14+.28*rand()
     for(let j=0;j<6;j++){
       const d=away+rand()*.69,a=rand()*1.65-.82
       const u=px+sense*dz*d+dx*a,v=pz-sense*dx*d+dz*a
       if(waterEdge(u,v)<2.2||!out(u,v,.52))continue
       tufts.push([u,surface(u,v)-.034,v,scale*(.62+.64*rand()),rand()])
     }
   }
 }
 c.restore();atlas.needsUpdate=true
 const whites=posts.length
 for(const ring of h.water)for(const {x,z,dx,dz,length} of edges(ring)){
   const n=Math.ceil(length/24)
   for(let i=0;i<n;i++){
     const u=x+dx*length*i/n,v=z+dz*length*i/n
     posts.push([u,height(u,v),v,true])
   }
 }
 tournamentStakes(scene,posts)
 // Keep Blender's eased caps, timber, footprint centers and all red markers.
 const stakes=scene.getObjectByName('RD • Tournament stakes')
 stakes.userData.whiteCount=whites
 const tint=new T.Color()
 for(let i=0;i<whites;i++){
   const [x,y,z]=posts[i]
   stakes.setMatrixAt(i,m.makeScale(1.50,1.23,1.50).setPosition(x,y+.45*1.23,z))
   stakes.setColorAt(i,tint.setRGB(1.33,1.32,1.28))
 }
 for(let i=whites;i<posts.length;i++)
   stakes.setColorAt(i,tint.setHex(0xc83126).multiplyScalar(.979+.021*Math.sin(53*(i-whites+originalWhite))))
 plates(scene,signs)
 if(tufts.length){
   // These distant grass fans need only a tapered triangle per blade.
   const fan=bladeFan(),tips=[]
   for(let k=0;k<fan.attributes.position.count;k+=4)tips.push(k,k+1,k+2)
   fan.setIndex(tips)
   const grass=new T.InstancedMesh(fan,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),tufts.length)
   grass.name='OB • wild seed heads'
   const s=new T.Vector3()
   tufts.forEach(([x,y,z,l,a],i)=>{
     grass.setMatrixAt(i,m.makeRotationY(a*6.28).scale(s.set(1.12,l,1.12)).setPosition(x,y,z))
     grass.setColorAt(i,tint.setRGB(1.24+.78*a,.82+.22*a,.75+.26*a))
   })
   scene.add(grass)
 }
}
