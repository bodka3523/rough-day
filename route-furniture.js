import {broadcastPoint} from './parity-broadcast.js'
import {grandstand} from './asset-grandstands--stands.js'
import {routedPatrons as spectators} from './gallery-patrons.js'
import {links} from './asset-props--links.js'
import {art} from './course-art.js'
import * as T from './three.module.js'
import {hole as hole} from './holes.js'
import {groundHeight as y,waterEdge,greenRatio,bunkerRatio,fairEdge,targetFor} from './routing.js'

// Small mesh batches dress the tee and the distant green.
// Their seed and local coordinates never feed back into shot or lie logic.
export function grounds(scene,atlas,sun){
 let seed=4171+hole.number*761
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const boxes=[],balls=[],buds=[],slats=[]
 const cedar=0x926444,cream=0xf2ebd6,brass=0xc49b56,forest=0x12483d,iron=0x243337
 const p=new T.Object3D()
 function put(rows,x,h,z,w,t,l,color,yaw=0,pitch=0){
   p.position.set(x,h,z);p.rotation.set(pitch,yaw,0,'YXZ')
   p.scale.set(w,t,l);p.updateMatrix();rows.push([p.matrix.clone(),new T.Color(color)])
 }
 function bar(a,b,w,color){
   const axis=b.clone().sub(a)
   p.position.lerpVectors(a,b,.5)
   p.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.clone().normalize())
   p.scale.set(w,axis.length(),w);p.updateMatrix()
   slats.push([p.matrix.clone(),new T.Color(color)])
 }
 function ink(x,z,w,d,angle=0,strength=.6){
   strength*=art.ink
   atlas.save();atlas.translate(x,z);atlas.rotate(-angle);atlas.scale(w,d)
   const g=atlas.createRadialGradient(0,0,0,0,0,1)
   g.addColorStop(0,'rgba(0,0,0,'+strength+')');g.addColorStop(.68,'rgba(0,0,0,'+strength*.72+')')
   g.addColorStop(1,'rgba(0,0,0,0)')
   atlas.fillStyle=g;atlas.fillRect(-1,-1,2,2);atlas.restore()
 }
 // Folded leaves and flower drifts share a single indexed-by-position
 // triangle batch, avoiding alpha cards, view-facing plants and extra passes.
 const leaves=[],tones=[]
 const leaf=(a,b,c,color,shade=1)=>{
   const rgb=new T.Color(color).multiplyScalar(shade)
   leaves.push(...a,...b,...c)
   for(const f of [.65,.96,1.16])tones.push(rgb.r*f,rgb.g*f,rgb.b*f)
 }
 function bed(x,z,width,angle,big){
   const rose=new T.Color([0xf3bb91,0xd8ae6e,0xf4d9b4,0xd67568,0xeee1ab,0xbd5458,0xe09b86,0xefdfb7,0xcf657c,0xf07d5f,0xf4d8aa,0xda4254,0xe84766,0xf5db95,0xed9b86,0xfcf7df,0,0xc83154][hole.number-1]).lerp(new T.Color(0xb49e7b),1-art.bloom)
   const teeBed=Math.abs(z-hole.yards)<20
   ink(x,z,width*.72,1.12,angle,.86)
   for(let j=0;j<width*3;j++){
     const t=(j/(width*3)-.5)*width,u=x+Math.cos(angle)*t+rand()*.32,v=z-Math.sin(angle)*t+rand()*.47
     const a=(.32+rand()*.21)*big*(.77+.27*Math.cos(4*t/width)),H=y(u,v)
     if(teeBed)put(balls,u,H+.12*a,v,a*.78,.37*a,a*.75,0x253e23)
     else put(balls,u,H+.32*a,v,a*.98,.69*a,a*.97,0x203f25)
     const bloom=rand()>.32
     for(let k=0;k<175;k++){
       const theta=k*2.4,d=Math.sqrt(rand()),dx=Math.sin(theta),dz=Math.cos(theta)
       const X=u+dx*d*a*1.15,Y=H+a*(.2+Math.sqrt(1-d*d)*(.77+.33*rand())),Z=v+dz*d*a*1.15
       const w=a*(.115+.085*rand()),h=w*(1.01+rand()*1.7)
       if(teeBed){
         // Young foliage curves over the crown instead of a flat, spiked disk.
         const b=Y-.085*a,key=[0x608137,0x527342,0x8da743,0x436b35,0x487837][k%5]
         const start=[X-.75*h*dx,b-.91*h,Z-.75*h*dz],end=[X+h*dx,b+.28*h,Z+h*dz]
         leaf(start,[X+.67*w*dz,b,Z-.67*w*dx],end,key,.88)
         leaf(start,end,[X-.67*w*dz,b,Z+.67*w*dx],key,1.17)
       }else leaf([X-dx*w,Y-h,Z-dz*w],[X+w*dz,Y,Z-w*dx],[X+h*dx,Y+w,Z+h*dz],[0x396b2b,0x477637,0x7b9139,0x2c5727,0x254c28][k%5])
       if(bloom&&k%6===0){
         const col=rand()<.16?cream:rose
         // Keep the planting asymmetric without reseeding subsequent beds.
         if(hole.number===15&&x<0&&z>hole.yards-25)continue
         for(let m=0;m<5;m++){
           const b=m*1.256,r=w*(.6+.2*art.bloom)*(teeBed?1.15:1)
           if(teeBed){
             // Mottled corollas with a bright rim, set into each leafy dome.
             const l=Y-.018*a
             const p=[X+r*Math.cos(b),l+r*.65,Z+r*Math.sin(b)],q=[X+r*Math.cos(b+1.22),l+r*.56,Z+r*Math.sin(b+1.22)]
             const tip=[X+r*1.41*Math.cos(b+.62),l+r*.72,Z+r*1.41*Math.sin(b+.62)]
             leaf([X,l,Z],q,p,col,1.46);leaf(q,tip,p,col,1.68)
           }else leaf([X,Y+w,Z],[X+r*Math.cos(b),Y+r*1.6,Z+r*Math.sin(b)],[X+r*Math.cos(b+1.38),Y+r*1.31,Z+r*Math.sin(b+1.38)],col,1.08)
         }
       }
     }
   }
 }
 function grassClump(x,z,w){
   const H=y(x,z)
   ink(x,z,w*1.28,w*.91,0,.8)
   for(let j=0;j<94;j++){
     const a=j*2.4,u=Math.cos(a),v=Math.sin(a),l=w*(.22+.76*rand()),h=(w-l*.58)*(.75+rand()*.67)
     const root=[x+u*l*.31,H-.056,z+v*l*.31], tip=[x+u*l,H+h,z+v*l]
     const mid=[x+u*l*.63+v*.05,H+h*.82,z+v*l*.63-u*.05],mid2=[x+u*l*.64,H+h*.65,z+v*l*.64]
     const c=[0x7b883b,0x909f54,0x4e682b,0xc3bb73,0x748340][j%5]
     if(Math.abs(z-hole.yards)<18){
       // Narrow native bunchgrass at the tee, not the rough shader or lie.
       const r=w*(.012+.014*(j%7)/7),b=w*.107
       const m=[x+u*l*.55+v*b,H+h*.75,z+v*l*.55-u*b]
       const L=[m[0]+v*r,m[1],m[2]-u*r],R=[m[0]-v*r,m[1],m[2]+u*r]
       const tone=[0x849749,0x96a65f,0x637d3a,0xb1ae65,0x809345][j%5]
       leaf(root,L,R,tone,.75)
       leaf(R,L,[tip[0],H+h*(.71+.28*(j%5)/4),tip[2]],tone,1.19)
     }else{leaf(root,mid,mid2,c);leaf(mid2,mid,tip,c)}
   }
 }
 // Curved trunks with segmented crowns of arching, split pinnae.
 function palmetto(x,z,H){
   if(!clear(x,z))return
   const yaw=rand()*6.28,dx=Math.cos(yaw)*H*.105,dz=Math.sin(yaw)*H*.105
   const root=y(x,z),crown=new T.Vector3(x+dx,root+H,z+dz)
   let prev=new T.Vector3(x,root-.08,z)
   for(let j=1;j<=22;j++){
     const f=j/22,next=new T.Vector3(x+dx*f*f,root+H*f,z+dz*f*f)
     bar(prev,next,(.036-.011*f)*H,j%3?0x83654d:0x69503d)
     prev=next
   }
   const X=crown.x,Y=crown.y,Z=crown.z
   for(let k=0;k<25;k++){
     const a=k*2.4+rand()*.22,ux=Math.cos(a),uz=Math.sin(a),lift=k/24
     const len=(.38+.1*rand())*H*(1-.47*lift**4),rise=H*(.09+.48*lift),fall=H*(.38-.14*lift)
     const c=[0x566f2c,0x344d24,0x65812c,0x405e2c,0x7b9033][k%5]
     const pt=(t,q=0,drop=0)=>[X+ux*len*t+uz*q,Y+rise*t-fall*t*t-drop,Z+uz*len*t-ux*q]
     for(let j=0;j<18;j++){
       const t=j/18,b=(j+1)/18,w=H*.065*Math.sin(Math.PI*b)**.65
       for(const s of [-1,1]){
         leaf(pt(t),pt(b),pt(b,s*H*.009),c)
         leaf(pt(t),pt(b+.07,w*s*(.83+.26*rand()),w*.68),pt(b+.01),c,.69+.48*lift)
       }
     }
   }
   const sx=X-H*sun.x/sun.y,sz=Z-H*sun.z/sun.y
   ink(x,z,.76,.7);ink(sx,sz,H*.34,H*.33,0,.88)
   atlas.save()
   atlas.strokeStyle='rgba(0,0,0,.65)';atlas.lineWidth=.23
   atlas.beginPath();atlas.moveTo(x,z);atlas.lineTo(sx,sz);atlas.stroke()
   for(let i=0;i<13;i++){
     const a=i*2.4
     ink(sx+Math.cos(a)*H*.21,sz+Math.sin(a)*H*.21,H*.23,H*.043,-a,.61)
   }
   atlas.restore()
   grassClump(x,z,.76)
 }
 function rope(point,count){
   let previous
   for(let k=0;k<count;k++){
     const [x,z]=point(k),h=y(x,z)
     if(waterEdge(x,z)<1.3||bunkerRatio(x,z)<1.13||fairEdge(x,z)<2){previous=null;continue}
     put(boxes,x,h+.375,z,.068,.81,.068,forest)
     put(boxes,x,h+.797,z,.077,.05,.077,brass)
     const top=new T.Vector3(x,h+.742,z)
     if(previous){
       let a=previous
       for(let i=1;i<=6;i++){
         const b=previous.clone().lerp(top,i/6);b.y-=.13*Math.sin(Math.PI*i/6)
         bar(a,b,.019,cream)
         a=b
       }
     }
     previous=top
     ink(x-.36,z-.12,.62,.12,-.32)
   }
 }
 const Z=hole.yards,[tx,tz]=targetFor({x:0,z:Z},245)
 const heading=Math.atan2(tx,Z-tz)
 const tee=(u,t)=>[u*Math.cos(heading)+t*Math.sin(heading),Z-t*Math.cos(heading)+u*Math.sin(heading)]
 const clear=(x,z)=>waterEdge(x,z)>2.5&&bunkerRatio(x,z)>1.2&&greenRatio(x,z)>1.25&&fairEdge(x,z)>2
 for(const sign of [-1,1]){
   rope(k=>tee(sign*(6.8+.36*k+.29*k*k),2+k*3),6)
   const [x,z]=tee((sign<0?8.25:6.2)*sign,12.5)
   if(clear(x,z)){
     if(sign>0||[10,12,15].includes(hole.number))bed(x,z,3.1+.7*Math.sin(hole.number),-heading-sign*.86,.85)
     else for(let j=0;j<11;j++)grassClump(x+j*.38-.74+rand()*.31,z-.22*j+.62*rand(),.21+.46*rand())
   }
 }
 const planting={
   1:[[-11,35,7]],2:[],3:[[12,24,6.3],[16,29,8]],
   4:[[-13,31,7.3]],5:[[12,38,7]],6:[],7:[[13,29,7]],8:[[-10,32,6.8]],9:[[14,36,7.6]],
   10:[[-13,29,6.2]],11:[[13,46,8]],12:[[10,28,8],[12,31,6]],13:[[-5.9,14,4.7],[-16,50,6.2],[12,37,7]],
   14:[[-12,32,7.4]],15:[[12,25,7.3],[14,24,5.5]],16:[[-9,29,7.6],[-11,31,5.1]],18:[[-13,33,8.3],[-16,34,6.2],[-9,39,6.8]]
 }
 for(const [u,t,H] of planting[hole.number])palmetto(...tee(u,t),H)
 for(const [u,v] of hole.groves.slice(0,6))if(![2,5,6,8,10,15].includes(hole.number))palmetto(u*.81,v,6.5+rand()*3)
 // Shaded bunch-grass seams at the bank, with breaks over the play line.
 for(const polygon of hole.water)polygon.forEach(([x,z],i)=>{
   if(i%3!==hole.number%3||greenRatio(x,z)<1.55||fairEdge(x,z)<3)return
   for(let j=0;j<9;j++){
     const a=x+rand()*5-2.5,b=z+rand()*4-2
     if(waterEdge(a,b)>.64&&waterEdge(a,b)<2.75)grassClump(a,b,.29+rand()*.54)
   }
 })
 // A dark green scoreboard with a separate gilded par line. Nominal
 // yardage stays on the inlaid plaque; this marks the hole from afar.
 const [x,z]=tee(4.25,17)
 if(clear(x,z)){
   const base=y(x,z),yaw=-heading-.37
   const panel=document.createElement('canvas');panel.width=512;panel.height=384
   const c=panel.getContext('2d')
   c.fillStyle='#0d3c34';c.fillRect(0,0,512,384);c.strokeStyle='#b99b60';c.lineWidth=2;c.strokeRect(13,13,486,358)
   c.textAlign='center';c.fillStyle='#fff6dc';c.font='182px Georgia,serif';c.fillText(hole.number,256,175)
   c.fillStyle='#e6c282';c.fillRect(178,201,156,3)
   c.font='italic 50px Georgia,serif';c.fillStyle='#fff6dc';c.fillText(hole.title,256,264,453)
   c.fillStyle='#ebca8b';c.font='bold 34px Georgia,serif';c.fillText('PAR '+hole.par+'   •   '+hole.yards+' YD',256,334)
   const texture=new T.CanvasTexture(panel);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
   const sign=new T.Mesh(new T.PlaneGeometry(1.93,1.4475),new T.MeshBasicMaterial({map:texture}))
   sign.rotation.y=yaw;sign.position.set(x+.057*Math.sin(yaw),base+1.18,z+.057*Math.cos(yaw));scene.add(sign)
   links(scene,'Yardage board',[[x,base,z,yaw]])
   ink(x-.85,z-.37,1.55,.82,yaw)
 }
 // A sideline rest bench with wooden seat slats and iron runners.
 const [bx,bz]=tee(-10.55,15)
 if(hole.number===15&&clear(bx,bz)){
   const angle=.85-heading,H=y(bx,bz)
   const part=(u,h,v,a,b,d,col)=>put(boxes,bx+u*Math.cos(angle)+v*Math.sin(angle),H+h,bz-u*Math.sin(angle)+v*Math.cos(angle),a,b,d,col,angle)
   for(const u of [-.82,.82]){
     part(u,.17,.2,.08,.57,.09,iron);part(u,.42,-.23,.08,1.15,.08,iron)
     part(u,.39,0,.08,.08,.64,iron)
   }
   for(let k=0;k<4;k++)part(0,.46,k*.15-.2,2.23,.066,.128,cedar)
   for(let k=0;k<3;k++)part(0,.62+k*.14,-.185,2.23,.118,.065,cedar)
   ink(bx-.3,bz,1.55,.78,angle)
 }
 // Keep dry plateaus beyond the back fringe clear for low viewing tents.
 const [px,pz]=[
    [23,-27],[-26,-24],[17,-30],[24,-24],[16,-32],[25,-27],[-19,-30],[22,-25],[-25,-32],
    [-13,-28],[25,-28],[-8,-27],[17,-23],[-16,-30],
    [18,-28],[-19,-24],null,[6,-25]
 ][hole.number-1]
 const yaw=Math.atan2(-px,-pz)
 const deck=(u,v)=>[px+u*Math.cos(yaw)+v*Math.sin(yaw),pz-u*Math.sin(yaw)+v*Math.cos(yaw)]
 const bays=2
 const width=bays*4.9
 const corners=[deck(-width/2,2.4),deck(width/2,2.4),deck(-width/2,-2.4),deck(width/2,-2.4)]
 const dry=clear(px,pz)&&corners.every(q=>clear(...q))
 // A clear backdrop for the pin at the elbow, cove and home lodge.
 if(dry&&![1,2,4,6,7,8,9,10,13,18].includes(hole.number)){
   const H=Math.max(y(px,pz),...corners.map(q=>y(...q)))+.46
   const part=(u,h,v,a,b,d,col)=>{const [x,z]=deck(u,v);put(boxes,x,H+h,z,a,b,d,col,yaw)}
   part(0,-.12,0,width,.26,4.7,cedar)
   part(0,-.97,0,width,1.67,4.55,forest)
   part(0,.38,2.28,width,.85,.09,forest);part(0,.85,2.28,width,.085,.14,cream)
   ink(px-1.8,pz-.6,width*.73,4.7,yaw,.93)
   const roofs=[],guests=[]
   part(0,.765,2.334,width,.032,.028,brass)
   for(let i=0;i<=8;i++)part((i/8-.5)*(width-.13),.388,2.342,.054,.81,.036,0x2c6050)
   for(let i=0;i<bays;i++){
     const mid=4.9*(i-(bays-1)/2),[x,z]=deck(mid,0)
     roofs.push([x,H,z,yaw])
     for(let j=0;j<6;j++){
       const u=mid-1.95+j*.77,v=1.4-.7*rand(),H2=1.41+.28*rand()
       // Keep exactly three random samples per visitor so flower beds and
       // distant background details stay in the same positions as before.
       const shirt=[0x8cb2bc,0x92372c,0x194360,0xc8b886,0xe1d6c4,0x336b65][Math.floor(rand()*6)]
       guests.push({u,v,h:.01,k:.88,seat:false,shirt,skin:[0x805540,0xc38c6e,0xe5b78f,0xad654c][(j+i)%4],
         scale:H2/1.58,size:H2/1.58,wide:.92+.04*(j%4),cap:j%3?(j===1?forest:cream):0,
         hair:[0x342829,0x90614a,0x433332,0xa5a199][j%4],mane:j===3,stripe:j===1?cream:0,
         trouser:j%2?0x334247:0xd8c2a3,shoes:cream,glasses:j%3===1,pose:(j+i)%5,
         angle:-.038*u,turn:.21*Math.sin(j*5+i),lean:.033})
     }
     const [a,b]=deck(mid,2.9)
     bed(a,b,4.4,yaw,1.28)
   }
   links(scene,'Hospitality bay',roofs)
   spectators(scene,guests,px,H,pz,yaw)
   rope(i=>deck((i-4)*3,4+.06*(i-4)**2),9)
 }
 // Tournament gallery facing the intended line. One bank of bleachers,
 // rather than a wall around the player. The water side is left open.
 const side=({1:-1,2:1,3:1,4:-1,5:1,6:-1,7:1,8:-1,9:-1,10:1,11:1,12:-1,13:1,14:1,15:-1,16:1,18:1})[hole.number]
 const closing=hole.number>=16
 const grandstands=[]
 function stand(cx,cz,yaw,seats,rows,covered){
   const width=seats*.73+.35
   const at=(u,v)=>[cx+u*Math.cos(yaw)+v*Math.sin(yaw),cz-u*Math.sin(yaw)+v*Math.cos(yaw)]
   const checks=[at(0,0),...[-1,1].flatMap(s=>[-1,1].map(t=>at(s*width*.5,t*rows*.54)))]
   if(!checks.every(q=>clear(...q)))return
   grandstands.push([cx,cz,yaw,width*.5+1.2,rows*.54+1])
   const H=Math.max(...checks.map(q=>y(...q)))+.27
   const front=rows*.53
   const linen=[0xfffbee,0x73a5c8,0xcd6950,0x584350,0x97bdb2,0xd6b675,0xe6554f,0x2a4770,0x286b58,0xe9ece2,0x739690,0x304569,0xf2be67,0xe9ddc1]
   const skins=[0xbf7551,0xd69d73,0xf5c99f,0xa9674c,0x77452e]
   const caps=[0xfcf5de,0x132f37,0xe2d5bc,0x1a384d,0xc73d30]
   const patrons=[]
   let state=hole.number*157+seats*185+rows*7
   const r=()=> (state=state*16807%2147483647)/2147483647
   const choose=arr=>arr[Math.floor(r()*arr.length)]
   put(boxes,cx,H-1,cz,width,2,rows*1.06,forest,yaw)
   for(let j=0;j<rows;j++){
     const h=j*.47,v=front-.53-j*1.06
     for(let i=0;i<seats;i++){
       if(i===Math.floor(seats*.49)||r()<.053)continue
       const u=(i-(seats-1)*.5)*.73+.085*(r()-.5)
       const seat=j===0?r()<.44:r()<.26
       const shirt=choose(linen),skin=choose(skins)
       const scale=.88+r()*.24,size=seat?1:.895+r()*.214
       const cap=r()<.65?choose(caps):0
       patrons.push({u,v:v+(seat?-.18:.15)+r()*.046,h:h+.016,k:seat?.515:.88,
         scale,size,wide:.86+r()*.31,seat,skin,shirt,cap,
         shade:covered?.79-.22*j/(rows-1)+.12*Math.pow(2*u/width,4):1,
         hair:choose([0x30241c,0x573923,0x977046,0x201c1a,0x4c3226,0x9a9182]),
         stripe:r()<.31?choose([0xe6e7d5,0x1c4651,0xf6eddb]):0,
         trouser:choose([0x354557,0xd8c2a3,0x606f64,0xe8dfc9,0x343634]),
         shoes:choose([0xfcf3d9,0x212c35,0xd6d6ce]),
         mane:!cap&&r()<.52,glasses:r()<.26,pose:Math.floor(5*r()),
         angle:(r()-.5)*.85-.026*u,turn:(r()-.5)*1.14,lean:.013+r()*.073})
     }
   }
   spectators(scene,patrons,cx,H,cz,yaw)
   grandstand(scene,{cx,base:H,cz,yaw,width,rows,covered,seats})
   const roof=rows*.47+1.99
   ink(cx,cz,width*.72,rows*.88,yaw,.95)
   if(covered)ink(cx-roof*sun.x/sun.y,cz-roof*sun.z/sun.y,width*.73,rows*.91,yaw,.82)
 }
 // Put the tee galleries where the player can see them, not behind the
 // board/minimap. A quiet open stand keeps the narrow holes distinct.
 const teeGallery={
   1:[-13,25,14,3],2:[15,36,10,2],3:[12,27,10,2],4:[-16,34,12,2],
   5:[13,27,12,2],6:[-14,33,10,2],7:[15,28,10,2],8:[-13,32,13,2],9:[-14,27,16,3],
   10:[-14,26,12,2],11:[-14,26,12,2],12:[-16,33,12,2],
   13:[8,35,12,2],14:[-14,26,12,2],15:[-11,20,10,2]
 }[hole.number]||[side*14,36,23,5]
 const [gu,gt,gs,gr]=teeGallery
 stand(...tee(gu,gt),-heading-Math.sign(gu)*.67,gs,gr,closing)
 // Finishing galleries face the pin from distinct dry shoulders. The
 // covered feature galleries are 10 and 13; leave 12/14/15 low and open.
 const banks={
   1:[-14,-31,16,3,true],2:[29,-18,12,2,false],3:[-24,-16,14,3,false],
   4:[-15,-29,14,3,false],5:[-26,-12,12,2,false],6:[9,-31,12,2,false],
   7:[29,-14,12,3,false],8:[-14,-29,14,3,false],9:[21,-28,22,4,true],
   10:[-13,-28,14,3,true],11:[-41,6,16,3,false],12:[15,-26,12,3,false],
   13:[-14,-23,16,3,true],14:[5,-28,16,3,false],15:[-10,-30,16,3,false],
   16:[-38,0,28,6,true],18:[31,-14,28,6,true]
 }
 const [gx,gz,gsz,grw,shelter]=banks[hole.number]
 stand(gx,gz,Math.atan2(-gx,-gz),gsz,grw,shelter)
 broadcastPoint(scene,ink)
 // Revetments only on selected bank sections, with openings left for reeds.
 for(const polygon of hole.water)polygon.forEach(([x,z],i)=>{
   const [a,b]=polygon[(i+1)%polygon.length],len=Math.hypot(a-x,b-z)
   if(len<5||Math.hypot((x+a)/2,(z+b)/2)>60&&i%5!==0||i%4===1)return
   const A=Math.atan2(z-b,a-x),n=Math.ceil(len/2)
   for(let j=0;j<n;j++){
     const u=x+(a-x)*(j+.5)/n,v=z+(b-z)*(j+.5)/n
     const t=rand()>.5?0x967158:0x886850
     put(boxes,u,-.83,v,len/n+.025,.53,.13,t,A);put(boxes,u,-.546,v,len/n+.035,.068,.184,0xb89a75,A)
     put(boxes,x+(a-x)*j/n,-.825,z+(b-z)*j/n,.214,.81,.224,0x70503f,A)
   }
 })
 const blades=new T.BufferGeometry()
 blades.setAttribute('position',new T.Float32BufferAttribute(leaves,3))
 blades.setAttribute('color',new T.Float32BufferAttribute(tones,3))
 blades.computeVertexNormals()
 const nursery=new T.Mesh(blades,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 nursery.name='Palmettos, muhly and azaleas'
 scene.add(nursery)
 for(const [rows,geo] of [[boxes,new T.BoxGeometry()],[slats,new T.CylinderGeometry(.5,.5,1,5)],[buds,new T.IcosahedronGeometry(1,0)],[balls,new T.IcosahedronGeometry(1,1)]]){
   if(!rows.length)continue
   const mesh=new T.InstancedMesh(geo,new T.MeshStandardMaterial({roughness:.91}),rows.length)
   rows.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
   scene.add(mesh)
 }
 return (x,z,height=0)=>grandstands.some(([u,v,a,w,d])=>Math.abs((x-u)*Math.cos(a)-(z-v)*Math.sin(a))<w+height*.18&&Math.abs((x-u)*Math.sin(a)+(z-v)*Math.cos(a))<d+height*.18)||dry&&Math.abs((x-px)*Math.cos(yaw)-(z-pz)*Math.sin(yaw))<width/2+2&&Math.abs((x-px)*Math.sin(yaw)+(z-pz)*Math.cos(yaw))<5.7
}

// One opaque, indexed batch per stand. Only the near batch carries faces,
// stitched hems and finger-length details; the far batch keeps the pose.
// Both are made once. No per-person meshes, animation loops or textures.
