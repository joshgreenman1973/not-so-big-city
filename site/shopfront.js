// How a storefront is drawn: the glass and the room behind it, the sign, the awning, and the light it throws on the sidewalk.
// Which shop is where comes from public records (bake/shops.py). What it looks like is invented here, by kind of shop.
import { COMMON, LIGHT, NIGHT, GRAIN } from './shaders.js';
// aA: middle of the front at the sidewalk, and its direction. aB: width, height, where the sign starts, style bits. aC: sign color, awning color, kind, a number of its own. aD: open, sign lit, gate, lamps
const PLACE = `
in vec4 aA,aB,aC,aD; in float aE; out vec3 vW,vN,vL; flat out vec4 vB,vC,vD; flat out vec2 vU; flat out int vPart; flat out float vId;
`;
export const frontVS = COMMON + PLACE + `
in vec3 position,normal;
void main(){
  int part=int(floor(position.z*.1+.001)), fl=int(aB.w+.5); vec3 p=vec3(position.xy,position.z-float(part)*10.), n=normal; float w=aB.x,h=aB.y,hs=aB.z; vPart=part; vec3 q; bool gone=false;
  if(part==0) q=vec3((p.x-.5)*w,p.y<.5?-.3:hs,.06);
  else if(part==1) q=vec3((p.x-.5)*w,mix(hs,h,p.y),mix(-.35,(fl&1)>0?.10:.2,p.z));
  else if(part==2){ gone=(fl&1)==0; float drop=min(.85,h-2.5), z=1.15; q=p.y<.25?vec3(0.,h-.04,.08):p.y<.75?vec3(0.,h-.04-drop,z):vec3(0.,h-.27-drop,z); if(p.z>.5) q.z=.08; q.x=(p.x-.5)*(w-.06); if(n.z>.5){ vec2 d=normalize(vec2(z-.08,drop)); n=vec3(0.,d.x,d.y); } else if(n.y>.5) n=vec3(0.,0.,1.); }
  else if(part==3) q=vec3((p.x-.5)*w,p.y<.5?-.3:hs,mix(-.35,.06,p.z));
  else if(part==4){ gone=(fl&8)==0; bool pole=int(aC.z+.5)==9; float x=w*.5-.45, y=hs-.08; q=pole?vec3(x+(p.x-.5)*.17,mix(1.35,2.15,p.y),mix(.08,.26,p.z)):vec3(x+(p.x-.5)*.12,mix(y-.8,y,p.y),mix(.3,1.05,p.z)); }
  else { gone=(fl&4)==0||aD.x<.5; float dw=(fl>>4&3)==1?0.:1.5, x0=(fl>>4&3)==0?1.5:.1, x1=(fl>>4&3)==2?w-1.5:w-.1; if((fl>>4&3)==1) x1=w*.5-.7; q=vec3(mix(x0,x1,p.x)-w*.5,p.y<.5?-.3:mix(.98,.5,p.z),mix(.1,1.1,p.z)); if(n.y>.5) n=vec3(0.,.9,.43); }
  vL=vec3(q.x+w*.5,q.y,q.z); vB=aB; vC=aC; vD=aD; vId=aE; vec2 u=vec2(cos(aA.w),sin(aA.w)), o=vec2(u.y,-u.x); vU=u;
  vN=vec3(u*n.x+o*n.z,n.y); vec4 k=modelMatrix*vec4(aA.xyz+vec3(u*q.x+o*q.z,q.y),1.); vW=k.xyz; gl_Position=gone?vec4(2.,2.,2.,0.):projectionMatrix*viewMatrix*k;
}`;
export const frontFS = COMMON + LIGHT + NIGHT + GRAIN + `
in vec3 vW,vN,vL; flat in vec4 vB,vC,vD; flat in vec2 vU; flat in int vPart; flat in float vId; uniform float uFade; layout(location=0) out vec4 o;
vec3 rgb(float c){ return vec3(floor(c/65536.),floor(mod(c,65536.)/256.),mod(c,256.))/255.; }
vec3 goods(float r){ float t=fract(r*5.31); vec3 c=t<.14?vec3(.62,.16,.13):t<.26?vec3(.78,.55,.18):t<.38?vec3(.20,.33,.52):t<.5?vec3(.25,.42,.27):t<.68?vec3(.80,.77,.70):t<.8?vec3(.50,.34,.22):t<.9?vec3(.30,.29,.30):vec3(.70,.38,.24); return c*mix(.7,1.12,fract(r*17.)); }
float edge(float d,float w){ return smoothstep(-w,w,d); }
// shelves of goods: q in meters along the shelf and up
vec3 shelves(vec2 q,float sd,float px){ float r=floor(q.y/.36), f=fract(q.y/.36), c=floor(q.x/.15), g=spot(vec2(floor(c/4.)+sd*91.,r)), t=.5+.38*spot(vec2(floor(c/4.)*3.+7.,r+sd*50.)); vec3 a=mix(vec3(.10),goods(g+.08*spot(vec2(c,r))),step(f,t)); a=mix(a,vec3(.62),step(.92,f)); return mix(a,vec3(.36,.34,.31),smoothstep(.05,.2,px)); }
float ball(vec2 q,vec2 c,vec2 r){ return length((q-c)/r)-1.; }
// someone standing or sitting, feet at the floor
float person(vec2 q,float sit){ q.y+=sit*.42; float h=ball(q,vec2(0.,1.6),vec2(.1,.13)), b=ball(q,vec2(0.,1.14),vec2(.215,.38)), l=max(abs(q.x)-.14,abs(q.y-.45)-.46)*6.; return min(min(h,b),l); }
// what stands a little way inside, by kind of shop: color and whether there's anything there
vec4 things(int k,vec2 q,float sd,float open){
  float e=fwidth(q.y)+.004; vec4 r=vec4(0.);
  if(k==1||k==2||k==4||k==3){ float T=k==4?1.15:1.9, c=floor(q.x/T), x=(fract(q.x/T)-.5)*T, y=k==4?1.05:.74, a=spot(vec2(c,sd*77.)); float tb=min(max(abs(x)-.42,abs(q.y-y)-.025),max(abs(x)-.03,abs(q.y-y*.5)-y*.5)); r=vec4(k==4?vec3(.16,.09,.05):vec3(.34,.22,.13),edge(-tb,e));
    if(open>.5) for(int i=0;i<2;i++){ float s=i==0?-1.:1., b=spot(vec2(c+s*31.,sd*33.)); if(b<.62){ float p=person(vec2(x-s*.62,q.y),k==4?.15:.9); r=mix(r,vec4(mix(goods(b*3.7)*.42,vec3(.5,.36,.27),step(1.42,q.y+(k==4?.06:.38))),1.),edge(-p,e*4.)); } } }
  else if(k==11){ float c=floor(q.x/1.15), x=(fract(q.x/1.15)-.5)*1.15, a=spot(vec2(c,sd*61.)); float m=min(person(vec2(x,q.y-.12),0.),max(abs(x)-.2,abs(q.y-.06)-.06)*6.); r=vec4(q.y>1.58?vec3(.82,.79,.74):q.y<.14?vec3(.75):q.y>.95?goods(a)*.9:goods(a*5.3)*.55,edge(-m,e*4.)*step(a,.8)); }
  else if(k==5||k==6||k==7||k==0||k==13||k==14||k==18||k==23){ float H=k==6?1.7:1.35; r=vec4(shelves(q+vec2(3.7,0.),sd+.31,fwidth(q.x)),edge(H-q.y,e)*edge(abs(fract(q.x/3.1)-.5)*3.1-.42,e)); }
  else if(k==10){ float c=floor(q.x/.72); vec2 f=vec2((fract(q.x/.72)-.5)*.72,q.y); float d=length(f-vec2(0.,.56)); vec3 a=mix(vec3(.80,.82,.83),vec3(.1,.13,.16),edge(.21-d,e)); a=mix(a,vec3(.55),edge(.03-abs(d-.22),e)); a=mix(a,vec3(.25,.4,.6),edge(.05-abs(f.y-.98),e)); r=vec4(a,edge(1.05-q.y,e)*edge(.345-abs(f.x),e)); }
  else if(k==9||k==15||k==17){ float c=floor(q.x/1.5), x=(fract(q.x/1.5)-.5)*1.5, b=spot(vec2(c,sd*43.)); r=vec4(k==17?vec3(.12):vec3(.18,.17,.18),edge(-max(abs(x)-.3,abs(q.y-.45)-.12),e)); if(open>.5&&b<.6){ float p=person(vec2(x,q.y),k==17?-.1:.8); r=mix(r,vec4(mix(goods(b*4.1)*.5,vec3(.5,.36,.27),step(1.45,q.y+(k==17?-.04:.34))),1.),edge(-p,e*4.)); } }
  else if(k==12){ r=vec4(q.y>.82?vec3(.75,.85,1.)*1.6*step(.35,fract(q.x/.24)):vec3(.85),edge(.98-q.y,e)); }
  else if(k==8||k==16){ float x=(fract(q.x/1.7)-.5)*1.7; r=vec4(q.y>1.15&&q.y<1.5&&abs(x)<.24?vec3(.45,.7,1.2):vec3(.30,.33,.38),edge(-max(abs(x)-.36,abs(q.y-.85)-.85),e)); }
  else if(k==20){ vec2 c=floor(q/.17), f=fract(q/.17)-.5; float a=spot(c+sd*9.); r=vec4(mix(vec3(.12,.3,.1),goods(a*.45+.9),edge(.34-length(f),e*3.)),edge(1.25+.3*spot(vec2(c.x,3.))-q.y,e)); }
  return r;
}
// the room: a box behind the glass, seen along the line of sight
vec3 room(vec2 p,vec3 d,int k,float sd,vec2 wh,float open,float px){
  float D=k==8||k==15||k==16?5.:k==6||k==7?14.:8.5, H=wh.y; vec3 a, l=k==1||k==4||k==21?vec3(1.,.66,.36):k==2?vec3(1.,.80,.56):k==9||k==11||k==16||k==8?vec3(1.,.90,.76):vec3(.90,.97,1.); float lv=k==4?.34:k==1?.62:k==21?.7:k==2?.85:1.1;
  float tx=d.x>0.?(wh.x-p.x)/max(d.x,1e-4):p.x/max(-d.x,1e-4), ty=d.y>0.?(H-p.y)/max(d.y,1e-4):p.y/max(-d.y,1e-4), tz=D/max(d.z,1e-4), t=min(tx,min(ty,tz)); vec3 h=vec3(p,0.)+d*t; float ao=1., em=0.; bool shelf=k==0||k==5||k==6||k==7||k==13||k==14||k==18||k==23||k==12;
  if(t==ty&&d.y>0.){ vec2 c=vec2(fract(h.x/2.6)-.5,fract(h.z/2.4)-.5)*vec2(2.6,2.4); a=vec3(.62); if(k==1||k==4||k==2||k==21){ em=1.8*smoothstep(.22,.10,length(c)); } else em=2.2*step(abs(c.x),.62)*step(abs(c.y),.16); }
  else if(t==ty){ vec2 c=floor(h.xz/(k==1||k==4||k==11||k==21?vec2(.14,1.3):vec2(.45))); a=k==1||k==4||k==11||k==21||k==2?vec3(.36,.23,.14)*(.8+.4*spot(c)):mix(vec3(.60,.59,.56),vec3(.40,.39,.38),mod(c.x+c.y,2.)); ao=.8; }
  else { bool back=t==tz; vec2 q=vec2(back?h.x:h.z,h.y); vec3 wall=k==1||k==4?mix(vec3(.30,.13,.09),vec3(.42,.36,.27),step(.5,fract(sd*7.))):k==21?vec3(.32,.07,.08):mix(vec3(.74,.73,.69),goods(sd*3.)*.4+.42,.22); a=wall; if(shelf&&q.y<2.1) a=shelves(q,sd+(back?.2:.6),fwidth(q.x)+px); else if(k==4&&back&&q.y>.9&&q.y<2.3){ a=shelves(q*vec2(1.6,1.),sd,fwidth(q.x))*vec3(1.3,.9,.5); em=.5; } else if((k==3||k==2)&&back&&q.y>1.9&&q.y<2.75){ float c=floor(q.x/1.1); a=mix(vec3(.06),goods(spot(vec2(c,sd*9.))),.35+.4*step(.5,fract(q.y*7.))*step(.1,fract(q.x/1.1))); em=.8; } else if(k==9&&!back&&q.y>.9&&q.y<2.&&fract(q.x/1.5)>.25){ a=vec3(.8,.87,.9); em=.25; }
    ao=mix(.5,1.,smoothstep(0.,.5,min(q.y,H-q.y)))*(back?.9:1.); }
  float z1=k==11?.75:k==10?2.6:k==20?.8:k==12?1.6:k==8?2.4:1.9; vec4 g=vec4(0.); float u=z1/max(d.z,1e-4); if(u<t){ vec3 m=vec3(p,0.)+d*u; g=things(k,m.xy,sd,open); if(g.a<.5&&(k==1||k==2||k==4)){ u=(z1+2.6)/max(d.z,1e-4); if(u<t){ m=vec3(p,0.)+d*u; vec4 g2=things(k,m.xy+vec2(1.1,0.),sd+.37,open); g=mix(vec4(g2.rgb*.7,g2.a),g,g.a); } } }
  vec3 L=lin(a)*l*(ao*lv+em*lv); if(k==1||k==4) L*=.75+.5*exp(-pow(abs(fract(h.x/2.6)-.5)*2.6,2.)); L=mix(L,lin(g.rgb)*l*lv*.9,g.a); return L/(1.+.03*h.z);
}
void main(){
  if(ign(gl_FragCoord.xy)>=uFade) discard;
  vec3 n=normalize(vN), v=normalize(vW-uCam); if(dot(n,v)>0.) n=-n; int k=int(vC.z+.5), fl=int(vB.w+.5); float sd=vC.w, w=vB.x, hs=vB.z, s=uNight<.999?shadow(vW,n):1., px=max(fwidth(vL.x),fwidth(vL.y)); vec3 sg=rgb(vC.x), aw=rgb(vC.y), c, L; vec3 lamp=vec3(1.,.74,.45);
  float dirt=smoothstep(.45,.8,texture(uLeaves,vec3(vL.xy*.11+sd*7.,sd)).r);
  if(vPart==1){ // sign band
    c=sg; float e=min(min(vL.x,w-vL.x),min(vL.y-hs,vB.y-vL.y)); c*=mix(1.,.72,1.-edge(e-.045,px)); c*=1.-.10*dirt; L=lit(wx(c,n,.6),n,vW,s)+lin(c)*street(vW.xy,vL.y)*.6*pooled(vW);
    if(vD.y>0.) L+=(fl&256)>0?lin(sg)*vec3(1.,.98,.94)*1.5*vD.y*uDusk:lin(sg+.02)*lamp*1.5*vD.y*uDusk*exp(-(vB.y-vL.y)*1.2)*(.35+.9*exp(-pow((fract(vL.x/1.35)-.5)*2.6,2.)));
  } else if(vPart==2){ c=aw; if((fl&2)>0){
      // Leave a strip of unpatterned cloth under the lettering.
      float drop=min(.85,vB.y-2.5), band=abs(vL.y-(vB.y-.04-drop*.54));
      float label=edge(drop*.25-band,px)*edge(w*.465-abs(vL.x-w*.5),px);
      c=mix(c,vec3(.95,.92,.83),max(label,step(.5,fract(vL.x/.62))));
    } c*=1.-.14*dirt; float up=abs(n.z)>.2?1.:0.; c*=1.-.12*edge(.012-abs(fract(vL.x/1.4+.5)-.5)*1.4,px)*up; bool under=vN.z*n.z<0.||up<.5&&dot(vN,n)<0.; if(under) c*=.55; L=lit(wx(c,n,.8),n,vW,s)+lin(c)*street(vW.xy,vL.y)*.6*pooled(vW)+lin(c)*(uSunCol*.10*s+(under?.5:.16)*vD.w*uDusk*vec3(1.,.86,.66)); }
  else if(vPart==4){ if(k==9){ float t=fract((vL.y*2.6+vL.x*2.+vL.z*2.)); c=t<.25?vec3(.72,.10,.10):t>.5&&t<.75?vec3(.12,.2,.5):vec3(.93); L=lit(c,n,vW,s)+lin(c)*.8*uDusk*vD.x; } else if(k==7){ float y=vB.z-.08; vec2 q=abs(vec2(vL.z-.675,vL.y-y+.4)); float x=min(max(q.x-.1,q.y-.29),max(q.y-.1,q.x-.29)); c=mix(vec3(.94),vec3(.05,.55,.27),edge(-x,px)); L=lit(c,n,vW,s)+lin(c)*(.25+1.2*uDusk)*vD.x; } else { c=sg; L=lit(c,n,vW,s)+lin(c)*(.9*uDusk*vD.y+street(vW.xy,3.)*.6); } }
  else if(vPart==5){ if(vN.z>.3){ vec2 q=vec2(vL.x/.52,vL.z/.34), g=floor(q), f=fract(q); float r=spot(g+sd*13.); vec3 fr=r<.16?vec3(.93,.55,.10):r<.3?vec3(.78,.10,.10):r<.42?vec3(.95,.82,.25):r<.6?vec3(.22,.45,.14):r<.7?vec3(.45,.65,.2):r<.8?vec3(.38,.16,.35):r<.9?vec3(.9,.35,.3):vec3(.62,.44,.24); vec2 b=fract(f*vec2(6.,4.)+vec2(.5*mod(floor(f.y*4.),2.),0.))-.5; c=fr*mix(1.,1.18-1.5*dot(b,b),1.-smoothstep(.02,.09,px)); c=mix(c,vec3(.46,.33,.2),1.-edge(min(min(f.x,1.-f.x)*.52,min(f.y,1.-f.y)*.34)-.025,px)); } else c=vec3(.42,.33,.23)*(.85+.3*step(.5,fract(vL.y/.24))); L=lit(c,n,vW,s)+lin(c)*(street(vW.xy,1.)*.6*pooled(vW)+vec3(.95,.97,1.)*.6*vD.w*uDusk); }
  else if(vPart==3){ c=vec3(.3); L=lit(c,n,vW,s)+lin(c)*street(vW.xy,vL.y)*.6*pooled(vW); }
  else { // glass, frame, door and base
    float x=vL.x, y=vL.y, dp=float(fl>>4&3), dw=k==6||k==7||w>10.?1.9:1., dc=dp<.5?.35+dw*.5:dp<1.5?w*.5:w-.35-dw*.5, dx=abs(x-dc), fr=fract(sd*53.); bool inD=dx<dw*.5+.05; float bk=k==8||k==11||k==16||k==17?.14:k==19||k==21?.05:.5, tr=hs>2.75?2.3:9.;
    vec3 fc=fr<.36?vec3(.60,.61,.62):fr<.62?vec3(.07,.07,.075):fr<.76?vec3(.22,.17,.12):fr<.86?vec3(.80,.79,.75):fr<.94?vec3(.07,.18,.13):sg*.8;
    float bay=(w-dw)/max(1.,floor((w-dw)/1.9+.4)), xx=x<dc?x:x-dw, fg=min(min(x,w-x)-.09,hs-y-.05); if(!inD) fg=min(fg,min(y-bk-.03,min(abs(fract(xx/bay+.5)-.5)*bay-.028,dx-dw*.5-.09))); else fg=min(fg,min(min(dw*.5-.085-dx,y-.13),dw>1.5?dx-.05:9.)); fg=min(fg,abs(y-tr)-.035); if(inD) fg=min(fg,abs(abs(y-1.02)-.0)-.022);
    float glass=edge(fg,max(px,.004)); if(k==19) glass=1.;
    c=y<bk&&!inD&&k!=19?(fract(sd*29.)<.3?vec3(.10,.10,.11):fract(sd*29.)<.55?mix(vec3(.58,.56,.52),vec3(.44,.42,.39),1.-edge(min(abs(fract(x/.3+.5)-.5)*.3,abs(fract(y/.15+.5)-.5)*.15)-.005,px)):fract(sd*29.)<.8?sg*.55+.04:vec3(.33,.20,.14)):fc; c*=1.-.35*exp(-max(y,0.)*3.2)-.12*dirt; c*=.72+.28*edge(fg+.03,.02);
    L=lit(c,n,vW,s)+lin(c)*street(vW.xy,y)*.6*pooled(vW);
    vec3 d=vec3(dot(v.xy,vU),v.z,dot(v.xy,vec2(-vU.y,vU.x))); d.z=max(d.z,.02); float fc2=clamp(abs(dot(n,v)),0.,1.);
    if(glass>0.){ vec3 G; float refl=k==19?0.:.045+.75*pow(1.-fc2,4.5); vec3 day=uSky*.12+uSunCol*.05*s; bool vac=k==22;
      float far_=smoothstep(.10,.3,px); vec3 flat_=(k==1||k==4?vec3(.40,.24,.12):k==2?vec3(.5,.38,.26):vec3(.45,.46,.46))*(k==4?.5:.8);
      if(vD.w<.004&&vD.z>.5&&vD.z<1.5) G=vec3(0.); else { vec3 rm=far_<1.?room(vec2(x,max(y,.02)),d,k,sd,vec2(w,hs+.35),vD.x,px):vec3(0.); rm=mix(rm,flat_,far_); G=rm*(vD.w*mix(.5,1.15,uNight)+day); }
      if((k==5||k==12||k==13||k==18||k==0||k==10)&&!inD&&y<1.5&&far_<1.){ vec2 q=vec2(x/.62,(y-.58)/.8), g=floor(q), f=fract(q); float r=spot(g+vec2(sd*31.,k)); if(r<.42&&f.x>.06&&f.x<.94&&f.y>.05&&f.y<.95){ vec3 pc=goods(r*7.3); pc=mix(pc,vec3(.95,.93,.85),step(.62,f.y)*.8); pc=mix(pc,vec3(.95,.85,.2),step(length((f-vec2(.5,.33))*vec2(1.,1.2)),.2)*step(.2,r)); G=mix(lit(pc,n,vW,s)+lin(pc)*(.35*vD.w*uDusk),G,far_*.6); } }
      if(vac){ float a=spot(vec2(floor(x/.9),sd*7.)); if(y<2.05+.3*a){ vec3 pc=mix(vec3(.60,.49,.35),vec3(.72,.70,.65),step(.5,fract(sd*11.)))*(.86+.2*a); pc*=1.-.12*step(.94,fract(x/.9)); G=lit(pc,n,vW,s)*.85+lin(pc)*street(vW.xy,y)*.4*pooled(vW); } }
      vec3 r=reflect(v,n); vec3 sk=lin(skyc(vec3(r.xy,max(r.z,.02))))*mix(.35,1.,smoothstep(-.05,.3,r.z)); if(r.z<.12) sk=mix(sk,uSky*.22+uSunCol*.05,.6); G=mix(G,sk,refl)+uSunCol*s*pow(max(dot(r,uSunDir),0.),900.)*3.;
      G*=mix(1.,smoothstep(0.,.14,min(hs-y,min(x,w-x)))*.45+.55,k==19?0.:1.); L=mix(L,G,glass); }
    if(k!=19 && px<.09){
      float near=1.-smoothstep(.025,.09,px);
      // Gaskets and reflections on the extruded metal frame.
      float rim=1.-edge(abs(fg+.009)-.008,px);
      L*=1.-near*.54*rim;
      L+=near*(1.-glass)*uSky*.054*(1.-edge(abs(fg+.025)-.006,px));
      if(inD && y<min(tr,2.35)){
        bool pair=dw>1.5;
        float hx=pair?dx-.123:x-dc-(dp>1.5?-.35:.35);
        float pull=max(abs(hx)-.019,abs(y-1.09)-.265);
        float pad=max(abs(hx)-.032,abs(abs(y-1.09)-.216)-.03);
        float plate=max(dx-dw*.5+.044,abs(y-.116)-.073);
        float metal=1.-edge(min(min(pull,pad),plate),px);
        vec3 chrome=lin(vec3(.62,.64,.65))*(uSky*.6+uGnd*.28+uSunCol*s*.22);
        chrome*=.82+.35*smoothstep(-.016,.009,hx)*step(.22,y);
        L=mix(L,chrome+uDusk*vec3(.08,.065,.04),near*metal);
        // Door closer on the top rail and a small lock below the push bar.
        float lock=length(vec2(hx,y-.733))-.025;
        float closer=max(abs(dx-dw*.31)-.115,abs(y-min(tr-.078,2.2))-.035);
        L*=1.-.69*near*(1.-edge(min(lock,closer),px));
      }
    }
    if(vD.z>.5&&y<hs){ float sl=fract(y/.075), k1=1.-smoothstep(.012,.05,px); vec3 g=mix(vec3(.55,.56,.57),fract(sd*71.)<.3?sg*.6+.1:vec3(.5,.51,.52),.6)*(1.-.22*dirt)*(1.-.25*exp(-max(y,0.)*2.)); if(vD.z<1.5){ g*=1.-k1*.35*smoothstep(.55,1.,sl)+k1*.12*smoothstep(.3,0.,sl); L=lit(g,n,vW,s)+lin(g)*street(vW.xy,y)*.6*pooled(vW); } else { float a=max(1.-edge(abs(fract(x/.12+.5*step(.5,fract(y/.16)))-.5)*.12-.006,.004+px*.5),1.-edge(abs(fract(y/.08)-.5)*.08-.006,.004+px*.5)); L=mix(L,lit(g*.8,n,vW,s)+lin(g)*street(vW.xy,y)*.5*pooled(vW),mix(a,.34,smoothstep(.02,.06,px))*.9); } if(x<.07||x>w-.07) L*=.6; }
  }
  if(abs(vId-uSel)<.5) L+=vec3(.20,.12,.01);
  o=finish(L,vW);
}`;
// lettering: one quad per letter. aA: middle of the front, direction. aB: where the letter sits in the picture of letters. aC: across, up, meters per dot, lean. aF: color, how it lights, out from the wall
export const signVS = COMMON + `
in vec3 position; in vec4 aA,aB,aC,aF; in vec2 aL; out vec2 vT; out vec3 vW,vN; flat out vec3 vK; flat out vec2 vY; flat out float vLt;
void main(){ vec2 q=position.xy, u=vec2(cos(aA.w),sin(aA.w)), o=vec2(u.y,-u.x); float X=aC.x+q.x*aB.z*aC.z, V=q.y*aB.w*aC.z, c=cos(aC.w),s=sin(aC.w); vec3 p=aA.xyz+vec3(u*X+o*(aF.z-V*s),aC.y+V*c); vN=vec3(o*c,s);
  vT=vec2(aB.x+q.x*aB.z,aB.y+(1.-q.y)*aB.w)/2048.; vK=vec3(floor(aF.x/65536.),floor(mod(aF.x,65536.)/256.),mod(aF.x,256.))/255.; vY=vec2(aF.y,aL.y); vLt=aL.x; vec4 k=modelMatrix*vec4(p,1.); vW=k.xyz+normalize(uCam-k.xyz)*.03; gl_Position=aL.y<.5?vec4(2.,2.,2.,0.):projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const signFS = COMMON + LIGHT + NIGHT + GRAIN + `
in vec2 vT; in vec3 vW,vN; flat in vec3 vK; flat in vec2 vY; flat in float vLt; uniform sampler2D uGlyph; uniform float uFade; layout(location=0) out vec4 o;
void main(){ float t=texture(uGlyph,vT).r, f=max(fwidth(vT.x),fwidth(vT.y))*2048., a=f<1.?clamp((t-.5)*1.6/max(f,.12)+.5,0.,1.):t; if(a*uFade<.01) discard; vec3 n=normalize(vN); float s=uNight<.999?shadow(vW,n):1.; vec3 L=lit(vK,n,vW,s)+lin(vK)*street(vW.xy,3.)*.6*pooled(vW);
  L+=lin(vK)*(vY.x>1.5?vec3(1.6*vLt):vY.x>.5?vec3(2.2*vLt*uDusk):1.1*vLt*uDusk*vec3(1.,.82,.58)); o=vec4(finish(L,vW).rgb,a*uFade); }`;
// light from the window on the sidewalk
export const glowVS = COMMON + `
in vec3 position; in vec4 aA,aB,aC,aD; out vec2 vT; out vec3 vW; flat out vec3 vK;
void main(){ vec2 u=vec2(cos(aA.w),sin(aA.w)), o=vec2(u.y,-u.x); int k=int(aC.z+.5); float r=3.6; vT=vec2(position.x*2.-1.,position.y); vec3 p=aA.xyz+vec3(u*vT.x*(aB.x*.5+1.)+o*(.1+vT.y*r),.05); vec4 q=modelMatrix*vec4(p,1.); vW=q.xyz; vec3 e=q.xyz+normalize(uCam-q.xyz)*min(.6,distance(uCam,q.xyz)*.04);
  vK=(k==1||k==4||k==21?vec3(1.,.62,.32):k==2||k==9||k==11?vec3(1.,.80,.56):vec3(.92,.97,1.))*(k==4?.35:k==1?.6:1.)*aD.w*(aD.z>1.5?.6:aD.z>.5?0.:1.); gl_Position=aD.w<.05||uDusk0()<.01?vec4(2.,2.,2.,0.):projectionMatrix*viewMatrix*vec4(e,1.); }`.replace('void main', 'uniform float uDusk; float uDusk0(){ return uDusk; }\nvoid main');
export const glowFS = COMMON + LIGHT + `
in vec2 vT; in vec3 vW; flat in vec3 vK; uniform float uDusk,uFade; layout(location=0) out vec4 o;
void main(){ float a=(1.-smoothstep(.55,1.,abs(vT.x)))*exp(-vT.y*2.6)*(1.-smoothstep(.7,1.,vT.y)), d=distance(vW,uCam); o=vec4(vK*a*.62*uDusk*uFade*exp(-d*uFog)*(1.-smoothstep(500.,900.,d)),0.); }`;
