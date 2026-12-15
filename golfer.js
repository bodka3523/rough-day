import {trailHand} from './asset-trail-hand--index.js'
import {tournamentTwill} from './asset-trousers--index.js'
import {traverseEyewear} from './asset-eyewear--index.js'
import {adult} from './asset-adult--head.js'
import {tailoredCollar,saddleBelt} from './blender-tailored.js'
import {blenderCap} from './blender-cap.js'
import {swingMotion} from './motion.js'
import {fabric,leather} from './apparel.js'
import {sleeve as trim,elastic} from './asset-arm-fit--profiles.js'
import {gloveDetails} from './glove.js'
import {equipment,clubFit} from './equipment.js'
import * as T from './three.module.js'
export const v=(...p)=>new T.Vector3(...p)
export function mesh(parent,geometry,color,x=0,y=0,z=0){
 const m=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.84}))
 parent.add(m);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;return m
}
const group=p=>{let g=new T.Group();p.add(g);return g}
function oval(p,c,x,y,z,a,b,d){
 let m=mesh(p,new T.SphereGeometry(1,36,24),c,x,y,z);m.scale.set(a,b,d);return m
}
// Sew elliptical cross sections along the local Y axis.
function shape(p,c,rows){
 let points=[],indices=[],n=32
 rows.forEach(([y,a,b,x=0,z=0],j)=>{
 for(let i=0;i<n;i++){
 let t=i*Math.PI*2/n,k=j*n+i,l=j*n+(i+1)%n
 points.push(x+a*Math.cos(t),y,z+b*Math.sin(t))
 if(j)indices.push(k-n,k,l,l,l-n,k-n)
 }})
 let geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(indices);geo.computeVertexNormals()
 return mesh(p,geo,c)
}
// Smooth a set of garment sections without overshooting the cuff or waist.
function smoothRows(rows, passes=2){
 for(let j=0;j<passes;j++){
   const result=[rows[0]]
   for(let i=1;i<rows.length;i++)for(const t of [.25,.75])
     result.push(rows[i].map((x,k)=>T.MathUtils.lerp(rows[i-1][k],x,t)))
   result.push(rows.at(-1));rows=result
 }
 return rows
}

// Sweep one continuous skin or cloth surface through three articulated joints.
function limb(root,color,rows,leg,waist,hand){
 rows=smoothRows(rows,leg?3:2)
 const n=32,geo=new T.BufferGeometry(),indices=[]
 const palm=hand?.palm?.attributes.position
 const glove=hand?.glove, cuff=glove?new T.Color(0xf4f7f8):null
 let first=0,join=0
 if(palm){
   rows=rows.filter(([f])=>f<1.81)
   if(hand.join)join=hand.join
   else{
     while(palm.getY(first)<-73)first+=n
     join=first
     while(palm.getY(join)<-20)join+=n
   }
 }
 const count=rows.length*n+(palm?palm.count-first:0)
 const points=new T.BufferAttribute(new Float32Array(count*3),3)
 for(let j=1;j<rows.length+(palm?1:0);j++)for(let i=0;i<n;i++){
   const k=j*n+i,l=j*n+(i+1)%n
   indices.push(k-n,k,l,l,l-n,k-n)
 }
 if(palm){
   const triangles=hand.palm.index.array,offset=rows.length*n-first
   for(let i=0;i<triangles.length;i+=3){
     if(triangles[i]<first)continue
     indices.push(offset+triangles[i],offset+triangles[i+1],offset+triangles[i+2])
   }
 }
 geo.setAttribute('position',points.setUsage(T.DynamicDrawUsage));geo.setIndex(indices)
 const model=mesh(root,geo,color);model.frustumCulled=false
 if(leg)fabric(model,'pants',rows,leg)
 else{
   // Warm the elbows and shade the skin under the sleeve hem.
   const tones=new Float32Array(count*3).fill(1)
   rows.forEach(([f],j)=>{
     const warm=Math.exp(-(((f-1)/.19)**2))
     const light=.53+.47*T.MathUtils.smoothstep(f,.59,.775)
     for(let i=0;i<n;i++){
       const k=3*(j*n+i)
       tones[k]=light;tones[k+1]=light*(1-.12*warm);tones[k+2]=light*(1-.14*warm)
     }
   })
   if(hand?.circulation)tones.set(hand.circulation,rows.length*n*3)
   if(glove){
     // Knit the elastic cuff into the same indexed surface as the arm.
     // Both cuff edges and the leather now flex on the wrist arc.
     const skin=new T.Color(color),welt=new T.Color(0x174945)
     const base=rows.length*n,uv=new Float32Array(count*3)
     const bands=(join-first)/n+1
     for(let i=0;i<base;i++){
       const k=3*i
       tones[k]*=skin.r;tones[k+1]*=skin.g;tones[k+2]*=skin.b
     }
     for(let i=base;i<count;i++){
       const row=Math.floor((i-base)/n),theta=i*2*Math.PI/n
       const tint=row===0?skin:row===3||row===4?welt:cuff
       const shade=row===0?.65:row===1||row===5||row===bands-4?.78:1
       const k=3*i
       tones[k]=tint.r*shade;tones[k+1]=tint.g*shade;tones[k+2]=tint.b*shade
       uv[k]=Math.cos(theta);uv[k+1]=Math.sin(theta)
       uv[k+2]=row<bands-1?Math.max(0,row-5)*.5/(bands-6):(palm.getY(i-base+first)+84)/128
     }
     geo.setAttribute('leatherPanel',new T.BufferAttribute(uv,3))
     model.material.color.set(0xffffff)
     hand.glove(model)
   }
   geo.setAttribute('color',new T.BufferAttribute(tones,3))
   model.material.vertexColors=true
 }
 const ring=v(),bone=v(),crease=v(),inward=v(),arc=new T.Quaternion(),identity=new T.Quaternion()
 const distal=v(),wristSide=v(),aim=v(),rotation=new T.Quaternion()
 const axis=v(),center=v(),across=v(),front=v(),upper=v(),lower=v(),bend=v()
 return (start,joint,end,yaw)=>{
   upper.subVectors(joint,start);lower.subVectors(end,joint)
   bend.subVectors(lower,upper)
   const flex=Math.min(1,bend.length()*(leg?3:2.4))
   inward.copy(bend).normalize()
   // Carry the grip frame back along the arm to keep ring vertices
   // aligned as the wrist bends and the forearm rotates.
   const frame=hand?.quaternion
   if(frame){
     distal.copy(lower).normalize()
     aim.set(0,1,0).applyQuaternion(frame)
     wristSide.set(0,0,1).applyQuaternion(frame)
       .applyQuaternion(rotation.setFromUnitVectors(aim,distal))
   }
   rows.forEach(([f,d,w],j)=>{
     const span=leg?.24:.25+.12*flex
     const blend=T.MathUtils.clamp((f-1+span)/(2*span),0,1)
     center.copy(start).addScaledVector(upper,f).addScaledVector(bend,Math.max(0,f-1))
     // Round the centreline around the elbow or knee as well as the profile.
     const delta=Math.max(0,span-Math.abs(f-1))
     center.addScaledVector(bend,delta*delta/(4*span))
     axis.lerpVectors(upper,lower,blend).normalize()
     const a=yaw*(1-T.MathUtils.smoothstep(f,0,1.55))
     if(frame){
       rotation.setFromUnitVectors(distal,axis)
       across.copy(wristSide).applyQuaternion(rotation)
     }else if(leg)across.set(Math.sin(a),0,Math.cos(a))
     else across.set(0,0,1)
     if(Math.abs(axis.dot(across))>.98)across.set(1,0,0)
     front.crossVectors(axis,across).normalize()
     across.crossVectors(front,axis).normalize()
     const insideX=inward.dot(front),insideZ=inward.dot(across)
     const elbow=Math.exp(-(((f-1)/.135)**2)),forearm=Math.exp(-(((f-1.32)/.24)**2))
     for(let i=0;i<n;i++){
       const t=2*Math.PI*i/n,c=Math.cos(t),b=Math.sin(t)
       const inside=insideX*c+insideZ*b
       let fold=0
       if(leg){
         const knee=f-1-.085*b*leg
         const compressed=Math.max(0,inside),cap=Math.max(0,-inside)
         fold=.006*flex*elbow*cap**3
           +.007*flex*Math.sin(44*knee+.85*c)*Math.exp(-((knee/.19)**2))*compressed**2
         const breakLine=f-1.88+.056*Math.cos(t+leg)
         fold+=.0037*flex*Math.exp(-((knee/.24)**2))*Math.sin(knee*33+leg*Math.sin(t))*(.58+.42*Math.cos(t))
           +.004*flex*Math.exp(-(((f-.95)/.17)**2))*Math.max(0,-Math.cos(t))**2
           +.0036*Math.exp(-((breakLine/.14)**2))*Math.sin(breakLine*40)
           +.0027*Math.sin(6*t+f*3)*Math.sin(Math.PI*Math.min(1,Math.max(0,(f+.15)/2.2)))
           +.004*Math.exp(-(((f-.19)/.18)**2))*Math.sin(23*f+3*leg*Math.sin(t))
       }else{
         // Directional relief at the olecranon, inner crease and
         // extensor bundle rotates with the elbow's bend plane.
         const apex=Math.max(0,-inside),pit=Math.max(0,inside)
         fold=.008*flex*elbow*apex**4-.004*flex*elbow**3*pit**3
           +.0038*forearm*Math.cos(2*t+1.1*f)
           +.0028*Math.exp(-(((f-.79)/.145)**2))*pit
           +.0017*Math.exp(-(((f-1.7)/.24)**2))*Math.cos(3*t+f)
       }
       const x=(d+fold)*c,z=(w+fold)*b
       let px=center.x+x*front.x+z*across.x,py=center.y+x*front.y+z*across.y,pz=center.z+x*front.z+z*across.z
       if(leg&&f<.42){
         // Each leg opens onto a half waistband and meets its partner along
         // a shared curved inseam. Keep the outside of the seat continuous.
         const side=leg*Math.sin(t),inner=Math.max(0,-side)
         const blend=T.MathUtils.smoothstep(f,-.22,.42)
         const height=.046-(f+.22)*.37
         const widen=Math.sin(Math.PI*(f+.22)/.64)
         const sx=-Math.cos(t)*(.145+.014*widen)
         const sz=leg*Math.max(0,side)*(.172+.018*widen)
         const sy=height-.17*inner*(1-blend)+sx*Math.sin(waist.rotation.z)
         const cs=Math.cos(yaw),sn=Math.sin(yaw)
         px=T.MathUtils.lerp(waist.position.x+cs*sx+sn*sz,px,blend)
         py=T.MathUtils.lerp(waist.position.y+sy,py,blend)
         pz=T.MathUtils.lerp(waist.position.z+cs*sz-sn*sx,pz,blend)
       }
       points.setXYZ(j*n+i,px,py,pz)
     }
   })
   if(palm){
     // Sweep complete cross sections along a quadratic wrist bend.
     // Rotating the rings keeps their volume even with a 90 degree set.
     const base=rows.length*n,step=1/((join-first)/n+1)
     const reach=(2-rows.at(-1)[0])*lower.length()
     const palmDepth=.057+palm.getY(join)*.001
     const sign=glove?-1:1
     bone.set(-sign*.014,palmDepth,.009).applyQuaternion(frame)
     for(let i=first;i<join;i+=n){
       const row=(i-first)/n
       // Narrow transition rows define the edges of the stitched welt.
       const profile=glove?elastic[row]:null,sample=profile?.[0]??row+1
       const t=sample*step,u=1-t
       center.copy(end).addScaledVector(distal,-reach*u*u).addScaledVector(bone,t*t)
       arc.setFromUnitVectors(aim,distal).slerp(identity,t)
       const fade=T.MathUtils.smootherstep(t,.18,1)
       for(let k=0;k<n;k++){
         const a=k*Math.PI/16
         const rim=profile ? profile[3+2*k]*.001 : 0
         const styloid=Math.exp(-(((t-.42)/.23)**2))
         // A contracted wrist should read narrower than either the
         // forearm belly or the palm; keep the stitched glove unchanged.
         const trimWrist=(glove?0:.0038)*Math.sin(Math.PI*t)**2
         const width=.034-.008*t+rim-trimWrist,depth=.034-.0028*Math.sin(t*Math.PI)+rim+.0015*styloid-.55*trimWrist
         ring.set(width*Math.cos(a),0,depth*Math.sin(a)).applyQuaternion(frame).applyQuaternion(arc).add(center)
         if(fade>0){
           crease.fromBufferAttribute(palm,join+k).multiplyScalar(.001).applyQuaternion(frame).add(hand.position)
           // Match the actual palm tangent at the last ring.
           axis.fromBufferAttribute(palm,join+n+k).sub(front.fromBufferAttribute(palm,join+k)).normalize().applyQuaternion(frame)
           crease.addScaledVector(axis,-2*palmDepth*u)
           ring.lerp(crease,fade)
         }
         points.setXYZ(base+i-first+k,ring.x,ring.y,ring.z)
       }
     }
     // The inside of a bent wrist can touch the butt end during
     // release. Fit only those rotating sections to its rounded end.
     rotation.copy(frame).invert()
     for(let k=base-8*n;k<base+join-first;k++){
       ring.fromBufferAttribute(points,k).sub(hand.position).applyQuaternion(rotation)
       const y=ring.y+sign*.033
       if(y<-.124||y>.144)continue
       const r=y<-.102?Math.sqrt(Math.max(0,.0155**2-Math.max(0,-y-.108)**2)):.0148-(y+.104)*.0038/.248
       const d2=ring.x*ring.x+ring.z*ring.z
       if(d2<r*r){
         const scale=r/Math.sqrt(d2)
         ring.x*=scale;ring.z*=scale
         ring.applyQuaternion(frame).add(hand.position)
         points.setXYZ(k,ring.x,ring.y,ring.z)
       }
     }
     for(let i=join;i<palm.count;i++){
       ring.fromBufferAttribute(palm,i).multiplyScalar(.001).applyQuaternion(frame).add(hand.position)
       points.setXYZ(base+i-first,ring.x,ring.y,ring.z)
     }
   }
   points.needsUpdate=true;geo.computeVertexNormals()
 }
}
function trousers(root,tan,s,hips){
 return limb(root,tan,[
 [-.22,.045,.046],[-.13,.087,.07],[-.04,.118,.086],[.085,.126,.093],[.28,.117,.091],
 [.57,.098,.083],[.82,.086,.076],[.93,.085,.074],[1.01,.082,.073],[1.13,.076,.069],
 [1.32,.079,.069],[1.64,.065,.059],[1.81,.061,.057],[1.87,.063,.058],[1.91,.063,.058],
 [1.96,.062,.058],[2.003,.065,.06],[2.018,.066,.061],[2.021,.065,.06],[2.022,.037,.035]],s,hips)
}

// A golf shoe last runs from the heel to the toe. Sole and upper share a footprint.
const upperTexture=leather()
function footwear(root,white,teal,navy){
 const shoe=group(root)
 const sections=smoothRows([
 [-.285,.002,.065,.003],[-.281,.033,.092,.002],[-.265,.051,.112,0],
 [-.234,.059,.126,0],[-.19,.058,.134,0],[-.158,.054,.128,0],
 [-.115,.056,.098,.001],[-.08,.062,.079,.001],[-.044,.062,.073,.002],
 [-.014,.052,.064,.005],[.009,.032,.052,.012],[.015,.001,.038,.017]])
 function layer(color,rows){
   const pts=[],idx=[],uv=[],n=rows.length*2
   sections.forEach(([x,w,h,lift],j)=>{
     for(let i=0;i<n;i++){
       const [width,level]=rows[i<rows.length?i:n-i-1]
       uv.push((x+.285)/.3,Math.max(0,-level))
       pts.push(x,lift+(level<0?.034+(h-.034)*-level:level),(i<rows.length?1:-1)*width*w)
       const k=j*n+i,l=j*n+(i+1)%n
       if(j)idx.push(k-n,k,l,l,l-n,k-n)
     }
   })
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(idx);geo.computeVertexNormals()
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   return mesh(shoe,geo,color)
 }
 layer(navy,[[0,.003],[.93,.003],[1,.006],[1.016,.014],[.98,.017],[0,.017]])
 layer(0xeeeadd,[[0,.014],[1.01,.014],[1.04,.018],[1.03,.032],[.99,.037],[0,.037]])
 const upper=layer(white,[[0,.034],[.98,.034],[1,-.14],[.98,-.38],[.91,-.61],[.78,-.79],[.56,-.93],[.32,-.99],[0,-1]])
 upper.material.map=upperTexture
 upper.material.roughness=.62
 // Follow the instep profile for both the eyelets and crossed laces.
 function instep(x,u){
   const j=sections.findIndex(r=>r[0]>=x)
   const a=sections[j-1],b=sections[j]
   const [,w,h,lift]=a.map((v,k)=>T.MathUtils.lerp(v,b[k],(x-a[0])/(b[0]-a[0])))
   return [x,lift+h+.002-(h-.034)*.22*u*u,u*w]
 }
 for(let i=0;i<5;i++){
   const x=-.14+i*.015
   for(const side of [-1,1]){
     const [a,b,c]=instep(x,.52*side)
     oval(shoe,0x635f54,a,b,c,.0055,.002,.0055)
     if(i<4){
       const path=[0,.22,.5,.78,1].map(t=>{
         const p=instep(x+t*.015,side*.52*(1-2*t))
         p[1]+=.001+(side>0?.0055:.0006)*Math.sin(Math.PI*t)
         return p
       })
       piping(shoe,0xfff9ee,.0026,...path)
     }
   }
 }
 for(const side of [-1,1]){
   const welt=sections.slice(1,-1).map(([x,w,h,lift])=>[x,lift+.029,side*w*1.032])
   piping(shoe,0xc5c1b3,.0013,...welt)
   for(let j=6;j<sections.length-8;j+=3){
     const [x,w,,lift]=sections[j]
     const lug=mesh(shoe,new T.BoxGeometry(.009,.006,.017),0x253937,x,lift+.005,side*w*.78)
     lug.rotation.y=side*.28
   }
 }
 // Traction pods follow the rocker so they meet the turf at the same height.
 for(const j of [10,16,27,33,38]){
   const [x,w,,lift]=sections[j]
   for(const side of [-1,1]){
     const z=w*.48*side
     mesh(shoe,new T.CylinderGeometry(.014,.012,.003,10),0x497068,x,.002+lift,z)
     mesh(shoe,new T.CylinderGeometry(.007,.006,.003,6),0x202e32,x,.0016+lift,z)
   }
 }
 // All rigid trim shares a finish and moves together. Batch it once.
 const parts=shoe.children.filter(part=>part!==upper)
 const vertices=[],normals=[],colors=[],triangles=[]
 for(const part of parts){
   part.updateMatrix()
   const geo=part.geometry.applyMatrix4(part.matrix)
   const offset=vertices.length/3
   vertices.push(...geo.attributes.position.array)
   normals.push(...geo.attributes.normal.array)
   for(const i of geo.index.array)triangles.push(offset+i)
   const rgb=part.material.color.toArray()
   for(let i=0;i<geo.attributes.position.count;i++)colors.push(...rgb)
   shoe.remove(part)
   geo.dispose();part.material.dispose()
 }
 const trim=new T.BufferGeometry()
 trim.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 trim.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 trim.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 trim.setIndex(triangles)
 mesh(shoe,trim,0xffffff).material.vertexColors=true
 // Keep support points on the actual rubber and stud surfaces. Bin
 // adjacent vertices once, retaining the lowest point near each tread.
 const support=new Map(),point=v()
 for(let i=0;i<vertices.length;i+=3){
   point.fromArray(vertices,i)
   if(point.y>.022)continue
   const key=point.x>-.025?i+10000:Math.round(point.x*120)*100+Math.round(point.z*100)
   if(!support.has(key)||point.y<support.get(key).y)support.set(key,point.clone())
 }
 shoe.sole=Array.from(support.values())
 return shoe
}
// Replace a patch on the palm with a thumb. Its first ring shares the
// palm's vertices, so the web and the heel of the thumb shade as one skin.
function sculptThumb(palm){
 const surface=palm.attributes.position,n=32
 const vertices=Array.from(surface.array),indices=[],rim=[]
 const rowAt=y=>{
   let j=0
   while(surface.getY(j*n)<y)j++
   return j
 }
 const top=rowAt(-18),bottom=rowAt(21),left=4,right=15
 for(let j=0;j<surface.count/n-1;j++)for(let i=0;i<n;i++){
   if(j>=top&&j<bottom&&i>=left&&i<right)continue
   const k=j*n+i,l=j*n+(i+1)%n
   indices.push(k,k+n,l+n,l+n,l,k)
 }
 for(let i=left;i<right;i++)rim.push(top*n+i)
 for(let j=top;j<bottom;j++)rim.push(j*n+right)
 for(let i=right;i>left;i--)rim.push(bottom*n+i)
 for(let j=bottom;j>top;j--)rim.push(j*n+left)
 // Roll the thumb pad out of the palm and down over the handle.
 // Centre, radii and tilt of each elliptical cross section in mm.
 const rings=smoothRows([
   [17,3,21,22,16,.64],[15,11,20,19,14,.43],
   [14,18,18,16,12,.27],[11,25,18,13,11,.15],
   [10,33,18,11.9,10,.06],[8,40,18.9,11.6,9.6,.02],
   [7,45,20.1,10.8,9.2,0],[5,52,20.1,10,8.5,0],
   [3,58,20,7,6,0],[2,61,19,.1,.1,0]
 ])
 let previous=rim
 for(const [x,y,z,w,h,tilt] of rings){
   const ring=rim.map((_,i)=>{
     const angle=(i+(bottom-top)/2)*Math.PI*2/rim.length
     const depth=h*Math.sin(angle)
     return vertices.push(x+w*Math.cos(angle),y-depth*Math.sin(tilt),z+depth*Math.cos(tilt))/3-1
   })
   ring.forEach((k,i)=>{
     const next=(i+1)%ring.length
     indices.push(previous[i],k,ring[next],ring[next],previous[next],previous[i])
   })
   previous=ring
 }
 // Relax the transition only, preserving the distal joint and nail bed.
 const neighbors=new Map()
 for(let i=0;i<indices.length;i+=3){
   for(let a=0;a<3;a++){
     const k=indices[i+a]
     if(k<surface.count){
       const row=Math.floor(k/n),col=k%n
       if(row<top-1||row>bottom+13||col<left-2||col>right+2)continue
     }else if(k>=surface.count+6*rim.length)continue
     if(!neighbors.has(k))neighbors.set(k,new Set())
     neighbors.get(k).add(indices[i+(a+1)%3]).add(indices[i+(a+2)%3])
   }
 }
 for(let pass=0;pass<18;pass++){
   const src=vertices.slice()
   for(const [k,adjacent] of neighbors)for(let d=0;d<3;d++){
     let sum=0
     for(const j of adjacent)sum+=src[j*3+d]
     const fade=k<surface.count?T.MathUtils.smoothstep(Math.floor(k/n),bottom+2,bottom+13):0
     vertices[k*3+d]=T.MathUtils.lerp(src[k*3+d],sum/adjacent.size,.6*(1-fade))
   }
 }
 palm.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 palm.setIndex(indices)
}

// Both hands share a handle frame. Millimetres along Y run down the
// shaft, X points toward the trail hand and Z faces out from the golfer.
function grasp(root,s,color,details){
 // Match the tapered rubber grip. Compress the flesh against the grip
 // without letting a joint penetrate the handle or lift off its side.
 function seatPad(p){
   const radius=14.8-(p.y+s*33+104)*3.8/248
   const d=Math.hypot(p.x,p.z)
   if(d<radius+1){
     const extent=radius+Math.max(0,d-radius+1)**2*.25
     p.x*=extent/d;p.z*=extent/d
   }
   return p
 }
 const hand=group(root),glove=s<0
 hand.scale.setScalar(.001)
 if(!glove)return trailHand(hand)
 const loft=(rows,c=color)=>shape(hand,c,smoothRows(rows,3))
 // Broad metacarpals, tapering into the staggered knuckles.
 const palm=loft([
   [-84,1,1,s*48,-17],[-75,18,18,s*46,-16],[-56,31,31,s*40,-11],
   [-35,29,32,s*33,-6],[-16,25,34,s*28,-4],
   [5,25,35,s*23,-4],[23,21,32,s*23,-5],
   [34,17,26,s*21,-6],[40,11,19,s*19,-8],[44,1,2,s*18,-8]
 ])
 // Raise the knuckles on the continuous back of the hand.
 const surface=palm.geometry.attributes.position
 for(let j=0;j<surface.count;j++){
   const x=surface.getX(j),y=surface.getY(j),z=surface.getZ(j)
   const back=T.MathUtils.smoothstep(s*x,26,44)
   const ridge=Math.exp(-(((z+6)/17)**2))
   let relief=0
   for(const center of [-29,-12,6,23])relief+=Math.exp(-(((y-center)/7)**2))
   if(glove){
     const hill=Math.exp(-(((y+10)/17)**2))*Math.exp(-(((z-15)/14)**2))
     surface.setX(j,x+s*back*(4.5*ridge*relief+1.7*hill))
   }
   else{
     // Keep a broad, continuous back to the hand across the metacarpals.
     // The hand rolls around the handle to meet the curled first joints.
     const over=T.MathUtils.smoothstep(y,-52,-18)
     const edge=1-T.MathUtils.smoothstep(z,-26,6)
     const tendon=Math.exp(-(((z+1+.38*y)/15)**2))
     surface.setX(j,x+back*over*(4.5*ridge*relief+2.4*tendon-4.3*edge-2.5))
     surface.setZ(j,z+over*edge*(6.2-.038*y+.8*Math.sin(y*.088)))
     surface.setY(j,y+over*(2.3*edge-3*T.MathUtils.smoothstep(y,15,44)))
   }
 }
 // Form the concavity under the metacarpals, preserving the surface
 // ordering around the handle even on the deepest part of the palm.
 for(let j=0;j<surface.count;j++){
   const z=surface.getZ(j),y=surface.getY(j)
   const r=14.8-(y+s*33+104)*3.8/248
   const x=surface.getX(j)*s,edge=Math.sqrt(Math.max(0,r*r-z*z))
   const d=x-edge
   if(d<4&&Math.abs(z)<r+4)surface.setX(j,s*(edge+Math.max(0,d+4)**2/16))
 }
 palm.geometry.computeVertexNormals()
 hand.remove(palm)
 hand.palm=palm.geometry
 if(glove)hand.glove=details.palm
 else{
   // The bare palm continues the forearm mesh. Keep its sculpted
   // rings as local coordinates for the moving wrist.
   sculptThumb(palm.geometry)
   const pos=palm.geometry.attributes.position,point=v()
   for(let i=0;i<pos.count;i++){
     seatPad(point.fromBufferAttribute(pos,i))
     pos.setXYZ(i,point.x,point.y,point.z)
   }
   palm.geometry.deleteAttribute('normal');palm.geometry.computeVertexNormals()
 }
 // A bent finger has broad joints, flatter pads and a narrower tip.
 // Stagger the folds so the index sits lower and the little finger
 // rests over the lead hand instead of forming four parallel rings.
 const digits=[
   [-30,8.1,2, -5,  5],
   [-11.8,9.1,.1, -1, 1],
   [  6.7,9.7,.55, 1, -1],
   [ 26.7,9.3,1,   8, 2]
 ]
 for(const [y,r,extra,drop,tip] of digits){
   const offset=glove?0:extra
   const curve=new T.CatmullRomCurve3([
     ...(glove?[v(s*36,y-8,-12),v(s*28,y-4,-24)]:[
       v(27-y*.13,y-7,6),v(33-y*.16,y-5,-5),
       v(35-y*.10,y-2,-14),v(28-y*.07,y+1,-24-offset*.65),
       v(16-y*.11,y+2,-25.4-offset)
     ]),v(s*6,y+3+drop*.08,-23.4-offset),
     v(-s*12,y+5+drop*.15,-20.8-offset),
     v(-s*(20.9+offset*.45),y+7+drop*.31,-12+tip),
     v(-s*(19.7+offset*.29),y+8+drop*.46,4+tip*.25),
     v(-s*(glove?14.7:14+tip*.22),y+7+drop*.64,14),
     v(-s*(glove?6:4+tip),y+4+drop*.74,glove?19.5:19),
     v(s*(glove?3:4.7-tip*.5),y+2+drop*.55,glove?20:19.2)
   ])
   // Distance along the curl, width across the finger and pad depth.
   const rings=smoothRows([
     [0,.55,.55],[.09,1.14,1.19],[.23,1.11,1.12],[.35,.96,.94],
     [.41,.91,.88],[.48,1.045,1.07],[.51,.99,1.05],[.56,.92,.87],[.63,.88,.81],
     [.71,.93,.89],[.755,1,.94],[.79,.86,.77],[.87,.78,.7],[.94,.73,.68],
     [.982,.57,.51],[1,.02,.02]
   ])
   const points=[],indices=[],colors=[],n=16
   const tangent=v(),side=v(),pad=v(),point=v()
   rings.forEach(([t,width,depth],j)=>{
     const center=curve.getPointAt(t)
     curve.getTangentAt(t,tangent)
     side.set(0,1,0).addScaledVector(tangent,-tangent.y).normalize()
     pad.crossVectors(side,tangent)
     for(let i=0;i<n;i++){
       const angle=i*2*Math.PI/n
       const flat=x=>Math.sign(x)*Math.abs(x)**.83
       const flesh=1+(glove?.18:.15)*T.MathUtils.smoothstep(t,.6,.88)
       point.copy(center).addScaledVector(side,r*width*flesh*flat(Math.cos(angle)))
         .addScaledVector(pad,r*depth*flesh*flat(Math.sin(angle)))
       if(glove)point.y+=-6+.046*y
       else{
         // The small and index fingers close slightly farther to
         // compensate for their narrower pads.
         const press=1-(.021+.047*(Math.abs(y)/30)**2)*T.MathUtils.smoothstep(t,.34,.63)
         point.x*=press;point.z*=press
       }
       seatPad(point)
       points.push(...point.toArray())
       // Soft occlusion between fingers and a fold at the last joint.
       const edge=Math.abs(Math.cos(angle))**4
       const peak=t+.014*Math.cos(angle)+.002*tip
       const fold=Math.exp(-(((peak-.756)/.014)**2))
       const crease=glove?0:.21*Math.exp(-(((peak-.478)/.017)**2))+.10*Math.exp(-(((peak-.518)/.012)**2))
       const shade=1-(glove?.24:.52*T.MathUtils.smoothstep(t,.09,.255))*edge-.15*fold-crease-.13*T.MathUtils.smoothstep(t,.89,.99)
       // Warm knuckle creases and gently rounded nail beds.
       const bed=glove?0:T.MathUtils.smoothstep(t,.847,.877)*(1-T.MathUtils.smoothstep(t,.965,.99))*T.MathUtils.smoothstep(-s*Math.sin(angle),.62,.82)
       colors.push(shade+.105*bed,shade-.22*crease+.24*bed,shade-.34*crease+.32*bed)
       const k=j*n+i,l=j*n+(i+1)%n
       if(j)indices.push(k-n,k,l,l,l-n,k-n)
     }
   })
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   geo.setIndex(indices);geo.computeVertexNormals()
   if(!glove){
     // Blend the knuckle into the shared dorsal plane, letting the
     // middle joints keep their individual shadows further round.
     // Transfer the local palm normal at each finger root. Use the
     // actual sculpted surface rather than a single flat normal; this
     // avoids a bright cutout where knuckle and finger meet in motion.
     const normal=geo.attributes.normal,q=v(),p=v(),sample=v(),delta=v()
     const skin=hand.palm.attributes.position,skinNormal=hand.palm.attributes.normal
     rings.forEach(([t],row)=>{
       if(t>.37)return
       for(let k=0;k<n;k++){
         const i=row*n+k
         p.fromBufferAttribute(geo.attributes.position,i)
         if(p.x<15)continue
         let sum=0
         sample.set(0,0,0)
         for(let j=0;j<surface.count;j++){
           const d=delta.fromBufferAttribute(skin,j).distanceToSquared(p)
           if(d>150)continue
           const w=(1-d/150)**3
           sample.addScaledVector(delta.fromBufferAttribute(skinNormal,j),w)
           sum+=w
         }
         if(sum<.001)continue
         sample.normalize()
         const weight=T.MathUtils.smoothstep(sum,0,.52)*(1-T.MathUtils.smoothstep(t,.21,.37))
         q.fromBufferAttribute(normal,i).lerp(sample,.88*weight).normalize()
         normal.setXYZ(i,q.x,q.y,q.z)
         const shade=T.MathUtils.lerp(geo.attributes.color.getX(i),1,weight*.26)
         geo.attributes.color.setXYZ(i,shade,shade,shade)
       }
     })
   }
   const digit=mesh(hand,geo,color)
   digit.material.vertexColors=true
   if(glove)details.finger(digit,rings)
 }
 // The left thumb tucks under the right thenar pad. The right thumb
 // crosses the centre of the handle and rests beside the index finger.
 if(glove){
   const thumb=loft([[-35,3,5,-28,7],[-23,18,14,-21,13],[-13,22,15,-13,19],
     [5,19,12,-4,23],[23,12,10,4,21],[37,10,8.5,7,21],[42,8.5,7.5,7,21],[45,5.6,5.2,7.5,21],[46.5,1,1,8,21]])
   const pos=thumb.geometry.attributes.position,point=v()
   for(let i=0;i<pos.count;i++){
     seatPad(point.fromBufferAttribute(pos,i))
     pos.setXYZ(i,point.x,point.y,point.z)
   }
   thumb.geometry.computeVertexNormals()
   details.thumb(thumb)
 }else{
   const nail=oval(hand,0xd89a7c,5.4,51,27.45,6.45,7.25,1.45)
   nail.rotation.set(-.114,.03,.32)
 }
 return hand
}
function piping(parent,color,radius,...points){
 const curve=new T.CatmullRomCurve3(points.map(p=>v(...p)))
 return mesh(parent,new T.TubeGeometry(curve,20,radius,10,false),color)
}
function portrait(head){ adult(head,mesh)
 traverseEyewear(head,mesh) }
// Shoe positions are measured at the toe pivot used during the finish.
// Keep stance independent of the power meter while it sweeps.
export function addressFor(name,distance){
 if(name==='Putter')return {closer:.245,width:.162,flare:.07,offset:.028}
 const full=T.MathUtils.smoothstep(distance,12,80)
 const [run]=clubFit(name)
 const reach=run-.35
 const long=T.MathUtils.clamp(reach/.25,0,1)
 return {closer:.128-.053*full-.88*reach,
   width:.151+.089*full+reach*(reach<0?.68:.24),
   flare:.26+.07*full+.06*long,offset:.012+.144*long+.3*Math.min(0,reach)}
}
// Cut a 32-vertex armhole into each side of the polo. Use the actual
// border as the sleeve's first ring so it cannot separate at full turn.
function tailoredSleeve(body,polo,rows,s,shirt){
 const n=32,g=polo.geometry,cloth=g.attributes.position
 const lo=rows.findIndex(([y])=>y>=.287),hi=lo+10,side=s>0?8:24
 const keep=[],idx=g.index.array
 for(let k=0;k<idx.length;k+=3){
   const j=Math.floor(Math.min(idx[k],idx[k+1],idx[k+2])/n)
   const i=Math.min(idx[k]%n,idx[k+1]%n,idx[k+2]%n)
   if(j<lo||j>=hi||i<side-3||i>=side+3)keep.push(idx[k],idx[k+1],idx[k+2])
 }
 g.setIndex(keep)
 const rim=[]
 for(let i=0;i<n;i++){
   const a=(s*i+32)%32
   const u=a<=5||a>=27?-3:a<=11?a-8:a<=21?3:24-a
   const j=a<=5?5-a:a<=11?0:a<=21?a-11:a<=27?10:37-a
   rim.push((lo+j)*n+side+s*u)
 }
 // The hem shares the sleeve's shoulder topology; drape follows the elbow.
 const cap=[0,.04,.08,.12,.16,.20,.24,.28,.32,.36,.40]
 const bands=cap.concat(trim.map(row=>row[0]))
 const sleeve=fabric(shape(body,0xffffff,bands.map(f=>[f,.08,.08])),'sleeve',bands.map(f=>[f]),s)
 const geo=sleeve.geometry,pos=geo.attributes.position
 const colors=[]
 bands.forEach((f,j)=>{
   const tone=new T.Color(j<cap.length||f<.527?shirt:trim[j-cap.length][1])
   for(let i=0;i<n;i++)colors.push(tone.r,tone.g,tone.b)
 })
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 sleeve.material.vertexColors=true;sleeve.frustumCulled=false
 const lateral=v(0,0,s),axis=v(),rotate=new T.Quaternion(),origin=v(.008,.386,.19*s)
 const p=v(),out=v(),normal=v(),radial=v(),guide=v(),start=v(),end=v()
 const border=rim.map(()=>v())
 // One neighbourhood across the cut pattern: both meshes contribute to
 // the curvature at the seam. Relax only the armhole and the sleeve cap.
 const edges=rim.map(()=>new Set()),lookup=new Map(rim.map((k,i)=>[k,i]))
 const triangles=g.index.array
 for(let j=0;j<triangles.length;j+=3){
   for(let a=0;a<3;a++){
     const i=lookup.get(triangles[j+a])
     if(i===undefined)continue
     for(let b=0;b<3;b++)if(a!==b)edges[i].add(triangles[j+b])
   }
 }
 const averages=Array.from({length:7*n},()=>v())
 function smoothCap(){
   for(let pass=0;pass<5;pass++){
     for(let i=0;i<n;i++){
       const m=averages[i].fromBufferAttribute(pos,n+i)
       for(const j of edges[i])m.add(p.fromBufferAttribute(cloth,j))
       m.multiplyScalar(1/(1+edges[i].size))
     }
     for(let i=n;i<averages.length;i++){
       const next=i%32===31?i-31:i+1,prev=i%32===0?i+31:i-1
       averages[i].fromBufferAttribute(pos,i-n).add(p.fromBufferAttribute(pos,i+n))
         .add(p.fromBufferAttribute(pos,next)).add(p.fromBufferAttribute(pos,prev)).multiplyScalar(.25)
     }
     for(let i=0;i<averages.length;i++){
       p.fromBufferAttribute(pos,i).lerp(averages[i],.54*(1-i/averages.length))
       pos.setXYZ(i,p.x,p.y,p.z)
       if(i<n)cloth.setXYZ(rim[i],p.x,p.y,p.z)
     }
   }
 }
 // The embroidery follows three samples of the cloth, not a rigid bone.
 const badge=group(body)
 if(s>0){
   piping(badge,0xfffbed,.00135,[0,-.016,0],[0,.017,0])
   piping(badge,0x99cbb8,.0024,[0,.014,0],[.012,.008,0],[0,.003,0])
   piping(badge,0xfffbed,.0012,[-.006,-.016,0],[.006,-.016,0])
 }
 const stitch=()=>{
   const shirtNormal=g.attributes.normal,armNormal=geo.attributes.normal
   rim.forEach((k,i)=>{
     normal.fromBufferAttribute(shirtNormal,k).add(p.fromBufferAttribute(armNormal,i)).normalize()
     shirtNormal.setXYZ(k,normal.x,normal.y,normal.z)
     armNormal.setXYZ(i,normal.x,normal.y,normal.z)
   })
   armNormal.needsUpdate=shirtNormal.needsUpdate=true
 }
 const fit=(shoulder,elbow)=>{
   const inverse=body.quaternion.clone().invert()
   origin.copy(shoulder).sub(body.position).applyQuaternion(inverse)
   axis.subVectors(elbow,shoulder).applyQuaternion(inverse)
   const length=axis.length()
   axis.normalize();rotate.setFromUnitVectors(lateral,axis)
   rim.forEach((k,i)=>border[i].fromBufferAttribute(cloth,k))
   for(let i=0;i<n;i++){
     const t=i*Math.PI/16,c=Math.cos(t),b=-s*Math.sin(t)
     radial.set(c,b,0).applyQuaternion(rotate)
     start.copy(border[i])
     // Spread the square pattern corners into the rounded deltoid.
     guide.copy(border[(i+31)%n]).add(border[(i+1)%n]).multiplyScalar(.5)
     start.lerp(guide,.61)
     // Round off the armhole corners. Lift the underarm slightly with
     // the raised arm to avoid stretching a rectangular patch up the back.
     const lift=T.MathUtils.smoothstep(axis.y,-.55,.64)
     guide.set(.091*c,.367+.08*b+.026*lift*Math.max(0,-b),s*(.203-.032*c*c-.032*b*b))
     guide.x+=.58*(origin.x-.008);guide.y+=.55*(origin.y-.386)
     start.lerp(guide,.79)
     cloth.setXYZ(rim[i],start.x,start.y,start.z)
     end.copy(origin).addScaledVector(axis,.42*length).addScaledVector(radial,.079)
     const stretch=T.MathUtils.clamp((end.z-start.z)*s/.10,0,1)
     // The outer deltoid holds its volume on reach. The underarm
     // compresses into the shirt instead of forming a cylindrical cap.
     const dome=Math.max(0,b+.19),pinch=Math.max(0,-b)
     guide.set(.026*c,.03*b,s*(.027+.119*stretch+.038*dome))
     const span=Math.max(.038,start.distanceTo(end)*.86)
     for(let j=0;j<bands.length;j++){
       const f=bands[j],a=Math.min(1,f/.42),r=1-a
       const compression=f-.217-.069*c-.08*lift
       const fold=.0024*Math.sin(41*f+2*c+b)*Math.sin(Math.PI*Math.min(f/.53,1))**2
         +.0048*pinch*Math.exp(-((compression/.134)**2))*Math.sin(59*compression)
         +.0017*Math.sin(6*t+.96+f*3)*Math.sin(Math.PI*f/.66)**2
       if(f<.42){
         p.copy(start).lerp(end,a*a*(3-2*a)).addScaledVector(guide,a*r*r)
           .addScaledVector(axis,-span*a*a*r).addScaledVector(radial,(.004+.006*dome-.002*pinch)*Math.sin(Math.PI*a)**2)
       }else{
         const pattern=trim[j-cap.length],k=2+2*((s*i+n)%n)
         p.copy(origin).addScaledVector(axis,length*pattern[k]).addScaledVector(radial,.001*pattern[k+1])
       }
       p.addScaledVector(radial,fold)
       pos.setXYZ(j*n+i,p.x,p.y,p.z)
     }
   }
   smoothCap()
   pos.needsUpdate=cloth.needsUpdate=true
   geo.computeVertexNormals()
   if(s>0){
     const k=8*n+24
     p.fromBufferAttribute(pos,k)
     normal.fromBufferAttribute(geo.attributes.normal,k)
     out.fromBufferAttribute(pos,k-n).sub(start.fromBufferAttribute(pos,k+n)).normalize()
     guide.crossVectors(out,normal).normalize();out.crossVectors(normal,guide)
     badge.position.copy(p).addScaledVector(normal,.001)
     badge.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(guide,out,normal))
   }
 }
 return {fit,stitch}
}
export function golfer(scene){
 const root=group(scene),hips=group(root),body=group(root),head=group(root)
 const navy=0x17283a,shirt=0x186960,skin=0xc78961,white=0xfffbed,tan=0xcdbd9e
 const hair=0x382729,teal=0x133d3e
 saddleBelt(hips)
 const torso=smoothRows([[-.05,.12,.14],[.017,.132,.156],[.036,.15,.173],[.052,.156,.177],[.073,.15,.174],[.127,.139,.167],[.20,.137,.173],[.31,.155,.21],[.385,.144,.225],[.427,.128,.214],[.459,.091,.17],[.467,.058,.074]],3).filter((_,i)=>i<58||i>80||[58,60,62,64,66,68,70,72,74,77,80].includes(i))
 const polo=fabric(shape(body,shirt,torso),'polo',torso)
 const cloth=polo.geometry.attributes.position
 const fitted=cloth.array.slice()
 const beltPoint=v(),local=v(),q=new T.Quaternion(),crossSection=new T.Quaternion(),restFrame=new T.Quaternion()
 function drape(turn){
   q.copy(body.quaternion).invert()
   for(let i=0;i<cloth.count;i++){
     const t=(i%32)*Math.PI/16,y=fitted[3*i+1]
     const waist=Math.exp(-(((y-.105)/.09)**2))
     const bias=y+.024*Math.sin(t*2+.4)+turn*.022*Math.sin(t)
     // Compression above the waistband and diagonal tension from
     // the turning shoulder. Leave the button placket unwrinkled.
     const side=Math.sin(t),pull=y-.227+.076*Math.sin(2*t+.86*turn)+.046*turn*side
     const pleat=waist*(.0054*Math.sin(88*bias)+.0028*Math.sin(138*bias+1.6))
       +.0051*Math.sin(55*pull)*Math.exp(-((pull/.079)**2))*Math.abs(side)
       +.0035*Math.sin(9*t+4*y+turn)*Math.exp(-(((y-.22)/.17)**2))
       +.0033*Math.sin(63*y+4*t+turn)*Math.exp(-(((y-.33)/.07)**2))*Math.sin(t)**2
     local.set(fitted[i*3]+pleat*Math.cos(t),y,fitted[i*3+2]+pleat*Math.sin(t))
     if(y<.235){
       // Transport complete cross-sections between the belt and ribs.
       // Blending individual points used to collapse the waist on turn.
       const w=T.MathUtils.smootherstep(y,.032,.235)
       if(i%32===0){
         crossSection.multiplyQuaternions(q,hips.quaternion).slerp(restFrame,w)
         beltPoint.set(0,.045+Math.max(y*.24,y),0)
           .applyQuaternion(hips.quaternion).add(hips.position).sub(body.position).applyQuaternion(q)
         beltPoint.multiplyScalar(1-w);beltPoint.y+=y*w
       }
       const hem=T.MathUtils.smoothstep(y,.021,.063)
       const tuck=.006*Math.exp(-(((y-.079)/.039)**2))
       const rx=.136+.011*hem+tuck+pleat*hem,rz=.163+.012*hem+tuck+pleat*hem
       local.y=0
       local.x=w*local.x+(1-w)*rx*Math.cos(t)
       local.z=w*local.z+(1-w)*rz*Math.sin(t)
       local.applyQuaternion(crossSection).add(beltPoint)
     }
     cloth.setXYZ(i,local.x,local.y,local.z)
   }
   cloth.needsUpdate=true
 }
 tailoredCollar(body)
 portrait(head,skin,hair,navy)
 // The source cap is authored and shaded in Blender. Keep its attachment
 // and scale the same as the original headgear so movement stays unchanged.
 const cap=group(head);cap.scale.set(.964,.82,.964);blenderCap(cap)
 const details=gloveDetails(),fitLeg=tournamentTwill(hips,tan)
 let limbs=[-1,1].map(s=>{
 const shoe=footwear(root,white,teal,navy),fit=fitLeg(s)
 const hand=grasp(root,s,s<0?white:skin,details)
 const reach=limb(root,skin,[[.43,.05,.05],[.49,.065,.065],[.64,.060,.059],[.76,.056,.054],[.88,.050,.049],[.96,.047,.047],[1,.047,.046],[1.12,.052,.050],[1.25,.053,.052],[1.45,.048,.046],[1.58,.043,.041],[1.70,.038,.036],[1.83,.032,.032],[1.95,.029,.029],[1.985,.027,.027],[2.012,.019,.019],[2.025,.001,.001]],false,null,hand)
 const sleeve=tailoredSleeve(body,polo,torso,s,shirt)
 return {s,shoe,fit,reach,sleeve,hand}
 })
 const club=equipment(root)
 const {shaft,iron}=club
 const pose=swingMotion({root,hips,body,head,drape,club,limbs,polo,addressFor})
return {root,pose,iron,shaft,limbs}
}
