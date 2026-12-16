import * as T from './three.module.js'

// A silhouette for each individual folded spray. The UV runs up the
// twig, with the two edges mapped to the tips of the lateral shoots.
export function sprayMap(pine){
 const sheet=document.createElement('canvas')
 sheet.width=sheet.height=256
 const c=sheet.getContext('2d')
 let seed=pine?937:407
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 c.translate(128,256);c.scale(1,-1)
 c.lineCap='round'
 function stem(x,y,X,Y,w){
   c.beginPath();c.moveTo(x,y);c.lineTo(X,Y)
   c.lineWidth=w;c.strokeStyle='#909090';c.stroke()
 }
 stem(0,0,0,248,6)
 for(let i=0;i<24;i++){
   const y=i*9+4,side=i%2?1:-1
   const dx=side*(.63+rand()*.49)*Math.min(114,13+y*.92,(248-y)*.95)
   const dy=17+rand()*40
   stem(0,y,dx,y+dy,2.4)
   for(let j=0;j<10;j++){
     const t=(j+rand())/10,x=dx*t,v=y+dy*t
     const a=Math.atan2(dy,dx)+(j%2?1:-1)*(.51+rand()*.74)
     const len=12+rand()*22
     const X=x+len*Math.cos(a),Y=v+len*Math.sin(a)
     stem(x,v,X,Y,1.55)
     for(let k=0;k<(pine?9:4);k++){
       const f=rand()
       const value=Math.min(255,55+rand()*115+f*34+t*49)
       c.fillStyle='rgb('+value+','+value+','+value+')'
       c.beginPath()
       c.ellipse(x+(X-x)*f,v+(Y-v)*f,pine?12:6+rand()*5,pine?1.1:2.7+rand()*1.6,a+(rand()-.5)*2,0,Math.PI*2)
       c.fill()
     }
   }
 }
 // Keep lobes of irregular length, leaving narrow slits of light
 // between the fronds even when the map is filtered at distance.
 const pixels=c.getImageData(0,0,256,256)
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   const i=4*(y*256+x)
   const u=(x-128)/128,v=(y-128)/128
   const angle=Math.atan2(v,u)
   const edge=.77+.095*Math.sin(19*angle)+.094*Math.cos(39*angle)+.07*Math.sin(10*angle)
   const dist=Math.abs(u)+Math.abs(v)*.77
   if((dist>edge&&Math.abs(u)>.035)||Math.abs(v)>.965||Math.abs(u)>.96)pixels.data[i+3]=0
 }
 c.putImageData(pixels,0,0)
 const tex=new T.CanvasTexture(sheet)
 return tex
}
