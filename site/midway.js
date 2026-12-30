// Luna Park, Deno's and the boardwalk between them. Positions are traced from
// the city's 2024 aerial photo and OpenStreetMap, in plan model metres. Both
// the street model and the pixel city read these lists.
// Track heights are above the ground: scanned for the Thunderbolt, estimated for the others.
const b=(x,y)=>[23563.3+x/6,9066.7-y/6],c=(x,y)=>[23723.3+x/6,9091.7-y/6],a=(x,y)=>[23380+x/6,9066.7-y/6];
const trace=(f,s)=>s.trim().split(/\s+/).map(q=>{const [x,y,z]=q.split(',').map(Number);return [...f(x,y),z]});
const here=s=>s.trim().split(/\s+/).map(q=>q.split(',').map(Number));
const loop=[];
for(let i=0;i<=12;i++){const q=i*Math.PI/6;loop.push([23533.4-i*.16,8917+13*Math.sin(q)-(i<6?1.4:-1.4)*Math.cos(q/2)**8,16.6-13.6*Math.cos(q)])}
export const COASTERS=[
 {n:'Thunderbolt',rail:0xf0682c,post:0xf1efe6,v:13,gauge:.62,cars:3,car:0xf4b92c,at:[23536,8872],h:35,note:'Opened in 2014, with a 90-degree drop. Luna Park says it has 2,233 feet of track.',
  pts:[...here('23538.4,8880,1.2 23538.5,8883,3 23538.5,8884,12 23538.5,8884,24 23538.5,8884.4,33 23538.3,8886.4,35.4 23538,8888.6,33 23537.6,8889.2,22 23536.8,8890,9 23535,8895,2 23533.7,8906,1.9'),...loop,
   ...here('23531.4,8932,3 23531.4,8943,9 23530,8954,18 23526,8962,23.5 23523,8966,24.4 23519,8973,20 23516.5,8979,12 23516,8990,4 23517,9004,4.5 23518.6,9017,12.5 23519,9027,18.4 23517,9035,17.4 23514,9045,10 23508,9060,4 23506,9073,9 23509,9083,15.6 23512,9094,18.4 23509,9101,16 23505,9109,12.5 23501,9106,11 23500,9096,8 23504,9083,4 23512,9068,3.5 23519,9056,8 23523,9041,6 23521,9026,4 23522,9009,6.4 23524,8992,7.4 23522,8982,5 23517,8974,4 23520,8960,3 23523,8942,4.2 23526,8920,3 23529,8896,2.6 23530,8878,2 23532,8862,1.4 23536,8858,1.2 23540,8862,1.2 23540,8872,1.2')]},
 {n:'Soarin’ Eagle',rail:0xd13f38,post:0x3a5fa6,v:9,gauge:.6,cars:4,car:0x3f74c9,at:[23666,8940],h:20,note:'Riders fly face down. Luna Park gives 1,293 feet of track and speeds up to 41 miles an hour.',
  pts:trace(b,'672,790,2 673,850,2 684,880,3 670,906,4.5 648,900,6 642,880,7.5 656,862,9 680,868,10.5 684,890,12 668,908,13.5 648,900,15 642,878,16.5 654,862,18 662,850,19 645,800,19 640,700,16.5 634,625,15 612,612,14.6 603,640,14 600,840,12.5 580,862,12.5 560,840,12 557,630,10.5 578,608,10.6 597,635,10 606,835,8 622,860,8.4 638,835,7.6 640,635,6 620,612,6.2 603,640,5 585,840,3.4 566,852,4 557,820,3.5 557,650,2.4 590,612,3.4 640,640,2.4 668,720,2')},
 {n:'Steeplechase',rail:0xf0ede0,post:0xf6f3e8,v:10,gauge:.5,cars:4,car:0x9a5b34,at:[23722,8944],h:12,note:'The seats are horses. Luna Park gives 1,476 feet of track and 40 miles an hour in under two seconds.',
  pts:trace(b,'940,868,1.5 905,850,1.8 902,740,3 903,640,7 925,604,10 960,597,11.4 1000,620,12 1006,700,9 985,785,5.5 935,830,8 905,780,10 925,705,11.4 982,655,12.4 984,624,10.6 935,612,8 911,655,6 915,730,3.5 958,785,4.6 1000,825,8 985,857,9.2 930,852,8 911,815,5.4 925,745,8 975,705,7 1000,745,4 995,825,2.4 972,866,1.5')},
 {n:'The Tickler',rail:0xc84a32,post:0xe9d9a4,v:6.5,gauge:.6,cars:1,car:0x3ea07e,spin:1,at:[23831,9055],h:14,note:'Round, four-passenger cars spin as they follow the switchbacks.',
  pts:trace(c,'612,300,1.4 640,331,1.4 692,312,2.4 693,200,8 693,104,13.4 672,87,13.6 610,90,13 604,103,12.6 640,110,12.2 672,116,11.8 674,130,11.4 640,136,11 606,141,10.6 604,155,10.2 640,160,9 672,165,9.4 674,180,8.8 640,185,7 606,190,8 604,206,7 640,211,4 672,217,6.6 674,238,5 640,246,2.4 606,254,3.4 600,274,2')},
 {n:'Circus Coaster',rail:0xd8443a,post:0xe7c25b,v:5,gauge:.45,cars:5,car:0x3a86c8,at:[23816,8952],h:6,note:'A junior coaster. Luna Park says its downhill course is more than 500 feet.',
  pts:trace(c,'589,870,2 590,790,4.6 575,754,6 540,752,6.2 524,790,4.6 522,875,2.4 538,924,3 575,926,4.6 586,895,5 560,862,4.2 531,872,3.6 532,902,2.4 562,918,1.6')},
 {n:'Phoenix',rail:0xe05a3c,post:0xf0c74b,v:10,gauge:.5,cars:7,car:0x8a2f2a,hang:1,at:[23757,9003],h:17,note:'Cars hang below the track. It opened at Deno’s in 2021.',
  pts:trace(c,'262,440,4.4 262,350,4.4 235,323,5 205,346,6 201,450,11 197,640,18.6 200,712,19.2 206,768,12 232,785,8 255,755,7 252,706,9 290,690,12 330,655,8 345,560,12 358,470,7 366,400,10.6 340,371,12 306,386,10 300,430,7 332,482,6 326,520,9 280,536,10.6 236,510,8 233,468,6 280,447,8.6 312,500,10 303,565,9 297,625,8 270,664,7 226,650,5.4 215,600,5 240,560,4.6 257,500,4.4')},
 {n:'Tony’s Express',rail:0x2f6f74,post:0x35565c,v:9,gauge:.55,cars:6,car:0xc9422f,at:[23500,8900],h:12,note:'Luna Park says it runs more than 1,200 feet at over 30 miles an hour.',
  pts:trace(a,'718,1270,2 716,1080,3 702,960,8 702,850,12 735,803,12 775,815,10 790,870,6 768,903,4.4 735,884,6.4 728,845,8.6 712,900,8 690,1000,4 645,960,5.6 632,918,8 590,915,8.4 556,960,7 570,1010,5.6 612,1100,3.4 650,1200,2.4 688,1278,4 762,1240,6 820,1215,4.4 842,1120,2.4 816,1000,5 800,900,6.4 830,860,6 850,960,3.4 862,1100,2.4 850,1240,3.4 790,1300,2.4 735,1306,2')},
 {n:'Leti’s Treasure',rail:0x2ba7b5,post:0x3c7f83,v:6,gauge:.8,cars:1,car:0x8a5a33,flume:1,at:[23495,8885],h:12,note:'A log flume with more than 1,200 feet of channel, according to Luna Park.',
  pts:trace(a,'690,1190,1.6 640,1085,3 652,960,8 670,852,12 705,827,12 745,842,11.6 766,880,11.4 758,940,11.2 750,1010,11 772,1085,10.6 800,1040,10.8 806,930,11.4 820,896,12 830,960,8 842,1080,1 862,1230,1 822,1286,1.2 782,1240,1.2 744,1290,1.2 695,1262,1.2 688,1306,1.2 648,1326,1.2 606,1290,1.2 612,1240,1.2 660,1235,1.2')},
 {n:'Sea Serpent',rail:0x49a35a,post:0x8fc77d,v:3.6,gauge:.4,cars:5,car:0x59b04c,at:[23798,8936],h:4,note:'Deno’s children’s coaster.',
  pts:trace(c,'406,900,1 424,955,2.4 446,985,3.4 472,974,3.6 492,932,3 480,886,2.2 446,878,2.4 430,898,2 444,926,1.4 470,924,1.8 474,902,1.8 452,892,1.6 425,888,1')}
];
// Catmull-Rom through the traced points, about a metre apart
export function smooth(p,step=1.25){
  const o=[],n=p.length;
  for(let i=0;i<n;i++){
    const A=p[(i+n-1)%n],B=p[i],C=p[(i+1)%n],D=p[(i+2)%n],m=Math.max(1,Math.round(Math.hypot(C[0]-B[0],C[1]-B[1],C[2]-B[2])/step));
    for(let k=0;k<m;k++){const t=k/m;o.push(B.map((v,j)=>v+.5*t*((C[j]-A[j])+t*((2*A[j]-5*v+4*C[j]-D[j])+t*(3*(v-C[j])+D[j]-A[j])))))}
  }
  let s=0;const d=o.map((q,i)=>{const r=s,e=o[(i+1)%o.length];s+=Math.hypot(q[0]-e[0],q[1]-e[1],q[2]-e[2]);return r});
  // Keep the geometry and its sampler in the same coordinates. The pixel
  // city rotates and translates p after the distance table is built.
  function index(v){
    let l=0,r=d.length;
    while(l+1<r){const k=(l+r)>>1;if(d[k]<=v)l=k;else r=k}
    return l
  }
  return {p:o,d,len:s,index(v){return index((v%s+s)%s)},at(v){
    v=(v%s+s)%s;
    const l=index(v),q=this.p[l],e=this.p[(l+1)%this.p.length],f=(v-d[l])/((d[l+1]??s)-d[l]||1);
    return q.map((x,j)=>x+(e[j]-x)*f)
  }}
}

// Integrate travel time once. The chain lift ends at the first big crest.
// After that potential energy becomes speed. Ease back into the loading
// platform and keep the cars of a train a fixed distance apart on the rail.
export function course(m,step){
  const s=smooth(m.pts,step),{p,d,len}=s,n=p.length;
  const peak=Math.max(...p.map(q=>q[2]));
  const lift=m.n!=='Steeplechase'&&m.h>=10;
  const crest=p.findIndex(q=>q[2]>.96*peak);
  const speed=p.map((q,i)=>{
    const gain=Math.sqrt(19.62*Math.max(0,peak-q[2]));
    const fall=m.flume?Math.min(11,2+gain*.62):Math.min(1.98*m.v,Math.hypot(m.v*.38,gain));
    if(lift&&i<crest)return Math.max(1.9,m.v*.28);
    const brakes=Math.min(1,(len-d[i])/Math.min(28,len*.17));
    return 1.95+(fall-1.95)*brakes
  });
  const times=[0];
  for(let i=0;i<n;i++){
    const ds=(d[i+1]??len)-d[i];
    times.push(times[i]+2*ds/(speed[i]+speed[(i+1)%n]))
  }
  const period=times[n];
  s.trains=m.spin||m.flume?3:1;
  s.lead=(t,j,open)=>{
    if(!open)return 4+j*7;
    const v=(t+period*j/s.trains)%period;
    let l=0,r=n;
    while(l+1<r){const i=(l+r)>>1;if(times[i]<=v)l=i;else r=i}
    return d[l]+((d[l+1]??len)-d[l])*(v-times[l])/(times[l+1]-times[l]||1)
  };
  return s
}

// Integrate the changing motor speed. Multiplying the instantaneous
// speed by elapsed time makes the arm run away after a few minutes.
export const motor=t=>.52*t+4*(1-Math.cos(.07*t));
const R=(k,n,p,r,h,col,more={})=>({k,n,x:p[0],y:p[1],r,h,c:col,...more});
const RED=0xd8393a,BLUE=0x2f7fc4,GOLD=0xf2b632,WHITE=0xf4efe2,TEAL=0x2a9a96,PINK=0xdb5c8c,ORANGE=0xec7b33,GREEN=0x4fa257,PURPLE=0x7a59a8;
// k: chairs on chains, planes on arms, cups on a floor, canopy with seats, ship, tower, sling, boost, track of small cars
export const RIDES=[
 R('chairs','Brooklyn Flyer',c(627,437),8,29,[RED,WHITE],{n2:12,note:'Double chairs swing nearly 100 feet up, according to Luna Park.'}),
 R('planes','Atlantic Aviator',c(713,553),11.6,15,[RED,WHITE],{n2:6,floor:1,note:'Six airplanes circle a tower about 49 feet tall.'}),
 R('chairs','Lynn’s Trapeze',c(690,800),5.6,7.5,[RED,WHITE],{n2:14,top:1,deck:8.5}),
 R('cups','Clockworkz',c(650,677),6,2,[RED,GOLD],{n2:6}),
 R('planes','Coney Island Hang Glider',c(748,688),6,6,[ORANGE,TEAL],{n2:8,floor:1}),
 R('tower','Coney Tower',c(775,757),2.6,15,[RED,WHITE],{pads:1,note:'A balloon-style lift that rises and drops.'}),
 R('ship','Coney Clipper',c(843,815),6,9,[RED,GOLD],{note:'A swinging ship.'}),
 R('planes','Magic Bikes',c(834,915),4.8,3.6,[RED,TEAL],{n2:8}),
 R('cups','Speed Boat',c(608,945),4.2,1.6,[BLUE,WHITE],{n2:6}),
 R('cups','Tea Party',c(588,1000),5,1.6,[PURPLE,WHITE],{n2:6,note:'Spinning teacups.'}),
 R('ship','Seaside Swing',c(755,965),3,4.5,[TEAL,WHITE]),
 R('ship','Brooklyn Barge',c(838,1000),3,4.5,[BLUE,WHITE]),
 R('planes','WindstarZ',c(615,1097),8.4,9.5,[GOLD,PURPLE],{n2:12,note:'Riders steer hang gliders.'}),
 R('track','Convoy',c(525,985),5,1,[GREEN,GOLD],{ry:9,n2:4}),
 R('track','Grand Prix',c(885,245),5.4,1,[RED,GOLD],{ry:3,n2:5}),
 R('planes','',c(815,313),7,4.6,[PINK,GOLD],{n2:8,floor:1}),
 R('cups','',c(780,405),4.6,3,[BLUE,RED],{n2:5}),
 R('chairs','',c(868,395),5.6,7,[GOLD,PURPLE],{n2:10}),
 R('ship','',c(847,685),5,10,[RED,GOLD]),
 R('canopy','',c(765,115),4.8,5.6,[WHITE,WHITE],{n2:8}),
 R('half','Electro Spin',c(568,622),19,15,[RED,ORANGE],{note:'A spinning disc rides a half-pipe 120 feet long and 50 feet tall.'}),
 R('canopy','Thunder Bolt',c(440,380),7.8,6.4,[BLUE,WHITE],{n2:12,note:'Deno’s music ride.'}),
 R('cups','Tilt-A-Whirl',c(452,1037),6.4,2.4,[BLUE,WHITE],{n2:7}),
 R('canopy','Carousel',c(310,1008),6,5.6,[RED,WHITE],{n2:12}),
 R('canopy','Boats',c(215,1067),4.6,4.6,[BLUE,WHITE],{n2:7}),
 R('planes','Jets',c(285,1090),4.8,3.4,[WHITE,BLUE],{n2:8}),
 R('canopy','Jumping Motorcycles',c(200,932),3.7,4.4,[ORANGE,GOLD],{n2:7}),
 R('cups','Jump Around',c(358,1083),4,1.6,[GOLD,GREEN],{n2:6}),
 R('cups','Dizzy Dragons',c(327,858),3.8,1.8,[GREEN,GOLD],{n2:5}),
 R('track','Big Trucks',c(237,870),8.4,1,[BLUE,GOLD],{ry:3.6,n2:6}),
 R('track','Speedway',c(207,995),2.7,1,[RED,WHITE],{ry:5.2,n2:5}),
 R('track','Rio Grande Train',c(352,932),2.6,1,[RED,GREEN],{ry:6.4,n2:4}),
 R('track','',c(195,1137),3.2,1,[PINK,GOLD],{ry:5,n2:5}),
 R('canopy','Pony Carts',c(253,1142),3.6,3.6,[GREEN,WHITE],{n2:7}),
 R('planes','Samba',c(362,1163),4.8,5,[PINK,GOLD],{n2:7,round:1,note:'Balloons on arms.'}),
 R('tower','Twist and Shout',c(200,1195),1.5,7,[PURPLE,GOLD]),
 R('canopy','Fire Engines',c(290,1197),3.6,3.4,[RED,GOLD],{n2:6}),
 R('tower','Astro Tower',[23575.3,8891.5],3,41.9,[BLUE,WHITE],{pads:1,note:'A drop tower. Luna Park gives its height as 137 feet 4 inches.'}),
 R('planes','Endeavor',[23579.8,8872.7],8.6,18,[WHITE,BLUE],{n2:16,tilt:1,note:'Riders fly in a circle 60 feet up at 25 miles an hour, according to Luna Park.'}),
 R('ropes','Sky Tykes',[23559.5,8869.2],6.9,13,[RED,WHITE],{ry:11.4}),
 R('boost','Zenobio',[23693.8,8964.4],18.8,20.8,[ORANGE,BLUE],{note:'Two arms swing riders 130 feet up at more than 60 miles an hour, according to Luna Park.'}),
 R('sling','Sling Shot',[23695.4,8932.3],15,46,[RED,GOLD],{note:'It flings riders more than 150 feet up, according to Luna Park.'}),
 R('canopy','',b(440,668),4.8,6.8,[RED,WHITE],{n2:0})
];
// Go-kart courses, a metre-wide outline of each traced from the photo
export const KARTS=[
 trace(b,'530,450,0 545,393,0 625,388,0 652,350,0 652,290,0 700,265,0 790,265,0 827,300,0 815,352,0 770,358,0 727,372,0 742,408,0 795,406,0 830,440,0 812,475,0 730,475,0 670,437,0 615,455,0 570,485,0'),
 trace(b,'28,900,0 25,975,0 60,985,0 85,935,0 105,830,0 150,765,0 195,800,0 180,870,0 160,930,0 192,962,0 240,930,0 290,880,0 340,860,0 335,815,0 270,795,0 235,760,0 240,705,0 205,690,0 130,715,0 70,790,0')
];
export const GOLF=[[860,265,18,22],[915,250,34,16],[985,255,30,12],[1010,300,14,40],[960,320,34,18],[900,305,26,14],[862,345,12,40],[905,365,30,16],[965,372,22,34],[1005,395,18,34],[925,420,30,12],[870,420,20,24]].map(([x,y,w,h],i)=>[...b(x,y),w/6,h/6,i]);
// Tents, stands and sheds: x, y, length, depth, height, angle, colour, roof, sign
const S=(p,l,d,h,a,k,s='',roof)=>({x:p[0],y:p[1],l,d,h,a,c:k,s,roof});
export const STANDS=[
 ...[[655,933],[705,933],[655,988],[705,988]].map(q=>S(c(...q),6,6,3.4,-.09,0x4e82ad,'','tent')),
 ...[[768,710],[830,708],[768,885],[838,885]].map((q,i)=>S(b(...q),6.6,6.6,3.6,.785,0x5b93c4,['GAMES','','','WHAC-A-MOLE'][i],'tent')),
 S(c(698,672),7.6,5,3.4,1.49,0xc25a45),S(c(700,302),10.6,4.4,3.2,1.48,BLUE,'GAMES'),S(c(805,1052),14,4,3,.26,0xc98f4a,'SNACKS'),S(c(858,350),6,3,3,1.5,GOLD,'SODA'),
 S(c(858,526),7,8,3.8,-.08,0xb9b4aa),S(c(497,590),9,3,3,1.5,WHITE,'PRIZES'),S(c(530,495),21,2.6,3.2,1.48,WHITE),S(c(497,645),7,3.4,3,1.5,0x86807a),
 S(c(425,1185),5.4,7,3.2,1.5,RED,'FAMIGLIA'),S(c(300,1137),4.4,5,3,0,WHITE,'LEMONADE'),S(c(365,1048),4.4,4.6,3,.1,BLUE,'TICKETS'),S(c(365,1200),3,3,2.8,0,GOLD,'ICE CREAM'),
 S(c(178,1195),2.6,4.6,3,1.5,ORANGE),S(c(425,1218),6,3.4,2.8,.05,0xb99ad0,'CANDY'),S(c(245,1222),5,3,2.6,.14,WHITE,'FISHING'),S(c(625,1161),6.4,2.4,2.8,.14,0x59a9d2,'SODA'),
 S(b(760,983),8,2.8,3,.03,WHITE,'WATER GAME'),S(b(958,945),13,5,3.4,.04,WHITE,'PRIZES'),S(b(978,972),12,4,3.2,.04,0x4d6f88,'GAMES'),S(b(860,960),8,3,2.8,.03,RED,'HOT DOGS'),
 S(b(413,745),4.6,4,3.2,1.5,ORANGE,'CLAMS'),S(b(413,790),7,4,3.2,1.5,0x4f5668,'TACOS'),S(b(420,845),6,4,3.2,1.5,WHITE,'PIZZA'),S(b(495,765),7,3.6,3.2,1.5,0x8d5638,'ICE CREAM'),S(b(503,820),6,3.6,3.2,1.5,0x4f5668,'FRIES'),
 S(b(627,612),18,6.4,4,-.05,0xc8ccd4),S(b(675,785),24,6,4.6,1.52,0x3f86bd),S(b(953,877),12,4.6,3.6,.03,0xa9303b),S(b(1048,680),12,2.6,3,1.5,ORANGE,'GAMES'),S(b(545,578),13,3.8,3,-.03,0x8b95a0),
 S(b(527,257),20,10.5,4.8,1.48,0x43608f,'GO-KARTS'),S(b(740,241),19,9.6,5.4,.05,0x43608f),S(b(888,478),13,5.6,3,.03,0xc9402f,'MINI GOLF'),S(b(958,475),6,4.4,3,.03,0xd25a43),
 S(b(500,133),7,3.4,3,-.04,BLUE,'TACOS'),S(b(537,140),5,3,3,1.5,ORANGE,'JUICE'),S(b(590,133),7,2.6,3,-.02,ORANGE,'CORN DOGS'),S(b(640,128),7,2.6,3,-.02,GOLD,'BEER'),S(b(700,128),9,3,3,-.03,0xa8552f,'BBQ'),S(b(770,128),7,2.6,3,-.04,RED,'ICES'),
 S(b(900,125),13,2.8,3,-.03,ORANGE,'EL CARRITO ROJO'),S(b(915,148),12,4,3.4,-.03,0x4b6789),S(b(945,190),8,4,3,1.5,0xc9533c,'TROPICAL SHACK'),
 S(a(1147,1105),4,5,3,1.5,BLUE,'TICKETS'),S(b(182,1105),4,3,3,.4,0x64a7d0,'TICKETS'),S(b(368,1030),9,9,.3,.1,0x2f78bd),
 S(a(687,1155),17,6.6,6,1.67,0x3fa08d),S(a(722,1215),31,8,8,1.67,0x3fa08d),S(a(758,1118),26,8,7,1.67,0x3fa08d),S(a(594,960),11,9,9.5,.8,0x3fa08d,'','tent'),
 S(c(196,130),12,3,3,1.5,WHITE,'EMPANADAS'),S(c(262,175),9,8,3.6,1.5,0xa8573f),S(c(276,222),6,5,3,-.1,0x5e8db5,'SEAFOOD'),S(c(335,425),6,5,3.4,-.1,0xd9dde0),S(c(355,328),10,3,2.8,-.1,GREEN)
];
// Counters on the buildings that face the boardwalk: two ends of the wall, sign, colour
export const FRONTS=[
 [[23711.6,8877.8],[23718.4,8878.7],'LOLA STAR',PINK],[[23718.8,8878.8],[23732.4,8880.7],'NATHAN’S',0x3d9a4a],
 [[23684.4,8874.1],[23693.4,8875.3],'BEACH SHOP',TEAL],[[23694,8875.4],[23711,8877.7],'RUBY’S BAR',RED],
 [[23661.8,8870.6],[23674.8,8872.4],'TOM’S',0x20508c],[[23609.8,8863.2],[23630.8,8866],'SALT & SIZZLE',ORANGE],
 [[23840.4,8897.2],[23863.2,8900.1],'PAUL’S DAUGHTER',0xd9a22b],[[23803.8,8892.7],[23814.1,8892.2],'CONEY’S CONES',PINK],
 [[23797.5,8890.3],[23802.9,8890.6],'PIZZA',RED],[[23888,8903.8],[23910.2,8906.8],'BOARDWALK BAR',BLUE],[[23912,8907.1],[23950,8912.4],'ARCADE',PURPLE]
];
const GL='A25755 B65656 C34443 D65556 E74647 F74644 G34553 H55755 I72227 J11152 K55655 L44447 M57755 N57775 O25552 P65644 Q25563 R65655 S34216 T72222 U55557 V55552 W55775 X55255 Y55222 Z71247 -00700 &25257 ’22000'.split(' ');
export const glyphs=Object.fromEntries(GL.map(g=>[g[0],[...g.slice(1)].map(Number)]));
// Horizontal runs, so a letter takes about six boxes
export function lettering(s,put){
  [...s].forEach((q,i)=>{const g=glyphs[q];if(g)g.forEach((r,j)=>{for(let x=0;x<3;x++)if(r>>2-x&1){let w=1;while(x+w<3&&r>>2-x-w&1)w++;put(i*4+x+w/2-s.length*2+.5,2-j,w);x+=w}})})
}
const TAU=Math.PI*2,cos=Math.cos,sin=Math.sin;
const seed=(k,n)=>{let a=Math.imul(k,374761393)+Math.imul(n,668265263)|0;a=Math.imul(a^a>>>13,1274126177);return ((a^a>>>16)>>>0)/4294967296};
// People wander short, clear lines between the rides
const blocks=[[23751.6,8957,23784,9043],[23784,8988,23803,9022],[23773,8952,23801,8972],[23808,8934,23824,9000],[23820,9032,23842,9080],[23652,8910,23682,8972],[23709,8918,23735,8972],[23810,9022,23820,9084]];
const clear=(x,y)=>!blocks.some(([a,b,c,d])=>x>a&&x<c&&y>b&&y<d)&&!RIDES.some(r=>r.k!=='boost'&&r.k!=='sling'&&r.k!=='half'&&Math.hypot((x-r.x)/((r.deck??r.r)+1.6),(y-r.y)/((r.deck??r.ry??r.r)+1.6))<1)&&!STANDS.some(s=>{const u=(x-s.x)*cos(s.a)+(y-s.y)*sin(s.a),v=(y-s.y)*cos(s.a)-(x-s.x)*sin(s.a);return Math.abs(u)<s.l/2+1&&Math.abs(v)<s.d/2+1});
const lots=[[23754,8890,23796,8954,60],[23805,8908,23868,9086,130],[23683,8903,23709,8972,34],[23626,8904,23650,8975,26],[23655,9038,23733,9046,20],[23735,8900,23750,8985,24],[23548,8884,23556,8950,12]];
export function visitors(){
    const o=[];
    for(const [a,b,c,d,n] of lots)for(let i=0,k=0;i<n&&k<n*14;k++){
      const x=a+seed(k,a)*(c-a),y=b+seed(k,a+7)*(d-b),q=seed(k,a+3)*TAU,l=4+seed(k,a+5)*11,e=[x+cos(q)*l,y+sin(q)*l];
      if([0,.25,.5,.75,1].some(t=>!clear(x+cos(q)*l*t,y+sin(q)*l*t))||e[0]<a||e[0]>c||e[1]<b||e[1]>d)continue;
      o.push({x,y,q,l,k:o.length,still:seed(k,a+11)<.3});i++
    }
    return o
}

// A shared camera target and URL name for each ride, including the long
// north–south tracks whose loading platform is far from the big hill.
export const rideGuide=[...COASTERS,...RIDES].filter(r=>r.n).map(r=>{
  const id=r.n.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,'-');
  let x=r.x,y=r.y,width=2*(r.deck??r.r),length=2*(r.ry??r.r);
  if(r.pts){
    const X=r.pts.map(p=>p[0]),Y=r.pts.map(p=>p[1]);
    width=Math.max(...X)-Math.min(...X);length=Math.max(...Y)-Math.min(...Y);
    x=Math.min(...X)+width/2;y=Math.min(...Y)+length/2
  }
  const side=!!r.pts&&length>width*1.45;
  const d=Math.round(Math.max(48,r.h*3.45,Math.max(length,width)*1.38));
  return {id,name:r.n,x,y,d,az:side?90:352,t:r.pts?31:34,side,width,length,ride:r}
});
