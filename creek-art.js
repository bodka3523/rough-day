// Art direction only. No routing, height, rules, wind or collision changes.
// Green nap, fairway stripe amplitude, bank strength, woodland character.
// Each entry starts from the hole's existing art palette, not a global recolor.
const finish=[
 [.56,.83,.68,'pine'],[.61,.92,.80,'open'],[.48,.86,.72,'marsh'],
 [.43,.75,1.0,'creek'],[.60,.85,.86,'marsh'],[.57,.86,.52,'open'],
 [.52,.78,.86,'marsh'],[.52,.78,0,'pine'],[.53,.80,.78,'creek'],
 [.64,.86,.72,'pine'],[.52,.90,.72,'open'],[.55,.83,.80,'pine'],
 [.62,.91,.89,'marsh'],[.52,.85,.80,'marsh'],[.61,.88,.66,'pine'],
 [.56,.90,.90,'marsh'],[.84,1,0,'island'],[.59,.86,.85,'open']
]
const feature={
  4:{creek:[[-24,7,9],[22,38,21],[2,155,18],[-26,232,23]],clear:[[-28,202,18],[-19,44,16]],
    shelf:[-28,126,17,58],view:[-28,126,8],tip:'Drive left of the long bunker. Cross the creek on approach.',hero:[[-56,166,14],[-53,132,14],[26,154,12]]},
  9:{creek:[[-36,19,44],[-7,108,34],[34,276,40],[20,460,39]],clear:[[3,128,30],[0,236,28]],
    shelf:[-14,307,23,71],view:[-16,310,8],tip:'Drive left of the lake. Carry the creek on your second shot.',hero:[[-43,283,22],[31,242,14],[-43,239,12]]}
}
export function artPilot(n){
 const row=finish[n-1]
 if(!row)return
 const [green,mow,bank,kind]=row
 return {seed:19241+n*617,green,mow,bank,kind,creek:[],clear:[],hero:[],...feature[n]}
}
export function directShortCut(profile,x,z){
 return `
    // Tonal mowing variation, confined to the existing safe fairway mask.
    // A broad shelf is readable from a low tee but never becomes an aim stripe.
    vec2 toShelf=(p-vec2(${x.toFixed(2)},${z.toFixed(2)}))/vec2(${profile.shelf?.[2]??20}.,${profile.shelf?.[3]??54}.);
    float shelf=exp(-dot(toShelf,toShelf))*(1.-smoothstep(.0,.6,seam));
    float shelfDry=smoothstep(.4,4.,borders.w)*smoothstep(1.01,1.09,borders.y);
    fair*=1.+${profile.shelf?'.155':'.057'}*shelf*shelfDry*(.82+.35*clump.g);
 `
}
export function edgeDressing(kind){
 // Irregularly stagger the pine-litter beds around the exact staked line.
 // The phase lengths differ so no two sides form parallel decorative strips.
 return `
   float ecology=3.55*sin(.033*p.y+.139*p.x)+2.8*cos(.061*p.y-.105*p.x)+
     2.35*region.g+1.42*patchy;
   float habitat=smoothstep(-5.,12.,limitDistance+ecology);
   float openNeedles=smoothstep(-.15,.38,.65*region.b+.81*spread.r+
     .46*patchy+.34*sin(.061*p.y+.076*p.x));
   float woodMix=habitat*(.28+.57*openNeedles);
   vec3 hammock=mix(vec3(.080,.151,.061),${kind==='marsh'?'vec3(.155,.146,.069)':kind==='open'?'vec3(.169,.150,.085)':'vec3(.188,.133,.060)'},openNeedles);
   hammock*=grass+.19*clump.g+.14*rolling+.11*fleck;
   diffuseColor.rgb=mix(diffuseColor.rgb,hammock,woodMix*bankDry);
 `
}
export function signedBanks(bank){
 return `
   // Wet peat, a broken tawny shelf and then grass: the sand mask wins
   // at actual bunkers. No second wider shore that looks like a hazard.
   float wetBank=1.-smoothstep(.3,1.55,shore);
   float sedgeBank=smoothstep(.22,.76,shore)*(1.-smoothstep(1.62,3.42,shore+
      .59*region.g+.23*spread.b));
   float bankBreak=smoothstep(-.25,.35,.52+region.b+.48*clump.r+.47*patchy);
   float deltaCreek=${bank.toFixed(3)};
   vec3 peaty=mix(vec3(.085,.068,.042),vec3(.222,.166,.107),smoothstep(.02,1.2,shore));
   peaty*=1.+.51*fleck+.34*rolling;
   diffuseColor.rgb=mix(diffuseColor.rgb,peaty,wetBank*(.48+.35*bankBreak)*deltaCreek);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.225,.258,.098)*(grass+.34*clump.g+.17*fleck),
      sedgeBank*bankBreak*.62*deltaCreek*smoothstep(1.01,1.10,borders.y));
 `
}
