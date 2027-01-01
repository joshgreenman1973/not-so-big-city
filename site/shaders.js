import { highRise } from './towers.js';
import { FLOODV, FLOODF } from './floods.js';
import { COURTV, COURTF } from './nightplay.js';
// All drawing code for the GPU. One lighting model, three passes: color, depth (shadows), pick.
export const COMMON = `
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
uniform mat4 projectionMatrix, viewMatrix, modelMatrix, modelViewMatrix;
uniform vec3 uCam, uSunDir, uSunCol, uSky, uGnd, uBg; uniform float uFog, uMode, uPx, uSel, uNight, uRain, uSnow;
uniform vec3 uZen, uHor, uAft, uSunT; uniform float uSkyOn, uYr, uOld;
uniform sampler2D uMask;
#ifdef ONLY
uniform int uOnly, uStories, uStart;
uniform sampler2D uTags;
uniform sampler2D uAreas;
int zone(vec2 xy) { return int(texture(uAreas,(xy+24000.)/48000.).r*255.+.5); }
bool category(int i, out vec3 colour) {
  int at = uStart+i;
  ivec2 bytes = ivec2(texelFetch(uTags,ivec2(at&2047,at>>11),0).rg*255.+.5);
  int tag = bytes.x + (bytes.y<<8);
  int hits = (tag&31)&uOnly;
  if ((hits&1)!=0) colour=vec3(1.,.81,.27);
  else if ((hits&2)!=0) colour=vec3(.41,.85,1.);
  else if ((hits&4)!=0) colour=vec3(1.,.42,.44);
  else if ((uOnly&2048)!=0 && (tag&8192)!=0) colour=vec3(.34,.86,.78);
  else if ((uOnly&32)!=0 && (tag>>5&255)>uStories) colour=vec3(.51,.64,1.);
  else if ((hits&16)!=0) colour=vec3(.96,.78,.59);
  else if ((hits&8)!=0) colour=vec3(.89,.65,.89);
  else if ((uOnly&8192)!=0 && (tag&16384)!=0) colour=vec3(.97,.39,.68);
  else return false;
  return true;
}
#endif
#define DATA (uMode>.5&&uMode<5.5)
#define FLAT (uMode>5.5)
uniform vec3 uFl[14]; uniform float uBk; uniform sampler2D uUse; // the color-block view: seven building uses, then water in three depths, planted ground, streets, other ground, sand
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
export const LIGHT = `
uniform sampler2DShadow uSh0, uSh1; uniform mat4 uSM0, uSM1; uniform vec4 uSI; // texel sizes in metres, map sizes
float tap(sampler2DShadow s, vec3 c, float t){ float r=0.; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) r+=texture(s,vec3(c.xy+vec2(i,j)*t,c.z)); return r/9.; }
float shadow(vec3 w, vec3 n){
  float sl=clamp(1.-dot(n,uSunDir),0.,1.);
  vec3 a=(uSM0*vec4(w+n*uSI.x*(.7+1.6*sl),1.)).xyz; vec2 q=abs(a.xy-.5);
  if(max(q.x,q.y)<.485&&a.z<1.) return tap(uSh0,a,1./uSI.z);
  a=(uSM1*vec4(w+n*uSI.y*(.7+1.6*sl),1.)).xyz; q=abs(a.xy-.5); float e=max(q.x,q.y);
  if(e<.495&&a.z<1.) return mix(tap(uSh1,a,1./uSI.w),1.,smoothstep(.44,.495,e));
  return 1.;
}
vec3 lin(vec3 c){return c*c*(c*.305306+.682171)+c*.012523;}
vec3 srgb(vec3 c){c=max(c,0.);return clamp(max(1.055*pow(c,vec3(.41666))-.055,0.),0.,1.);}
// the color-block view has no sun or shadows: tops keep their full color and the two sides are two darker steps of it
vec3 slab(vec3 alb, vec3 n){ return lin(alb)*(n.z>.55?1.:dot(n.xy,vec2(-.5,.866))>0.?.62:.36)*mix(vec3(1.),vec3(.13,.15,.27),uNight); }
// stripes on roofs over shops, wider from farther off so they hold together
float hatch(vec2 p,float P){ float u=(p.x+p.y)*.7071/P, w=fwidth(u); return mix(smoothstep(.34+w*.5,.34-w*.5,abs(fract(u)-.5)*2.),.34,smoothstep(.35,.9,w)); }
// Light in the shade. Walls that face the sun's side of the sky get more of it, and
// walls that face away pick up a little sun thrown back from across the street.
vec3 amb(vec3 n){ vec3 a=mix(uGnd,uSky,n.z*.5+.5); float s=dot(n.xy,uSunT.xy)*uSkyOn; return a*(1.+.26*s)+uSunCol*(.050*max(s,0.)+.085*max(-s,0.)*(1.-abs(n.z))+.030*max(n.z,0.)*uSkyOn); }
vec3 lit(vec3 alb, vec3 n, vec3 w, float sh){ if(FLAT) return slab(alb,n); vec3 L=amb(n)+uSunCol*max(dot(n,uSunDir),0.)*sh; return lin(alb)*L; }
// rain darkens what faces up, snow settles on it
vec3 wx(vec3 c, vec3 n, float cover){ if(uRain+uSnow<=0.) return c; float f=smoothstep(.3,.8,n.z), u=f*cover; return mix(c*(1.-.38*uRain*f),vec3(.90,.925,.95),uSnow*u); }
float side(vec3 r){ return max(dot(r.xy,uSunT.xy)/max(length(r.xy)*length(uSunT.xy),1e-4),0.); }
// the sky in a direction, without the sun, moon and stars
vec3 skyc(vec3 r){ float z=max(r.z,0.), a=side(r); return mix(uHor,uZen,1.-exp(-z*3.4))+uAft*(exp(-z*7.)*(.25+.75*a*a*a)+.5*exp(-z*2.2)*pow(a,9.)); }
// haze takes the color of the sky behind it, or of the dark backdrop when you look down on the city
vec3 haze(vec3 r){ return mix(uBg,skyc(vec3(r.xy,0.)),uSkyOn*smoothstep(-.36,-.03,r.z)); }
vec4 finish(vec3 c, vec3 w){ if(FLAT) return vec4(srgb(c),1.); vec3 v=w-uCam; float d=length(v); float f=1.-exp(-d*uFog); { float m=max(max(c.r,c.g),c.b); c=c/(1.+.16*m+.10*m*m); } return vec4(mix(srgb(c),haze(v/max(d,.01)),f),1.); }
`;
export const PICKOUT = `
layout(location=0) out vec4 oC; uniform float uPickTile, uPickWhat;
// Combine tile and feature as integers. A float rounds off low ID bits above 2^24.
vec4 pack4(uint u){ return vec4(float(u&255u),float((u>>8)&255u),float((u>>16)&255u),float(u>>24))/255.; }
void pick(vec3 w,float id){ if(uPickWhat<.5) oC=pack4(id<-.5?0u:uint(id)+1u+uint(uPickTile)*32768u); else oC=pack4(uint(distance(w,uCam)*50.)); }
`;
const ALBEDO = `
uniform vec3 uBld, uDeckC, uMatC[15], uEv[9], uWall[60];
// codes over 15 are colors from facades.py; this gives the kind of wall each one is: 1 brick, 3 stone, 2 brownstone, 5 siding, 6 stucco, 8 concrete, 9 metal, 15 glass
float kind(float m){ if(m<15.5) return m; float i=mod(m-16.,60.); return i<18.5?1.:i<23.5?3.:i<27.5?8.:i<30.5?2.:i<38.5?15.:i<49.5?5.:i<53.5?6.:9.; }
float lot(float y,float b){ return fract(sin(y*7.13+floor(b*20.+.5)*1.37)*43758.5453); }
// how worn a building looks: from its year, less for the many that have been cleaned or painted since
float aged(float y,float h){ return y<1700.?.5:pow(clamp((min(uYr,2027.)-y)/110.,0.,1.),.75)*(.45+.65*fract(sin(h*12.9898)*43758.5453)); }
vec3 ramp(float t){ t=clamp(t,0.,1.); vec3 a=vec3(.36,.30,.62),b=vec3(.20,.62,.74),c=vec3(.98,.83,.36),d=vec3(.98,.98,.95); return t<.4?mix(a,b,t/.4):t<.78?mix(b,c,(t-.4)/.38):mix(c,d,(t-.78)/.22); }
uniform vec3 uUses[7];
vec3 albedo(float year,float mat,float ev,float err,float height,float useCode){
  useCode=min(useCode,useCode>6.5&&useCode<7.5?6.:useCode); if(FLAT) return uFl[int(useCode)];
  if(uMode>4.5) return uUses[int(useCode)];
  if(uMode>3.5) {
    float h=height/.3048;
    return h<50.?mix(vec3(.24,.43,.59),vec3(.24,.78,.77),clamp(h/50.,0.,1.)):
      h<200.?mix(vec3(.24,.78,.77),vec3(1.,.83,.33),(h-50.)/150.):
      mix(vec3(1.,.83,.33),vec3(1.,.32,.22),clamp((h-200.)/300.,0.,1.));
  }
  if(uMode<.5){ return mat>15.5?min(uWall[int(mod(mat-16.,60.)+.5)]*vec3(1.2,1.19,1.17)+.015,vec3(.95)):mat>.5?uMatC[int(mat+.5)]:uBld; }
  if(uMode<1.5){ return ev>3.5&&ev<4.5?uEv[3]:uEv[int(ev+.5)]; }
  if(uMode<2.5){ if(err>90.) return vec3(.33); float e=clamp(abs(err)/3.,0.,1.); vec3 c=err>0.?vec3(1.,.36,.2):vec3(.28,.5,1.); return mix(vec3(.93),c,pow(e,.6)*smoothstep(.12,.5,abs(err))); }
  return year<1700.?vec3(.33):ramp((year-1870.)/155.);
}
`;
export const NIGHT = `
uniform sampler2D uGlow; uniform vec4 uHome, uWork; uniform float uSeed, uDusk, uClk; float gP=3., gW=.22, officeHalf=.43; // the spacing of windows in meters, and half a window's share of it
// uClk: hours, noon to noon. uHome: share awake, share home, unused, all-night share; uWork: offices, stores, hotels, public
uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 rnd(ivec3 k){ return vec3(pcg(uvec3(k+ivec3(40000))))*2.3283064e-10; }
vec3 street(vec2 x, float h){ float g=texture(uGlow,(x+vec2(24000.,26000.))/48000.).r; g=g*g; g=g/(1.+.55*g)*1.35; return vec3(1.,.74,.45)*(.07+.93*g)*uNight*exp(-max(h-2.,0.)/7.); }
// chance that a window of this use is lit now
float chance(float use){ return use<.5?.02:use<1.5?uHome.x*uHome.y*.40+uHome.w:use<2.5?uHome.x*uHome.y*.47+uHome.w+.02:use<3.5?uWork.x:use<4.5?uWork.x*.5+.03:use<5.5?mix(.12,.62,uHome.x):uWork.w; }
vec3 tint(float use,float r){ return use>2.5&&use<4.5||use>5.5?mix(vec3(.86,.93,1.),vec3(1.,.90,.72),r):r<.12?vec3(.62,.74,1.):mix(vec3(1.,.60,.26),vec3(1.,.82,.56),r); }
bool lamp(ivec2 c,int key,float use,float row){ // one window, tonight
  int sd=int(uSeed); bool home=use<2.5||(use>4.5&&use<5.5); int span=use<1.5?999:use<2.5?3:use<3.5?6:use<4.5?5:1, id=c.x+c.y*611; ivec3 u=ivec3(c.x/span,use<1.5?0:c.y,key);
  vec3 b=rnd(ivec3(id,key,sd)), m=rnd(u+ivec3(911,0,sd)); int am=uClk>25.5+3.*m.x?17:0; vec3 a=rnd(ivec3(u.x*7+sd*31+am,u.y*13+am,u.z)), h=rnd(ivec3(id,key,sd+5)); float stay=h.x<.22?.33:h.x<.55?.9:1.9; vec3 w=rnd(ivec3(id,key+am,77+sd*400+int(floor(uClk/stay+b.x)))); // each room keeps its own time: some change every 20 minutes or so, like a kitchen or bath, others every hour or two
  if(b.y>uDusk) return false; if(use<.5) return b.z<.02;
  if(use<2.5||home&&use>4.5){ if(use>1.5&&(c.x+key)%9==4) return b.z<.9; bool on=a.x+(h.y-.5)*.09<uHome.x&&a.y<uHome.y&&w.y<(h.x<.22?.32:use<1.5?.42:.5); return on||b.z<uHome.w; }
  if(row<1.&&use>3.5&&use<4.5) return a.x<uWork.y; return use<3.5?a.x<uWork.x&&b.z<.93:use<4.5?a.x<uWork.x*.5+.03:a.x<uWork.w; }
// 1 if a lit room has the television on, 2 if a computer. One draw a night for each room, against a share that rises and falls with the hour
int screen(ivec2 c,int key,float use){ if(use<.5||use>2.5&&use<4.5||use>5.5||use>1.5&&use<2.5&&(c.x+key)%9==4) return 0; float r=rnd(ivec3(c.x+c.y*611,key+3,int(uSeed)+900)).x; return r<uHome.z?1:r>.93?2:0; }
// where the screen stands in the window, x and y from 0 to 1 across the glass; z is 1 on it
vec3 set(vec2 r,ivec2 c,int key,int k){ vec3 z=rnd(ivec3(c.x,c.y,key+61)); vec2 h=k==1?vec2(.30,.155):vec2(.15,.105), m=vec2(.5+(z.x-.5)*(1.-2.*h.x-.1),k==1?.33:.25), u=(r-m)/h*.5+.5; return vec3(u,all(lessThan(abs(u-.5),vec2(.5)))?1.:0.); }
vec3 windows(vec2 q,int key,float use){ // q counts windows across and floors up
  vec2 fw=max(fwidth(q),1e-4); float l=max(fw.x,fw.y), p=chance(use)*uDusk, wide=use>2.5&&use<4.5?2.*officeHalf:2.*gW, tall=use>2.5&&use<4.5?.56:.5; vec3 e=vec3(0.); float far_=smoothstep(.3,.75,l);
  if(far_<1.){ ivec2 c=ivec2(floor(q)); vec2 f=fract(q)-vec2(.5,.52), h=vec2(wide,tall)*.5; vec2 m=smoothstep(h+fw*.6,h-fw*.6,abs(f)); if(lamp(c,key,use,q.y)){ vec3 z=rnd(ivec3(c.y,c.x,key+9)); float b=z.x<.45?0.:(z.x-.45)*1.5; e=tint(use,rnd(ivec3(c,key)).z)*m.x*m.y*mix(.62,1.,z.y)*mix(1.,.5,smoothstep(-fw.y,fw.y,f.y-(h.y-tall*b)))*(.82+.36*(f.y/tall+.5));
    float near_=1.-smoothstep(.004,.03,l); if(near_>0.){ vec2 r=f/vec2(wide,tall)+.5, g=vec2(floor(r.x*7.),floor(r.y*3.+.4)); vec3 s=rnd(ivec3(c.x*13+int(g.x),c.y*7+int(g.y),key+31)); float low=smoothstep(.62,.30,r.y), lampY=exp(-pow((r.y-.90)*13.,2.))*step(.25,fract(r.x*3.+.1)), item=low*mix(.35,1.,s.x); e*=mix(1.,(.38+.34*r.y)*mix(1.,item*1.1,low*.75)+lampY*.75,near_*.9); }
    int sc=screen(c,key,use); if(sc>0){ float k=m.x*m.y; vec2 r=f/vec2(wide,tall)+.5; vec3 t=set(r,c,key,sc); e=e*(sc==1?.30:.6)+k*(sc==1?vec3(.24,.36,.62):vec3(.10,.13,.17))*(.55+.45*exp(-3.*dot(r-vec2(.5,.3),r-vec2(.5,.3)))); e=mix(e,(sc==1?vec3(.72,.92,1.25):vec3(.95,1.05,1.15))*(sc==1?1.:.75+.25*step(.3,fract(t.y*4.))),t.z*k*near_*(1.-step(h.y-tall*b,f.y))); } } }
  if(far_>0.){ float k=clamp(floor(log2(l*2.2)),0.,7.), n=exp2(2.*k); vec3 r=rnd(ivec3(floor(q/exp2(k)),key*8+int(k))); float g=clamp(p+(r.x-.5)*3.2*sqrt(p*(1.-p)/n),0.,1.); g=k<.5?step(r.x,p):g; e=mix(e,tint(use,r.z)*g*wide*tall*1.25,far_); }
  return e*mix(.3,1.,uNight)*mix(1.25,2.1,far_); }
// what flickers: which set, how strongly it lights this spot, and which part of the picture this is. The page changes the picture between redraws
vec4 telly(vec2 q,int key,float use){ vec2 fw=max(fwidth(q),1e-4); float l=max(fw.x,fw.y); ivec2 c=ivec2(floor(q)); if(l>.5||use<.5||use>2.5&&use<4.5||screen(c,key,use)!=1||!lamp(c,key,use,q.y)) return vec4(0.);
  vec2 f=fract(q)-vec2(.5,.52), h=vec2(gW,.25), m=smoothstep(h+fw*.6,h-fw*.6,abs(f)); vec3 z=rnd(ivec3(c.y,c.x,key+9)), t=set(f/h*.5+.5,c,key,1); float b=z.x<.45?0.:(z.x-.45)*1.5; bool on=t.z>.5&&l<.03&&f.y<h.y-.5*b; return vec4(rnd(ivec3(c,key+71)).x,m.x*m.y*(1.-smoothstep(.3,.5,l)),on?(1.+floor(t.x*6.)+6.*floor(t.y*4.))/25.:0.,1.); }
// a cat on the sill, in meters from where it sits: how much of this spot is cat, and its eyes
vec2 cat(vec2 p,float loaf,float side,float e){ p.x*=side; float d; vec2 hd=loaf>.5?vec2(.15,.185):vec2(.0,.36);
  if(loaf>.5) d=(length((p-vec2(-.03,.09))/vec2(.21,.105))-1.)*.105; else { d=(length((p-vec2(0.,.12))/vec2(.125,.15))-1.)*.12; d=min(d,(length((p-vec2(0.,.24))/vec2(.082,.13))-1.)*.08); vec2 a=p-vec2(.08,.025), b=vec2(.17,.0); a.y-=.02*sin(a.x*14.); d=min(d,length(a-b*clamp(dot(a,b)/dot(b,b),0.,1.))-.022); }
  vec2 k=p-hd; d=min(d,(length(k/vec2(.083,.07))-1.)*.07); vec2 a=vec2(abs(k.x)-.052,k.y-.05); d=min(d,max(abs(a.x)*.86+a.y*.5-.032,-a.y-.02)); // ears
  float eye=1.-smoothstep(.009,.009+e,length(vec2(abs(k.x)-.032,(k.y-.006)*1.3))); return vec2(1.-smoothstep(-e,e,d),eye*step(e,.02)); }
// glass: how much of this spot is window, and how far its blind is down
vec2 pane(vec2 q,int key,float use){ vec2 fw=max(fwidth(q),1e-4); float l=max(fw.x,fw.y), wide=use>2.5&&use<4.5?2.*officeHalf:2.*gW, tall=use>2.5&&use<4.5?.56:.5, far_=smoothstep(.3,.75,l); vec2 f=fract(q)-vec2(.5,.52), h=vec2(wide,tall)*.5, m=smoothstep(h+fw*.6,h-fw*.6,abs(f)); ivec2 c=ivec2(floor(q)); float b=rnd(ivec3(c.y,c.x,key+9)).x; b=b<.45?0.:(b-.45)*1.5; float bar=wide>.8?1.:smoothstep(.0,fw.y*1.2,abs(f.y)-.012); return vec2(mix(m.x*m.y*mix(.55,1.,bar),wide*tall,far_),mix(smoothstep(-fw.y,fw.y,f.y-(h.y-tall*b)),.25,far_)); }
`;
export const GRAIN = `uniform highp sampler3D uLeaves; float grain(vec3 w){ float k=1.-smoothstep(12.,70.,distance(w,uCam)); return k<=0.?0.:k*((texture(uLeaves,w*.9).r-.5)+.7*(texture(uLeaves,w*.17).r-.5)); }
uniform float uPool, uWin; float spot(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
// lines between blocks or slabs, q counted in blocks; they fade out before they could shimmer
float seams(vec2 q, vec2 half_){ vec2 w=fwidth(q), e=.5-abs(fract(q)-.5), l=(1.-smoothstep(half_,half_+w*1.1,e))*(1.-smoothstep(.14,.42,w)); return max(l.x,l.y); }
// weathering: soft blotches everywhere, runs down the walls from the roof edge, dirt near the sidewalk, stains where water stands on roofs
float blot(vec3 w){ return (texture(uLeaves,w*.0071).r+.6*texture(uLeaves,w.yzx*.019+.3).r+.4*texture(uLeaves,w.zxy*.053+.7).r)*.5-.5; }
vec3 worn(vec3 c,vec3 w,vec3 n,float age,float up,float dn){
  c*=mix(vec3(1.),vec3(.90,.878,.845),min(age,1.)); float d=distance(w,uCam), k=1.-smoothstep(420.,1300.,d); if(k<=0.||age<.02) return c;
  float b=blot(w), g; vec3 soot=vec3(.36,.335,.30);
  if(n.z>.5) g=.13*smoothstep(.0,.17,b)+.04*smoothstep(-.02,-.05,b)*smoothstep(-.09,-.05,b)+.05;
  else { float t=dot(w.xy,vec2(-n.y,n.x)), f=1.-smoothstep(150.,420.,d), s=f<=0.?0.:smoothstep(.5,.82,.62*texture(uLeaves,vec3(t*.05,w.z*.0032,n.x*.31+.2)).r+.38*texture(uLeaves,vec3(t*.17,w.z*.009,n.y*.27+.6)).r); dn=max(dn,0.);
    g=.10*smoothstep(-.02,.17,b)+f*s*(.34*exp(-dn/2.2)+.13)+.16*exp(-max(up,0.)/1.1)*(.7+2.*b)+.05*exp(-dn/.5); }
  return mix(c,c*soot*1.35,clamp(g*age*k*1.25,0.,.5)); }
float pooled(vec3 w){ return mix(1.,.34,uPool*(1.-smoothstep(120.,200.,distance(w,uCam)))); }
`;
// In the 20-year view, buildings that would be replaced are cut out where a picture of their footprints, seen from above, says so
export const GONE = `uniform sampler2D uGn0,uGn1; uniform vec3 uGb0,uGb1; uniform float uFut;
bool gone(vec2 p){ if(uFut<.5) return false; vec2 a=(p-uGb0.xy)/uGb0.z; if(max(abs(a.x),abs(a.y))<.97) return texture(uGn0,a*.5+.5).r>.5; a=(p-uGb1.xy)/uGb1.z; return max(abs(a.x),abs(a.y))<.97&&texture(uGn1,a*.5+.5).r>.5; }
`;
export const goneFS = (fs, kind) => { const s = /in vec3 [^;]*\bvW\b/.test(fs) ? fs : COMMON.replace(/^#version.*$/m, '') + 'in vec3 vW; void main(){}', n = /in vec3 [^;]*\bvN\b/.test(s) ? '' : 'in vec3 vN; ', i = s.indexOf('void main(){'); return s.slice(0, i) + GONE + n + `void main(){ if(gone(vW.xy-vN.xy*${/near|far|box|tower/.test(kind) ? '.7' : '1.6'})) discard; ` + s.slice(i + 12); };
export const goneMaskVS = `precision highp float; in vec3 position; uniform vec3 uAt; void main(){ gl_Position=vec4((position.xy-uAt.xy)/uAt.z,0.,1.); }`, goneMaskFS = `precision highp float; out vec4 o; void main(){ o=vec4(1.); }`;
export const PAL_N = 28;

// plain surfaces on monuments: weathered copper, gold leaf, white steel, marble, red steel, bronzed steel, concrete, gray steel, planting, yellow, dark bronze, pale blue
const PAINT = 'const vec3 uPaint[32]=vec3[32](vec3(.6),vec3(.53,.70,.62),vec3(.86,.68,.27),vec3(.90,.91,.90),vec3(.82,.79,.72),vec3(.72,.20,.17),vec3(.64,.39,.28),vec3(.68,.67,.64),vec3(.55,.58,.60),vec3(.40,.53,.29),vec3(.86,.74,.36),vec3(.27,.31,.27),vec3(.62,.72,.80),vec3(.37,.26,.20),vec3(.40,.245,.175),vec3(.42,.47,.24),vec3(.13,.15,.17),vec3(.17,.125,.10),vec3(.36,.62,.90),vec3(.956,.942,.895),vec3(.5),vec3(.5),vec3(.5),vec3(.5),vec3(.91,.108,.055),vec3(1.,.76,.32),vec3(.29,.30,.33),vec3(.57,.30,.21),vec3(.50,.25,.195),vec3(.49,.34,.27),vec3(.70,.58,.40),vec3(.21,.26,.31));';
export const solidVS = far => COMMON + ALBEDO + FLOODV + COURTV + `
in vec4 aPos, aNrm; ${far ? '' : `in vec2 aWal, aTB; uniform highp sampler2D uFac; ${PAINT} flat out vec2 vTB;`} uniform sampler2D uTab; uniform float uS, uDeck, uShed; uniform vec2 uBlock;
out vec3 vW,vN,vC; out vec4 vF; out vec2 vP; flat out float vId, vFade, vUse, vMt, vAge, vLot, vFl; flat out int vKey;
void main(){
  vMt=-1.; vAge=.45; vLot=-1.;
  int flags=0; vec3 p; float id=aPos.w; vec4 A=vec4(0.),B=vec4(0.); vec3 c; vUse=-1.; vKey=0; vP=${far ? 'vec2(0.)' : 'aWal*.05; vTB=aTB*.02'};
  if(uDeck>.5){ p=vec3(aPos.xy*uS,aPos.z*.01); B.w=aPos.w; c=!DATA?${far ? 'uDeckC' : '(aPos.w>8.5?vec3(.67,.70,.73):uDeckC)'}:uMode<1.5?uEv[2]:vec3(.55); vId=-1.; vF=vec4(2.,0.,0.,0.); }
  else { int i=int(id+.5); ivec2 t=ivec2((i&255)*2,i>>8); A=texelFetch(uTab,t,0); B=texelFetch(uTab,t+ivec2(1,0),0); p=vec3(aPos.xy*uS,(aPos.z+32768.)*.01+A.x);
    // Work above street grade in the facade shaders. Geometry, selection and
    // the ground stay in the original survey coordinates.
    flags=int(B.w+.5);
    float grade=aNrm.w==1.?float((flags>>8)&2047)*.05:0.;
    B.w=float(flags&255);
    ${far?'':'if(aNrm.w==1.) vTB=max(vec2(0.),vTB-grade);'}
    float us=floor(B.w/16.), mx=step(7.5,us); B.w-=mx*128.; c=albedo(A.y,A.z,A.w,B.x,B.z,us-mx*8.); vId=${far ? '-1.' : 'id'}; vF=vec4((aPos.z+32768.)*.01-grade,B.z-grade,B.y,aNrm.w); float l=floor(B.w+.5); vUse=floor(l/16.); B.w=l-vUse*16.; vKey=(int(id)*37+int(A.x*20.)&16777215)|(mx>.5?16777216:0); vMt=kind(A.z); vLot=lot(A.y,A.x); if(uMode<.5) c*=.92+.16*fract(vLot*7.3); vAge=aged(A.y,float(int(id)%977)+fract(A.x))*(vMt>5.5&&vMt<6.5?.4:1.); if(uYr<2500.){ float g=A.y<1700.?0.:clamp((uYr-A.y+1.)/1.6,0.,1.); if(g<=0.||aNrm.w>4.5){gl_Position=vec4(2.,2.,2.,0.);return;} p.z=A.x+(p.z-A.x)*g*(2.-g); } }
  ${far ? '' : `if(uDeck<.5 && aNrm.w==1. && uMode<.5 && (flags>>19)>0){
      int style=flags>>19;
      vMt=style>=5 ? -63.-float(style) : -20.-float(style);
      if(style<=3) vUse=-1.;
    }
    if(uDeck<.5 && uMode<.5 && aNrm.w>2.5 && aNrm.w<3.5 && (flags>>19)>1 && (flags>>19)<4) c=vec3(.66,.64,.60); // sloped seating in the two ballparks
    if(uDeck<.5&&aNrm.w>3.5&&aNrm.w<4.5){ int k=int(aWal.x+.5); bool made=k>31; if(!DATA&&!(made&&FLAT)) c=k==58?uPaint[7]:k==59?uPaint[3]:k>=256?texelFetch(uFac,ivec2(0,k-96),0).rgb:made?vec3(.6):uPaint[k]; vP=k==31?vec2(aWal.y,vUse):vec2(0.); if(!made) vUse=-1.; vMt=k>13&&(k<26||k>30)?-float(k):-1.; vLot=-1.; if(k>=60&&k<96) vF.xy-=float((flags>>8)&2047)*.05; if(made) vP=aWal*vec2(1.,.05); vAge=.1;
      if(k==3&&aWal.y<0.){ vMt=-30.; vP=vec2((aWal.y+500.)*.01,vF.x-37.); }
    }`}
  ${far ? '' : `if(uDeck<.5&&aNrm.w>4.5){ if(uShed<.5){gl_Position=vec4(2.,2.,2.,0.);return;} p.z-=20.; vF.x-=20.; int k=int(aWal.x+.5); vLot=-1.; c=DATA?vec3(.5):k==0?vec3(.13,.31,.20):k==1?vec3(.46,.40,.32):k==2?vec3(.30,.27,.23):k==3?vec3(.42,.45,.47):vec3(.9,.88,.8); vUse=-1.; vP=vec2(0.); }`}
  ${far ? `int l=int(B.w+.5); vFade=texelFetch(uMask,ivec2(uBlock)+ivec2(l&3,l>>2),0).r; if(vFade>.996){gl_Position=vec4(2.,2.,2.,0.);return;}` : `vFade=0.;`}
  #ifdef ONLY
  if(uDeck<.5 && ((aNrm.w>3.5${far ? '' : ' && !(aNrm.w<4.5 && aWal.x>31.5)'}) || !category(int(id+.5),c))) { gl_Position=vec4(2.,2.,2.,1.); return; }
  #endif
  vN=aNrm.xyz/127.; vC=c; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vFl=uDeck<.5?floodOf(vW.xy):-1.; if(uDeck<.5&&vFl<0.&&uMode<.5&&byCourts(vW.xy)) vFl=100.; gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.));
}`;
// the Queens Museum with its roof drawn back, for the hidden opening: x runs along the building, uCut.y is how far each half has slid
export const OPENED = 'if(uCut.x>-1.&&abs(vId-uCut.x)<.5){ vec2 d=vW.xy-vec2(10965.9,4057.8), q=vec2(d.x*.38175-d.y*.92426,d.x*.92426+d.y*.38175); if(abs(q.x)<uCut.y&&(n.z>.2||abs(q.y)<25.8&&abs(q.x)<63.5)) discard; }';
// the grid of windows on a wall up close
// Rows of windows fill the wall from the ground to its own top. A stair hut, a taller wing or a roof peak above doesn't stretch them.
const WALLGRID = `if(vF.z>.9){ float g=vF.y/vF.z; if(g>2.3&&g<6.5) fh=g; } bool cut=vP.y>.01&&vP.y<1.5; if(vTB.x>0.){ float k=floor(vF.z+.25), h=vTB.x/max(k,1.); k=vF.z>.9&&vF.y-vTB.x<6.&&h>2.45&&h<6.5?k:max(1.,floor(vTB.x/fh+.5)); fh=vTB.x/k; float j=floor(vF.x/fh); cut=cut||fh<2.3||j>=k||(j>0.||vUse>=2.5)&&vTB.y>1.2&&(j+.24)*fh<vTB.y; } float cols=max(1.,floor(vP.y/2.9)); if(vP.y>2.) gP=vP.y/cols; if(vUse<2.5&&vP.y>3.6&&vP.y<9.&&vF.y<18.5){ cols=floor(vP.y/1.9+.5); gP=vP.y/cols; gW=clamp(.51/gP,.2,.31); } float w=vP.y>2.?clamp(vP.x/vP.y,.0005,.9995)*cols:-1.; q=vec2(w<0.?dot(vW.xy,vec2(-n.y,n.x))/3.+5000.:w,vF.x/fh);
  // Keep the lintel level. Move only the lowest sill up a slope. The
  // remapped coordinate also drives the blinds, glass and interior lights.
  if(q.y<1. && vTB.y>.04 && vUse<2.5){
    float sill=max(.27,(vTB.y+.51)/fh);
    if(sill>.63) cut=true;
    else if(sill>.27) q.y=clamp(.77+(q.y-.77)*.50/(.77-sill),.003,.997);
  }
  int key=KEY+int(floor(vP.y*3.+.03));`, GRID = 'vec2 q; float fh=vUse>2.5&&vUse<4.5?3.9:3.1; ' + WALLGRID.replace('KEY', '(vKey&16777215)');
const TRIM = `// Work in metres. Filter mortar in continuous coordinates, before offsetting
// alternate rows. Differentiating the offset makes an entire row flicker.
vec3 cladding(vec3 base, vec2 p, int m, float age, float rndWall){
  vec2 px=max(fwidth(p),vec2(.0001));
  float near=1.-smoothstep(.018,.085,max(px.x,px.y));
  if(near<.001) return base;
  bool brick=m==1||m==10||m==11;
  if(brick || m==2 || m==3 || m==4){
    vec2 pitch=brick?vec2(.2127,.0667):m==2?vec2(1.17,.41):vec2(1.22,.61);
    vec2 a=p/pitch;
    a.x+=.5*mod(floor(a.y),2.);
    float block=spot(floor(a)+rndWall*131.);
    vec2 q=fract(a)*pitch, dist=min(q,pitch-q);
    float joint=brick?.0046:.0034;
    vec2 seam=1.-smoothstep(joint-px*.52,joint+px*.52,dist);
    float face=max(seam.x,seam.y);
    vec3 c=base;
    if(brick){
      // Clay colour changes in the kiln. Recessed mortar stays grayer than the face.
      c*=1.+(block-.5)*vec3(.19,.23,.24);
      float faded=smoothstep(.35,.95,age);
      float value=dot(base,vec3(.28,.55,.17));
      vec3 mortar=mix(vec3(.63,.59,.53),vec3(.38,.365,.34),faded);
      mortar=mix(mortar,base,.35)*mix(.78,1.,value);
      c=mix(c,mortar,face*.79);
    } else {
      c*=1.+(block-.5)*.066;
      c*=1.-face*.36;
    }
    float lip=1.-smoothstep(.002,.009+px.y,abs(dist.y-joint));
    c*=1.+(q.y<pitch.y*.5?.08:-.15)*lip*(1.-smoothstep(.005,.028,px.y));
    return mix(base,c,near);
  }
  if(m==5){
    float course=mod(p.y,.149), a=1.-smoothstep(.001,.021+px.y,course);
    return base*(1.+near*(.06-.12*course/.149-.31*a));
  }
  if(m==6) return base;
  // Glazing, precast panels and metal cladding have aligned joints.
  vec2 pitch=m==9||m==7||m==15?vec2(1.5,3.4):m==8?vec2(2.4,1.2):vF.z>7.||vUse>2.5&&vUse<4.5&&vF.z>3.?vec2(1.5,1.):vec2(.61,.2033);
  vec2 a=p/pitch;
  return base*(1.+near*(.05*(spot(floor(a))-.5)-.16*seams(a,vec2(.0045)/pitch)));
}
// The measured stadium walls have a lot of short facets. Use a continuous
// angular coordinate around each bowl, so the pattern crosses facet edges.
vec3 arenaFront(int kind, vec3 base, vec3 n, float sh) {
  bool garden=kind==21, mets=kind==22;
  vec2 center=garden?vec2(22562.,28566.):mets?vec2(35042.,29295.):vec2(28221.,37345.);
  vec2 d=vW.xy+24000.-center;
  // Walls that face the field hold the seating decks, so they stay plain concrete.
  if(!garden && dot(n.xy,normalize(d))<-.12) return mix(base,lit(vec3(.60,.59,.57)*(1.-.10*step(.5,fract(vF.x/3.4))),n,vW,sh)+uNight*.05*vec3(1.,.9,.75),1.-smoothstep(520.,960.,distance(uCam,vW)));
  float h=vF.x, bays=garden?132.:mets?96.:86.;
  float t=atan(d.y,d.x)*(bays/6.2831853);
  float q=fract(t), x=abs(q-.5), aa=clamp(fwidth(t),.0002,.18);
  float y=max(.0004,fwidth(h));
  float glow=0.;
  vec3 wall;
  if(garden){
    // Exposed vertical precast fins above the dark glass lobby.
    float edge=min(q,1.-q), fin=smoothstep(.058-aa,.058+aa,edge);
    float face=.82+.19*smoothstep(.05,.34,q)-.17*smoothstep(.73,.97,q);
    float seal=1.-smoothstep(.014,.026+y,abs(mod(h+2.1,4.2)-2.1));
    wall=mix(vec3(.13,.14,.14),vec3(.62,.59,.53)*face,fin)*(1.-.28*seal);
    if(h<7.6){
      float post=1.-smoothstep(.034-aa,.034+aa,edge);
      float rail=1.-smoothstep(.065,.08+y,abs(h-3.3));
      wall=mix(vec3(.15,.21,.245),vec3(.34,.35,.34),max(post,rail));
      glow=(1.-max(post,rail))*.20;
    }
    if(abs(h-7.6)<.37 || h>vF.y-1.) wall=vec3(.27,.255,.24);
  } else {
    // Brick archways at Citi Field, pale stone piers at Yankee Stadium.
    float scale=mets?8.15:9.55, bay=(q-.5)*scale;
    float spring=mets?12.6:13.7, radius=scale*(mets?.38:.36);
    float arch=length(vec2(bay,max(0.,h-spring)))-radius;
    float lintel=spring+radius+1.35;
    float width=max(.01,max(aa*scale,y));
    vec3 pale=mets?vec3(.79,.72,.60):vec3(.81,.79,.73);
    wall=cladding(mets?vec3(.595,.275,.17):pale,vec2(t*scale,h),mets?1:3,.22,.43);
    float band=1.-smoothstep(.2,.2+width,min(abs(h-lintel),abs(h-4.68)));
    if(h>lintel+.2){
      float row=mod(h-lintel,4.65);
      arch=max((x-.31)*scale,abs(row-2.3)-1.37);
    }
    vec3 trim=mets?vec3(.14,.245,.205):vec3(.26,.275,.285);
    float inset=1.-smoothstep(-width*.5,width*.5,arch);
    float bars=min(abs(fract(bay/1.12+.5)-.5)*1.12,abs(fract(h/1.55+.5)-.5)*1.55);
    float metal=1.-smoothstep(.037,.06+width,bars);
    float rail=1.-smoothstep(.095,.13+width,min(abs(h-3.16),abs(h-spring)));
    float jamb=1.-smoothstep(.0,.38,abs(arch));
    vec3 glass=vec3(.115,.17,.19)*(.75+.34*smoothstep(-.05,.19,n.x)+.28*spot(vec2(floor(t),floor(h/4.6))));
    wall=mix(wall,pale,band*.90);
    wall=mix(wall,mix(glass,trim,max(metal,rail)),inset);
    wall*=1.-.29*jamb-.14*smoothstep(.41,.49,x);
    if(h<.7 || abs(h-lintel)<.24) wall=pale*.87;
    glow=inset*(1.-max(metal,rail))*(h<4.4?.47:.16)*(.55+.45*spot(vec2(floor(t),floor(h/4.6))));
  }
  vec3 L=lit(wx(wall,n,1.),n,vW,sh)+uNight*(glow*vec3(1.,.81,.58)+.095*lin(wall));
  return mix(base,L,1.-smoothstep(520.,960.,distance(uCam,vW)));
}

// The opening is on the front plane. Trace the eye ray another few inches
// to the recessed frame. Keep the opening fixed for A/Cs and window boxes.
vec3 joinery(vec3 L,vec2 q,float fh,int key,vec3 n,vec3 v,float sun,float distanceToWall,float use,vec3 wall){
  bool business=use>2.5&&use<4.5, home=use<2.5, siding=vMt==5.;
  vec2 size=vec2(gP,fh), h=(business?vec2(officeHalf,.28):vec2(gW,.25))*size;
  vec2 f=(fract(q)-vec2(.5,.52))*size, pixel=max(fwidth(q)*size,vec2(.0003));
  vec2 inset=h-abs(f);
  float px=max(pixel.x,pixel.y), detail=(1.-smoothstep(.04,.135,px))*(1.-smoothstep(74.,148.,distanceToWall));
  float edge=min(inset.x,inset.y);
  if(detail<.001||edge<-.295) return L;
  float paint=fract(float((vKey&16777215)%997)*.61803);
  float face=max(.18,abs(dot(v,n))), density=clamp(.5*px,.001,.055);
  vec2 ray=vec2(dot(v.xy,vec2(-n.y,n.x)),v.z)/face;
  float depth=business?.065:siding?.055:.135;
  vec2 rear=f+ray*depth, clear=h-abs(rear);
  vec3 ambient=amb(vec3(n.xy,0.))+uSunCol*sun*max(0.,dot(n,uSunDir));
  vec3 enamel=business?mix(vec3(.18,.20,.21),vec3(.58,.59,.57),paint):paint<.39||siding?vec3(.81,.80,.75):paint<.66?vec3(.31,.245,.20):vec3(.17,.18,.18);
  vec3 frame=lin(enamel)*ambient;
  if(edge<px){
    // Projecting stone stools and caps, or painted wood casing on clapboard.
    float wide=abs(f.x)-h.x, over=f.y-h.y, below=-f.y-h.y;
    float shadowLip=smoothstep(.07,.125,below)*(1.-smoothstep(.13,.24,below));
    vec3 stone=vMt==2.?wall*1.14:mix(wall,vec3(.71,.67,.57),.72);
    float band=1.-smoothstep(.095-density,.095+density,wide);
    float headHeight=home && (vMt==2. || vAge>.45) ? .19 : .115;
    float head=1.-smoothstep(-density,density,abs(over-.5*headHeight)-.5*headHeight);
    float sill=1.-smoothstep(-density,density,abs(below-.05)-.05);
    if(!business){
      L*=1.-.42*band*detail*shadowLip;
      vec3 surround=siding?frame:lin(stone)*ambient;
      float moulding=1.+.29*(1.-smoothstep(.004,.022+px,abs(below-.018)))-.21*smoothstep(.072,.1,below);
      moulding*=1.-.19*(1.-smoothstep(.004,.016+px,abs(over-.039)));
      float casing=siding||vMt==2.?1.-smoothstep(.05,.08,wide):0.;
      float mask=max(band*max(head,sill),casing*step(0.,inset.y));
      L=mix(L,surround*moulding,mask*detail);
    }else if(vMt==15.){
      L*=1.-detail*.28*(1.-smoothstep(.0,.05+px,-edge));
    }
    if(edge<=0.) return L;
  }
  vec3 room=rnd(ivec3(ivec2(floor(q)),key+148));
  float reveal=min(clear.x,clear.y);
  float border=min(reveal,edge);
  // The top of a reveal is in shade. The inner edge picks up less skylight.
  vec3 jamb=lin(wall)*ambient*(clear.y<clear.x?(rear.y>0.?.42:.98):.67);
  jamb*=.56+.44*smoothstep(-.09,.0,-edge);
  float y=rear.y, x=abs(rear.x);
  float split=business?abs(x)-.023:abs(y)-.036;
  if(business){
    if(vMt==-24.) split=min(split,abs(y)-.034);
    if(gP>3.7) split=min(split,abs(x-h.x*.5)-.018);
    if(paint>.37) split=min(split,abs(y-.55*h.y)-.022);
  } else {
    if(paint<.25 || h.x>.83) split=min(split,x-.018);
    if(home && paint<.16 && y>0.) split=min(split,abs(y-.49*h.y)-.014);
  }
  float sash=business?.05:.062;
  float edging=min(border-sash,split);
  float mask=1.-smoothstep(-density,density,edging);
  float trim=.83+.31*smoothstep(.025,.053,border)+.20*(1.-smoothstep(.003,.018+pixel.y,abs(y-.029)));
  vec3 glass=L;
  if(edge>.018 && reveal>.012){
    float down=rnd(ivec3(ivec2(floor(q.yx)),key+9)).x;
    float blind=h.y*(1.-3.*max(0.,down-.45));
    float shade=smoothstep(blind-pixel.y,blind+pixel.y,y);
    float slat=1.-smoothstep(.008,.04,pixel.y);
    glass*=1.+.32*(room.x-.5)+shade*slat*.14*cos((y-blind)*161.);
    // Reflect a darker street below the roofline and lighter sky above it.
    if(business){
      float stopY=h.y*(.45-.81*room.y);
      float screen=smoothstep(stopY-pixel.y,stopY+pixel.y,y);
      glass+=uSky*screen*(room.z>.62?.064:.007)*(.6+.4*room.x);
      glass*=.86+.23*smoothstep(-h.y,h.y,y);
    }
    // Sky above, a darker reflected roofline below, broken across panes.
    vec3 r=reflect(v,n);
    float horizon=.10+.22*spot(floor(r.xy*5.+floor(vW.xy/75.)));
    float shine=smoothstep(horizon-.065,horizon+.065,r.z+(x/h.x-.5)*.055);
    glass+=uSky*(.015+.065*shine)*(.5+.5*room.z)*(1.-shade*.48);
    if(home&&room.y<.64){
      float curtain=smoothstep(h.x*(.51+.29*room.z)-pixel.x,h.x*(.59+.29*room.z)+pixel.x,x+.09*y*y);
      float fold=.73+.27*cos(x*65.)*(1.-smoothstep(.012,.062,pixel.x));
      vec3 cloth=mix(vec3(.62,.53,.44),vec3(.83,.83,.77),room.x);
      glass=mix(glass,lin(cloth)*ambient*fold*mix(.54,.14,uNight)+glass*.30,curtain*(1.-shade)*smoothstep(.17,.55,face)*.85);
    }
    // Reflected masonry across the street, sampled along the reflected ray.
    // Align the bays across adjacent windows and give each pane a small tilt.
    if(uNight<.98 && face>.22){
      float depthAcross=business?24.:16.;
      vec2 across=vec2(dot(vW.xy,vec2(-n.y,n.x)),vF.x)+ray*depthAcross+(room.xy-.5)*.34;
      vec2 bay=across/vec2(2.66,3.23);
      vec2 b=abs(fract(bay)-.5);
      float roofline=business?38.:14.+12.*paint;
      float other=1.-smoothstep(roofline-.34,roofline+.34,across.y);
      float win=1.-smoothstep(.19,.24,max(b.x,b.y*.78));
      float light=.63+.31*fract(floor(bay.x)*.26);
      vec3 brick=mix(vec3(.36,.22,.15),vec3(.67,.61,.49),paint)*light;
      vec3 reflected=lin(mix(brick,vec3(.14,.20,.24),win))*ambient;
      float visible=detail*smoothstep(.22,.36,face)*(1.-smoothstep(.028,.132,px/face));
      glass=mix(glass,reflected,visible*other*(.28+.18*(1.-face))*(1.-.75*shade)*(1.-uNight));
      if(home && room.x>.68){
        // A shaded wall and a strip of warm ceiling set back behind the sash.
        vec2 inside=rear+ray*2.7;
        float ceiling=smoothstep(h.y+.38,h.y+.56,inside.y);
        float corner=smoothstep(1.38,1.55,abs(inside.x));
        vec3 back=vec3(.84,.71,.53)*(.019+.042*ceiling)*(1.-.55*corner);
        glass+=back*visible*(1.-shade)*(.65+.35*room.y)*(1.-uNight);
      }
    }
    glass*=.58+.42*smoothstep(.025,.15,border);
  }
  vec3 paneColor=mix(glass,frame*trim,mask);
  paneColor=mix(jamb,paneColor,smoothstep(-density,density,reveal));
  // Some masonry houses have iron guards outside the garden-level sash.
  // The grille stays at the face of the opening as the view moves past it.
  if(home && !siding && q.y<1. && (vTB.y>.78 || (vAge>.45 && paint<.28))){
    float spacing=h.x*2./max(4.,floor(h.x*2./.123+.5));
    float upright=abs(mod(f.x+h.x+.5*spacing,spacing)-.5*spacing)-.010;
    float straps=abs(abs(f.y)-h.y*.67)-.017;
    float iron=1.-smoothstep(-density,density,min(upright,straps));
    paneColor=mix(paneColor,ambient*vec3(.014,.016,.018),iron*(1.-smoothstep(.02,.058,px)));
  }
  return mix(L,paneColor,detail*smoothstep(0.,density,edge));
}
`;
// The new towers of Gowanus: each style's wall color and the spacing of its columns, the color between floors and the floor height, the window's share of its bay and floor,
// where the first full floor starts, how windows are shaped, the color of any band and how many floors apart, the glass and how many panes across. Read by eye from photographs.
// Shapes: 0 plain, 1 some arched, 2 rounded corners, 3 arches on the top row, 4 no windows, ribbed, 5 no windows, panels
const FACADE = `
const vec4 fA[26]=vec4[26](vec4(.88,.85,.79,2.1),vec4(.25,.26,.28,2.4),vec4(.58,.34,.26,3.),vec4(.21,.25,.29,1.6),vec4(.52,.60,.65,1.6),vec4(.13,.15,.19,3.4),vec4(.80,.80,.78,3.6),vec4(.80,.75,.67,4.6),vec4(.80,.80,.78,2.),vec4(.36,.33,.30,2.),
 vec4(.57,.53,.48,3.1),vec4(.52,.32,.22,3.2),vec4(.75,.73,.69,2.7),vec4(.87,.86,.83,3.9),vec4(.66,.32,.23,3.8),vec4(.62,.58,.47,3.2),vec4(.25,.26,.27,3.),vec4(.56,.56,.55,1.2),vec4(.76,.70,.60,3.4),vec4(.37,.17,.14,3.6),
 vec4(.17,.18,.20,2.6),vec4(.70,.54,.29,.9),vec4(.66,.64,.60,5.2),vec4(.80,.79,.76,2.),vec4(.60,.68,.73,1.5),vec4(.63,.41,.31,3.3));
const vec4 fB[26]=vec4[26](vec4(.30,.29,.28,3.05),vec4(.36,.37,.39,3.05),vec4(.58,.34,.26,3.05),vec4(.16,.19,.22,3.2),vec4(.40,.48,.53,3.),vec4(.13,.15,.19,3.05),vec4(.80,.80,.78,3.05),vec4(.80,.75,.67,3.05),vec4(.30,.31,.32,2.95),vec4(.26,.25,.24,3.),
 vec4(.57,.53,.48,3.),vec4(.52,.32,.22,3.05),vec4(.75,.73,.69,3.05),vec4(.87,.86,.83,3.05),vec4(.66,.32,.23,3.05),vec4(.62,.58,.47,3.1),vec4(.25,.26,.27,3.05),vec4(.5,.5,.5,3.),vec4(.76,.70,.60,3.05),vec4(.37,.17,.14,3.1),
 vec4(.17,.18,.20,3.05),vec4(.6,.45,.24,3.),vec4(.66,.64,.60,4.),vec4(.80,.79,.76,3.),vec4(.42,.50,.55,3.),vec4(.63,.41,.31,3.05));
const vec4 fC[26]=vec4[26](vec4(.60,.68,5.,0.),vec4(.66,.70,5.,0.),vec4(.60,.66,5.,3.),vec4(.95,.82,5.6,0.),vec4(.95,.84,5.,0.),vec4(.82,.76,5.,0.),vec4(.80,.74,4.6,0.),vec4(.80,.64,5.,0.),vec4(.78,.80,4.4,0.),vec4(.80,.80,4.6,0.),
 vec4(.52,.60,4.6,0.),vec4(1.,.54,5.,0.),vec4(.58,.72,5.,1.),vec4(.76,.74,5.,2.),vec4(.78,.74,4.,0.),vec4(.52,.58,5.,0.),vec4(.4,.5,4.,5.),vec4(1.,1.,0.,4.),vec4(.80,.76,4.6,0.),vec4(.72,.74,4.6,0.),
 vec4(.74,.76,4.6,0.),vec4(1.,1.,0.,4.),vec4(.80,.74,.6,0.),vec4(1.,1.,0.,5.),vec4(.97,.86,5.,0.),vec4(.66,.68,5.6,0.));
const vec4 fD[26]=vec4[26](vec4(.88,.85,.79,7.),vec4(0.),vec4(0.),vec4(.26,.30,.34,1.),vec4(.6,.68,.72,1.),vec4(0.),vec4(.86,.86,.84,1.),vec4(0.),vec4(.86,.86,.84,2.),vec4(.72,.69,.64,3.),
 vec4(0.),vec4(.60,.38,.27,1.),vec4(0.),vec4(0.),vec4(0.),vec4(0.),vec4(0.),vec4(0.),vec4(0.),vec4(0.),vec4(0.),vec4(0.),vec4(0.),vec4(0.),vec4(.66,.73,.77,1.),vec4(.70,.68,.64,4.));
const float fE[26]=float[26](2.,2.,2.,1.,1.,2.,2.,3.,1.,1.,2.,2.,1.,2.,2.,1.,1.,1.,3.,4.,2.,1.,4.,1.,1.,2.);
uniform highp sampler2D uFac; // walls numbered 96 and up have their row in walls.js
// Tall windows for a house of worship. Its walls, their heights and the roofs beside them are measured. The windows are drawn to fit them.
vec3 nave(vec3 n,float sh,vec3 L,float u,float W,float H,float lo,float seed){
  float h=vF.x-lo, S=H-lo, away=distance(vW,uCam); if(W<1.9||S<3.2||h>S||h<0.) return L;
  float rows=S>14.?floor(S/9.+.5):1., th=S/rows, row=min(floor(h/th),rows-1.), P0=seed>1.?floor(seed)*.1:mix(3.5,4.8,fract(seed*7.)); seed=fract(seed); float cols=max(1.,floor(W/P0+.5)); float pitch=W/cols, col=min(floor(u/pitch),cols-1.); vec2 p=vec2(u-(col+.5)*pitch,h-row*th), px=max(fwidth(vec2(u,h)),vec2(1e-4)); float aa=max(px.x,px.y)*.75;
  bool mid=cols>2.5&&cols<5.5&&mod(cols,2.)>.5&&abs(col-(cols-1.)*.5)<.1, modern=P0>4.8?false:vAge<.3&&vAge>0.&&vMt>-90.; float hw=min(pitch*(mid?.34:.23),mid?1.9:1.05), y0=max(row<.5&&lo<1.?1.5:.5,th*(lo>1.?.16:.24)), y1=th*(mid?.92:.86), ys=modern?y1:seed<.62?y1-1.732*hw:y1-hw; if(ys<y0+.3) return L;
  float x=abs(p.x), d=p.y<ys?max(x-hw,y0-p.y):modern?max(x-hw,p.y-ys):seed<.62?length(vec2(x+hw,p.y-ys))-2.*hw:length(vec2(x,p.y-ys))-hw; float soft=smoothstep(.25,.7,max(px.x/pitch,px.y/th)), open=mix(1.-smoothstep(-aa,aa,d),1.7*hw*(y1-y0)/(pitch*th),soft);
  float near_=1.-smoothstep(120.,420.,away); vec3 stone=lit(vec3(.70,.66,.58),n,vW,sh); L=mix(L,stone,.55*near_*(1.-smoothstep(.22,.22+aa*2.,d))*(1.-soft)); float side=dot(uSunDir.xy,vec2(-n.y,n.x));
  if(cols>1.5&&!modern){ float b=pitch*.5-x; L*=1.+near_*(1.-soft)*(1.-smoothstep(.34,.34+aa,b))*(abs(u-floor(u/pitch+.5)*pitch)<.36?(sign(side)*(u-floor(u/pitch+.5)*pitch)>.2?-.16:.07):0.); } // the flat buttress between windows
  vec3 v=normalize(vW-uCam), r=reflect(v,n); float fc=abs(dot(n,v)); int key=(vKey&16777215)+int(W*3.+.03)*7; vec2 g=vec2(floor((p.x+hw)/.34),floor(p.y/.42)); vec3 z=rnd(ivec3(int(g.x)+int(col)*31,int(g.y)+int(row)*57,key)); vec3 tone=z.x<.32?vec3(.20,.34,.80):z.x<.5?vec3(.80,.16,.12):z.x<.72?vec3(.95,.62,.18):z.x<.84?vec3(.18,.55,.34):vec3(.92,.86,.70); float fine=1.-smoothstep(.12,.45,px.x); tone=mix(vec3(.60,.50,.42),tone,fine);
  vec3 glass=(vec3(.016,.02,.028)+tone*.022*uSky)+lin(skyc(vec3(r.xy,max(r.z,.02))))*(.07+.45*pow(1.-fc,4.)); glass*=mix(1.,smoothstep(.0,.3,-d)*.5+.5,near_*(1.-soft));
  float bars=max(hw>.62?1.-smoothstep(.05,.05+aa,abs(mod(p.x+hw,hw*(mid?.6667:1.))-0.)):0.,1.-smoothstep(.03,.03+aa,abs(mod(p.y,1.26)-.63)))*(1.-smoothstep(.1,.35,px.x))*(1.-soft);
  vec3 e=rnd(ivec3(vKey&16777215,3,int(uSeed))); if(uDusk>0.) glass+=tone*uDusk*(e.x<.6?1.:.10)*(uClk>21.+2.*e.y?.12:1.)*mix(.3,1.,uNight)*(.35+.3*z.y); glass=mix(glass,lit(vec3(.30,.29,.27),n,vW,sh),bars*.85);
  gGlass=open; return mix(L,glass,clamp(open,0.,1.));
}
vec3 facade(vec3 n,float sh){
  int k=clamp(int(-vMt-31.5),0,25), own=int(.5-vMt)-96; vec4 A,B,C,D,E;
  if(own>=0){ A=texelFetch(uFac,ivec2(0,own),0); B=texelFetch(uFac,ivec2(1,own),0); C=texelFetch(uFac,ivec2(2,own),0); D=texelFetch(uFac,ivec2(3,own),0); E=texelFetch(uFac,ivec2(4,own),0); k=99; }
  else { A=fA[k]; B=fB[k]; C=fC[k]; D=fD[k]; E=vec4(fE[k],0.,0.,0.); } float W=vTB.x, H=vTB.y, h=vF.x, u=vP.y, away=distance(vW,uCam); vec2 px=max(fwidth(vec2(u,h)),vec2(1e-4));
  int shape=int(C.w+.5); vec3 wall=A.rgb*(1.-.05*exp(-max(h,0.)*.3)), v=normalize(vW-uCam);
  if(shape>7) return nave(n,sh,lit(wall,n,vW,sh),u,W,H,C.z,floor(A.a*10.+.5)+(shape==9?.3:.8));
  if(shape>3){ float t=u/A.a, w=px.x/A.a; wall*=shape==4?1.-.30*(1.-smoothstep(.12,.12+w*1.5,abs(fract(t)-.5)))*(1.-smoothstep(.2,.6,w))-.07*smoothstep(.2,.6,w):1.-.14*(1.-smoothstep(.02,.02+w*1.5,abs(fract(t)-.5)))*(1.-smoothstep(.1,.4,w)); return lit(wall,n,vW,sh); }
  float gr=C.z, floors=max(1.,floor((H-gr-.9)/B.a+.5)), fh=max(2.4,(H-gr-.9)/floors), row=floor((h-gr)/fh), cols=max(1.,floor(W/A.a+.5)), pitch=W/cols; bool base=h<gr;
  if(base){ row=-1.; fh=gr; } if(base&&k!=22&&shape!=1){ cols=max(1.,floor(cols*.5+.5)); pitch=W/cols; }
  float col=min(floor(u/pitch),cols-1.); vec2 p=vec2(u-(col+.5)*pitch,base?h-gr*.5:h-gr-(row+.5)*fh), half_=base?vec2(pitch*.42,gr*.40):vec2(pitch*C.x,fh*C.y)*.5; if(C.x>.99&&!base) half_.x=pitch;
  int key=KEY+int(W*3.+.03)*7; ivec2 cell=ivec2(int(col)+(n.x+n.y*.37>0.?300:0),int(row)+2); vec3 r3=rnd(ivec3(cell,key));
  float big=max(px.x/pitch,px.y/fh), soft=smoothstep(.22,.6,big), aa=max(px.x,px.y)*.75;
  float r=shape==2&&!base?min(half_.x,half_.y)*.42:0.; if(p.y>0.&&!base&&(shape==1&&r3.x<.24||shape==3&&row>floors-1.5)) r=half_.x;
  vec2 q=abs(p)-half_+r; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r, open=1.-smoothstep(-aa,aa,d);
  bool none=W<1.7||C.x<.02||h>H-.75||h<.05||!base&&row>=floors||base&&H<gr+1.; if(none) open=0.;
  float avg=none?0.:min(1.,4.*half_.x*half_.y/(pitch*fh)); open=mix(open,avg,soft);
  // between windows, one above the other, the wall can be a second color
  float span=none?0.:(1.-smoothstep(half_.x-aa,half_.x+aa,abs(p.x)))*(1.-soft); if(!base) wall=mix(wall,B.rgb,span); else if(k==25) wall=vec3(.70,.69,.66); else if(k!=22) wall*=.86;
  if(D.a>.5&&!base){ float f=D.a*fh, y=mod(h-gr+.18,f), b=(1.-smoothstep(.34-px.y,.34+px.y,y))*(1.-smoothstep(.5,2.,px.y)); wall=mix(wall,D.rgb,b); open*=1.-b*(1.-soft); }
  if(k==2||k==10||k==12||k==15||k==19||k==25||E.y>.5){ float m=1.-smoothstep(.008,.05,px.y); if(m>0.){ float y=h/.076; vec2 g=vec2(u/.203+.5*mod(floor(y),2.),y); wall*=mix(1.,.9+.2*rnd(ivec3(floor(g),3)).x,m)*(1.-.16*m*smoothstep(.36,.46,abs(fract(g.y)-.5))); } }
  float near_=1.-smoothstep(90.,320.,away); wall*=1.-near_*.20*(1.-smoothstep(0.,.22,d))*step(0.,d)*step(p.y,-half_.y)*(1.-soft);
  vec3 L=lit(wall,n,vW,sh); if(open<=0.) return L;
  vec3 r_=reflect(v,n); float fc=abs(dot(n,v)), gz=(.10+.62*pow(1.-fc,4.))*(k==3||k==4||k==24||E.z>.5?1.45:1.); vec3 sky=lin(skyc(vec3(r_.xy,max(r_.z,.02))));
  vec3 glass=mix(vec3(.012,.017,.023),lin(vec3(.70,.69,.65))*(uSky*.5+uSunCol*.18*sh),step(.55,r3.y)*.16*smoothstep(-half_.y,half_.y,p.y+half_.y*(r3.z*1.6-.6)))+sky*gz;
  if(k==4||k==24) glass+=lin(vec3(.42,.52,.58))*(uSky*.30+uSunCol*.10*sh);
  if(own>=0&&E.z>.5) glass+=lin(E.z<1.5?vec3(.40,.51,.58):E.z<2.5?vec3(.20,.23,.26):E.z<3.5?vec3(.36,.29,.21):vec3(.33,.48,.45))*(uSky*.30+uSunCol*.10*sh);
  if(E.w>0.&&!base) glass*=mix(1.,.30,step(r3.z,E.w)*(1.-soft)+E.w*soft); // panes that open, darker and scattered over a mirrored wall
  // set back in the wall: shade under the top edge and on the sunny side, a dark frame, and bars between panes
  float side=dot(uSunDir.xy,vec2(-n.y,n.x)); glass*=mix(1.,(.5+.5*smoothstep(.05,.28,half_.y-p.y))*(.7+.3*smoothstep(.03,.2,half_.x-sign(side)*p.x)),near_*(1.-soft));
  float n_=base?max(2.,E.x):E.x, pane=2.*half_.x/n_, bar=n_>1.5?abs(mod(p.x+half_.x+pane*.5,pane)-pane*.5):9.; float frame=max(smoothstep(-.075-aa,-.075+aa,d),1.-smoothstep(.03-aa*.5,.03+aa,bar))*(1.-smoothstep(.12,.4,px.x))*(1.-soft); if(k==19) frame=max(frame,(1.-smoothstep(.02,.02+aa,abs(mod(p.y+half_.y,.75)-.375)))*(1.-smoothstep(.1,.3,px.x)));
  glass=mix(glass,lit(vec3(.13,.14,.15),n,vW,sh),frame*.9);
  if(uDusk>0.){ float use=base?3.:2., chance_=chance(use)*uDusk; vec3 on=vec3(0.); if(soft<1.&&lamp(cell,key,use,row+1.)){ vec3 z=rnd(ivec3(cell.yx,key+9)); on=tint(use,z.z)*mix(.55,1.,z.y)*(.62+.38*smoothstep(-half_.y,half_.y,p.y))*mix(1.,.5,z.x<.45?0.:step(half_.y*(1.6-2.2*z.x),p.y)); int sc=screen(cell,key,use); if(sc>0) on=on*.35+vec3(.20,.30,.50); on*=1.-frame*.85; }
    if(soft>0.){ float k_=clamp(floor(log2(max(big,.01)*2.2)),0.,7.), n2=exp2(2.*k_); vec3 y=rnd(ivec3(floor(vec2(cell)/exp2(k_)),key*8+int(k_))); float g=clamp(chance_+(y.x-.5)*3.2*sqrt(chance_*(1.-chance_)/n2),0.,1.); on=mix(on,tint(use,y.z)*(k_<.5?step(y.x,chance_):g)*.8,soft); }
    glass+=on*mix(.3,1.,uNight)*1.25; }
  gGlass=open; return mix(L,glass,open);
}`;
// Use a separate color material only on the relevant wall triangles.
// The other passes keep the original mesh, building IDs and vertex shader.
export const towerFS = COMMON + LIGHT + NIGHT + GRAIN + `
uniform int uBursts; float gGlass=0.;
// While fireworks are up, the spare channel says how much of each spot is window glass: none, half or all. Water and wet pavement use lower values.
#define MARK_GLASS if(uBursts>0&&uMode<.5) o.a=1.-floor(2.*clamp(gGlass,0.,1.)+.5)/255.;
flat in vec2 vTB;
in vec3 vW,vN,vC; in vec4 vF; in vec2 vP;
flat in float vId, vFade, vUse, vMt, vAge, vLot;
flat in int vKey;
uniform float uFade, uFloors;
#define KEY (vKey&16777215)
${TRIM}
${highRise}
layout(location=0) out vec4 o;
void main(){
  if(ign(gl_FragCoord.xy)>=uFade) discard;
  vec3 n=normalize(vN);
  float s=uNight<.999?shadow(vW,n):1.;
  vec3 L=towerGlass(int(.5-vMt),n,s);
  if(uFloors>.5 && vF.z>.9) {
    float r=vF.x*vF.z/max(1.,vF.y);
    L*=1.-.35*rib(repeatLine(r,1.),.025,fwidth(r));
  }
  if(uDusk>0.) L+=lin(vC)*street(vW.xy,vF.x)*.62*pooled(vW);
  if(vId>-.5&&abs(vId-uSel)<.5) L=L*.45+vec3(.56,.32,.025);
  o=finish(L,vW);
  MARK_GLASS
}`;
// the lit tops of the Empire State Building, above the 72nd floor, and the Chrysler Building. site/spires.js sets the colors for the night
const CROWN = `uniform vec4 uEsb; uniform vec3 uEsbC[4]; uniform float uChr;
vec3 crowns(vec3 n,float h){
  vec2 e=vW.xy-vec2(-766.8,4331.8);
  if(uEsb.x>0.&&h>266.&&dot(e,e)<1700.){
    int c=int(uEsb.y+.5), pat=int(uEsb.z+.5), mast=int(uEsb.w+.5), z=h<290.?0:h<319.?1:h<381.?2:3; vec3 k;
    float base=z==0?266.:z==1?290.:z==2?319.:381., f=(h-base)/(z==0?24.:z==1?29.:62.), band=mod(floor((h-266.)/5.6),2.);
    if(pat==1){ k=c<3||z==0?(band<.5?uEsbC[0]:uEsbC[1]):z==1||c<4?uEsbC[2]:uEsbC[3]; }
    else k=c<2?uEsbC[0]:c==2?uEsbC[z<1?0:1]:c==3?uEsbC[min(z,2)]:uEsbC[z];
    float g=1.;
    if(pat==2){ vec2 q=vec2(dot(vW.xy,vec2(-n.y,n.x))/2.4,h/3.2); vec3 r=rnd(ivec3(floor(q),7)); g=mix(.35+1.5*step(.62,r.x),.92,smoothstep(.3,.8,max(fwidth(q.x),fwidth(q.y)))); if(c==4) k=uEsbC[int(r.y*3.99)]; }
    if(h>319.&&mast==1) k=h>362.?mix(vec3(1.,.55,.10),vec3(1.,.20,.02),smoothstep(362.,392.,h)):vec3(1.,.93,.80);
    if(h>319.&&mast==2){ float s=fract(h/15.+atan(e.y,e.x)/6.2832); k=mix(vec3(.02,.62,.10),vec3(1.,.05,.03),smoothstep(.30,.24,s)); }
    float side=.62+.38*abs(dot(n.xy,vec2(.8746,-.4848))), row=mix(.72+.28*smoothstep(.2,.45,abs(fract(h/3.7)-.5)),.88,smoothstep(.2,.6,fwidth(h)/3.7));
    return k*uEsb.x*g*(n.z>.55?.30:side*row*mix(1.5,.62,clamp(f,0.,1.)));
  }
  e=vW.xy-vec2(103.8,4685.4);
  if(uChr>0.&&h>228.&&dot(e,e)<420.&&n.z<.8){
    // triangular windows in seven nested arches on each face
    vec2 A=vec2(.8746,-.4848), B=vec2(.4848,.8746); float a=abs(dot(n.xy,A))>abs(dot(n.xy,B))?dot(e,B):dot(e,A), w=max(fwidth(h),fwidth(a)), soft=smoothstep(.25,1.1,w);
    for(int i=0;i<7;i++){ float k=float(i), R=10.6-k*1.42, H=236.+k*5.6; vec2 p=vec2(a,(h-H)*.86); float r=length(p); if(p.y<0.) r=abs(p.x);
      if(r<R){ float t=(R-r)/1.75; if(t>1.) return vec3(0.); float s=p.y<0.?h/2.1:atan(p.y,p.x)*R/2.1, d=abs(fract(s)-.5)*2., on=smoothstep(t+.12+w*.4,t-.06-w*.4,d)*step(.04,t); return vec3(1.,.84,.58)*uChr*mix(on*2.1,.85,soft); } }
  }
  return vec3(0.);
}
`;
export const solidFS = far => COMMON + LIGHT + NIGHT + GRAIN + FLOODF + COURTF + `
uniform int uBursts; float gGlass=0.;
// While fireworks are up, the spare channel says how much of each spot is window glass: none, half or all. Water and wet pavement use lower values.
#define MARK_GLASS if(uBursts>0&&uMode<.5) o.a=1.-floor(2.*clamp(gGlass,0.,1.)+.5)/255.;
${far ? '' : 'flat in vec2 vTB;'} in vec3 vW,vN,vC; in vec4 vF; in vec2 vP; flat in float vId, vFade, vUse, vMt, vAge, vLot, vFl; flat in int vKey; uniform vec3 uUses[7];
#define KEY (vKey&16777215)
 ${far?'':TRIM+FACADE+'uniform sampler2D uRoofs; uniform vec4 uAerial,uRoofMap;'}
 uniform float uFade, uFloors, uDeck; ${far ? '' : 'uniform vec2 uCut;'} layout(location=0) out vec4 o;
${CROWN}
void main(){
  ${far ? `if(ign(gl_FragCoord.xy)<vFade) discard;` : `if(ign(gl_FragCoord.xy)>=uFade) discard;`}
  #ifdef ONLY
  if(uDeck>.5 && (zone(vW.xy)&2)==0) discard;
  vec3 paint=uDeck>.5 ? vec3(1.,.59,.30) : vC;
  if (vId>=0. && abs(vId-uSel)<.5) paint=vec3(1.);
  o=vec4(paint*(.77+.23*dot(normalize(vN),vec3(-.38,.42,.82))),1.);
  return;
  #endif
  if(FLAT&&uDeck<.5&&uBk>.5&&ign(gl_FragCoord.xy+3.)<smoothstep(1700.,1750.,distance(vW,uCam))) discard;
  vec3 n=normalize(vN), wall=vC; if(uMode<.5&&uDeck<.5&&vLot>-.5&&n.z>(vUse>.5&&vUse<1.5?.3:.8)){ float r=fract(vLot*31.7); wall=n.z<.96&&vUse>.5&&vUse<1.5?(r<.3?vec3(.47,.46,.45):r<.55?vec3(.57,.50,.44):r<.78?vec3(.55,.57,.59):r<.94?vec3(.66,.62,.56):vec3(.56,.37,.31)):(r<.42?vec3(.80,.795,.78):r<.68?vec3(.89,.88,.86):r<.84?vec3(.67,.66,.64):r<.95?vec3(.75,.72,.66):vec3(.50,.49,.48)); if(uOld>.5&&n.z>.96){ float q=fract(vLot*71.3); if(q<.24){ vec2 g=vW.xy/vec2(1.08,2.3), f=fract(g), e=fwidth(g); float on=smoothstep(.02,.02+e.x,f.x)*smoothstep(.02,.02+e.x,1.-f.x)*smoothstep(.22,.22+e.y,f.y)*step(fract(vW.x/19.),.9)*step(fract(vW.y/16.),.88), k=smoothstep(.25,.7,e.y); wall=mix(wall*.72,vec3(.09,.13,.22)+.04*step(.5,fract(f.y*4.)),mix(on,.6,k)); } else if(q<.34) wall=mix(vec3(.37,.46,.26),vec3(.50,.52,.31),spot(floor(vW.xy/1.7))*.6+.4*spot(floor(vW.xy/6.))); } } // roofs: shingles on houses, silver coat, gravel or tar on flat ones. Drawn, not recorded. In 20 years some have solar panels or plants
  ${far?'':`if(uAerial.w>.5 && uMode<.5 && n.z>.94 && vLot>-.5 && vMt>=0. && uDeck<.5 && vF.w<3.5){
    vec2 uv=mat2(uRoofMap.xy,uRoofMap.zw)*(vW.xy-uAerial.xy)+.5;
    float edge=max(abs(uv.x-.5),abs(uv.y-.5));
    if(edge<.5){
      vec4 photo=texture(uRoofs,uv);
      // Use reflectance and texture, suppressing deep shadows already in the flight.
      float light=dot(photo.rgb,vec3(.30,.59,.11));
      vec3 roof=mix(vec3(light),photo.rgb,.65);
      roof=roof*.85+.095;
      wall=mix(wall,roof,.76*photo.a*(1.-smoothstep(.36,.50,edge))*smoothstep(.06,.29,light));
    }
  }`}
  vec3 fc_=vC; if(uMode>4.5&&vKey>=16777216){ float up=step(.55,n.z); fc_=mix(vC,FLAT?uFl[4]:uUses[4],up>.5?hatch(vW.xy,4.6):1.-smoothstep(4.1,4.1+fwidth(vF.x)+.001,vF.x)); }
  vec3 c=FLAT?(uDeck>.5?uFl[11]:fc_*(1.+.13*(fract(float(KEY)*.6180339)-.5))):wx(uMode<.5?worn(wall,vW,n,vAge,vF.x,vF.y-vF.x):fc_,n,uDeck>.5?.3:1.); ${far ? '' : OPENED}
  ${far ? '' : `if(vId>-.5&&abs(vId-uSel)<.5) c=FLAT?vec3(.04,.04,.05):mix(c,vec3(1.,.82,.25),.85);
  if(uFloors>.5&&vF.w>.5&&vF.w<1.5&&vF.z>.9){ float fh=vF.y/vF.z; if(fh>2.2&&fh<7.5){ float q=vF.x/fh, w=fwidth(q); float ln=1.-smoothstep(0.,1.,abs(fract(q+.5)-.5)/max(w,.02)); c*=1.-.32*ln*(1.-smoothstep(.12,.5,w)); } }`}
  ${far ? '' : `if(uMode<.5&&vMt>-.5&&vF.w>.5&&vF.w<1.5&&abs(n.z)<.3){ float dc=distance(vW,uCam); if(dc<220.){ // courses and joints within a couple of hundred meters, for scale. Bricks go on walls recorded or estimated to be brick
    float k=1.-smoothstep(110.,220.,dc);
    vec2 metres=vec2(vP.y>0.?vP.x:dot(vW.xy,vec2(-n.y,n.x)),vF.x);
    c=mix(c,cladding(c,metres,int(vMt+.5),vAge,vLot),k);
    c*=1.-k*.16*exp(-max(vF.x,0.)*2.6); float t=vF.y-vF.x; if(vF.z>1.5&&t>-.05){ float f=fwidth(t)+.01; c*=1.+k*(.07*smoothstep(.34+f,.34,t)-.22*smoothstep(.34-f,.34,t)*smoothstep(.46+f,.42,t)); } } }`}
  ${far ? '' : `if(uMode<.5&&vMt<-13.5){ int k=int(.5-vMt); vec2 a=vec2(dot(vW.xy,vec2(-n.y,n.x)/max(length(n.xy),.01)),vF.x); // Barclays Center: slatted rust-colored panels, a planted roof in long strips and a glass front
    if(k==14&&abs(n.z)<.9){ vec2 P=vec2(1.5,.5), e=fwidth(a)/P+.001, f=fract(a/P); float slot=smoothstep(.05,.05+e.x*1.5,f.x)*smoothstep(.0,e.x*1.5,.99-f.x)*smoothstep(.60-e.y,.60+e.y,f.y), far_=smoothstep(.2,.8,e.y); c*=mix(mix(1.1,.4,slot),.83,far_)*(1.+.26*(1.-smoothstep(.3,1.,e.x))*(spot(floor(a/vec2(4.5,2.5)))-.5))*mix(1.,.86,.5+.5*sin(a.x*.11+a.y*.4)); }
    if(k==15){ float q=dot(vW.xy,vec2(.966,-.259))/5.2, w=fwidth(q); c=mix(c,vec3(.55,.42,.27),.35*smoothstep(.55,.9,spot(floor(vW.xy/2.3)))); c*=1.-.38*(1.-smoothstep(.035,.035+w*1.5,abs(fract(q)-.5)))*(1.-smoothstep(.1,.4,w)); }
    if(k==16){ vec2 e=fwidth(a)/vec2(1.8,3.)+.001, f=abs(fract(a/vec2(1.8,3.))-.5); float bar=max(smoothstep(.47-e.x,.47,f.x),smoothstep(.48-e.y,.48,f.y))*(1.-smoothstep(.2,.7,e.x)); c=mix(c,vec3(.26,.27,.28),bar); } }`}
  float s=uNight<.999?shadow(vW,n):1.; if(uMode<.5) c*=1.+.16*grain(vW); vec3 L=lit(c,n,vW,s);${far ? '' : `
  if((vMt<-31.5&&vMt>-57.5||vMt<-95.5)&&uMode<.5&&uDeck<.5&&abs(n.z)<.3&&abs(vId-uSel)>.5) L=facade(n,s);
  if(vMt==-30. && uMode<.5 && abs(vId-uSel)>.5){
    float r=length(vP), px=clamp(length(fwidth(vP))*.42,.009,.14);
    float mark=abs(fract(atan(vP.x,vP.y)*1.9098593+.5)-.5)*.84;
    float ink=(1.-smoothstep(.04-px,.04+px,mark))*smoothstep(1.34-px,1.34+px,r);
    ink=max(ink,smoothstep(1.65-px,1.65+px,r));
    for(int i=0;i<2;i++){
      float a=uClk*(i==0?.523598776:6.2831853);
      vec2 d=vec2(sin(a),cos(a));
      float h=i==0?1.03:1.45, w=i==0?.108:.071;
      float dist=length(vP-d*clamp(dot(vP,d),-.19,h));
      ink=max(ink,1.-smoothstep(w-px,w+px,dist));
    }
    ink=max(ink,1.-smoothstep(.14-px,.14+px,r));
    L=mix(L+vec3(.94,.72,.38)*.64*uDusk,vec3(.018,.015,.012),ink);
  }
  if(vMt<=-21. && vMt>=-23. && abs(n.z)<.28 && abs(vId-uSel)>.5) L=arenaFront(int(.5-vMt),L,n,s);
  if(uMode<.5&&vMt<-13.5){ int k=int(.5-vMt); if(k==24||k==25) L+=lin(c)*(.18+1.92*uNight); if(k==19) L+=lin(c)*uNight*vec3(.23,.205,.165)*(.35+.65*exp(-abs(vF.x-13.)*.15)); if(k==18) L+=lin(vC)*mix(.12,1.5,uNight); if(k==16){ vec3 v=normalize(vW-uCam),r=reflect(v,n); vec2 a=vec2(dot(vW.xy,vec2(-n.y,n.x)),vF.x)/vec2(1.8,3.); L+=lin(skyc(vec3(r.xy,max(r.z,.02))))*(.04+.26*pow(1.-abs(dot(n,v)),4.))*(vF.x<9.?.45:1.)+vec3(1.,.72,.42)*(.03+uNight*.42)*(.55+.45*spot(floor(a))); } if(k==17&&n.z<-.5) L+=lin(vC)*vec3(1.,.8,.55)*uNight*.5; }`}
  if(vFl>=0.&&uDusk>0.) L+=vFl>50.?courts(vW,n,vF.x,c):lin(c)*flood(vFl,vW,n,vF.x);
  ${far ? '' : `if(vMt<-30.5&&vMt>-31.5&&vP.x>.5&&uDusk>0.&&uMode<.5&&abs(n.z)<.5){ gGlass=1.; // a pane drawn by hand: lit or dark for the evening on the same hours as other buildings of its use, and more often where the building is lit up outside
    vec3 r=rnd(ivec3(int(vP.x+.5),KEY,int(uSeed)+700+(uClk>25.5?17:0))); float use=vP.y, share=max(chance(use),vFl>=0.&&vFl<50.?.6*(1.-smoothstep(23.,26.,uClk)):0.); if(use>-.5&&r.x<share&&r.y<uDusk*1.2) L+=tint(use,r.z)*mix(.42,.85,r.y)*(vFl>=0.&&vFl<50.?.8:1.); }`}
  if(uMode<.5&&uDusk+uWin>0.){ if(uDusk>0.) L+=lin(c)*street(vW.xy,vF.x)*(vF.w>1.5?.5:n.z>.5?.05:.62)*pooled(vW); ${far ? '' : 'if(vUse>6.5&&vUse<7.5){ if(vF.w>.5&&vF.w<1.5&&abs(n.z)<.3) { bool k=vP.y<.01; L=nave(n,s,L,k?dot(vW.xy,vec2(-n.y,n.x))+30000.:vP.x,k?60000.:vP.y,vTB.x>0.?vTB.x:vF.y,max(vTB.y,0.),fract(vLot*53.7)); } } else '}if(vUse>-.5&&vF.w>.5&&vF.w<1.5&&vF.x>.6&&abs(n.z)<.3){ vec2 q;
    float fh=vUse>2.5&&vUse<4.5?3.9:3.1; ${far ? `q=vec2(dot(vW.xy,vec2(-n.y,n.x))/3.+5000.,vF.x/fh); int key=int(floor(dot(vW.xy,n.xy)/12.));` : `${WALLGRID}`}
    if(${far ? '' : 'cut||'}vUse<1.5&&vF.z<2.75&&q.y>=2.95){} else { vec3 v=normalize(vW-uCam); float fc=abs(dot(n,v)), w=distance(vW,uCam);
      ${far ? '' : `if(vMt==-24.) officeHalf=.32;
      if(vMt==-24. && w<780. && abs(vId-uSel)>.5){
        // The Empire State Building's vertical limestone piers frame dark
        // metal spandrels. Carry their rhythm through each tower setback.
        float x=abs(fract(q.x)-.5), t=smoothstep(.319,.333+fwidth(q.x),x);
        float rib=1.-smoothstep(.0,.023+fwidth(q.x),abs(x-.38));
        vec3 stone=vec3(.79,.75,.69)*(1.-rib*.17);
        L=mix(L,lit(mix(vec3(.31,.32,.32),stone,t),n,vW,s),1.-smoothstep(580.,780.,w));
      }
      if(uWin>0.&&w<1900.){ float pu=vMt>14.5?3.:vUse; vec2 g=pane(q,key,pu); vec3 r=reflect(v,n); float gz=.07+.62*pow(1.-fc,4.); vec3 gl=mix(vec3(.012,.016,.021),lin(vec3(.70,.69,.65))*(uSky*.5+uSunCol*.18*s),g.y*.45)+lin(skyc(vec3(r.xy,max(r.z,.02))))*gz*mix(.45,1.,smoothstep(-.1,.3,r.z)); float tr=1.-smoothstep(70.,190.,w); if(tr>0.){ vec2 qw=max(fwidth(q),1e-4), W=pu>2.5&&pu<4.5?vec2(officeHalf,.28):vec2(gW,.25), f=fract(q)-vec2(.5,.52), p2=vec2(gP,fh); // glass set back in the wall, with frames, sills and lintels
        vec2 i=(W-abs(f))*p2; float top=(W.y-f.y)*p2.y, sx=dot(uSunDir.xy,vec2(-n.y,n.x)); gl*=mix(1.,smoothstep(.05,.16,top)*.58+.42,tr)*mix(1.,mix(.6,1.,smoothstep(.03,.11,(W.x-sign(sx)*f.x)*p2.x)),tr); gl=mix(gl,L*.6,tr*.8*(1.-smoothstep(.035,.035+qw.x*3.,i.x)*smoothstep(.035,.035+qw.y*fh,i.y)));
        if(pu<2.5||pu>4.5){ float bx=1.-smoothstep(.05,.05+qw.x*1.5,abs(f.x)-W.x), d=(-W.y-f.y)*p2.y, u=(f.y-W.y)*p2.y, e=.01+qw.y*fh; L*=1.+tr*bx*(.12*smoothstep(-e,e,d)*smoothstep(.13+e,.13-e,d)-.28*smoothstep(.13-e,.13+e,d)*smoothstep(.24,.13,d)+.08*smoothstep(-e,e,u)*smoothstep(.2+e,.2-e,u)); if(d>.1){ float sx2=f.x*p2.x; L*=1.-tr*bx*vAge*.34*exp(-(d-.13)/.42)*smoothstep(.1,.16,d)*smoothstep(.34,.7,texture(uLeaves,vec3((f.x+floor(q.x))*p2.x*.12,floor(q.y)*.13,.4)).r); } } }
      gGlass=g.x*uWin; L=mix(L,gl,g.x*uWin*(vUse<.5?.3:.96)*(1.-smoothstep(1000.,1900.,w))); }`}
      if(uDusk>0.) L+=windows(q,key,vUse)*smoothstep(.02,.22,fc);
      ${far ? '' : `if(uWin>0.&&w<148.&&vUse>.5) L=joinery(L,q,fh,key,n,v,s,w,vMt>14.5?3.:vUse,wall);
      if(uWin>0.&&w<170.&&vUse>.5&&vUse<2.5){ ivec2 cc=ivec2(floor(q)); int id=cc.x+cc.y*611; vec3 h=rnd(ivec3(id,key+5,4000)); if(h.x<.045&&!(vUse>1.5&&(cc.x+key)%9==4)){ vec3 g=rnd(ivec3(id,key+6,int(uSeed)*50+int(floor(uClk/.7+h.y)))); if(g.x<.35&&rnd(ivec3(cc.y,cc.x,key+9)).x<.75){ // one window in 22 has a cat, which sits there about a third of the time
        vec2 f=fract(q)-vec2(.5,.52), wd=max(fwidth(q),1e-4), a=vec2(gW,.25), p=vec2((f.x-(g.y-.5)*.17)*gP,(f.y+.25)*fh-.03); float e=max(wd.x*gP,wd.y*fh), in_=step(abs(f.x),a.x-.012)*step(abs(f.y),a.y); vec2 k=cat(p,step(.6,g.z),h.z>.5?1.:-1.,e)*in_*(1.-smoothstep(110.,170.,w));
        float r=fract(h.x*900.); vec3 fur=r<.3?vec3(.012,.012,.014):r<.5?vec3(.13,.13,.135):r<.7?vec3(.42,.17,.05):r<.88?vec3(.17,.115,.07):vec3(.62,.60,.56); if(r>.3&&r<.88) fur*=.82+.36*smoothstep(.2,.6,abs(fract(p.y*13.+.25*sin(p.x*30.))-.5)*2.); if(r<.18) fur=mix(fur,vec3(.6),(1.-smoothstep(.03,.05,length((p-vec2(0.,.22))*vec2(1.,.55))))*step(g.z,.6));
        bool on=uDusk>0.&&lamp(cc,key,vUse,q.y); L=mix(L,fur*(uSky*.75+uSunCol*.3*s+(on?vec3(.22,.17,.11):vec3(.03)*uDusk)),k.x*.94); L+=k.x*k.y*vec3(.55,.75,.22)*mix(.18,.55,uNight); } } }`} } } }
  ${far ? '' : 'if(vF.w>5.5) L+=vec3(1.,.86,.6)*1.6*uDusk;'}
  if(FLAT&&vUse>-.5) L+=lin(c)*vec3(1.,.86,.62)*uNight*chance(vUse)*(n.z>.55?1.15:.8); // at night, brighter where more windows would be lit
  if(!DATA&&uDeck<.5&&uDusk+uChr>0.) L+=crowns(n,vF.x);
  if(DATA && vUse>=0.) L=mix(L,lin(c),.49);
  ${far ? '' : 'if(!FLAT&&vId>-.5&&abs(vId-uSel)<.5) L+=vec3(.48,.25,.015);'}
  o=finish(L,vW);
  MARK_GLASS
}`;
// televisions, drawn once when the view comes to rest: see telly()
export const tvFS = COMMON + NIGHT + `
in vec3 vW,vN; in vec4 vF; flat in vec2 vTB; in vec2 vP; flat in float vId, vUse; flat in int vKey; uniform float uDeck; uniform sampler2D uD; uniform vec2 uNF; layout(location=0) out vec4 o;
float lz(float z){ z=z*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
void main(){ o=vec4(0.); vec3 n=normalize(vN); if(vUse<.5||uDeck>.5||vF.w<.5||vF.w>1.5||vF.x<.6||abs(n.z)>.3||distance(vW,uCam)>750.) return; ${GRID}
  if(cut||vUse<1.5&&vF.z<2.75&&q.y>=2.95) return; vec4 t=telly(q,key,vUse); if(t.y<=0.) return; if(lz(texelFetch(uD,ivec2(gl_FragCoord.xy),0).r)<lz(gl_FragCoord.z)*.996-.05) return; o=t; }`;
export const depthFS = `precision highp float; void main(){}`;
export const depthFadeFS = COMMON + `flat in float vFade; void main(){ if(vFade>.5) discard; }`;
export const pickFS = COMMON + PICKOUT + `in vec3 vW; flat in float vId; void main(){ pick(vW,vId); }`;

// small buildings, far away: one box each
export const boxVS = COMMON + ALBEDO + `
in vec3 position, normal; in vec4 aA, aB, aC; uniform vec2 uBlock; out vec3 vW,vN,vC; out vec4 vF; out vec2 vP; flat out float vId, vFade, vUse, vMt, vAge, vLot, vFl; flat out int vKey;
void main(){ vFl=-1.; vMt=-1.; vAge=.45; vLot=lot(aC.x==0.?0.:aC.x+1799.,aA.z*.05);
  vP=vec2(0.); vUse=floor(aC.w+.5); vKey=0; int l=int(aB.w+.5); vFade=texelFetch(uMask,ivec2(uBlock)+ivec2(l&3,(l>>2)&3),0).r; if(vFade>.996){gl_Position=vec4(2.,2.,2.,0.);return;}
  float a=aB.z/256.*3.14159265, c=cos(a), s=sin(a); vec2 q=position.xy*aB.xy*.25; float h=aA.w*.125; if(uYr<2500.){ float g=aC.x==0.?0.:clamp((uYr-aC.x-1798.)/1.6,0.,1.); if(g<=0.){gl_Position=vec4(2.,2.,2.,0.);return;} h*=g*(2.-g); } vec3 p=vec3(aA.xy*.05+vec2(q.x*c-q.y*s,q.x*s+q.y*c),aA.z*.05+position.z*h);
  vN=vec3(normal.x*c-normal.y*s,normal.x*s+normal.y*c,normal.z); vC=albedo(aC.x==0.?0.:aC.x+1799.,aC.y,float((l>>4)&7),(aC.z-128.)==127.?99.:(aC.z-128.)/20.,h,vUse); if(uMode<.5) vC*=.92+.16*fract(vLot*7.3); vAge=aged(aC.x==0.?0.:aC.x+1799.,fract(aA.x*.013)+aA.y*.01); vF=vec4(position.z*h,h,1.,abs(normal.z)<.5?1.:0.); vId=-1.;
  #ifdef ONLY
  if(!category(gl_InstanceID,vC)) { gl_Position=vec4(2.,2.,2.,1.); return; }
  #endif
  vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.));
}`;

export const blockVS = wall => COMMON + `
${wall ? 'in vec2 position; in vec4 aE,aF;' : 'in vec3 position; in vec2 aT;'} out vec3 vW,vN; flat out vec2 vT; flat out float vB;
void main(){ vB=${wall ? 'aF.x*.1+6.' : '0.'}; ${wall ? 'vW=vec3(mix(aE.xy,aE.zw,position.x),mix(aF.x,aF.y,position.y)*.1); vec2 d=aE.zw-aE.xy; vN=vec3(normalize(vec2(d.y,-d.x)+1e-5),0.); vT=aF.zw;' : 'vW=vec3(position.xy,position.z*.1); vN=vec3(0.,0.,1.); vT=aT;'} gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const blockFS = COMMON + LIGHT + NIGHT + `
in vec3 vW,vN; flat in vec2 vT; flat in float vB; layout(location=0) out vec4 o;
void main(){ if(ign(gl_FragCoord.xy+3.)>=smoothstep(1700.,1750.,distance(vW,uCam))) discard; vec3 n=normalize(vN), c; int k=int(vT.x+.5); bool mx=k>7; if(mx) k-=8; c=uFl[k]; if(mx) c=mix(c,uFl[4],n.z>.55?hatch(vW.xy,distance(vW,uCam)<5000.?17.:34.):1.-step(6.,vW.z-vB)); c*=1.+.13*(fract(vT.y*.6180339)-.5); vec3 L=lit(c,n,vW,1.); L+=lin(c)*vec3(1.,.86,.62)*uNight*chance(float(k))*(n.z>.55?1.15:.8); o=finish(L,vW); }`;
export const groundVS = `precision highp float; in vec2 aPos; in vec4 aCls; uniform vec3 uView; uniform vec2 uOff; uniform vec3 uPal[29]; out vec3 vC; void main(){ vC=uPal[int(aCls.x+.5)]; gl_Position=vec4((aPos*.02+uOff-uView.xy)/uView.z,0.,1.); }`;
// the land cover survey under the mapped streets: crisp outlines close up, averaged colors from a distance
export const coverVS = `precision highp float; in vec2 aPos; uniform vec3 uView; uniform vec2 uOff; out vec2 vP; void main(){ vP=aPos*.02+250.; gl_Position=vec4((aPos*.02+uOff-uView.xy)/uView.z,0.,1.); }`;
export const coverFS = `precision highp float; precision highp int; in vec2 vP; uniform sampler2D uCls,uCol; uniform vec3 uCov[8]; uniform float uMpp,uSoil; out vec4 o; void main(){
  if(uMpp>.8){ vec4 c=texture(uCol,vP/500.); if(c.a<.02) discard; o=c; return; }
  ivec2 i=ivec2(floor(vP)); vec2 f=vP-vec2(i)-.5; vec3 wx=vec3(.5*(.5-f.x)*(.5-f.x),.75-f.x*f.x,.5*(.5+f.x)*(.5+f.x)), wy=vec3(.5*(.5-f.y)*(.5-f.y),.75-f.y*f.y,.5*(.5+f.y)*(.5+f.y)); float w[8]=float[8](0.,0.,0.,0.,0.,0.,0.,0.), dirt=0.;
  for(int a=0;a<3;a++) for(int b=0;b<3;b++){ int k=int(texelFetch(uCls,clamp(i+ivec2(a-1,b-1),ivec2(0),ivec2(499)),0).r*255.+.5); float q=wx[a]*wy[b]; if(k==8){ dirt+=q; k=2; } w[k]+=q; }
  if(uSoil>.5){ if(dirt<.01) discard; for(int k=0;k<8;k++) if(k!=2&&w[k]>w[2]) discard; if(dirt<.25) discard; o=vec4(uCov[2],1.); return; } // the second pass: infields, over the fields' own color
  int m=0; for(int k=1;k<8;k++) if(w[k]>w[m]) m=k; if(m==0) discard; o=vec4(uCov[m],1.); }`;
export const groundFS = `precision highp float; in vec3 vC; out vec4 o; void main(){ o=vec4(vC,1.); }`;

export const terrainVS = COMMON + `
in vec4 aPos, aNrm; uniform float uS,uTide; out vec3 vW,vN; out float vD; flat out float vId;
void main(){ vec3 p=vec3(aPos.xy*uS*1.0005,aPos.z*.05); vD=aPos.w*.05; if(vD>.05&&abs(p.z)<.3) p.z+=uTide*smoothstep(.1,1.5,vD); // tidal water rises and falls, pinned at the bank
  // a hair wider than its square, so neighbors overlap and no gap opens between them
  vN=aNrm.xyz/127.; vId=-1.; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.)); }`;
// A sidewalk the way it gets built: each stretch of frontage poured at its own time, with its own color, slab size and joints. W: the nearest street's direction, a point on it and how likely old bluestone is.
const WALK = `
uniform float uDay;
uniform vec4 uPh[17];
uniform vec3 uFc[17];
// Fixed world cells. Moving the camera, changing the light or reloading a
// street never reshuffles the paper. Only shade the very few occupied cells.
vec4 scatter(vec2 cell){
  uvec4 a=uvec4(ivec4(cell.xyyx))*uvec4(1597334677u,3812015801u,2798796415u,197830471u);
  a=(a^a.yxwz^(a.zwxy>>8u))*2246822519u;
  return vec4(a^(a>>16u))*(1./4294967296.);
}
vec2 swivel(vec2 d,float angle){
  float h=cos(angle),s=sin(angle);
  return mat2(h,s,-s,h)*d;
}
vec3 sweep(vec3 c,vec2 x,int bits,bool sidewalk,float gutter,float fade,float px){
  float grade=float((bits>>(sidewalk?6:2))&15);
  float chance=(sidewalk?.015:.0015)+gutter*.053;
  vec2 q=x/.95;
  vec4 h=scatter(floor(q));
  if(h.x<chance*(.63+.105*grade)){
    vec2 p=swivel((fract(q)-.5-.61*(h.yz-.5))*.95,h.w*6.283);
    float t=fract(h.y*73.), r=fract(h.z*31.), d;
    vec3 ink;
    if(t<.24){
      // A tipped paper cup, flared at the rim, with a dark opening.
      float w=.036+.12*p.x;
      d=max(abs(p.x)-.061,abs(p.y)-w);
      ink=mix(vec3(.93,.90,.81),vec3(.24,.39,.52),1.-smoothstep(.018,.023,abs(p.x+.012)));
      ink*=.96-.27*clamp(p.y/max(w,.02),-1.,1.);
      float rim=length(vec2(2.6*(p.x-.06),p.y))-.043;
      d=min(d,rim);
      if(rim<0.) ink=mix(vec3(.28,.21,.15),vec3(.96,.93,.88),smoothstep(-.009,-.003,rim));
    } else if(t<.53){
      // A wrapper with a crimped foil end.
      d=max(abs(p.x)-.075,abs(p.y+.007*sin(p.x*69.))-.037);
      ink=r<.46?vec3(.68,.23,.13):r<.73?vec3(.18,.40,.53):vec3(.82,.57,.17);
      if(abs(p.x)>.059) ink=vec3(.71,.69,.63);
      else if(abs(p.x+.5*p.y)<.013) ink=vec3(.91,.82,.66);
      ink*=.86+.16*sin(170.*p.y-60.*p.x);
    } else {
      // A creased receipt or torn scrap of paper, with a few lines of print.
      p*=.86+.53*r;
      d=max(abs(p.x)-.081+.008*sin(205.*p.y),abs(p.y-.19*p.x)-.046);
      ink=mix(vec3(.74,.68,.54),vec3(.98,.96,.90),h.w);
      ink*=p.x+p.y>.018?.78:1.;
      if(abs(p.y)<.027 && p.x<.03 && px<.012) ink*=.88+.12*cos(450.*p.x);
    }
    c*=1.-.22*fade*(1.-smoothstep(.002,.011+px,d));
    c=mix(c,ink,fade*(1.-smoothstep(-px,px,d)));
  }
  float canopy=float((bits>>10)&31)/31.;
  if(canopy>0. && uDay>265. && uDay<365.){
    int kd=(bits>>15)&31;
    float since=uDay+(float(bits>>20)-7.5)-uPh[kd].y;
    float fall=smoothstep(-28.,3.,since)*(1.-smoothstep(6.,35.,since));
    q=(x+vec2(10.,-6.))/.315;
    h=scatter(floor(q));
    if(h.x<fall*canopy*((sidewalk?.31:.065)+.51*gutter)){
      vec2 p=swivel((fract(q)-.5-.32*(h.yz-.5))*.315,h.w*6.283);
      float size=(.045+.043*fract(h.z*237.))*(kd==2?.58:kd==1?1.14:1.);
      vec2 a=p/size;
      // The tree groups used for canopy color also suggest the blade.
      float w=(.38+.21*h.z)*(1.-a.x*a.x);
      float d=abs(a.y)-w;
      if(kd==1 || kd==7 || kd==10){ // plane and maple
        float lobe=cos(5.*atan(a.y,a.x+.001));
        d=length(a)-.72-.22*lobe-.07*a.x;
      } else if(kd==9){ // ginkgo fan
        d=max(length(a+vec2(.60,0.))-1.29+.16*(1.-smoothstep(.0,.14,abs(a.y))),abs(a.y)-.91*(a.x+.60));
      } else if(kd==3 || kd==11) d=abs(a.y)-w*(.93+.28*sin(15.*a.x+4.*abs(a.y)));
      d=min(d,max(abs(a.x+.82)-.33,abs(a.y)-.035))*size;
      vec3 leaf=mix(uFc[kd],vec3(.44,.26,.105),clamp(.45*h.z+since*.019,0.,.82));
      leaf*=.86+.28*h.y+(a.y>.0?.06:-.07);
      leaf+=.095*(1.-smoothstep(.02,.09,abs(a.y)));
      c*=1.-.22*fade*(1.-smoothstep(.001,.009+px,d));
      c=mix(c,leaf,fade*(1.-smoothstep(-px,px,d)));
    }
  }
  return c;
}
float edge(float e, float w, float half_){ return (1.-smoothstep(half_,half_+w*1.1,e))*(1.-smoothstep(.14,.42,w)); }
vec3 walk(vec3 c, vec2 x, vec4 W, float k){
  vec2 u=vec2(cos(W.x),sin(W.x)), v=vec2(-u.y,u.x), d=x-W.yz; float t=dot(d,u), s=dot(d,v), sd=s<0.?-1.:1., a=abs(s), wtx=abs(dot(dFdx(x),u))+abs(dot(dFdy(x),u)), wsx=abs(dot(dFdx(x),v))+abs(dot(dFdy(x),v));
  vec2 id=floor(W.yz*3.)+sd*17.; float stone=mod(W.w,4.), L=stone>.5?13.4:26.8; float b=floor(t/L), h=spot(vec2(b,id.x+id.y*.37)), n=h<.38?1.:h<.8?2.:stone>.5?2.:4.; // one, two or four neighbors to a stretch
  float t1=(t/L-b)*n, m=floor(t1); vec2 key=vec2(b*4.+m,id.x*.61+id.y); float f=t1-m, w0=L/n, r1=spot(key), r2=spot(key+3.1), r3=spot(key+7.7), r4=spot(key+11.3);
  float odds=stone>1.5?.42:stone>.5?.16:.012, tint=stone>1.5?.30:.05; bool blue=r1<odds, dark=!blue&&r1<odds+tint; float tt=f*w0, g=0., cut=0.; vec3 k0=c;
  float col=blue?1.35+.5*r2:r2<.62?1.524:r2<.82?1.22:1.83; // slab width out from the building line: 5 feet for most, 4 or 6 for some
  float p=(a+r4*col)/col, ri=floor(p), pf=p-ri; float len=blue?1.1+1.5*spot(vec2(ri,key.x)):r3<.8?1.524:1.22, q=(tt+(blue?len*spot(vec2(ri+5.,key.y)):.35*r3))/len, ci=floor(q), qf=q-ci; vec2 cell=vec2(ci+key.x*7.,ri+key.y);
  float ep=(.5-abs(pf-.5))*col, eq=(.5-abs(qf-.5))*len, es=min(tt,w0-tt); float one=spot(cell);
  if(blue){ c=mix(vec3(.50,.53,.55),vec3(.56,.55,.52),r3)*(.90+.20*one); c=mix(c,mix(vec3(.47,.44,.42),vec3(.60,.61,.60),spot(cell+4.)),step(.72,spot(cell+8.))*.7); }
  else { c*=.90+.17*r3; c*=mix(vec3(1.02,1.,.955),vec3(.975,1.,1.03),r4); if(dark) c*=vec3(.70,.725,.745); c*=1.+k*.055*(one-.5); float re=spot(cell+7.); c*=1.+k*(re>.955?(dark?.20:.09):re<.05?-.13:0.); } // now and then one slab is newer or older than its neighbors
  float jw=blue?.004+.007*r4:.0025+.003*r4, js=max(edge(ep,wsx,jw),edge(eq,wtx,jw)), deep=blue?.42:.16+.16*r2;
  if(!blue&&r4>.45){ float bd=max(edge(abs(ep-.055),wsx,.002),edge(abs(eq-.055),wtx,.002)); c*=1.+k*(.055*(1.-smoothstep(.05,.06,min(ep,eq)))*(1.-smoothstep(.02,.08,max(wsx,wtx)))-.07*bd); } // the smooth border a trowel leaves beside each joint
  c*=1.-k*deep*js; c*=1.-k*.30*edge(es,wtx,.008); // where one pour stops and the next starts
  if(spot(cell+2.)<(blue?.10:.07)&&k>0.){ vec2 z=vec2(qf-.5,pf-.5)*vec2(len,col); float an=6.283*spot(cell+6.), l=dot(z,vec2(cos(an),sin(an)))+.13*(texture(uLeaves,vec3(x*.35,.5)).r-.5)+.05*(texture(uLeaves,vec3(x*1.7,.3)).r-.5); c*=1.-k*.34*edge(abs(l),max(wsx,wtx),.004); } // a cracked slab
  return c;
}
`;
export const terrainFS = far => COMMON + LIGHT + NIGHT + GRAIN + COURTV + COURTF + (far ? '' : WALK) + `
in vec3 vW,vN; in float vD; uniform float uFade; uniform vec3 uShal,uDeep; uniform float uDepthK; uniform vec2 uSwim; uniform vec3 uShut[3]; uniform sampler2D uAll; uniform sampler2D uWet; uniform float uWetOn,uWNear,uElev; uniform vec3 uPav; uniform highp sampler2D uWay; uniform vec4 uWayC; uniform vec2 uWFar; uniform vec3 uWc[3]; layout(location=0) out vec4 o;
vec3 hyp(float h){ const float s[8]=float[8](0.,5.,10.,20.,40.,80.,160.,400.); const vec3 k[8]=vec3[8](vec3(.18,.42,.50),vec3(.27,.58,.56),vec3(.47,.70,.52),vec3(.71,.78,.50),vec3(.89,.78,.45),vec3(.87,.59,.33),vec3(.70,.37,.25),vec3(.45,.20,.20)); vec3 c=k[0]; for(int i=0;i<7;i++) c=mix(c,k[i+1],clamp((h-s[i])/(s[i+1]-s[i]),0.,1.)); return c; }
${far ? `uniform sampler2D uImg; uniform vec3 uImgB; uniform vec2 uBlock; uniform float uHas; float near(vec2 t){ return (t.x<0.||t.y<0.||t.x>=96.||t.y>=96.)?0.:texelFetch(uMask,ivec2(floor(t)),0).r; }` : `uniform sampler2D uC0,uC1,uC2; uniform vec4 uCB0,uCB1,uCB2;`}
vec3 all_(vec2 w){ vec2 u=(w+vec2(24000.,26000.))/vec2(48000.,50000.); return texture(uAll,vec2(u.x,1.-u.y)).rgb; }
void main(){
  vec2 x=vW.xy; vec3 c=all_(x);
  ${far ? `vec2 t=(x+24000.)/500.; vec2 w=min((abs(dFdx(x))+abs(dFdy(x)))/500.,vec2(.06)); float m=min(min(near(t+w),near(t-w)),min(near(t+vec2(w.x,-w.y)),near(t+vec2(-w.x,w.y)))); if(ign(gl_FragCoord.xy)<m) discard; // runs a pixel under the near squares, so smoothed edges never let the dark through
  vec2 u=(x-uImgB.xy)/2000.; vec3 ci=texture(uImg,vec2(u.x,1.-u.y)).rgb; c=mix(c,ci,uHas);`
  : `if(ign(gl_FragCoord.xy)>=uFade) discard;
  vec2 a0=(x-uCB0.xy)/uCB0.z,a1=(x-uCB1.xy)/uCB1.z,a2=(x-uCB2.xy)/uCB2.z; vec4 s2=texture(uC2,a2*.5+.5),s1=texture(uC1,a1*.5+.5),s0=texture(uC0,a0*.5+.5);
  float e2=max(abs(a2.x),abs(a2.y)),e1=max(abs(a1.x),abs(a1.y)),e0=max(abs(a0.x),abs(a0.y));
  c=mix(c,s2.rgb/max(s2.a,.01),(1.-smoothstep(.94,.99,e2))*step(.5,s2.a)); c=mix(c,s1.rgb/max(s1.a,.01),(1.-smoothstep(.9,.98,e1))*step(.5,s1.a)); c=mix(c,s0.rgb/max(s0.a,.01),(1.-smoothstep(.9,.98,e0))*step(.5,s0.a));`}
  float pl=smoothstep(.40,.48,c.b-c.r), pf=0., wt=smoothstep(.12,.19,c.b-c.r)*(1.-pl); vec3 n=normalize(vN); // pl: a swimming pool
  #ifdef ONLY
  float grey=dot(c,vec3(.3,.6,.1));
  vec3 ground=mix(vec3(.075,.098,.13),vec3(.25,.28,.32),smoothstep(.28,.92,grey));
  if ((uOnly&64)!=0 && (zone(x)&1)!=0) ground=vec3(.38,.81,.53)*(.7+.3*grey);
  if ((uOnly&4096)!=0 && (zone(x)&4)!=0) ground=vec3(.79,.64,.48)*(.7+.3*grey);
  if ((uOnly&8192)!=0 && (zone(x)&8)!=0) ground=mix(ground,vec3(.97,.39,.68)*(.7+.3*grey),.42);
  o=vec4(mix(ground,vec3(.042,.09,.15),wt),1.);
  return;
  #endif
  if(pl>0.){ float sw=distance(x,vec2(1852.,9647.))<62.?uSwim.y:uSwim.x, q=texture(uLeaves,vec3(x*.045,.4)).r-.5, e=abs(texture(uLeaves,vec3(x*.31,.6)).r+.5*texture(uLeaves,vec3(x*.83,.2)).r-.75), dc=distance(vW,uCam); for(int i=0;i<3;i++) if(distance(x,uShut[i].xy)<uShut[i].z) sw=0.; pf=pl*step(.5,sw)*step(sw,1.5); // 0 empty, 1 filled, 2 rink, 3 lawn
    vec3 k=sw<.5?vec3(.66,.75,.78)*(1.-.5*max(q,0.)-.16*smoothstep(.1,.5,texture(uLeaves,vec3(x*.013,.9)).r-.3)):sw<1.5?mix(vec3(.325,.715,.80),vec3(.35,.74,.815),smoothstep(-.25,.25,q))+.06*(1.-smoothstep(.0,.06,e))*(1.-smoothstep(15.,70.,dc)):sw<2.5?vec3(.85,.90,.925)-.05*q:vec3(.69,.745,.65)+.05*q; c=mix(c,k,pl); }
  ${far ? '' : `if(wt>0.){ float k=1.-exp(-max(vD,.1)/uDepthK); c=mix(c,mix(uShal,uDeep,k),wt); }`}
  n=normalize(mix(n,vec3(0.,0.,1.),wt)); if(DATA) c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*(wt>.5?.55:.62),.85);
  if(uMode<.5){ float lu=dot(c,vec3(.3,.59,.11)); c*=mix(vec3(1.),vec3(.81,.80,.775),smoothstep(.735,.760,lu)*(1.-smoothstep(.788,.806,lu))*(1.-smoothstep(.03,.06,max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b)))*(1.-wt)*(1.-pl)); } // paved yards and lots, a shade darker than sidewalks
  vec3 clean=c; // before stains, snow and rain, so streetlight falls evenly
  float pave=(1.-smoothstep(.57,.70,dot(c,vec3(.3,.59,.11))))*(1.-smoothstep(.05,.10,max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b)));
  ${far ? '' : `if(uMode<.5){ float dc=distance(vW,uCam), nr=1.-smoothstep(60.,460.,dc), lu=dot(c,vec3(.3,.59,.11)), side=smoothstep(.77,.84,lu)*(1.-smoothstep(.05,.10,max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b)))*(1.-wt);
    float k=1.-smoothstep(60.,150.,dc);
    // The ground atlas has distinct survey colors for sand and boardwalk.
    // Restrict the high-frequency work to those two materials close up.
    if(nr>0.&&distance(c,vec3(221.,211.,186.)/255.)<.014){
      float dunes=texture(uLeaves,vec3(x*.022,.45)).r-.5;
      float grit=texture(uLeaves,vec3(x*.68,.21)).r-.5;
      float wash=1.-smoothstep(.12,1.32,vW.z+.16*dunes);
      c*=1.+nr*(.15*dunes+.085*grit*k-.22*wash);
    }
    if(nr>0.&&distance(c,vec3(196.,183.,162.)/255.)<.014){
      vec2 dir=(x.y< -14000.&&x.x> -3000.&&x.x<2000.)?vec2(.99027,.13917):uPav.xy;
      vec2 plank=vec2(dot(x,dir),dot(x,vec2(-dir.y,dir.x)));
      float lane=floor(plank.y/3.6),sg=mod(lane,2.)*2.-1.;
      float a=(plank.x+plank.y*sg)/.205,f=fwidth(a)+.01;
      float joint=1.-smoothstep(.022,.022+.65*f,abs(fract(a)-.5));
      float seam=edge(abs(fract(plank.y/3.6)-.5)*3.6,fwidth(plank.y)+.01,.024);
      float board=spot(vec2(floor(a+.5),lane));
      c*=1.+nr*(-.052+(1.-smoothstep(.22,1.35,f))*(.15*(board-.5)-.33*joint)-.25*seam);
    }
    vec2 q=vec2(dot(x,uPav.xy),dot(x,vec2(-uPav.y,uPav.x)))/1.524; c*=1.-side*nr*.15;
    vec2 wt_=(x-uWayC.xy)/uWayC.z; if(side>.05&&uWayC.w>0.&&max(abs(wt_.x),abs(wt_.y))<.5){ vec4 W=texture(uWay,wt_+.5); if(W.x>-9.){ c=mix(c,walk(c,x,W,k),side*(1.-smoothstep(150.,235.,dc)));
      vec2 v=vec2(-sin(W.x),cos(W.x)); v*=dot(x-W.yz,v)<0.?1.:-1.; vec4 g=texture(uC0,(x+v*.2-uCB0.xy)/uCB0.z*.5+.5); float gl=dot(g.rgb,vec3(.3,.59,.11))/max(g.a,.01), cb=side*k*(1.-smoothstep(.64,.74,gl))*step(.5,g.a)*(1.-smoothstep(.7,.95,e0)), along=dot(x-W.yz,vec2(-v.y,v.x)); // the curb: a strip of granite, concrete or steel along the street
      float kind=spot(floor(W.yz)+floor(along/42.)), jt=edge((.5-abs(fract(along/2.1)-.5))*2.1,abs(dot(dFdx(x),vec2(-v.y,v.x)))+abs(dot(dFdy(x),vec2(-v.y,v.x))),.006); vec3 cs=kind<.3?vec3(.60,.615,.62):kind<.75?vec3(.73,.73,.71):vec3(.50,.50,.49); c=mix(c,cs*(1.-.25*jt),cb*.9); } }
    float bl=blot(vec3(x,3.)); c*=1.-side*nr*.22*smoothstep(-.02,.16,bl); // worn, stained and replaced flags
    if(k>0.&&side>.1){ vec2 gq=x/.42, gi=floor(gq), gf=fract(gq)-.5-.3*(vec2(spot(gi),spot(gi+3.))-.5)*2.; float gr=.008+.013*spot(gi+9.), gw=fwidth(gq.x); c*=1.-side*k*.26*step(spot(gi+5.),.10+.5*smoothstep(-.03,.12,bl))*(1.-smoothstep(gr/.42,gr/.42+gw+.01,length(gf)))*(1.-smoothstep(.08,.3,gw)); } // gum
    if(k>0.&&pave>.1&&side<.5){ vec2 pq=vec2(q.x*1.524/7.3,q.y*1.524/3.1), pi=floor(pq), pf=fract(pq); float r1=spot(pi+2.), r2=spot(pi+4.), r3=spot(pi+6.); // cuts and patches, cracks, drips
      vec2 h=vec2(.14+.30*r2,.16+.26*r3), e=h-abs(pf-.5), pw=fwidth(pq)+.002; float in_=smoothstep(-pw.x,pw.x,e.x)*smoothstep(-pw.y,pw.y,e.y), rim=in_*(1.-smoothstep(.0,.012+pw.x,e.x)*smoothstep(.0,.03+pw.y,e.y)); float on=step(r1,.15)*uPav.z*pave*(1.-wt)*k;
      c*=1.-on*(in_*(r2>.45?.13:-.09)+rim*.14); float ck=abs(texture(uLeaves,vec3(x*.021,.35)).r+.35*texture(uLeaves,vec3(x*.09,.8)).r-.675); c*=1.-pave*(1.-wt)*k*.20*(1.-smoothstep(.006,.022,ck))*smoothstep(.0,.08,bl)*(1.-smoothstep(.1,.5,fwidth(x.x)*2.)); c*=1.-pave*(1.-wt)*nr*.08*smoothstep(.0,.17,bl); } float a=texture(uLeaves,vec3(x*.06,.2)).r-.5, b=texture(uLeaves,vec3(x*2.3,.7)).r-.5; c*=1.+(1.-side)*pave*(1.-wt)*nr*(.13*a+.16*b*k);
    if(dc<32. && uSnow<.75 && uWetOn<.5 && e0<.9 && (side>.55 || pave>.65) && wt<.02 && pl<.02){
      vec4 W=textureLod(uWay,wt_+.5,0.);
      vec2 v=vec2(-sin(W.x),cos(W.x));
      float across=dot(x-W.yz,v);
      if(W.x>-9. && abs(across)<24. && abs(across)>1.8 && max(abs(wt_.x),abs(wt_.y))<.5){
        bool sw=side>.55;
        // A short probe across the measured edge finds both sides of a curb.
        vec2 probe=x+v*sign(across)*(sw?-.95:1.05);
        vec4 g=textureLod(uC0,(probe-uCB0.xy)/uCB0.z*.5+.5,0.);
        float lu2=dot(g.rgb,vec3(.3,.59,.11))/max(g.a,.01);
        float curb=step(.5,g.a)*(sw?1.-smoothstep(.65,.75,lu2):smoothstep(.75,.82,lu2));
        float px=clamp(.48*length(fwidth(x)),.001,.09);
        float fade=(1.-smoothstep(14.,32.,dc))*(1.-smoothstep(.021,.08,px))*(1.-smoothstep(.02,.75,uSnow));
        c=sweep(c,x,int(W.w),sw,curb,fade,px);
      }
    }
  }`}
  if(uMode<.5) c=wx(c,vec3(0.,0.,1.),(1.-wt)*(1.-pf)*mix(1.,.3,pave));
  if(uMode<.5) c*=1.+.22*grain(vW)*(1.-wt);
  float way=0.; if(FLAT){ n=vec3(0.,0.,1.); float lu=dot(c,vec3(.3,.59,.11)), hi=max(max(c.r,c.g),c.b), g=smoothstep(.012,.045,c.g-max(c.r,c.b)), sa=smoothstep(.07,.13,c.r-c.b)*(1.-g); way=(1.-smoothstep(.60,.70,lu))*(1.-g)*(1.-sa)*(1.-wt);
    vec2 us=(x+24000.)/48000.; int ui=int(texture(uUse,us).r*255./40.+.5); float fd=smoothstep(6000.,15000.,distance(vW,uCam))*(ui>0?1.:0.)*uBk; // from far off, streets and yards take the color of the buildings around them
    c=mix(mix(mix(uFl[12],uFl[11],way),uFl[13],sa),uFl[ui],fd*.94); way*=1.-fd; c=mix(c,uFl[10],g); c=mix(c,vec3(.93,.96,.98),uSnow*.8*(1.-way)); c=mix(c,vD>14.?uFl[9]:vD>5.?uFl[8]:uFl[7],smoothstep(.3,.7,wt)); c=mix(c,pf>.5?vec3(.25,.88,.95):vec3(.72,.90,.93),pl); c*=1.-.12*uRain*(1.-wt); }
  if(uElev>0.&&wt<.5){ float h=vW.z/.3048, q=h/10., w=max(fwidth(q),1e-4), l=abs(fract(q-.5)-.5)/w; vec3 e=hyp(h)*mix(1.,clamp(dot(c,vec3(.3,.59,.11))/.62,.55,1.25),.4); e*=mix(mix(.74,1.,smoothstep(.5,1.5,l)),1.,smoothstep(.18,.5,w)); c=mix(c,e,uElev*.94); }
  if(uWetOn>0.){ vec2 u=(x+24000.)/48000.; vec3 q=texture(uWet,vec2(u.x,1.-u.y)).rgb; float a=smoothstep(.05,.42,q.r)*uWetOn*mix(1.,smoothstep(uWFar.x,uWFar.y,distance(vW,uCam)),uWNear)*(1.-wt); vec2 k=clamp(q.gb/max(q.r,.01),0.,1.); c=mix(c,mix(mix(uWc[0],uWc[1],k.x),uWc[2],k.y),a*.92); }
  float s=uNight<.999?shadow(vW,n):1.; vec3 L=lit(c,n,vW,mix(s,1.,wt*.55)); if(FLAT) L+=vec3(1.,.58,.16)*way*uNight*.30; if(uDusk>0.&&uMode<.5){ float lu=dot(clean,vec3(.3,.59,.11)), sat=max(max(clean.r,clean.g),clean.b)-min(min(clean.r,clean.g),clean.b), road=max(1.-smoothstep(.57,.70,lu),.8*smoothstep(.77,.82,lu))*(1.-smoothstep(.05,.10,sat)); vec2 ua=(x+vec2(24000.,26000.))/vec2(48000.,50000.); vec3 cw=textureLod(uAll,vec2(ua.x,1.-ua.y),3.5).rgb; road*=mix(.22,1.,smoothstep(.585,.66,dot(cw,vec3(.3,.59,.11)))); // wide paving, such as runways, isn't lit like a street
  vec3 lamps_=street(vW.xy,0.)*(1.-wt*.985)*mix(.03,.34,road)*(1.+min(distance(vW,uCam)/9000.,1.6))*pooled(vW); float most_=max(lamps_.r,max(lamps_.g,lamps_.b)); L+=lamps_*(most_>.3?(.3+.2*(1.-exp(-(most_-.3)/.2)))/most_:1.); // where path lamps crowd together the paving stops short of white
  if(byCourts(vW.xy)){ ctGround=1.; L+=courts(vW,vec3(0.,0.,1.),0.,c*.7)*(1.-wt); } }
  if(uRain>0.&&!FLAT){ float f=pow(1.-max(normalize(uCam-vW).z,0.),4.); L=mix(L,uSky*1.15+street(vW.xy,0.)*.35,uRain*(1.-wt)*(.02+.4*f)*mix(.45,1.,pave)); }
  if(DATA) L+=wt*uSunCol*.03*pow(1.-max(normalize(uCam-vW).z,0.),4.);
  o=finish(L,vW); o.a=1.-max(wt,pf*.5)*uSkyOn; // how much of this pixel is water, for the ripples drawn over it
  ${far ? '' : `// Reserve two alpha codes in the sea pass's dry range. Only
  // sidewalk concrete and asphalt get the wet reflection, never roofs or lawns.
  if(uRain>0. && uMode<.5 && uElev<.5 && wt+pf<.01 && distance(vW,uCam)<92. && n.z>.94){
    float chroma=max(max(clean.r,clean.g),clean.b)-min(min(clean.r,clean.g),clean.b);
    if(pave>.5)o.a=250./255.;
    else if(chroma<.06 && clean.g>.76)o.a=252./255.;
  }`}
}`;

export const treeVS = (trunk, distant=false, spray=false) => COMMON + `
${spray?'in vec4 aCard; out vec4 vLf; flat out float vCell;':''}
in vec4 position; in vec3 normal; in vec4 aA, aB; uniform float uDay; uniform vec4 uPh[17]; uniform vec3 uFc[17], uBc[17];
out vec3 vW,vN,vC; out float vHeight, vLeaf; flat out float vId; flat out int vKind;
void main(){
  vId=${distant?'-1.':'float(gl_InstanceID)'}; vLeaf=1.;
  float h=aA.w, r=max(aB.x*.1,.4), seed=aB.w/255.;
  int kd=int(aB.y+.5)>>3; vKind=kd;
  bool con=(int(aB.y+.5)&4)!=0, over=(int(aB.y+.5)&3)==2&&aB.z>254.; // branches over a road, no trunk
  ${trunk ? 'if(over){ vW=vN=vC=vec3(0.); vHeight=0.; gl_Position=vec4(2.,2.,2.,1.); return; }' : ''}
  if(uOld>.5){ h+=4.6*clamp(1.-h/25.,0.,1.); r+=1.5*clamp(1.-r/9.,0.,1.); } // twenty more years of growth, most of it in the small ones
  float a=6.2831853*seed;
  mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
  float shape=fract(seed*31.7), hue=fract(seed*17.4);
  vec3 p=position.xyz, n=normal; ${spray?'float bloom_=0.;':''}
  ${distant ? 'p.z=.646+p.z*.38;' : ''}
  float t=clamp(p.z,0.,1.);
  float base=con?.11:.27+.14*shape;
  float z=mix(base,1.,(t-.30)/.70);
  if(t<.30) z=t*base/.30;
  if(over){ base=max(base,min(.72,4.6/h)); z=mix(base,1.,clamp((t-.2)/.8,0.,1.)); } // clear of the traffic below
  p.xy*=vec2(.93+.16*hue,.80+.21*shape);
  // Shape the wood and foliage together. Keep the original height and
  // approximate crown spread. Do not assign species to laser-only trees.
  ${trunk?'if(con&&position.w<.1&&t>.3) p.xy*=.45;':''}
  if(con) p.xy*=1.65*(1.08-t);
  ${spray?`if(con){ // evergreens: a cone of drooping tiers, fullest near the ground
    float i=float(gl_VertexID/4), f=fract(i*.618034), c=1.-sqrt(1.-f), g=i*2.39996, e=(1.-c)*.92*(.66+.34*fract(i*.3711))*(.88+.12*cos(c*44.)); t=c; z=mix(.09,.985,c); p=vec3(e*cos(g),e*sin(g),c); n=vec3(cos(g),sin(g),.25); }`:''}
    else if(!FLAT && kd>0){
    float upper=smoothstep(.42,.94,t);
    if(kd==1||kd==3||kd==11) p.xy*=1.06-.10*upper; // broad plane and oak crowns
    if(kd==2||kd==5){ p.xy*=.70+.46*upper; z+=.052*t*(1.-t); } // high, open fans
    if(kd==4||kd==6||kd==9) p.xy*=1.07-.42*upper; // narrower at the top
    if(kd==8||kd==13||kd==14) p.xy*=1.12-.23*upper;
  }
  p.xy+=vec2(.24*(shape-.5),.21*(hue-.5))*t;
  ${trunk ? `
    // The inventory gives trunk diameter in inches. Laser-only trees have no diameter.
    float width=aB.z>0.?aB.z*.0127:clamp(h*.014,.045,.43);
    p.xy=p.xy*r; float girth=position.w*width; if(position.w<.1) girth=max(girth,.00028*distance((modelMatrix*vec4(aA.xyz,1.)).xyz+vec3(0.,0.,z*h),uCam)); p.xy+=normal.xy*girth;
    vC=mix(vec3(.31,.265,.22),vec3(.48,.44,.38),hue);
  ` : `
    float wob=${spray?'0.':'sin(p.x*11.+17.*seed)*sin(p.y*8.+5.*t+seed*21.)'};
    p.xy*=r*(1.+.19*wob);
    z=clamp(z+.07*wob*(1.-t),over?base:.095,1.);
    n=normalize(vec3(n.xy+position.xy*.48,n.z+.24));
    vec3 color=mix(vec3(.25,.379,.266),vec3(.495,.582,.307),hue);
    if(kd==2||kd==9) color=mix(color,vec3(.49,.61,.24),.48);
    if(kd==3||kd==11) color=mix(color,vec3(.21,.35,.17),.45);
    if(kd==1) color=mix(color,vec3(.34,.45,.21),.33);
    if(con) color=mix(vec3(.145,.28,.225),vec3(.26,.41,.31),hue);
    vec4 ph=uPh[kd]; float d=uDay+(fract(seed*53.3)-.5)*17.;
    float open=smoothstep(ph.x-11.,ph.x+9.,d), turn=smoothstep(ph.y-29.,ph.y-8.,d), drop=smoothstep(ph.y-9.,ph.y+9.,d), bloom=smoothstep(ph.z-3.,ph.z+2.,d)*(1.-smoothstep(ph.w-3.,ph.w+4.,d));
    vec3 fall=kd==0?mix(mix(vec3(.80,.62,.22),vec3(.72,.42,.20),smoothstep(.3,.5,shape)),vec3(.60,.30,.20),smoothstep(.72,.9,shape)):uFc[kd]*uFc[kd]*.35+uFc[kd]*.62; fall=mix(fall*.86,fall*1.12,hue);
    color=mix(vec3(.50,.61,.27),color,smoothstep(ph.x,ph.x+26.,d)); color=mix(color,fall,turn); color=mix(color,uBc[kd],bloom*.92);
    ${spray?'bloom_=bloom; color=mix(color,mix(uBc[kd],uBc[kd]*uBc[kd],.45)*vec3(1.,.96,1.05),bloom*.85);':''} vLeaf=max(open*(1.-drop),bloom); color=mix(vec3(.43,.385,.35),color,smoothstep(.02,.3,vLeaf));
    if(FLAT){ color=mix(vec3(.04,.42,.25),vec3(.10,.55,.30),step(.5,hue)); if(con) color=vec3(.02,.32,.24); color=mix(color,hue<.4?vec3(.93,.42,.10):hue<.75?vec3(.96,.68,.10):vec3(.80,.20,.12),step(.5,turn)); color=mix(color,uBc[kd]*uBc[kd]*1.05,step(.5,bloom)); color=mix(vec3(.60,.50,.42),color,step(.35,vLeaf)); }
    vC=DATA?vec3(.33):color;
  `}
  vHeight=z;
  vec3 local=vec3(rot*p.xy,z*h)+aA.xyz;
  vN=vec3(rot*n.xy,n.z);
  ${spray?`
    // each card grows out of the crown from its twig, turned at random and drooping a little
    vec3 q=fract(sin(vec3(aCard.z*91.7,aCard.z*47.3+seed,aCard.z*213.1))*43758.5)-.5;
    vec3 dr=normalize(vN*.75+q*1.5+vec3(0.,0.,con?-.25:-.12)), sd=normalize(cross(dr,normalize(vec3(q.yz,q.x+.05)*2.+vec3(.01,.3,.8))));
    float size=clamp(r*.225,.36,con?.85:1.25)*(.8+.5*fract(aCard.z*7.7)); if(vLeaf<.02) size=0.; size*=smoothstep(2.5,6.5,distance((modelMatrix*vec4(local,1.)).xyz,uCam)); // none right against the lens
    local+=dr*(aCard.y-.18)*size+sd*aCard.x*size*.5;
    int cell=con||kd==16?6:kd==1||kd==6||kd==10?1:kd==2||kd==7||kd==12?2:kd==5||kd==13?3:kd==3||kd==11?4:kd==9?5:0; if(bloom_>.5) cell=7;
    vCell=float(cell); vLf=vec4(aCard.x*.5+.5,1.-aCard.y,aCard.w,fract(aCard.z*3.3));
  `:''}
  vec4 w=modelMatrix*vec4(local,1.);
  vW=w.xyz;
  gl_Position=projectionMatrix*(modelViewMatrix*vec4(local,1.));
}`;

// The pit a street tree stands in. It turns to match the street, sits back from the curb and shows only where there is sidewalk under it.
export const pitVS = COMMON + `
in vec4 position; in vec3 normal; in vec4 aA, aB; uniform highp sampler2D uWay; uniform vec4 uWayC; out vec3 vW; out vec2 vQ; flat out float vSd; flat out vec3 vGuard;
uniform sampler2D uC0; uniform vec4 uCB0;
bool onWalk(vec2 p){
  vec2 a=(p-uCB0.xy)/uCB0.z;
  if(max(abs(a.x),abs(a.y))>.93) return false;
  vec4 g=textureLod(uC0,a*.5+.5,0.);
  vec3 q=g.rgb/max(g.a,.01);
  return g.a>=.5&&dot(q,vec3(.3,.59,.11))>=.785&&max(max(q.r,q.g),q.b)-min(min(q.r,q.g),q.b)<=.07;
}
void main(){
  vec2 x=(modelMatrix*vec4(aA.xy,0.,1.)).xy, t=(x-uWayC.xy)/uWayC.z; vSd=aB.w/255.; vQ=vec2(0.); vW=vec3(0.);
  vec4 W=uWayC.w>0.&&max(abs(t.x),abs(t.y))<.5?textureLod(uWay,t+.5,0.):vec4(-99.);
  bool over=(int(aB.y+.5)&3)==2&&aB.z>254.; if(W.x<-9.||over||uMode>.5){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec2 u=vec2(cos(W.x),sin(W.x)), v=vec2(-u.y,u.x); if(dot(x-W.yz,v)<0.) v=-v; float r=fract(vSd*57.3); vec2 z=vec2(r<.25?1.5:r<.6?1.9:r<.85?2.4:3.1,r<.4?1.2:1.5);
  vGuard=vec3(0.);
  vec2 local=position.xy*z;
  float h=.03;
  if(position.w!=0.){
    // Decide once for the whole guard. Testing each pixel against the
    // curved sidewalk edge could leave a post standing by itself.
    vec2 ctr=x+v*(z.y*.5-.32);
    float style=fract(vSd*31.83+.13);
    if(distance(uCam,vec3(x,aA.z))>74.||style>.78||aA.w<2.||
       !onWalk(ctr)||!onWalk(ctr+u*(z.x*.44)+v*(z.y*.40))||!onWalk(ctr-u*(z.x*.44)+v*(z.y*.40))||
       !onWalk(ctr+u*(z.x*.44)-v*(z.y*.34))||!onWalk(ctr-u*(z.x*.44)-v*(z.y*.34))){
      gl_Position=vec4(2.,2.,2.,1.); return;
    }
    bool longSide=position.w>1.5, cap=position.z>.5;
    vec2 halfSize=z*.5-.045;
    float rail=.284+.075*fract(vSd*13.12), len=2.*(longSide?halfSize.x:halfSize.y);
    float along=(position.x-.5)*len, lip=cap?(position.y-.5)*.033:0.;
    local=longSide?vec2(along,halfSize.y+lip):vec2(position.w*(halfSize.x+lip),along);
    h=cap?rail:mix(-.065,rail,position.y);
    vGuard=vec3(len,rail,cap?2.:1.);
    vQ=vec2(position.x*len,h);
  } else vQ=(vec2(.5)-abs(position.xy))*z;
  vW=vec3(x+u*local.x+v*(local.y+z.y*.5-.32),aA.z+h);
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`;
export const pitFS = COMMON + LIGHT + NIGHT + GRAIN + `
in vec3 vW; in vec2 vQ; flat in float vSd; flat in vec3 vGuard; uniform float uDay; uniform sampler2D uC0; uniform vec4 uCB0; layout(location=0) out vec4 o;
void main(){
  if(vGuard.z>.5){
    float x=vQ.x,h=vQ.y,H=vGuard.y,len=vGuard.x;
    float style=fract(vSd*31.83+.13);
    float spacing=len/round(len/(style<.4?.153:.204));
    float post=min(x,len-x), bar=abs(fract(x/spacing+.5)-.5)*spacing;
    float crown=H-h;
    bool cap=vGuard.z>1.5;
    if(!cap&&post>.023&&crown>.031&&abs(h-.072)>.011){
      if(h<.072) discard;
      if(style<.40){ if(bar>.009) discard; }
      else { // rounded wickets inside a square frame
        float bend=max(0.,h-H+.117);
        if(abs(length(vec2(bar,bend))-spacing*.39)>.009) discard;
      }
    }
    vec3 c=style<.14?vec3(.14,.22,.19):mix(vec3(.088,.093,.099),vec3(.22,.205,.19),fract(vSd*27.1));
    float edge=cap?1.:max(1.-smoothstep(.002,.009,crown),1.-smoothstep(.0,.004,abs(h-.08)));
    c+=edge*.092;
    vec3 N=cap?vec3(0.,0.,1.):normalize(cross(dFdx(vW),dFdy(vW)));
    vec3 L=lit(wx(c,N,1.),N,vW,uNight>.99?1.:shadow(vW,N));
    o=finish(L+lin(c)*.09,vW); return;
  }
  vec2 a=(vW.xy-uCB0.xy)/uCB0.z; if(max(abs(a.x),abs(a.y))>.93) discard; vec4 g=texture(uC0,a*.5+.5); vec3 q=g.rgb/max(g.a,.01); if(g.a<.5||dot(q,vec3(.3,.59,.11))<.785||max(max(q.r,q.g),q.b)-min(min(q.r,q.g),q.b)>.07) discard;
  float e=min(vQ.x,vQ.y), px=max(fwidth(e),.002), r=fract(vSd*91.7), n=texture(uLeaves,vec3(vW.xy*.9,.3)).r-.5, m=texture(uLeaves,vec3(vW.xy*3.1,.6)).r-.5; vec3 c=mix(vec3(.33,.27,.21),vec3(.43,.36,.28),r)*(1.+.5*n+.5*m);
  float warm=smoothstep(95.,135.,uDay)*(1.-smoothstep(300.,335.,uDay)); c=mix(c,vec3(.30,.40,.20)*(1.+.7*m),step(.62,r)*smoothstep(-.10,.04,n)*(.25+.75*warm)); // some are planted
  if(r<.34){ vec2 b=vW.xy/.21; float rim=1.-smoothstep(.12,.12+px,e); c=mix(c,vec3(.58,.57,.55)*(.86+.28*spot(floor(b))),rim); } else c*=mix(.62,1.,smoothstep(0.,.05+px,e)); // a border of paving stones, or a bare edge
  vec3 N=vec3(0.,0.,1.); c=wx(c,N,1.); float s=uNight<.999?shadow(vW,N):1.; vec3 L=lit(c,N,vW,s); if(uDusk>0.) L+=lin(c)*street(vW.xy,0.)*.45*pooled(vW); o=finish(L,vW);
}`;
const leafNoise = `
uniform highp sampler3D uLeaves;
in vec3 vW,vN,vC; in float vHeight, vLeaf;
float noiseAt(float scale){return texture(uLeaves,vW*scale).r-.5;}
float foliage() {
  if(vLeaf<.03) discard; // bare
  float fine=noiseAt(.43)+.48*noiseAt(.93);
  float mid=noiseAt(.093);
  float mass=noiseAt(.029);
  float density=mid*.72+mass*.44+fine;
  float edge=1.-abs(dot(normalize(vN),normalize(vW-uCam)));
  if(density < mix(.62,-.24+.27*edge,vLeaf)){ discard; }
  return clamp(density,-.35,.55);
}`;

// leaves on a card: each is cut out of the drawing, and falls in its own time
const leafCut = `
uniform sampler2D uSpray; in vec4 vLf; flat in float vCell;
vec3 leafAt(){
  vec2 u=(vec2(mod(vCell,4.),floor(vCell/4.))+clamp(vLf.xy,.012,.988))/vec2(4.,2.); float lod=max(0.,log2(max(length(dFdx(u)*vec2(1024.,512.)),length(dFdy(u)*vec2(1024.,512.)))));
  vec3 c=textureLod(uSpray,u,min(lod,4.)).rgb; if(c.b*(1.+.28*lod)<.5) discard; if(vLeaf<.97&&fract(c.g*.93+vLf.w)>vLeaf) discard; return c;
}`;
export const treeFS = (trunk, distant=false, spray=false) => COMMON + LIGHT + leafNoise + (spray?leafCut:'') + `
flat in int vKind; uniform float uFade;
layout(location=0) out vec4 o;
void main(){
  if(ign(gl_FragCoord.xy)>=uFade) discard;
  vec3 n=normalize(vN), L;
  ${spray ? 'vec3 lf=leafAt();' : ''}
  ${trunk ? `
    float grain=texture(uLeaves,vW*vec3(.5,.5,.034)).r;
    vec3 bark=vC;
    if(!DATA && !FLAT && distance(vW,uCam)<85.){
      if(vKind==1){
        // Flakes of olive, warm grey and cream on London planetrees.
        float flake=texture(uLeaves,vW*vec3(.119,.119,.077)).r+.21*(grain-.5)+.24*noiseAt(.24);
        bark=mix(vec3(.39,.377,.326),vec3(.55,.524,.451),smoothstep(.32,.41,flake));
        bark=mix(bark,vec3(.73,.702,.61),smoothstep(.57,.68,flake));
        bark=mix(vC,bark,.46+.32*smoothstep(.04,.28,vHeight));
      }else if(vKind==2||vKind==3||vKind==5||vKind==11){
        float furrow=texture(uLeaves,vW*vec3(.32,.32,.048)).r;
        bark*=.67+.44*smoothstep(.29,.59,furrow+.18*grain);
      }else{
        float furrow=texture(uLeaves,vW*vec3(.46,.46,.10)).r;
        bark*=.77+.32*smoothstep(.30,.60,furrow+.2*grain);
      }
    }
    L=lit(bark*(.81+.34*grain),n,vW,shadow(vW,n));
  ` : `
    if(FLAT){ L=lit(mix(vC,vec3(.93,.96,.98),uSnow*step(.6,n.z)),vec3(n.xy,n.z>.35?1.:0.),vW,1.); o=finish(L,vW); return; }
    float detail=${spray?'(lf.r-.5)*.55+(vLf.w-.5)*.16':distant?'noiseAt(.018)':'foliage()'};
    ${distant?'if(vLeaf<.97&&clamp(noiseAt(.11)*2.2+.5,.01,.99)>vLeaf*1.1) discard;':''}
    float sun=max(.0,dot(n,uSunDir)*.68+.32);
    float s=uNight<.999?shadow(vW,n):1.;
    float sky=clamp(.53+.28*n.z+.55*(vHeight-.45),.23,1.);
    float back=pow(max(0.,dot(normalize(vW-uCam),uSunDir)),3.);
    L=lin(wx(vC,n,.8))*(uSky*sky+uGnd*.38+uSunCol*(sun*s+.16+.42*back*s)*${spray?'mix(vec3(1.08,1.,.78),vec3(1.06,.99,1.04),step(6.5,vCell))':'vec3(1.08,1.,.78)'});
    L*=clamp(1.+detail*1.7,.35,1.95);${spray?' L*=mix(.52,1.16,smoothstep(.1,.8,vLf.z));':''}
  `}
  o=finish(L,vW);
}`;
// Bare twigs, as a veil that is thickest where you look through the most of the crown.
export const twigVS = treeVS(false,true).replace(/}\s*$/,'  if(con||FLAT||vLeaf>.9) gl_Position=vec4(2.,2.,2.,1.);\n}');
export const twigFS = COMMON + LIGHT + `
uniform highp sampler3D uLeaves; uniform float uFade;
in vec3 vW,vN,vC; in float vHeight,vLeaf; flat in int vKind;
layout(location=0) out vec4 o;
void main(){
  vec3 v=vW-uCam, n=normalize(vN); float d=length(v), thick=abs(dot(n,v/max(d,.01)));
  float veins=texture(uLeaves,vW*vec3(.31,.31,.12)).r-.5, clumps=texture(uLeaves,vW*.085).r-.5, fine=texture(uLeaves,vW*vec3(.9,.9,.45)).r-.5;
  float k=(1.-exp(-1.15*thick*thick))*(1.+1.9*veins+1.2*clumps+1.3*fine);
  k*=mix(.50,.72,smoothstep(150.,900.,d))*(1.-.38*uNight)*smoothstep(16.,70.,d)*(1.-smoothstep(.1,.9,vLeaf))*uFade;
  if(k<.012) discard;
  vec3 c=vec3(.36,.30,.265)*(.92+.16*fract(float(vKind)*.37))*(1.+.5*clumps);
  vec3 L=lin(mix(c,vec3(.80,.82,.85),.30*uSnow))*(uSky*.8+uGnd*.3+uSunCol*(.30+.34*max(dot(n,uSunDir),0.))+vec3(.085,.066,.045)*uNight);
  o=vec4(finish(L,vW).rgb,clamp(k,0.,.8));
}`;
export const sprayDepth = COMMON + leafNoise + leafCut + 'void main(){leafAt();}';
export const sprayPick = COMMON + leafNoise + leafCut + PICKOUT + 'flat in float vId; void main(){leafAt();pick(vW,uPickTile>=16384.?vId:-1.);}';
export const leafDepth = COMMON + leafNoise + 'void main(){foliage();}';
export const leafPick = COMMON + leafNoise + PICKOUT + 'flat in float vId; void main(){foliage();pick(vW,uPickTile>=16384.?vId:-1.);}';
export const trunkPick = COMMON + PICKOUT + 'in vec3 vW; flat in float vId; void main(){if(uPickTile<16384.) discard; pick(vW,vId);}';
// street fixtures at their recorded points, standard sizes
export const fixVS = COMMON + `
in vec3 position, normal; in vec4 aA; in float aR; out vec3 vW,vN,vC; flat out vec2 vTB; out vec4 vF; out vec2 vP; flat out float vId, vFade, vUse, vMt, vAge, vLot, vFl; flat out int vKey;
void main(){ vFl=-1.; vTB=vec2(0.); vMt=-1.; vLot=-1.; vAge=.45; vP=vec2(0.); vUse=-1.; vKey=0; vFade=0.; vId=-1.; vF=vec4(0.); int k=int(aA.w+.5); vec3 d=k==2?vec3(1.15,.6,.04):vec3(0.); vC=vec3(.27,.29,.3); if(DATA) vC=vec3(.4);
  float c=cos(aR),s=sin(aR); vec3 q=position*d; vec3 p=aA.xyz+vec3(q.x*c-q.y*s,q.x*s+q.y*c,q.z); vN=vec3(normal.x*c-normal.y*s,normal.x*s+normal.y*c,normal.z); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.)); }`;

// laser points on bridges: a disc per point, lying in the surface it was measured on. Cables and railings are small round dots
export const ptVS = COMMON + `
in vec4 aPos; uniform float uPtW; uniform vec3 uBld, uEv[8]; out vec3 vW; flat out float vId; out vec3 vC; flat out vec3 vN,vE; flat out float vR;
void main(){ vId=-1.; vec3 p=aPos.xyz*.05; int k=int(aPos.w+.5), l=k>>14; int g=(k>>12)&3; float R=float[4](.52,1.,1.4,1.9)[g], r=float[4](.10,.22,.42,.6)[g]; vec2 u=vec2(k&63,(k>>6)&63)/63.*2.-1.; vec2 a=vec2(u.x+u.y,u.x-u.y)*.5; vec3 n=normalize(vec3(a,1.-abs(a.x)-abs(a.y))); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vec3 v=uCam-vW; if(dot(n,v)<0.) n=-n; vN=l>0?vec3(0.):n; vE=mat3(viewMatrix)*n;
  vC=!DATA?uBld*.9:uMode<1.5?uEv[2]:vec3(.55); gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.)); float px=uPx/max(gl_Position.w,.1); vR=px*(l>0?r:R); gl_PointSize=uPtW>0.?max(uPtW,1.):clamp(vR*(l>0?1.1:2.),1.,400.); }`;
export const ptFS = COMMON + LIGHT + NIGHT + `in vec3 vW,vC; flat in vec3 vN,vE; flat in float vR; layout(location=0) out vec4 o; void main(){ vec2 q=(gl_PointCoord*2.-1.)*vec2(1.,-1.); vec3 v=normalize(uCam-vW), n=vN; float k=smoothstep(2.,5.,vR);
  if(dot(n,n)<.5){ n=normalize(v*.5+vec3(0.,0.,.5)); if(k>.5&&dot(q,q)>1.) discard; } else if(k>0.){ float z=max(abs(vE.z),.24), d=-(vE.x*q.x+vE.y*q.y)/z; if(dot(q,q)+d*d>mix(9.,1.,k)) discard; } n=normalize(mix(normalize(v*.5+vec3(0.,0.,.5)),n,.5));
  #ifdef ONLY
  o=vec4(vec3(1.,.59,.30)*(.74+.26*dot(n,vec3(-.38,.42,.82))),1.); return;
  #endif
  float s=shadow(vW,mix(uSunDir,n,.5)); float ru=fract(sin(dot(floor(vW.xy*.35),vec2(12.99,78.23)))*4375.85); vec3 c=mix(vC,vec3(.50,.36,.27),!DATA?.10+.22*step(.72,ru):0.)*(1.+.10*k*(fract(sin(dot(floor(vW*1.6),vec3(12.99,78.23,37.7)))*4375.85)-.5)); o=finish(lit(c,n,vW,s)+lin(c)*(!DATA?street(vW.xy,4.)*.5:vec3(0.)),vW); }`;

// suspension bridges (bake/spans.py): solid towers, and bars and cables drawn as six-sided rods that never get thinner than a pixel
const SPAN = `const vec3 SP[16]=vec3[16](vec3(.66,.60,.51),vec3(.72,.67,.59),vec3(.33,.45,.55),vec3(.52,.53,.54),vec3(.66,.69,.70),vec3(.60,.61,.60),vec3(.50,.40,.30),vec3(.70,.16,.17),vec3(.93,.93,.90),vec3(.14,.19,.36),vec3(.4,.5,.4),vec3(.66,.60,.50),vec3(.45,.17,.15),vec3(.74,.73,.70),vec3(.52,.29,.22),vec3(.36,.58,.70)); vec3 spanC(int k){ return !DATA?SP[k]:uMode<1.5?uEv[2]:vec3(.55); }`;
export const spanVS = COMMON + `uniform vec3 uEv[8];` + SPAN + `in vec3 position, normal; in float aM; out vec3 vW,vC,vN; out vec2 vL; flat out float vM; flat out float vId; void main(){ vId=-1.; vM=aM; vL=vec2(0.); vC=spanC(int(aM+.5)); vN=normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*(viewMatrix*w); }`;
export const barVS = COMMON + `uniform vec3 uEv[8]; uniform float uPtW;` + SPAN + `in vec3 position, aA, aB; in float aR; in vec3 aK; out vec3 vW,vC,vN; out vec2 vL; flat out float vM; flat out float vId;
void main(){ vId=-1.; vM=aK.x+20.*aK.y; vC=spanC(int(aK.x+.5)); vec3 d=aB-aA; float l=length(d); d/=max(l,.001); vec3 u=normalize(abs(d.z)>.9?cross(d,vec3(1.,0.,0.)):cross(d,vec3(0.,0.,1.))), v=cross(u,d); vec3 c=mix(aA,aB,position.z); float r=aR;
  if(uPtW<=0.){ vec4 e=projectionMatrix*(viewMatrix*(modelMatrix*vec4(c,1.))); float px=max(e.w,.5)/uPx, m=(aK.y>.5&&aK.y<1.5?.75:.55)*px; if(aK.y>1.5&&aK.z/255.>r*2.6/m+.10){ gl_Position=vec4(2.,2.,2.,0.); return; } r=max(r,m); } else if(aK.y>1.5&&aR<.09){ gl_Position=vec4(2.,2.,2.,0.); return; }
  vN=u*position.x+v*position.y; vL=vec2(position.z*l,l); vec4 w=modelMatrix*vec4(c+vN*r,1.); vW=w.xyz; gl_Position=projectionMatrix*(viewMatrix*w); }`;
export const spanFS = COMMON + LIGHT + NIGHT + `in vec3 vW,vC,vN; in vec2 vL; flat in float vM; layout(location=0) out vec4 o; void main(){ vec3 n=normalize(vN), c=vC; float d=distance(vW,uCam);
  #ifdef ONLY
  o=vec4(vec3(1.,.59,.30)*(.74+.26*dot(n,vec3(-.38,.42,.82))),1.); return;
  #endif
  if(!DATA&&!FLAT&&vM<1.5){ // granite and limestone blocks, about two feet high
    float k=1.-smoothstep(120.,420.,d); vec2 q=abs(n.z)>.6?vW.xy:vec2(dot(vW.xy,normalize(vec2(-n.y,n.x)+1e-4)),vW.z); vec2 b=q/vec2(1.5,.62); b.x+=.5*mod(floor(b.y),2.); vec2 f=abs(fract(b)-.5), e=fwidth(b)+.001; float r=fract(sin(dot(floor(b),vec2(12.9898,78.233)))*43758.5453); float j=max(smoothstep(.5-.02-e.x,.5,f.x),smoothstep(.5-.045-e.y,.5,f.y));
    c*=mix(1.,(.95+.09*r)*(1.-(abs(n.z)>.6?.08:.17)*j),k); float r2=fract(sin(dot(floor(q*vec2(.13,.05)),vec2(39.34,11.13)))*4375.85); c*=.95+.10*r2; c*=mix(.72,1.,smoothstep(1.,7.,vW.z)); }
  if(!DATA&&!FLAT&&vM>5.5&&vM<6.5&&d<160.){ float s=fract(dot(vW.xy,normalize(vec2(.72,.69)))/.28); c*=1.-.25*step(.9,s)*(1.-smoothstep(60.,160.,d)); }
  if(!DATA) c=wx(c,n,1.); float s=uNight<.999?shadow(vW,n):1.; vec3 L=lit(c,n,vW,s); if(!DATA&&!FLAT){ L+=lin(c)*street(vW.xy,4.)*.35; if(vM<1.5) L+=lin(c)*vec3(1.,.82,.60)*uNight*.20*(.55+.45*abs(n.x))*exp(-max(0.,vW.z-44.)/24.)*step(5.,vW.z);
    if(vM>20.5&&vM<39.5){ float g=9.2, x=abs(fract(vL.x/vL.y)-.5)*vL.y, p=max(d/uPx,.02); L+=vec3(1.,.95,.84)*uNight*(x<max(.35,p*1.2)?2.6:.05); } }
  o=finish(L,vW); }`;

export const edgeVS = COMMON + `in vec3 position; in vec3 aE; uniform float uLift; out vec3 vW,vE; void main(){ vE=aE+vec3(uLift,0.,0.); vec4 w=modelMatrix*vec4(position+vec3(0.,0.,position.z<-200.?0.:uLift),1.); vW=w.xyz; gl_Position=projectionMatrix*(viewMatrix*w); }`;
// New Jersey's side of the harbor, around Liberty and Ellis Islands
export const apronVS = COMMON + `in vec3 position; uniform float uLift; out vec3 vW; out float vD; void main(){ vD=position.z; vec4 w=modelMatrix*vec4(position.xy,uLift-.03,1.); vW=w.xyz; gl_Position=projectionMatrix*(viewMatrix*w); }`;
export const apronFS = COMMON + LIGHT + `in vec3 vW; in float vD; uniform vec3 uShal,uDeep; uniform float uDepthK; layout(location=0) out vec4 o;
void main(){ vec3 n=vec3(0.,0.,1.), c=mix(uShal,uDeep,1.-exp(-max(vD,.1)/uDepthK)); if(DATA) c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*.55,.85); if(FLAT) c=vD>14.?uFl[9]:vD>5.?uFl[8]:uFl[7]; float s=uNight<.999?shadow(vW,n):1.; vec3 L=lit(c,n,vW,mix(s,1.,.55)); if(uSkyOn<.5) L+=uSunCol*.03*pow(1.-max(normalize(uCam-vW).z,0.),4.); o=finish(L,vW); o.a=0.; }`;
// New Jersey: a painted ground from open data. The picture's alpha is dry land, so the shoreline stays crisp close up
export const njVS = COMMON + `in vec3 position; in float aD; uniform float uLift; uniform vec4 uRect; out vec3 vW,vN; out vec2 vU; out float vD; in vec3 normal; void main(){ vD=aD; vec4 w=modelMatrix*vec4(position.xy,position.z+(position.z<.2?uLift-.04:0.),1.); vW=w.xyz; vN=normal; vU=(position.xy+24000.-uRect.xy)/uRect.zw; gl_Position=projectionMatrix*(viewMatrix*w); }`;
export const njFS = COMMON + LIGHT + `in vec3 vW,vN; in vec2 vU; in float vD; uniform sampler2D uPic; uniform vec3 uShal,uDeep; uniform float uDepthK; layout(location=0) out vec4 o;
void main(){ vec4 t=texture(uPic,vU); float e=max(fwidth(t.a),.02), wt=smoothstep(.5+e,.5-e,t.a); vec3 g=t.rgb, n=normalize(vN); float lu=dot(g,vec3(.3,.59,.11)), road=smoothstep(.76,.84,lu)*(1.-wt), gr=smoothstep(.02,.07,g.g-max(g.r,g.b)); vec3 wc=mix(uShal,uDeep,1.-exp(-max(vD,.1)/uDepthK)), c=mix(g,wc,wt);
  if(DATA) c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*.62,.85); if(FLAT) c=wt>.5?(vD>14.?uFl[9]:vD>5.?uFl[8]:uFl[7]):road>.5?uFl[11]:gr>.5?uFl[10]:uFl[12]; c=mix(wx(c,n,1.),c,wt); n=normalize(mix(n,vec3(0.,0.,1.),wt)); vec3 L=lit(c,n,vW,uNight<.999?mix(shadow(vW,n),1.,wt*.55):1.); if(!FLAT&&!DATA) L+=lin(vec3(1.,.70,.40))*uNight*(road*.075+(1.-wt)*(1.-gr)*.012); o=finish(L,vW); o.a=0.; }`;
// Little Island and the High Line: painted surfaces, some of them planted. Plants turn with the seasons.
export const placeVS = COMMON + `in vec4 aPos, aNrm, aCol; out vec3 vW,vN,vC; flat out float vK; void main(){ vN=aNrm.xyz/127.; vC=aCol.rgb/255.; vK=aCol.a; vec4 w=modelMatrix*vec4(aPos.xyz*.02,1.); vW=w.xyz; gl_Position=projectionMatrix*(modelViewMatrix*vec4(aPos.xyz*.02,1.)); }`;
export const placeFS = COMMON + LIGHT + `in vec3 vW,vN,vC; flat in float vK; uniform float uDay; uniform highp sampler3D uLeaves; layout(location=0) out vec4 o;
void main(){ vec3 n=normalize(vN), c=vC; float g=texture(uLeaves,vW*.045).r-.5, f=texture(uLeaves,vW*.31).r-.5;
  if(vK>.5&&!DATA){ float warm=smoothstep(95.,135.,uDay)*(1.-smoothstep(285.,330.,uDay)), fall=smoothstep(262.,300.,uDay)*(1.-smoothstep(325.,345.,uDay)); vec3 dry=vK>1.5?vec3(.60,.52,.38):vec3(.52,.55,.38); c=mix(dry,c,vK>1.5?warm:.45+.55*warm); if(vK>1.5) c=mix(c,vec3(.66,.42,.24),fall*.6); c*=1.+(vK>1.5?.75:.3)*g+(vK>1.5?.5:.15)*f; }
  else c*=1.+.14*g+.06*f;
  if(DATA) c=vec3(.33); c=wx(c,n,1.); float s=uNight<.999?shadow(vW,n):1.; o=finish(lit(c,n,vW,s),vW); }`;
export const edgeFS = COMMON + LIGHT + `in vec3 vW,vE; uniform vec3 uShal,uDeep; uniform float uDepthK; layout(location=0) out vec4 o; void main(){ vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); float z=vE.x-vW.z; bool wat=z<vE.y; vec3 c=wat?mix(uShal,uDeep,1.-exp(-z/uDepthK)):mix(vec3(.34,.33,.31),vec3(.15,.15,.15),smoothstep(0.,160.,z-vE.y)); o=finish(lin(c)*(uSky*.8+uSunCol*max(dot(n,uSunDir),0.)*.5),vW); }`;

export const quadVS = `precision highp float; in vec3 position; out vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
export const aoFS = `precision highp float; precision highp sampler2D; in vec2 vU; uniform sampler2D uD; uniform vec4 uProj; uniform vec2 uNF, uSz, uFull; uniform float uR; layout(location=0) out vec4 o;
float lz(vec2 u){ float z=texture(uD,u).r*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
vec3 P(vec2 u){ u=(floor(u*uFull)+.5)/uFull; float z=lz(u); return vec3((u*2.-1.)*uProj.xy*z,-z); }
void main(){ vec2 vU=(floor(gl_FragCoord.xy)*2.+.5)/uFull; float dz=texture(uD,vU).r; if(dz>=.99999){ o=vec4(1.); return; } vec3 p=P(vU); float z=-p.z; vec2 e=1./uFull;
  vec3 r=P(vU+vec2(e.x,0.))-p,l=p-P(vU-vec2(e.x,0.)),u=P(vU+vec2(0.,e.y))-p,d=p-P(vU-vec2(0.,e.y)); vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
  float R=clamp(z*uR,.7,140.), pr=R/(z*uProj.y)*.5; float a0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853, s=0.; const int N=14;
  for(int i=0;i<N;i++){ float t=(float(i)+.5)/float(N), a=a0+t*6.2831853*4.; vec2 q=vU+vec2(cos(a)*uSz.y/uSz.x,sin(a))*pr*t; vec3 v=P(q)-p; float d2=dot(v,v); s+=max(0.,dot(v,n)-.0012*z)/(d2+R*R*.015)*step(d2,R*R*4.); }
  float ao=max(0.,1.-s*2.*R*.42/float(N)); o=vec4(ao,fract(z*.01),floor(z*.01)/255.,1.); }`;
// Meter the rendered scene on the GPU. RGB holds energy above the soft
// highlight knee, alpha the average perceived brightness for exposure.
export const meterFS = `precision highp float; precision highp sampler2D;
uniform sampler2D uC; in vec2 vU; layout(location=0) out vec4 o;
void main(){
  vec2 texel=1./vec2(textureSize(uC,0));
  vec4 m=vec4(0.);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec3 c=texture(uC,vU+vec2(i,j)*texel*2.).rgb;
    float y=dot(c,vec3(.25,.66,.09));
    m+=vec4(c*smoothstep(.64,.99,max(y,max(c.r,c.g)*.84)),y);
  }
  o=m/9.;
}`;
export const finalFS = `precision highp float; precision highp sampler2D; in vec2 vU; uniform sampler2D uC,uA,uD,uG; uniform vec2 uGt; uniform vec2 uSz,uNF; uniform float uAo, uDim, uHue; layout(location=0) out vec4 o;
uniform highp sampler2D uMeter; uniform vec4 uLens;
vec3 develop(vec3 c,vec2 p){
  // Broad metering keeps a bright slice of sky from washing out a dark block.
  float night=uLens.y, gold=uLens.z;
  float level=textureLod(uMeter,vec2(.5),10.).a;
  vec4 local=textureLod(uMeter,p,3.7);
  float gain=clamp((.46-.31*night-mix(level,local.a,.36))*.49,-.105,.145);
  float y=dot(c,vec3(.26,.65,.09));
  vec3 v=c+(c-.43)*(.145-.035*night)*4.*y*(1.-y);
  v+=gain*c*(1.-c)*2.4;
  // Retain color in the highlights and a slightly cooler sky fill in shade.
  v=mix(vec3(dot(v,vec3(.26,.65,.09))),v,1.085);
  v*=vec3(1.015,1.,.978)+vec3(.084,.016,-.064)*gold*smoothstep(.24,.79,y);
  v+=vec3(-.008,.003,.015)*(1.-smoothstep(.15,.49,y));
  vec3 halo=textureLod(uMeter,p,1.35).rgb*.72+local.rgb*.28;
  v+=halo*(1.-v)*(.075+.31*night+.08*gold);
  vec2 d=p-.5;
  v*=1.026-.24*dot(d,d);
  return mix(c,clamp(v,0.,1.),uLens.x);
}
float lz(vec2 u){ float z=texture(uD,u).r*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
// a pixel that falls through a hairline gap between two walls takes its neighbour's colour
// the picture on each television cuts to a new shot every few seconds, each set on its own time
vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
vec3 look(float s,float i,float j){ vec3 h=h3(vec3(s,mod(i,997.),3.)); vec3 c=(.62+.72*h.x)*mix(vec3(1.10,1.,.82),vec3(.86,.96,1.16),h.y); if(j>.5) { vec3 q=h3(vec3(s+j*7.,mod(i,997.),11.)); c*=mix(.42,1.3,q.x)*mix(vec3(1.),mix(vec3(.7,.95,1.2),vec3(1.25,.95,.7),q.y),.55); } return c; }
vec3 flicker(vec2 u){ vec4 g=texture(uG,u); if(g.g<.02) return vec3(1.); float s=floor(g.r*255.+.5), j=floor(g.b*25.+.5), k=uGt.x/(2.4+mod(s,7.)*.55)+s*.37, i=floor(k); return mix(vec3(1.),mix(look(s,i-1.,j),look(s,i,j),smoothstep(0.,.05,fract(k))),g.g*uGt.y); }
vec2 mend(vec2 u){ vec2 e=1./vec2(textureSize(uD,0)); float c=lz(u); for(int i=0;i<2;i++){ vec2 d=i==0?vec2(e.x,0.):vec2(0.,e.y); float a=lz(u-d),b=lz(u+d); if(max(a,b)*1.015<c&&abs(a-b)<.03*min(a,b)) return u-d; } return u; }
void main(){ vec2 vV=mend(vU); vec3 c=texture(uC,vV).rgb; if(uLens.w>.5)c=max(vec3(0.),1.055*pow(c,vec3(1./2.4))-.055); if(uGt.y>0.) c*=flicker(vV); if(uAo>0.&&texture(uD,vV).r<.99999){ float z=lz(vV),s=0.,w=0.; for(int i=-2;i<=1;i++) for(int j=-2;j<=1;j++){ vec2 u=vV+(vec2(i,j)+.5)/uSz; vec4 a=texture(uA,u); float k=1./(1e-3+abs(lz(u)-z)/z*28.+.06); s+=a.r*k; w+=k; } float ao=mix(1.,s/w,uAo); c*=mix(vec3(ao),vec3(1.),.12*(1.-ao)); } if(uLens.x>0.) c=develop(c,vV); o=vec4(mix(c,mix(vec3(dot(c,vec3(.3,.59,.11)))*.42+vec3(.012,.016,.014),c*.42,uHue),uDim),1.); }`;

// water tanks: a drum with a cone roof at the measured place, size and height; its legs reach the roof
export const tankVS = COMMON + `
in vec3 position, normal; in vec4 aA; in vec2 aB; out vec3 vW,vN,vC; flat out vec2 vTB; out vec4 vF; out vec2 vP; flat out float vId, vFade, vUse, vMt, vAge, vLot, vFl; flat out int vKey;
void main(){ vFl=-1.; vTB=vec2(0.); vMt=-1.; vLot=-1.; vAge=.45; vFade=0.; vId=-1.; vP=vec2(0.); vUse=-1.; vKey=0; vF=vec4(40.,0.,0.,0.); float ev=aA.w-aB.x*aB.y, bt=max(aA.z+.6,ev-min(4.2,aB.x*1.75)); float z=position.z<.5?aA.z:position.z<1.5?bt:position.z<2.5?ev:aA.w; vec3 p=vec3(aA.xy+position.xy*aB.x,z); vN=normal.z>.1?normalize(vec3(normal.xy*aB.y,1.)):normal; vAge=.55+.5*fract(aA.x*.37); vC=!DATA?(position.z>1.9&&normal.z>.1?vec3(.68,.64,.58):vec3(.58,.52,.45)):vec3(.5); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.)); }`;

// trains, buses and boats, drawn over the finished picture and hidden by comparing with its depth
export const HID = `uniform sampler2D uD; uniform vec2 uNF; float lz(float z){ z=z*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
bool hid(){ float a=lz(gl_FragCoord.z),b=lz(texelFetch(uD,ivec2(gl_FragCoord.xy),0).r); return a>b+.12+.0008*b; }
`;
export const moveVS = COMMON + `
in vec3 position, normal; in vec4 aA, aB, aC; uniform float uMinPx; out vec3 vW,vN,vC,vL; flat out vec3 vS; flat out float vK;
void main(){ float dist=max(distance(aA.xyz,uCam),1.); vec3 d=aB.xyz; float s=max(1.,uMinPx*dist/(uPx*d.y)); vK=aC.w; vS=aB.xyz; d.yz*=s; if(aC.w<.5||aC.w>2.5) d.x*=max(1.,min(s,uMinPx*2.6*dist/(uPx*d.x))); vL=position*vS;
  vec3 q=position*d; float cp=cos(aB.w),sp=sin(aB.w),c=cos(aA.w),n=sin(aA.w); q=vec3(q.x*cp-q.z*sp,q.y,q.x*sp+q.z*cp); vec3 p=aA.xyz+vec3(q.x*c-q.y*n,q.x*n+q.y*c,q.z); vN=vec3(normal.x*c-normal.y*n,normal.x*n+normal.y*c,normal.z); vC=aC.rgb; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const moveFS = COMMON + LIGHT + NIGHT + HID + `
in vec3 vW,vN,vC,vL; flat in vec3 vS; flat in float vK; uniform float uX; layout(location=0) out vec4 o;
void main(){ bool h=hid(); if(h&&uX<.5) discard; bool train=vK>.5&&vK<2.5; vec3 n=normalize(vN), c=wx(vC,n,.5); float px=fwidth(vL.z), dark=max(uNight,step(1.5,vK)*step(vK,2.5)); vec3 e=vec3(0.);
  if(h){ o=vec4(mix(vC,vec3(1.),.12),1.); return; }
  if(abs(n.z)<.5){ float z=vL.z/vS.z; bool end=abs(vL.x)>vS.x*.499; float w=smoothstep(.44-px/vS.z,.44+px/vS.z,z)*(1.-smoothstep(.80-px/vS.z,.80+px/vS.z,z)); if(train) c=mix(vec3(.72,.74,.76),vC,smoothstep(.2,.24,z)*(1.-smoothstep(.34,.38,z)));
    if(!end){ float m=abs(fract(vL.x/1.55)-.5); w*=1.-smoothstep(.40,.44,m)*(1.-smoothstep(.1,.5,fwidth(vL.x))); } c=mix(c,vec3(.10,.12,.14),w); e+=vec3(1.,.93,.78)*w*dark*.95; if(end&&z<.3&&abs(abs(vL.y)-vS.y*.34)<.22) e+=vL.x>0.?vec3(1.4,1.35,1.2)*dark:vec3(1.1,.06,.03)*dark; }
  float far_=smoothstep(.5,1.6,px); vec3 L=lit(c,n,vW,uNight<.999?shadow(vW,n):1.)+e+lin(c)*street(vW.xy,1.)*.6; L=mix(L,L*.4+lin(vC)*mix(.75,1.0,uNight),far_); if(uX>.5) L=mix(L,lin(vC)*1.1,.75); o=finish(L,vW); }`;
export const lineVS = COMMON + `
in vec3 position; in vec3 aP, aQ; in vec4 aK; uniform vec2 uView; uniform float uW; out vec4 vC;
void main(){ mat4 m=projectionMatrix*viewMatrix; vec4 a=m*vec4(aP,1.), b=m*vec4(aQ,1.); float e=.3; if(a.w<e&&b.w<e){ gl_Position=vec4(2.,2.,2.,1.); return; } if(a.w<e) a=mix(a,b,(e-a.w)/(b.w-a.w)); if(b.w<e) b=mix(b,a,(e-b.w)/(a.w-b.w));
  vec2 A=a.xy/a.w*uView,B=b.xy/b.w*uView,t=B-A; t=dot(t,t)<1e-6?vec2(1.,0.):normalize(t); vec4 c=position.x<.5?a:b; float w=max(uW,1.5*uPx/c.w)*(aK.w>5.?.7:1.); c.xy+=(vec2(-t.y,t.x)*position.y*.5+t*(position.x-.5)*.5)*w/uView*c.w; vC=aK; gl_Position=c; }`;
export const lineFS = COMMON + HID + `in vec4 vC; uniform float uA; layout(location=0) out vec4 o; void main(){ bool h=hid(); float a=vC.w>5.?.75:vC.w>3.5?.4:1.; o=vec4(h?vC.rgb:mix(vC.rgb,vec3(1.),.18),a*uA*(h?.82:1.)); }`;

// Street details use the finished city's depth buffer, like the transit layer.
// rails and ties along the tracks that run in the open. The route is mapped; the pattern is standard track, drawn
export const railVS = COMMON + `in vec3 position; in vec4 aP; in vec3 aQ; out vec3 vW; out vec2 vR; flat out float vK;
void main(){ vec2 d=aQ.xy-aP.xyz.xy; float L=max(length(d),.01); d/=L; vec3 p=mix(aP.xyz,aQ,position.x); p.xy+=d*(position.x*2.-1.)*.12+vec2(-d.y,d.x)*position.y*1.45; p.z+=.07; vR=vec2(position.y*1.45,dot(p.xy,d)); vK=aP.w; vW=p; float far=distance(p,uCam); gl_Position=far>900.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const railFS = COMMON + LIGHT + HID + `in vec3 vW; in vec2 vR; flat in float vK; layout(location=0) out vec4 o;
void main(){ if(hid()) discard; float fy=fwidth(vR.y), fx=fwidth(vR.x), s=fract(vR.y/.56)*.56, tie=mix(smoothstep(0.,max(.012,fy),s)*(1.-smoothstep(.23,.23+max(.012,fy),s)),.41,smoothstep(.12,.4,fy))*step(abs(vR.x),1.28);
  float x=abs(abs(vR.x)-.7175), w=max(.036,fx*.5), rail=(1.-smoothstep(w,w+fx,x))*min(1.,.036/w+.25); vec3 n=vec3(0.,0.,1.);
  vec3 c=mix(vK<1.5?vec3(.45,.43,.40):vec3(.36,.36,.36),vec3(.27,.23,.20),tie); float a=max(vK<1.5?.85*(1.-smoothstep(1.2,1.45,abs(vR.x))):.25,tie*.92); c=wx(mix(c,vec3(.62,.62,.62),rail),n,.5); a=max(a,rail);
  float sh=uNight>.99?1.:shadow(vW,n); vec3 l=lit(c,n,vW,sh); l+=rail*(uSky*.35+uSunCol*.12*sh)*(1.-uNight); o=vec4(finish(l,vW).rgb,a*(1.-smoothstep(500.,850.,distance(vW,uCam)))); }`;
// a line's symbol over its train: always readable, gone when something stands in front
export const tagVS = `precision highp float; uniform mat4 projectionMatrix,viewMatrix; uniform vec2 uView,uNF; uniform vec3 uCam; uniform float uR,uX; uniform sampler2D uD;
in vec3 position; in vec4 aT; out vec2 vU; flat out float vI,vA;
float lz(float z){ z=z*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
void main(){ vec4 p=projectionMatrix*viewMatrix*vec4(aT.xyz,1.); float d=distance(aT.xyz,uCam); vU=position.xy; vI=aT.w; vec2 c=p.xy/p.w; float a=1.;
  if(uX<.5){ a=0.; for(int i=0;i<5;i++){ vec2 q=(c*.5+.5)*uView*2.+(i<4?vec2(float(i%2)*2.-1.,float(i/2)*2.-1.)*4.*uR:vec2(0.)); ivec2 k=ivec2(clamp(q,vec2(0.),uView*2.-1.)); a+=lz(texelFetch(uD,k,0).r)>p.w-2.5-.003*p.w?.2:0.; } a=smoothstep(.1,.7,a); }
  a*=smoothstep(22.,34.,d)*(1.-smoothstep(uX>.5?14000.:6500.,uX>.5?19000.:8500.,d)); vA=a; float s=mix(12.,6.5,smoothstep(250.,uX>.5?12000.:5500.,d))*uR;
  gl_Position=a<.02||p.w<1.?vec4(0.,0.,2.,1.):vec4(c+(position.xy*s+vec2(0.,uX>.5?0.:s*.9))/uView,0.,1.); }`;
export const tagFS = `precision highp float; uniform sampler2D uSym; in vec2 vU; flat in float vI,vA; layout(location=0) out vec4 o;
void main(){ vec2 u=(vec2(mod(vI,8.),floor(vI/8.))+clamp(vU*vec2(.5,-.5)+.5,.01,.99))/8.; vec4 t=texture(uSym,u); if(t.a<.02) discard; o=vec4(t.rgb/t.a,t.a*vA); }`;
export const streetVS = COMMON + `
in vec3 position,normal; in float part; in vec4 pose,paint;
out vec3 vW,vN,vC,vQ; flat out float vPart,vOn;
void main(){
  vQ=position; float a=pose.w,c=cos(a),s=sin(a);
  mat2 turn=mat2(c,s,-s,c);
  vOn=floor(paint.w+.5);   // 0 off, 1 on, 2 hazards, 3 emergency, 4 braking
  float grade=paint.w-vOn;
  vW=pose.xyz+vec3(turn*position.xy,position.z+grade*position.x);
  vN=vec3(turn*normal.xy,normal.z); vC=paint.rgb; vPart=part;
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
#ifdef TRAIN
  // Only transit uses the long-car exclusion. Road traffic checks bounds per model.
  // on foot, a vehicle that drives over the viewer isn't drawn from inside
  if(uCam.z-pose.z<3.6&&uCam.z>pose.z){ vec2 v=(uCam.xy-pose.xy)*turn; if(abs(v.x)<7.5&&abs(v.y)<1.7) gl_Position=vec4(2.,2.,2.,1.); }
#endif
}`;
export const streetFS = COMMON + LIGHT + HID + `
uniform float uDusk,uBlink; in vec3 vW,vN,vC,vQ; flat in float vPart,vOn; layout(location=0) out vec4 o;
#ifdef TRAIN
uniform sampler2D uSym,uBus;
#endif
#ifdef FIXTURE
uniform sampler2D uSheet; // digits, hand, walking person and kiosk screens, drawn by site/sheet.js
vec4 cell(vec2 p,vec4 r){ p=clamp(p,.01,.99); return texture(uSheet,vec2(r.x+p.x*r.z,r.y+(1.-p.y)*r.w)/vec2(1024.,512.)); }
#endif
// paint; windows; rubber; headlamps; tail lamps; metal; cargo box; street-light lens; red, yellow and green lenses; lit panel; clear glass; dark metal; red, white and blue emergency lights;
// orange-red stripe; dark blue; ferry orange; wheel rims; lit sign; stainless steel; transit windows; gloss black; white; MTA blue; gold; light blue; NYC Ferry blue; plates; taxi roof light; subway red
const vec3 K[33]=vec3[33](vec3(0.),vec3(.13,.21,.27),vec3(.07,.08,.09),vec3(.92,.93,.87),vec3(.62,.07,.06),vec3(.55,.61,.64),vec3(.86,.85,.8),vec3(.8,.8,.76),vec3(.3,.05,.04),vec3(.32,.24,.04),vec3(.04,.25,.14),vec3(.36,.45,.5),vec3(.72,.82,.85),vec3(.2,.22,.24),
  vec3(.42,.05,.04),vec3(.8,.82,.84),vec3(.05,.12,.42),vec3(.86,.24,.09),vec3(.06,.17,.42),vec3(.96,.44,.11),vec3(.70,.72,.74),vec3(.12,.07,.03),vec3(.66,.69,.71),vec3(.10,.14,.17),vec3(.045,.05,.055),vec3(.92,.93,.93),vec3(.04,.24,.55),vec3(.98,.73,.10),vec3(.30,.60,.84),vec3(.02,.30,.58),vec3(.93,.93,.89),vec3(.96,.94,.82),vec3(.56,.09,.12));
// What a car's paint and glass reflect: sky, a made-up row of buildings at the horizon, lit on the side that faces the sun, and the street
float vh(vec2 p); vec3 env(vec3 r){
  float az=atan(r.y,r.x)*4.3, k=floor(az), f=fract(az), h=mix(.10+.34*vh(vec2(k,3.)),.10+.34*vh(vec2(k+1.,3.)),smoothstep(.97,1.,f));
  vec2 to=-r.xy/max(length(r.xy),.01); float sunny=max(dot(to,normalize(uSunDir.xy+1e-4)),0.);
  vec3 wall=lin(mix(vec3(.50,.36,.28),vec3(.60,.56,.50),vh(vec2(k,8.))))*(amb(vec3(to,0.))+uSunCol*.55*sunny*smoothstep(.02,.16,r.z));
  wall*=.72+.28*step(.35,fract(f*6.))*step(.4,fract(r.z*34.));
  vec3 up=lin(skyc(r)), road=lin(vec3(.33,.33,.34))*(amb(vec3(0.,0.,1.))+uSunCol*.18);
  return mix(mix(road,wall,smoothstep(-.03,.01,r.z)),up,smoothstep(h-.02,h+.02,r.z));
}
float vh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(vh(i),vh(i+vec2(1.,0.)),f.x),mix(vh(i+vec2(0.,1.)),vh(i+1.),f.x),f.y); }
void main(){
  if(hid()) discard;
  int part=int(vPart+.5);
  if(part==12&&ign(gl_FragCoord.xy)>.35) discard;
  vec3 glow=vec3(0.); vec3 c=part==0?vC:K[min(part,32)];
#ifdef TRAIN
  if(vC.r>199.){ if(part==34) c=vec3(.60,.59,.56); if(part==35) c=vec3(.90,.72,.16); if(part==25) c=vec3(.74,.75,.74); } // platforms and the tram's towers
  if(part==16&&vC.r<99.) c=vec3(.06,.105,.24);
  if(part==0&&vC.r>99.&&vC.r<199.){ const vec3 B[5]=vec3[5](vec3(.98,.76,.12),vec3(.05,.22,.52),vec3(.06,.17,.42),vec3(.06,.17,.42),vec3(.70,.10,.12)); c=B[int(vC.r-99.5)]; } // each railroad's stripe: Long Island Rail Road yellow, Metro-North blue or, to New Haven, red
  if(part>39){ // the line's own sign: printed or full color, or a single color of small lights. paint.r is the line's place in the table
    const vec3 G[9]=vec3[9](vec3(0.,3.24,.2),vec3(.24,3.25,.2),vec3(.9,2.44,.28),vec3(1.04,2.44,.3),vec3(.98,2.46,.27),vec3(.47,2.71,.11),vec3(3.07,2.71,.11),vec3(.47,2.71,.11),vec3(3.07,2.71,.11));
    vec3 g=G[part-40]; float s=sign(vQ.y); vec2 q=(part<45?vec2(vQ.y-g.x,vQ.z-g.y):vec2(-s*(vQ.x-s*g.x),vQ.z-g.y))/g.z; bool led=part<42||part==45||part==46;
    vec2 u=(vec2(mod(vC.r,8.),floor(vC.r/8.)+(led?4.:0.))+clamp(q*vec2(.5,-.5)+.5,.02,.98))/8.; vec4 t=texture(uSym,u);
    if(led){ vec2 d=fract(q*9.)-.5; float dots=mix(1.-smoothstep(.12,.3,dot(d,d)),.6,smoothstep(.25,.9,fwidth(q.x)*9.)); c=vec3(.05); glow=(part<45?vec3(2.6,.10,.09):vec3(2.2,.85,.12))*t.a*dots*(.55+.75*uNight); }
    else { c=mix(vec3(.06),t.rgb/max(t.a,.01),t.a); glow=lin(c)*(.2+.9*uNight)*(part==44?1.5:1.); }
  }
#endif
#if !defined(FIXTURE) && !defined(TRAIN)
  if(part==50){ const vec3 S[6]=vec3[6](vec3(.90,.74,.62),vec3(.83,.64,.50),vec3(.70,.51,.37),vec3(.55,.38,.27),vec3(.40,.27,.19),vec3(.28,.19,.14)); c=S[int(fract(dot(vC,vec3(53.1,91.7,37.3)))*5.99)]; } // a rider's face and hands
  if(part==51) c=vec3(.13,.17,.25); // and jeans
#endif
  if(part==0&&vC.b<0.&&vC.r<99.) c=vec3(.80,.55,.045); // signal housings
#ifdef FIXTURE
  if(part==33){ // walk signal: a white person, or an orange hand with the seconds left. paint is the state, the seconds and whether the flash is on
    vec2 q=vec2(vQ.y,vQ.z)/vec2(.43,.41)+.5; float left=vC.g; c=vec3(.035); float hand=vC.r<1.5?1.:0.; vec4 s=q.x<.52?cell(vec2(q.x/.52,q.y),vec4(hand>.5?640.:768.,0.,128.,128.)):vec4(0.);
    float a=s.a*(hand>.5?(vC.r>.5&&vC.b<-1.5?0.:1.):1.); if(vC.r>.5&&vC.r<1.5&&q.x>.52){ float k=(q.x-.53)/.46*2., d=k<1.?floor(left/10.):mod(left,10.); if(k<1.||k<2.) a=(k<1.&&d<.5)?0.:cell(vec2(fract(k),(q.y-.1)/.8),vec4(d*64.,0.,64.,128.)).a*step(.1,q.y)*step(q.y,.9); }
    float dots=mix(1.,.55+.45*sin(q.x*190.)*sin(q.y*190.),1.-smoothstep(.2,.8,fwidth(q.x)*60.)); glow=(vC.r<1.5?vec3(2.1,.62,.06):vec3(1.7,1.75,1.8))*a*dots*(.8+.5*uNight); }
  if(part==34){ vec2 q=vec2(.5-(vQ.x-.02)*sign(vQ.y)/.68,(vQ.z-1.355)/1.21); vec3 s=cell(q,vec4(floor(vC.r*3.99)*180.,192.,180.,320.)).rgb; c=s*.35; glow=lin(s)*(.55+.55*uNight); }
  if(part==35||part==36){ vec2 q=part==35?vec2(.5-(vQ.x-.24)*sign(vQ.y)/.36,(vQ.z-2.73)/.09):vec2(vQ.y*-1./.15+.5,fract((vQ.z-(vQ.z>2.4?2.595:2.105))/.15)); vec4 s=cell(q,part==35?vec4(0.,128.,256.,64.):vec4(896.,0.,128.,128.)); c=part==35?mix(K[20],s.rgb/max(s.a,.01),s.a):mix(K[24],vec3(.93),s.a); if(part==36) glow=vec3(.5)*s.a*uNight; }
  if(part==38){ c=vec3(.03,.36,.17); glow=vec3(.05,.55,.24)*(.12+1.1*uNight); } if(part==39){ c=vec3(.88,.89,.84); glow=vec3(1.,.93,.76)*1.15*uNight; }
  if(part==41){ float u=vQ.x*.6+vQ.y; vec2 q=abs(fract(vec2(u+vQ.z,u-vQ.z)*8.)-.5); float px=fwidth(u)*8.+fwidth(vQ.z)*8.; if(mix(step(.41,max(q.x,q.y)),.24,smoothstep(.12,.5,px))<ign(gl_FragCoord.xy)*.98+.01) discard; c=vec3(.50,.53,.54); } // chain-link
  if(part==42){ vec2 q=abs(fract(vec2(vQ.x+vQ.y,vQ.z)*(vC.r>.5?8.:16.))-.5); float px=(fwidth(vQ.x+vQ.y)+fwidth(vQ.z))*(vC.r>.5?8.:16.); if(mix(step(.43,max(q.x,q.y)),.30,smoothstep(.12,.5,px))<ign(gl_FragCoord.xy)*.98+.01) discard; c=vC; } // a net
  if(part==43) c=mix(vC.gbr,vec3(.93,.74,.30),.35);
  if(part==48) c=vec3(.20,.35,.14); // leaves in a planter
  if(part==37){ c=vec3(.10,.22,.36); glow=vec3(.16,.42,.75)*(.5+.6*uNight); }
#endif
  vec3 n=normalize(vN);
  { // road film: heavier low down and behind the wheels, some vehicles cleaner than others
    float dirt=0.; vec3 film=vec3(.40,.37,.33); float bn=vn(vQ.xz*vec2(1.3,2.6)+vQ.y);
#ifdef TRAIN
    if(part==22||part==20||part==13||part==5||part==24||part==32) dirt=n.z>.5?.42+.3*(bn-.5):.10+.34*(1.-smoothstep(.9,2.1,vQ.z))+.16*(bn-.5)+.14*smoothstep(3.2,3.6,vQ.z)*(1.-smoothstep(3.6,3.9,vQ.z));
#else
    if(part==0||part==5||part==6||part==13||part==22||part==25||part==26||part==15||part==27||part==14||part==16){ float w=.35+.9*fract(sin(dot(vC,vec3(127.1,311.7,74.7)))*4375.85); dirt=w*(.05+.42*(1.-smoothstep(.25,1.15,vQ.z))*(.6+.8*bn)+(part==6?.14*bn:0.)+(n.z>.5?.06*bn:0.)); }
    if(part==2||part==30) dirt=.22;
#endif
    c=mix(c,film*mix(.75,1.15,dot(c,vec3(.3,.6,.1))),clamp(dirt,0.,.6));
  }
  c=wx(c,n,.6);
  vec3 light=lit(c,n,vW,uNight>.99?1.:shadow(vW,n));
  if(part==22){ float f=vQ.z*22., b=vQ.z<1.95||vQ.z>2.9?1.:0.; c*=1.-.10*b*(1.-smoothstep(.12,.5,fwidth(f)))*(.5+.5*cos(f*6.283)); light=lit(c,n,vW,shadow(vW,n)); }
  light+=lin(c)*(.08+uNight*.13);
  { // glass, polished paint and steel mirror the sky, and the street below the horizon
    float g=part==1||part==23||part==24||part==3?.055:part==0||part==19||(part>24&&part<30)?.035:part==22||part==20||part==5?.30:0.;
    if(g>0.){ vec3 v=normalize(uCam-vW), r=reflect(-v,n); float k=g+(1.-g)*pow(1.-clamp(dot(v,n),0.,1.),5.)*(g>.2?.6:.8); vec3 e=mix(uGnd*.42,mix(uSky*1.25,uSky*.8,clamp(r.z,0.,1.)),smoothstep(-.06,.10,r.z)); e*=mix(.45,1.,smoothstep(.0,.38,r.z));
#if !defined(FIXTURE) && !defined(TRAIN)
      float near_=(1.-smoothstep(60.,130.,distance(uCam,vW)))*(1.-uNight);
      if(near_>0.&&(part==0||part==1||part==5||part==20||part>24&&part<30)){ // flat panels bow outward a little, as pressed steel does
        vec3 m=n; if(part!=20){ if(abs(n.z)<.6) m.z+=(vQ.z-.78)*.22; } m=normalize(m);
        vec3 b=reflect(-v,m); float F=pow(1.-clamp(dot(v,m),0.,1.),5.); e=mix(e,env(b),near_); k=mix(k,part==1?.16+.78*F:part==20||part==5?.34+.4*F:.12+.62*F,near_);
        if(part==1) light=mix(light,lin(vec3(.10,.12,.13))*amb(n),.94*near_);
      }
#endif
      float s=pow(max(dot(r,uSunDir),0.),part==0?420.:g>.2?60.:900.); light=mix(light,e,k*(part==0||part>24?mix(.75,1.,1.-uNight):1.))+uSunCol*s*(uNight>.99?0.:shadow(vW,n))*(part==0?1.1:g>.2?.35:2.2); } }
#if !defined(FIXTURE) && !defined(TRAIN)
  // Broken sky reflection on glass and fine ridges inside the lamp lenses.
  if(part==1 && distance(uCam,vW)<65.){
    vec3 r=reflect(normalize(vW-uCam),n);
    float h=.10+.28*vh(floor(r.xy*6.));
    float sky=smoothstep(h-.045,h+.045,r.z);
    light=mix(light,light*(.71+.15*sky)+uSky*(.014+.12*sky+.025*smoothstep(.75,1.6,vQ.z)),uNight); // by day the skyline in env() does this
  }
  if(part==3 || part==4){
    float band=vQ.z*43.;
    light*=1.+.18*cos(band*6.283)*(1.-smoothstep(.1,.55,fwidth(band)));
  }
#endif
  if(part==23) light+=vec3(1.,.92,.76)*uNight*min(vOn,1.)*(.62+.2*sin(floor(vQ.x*.75)*7.));
#ifdef TRAIN
  if(part==21&&vC.b>999.5){ // a bus's own route and destination, in rows of small amber lights
    vec2 q=vQ.x>6.?vec2(vQ.y/1.75+.5,(vQ.z-2.84)/.25+.5):vQ.x<-6.?vec2(.5-vQ.y/.92,(vQ.z-2.86)/.23+.5):vec2((vQ.x-2.2)/1.7,(vQ.z-2.62)/.24); bool rear=vQ.x<-6.; q=clamp(q,.01,.99);
    float i=floor(vC.b-999.5); vec2 u=vec2(mod(i,2.)*528.+(rear?336.+q.x*192.:q.x*336.),(floor(i/2.)+1.-q.y)*48.)/vec2(1056.,1536.); float ink=texture(uBus,u).r;
    vec2 g=q*(rear?vec2(80.,20.):vec2(140.,20.)), e=fract(g)-.5; float dots=mix(1.-smoothstep(.10,.30,dot(e,e)),.72,smoothstep(.2,.7,fwidth(g.y))); light+=vec3(2.3,.95,.14)*ink*dots*(.75+.55*uNight); }
  else
#endif
  if(part==21){ vec2 g=vec2(vQ.x+vQ.y,vQ.z)*vec2(14.,23.), q=fract(g); float t=step(.42,ign(floor(g)*7.+3.))*step(.15,fract(g.x/6.)); float far=smoothstep(.3,1.2,fwidth(vQ.z)*23.); light+=vec3(1.6,.62,.08)*mix(t*step(.18,q.x)*step(.18,q.y),.45,far)*(.35+.65*uNight); }
  light+=glow;
  if(part==31) light+=vec3(1.3,1.22,.85)*uNight*min(vOn,1.);
  if(vOn==3.&&part>13&&part<17){ float f=fract(uBlink*1.55+vC.b*7.3), q=step(fract(f*6.),.6); bool A=f<.5; if(part==14?A:!A) light+=q*(part==14?vec3(3.4,.10,.05):part==16?vec3(.10,.42,3.6):vec3(2.6,2.6,2.7)); }
#ifdef TRAIN
  if(vC.b<-.5){ if(part==3||part==4){ if((part==3)==(vC.g<.5)) light+=(part==3?vec3(1.9,1.8,1.5):vec3(1.5,.05,.03))*(.45+.75*uNight); else light*=.4; } } else
#endif
  if(part==3 || part==4) light+=vOn>1.5&&vOn<2.5?vec3(2.2,1.,.08):min(vOn,1.)*max(uNight,.62*uRain+.48*uSnow)*(part==3?vec3(2.,1.86,1.4):vec3(1.,.025,.005));
  if(part==4 && vOn==4.) light+=vec3(2.7,.045,.012);
  if(part==7) light+=vOn*mix(vec3(1.7,1.72,1.7),vec3(2.,1.45,.8),step(.68,vC.r));
  if(part==8&&vC.r<.25) light+=vec3(1.9,.06,.03);
  if(part==9&&abs(vC.r-.5)<.2) light+=vec3(1.9,.95,.04);
  if(part==10&&vC.r>.75) light+=vec3(.05,1.45,.62);
  if(part==11) light+=vec3(.5,.62,.7)*smoothstep(.2,.7,uDusk);
  o=finish(light,vW);
}`;
// A street light's reach: read how far away the picture is at this pixel, work out where that is, and brighten what's near the lamp.
export const poolVS = COMMON + `
in vec3 position; in vec4 pose; out vec3 vW; flat out vec4 vL;
void main(){ vL=pose; vW=pose.xyz+position*vec3(15.,15.,10.)-vec3(0.,0.,3.); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const poolFS = COMMON + HID + `
in vec3 vW; flat in vec4 vL; layout(location=0) out vec4 o;
void main(){ vec3 p=uCam+(vW-uCam)*(lz(texelFetch(uD,ivec2(gl_FragCoord.xy),0).r)/lz(gl_FragCoord.z)), d=p-vL.xyz; float r=length(d.xy)/14.5; if(r>1.||d.z>.6||d.z<-13.) discard;
  float k=(1.-r*r)*(1.-r*r)*smoothstep(.6,-3.,d.z); o=vec4((vL.w>1.5?vL.w>2.5?vL.w>3.5?vec3(.75):vec3(.12,.26,1.):vec3(1.,.10,.06):mix(vec3(.92,.95,1.),vec3(1.,.8,.5),step(.68,vL.w))*.95)*k,0.); }`;
// A glint on wet asphalt is elongated along the sight line. Restrict the
// depth samples to small volumes between the observer and the lamps.
// pose.xyz is the light. paint holds gain, half-width, height and range.
export const glintVS = COMMON + `
in vec3 position; in vec4 pose,paint;
out vec3 ray; flat out vec3 source; flat out vec4 shine; flat out vec2 axis;
void main(){
  source=pose.xyz-uCam;
  if(pose.w==7.){
    // Two dipped beams form a fan just beyond the front bumper.
    axis=paint.xy;
    float along=(position.x+1.)*6.;
    ray=source+vec3(axis*along+vec2(-axis.y,axis.x)*position.y*(1.5+.25*along),
                    position.z*.56+paint.z*along);
    shine=vec4(7.,paint.w,paint.z,0.);
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
    return;
  }
  axis=source.xy/max(.01,length(source.xy));
  vec2 side=vec2(-axis.y,axis.x);
  // Narrow the volume at the viewer. A box wide enough for a distant
  // streak would otherwise cover most of the phone screen for each lamp.
  float t=.5*(1.-position.x);
  ray=source-vec3(axis*t*paint.w-side*position.y*paint.y*(1.-.57*t),
                   paint.z-position.z*(1.75-.98*t));
  shine=vec4(pose.w,paint.xyz);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
}`;
export const glintFS = COMMON + HID + `
uniform sampler2D uShot,uWave;
in vec3 ray; flat in vec3 source; flat in vec4 shine; flat in vec2 axis;
layout(location=0) out vec4 o;
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy);
  // Only the two wet pavement codes from the ground pass can catch light.
  float wet=1.-texelFetch(uShot,q,0).a;
  if(wet>.021 || (shine.x!=7. && wet<.010)) discard;
  vec3 p=ray*(lz(texelFetch(uD,q,0).r)/lz(gl_FragCoord.z));
  if(shine.x==7.){
    vec3 local=p-source;
    float x=dot(local.xy,axis), y=abs(dot(local.xy,vec2(-axis.y,axis.x)));
    float lift=abs(local.z-x*shine.z);
    if(lift>.55 || x<=0. || x>=12.)discard;
    float spread=.59+.19*x;
    float k=1.-smoothstep(.07,spread,abs(y-.72));
    k*=smoothstep(0.,1.4,x)*(1.-smoothstep(2.,12.,x))*(1.-smoothstep(.16,.55,lift));
    o=vec4(vec3(.15,.14,.115)*shine.y*k,0.);
    return;
  }
  vec3 l=source-p;
  float h=shine.w, gap=dot(l.xy,axis), d=dot(p.xy,axis);
  if(gap<0. || d<.3 || abs(l.z-h)>1.7 || p.z>-.025)discard;
  float side=dot(l.xy,axis.yx*vec2(-1.,1.));
  if(abs(side)>shine.z || abs(l.z-h)>1.7-.98*gap/max(1.,gap+d))discard;
  // Compare the two elevation angles without per-pixel trigonometry.
  vec2 eye=normalize(vec2(d,-p.z)), lamp=normalize(vec2(gap,max(.12,l.z)));
  float error=1.-dot(eye,lamp);
  if(error>.23)discard;
  float kind=shine.x;
  vec2 world=uCam.xy+p.xy;
  vec2 r=textureLod(uWave,world*vec2(1.7,2.1),0.).rg-.5;
  vec2 grain=textureLod(uWave,world*.28,0.).rg-.5;
  float across=side/shine.z+.20*grain.x+.075*r.x;
  float k=exp(-11.*across*across-22.*error);
  k*=.22+1.6*smoothstep(-.38,.41,r.y+.47*grain.y);
  k*=smoothstep(0.,.45,gap)*(1.-smoothstep(1.05,1.7,abs(l.z-h)));
  vec3 col=kind<.5?vec3(1.,.052,.021):kind<1.5?vec3(1.,.5,.025):
           kind<2.5?vec3(.025,1.,.52):kind<3.5?vec3(1.,.91,.71):
           kind<4.5?vec3(1.,.027,.008):kind<5.5?vec3(1.,.41,.025):vec3(1.,.83,.61);
  o=vec4(col*k*shine.y*(wet<.016?.38:1.),0.);
}`;
export const shadeVS = COMMON + `
in vec3 position; in vec4 pose,paint; out vec2 vP; void main(){ vP=position.xy*2.; float c=cos(pose.w),s=sin(pose.w); vec2 q=position.xy*paint.xy; gl_Position=projectionMatrix*viewMatrix*vec4(pose.xyz+vec3(q.x*c-q.y*s,q.x*s+q.y*c,q.x*paint.z),1.); }`;
// painted lines on the road. way is the direction across the line, tone is the distance along it, the style and half its width in metres
export const stripeVS = COMMON + `
in vec3 position,tone; in vec2 way; out vec3 vW; out float vS,vA,vA0; flat out float vK;
void main(){ vec4 q=viewMatrix*vec4(position,1.); float w=max(-q.z,1.), half_=max(tone.z,.6*w/uPx); vA=tone.z/half_; vW=position+vec3(way*half_,.05); vS=tone.x; vK=tone.y; vA0=1.-2.*float(gl_VertexID%2); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const stripeFS = COMMON + LIGHT + HID + `
uniform sampler2D uSheet; in vec3 vW; in float vS,vA,vA0; flat in float vK; layout(location=0) out vec4 o;
float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); }
float wear(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(12.99,78.23)),dot(i+vec2(1.,0.),vec2(12.99,78.23)),dot(i+vec2(0.,1.),vec2(12.99,78.23)),dot(i+1.,vec2(12.99,78.23))))*43758.5); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
void main(){
  float a=lz(gl_FragCoord.z),b=lz(texelFetch(uD,ivec2(gl_FragCoord.xy),0).r); if(a>b+.42+.002*b) discard;
  float on=1.; if(vK>.5&&vK<1.5){ float e=max(fwidth(vS),.02), u=mod(vS,12.); on=mix(smoothstep(-e,e,u)*(1.-smoothstep(3.-e,3.+e,u)),.25,smoothstep(2.,7.,e)); }
  if(vK>2.5){
    float e=max(fwidth(vS),.01), u=abs(mod(vS,1.15)-.575);
    on=mix(1.-smoothstep(.245-e*.5,.245+e*.5,u),.42,smoothstep(.4,1.1,e))*(1.-smoothstep(230.,430.,a));
  }
  float px=max(fwidth(vS),.004); vec3 tint=vK>1.5&&vK<2.5||vK>5.5&&vK<6.5?vec3(.98,.74,.18):vK>3.5&&vK<4.5?vec3(.24,.50,.29):vK>7.5&&vK<8.5?vec3(.60,.20,.15):vec3(.95,.95,.93);
  if(vK>3.5&&vK<4.5||vK>7.5&&vK<8.5) on=.9;
  if(vK>8.5&&vK<9.5){ float far=step(3.5,vS), y=(vS-far*3.9)/2.9; on=y<0.||y>1.?0.:texture(uSheet,vec2(722.+far*150.+(vA0*.5+.5)*146.,194.+(1.-y)*156.)/vec2(1024.,512.)).a; on*=1.-smoothstep(.25,.7,px); }
  if(vK>9.5){ const vec3 Q[8]=vec3[8](vec3(.655,.705,.665),vec3(.55,.62,.55),vec3(.76,.76,.74),vec3(.86,.80,.68),vec3(.30,.32,.33),vec3(.80,.52,.36),vec3(.682,.733,.690),vec3(.80,.73,.60)); tint=Q[int(vK-9.5)]; on=1.; } // a court's surface where the city's map has none: painted asphalt, clay, concrete, sand, play surface, infield dirt, the city map's own court color
  if(vK>4.5&&vK<5.5){ float u=fract((vS+vA0*.5)/2.4)*2.4, e=max(px,.02); on=mix(smoothstep(-e,e,u-.1)*(1.-smoothstep(-e,e,u-.42)),.16,smoothstep(.5,2.,px)); }
  if(vK>5.5&&vK<6.5){ float u=mod(vS,3.); on=mix(step(u,1.2),.4,smoothstep(.6,2.5,px)); }
  if(vK>6.5&&vK<7.5){ // a bicycle and an arrow, stretched along the lane the way the city paints them
    vec2 q=vec2(vA0*1.05,vS); float w=.055+px*.4; vec2 z=vec2(1.,.55); float d=1e3; vec2 a1=vec2(-.27,.62),a2=vec2(.27,.62);
    d=min(abs(length((q-a1)*z)-.2),abs(length((q-a2)*z)-.2)); d=min(d,seg(q,a1,vec2(-.12,1.12))); d=min(d,seg(q,vec2(-.12,1.12),vec2(.2,1.12))); d=min(d,seg(q,a2,vec2(.17,1.36))); d=min(d,seg(q,vec2(0.,.62),vec2(.2,1.12))); d=min(d,seg(q,a1,vec2(0.,.62))); d=min(d,seg(q,vec2(0.,.62),vec2(-.15,1.28))); d=min(d,seg(q,vec2(.08,1.38),vec2(.27,1.36))); d=min(d,seg(q,vec2(-.24,1.29),vec2(-.06,1.29)));
    float arrow=min(seg(q,vec2(0.,2.),vec2(0.,3.4)),min(seg(q,vec2(0.,3.4),vec2(-.24,2.85)),seg(q,vec2(0.,3.4),vec2(.24,2.85)))); on=1.-smoothstep(w*.7,w*1.3,min(d,arrow-.02)); on*=1.-smoothstep(.12,.4,px); }
  // Snow sticks unevenly on travelled pavement. Let the paint show through.
  float cover=uSnow*(.30+.43*wear(vW.xy*.41));
  float k=on*min(vA*1.35,1.)*smoothstep(.07,.16,vA)*(1.-cover)*(.71+.27*wear(vW.xy*1.7)); if(k<.01) discard;
  vec3 n=vec3(0.,0.,1.); o=finish(wx(lit(tint,n,vW,shadow(vW,n)),n,vK>13.5&&vK<14.5?.12:.35),vW);
  // White road paint catches artificial light too. A dark stripe across a
  // brightly lit intersection looks like a hole in the pavement.
  if(vK<9.5 && uNight>0.){
    float shine=uNight*(1.-smoothstep(42.,160.,a));
    o.rgb=max(o.rgb,tint*vec3(.71,.655,.55)*shine*(1.-.13*uRain));
  }
  o.a=k*(1.-.22*uRain);
}`;
export const shadeFS = COMMON + HID + `
in vec2 vP; layout(location=0) out vec4 o; void main(){ if(hid()) discard; vec2 e=1.-smoothstep(.62,1.,abs(vP)); o=vec4(vec3(1.-.55*e.x*e.y),0.); }`;

// ---------- planes and helicopters
export const airVS = COMMON + `
in vec3 position,normal; in float part; in vec4 pose,turn,paint; uniform float uSpin; out vec3 vW,vN,vC; flat out float vPart,vGear;
void main(){
  vec3 q=position, m=normal; if(part>21.5){ float c=cos(uSpin),s=sin(uSpin); q.xy=mat2(c,s,-s,c)*q.xy; } if(part>19.5&&abs(q.z-3.5)<.03&&abs(q.y)<5.6) q.x+=.8;
  q*=vec3(pose.w,turn.w,pose.w);
  float a=cos(turn.z),b=sin(turn.z); mat3 roll=mat3(1.,0.,0.,0.,a,b,0.,-b,a);
  a=cos(turn.y); b=sin(turn.y); mat3 nose=mat3(a,0.,b,0.,1.,0.,-b,0.,a);
  a=cos(turn.x); b=sin(turn.x); mat3 yaw=mat3(a,b,0.,-b,a,0.,0.,0.,1.); mat3 all=yaw*nose*roll;
  vW=pose.xyz+all*q; vN=all*m; vC=paint.rgb; vPart=part; vGear=paint.w; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`;
export const airFS = COMMON + LIGHT + HID + `
in vec3 vW,vN,vC; flat in float vPart,vGear; layout(location=0) out vec4 o;
void main(){
  if(hid()) discard; int p=int(vPart+.5); if(p==21&&vGear<.5) discard; if(p==20&&ign(gl_FragCoord.xy)>.2) discard;
  vec3 c=p==1?vec3(.12,.18,.24):p==2||p==22?vec3(.09,.1,.12):p==5?vec3(.72,.76,.79):p==16?vec3(.22,.33,.47):p==20?vec3(.45,.5,.55):p==21?vec3(.16,.17,.19):vC;
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; o=finish(lit(c,n,vW,shadow(vW,n))+lin(c)*(.1+uNight*.22),vW);
}`;
// ---------- ships
export const shipVS = COMMON + `
in vec3 position,normal; in float part; in vec4 pose,size,tint; out vec3 vW,vN,vC,vQ; flat out float vPart,vId;
void main(){ vec3 q=position*size.xyz, m=normalize(normal/size.xyz); float c=cos(pose.w),s=sin(pose.w); vQ=position; vPart=part; vId=size.w; vC=tint.rgb; vW=pose.xyz+vec3(c*q.x-s*q.y,s*q.x+c*q.y,q.z); vN=vec3(c*m.x-s*m.y,s*m.x+c*m.y,m.z); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const shipFS = COMMON + LIGHT + HID + `
in vec3 vW,vN,vC,vQ; flat in float vPart,vId; layout(location=0) out vec4 o; float h1(float x){ return fract(sin(x*12.9898)*43758.5453); }
void main(){
  if(hid()) discard; int p=int(vPart+.5); vec3 c=p==0?vC:p==1?vec3(.88,.89,.88):p==2?vec3(.13,.19,.24):p==3?vec3(.36,.17,.13):p==5?vec3(.10,.11,.12):p==6?vec3(.78,.70,.52):p==7?vec3(.58,.61,.62):p==8?vec3(.95,.95,.91):p==9?vec3(.36,.09,.07):vec3(.5), glow=vec3(0.);
  if(p==4){ const vec3 B[8]=vec3[8](vec3(.55,.13,.11),vec3(.10,.25,.45),vec3(.68,.33,.10),vec3(.12,.35,.27),vec3(.55,.57,.58),vec3(.80,.79,.74),vec3(.38,.10,.18),vec3(.08,.38,.52)); c=B[int(h1(floor((vQ.x+.46)/.058)*7.+floor((vQ.y+.47)/.134)*31.+floor((vQ.z-13.)/2.6)*113.+vId)*7.99)]; }
  if(p==2&&uNight>.02) glow=vec3(1.,.82,.55)*uNight*.8*step(.35,h1(floor(vQ.x*60.)+floor(vQ.y*9.)*17.+floor(vQ.z*.4)*5.+vId));
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; c=wx(c,n,p==3||p==4?1.:.4); o=finish(lit(c,n,vW,uNight<.999?shadow(vW,n):1.)+glow,vW);
}`;
export const lampVS = COMMON + `
in vec3 position; in vec4 spot,tone; out vec3 vT; void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(spot.xyz,1.); gl_PointSize=clamp(spot.w*uPx/max(gl_Position.w,1.)*2.2,3.,26.); vT=tone.rgb+position*0.; }`;
export const lampFS = COMMON + HID + `
in vec3 vT; layout(location=0) out vec4 o; void main(){ if(hid()) discard; float r=length(gl_PointCoord-.5)*2.; o=vec4(vT*(smoothstep(1.,0.,r)*.55+smoothstep(.45,.2,r)),1.); }`;
export const trailVS = COMMON + `
in vec3 position; in vec4 spot,tone; out vec4 vT; void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(spot.xyz+position*0.,1.); vT=tone; }`;
export const trailFS = COMMON + HID + `
in vec4 vT; layout(location=0) out vec4 o; void main(){ if(hid()) discard; o=vT; }`;

// ---------- water surface
// Ripples at four sizes. px is the width of a pixel out there, in metres; ripples too small to see turn into roughness instead.
const RIPPLE = `
uniform sampler2D uWave, uShot; uniform float uWT,uSeaAmp; uniform mat4 uVP;
vec2 slopes(vec2 p, float px, float amp, out float rough){ amp*=uSeaAmp;
  vec2 s=vec2(0.); rough=.0007; const vec4 O[4]=vec4[4](vec4(67.,.046,.35,2.6),vec4(21.,.058,1.45,1.5),vec4(6.7,.066,2.75,.85),vec4(2.15,.062,4.2,.46));
  for(int i=0;i<4;i++){ vec4 q=O[i]; float a=q.y*amp, w=1.-smoothstep(q.x*.018,q.x*.11,px); rough+=a*a*(1.-w*w); if(w<.01) continue;
    float c=cos(q.z),n=sin(q.z); vec2 u=vec2(p.x*c+p.y*n,p.y*c-p.x*n)/q.x; vec2 A=(texture(uWave,u-vec2(uWT*q.w/q.x,0.)).rg-.5)*6., B=(texture(uWave,u.yx*.79+vec2(.37-uWT*q.w*.7/q.x,uWT*.11/q.x)).rg-.5)*6.; A=(A+B.yx)*.7071; s+=vec2(A.x*c-A.y*n,A.x*n+A.y*c)*a*w; }
  return s; }
// what a ray leaving the water runs into, looked up in the finished picture. a is how sure we are.
vec4 mirror(vec3 P, vec3 r, float dw, int steps){
  float t=.6+dw*.004, g=pow(max(2600./t,4.),1./float(steps)); // the last step reaches across the harbor
  for(int i=0;i<steps;i++){ vec4 c=uVP*vec4(P+r*t,1.); if(c.w<uNF.x) break; vec3 s=c.xyz/c.w*.5+.5; if(s.x<0.||s.y<0.||s.x>1.||s.y>1.) break;
    float z=textureLod(uD,s.xy,0.).r, over=c.w-lz(z);
    if(z<.99999&&over>0.&&over<t*.6+6.){ float a=t/g,b=t; for(int k=0;k<5;k++){ float m=(a+b)*.5; vec4 e=uVP*vec4(P+r*m,1.); vec3 f=e.xyz/e.w*.5+.5; if(e.w>lz(textureLod(uD,f.xy,0.).r)){ b=m; s=f; } else a=m; }
      vec4 col=textureLod(uShot,s.xy,0.); vec2 d=min(s.xy,1.-s.xy); return vec4(lin(col.rgb),smoothstep(.5,.9,col.a)*smoothstep(0.,.07,min(d.x*1.5,d.y))); }
    t*=g; }
  return vec4(0.); }
float fres(float c, float rough){ float k=sqrt(rough); return .02+.98*pow(1.-c,5.*exp(-2.69*k))/(1.+22.7*pow(k,1.5)); }
float glint(vec3 n, vec3 v, float rough){ vec3 h=normalize(v+uSunDir); float c=max(dot(n,h),.05), t=(1.-c*c)/(c*c), m=rough*2.+.0012; return min(exp(-t/m)/(3.1416*m*c*c*c*c)*(.02+.98*pow(1.-max(dot(v,h),0.),5.))*.3/max(dot(n,v),.12),7.); }
`;
export const seaVS = `precision highp float; in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }`;
export const seaFS = steps => COMMON + LIGHT + HID + RIPPLE + `
uniform sampler2D uBeach; uniform vec3 uBeachBox;
uniform int uBursts; uniform vec4 uFlash[7]; uniform vec3 uFirelight[7];
uniform mat4 uInvVP, uRainRay; uniform vec4 uBoat[6]; uniform vec2 uHull[6]; uniform int uBoats; layout(location=0) out vec4 o;
// Rain on pavement. Trace the visible block in the existing depth buffer,
// with a soft, broken reflection on asphalt and a sharper one in shallow pools.
float drops(vec2 p,float time){
  vec2 cell=floor(p);
  vec3 h=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yzx+33.33);
  vec3 r=fract((h.xxy+h.yzz)*h.zyx);
  vec2 d=fract(p)-.22-r.xy*.56;
  float t=fract(time+r.z), a=length(d)-.21*t;
  return (1.-smoothstep(.004,.023,abs(a)))*(1.-t)*step(r.y,.28+.7*uRain);
}
vec4 wetRoad(vec2 uv,float z,float road){
  // Reconstruct the ray without the camera's large translation so that
  // centimeter-scale drops stay fixed to the pavement when turning.
  vec4 h=uRainRay*vec4(uv*2.-1.,z*2.-1.,1.);
  vec3 P=uCam+h.xyz/h.w;
  float d=length(h.xyz/h.w);
  vec3 v=normalize(-h.xyz);
  float view=(1.-smoothstep(48.,91.,d))*smoothstep(.008,.044,v.z);
  if(view<.003)discard;
  float rain=clamp((uRain-.4)/.6,0.,1.);
  vec2 broad=textureLod(uWave,P.xy*.029,0.).rg-.5;
  vec2 fine=textureLod(uWave,P.xy*.36,0.).rg-.5;
  float hollow=broad.x+.43*broad.y+.28*fine.y;
  float pool=smoothstep(.29,.38,hollow+.19*rain)*(.25+.75*rain);
  float near=1.-smoothstep(5.,20.,d);
  float ripple=0.;
  if(near>0. && pool>.025)ripple=near*drops(P.xy*1.27,uWT*1.65);
  vec2 grit=textureLod(uWave,P.xy*2.7,min(3.,d*.13)).rg-.5;
  vec3 n=normalize(vec3((fine*.7+grit)*mix(.124,.017,pool)+broad*.013+vec2(.18,-.22)*pool*ripple,1.));
  vec3 r=reflect(-v,n); r.z=max(.008,r.z);
  vec4 hit=mirror(P,r,d,${steps<15?7:10});
  vec3 col=mix(skyc(r),sqrt(max(hit.rgb,vec3(.0001))),hit.a);
  float fresnel=pow(1.-clamp(v.z,0.,1.),3.);
  float k=(.12+.32*fresnel+.39*pool)*mix(.54,1.,road)*(.24+.76*rain);
  col+=col*uNight*1.18*smoothstep(.34,.78,max(col.r,col.g));
  col+=ripple*.29;
  return vec4(col,view*min(k,.77));
}
// wash astern and the V of waves off the bow; both fade with distance and grow with speed
float wake(vec2 p, float px, inout vec2 s){ float f=0.; for(int i=0;i<uBoats;i++){ vec4 b=uBoat[i]; vec2 h=uHull[i], d=p-b.xy; if(b.w<.6||dot(d,d)>1e6) continue; float c=cos(b.z), n=sin(b.z), u=-(d.x*c+d.y*n), v=d.y*c-d.x*n, w=abs(v), t=u+h.x, k=u-h.x*.9, z=clamp(b.w/9.,.2,1.3);
    vec2 q=vec2(u-uWT*b.w*.22,v)/11.; float near=1.-smoothstep(.15,1.6,px), r=texture(uWave,q).r*.42+texture(uWave,q.yx*2.9+.4).g*.33+mix(.125,texture(uWave,q*8.3+.7).r*.25,near), D=0.;
    if(k>0.){ float W=h.y*.7+k*.05; D=(1.-smoothstep(W*.2,W,w))*exp(-k/(150.*z))*min(1.,z*1.1); }
    if(t>0.){ float a=h.y*.42*min(1.,t/h.x*2.)+t*.33, e=(w-a)/(.6+t*.03); D=max(D,exp(-e*e)*exp(-t/(60.*z))*.8*min(1.,z)); if(k<0.) D=max(D,.75*exp(-max(w-h.y*.55,0.)*1.3)*smoothstep(-h.x*1.9,h.x*-.2,k)*min(1.,z));
      float l=6.283/max(.64*b.w*b.w,3.), in_=(1.-smoothstep(a*.9,a*1.15,w))*exp(-t/(420.*z)); s+=vec2(-c,-n)*cos(t*l)*.10*in_*z; s+=normalize(d+1e-3)*exp(-e*e*.4)*cos(e*2.2)*.16*exp(-t/(260.*z))*z; }
    f=max(f,smoothstep(.86-D*.62,1.02-D*.42,r)*smoothstep(.0,.12,D)*.94); }
  return f; }
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec4 b=texelFetch(uShot,q,0); float wt=1.-b.a;
  if(wt<.03){
    if(uRain<=0. || wt<.010 || wt>.021)discard;
    o=wetRoad(gl_FragCoord.xy/vec2(textureSize(uShot,0)),texelFetch(uD,q,0).r,step(.016,wt));
    return;
  }
  float z=texelFetch(uD,q,0).r; if(z>.99999) discard;
  vec2 u=gl_FragCoord.xy/vec2(textureSize(uShot,0)); vec4 e=uInvVP*vec4(u*2.-1.,z*2.-1.,1.); vec3 P=e.xyz/e.w, v=uCam-P; float dw=length(v); v/=dw;
  float px=dw/uPx/sqrt(max(v.z,.03)), rough, amp=mix(1.,.42,smoothstep(.8,2.,P.z))*(abs(wt-.5)<.03?.45:1.); // ponds and lakes above the tide are calmer
  vec2 s=slopes(P.xy,px,amp,rough); float foam=wake(P.xy,px,s); vec2 j=vec2(ign(gl_FragCoord.xy),ign(gl_FragCoord.yx+17.))-.5; vec3 n=normalize(vec3(-s-j*sqrt(rough)*1.1,1.)), m=normalize(vec3(-s,1.));
  if(uBeachBox.z>0.){
    vec2 at=(P.xy-uBeachBox.xy)*uBeachBox.z+.5;
    if(max(abs(at.x-.5),abs(at.y-.5))<.499){
      float shore=texture(uBeach,at).r;
      if(shore>.02){
        float noise=texture(uWave,P.xy*.04+s*.03).r-.5;
        float crest=fract(3.3*shore-uWT*.195+.19*noise+.055*sin(P.x*.33+P.y*.25));
        float lace=smoothstep(.32,.7,texture(uWave,P.xy*.18+s*.05).g);
        float line=1.-smoothstep(.025,.18+px*.02,abs(crest-.54));
        foam=max(foam,smoothstep(.08,.78,shore)*(.24+.76*lace)*(.15+.83*line)*(1.-smoothstep(.55,2.,px)));
      }
    }
  }
  float c=max(dot(m,v),.02), F=fres(c,rough); vec3 r=reflect(-v,n); r.z=abs(r.z)+.004; r=normalize(r);
  float sh=uNight<.999?shadow(P,vec3(0.,0.,1.)):0.; vec4 M=mirror(P,r,dw,${steps}); M.rgb*=1.+uNight*5.*smoothstep(.03,.3,dot(M.rgb,vec3(.33))); vec3 R=mix(lin(skyc(r)),M.rgb,M.a); // lit windows are far brighter than the screen can show, so their reflections are lifted
  float swim=step(abs(wt-.5),.03); if(swim>.5){ wt=1.; } // half-covered is how the ground marks a swimming pool: clear water, no silt
  vec3 body=lin(b.rgb); float close=(1.-smoothstep(50.,900.,dw))*(1.-swim), lum=dot(body,vec3(.3,.59,.11)); vec3 silt=(uSky*.75+uSunCol*max(uSunDir.z,0.)*mix(.35,1.,sh)*.7)*mix(vec3(.030,.050,.044),vec3(.085,.098,.070),smoothstep(.03,.22,lum)); body=mix(body,silt,close*.86);
  body*=1.+close*clamp(dot(s,normalize(uSunDir.xy+1e-4)),-.3,.3)*1.4*(1.-uNight); body+=close*uSunCol*sh*vec3(.012,.024,.018)*smoothstep(.04,.22,-dot(s,normalize(v.xy+1e-4)));
  vec3 L=mix(body,R,F)+uSunCol*glint(m,v,rough)*sh*(1.-uNight);
  // A burst produces a long narrow reflection, broken by the ripples.
  // Only light the water facing its launch site, between it and the viewer.
  if(uBursts>0 && swim<.5 && P.z<3.){
    vec2 across=normalize(vec2(v.y,-v.x)+1e-6);
    for(int i=0;i<7;i++){
      if(i>=uBursts)break;
      vec3 delta=uFlash[i].xyz-P;
      float reach=length(delta);
      float spread=clamp(uFlash[i].w/reach,.018,.45);
      vec3 ray=delta/reach;
      float side=dot(across,ray.xy-r.xy);
      float e=abs(side)/(.024+.62*spread);
      if(e>2.4 || dot(ray.xy,v.xy)>=0. || reach>4200.)continue;
      float vert=(ray.z-r.z)/(.10+.52*spread);
      float streak=exp(-1.48*e*e-.62*vert*vert);
      float sparkle=clamp(.9+12.*dot(n.xy,across),.12,2.);
      L+=uFirelight[i]*streak*sparkle*(.115+.56*F)*(1.-.74*M.a);
    }
  }
  if(uRain>0.) L=mix(L,uSky*.5,uRain*.12);
  L=mix(L,(uSky*.9+uSunCol*max(uSunDir.z,.1)*sh)*vec3(.72,.76,.76)+uNight*.02,foam);
  o=vec4(finish(L,P).rgb,wt); }`;

// Floodwater, drawn last over the finished picture. Buildings and higher ground hide it, and parked cars stand in it.
const WC = 'uniform vec3 uWc[3];';
export const waterVS = COMMON + `
in vec3 position; in vec3 aW; uniform float uRise; out vec3 vW,vQ;
void main(){ vQ=aW; vec3 p=position; p.z-=(1.-uRise)*.7; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*(viewMatrix*w); }`;
export const waterFS = (sea, steps = 18) => COMMON + LIGHT + HID + WC + RIPPLE + `
in vec3 vW,vQ; uniform vec2 uWFar; uniform float uT,uRise; uniform vec3 uShal,uDeep; uniform sampler2D uSeaM; layout(location=0) out vec4 o;
void main(){ float d=distance(vW,uCam), c; vec3 a; vec2 p=vW.xy;
  ${sea ? 'vec2 u=(p+24000.)/48000.; c=smoothstep(.25,.6,texture(uSeaM,vec2(u.x,1.-u.y)).r); a=mix(uShal,uDeep,.55);' : 'float e=fwidth(vQ.x)+.02; c=smoothstep(.5-e,.5+e,vQ.x); a=mix(mix(uWc[0],uWc[1],vQ.y),uWc[2],vQ.z);'}
  c*=(1.-smoothstep(uWFar.x,uWFar.y,d))*smoothstep(0.,.25,uRise); if(c<.01||hid()) discard;
  if(FLAT){ o=finish(lit(${sea?'uFl[7]':'a'},vec3(0.,0.,1.),vW,1.),vW); o.a=c; return; }
  vec3 v=normalize(uCam-vW); float rough; vec2 g=slopes(p,d/uPx/sqrt(max(v.z,.03)),${sea ? '.9' : '.3'},rough); vec3 n=normalize(vec3(-g,1.));
  float f=fres(max(dot(n,v),.02),rough), s=uNight<.999?shadow(vW,vec3(0.,0.,1.)):0.;
  vec3 L=lin(a)*(uSky*.95+uSunCol*max(uSunDir.z,0.)*s*.8+vec3(.05,.06,.075)*uNight); vec3 r=reflect(-v,n); r.z=abs(r.z)+.004; r=normalize(r); vec4 M=mirror(vW,r,d,${steps}); L=mix(L,mix(uSkyOn>.5?lin(skyc(r)):uSky*.75,M.rgb,M.a),f*.92); L+=uSunCol*glint(n,v,rough)*s*(1.-uNight);
  o=finish(L,vW); o.a=c*mix(${sea ? '.94' : 'mix(.72,.84,max(vQ.y,vQ.z))'},.96,f); }`;
// street flood sensors: a dot above each one
export const buoyVS = COMMON + `
in vec4 aA, aB; out vec4 vB; uniform float uLeast; void main(){ vB=aB; gl_Position=projectionMatrix*(viewMatrix*vec4(aA.xyz,1.)); gl_PointSize=uLeast*aA.w; }`;
export const buoyFS = `precision highp float; in vec4 vB; layout(location=0) out vec4 o; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=length(p), e=fwidth(r); if(r>1.) discard; vec3 c=mix(vB.rgb,vec3(.063,.098,.133),smoothstep(.70-e,.70+e,r)); o=vec4(mix(c,vec3(1.),step(1.5,vB.a)*smoothstep(.70-e,.70+e,r)),1.-smoothstep(1.-e*1.5,1.,r)); }`;

// Falling rain and snow fill a box around the camera and wrap at its edges, so they stay put in the city as you move through them
const FALL = `in vec3 position; in float aE; uniform float uT,uBox,uAmt; out float vA;
vec3 fall(vec3 v){ vec3 o=uCam-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])*uBox*.44, c=o/uBox, p=fract(position+v*uT-c)-.5; vA=smoothstep(.5,.34,max(max(abs(p.x),abs(p.y)),abs(p.z))); return p*uBox+o; }`;
export const rainVS = COMMON + FALL + `
uniform vec2 uBlow;
void main(){ vec3 v=vec3(uBlow,-mix(.4,.66,uAmt))*(.85+.3*fract(position.x*37.)); vec3 p=fall(v)-v*aE*mix(.022,.066,uAmt)*uBox*mix(1.,.34,smoothstep(70.,520.,uCam.z)); vA*=1.-.7*aE; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const rainFS = COMMON + HID + `in float vA; layout(location=0) out vec4 o; uniform float uAmt; void main(){ if(hid()) discard; o=vec4(mix(vec3(.86,.90,.94),vec3(.62,.68,.78),uNight),vA*mix(.5,.3,uNight)*mix(.5,1.05,uAmt)*mix(1.,.72,smoothstep(70.,520.,uCam.z))); }`;
export const snowVS = COMMON + FALL + `
uniform vec2 uBlow;
void main(){ float r=fract(position.y*53.); vec3 p=fall(vec3(uBlow*.45,-.085)*(.7+.6*r)); p.xy+=vec2(sin(uT*(.6+r)+position.x*40.),cos(uT*(.5+r)+position.z*40.))*.006*uBox; vec4 q=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position=q; gl_PointSize=clamp(uPx*uBox*(.0016+.0016*r)/max(q.w,.01),uPx*.0011,uPx*.0095); }`;
export const snowFS = COMMON + HID + `in float vA; layout(location=0) out vec4 o; void main(){ float r=length(gl_PointCoord*2.-1.); if(r>1.||hid()) discard; o=vec4(mix(vec3(.985),vec3(.72,.77,.86),uNight),vA*(1.-smoothstep(.35,1.,r))*mix(.92,.6,uNight)); }`;

// ---------- the sky: a full-screen backdrop drawn before anything else
export const skyVS = COMMON + `in vec3 position; uniform mat4 uInv; out vec3 vD; void main(){ vec4 p=uInv*vec4(position.xy,1.,1.); vD=p.xyz/p.w; gl_Position=vec4(position.xy,1.,1.); }`;
export const skyFS = COMMON + LIGHT + `
in vec3 vD; uniform vec3 uMoon; uniform float uMoonR, uClouds; uniform highp sampler3D uLeaves; layout(location=0) out vec4 o;
uniform vec2 uDrift;
float puff(vec2 p){
  float s=0.,a=.5;
  for(int i=0;i<5;i++){
    s+=a*texture(uLeaves,vec3(p,.13*float(i)+.05)).r;
    p=p*2.+.31; a*=.5;
  }
  return s;
}
// Fair-weather clouds: a shallow layer cut into slices, narrower toward the top, so they
// have flat bases and rounded crowns. Each is brighter where there is less cloud toward the sun.
uniform float uHeap;
float heap(vec2 p){ return .56*texture(uLeaves,vec3(p,.21)).r+.27*texture(uLeaves,vec3(p*2.+.37,.47)).r+.17*texture(uLeaves,vec3(p*5.+.11,.74)).r; }
float wisp(vec2 p){ return (texture(uLeaves,vec3(p*13.+.53,.33)).r-.5)*.075+(texture(uLeaves,vec3(p*31.+.19,.61)).r-.5)*.040; }
vec4 cumulus(vec3 v){
  vec2 q=v.xy/(v.z+.11); float fade=smoothstep(.02,.12,v.z), cut=mix(.66,.52,uHeap);
  if(fade<=0.||uHeap<=0.||heap(q*.030-uDrift)<cut-.13) return vec4(0.);
  vec2 s=uSunT.xy/max(length(uSunT.xy),.05)*.011; float a=0.; vec3 sum=vec3(0.);
  float low=1.-smoothstep(.02,.42,uSunT.z), day=smoothstep(-.13,.03,uSunT.z);
  vec3 hot=mix(vec3(1.,.985,.95),vec3(1.,.74,.50),low), dim=mix(vec3(.60,.67,.77),vec3(.47,.42,.52),low);
  hot=mix(vec3(.16,.14,.17),hot,day); dim=mix(vec3(.10,.10,.14),dim,day);
  for(int i=0;i<6;i++){ float h=(float(i)+.5)/6.; vec2 p=q*(1.+h*.16)*.030-uDrift; float n=heap(p), d=n-cut-.115*h*h; if(d>-.08&&d<.14) d+=wisp(p)*smoothstep(.12,.34,v.z);
    if(d>0.){ float k=smoothstep(0.,.045,d)*.55*(1.-a), to=heap(p+s)-cut; float l=clamp(.30+.55*h+5.5*(d-max(to,0.)),0.,1.); sum+=mix(dim,hot,l)*k; a+=k; } if(a>.97) break; }
  return vec4(sum,a)*fade*mix(.55,1.,day);
}
void main(){
  vec3 v=normalize(vD); if(uSkyOn<.5){ o=vec4(uBg,1.); return; }
  vec3 c=skyc(v); float open=1.-uClouds; vec4 heaped=vec4(0.);
  if(v.z>.01 && (uClouds>0. || (uSunT.z>-.14 && v.z<.83))){
    // A thin high layer above fair-weather haze. Its sunward edge picks up
    // warm light before dawn and holds it briefly after the street goes dark.
    vec2 p=v.xy/(v.z+.13)*vec2(.032,.047)-uDrift;
    float q=puff(p);
    if(uClouds>0.)c*=1.+uClouds*.78*(q-.48)*smoothstep(.01,.2,v.z);
    else{
      float a=smoothstep(.59,.745,q)*smoothstep(.018,.155,v.z)*(1.-smoothstep(.48,.83,v.z));
      float glow=1.-smoothstep(-.016,.41,uSunT.z);
      float rim=1.-smoothstep(.635,.78,q);
      vec3 cloud=mix(vec3(.92,.95,1.),vec3(1.,.65,.47),glow);
      vec3 shade=mix(vec3(.58,.67,.77),vec3(.51,.41,.45),glow);
      vec3 vapor=mix(shade,cloud,clamp(.29+.58*rim+.19*dot(v,uSunT),0.,1.));
      c=mix(c,vapor,a*(.44+.27*glow)*smoothstep(-.14,.012,uSunT.z));
      heaped=cumulus(v);
    }
  }
  // sun and moon at their true size in the sky, about half a degree across
  float a=acos(clamp(dot(v,uSunT),-1.,1.)), px=1.2/uPx; vec3 warm=mix(vec3(1.,.52,.22),vec3(1.,.96,.88),smoothstep(-.01,.35,uSunT.z));
  if(uSunT.z>-.03){ float up=smoothstep(-.03,.02,uSunT.z); c+=warm*open*up*(.30*exp(-a*26.)+.15*exp(-a*7.)); c=mix(c,max(c,mix(vec3(1.,.90,.50),vec3(1.,.98,.92),smoothstep(-.01,.3,uSunT.z))),open*up*smoothstep(.00465+px,.00465-px,a)*smoothstep(-.004,.0,v.z)); }
  float m=acos(clamp(dot(v,uMoon),-1.,1.)); if(m<uMoonR*7.&&uMoon.z>-.02){ vec3 e=(v-uMoon*dot(v,uMoon))/uMoonR; float r=dot(e,e); vec3 n=e-uMoon*sqrt(max(0.,1.-r)); float l=smoothstep(-.05,.18,dot(n,uSunT)), sea=texture(uLeaves,n*.045+.3).r; float disc=smoothstep(uMoonR+px,uMoonR-px,m)*open; c=mix(c,max(c,mix(c+.012,vec3(.95,.93,.86)*mix(.78,1.,sea),l)),disc); c+=vec3(.5,.52,.6)*open*uNight*.07*exp(-(m/uMoonR-1.)*.7)*step(uMoonR,m); }
  if(heaped.a>0.) c=c*(1.-heaped.a)+mix(heaped.rgb,skyc(vec3(v.xy,0.))*heaped.a,.5*exp(-v.z*9.)); // far ones sink into the haze
  c=mix(uBg,c,smoothstep(-.36,-.03,v.z)); o=vec4(clamp(c,0.,1.)+(ign(gl_FragCoord.xy)-.5)/255.,1.);
}`;
export const starVS = COMMON + `in vec3 position; in vec2 aM; uniform mat3 uEq; uniform float uStarK; out vec4 vS; void main(){ vec3 d=uEq*position; float b=pow(10.,-.4*(aM.x-1.)), k=uStarK*smoothstep(.02,.3,d.z); gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*d,0.); gl_Position.z=gl_Position.w*.999; float px=clamp(1.5+.9*log(1.+b*3.),1.4,4.2)*max(1.,uPx/900.); gl_PointSize=px; vS=vec4(mix(vec3(.72,.82,1.),vec3(1.,.80,.58),clamp((aM.y+.1)/1.6,0.,1.)),k*clamp(.22+.62*sqrt(b),0.,1.)); }`;
export const starFS = COMMON + `in vec4 vS; layout(location=0) out vec4 o; void main(){ float r=length(gl_PointCoord-.5)*2.; o=vec4(vS.rgb,vS.a*smoothstep(1.,.25,r)); }`;

// ---------- people on foot
export const folkVS = COMMON + `
in vec3 position,normal; in float part; in vec4 pose,look; out vec3 vW,vN,vC; out vec4 vFace; flat out float vWho;
const vec3 LEGS[8]=vec3[8](vec3(.07,.07,.08),vec3(.13,.17,.25),vec3(.20,.27,.37),vec3(.29,.30,.31),vec3(.10,.10,.11),vec3(.45,.40,.32),vec3(.16,.20,.28),vec3(0.));
const vec3 SKIN[6]=vec3[6](vec3(.90,.74,.62),vec3(.83,.64,.50),vec3(.70,.51,.37),vec3(.55,.38,.27),vec3(.40,.27,.19),vec3(.28,.19,.14));
const vec3 HAIR[6]=vec3[6](vec3(.07,.06,.06),vec3(.13,.09,.07),vec3(.24,.16,.10),vec3(.10,.08,.07),vec3(.62,.61,.59),vec3(.63,.47,.27));
void bend(inout vec3 q,inout vec3 n,float pivot,float angle){
  float c=cos(angle),s=sin(angle); mat2 m=mat2(c,s,-s,c);
  q.z-=pivot; q.xz=m*q.xz; q.z+=pivot; n.xz=m*n.xz;
}
void main(){
  int key=int(part+.5), m=key%10, tone=key/10, w=int(look.y+.5);
  int legs=w%8, skin=(w/8)%8, hair=(w/64)%8, style=(w/1024)%4;
  bool bare=(w&512)!=0, bag=(w&4096)!=0, cap=(w&8192)!=0, held=(w&262144)!=0, push=(w&524288)!=0, lead=(w&1048576)!=0, phone=(w&2097152)!=0, call=(w&4194304)!=0, hand=(w&8388608)!=0, kid=look.w<.75; // phone: looking down at one. call: one held to the ear. hand: a child's hand, in the grown-up's left and the child's right. held: an umbrella in the left hand. push: both hands on a stroller. lead: a leash in the right
  if((tone==7&&!bag)||(tone==9&&!cap)||(tone==6&&legs!=7)||(tone==10&&!push&&!(held&&m==4)&&!((lead||phone||call)&&m==3)&&!(hand&&(kid?m==3:m==4)))||(tone==11&&!held)||(tone==12&&!phone&&!call)){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vFace=vec4(position,tone==2&&m==0?float((w/32)%6):-2.-float(tone)-(m==0?0.:.25)); vWho=fract(sin(look.x*.00371+float(w%4096)*.137)*437.585);
  vec3 q=position,n=normal;
  float phase=max(look.z,0.), a=sin(phase), side=m==1||m==4?1.:-1.;
  if(tone==3){
    float back=1.-smoothstep(.01,.11,q.x), low=1.-smoothstep(1.53,1.665,q.z);
    if(style==1){ q.z-=.238*low*back; q.x-=.077*low; q.y*=1.14; }
    else if(style==2) q=vec3(.02,0.,1.59)+(q-vec3(.02,0.,1.59))*vec3(1.26,1.32,1.21);
    else if(style==3){ q.z-=.012; q.xy*=.96; }
  }
  q.y*=.90+.025*float(((w/16384)%16)%9);
  if(m==1||m==2){
    // The foot coming forward clears the sidewalk. Keep the planted sole level.
    float lift=look.z<0.?0.:max(0.,cos(phase)*side), stride=.402*a*side;
    if(tone==4||tone==8) bend(q,n,.08,-stride+.16*lift);
    if(q.z<.47) bend(q,n,.47,-.80*lift);
    bend(q,n,.88,stride+.40*lift);
  } else if(m==3&&(phone||call)){
    float in_=smoothstep(1.105,.80,q.z); q.y+=in_*(phone?.13:.05);
    if(q.z<1.105) bend(q,n,1.105,phone?1.75:2.45);
    bend(q,n,1.36,phone?.22:.62);
  } else if(hand&&m==(kid?3:4)){
    float t=kid?-1.12:.13, c=cos(t), s=sin(t); vec2 o=vec2(m==3?-.2:.2,1.36); vec2 r=q.yz-o; q.yz=o+vec2(c*r.x-s*r.y,s*r.x+c*r.y); n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z);
  } else if(m==3&&lead){
    if(q.z<1.105) bend(q,n,1.105,.75);
    bend(q,n,1.36,.10);
  } else if(m>2&&(push||held&&m==4)){
    float up=smoothstep(1.105,.80,q.z); q.y-=side*(push?.03:.075)*-up;
    if(q.z<1.105) bend(q,n,1.105,push?.85:2.35);
    bend(q,n,1.36,push?.35:.15);
  } else if(m>2){
    if(q.z<1.105) bend(q,n,1.105,.23+.14*a*side);
    bend(q,n,1.36,.31*a*side-.075);
  }
  if(phone&&m==0&&(tone==2||tone==3||tone==9)&&q.z>1.44) bend(q,n,1.47,-.5);
  if(kid&&m==0&&(tone==2||tone==3||tone==9)&&q.z>1.42) q=vec3(.03,0.,1.44)+(q-vec3(.03,0.,1.44))*1.32; // small children have bigger heads for their size
  q.z-=.063*a*a;
  q*=look.w;
  float c=cos(pose.w),s=sin(pose.w); mat2 turn=mat2(c,s,-s,c); vW=pose.xyz+vec3(turn*q.xy,q.z); vN=vec3(turn*n.xy,n.z);
  vec3 coat=vec3(floor(look.x/65536.),floor(mod(look.x,65536.)/256.),mod(look.x,256.))/255.;
  vec3 pack=style==2?vec3(.35,.23,.15):style==0?vec3(.115,.16,.21):vec3(.106,.10,.102);
  vC=tone==0?coat:tone==1?(legs==7?SKIN[skin]:LEGS[legs]):tone==2?SKIN[skin]:tone==3?HAIR[hair]:
     tone==4?(style==1?vec3(.74,.72,.67):vec3(.115,.108,.11)):tone==5?(bare?SKIN[skin]:coat*.93):
     tone==6?LEGS[2]:tone==7?pack:tone==8?vec3(.55,.54,.51):tone==10?coat*.93:tone==11?vec3(.66,.71,.74):tone==12?vec3(.09,.10,.12):mix(pack,coat,.21);
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`;
// A dog on a leash, placed from the feet of the person walking it. look: coat, packed choices, gait, scale
export const dogVS = COMMON + `
in vec3 position,normal; in float part; in vec4 pose,look; out vec3 vW,vN,vC; out vec4 vFace; flat out float vWho;
void main(){ vWho=0.;
  int key=int(part+.5), m=key%10, tone=key/10, w=int(look.y+.5), mark=(w/128)%4, cord=(w/2048)%4;
  bool fluffy=(w&512)!=0, low=(w&1024)!=0; vFace=vec4(0.,0.,0.,-1.); vec3 q=position,n=normal;
  float tall=.92+float(w%8)*.022, ahead=.42+float((w/8)%8)*.1, side=float((w/16384)%64)/31.-1., ph=look.z;
  vec3 at=vec3(ahead,side*.55,0.), hand=vec3(.235,-.205,.86)*tall, neck=vec3(.335,0.,low?.63:.71);
  if(m>=1&&m<=4){ float a=ph<0.?0.:.42*sin(ph+(m==1||m==3?0.:3.1416)), c=cos(a),s=sin(a); q.z-=.46; q.xz=mat2(c,s,-s,c)*q.xz; q.z+=.46; }
  if(m==5&&ph>=0.) q.y+=(-.36-q.x)*.35*sin(ph);
  if(fluffy&&tone!=4&&tone!=12) q+=n*(m>=1&&m<=4?.016:.034);
  if((w&8192)!=0&&tone==5&&position.z>.84){ q.z-=.155; q.y*=1.18; q.x+=.035; } // floppy ears
  if(low) q.z=q.z<.40?q.z*.80:q.z-.08; // short legs
  if(tone==12&&m==6){ // a cord about 1.5 m long, hanging slack from the hand to the top of the collar
    vec3 b=neck*look.w+at, d=b-hand; float t=position.x, D=length(d), slack=clamp(sqrt(max(0.,.375*D*(1.45-D))),.06,.24), sway=ph<0.?0.:.05*sin(ph*.5);
    vec3 T=normalize(d+vec3(0.,sway,-slack)*4.*(1.-2.*t)), u=normalize(cross(T,vec3(0.,0.,1.))), v=cross(u,T);
    q=hand+d*t+vec3(0.,sway,-slack)*4.*t*(1.-t);
    float r=clamp(.5*length(pose.xyz+vec3(at.xy,.6)-uCam)/uPx,.0055,.013); // never thinner than a pixel up close, so it stays a line
    q+=(u*position.y+v*position.z)*r; n=u*position.y+v*position.z;
  } else q=q*look.w+at;
  float c=cos(pose.w),s=sin(pose.w); mat2 t=mat2(c,s,-s,c); vW=pose.xyz+vec3(t*q.xy,q.z); vN=vec3(t*n.xy,n.z);
  vec3 coat=vec3(floor(look.x/65536.),floor(mod(look.x,65536.)/256.),mod(look.x,256.))/255., other=mark==0?coat:mark==1?mix(coat,vec3(.90,.87,.80),.75):mark==2?coat*.55:mix(coat,vec3(.62,.42,.25),.5);
  vec3 c0=mix(coat,other,mark==1?smoothstep(.44,.36,position.z)*step(-.2,position.x):0.);
  vC=tone==0?c0:tone==1?other:tone==4?vec3(.06,.055,.055):tone==5?coat*.8:cord==0?vec3(.55,.10,.10):cord==1?vec3(.10,.10,.11):cord==2?vec3(.12,.24,.45):vec3(.42,.28,.17);
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`;
export const folkFS = COMMON + LIGHT + HID + `
in vec3 vW,vN,vC; in vec4 vFace; flat in float vWho; layout(location=0) out vec4 o;
void main(){
  if(hid()) discard;
  vec3 n=normalize(vN), c=vC; if(!gl_FrontFacing) n=-n;
  { // clothes up close: folds, a collar, a belt, and stripes, checks or a second color on some
    float t=floor(-vFace.w-1.75), fine=max(fwidth(vFace.z),max(fwidth(vFace.y),fwidth(vFace.x))), near_=1.-smoothstep(.006,.02,fine); bool torso=vFace.w<-1.5&&fract(-vFace.w)<.1;
    if(vFace.w<-1.5&&near_>0.){
      vec3 q=vFace.xyz; float z=q.z;
      if(t<.5||t==5.||t==1.){
        float joint=t==1.?exp(-pow((z-.47)*9.,2.))+.7*exp(-pow((z-.10)*12.,2.)):exp(-pow((z-1.08)*9.,2.))+.5;
        float a=z*46.+5.*sin(q.y*19.+vWho*40.)+4.*sin(q.x*23.+vWho*17.), b=z*21.-7.*sin(q.y*11.-vWho*9.);
        float fold=.6*cos(a)+.4*cos(b); n=normalize(n+vec3(0.,0.,.20*fold*joint*near_)); c*=1.+.10*near_*joint*(.6*sin(a)+.4*sin(b));
      }
      if(t<.5&&torso){
        float look_=fract(vWho*7.31); vec3 alt=mix(vec3(.90,.89,.86),vec3(.10,.11,.14),step(.5,fract(vWho*3.7)));
        float px=fwidth(z);
        if(look_<.16){ float s=abs(fract(z*(13.+14.*fract(vWho*19.)))-.5); c=mix(c,alt,.8*near_*smoothstep(.25-px*20.,.25+px*20.,s)); }
        else if(look_<.30){ float s=step(.62,fract(z*11.))+step(.62,fract(q.y*11.)); c=mix(c,alt*.5+c*.3,near_*.42*s); }
        else if(look_<.52&&q.x>0.){ float v_=.085*clamp((z-1.20)/.22,0.,1.); c=mix(c,mix(vec3(.88,.88,.87),vec3(.30,.36,.46),step(.42,look_)),near_*(1.-smoothstep(v_-.006,v_+.006,abs(q.y)))*step(1.20,z)); c*=1.-.35*near_*(1.-smoothstep(.002,.006,abs(q.y)))*step(z,1.20); }
      }
      if(t==3.) { float g=atan(q.y,q.x)*21.+1.7*sin(z*15.+vWho*9.); c*=1.+.13*near_*(sin(g)*.6+sin(g*2.7+z*19.)*.5+sin(g*5.3)*.3); } // strands of hair
      if(torso||t==5.) c*=1.-.22*smoothstep(1.42,1.50,z)*step(z,1.6)*(t==3.?0.:1.); // shade under the chin
    }
  }
  // Keep features quiet on the little figures. Blur them away as soon as
  // individual eyes are subpixel, especially on a moving phone.
  vec2 p=vec2(abs(vFace.y),vFace.z-1.604), fw=fwidth(p);
  float d=max(fw.x,fw.y);
  if(vFace.w>=0.&&vFace.x>.095&&d<.02) {
    vec2 e=p-vec2(.035,0.);
    float brow=length(vec2(e.x,(e.y-.017+.18*e.x)*2.5)), eye=length(e*vec2(.8,1.95));
    float lip=length(vec2(p.x,(p.y+.074)*4.));
    float shade=.38*(1.-smoothstep(.009,.024+d,brow))+.65*(1.-smoothstep(.006,.015+d,eye))+.31*(1.-smoothstep(.01,.027+d,lip));
    if(vFace.w<.5&&uNight<.3){
      float lens=length(e*vec2(.8,1.1));
      shade=max(shade,.8*(1.-smoothstep(.021,.025+d,lens))+.5*(1.-smoothstep(.002,.006+d,abs(p.y-.005))));
    }
    c*=1.-min(.86,shade)*(1.-smoothstep(.007,.02,d))*smoothstep(.095,.117,vFace.x);
  }
  vec3 light=lit(c,n,vW,uNight>.99?1.:shadow(vW,n)); light+=lin(c)*(.07+uNight*.17); o=finish(light,vW);
}`;
// Birds, rats and zoo animals. act: walking phase, how far the head is down, wingbeat (below 0 means wings folded), size. more: pitch, roll, how far the legs are folded or tucked away, seed.
export const wildVS = COMMON + `
in vec3 position,normal,color,piv; in float bone; in vec4 pose,act,more; uniform float uPat; out vec3 vW,vN,vC,vQ; flat out float vSeed;
void turnY(inout vec3 q,inout vec3 n,vec3 p,float a){ float c=cos(a),s=sin(a); q-=p; q=vec3(q.x*c+q.z*s,q.y,q.z*c-q.x*s)+p; n=vec3(n.x*c+n.z*s,n.y,n.z*c-n.x*s); }
void main(){
  vec3 q=position,n=normal; int b=int(bone+.5); bool up=act.z>=0.; vQ=q;
  if(b==1) turnY(q,n,piv,act.y);
  else if(b==2||b==3){ if(!up) q=piv; else { float s=b==2?1.:-1., d=abs(q.y-piv.y), a=act.z>50.?.10:.12+.72*sin(act.z)+d*.35*sin(act.z-1.1); float c=cos(a),k=sin(a); vec3 o=q-piv; q=piv+vec3(o.x,o.y*c,abs(o.y)*k+o.z*c); n=vec3(0.,-s*k,c); } }
  else if(b==4||b==5){ if(more.z>1.5) q=piv; else if(up) turnY(q,n,piv,1.35); else { float w=act.x<0.?0.:sin(act.x)*(b==4?1.:-1.); turnY(q,n,piv,w*.42); q.z=piv.z+(q.z-piv.z)*(1.-.8*more.z); } }
  else if(b==6){ if(up) q=piv; }
  else if(b==7){ float a=.16*sin(more.w*40.+act.x*.5+(act.x<0.?0.:1.)), c=cos(a),s=sin(a); vec3 o=q-piv; q=piv+vec3(o.x*c-o.y*s,o.x*s+o.y*c,o.z); }
  turnY(q,n,vec3(0.,0.,up?.12:.02),-more.x); { float c=cos(more.y),s=sin(more.y); q=vec3(q.x,q.y*c-q.z*s,q.y*s+q.z*c); n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c); }
  q*=act.w; float c=cos(pose.w),s=sin(pose.w); mat2 t=mat2(c,s,-s,c); vW=pose.xyz+vec3(t*q.xy,q.z); vN=vec3(t*n.xy,n.z); vC=color*(.9+.2*fract(more.w*7.3)); vSeed=more.w; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`;
export const wildFS = COMMON + LIGHT + HID + `
uniform float uPat,uLong; in vec3 vW,vN,vC,vQ; flat in float vSeed; layout(location=0) out vec4 o;
float wh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float wn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1.,0.)),f.x),mix(wh(i+vec2(0.,1.)),wh(i+1.),f.x),f.y); }
vec2 cells(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){ vec2 g=vec2(x,y),d=g+vec2(wh(i+g),wh(i+g+37.))*.8+.1-f; float l=dot(d,d); if(l<a){ b=a; a=l; } else b=min(b,l); } return vec2(sqrt(a),sqrt(b)); }
void main(){
  if(hid()) discard; vec3 c=vC,n=normalize(vN); if(!gl_FrontFacing) n=-n; int k=int(uPat+.5);
  if(k>0){ vec2 q=vec2(vQ.x,vQ.z+abs(vQ.y)*.45)/uLong; float s=vSeed*50.; float far=fwidth(q.x);
    if(k==1){ float w=sin((q.x+q.y*.28)*44.+wn(q*7.+s)*2.6); c=mix(c,vec3(.10,.095,.095),smoothstep(-.12,.12,w)*(1.-smoothstep(.02,.07,far))*step(.09,q.y)); c=mix(c,vec3(.5),smoothstep(.03,.08,far)*.8); }
    if(k==2){ float w=sin(q.x*46.+wn(vec2(q.x*5.,q.y*9.)+s)*5.); c=mix(c,vec3(.10,.08,.065),smoothstep(.45,.75,w)*smoothstep(.1,.35,wn(q*vec2(6.,14.)+s+9.))*(1.-smoothstep(.02,.07,far))); }
    if(k==3){ vec2 d=cells(q*9.+s); c=mix(c,vec3(.50,.29,.13),smoothstep(.06,.14,d.y-d.x)*smoothstep(.32,.45,q.y)*(1.-.45*smoothstep(.03,.08,far))); }
    if(k==4){ vec2 d=cells(q*15.+s); c=mix(c,c*.24,(1.-smoothstep(.22,.32,d.x))*smoothstep(.05,.12,d.x+.02)*(1.-smoothstep(.03,.08,far))); }
    if(k==5){ float v=wn(q*7.+s),w=wn(q*6.+s+40.); c=v>.56?vec3(.13,.115,.105):w>.66?vec3(.90,.88,.83):c; } }
  c=wx(c,n,.25); vec3 L=lit(c,n,vW,uNight>.99?1.:shadow(vW,n)); L+=lin(c)*(.06+uNight*.13); o=finish(L,vW);
}`;
// Birds migrating overhead at night: one point each, sliding along the season's usual heading
export const moteVS = COMMON + `
in vec3 position; uniform vec3 uFrom,uGo; uniform float uClock,uSpan,uShow; out float vA;
void main(){ vec2 d=uGo.xy*(.7+.6*position.z)*uClock, p=mod(position.xy*uSpan+d-uFrom.xy,uSpan)-uSpan*.5+uFrom.xy; float h=250.+position.z*position.z*650.+40.*sin(position.x*90.+uClock*.21); vec3 w=vec3(p,h); float D=distance(w,uCam), s=.36*uPx/max(D,1.); vec2 e=abs(p-uFrom.xy)/uSpan; vA=uShow*clamp(s,.30,1.)*(1.-smoothstep(.36,.5,max(e.x,e.y)))*(.65+.35*sin(uClock*(9.+6.*position.y)+position.x*99.)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); gl_PointSize=clamp(s,1.5,7.); }`;
export const moteFS = COMMON + HID + `
in float vA; layout(location=0) out vec4 o; void main(){ if(hid()) discard; vec2 q=gl_PointCoord-.5; float a=vA*(1.-smoothstep(.2,.5,length(q))); if(a<.01) discard; o=vec4(vec3(.86,.84,.74),a); }`;

// Zoo fences and pools. kind: metres along, metres up, fence height (below 0 is a pool)
export const penVS = COMMON + `
in vec3 position,kind; out vec3 vW; out vec3 vK; void main(){ vW=position; vK=kind; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
export const penFS = COMMON + LIGHT + HID + `
uniform float uClock; in vec3 vW,vK; layout(location=0) out vec4 o;
void main(){
  if(hid()) discard; vec3 up=vec3(0.,0.,1.);
  if(vK.z<0.){ vec2 p=vW.xy; float t=uClock; vec2 g=vec2(cos(p.x*2.1+t*1.3+sin(p.y*1.7+t))+.5*cos(p.x*5.3-p.y*3.1+t*2.1),cos(p.y*2.4-t*1.1+sin(p.x*1.3-t*.7))+.5*sin(p.y*4.7+p.x*2.9+t*1.9))*.05; vec3 n=normalize(vec3(-g,1.)),e=normalize(uCam-vW); float f=.03+.6*pow(1.-max(dot(n,e),0.),4.); vec3 c=mix(vec3(.12,.235,.275),vec3(.52,.62,.70)*(1.-.8*uNight),f); o=finish(lit(c,n,vW,shadow(vW,up)),vW); return; }
  float w=fwidth(vK.x), d=distance(vW,uCam); vec3 c=vec3(.23,.27,.25); float post=step(abs(fract(vK.x/3.)-.5)*3.,.035+w*.5), rail=step(vK.z-.05-fwidth(vK.y)*.5,vK.y);
  vec2 q=abs(fract(vec2(vK.x+vK.y,vK.x-vK.y)/.19)-.5)*.19; float wire=step(.0925-w*.22,max(q.x,q.y)); float far=smoothstep(7.,15.,d);
  float dith=step(fract(dot(floor(gl_FragCoord.xy),vec2(.75,.5))+.125),.13); if(max(max(post,rail),mix(wire,dith,step(.5,far)))<.5) discard;
  o=finish(lit(c,up,vW,shadow(vW,up)),vW);
}`;
