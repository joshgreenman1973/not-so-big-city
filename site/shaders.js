// All drawing code for the GPU. One lighting model, three passes: color, depth (shadows), pick.
export const COMMON = `
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
uniform mat4 projectionMatrix, viewMatrix, modelMatrix, modelViewMatrix;
uniform vec3 uCam, uSunDir, uSunCol, uSky, uGnd, uBg; uniform float uFog, uMode, uPx, uSel, uNight, uRain, uSnow;
uniform sampler2D uMask;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
const LIGHT = `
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
vec3 lit(vec3 alb, vec3 n, vec3 w, float sh){ vec3 L=mix(uGnd,uSky,n.z*.5+.5)+uSunCol*max(dot(n,uSunDir),0.)*sh; return lin(alb)*L; }
// rain darkens what faces up, snow settles on it
vec3 wx(vec3 c, vec3 n, float cover){ if(uRain+uSnow<=0.) return c; float f=smoothstep(.3,.8,n.z), u=f*cover; return mix(c*(1.-.38*uRain*f),vec3(.90,.925,.95),uSnow*u); }
vec4 finish(vec3 c, vec3 w){ float d=distance(w,uCam); float f=1.-exp(-d*uFog); c=c/(1.+.18*max(max(c.r,c.g),c.b)); return vec4(mix(srgb(c),uBg,f),1.); }
`;
const PICKOUT = `
layout(location=0) out vec4 oC; uniform float uPickTile, uPickWhat;
// Combine tile and feature as integers. A float rounds off low ID bits above 2^24.
vec4 pack4(uint u){ return vec4(float(u&255u),float((u>>8)&255u),float((u>>16)&255u),float(u>>24))/255.; }
void pick(vec3 w,float id){ if(uPickWhat<.5) oC=pack4(id<-.5?0u:uint(id)+1u+uint(uPickTile)*32768u); else oC=pack4(uint(distance(w,uCam)*50.)); }
`;
const ALBEDO = `
uniform vec3 uBld, uDeckC, uMatC[14], uEv[5];
vec3 ramp(float t){ t=clamp(t,0.,1.); vec3 a=vec3(.36,.30,.62),b=vec3(.20,.62,.74),c=vec3(.98,.83,.36),d=vec3(.98,.98,.95); return t<.4?mix(a,b,t/.4):t<.78?mix(b,c,(t-.4)/.38):mix(c,d,(t-.78)/.22); }
uniform vec3 uUses[7];
vec3 albedo(float year,float mat,float ev,float err,float height,float useCode){
  if(uMode>4.5) return uUses[int(useCode)];
  if(uMode>3.5) {
    float h=height/.3048;
    return h<50.?mix(vec3(.24,.43,.59),vec3(.24,.78,.77),clamp(h/50.,0.,1.)):
      h<200.?mix(vec3(.24,.78,.77),vec3(1.,.83,.33),(h-50.)/150.):
      mix(vec3(1.,.83,.33),vec3(1.,.32,.22),clamp((h-200.)/300.,0.,1.));
  }
  if(uMode<.5){ return mat>.5?uMatC[int(mat+.5)]:uBld; }
  if(uMode<1.5){ return ev>3.5?uEv[3]:uEv[int(ev+.5)]; }
  if(uMode<2.5){ if(err>90.) return vec3(.33); float e=clamp(abs(err)/3.,0.,1.); vec3 c=err>0.?vec3(1.,.36,.2):vec3(.28,.5,1.); return mix(vec3(.93),c,pow(e,.6)*smoothstep(.12,.5,abs(err))); }
  return year<1700.?vec3(.33):ramp((year-1870.)/155.);
}
`;
const NIGHT = `
uniform sampler2D uGlow; uniform vec4 uHome, uWork; uniform float uSeed, uDusk, uClk; // uClk: hours, noon to noon. uHome: share awake, share home, unused, all-night share; uWork: offices, stores, hotels, public
uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 rnd(ivec3 k){ return vec3(pcg(uvec3(k+ivec3(40000))))*2.3283064e-10; }
vec3 street(vec2 x, float h){ float g=texture(uGlow,(x+vec2(24000.,26000.))/48000.).r; g=g*g; g=g/(1.+.55*g)*1.35; return vec3(1.,.74,.45)*(.07+.93*g)*uNight*exp(-max(h-2.,0.)/7.); }
// chance that a window of this use is lit now
float chance(float use){ return use<.5?.02:use<1.5?uHome.x*uHome.y*.42+uHome.w:use<2.5?uHome.x*uHome.y*.5+uHome.w+.02:use<3.5?uWork.x:use<4.5?uWork.x*.5+.03:use<5.5?mix(.12,.62,uHome.x):uWork.w; }
vec3 tint(float use,float r){ return use>2.5&&use<4.5||use>5.5?mix(vec3(.86,.93,1.),vec3(1.,.90,.72),r):r<.12?vec3(.62,.74,1.):mix(vec3(1.,.60,.26),vec3(1.,.82,.56),r); }
bool lamp(ivec2 c,int key,float use,float row){ // one window, tonight
  int sd=int(uSeed); bool home=use<2.5||(use>4.5&&use<5.5); int span=use<1.5?999:use<2.5?3:use<3.5?6:use<4.5?5:1, id=c.x+c.y*611; ivec3 u=ivec3(c.x/span,use<1.5?0:c.y,key);
  vec3 b=rnd(ivec3(id,key,sd)), m=rnd(u+ivec3(911,0,sd)); int am=uClk>25.5+3.*m.x?17:0; vec3 a=rnd(ivec3(u.x*7+sd*31+am,u.y*13+am,u.z)), w=rnd(ivec3(id,key+am,77+sd*40+int(floor(uClk/1.7+b.x)))); // each room changes about every 100 minutes, on its own clock
  if(b.y>uDusk) return false; if(use<.5) return b.z<.02;
  if(use<2.5||home&&use>4.5){ if(use>1.5&&(c.x+key)%9==4) return b.z<.9; bool on=a.x<uHome.x&&a.y<uHome.y&&w.y<(use<1.5?.42:.5); return on||b.z<uHome.w; }
  if(row<1.&&use>3.5&&use<4.5) return a.x<uWork.y; return use<3.5?a.x<uWork.x&&b.z<.93:use<4.5?a.x<uWork.x*.5+.03:a.x<uWork.w; }
vec3 windows(vec2 q,int key,float use){ // q counts windows across and floors up
  vec2 fw=max(fwidth(q),1e-4); float l=max(fw.x,fw.y), p=chance(use)*uDusk, wide=use>2.5&&use<4.5?.86:.44, tall=use>2.5&&use<4.5?.56:.5; vec3 e=vec3(0.); float far_=smoothstep(.3,.75,l);
  if(far_<1.){ ivec2 c=ivec2(floor(q)); vec2 f=fract(q)-vec2(.5,.52), h=vec2(wide,tall)*.5; vec2 m=smoothstep(h+fw*.6,h-fw*.6,abs(f)); if(lamp(c,key,use,q.y)) e=tint(use,rnd(ivec3(c,key)).z)*m.x*m.y; }
  if(far_>0.){ float k=clamp(floor(log2(l*2.2)),0.,7.), n=exp2(2.*k); vec3 r=rnd(ivec3(floor(q/exp2(k)),key*8+int(k))); float g=clamp(p+(r.x-.5)*3.2*sqrt(p*(1.-p)/n),0.,1.); g=k<.5?step(r.x,p):g; e=mix(e,tint(use,r.z)*g*wide*tall*1.25,far_); }
  return e*mix(.3,1.,uNight)*mix(1.25,2.1,far_); }
`;
export const PAL_N = 28;

export const solidVS = far => COMMON + ALBEDO + `
in vec4 aPos, aNrm; ${far ? '' : 'in vec2 aWal;'} uniform sampler2D uTab; uniform float uS, uDeck, uShed; uniform vec2 uBlock;
out vec3 vW,vN,vC; out vec4 vF; out vec2 vP; flat out float vId, vFade, vUse; flat out int vKey;
void main(){
  vec3 p; float id=aPos.w; vec4 A=vec4(0.),B=vec4(0.); vec3 c; vUse=-1.; vKey=0; vP=${far ? 'vec2(0.)' : 'aWal*.05'};
  if(uDeck>.5){ p=vec3(aPos.xy*uS,aPos.z*.01); B.w=aPos.w; c=uMode<.5?uDeckC:uMode<1.5?uEv[2]:vec3(.55); vId=-1.; vF=vec4(2.,0.,0.,0.); }
  else { int i=int(id+.5); ivec2 t=ivec2((i&255)*2,i>>8); A=texelFetch(uTab,t,0); B=texelFetch(uTab,t+ivec2(1,0),0); p=vec3(aPos.xy*uS,(aPos.z+32768.)*.01+A.x); c=albedo(A.y,A.z,A.w,B.x,B.z,floor(B.w/16.)); vId=${far ? '-1.' : 'id'}; vF=vec4((aPos.z+32768.)*.01,B.z,B.y,aNrm.w); float l=floor(B.w+.5); vUse=floor(l/16.); B.w=l-vUse*16.; vKey=int(id)*37+int(A.x*20.); }
  ${far ? '' : `if(uDeck<.5&&aNrm.w>4.5){ if(uShed<.5){gl_Position=vec4(2.,2.,2.,0.);return;} p.z-=20.; vF.x-=20.; int k=int(aWal.x+.5); c=uMode>.5?vec3(.5):k==0?vec3(.13,.31,.20):k==1?vec3(.46,.40,.32):k==2?vec3(.30,.27,.23):k==3?vec3(.42,.45,.47):vec3(.9,.88,.8); vUse=-1.; vP=vec2(0.); }`}
  ${far ? `int l=int(B.w+.5); vFade=texelFetch(uMask,ivec2(uBlock)+ivec2(l&3,l>>2),0).r; if(vFade>.996){gl_Position=vec4(2.,2.,2.,0.);return;}` : `vFade=0.;`}
  vN=aNrm.xyz/127.; vC=c; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.));
}`;
export const solidFS = far => COMMON + LIGHT + NIGHT + `
in vec3 vW,vN,vC; in vec4 vF; in vec2 vP; flat in float vId, vFade, vUse; flat in int vKey; uniform float uFade, uFloors, uDeck; layout(location=0) out vec4 o;
void main(){
  ${far ? `if(ign(gl_FragCoord.xy)<vFade) discard;` : `if(ign(gl_FragCoord.xy)>=uFade) discard;`}
  vec3 n=normalize(vN), c=wx(vC,n,uDeck>.5?.3:1.); 
  ${far ? '' : `if(vId>-.5&&abs(vId-uSel)<.5) c=mix(c,vec3(1.,.82,.25),.85);
  if(uFloors>.5&&vF.w>.5&&vF.w<1.5&&vF.z>.9){ float fh=vF.y/vF.z; if(fh>2.2&&fh<7.5){ float q=vF.x/fh, w=fwidth(q); float ln=1.-smoothstep(0.,1.,abs(fract(q+.5)-.5)/max(w,.02)); c*=1.-.32*ln*(1.-smoothstep(.12,.5,w)); } }`}
  float s=uNight<.999?shadow(vW,n):1.; vec3 L=lit(c,n,vW,s);
  if(uDusk>0.&&uMode<.5){ L+=lin(c)*street(vW.xy,vF.x)*(vF.w>1.5?.5:n.z>.5?.05:.62); if(vUse>-.5&&vF.w>.5&&vF.w<1.5&&vF.x>.6&&abs(n.z)<.3){ vec2 q;
    float fh=vUse>2.5&&vUse<4.5?3.9:3.1; ${far ? `q=vec2(dot(vW.xy,vec2(-n.y,n.x))/3.+5000.,vF.x/fh); int key=int(floor(dot(vW.xy,n.xy)/12.));` : `if(vF.z>.9){ float g=vF.y/vF.z; if(g>2.3&&g<6.5) fh=g; } float w=vP.y>2.?clamp(vP.x/vP.y,.0005,.9995)*max(1.,floor(vP.y/2.9)):-1.; q=vec2(w<0.?dot(vW.xy,vec2(-n.y,n.x))/3.+5000.:w,vF.x/fh); int key=vKey+int(floor(vP.y*3.+.03));`}
    if(vUse<1.5&&(q.y-floor(q.y))>=0.&&vF.x>8.5){} else L+=windows(q,key,vUse)*smoothstep(.02,.22,abs(dot(n,normalize(uCam-vW)))); } }
  ${far ? '' : 'if(vF.w>5.5) L+=vec3(1.,.86,.6)*1.6*uDusk;'}
  if(uMode>.5 && vUse>=0.) L=mix(L,lin(c),.49);
  ${far ? '' : 'if(vId>-.5&&abs(vId-uSel)<.5) L+=vec3(.48,.25,.015);'}
  o=finish(L,vW);
}`;
export const depthFS = `precision highp float; void main(){}`;
export const depthFadeFS = COMMON + `flat in float vFade; void main(){ if(vFade>.5) discard; }`;
export const pickFS = COMMON + PICKOUT + `in vec3 vW; flat in float vId; void main(){ pick(vW,vId); }`;

// small buildings, far away: one box each
export const boxVS = COMMON + ALBEDO + `
in vec3 position, normal; in vec4 aA, aB, aC; uniform vec2 uBlock; out vec3 vW,vN,vC; out vec4 vF; out vec2 vP; flat out float vId, vFade, vUse; flat out int vKey;
void main(){
  vP=vec2(0.); vUse=floor(aC.w+.5); vKey=0; int l=int(aB.w+.5); vFade=texelFetch(uMask,ivec2(uBlock)+ivec2(l&3,(l>>2)&3),0).r; if(vFade>.996){gl_Position=vec4(2.,2.,2.,0.);return;}
  float a=aB.z/256.*3.14159265, c=cos(a), s=sin(a); vec2 q=position.xy*aB.xy*.25; float h=aA.w*.125; vec3 p=vec3(aA.xy*.05+vec2(q.x*c-q.y*s,q.x*s+q.y*c),aA.z*.05+position.z*h);
  vN=vec3(normal.x*c-normal.y*s,normal.x*s+normal.y*c,normal.z); vC=albedo(aC.x==0.?0.:aC.x+1799.,aC.y,float((l>>4)&7),(aC.z-128.)==127.?99.:(aC.z-128.)/20.,h,vUse); vF=vec4(position.z*h,0.,0.,abs(normal.z)<.5?1.:0.); vId=-1.;
  vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.));
}`;

export const groundVS = `precision highp float; in vec2 aPos; in vec4 aCls; uniform vec3 uView; uniform vec2 uOff; uniform vec3 uPal[28]; out vec3 vC; void main(){ vC=uPal[int(aCls.x+.5)]; gl_Position=vec4((aPos*.02+uOff-uView.xy)/uView.z,0.,1.); }`;
export const groundFS = `precision highp float; in vec3 vC; out vec4 o; void main(){ o=vec4(vC,1.); }`;

export const terrainVS = COMMON + `
in vec4 aPos, aNrm; uniform float uS; out vec3 vW,vN; out float vD; flat out float vId;
void main(){ vec3 p=vec3(aPos.xy*uS,aPos.z*.05); vD=aPos.w*.05; vN=aNrm.xyz/127.; vId=-1.; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.)); }`;
export const terrainFS = far => COMMON + LIGHT + NIGHT + `
in vec3 vW,vN; in float vD; uniform float uFade; uniform vec3 uShal,uDeep; uniform float uDepthK; uniform sampler2D uAll; uniform sampler2D uWet; uniform float uWetOn,uWNear,uElev; uniform vec2 uWFar; uniform vec3 uWc[3]; layout(location=0) out vec4 o;
vec3 hyp(float h){ const float s[8]=float[8](0.,5.,10.,20.,40.,80.,160.,400.); const vec3 k[8]=vec3[8](vec3(.18,.42,.50),vec3(.27,.58,.56),vec3(.47,.70,.52),vec3(.71,.78,.50),vec3(.89,.78,.45),vec3(.87,.59,.33),vec3(.70,.37,.25),vec3(.45,.20,.20)); vec3 c=k[0]; for(int i=0;i<7;i++) c=mix(c,k[i+1],clamp((h-s[i])/(s[i+1]-s[i]),0.,1.)); return c; }
${far ? `uniform sampler2D uImg; uniform vec3 uImgB; uniform vec2 uBlock; uniform float uHas;` : `uniform sampler2D uC0,uC1,uC2; uniform vec4 uCB0,uCB1,uCB2;`}
vec3 all_(vec2 w){ vec2 u=(w+vec2(24000.,26000.))/vec2(48000.,50000.); return texture(uAll,vec2(u.x,1.-u.y)).rgb; }
void main(){
  vec2 x=vW.xy; vec3 c=all_(x);
  ${far ? `vec2 t=(x+24000.)/500.; float m=(t.x<0.||t.y<0.||t.x>=96.||t.y>=96.)?0.:texelFetch(uMask,ivec2(floor(t)),0).r; if(ign(gl_FragCoord.xy)<m) discard;
  vec2 u=(x-uImgB.xy)/2000.; vec3 ci=texture(uImg,vec2(u.x,1.-u.y)).rgb; c=mix(c,ci,uHas);`
  : `if(ign(gl_FragCoord.xy)>=uFade) discard;
  vec2 a0=(x-uCB0.xy)/uCB0.z,a1=(x-uCB1.xy)/uCB1.z,a2=(x-uCB2.xy)/uCB2.z; vec4 s2=texture(uC2,a2*.5+.5),s1=texture(uC1,a1*.5+.5),s0=texture(uC0,a0*.5+.5);
  float e2=max(abs(a2.x),abs(a2.y)),e1=max(abs(a1.x),abs(a1.y)),e0=max(abs(a0.x),abs(a0.y));
  c=mix(c,s2.rgb/max(s2.a,.01),(1.-smoothstep(.94,.99,e2))*step(.5,s2.a)); c=mix(c,s1.rgb/max(s1.a,.01),(1.-smoothstep(.9,.98,e1))*step(.5,s1.a)); c=mix(c,s0.rgb/max(s0.a,.01),(1.-smoothstep(.9,.98,e0))*step(.5,s0.a));`}
  float wt=smoothstep(.12,.19,c.b-c.r); vec3 n=normalize(vN);
  ${far ? '' : `if(wt>0.){ float k=1.-exp(-max(vD,.1)/uDepthK); c=mix(c,mix(uShal,uDeep,k),wt); }`}
  n=normalize(mix(n,vec3(0.,0.,1.),wt)); if(uMode>.5) c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*(wt>.5?.55:.62),.85);
  float pave=(1.-smoothstep(.57,.70,dot(c,vec3(.3,.59,.11))))*(1.-smoothstep(.05,.10,max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b))); if(uMode<.5) c=wx(c,vec3(0.,0.,1.),(1.-wt)*mix(1.,.3,pave));
  if(uElev>0.&&wt<.5){ float h=vW.z/.3048, q=h/10., w=max(fwidth(q),1e-4), l=abs(fract(q-.5)-.5)/w; vec3 e=hyp(h)*mix(1.,clamp(dot(c,vec3(.3,.59,.11))/.62,.55,1.25),.4); e*=mix(mix(.74,1.,smoothstep(.5,1.5,l)),1.,smoothstep(.18,.5,w)); c=mix(c,e,uElev*.94); }
  if(uWetOn>0.){ vec2 u=(x+24000.)/48000.; vec3 q=texture(uWet,vec2(u.x,1.-u.y)).rgb; float a=smoothstep(.05,.42,q.r)*uWetOn*mix(1.,smoothstep(uWFar.x,uWFar.y,distance(vW,uCam)),uWNear)*(1.-wt); vec2 k=clamp(q.gb/max(q.r,.01),0.,1.); c=mix(c,mix(mix(uWc[0],uWc[1],k.x),uWc[2],k.y),a*.92); }
  float s=uNight<.999?shadow(vW,n):1.; vec3 L=lit(c,n,vW,mix(s,1.,wt*.55)); if(uDusk>0.&&uMode<.5){ float lu=dot(c,vec3(.3,.59,.11)), sat=max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b), road=(1.-smoothstep(.57,.70,lu))*(1.-smoothstep(.05,.10,sat)); vec2 ua=(x+vec2(24000.,26000.))/vec2(48000.,50000.); vec3 cw=textureLod(uAll,vec2(ua.x,1.-ua.y),3.5).rgb; road*=mix(.22,1.,smoothstep(.585,.66,dot(cw,vec3(.3,.59,.11)))); // wide paving, such as runways, isn't lit like a street
  L+=street(vW.xy,0.)*(1.-wt*.985)*mix(.03,.34,road)*(1.+min(distance(vW,uCam)/9000.,1.6)); }
  if(uRain>0.){ float f=pow(1.-max(normalize(uCam-vW).z,0.),4.); L=mix(L,uSky*1.15+street(vW.xy,0.)*.35,uRain*(1.-wt)*(.02+.4*f)*mix(.45,1.,pave)); }
  if(wt>0.){ vec3 v=normalize(uCam-vW),h=normalize(v+uSunDir); L+=wt*uSunCol*(pow(max(h.z,0.),220.)*.55*s+.03*pow(1.-max(v.z,0.),4.)); }
  o=finish(L,vW);
}`;

export const treeVS = (trunk, distant=false) => COMMON + `
in vec4 position; in vec3 normal; in vec4 aA, aB;
out vec3 vW,vN,vC; out float vHeight; flat out float vId;
void main(){
  vId=-1.;
  float h=aA.w, r=max(aB.x*.1,.4), seed=aB.w/255.;
  bool con=(int(aB.y+.5)&4)!=0;
  float a=6.2831853*seed;
  mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
  float shape=fract(seed*31.7), hue=fract(seed*17.4);
  vec3 p=position.xyz, n=normal;
  ${distant ? 'p.z=.646+p.z*.38;' : ''}
  float t=clamp(p.z,0.,1.);
  float base=con?.11:.27+.14*shape;
  float z=mix(base,1.,(t-.30)/.70);
  if(t<.30) z=t*base/.30;
  p.xy*=vec2(.93+.16*hue,.80+.21*shape);
  if(con) p.xy*=1.65*(1.08-t);
  p.xy+=vec2(.24*(shape-.5),.21*(hue-.5))*t;
  ${trunk ? `
    // The inventory gives trunk diameter in inches. Laser-only trees have no diameter.
    float width=aB.z>0.?aB.z*.0127:clamp(h*.014,.045,.43);
    p.xy=p.xy*r+normal.xy*position.w*width;
    vC=mix(vec3(.31,.265,.22),vec3(.48,.44,.38),hue);
  ` : `
    float wob=sin(p.x*11.+17.*seed)*sin(p.y*8.+5.*t+seed*21.);
    p.xy*=r*(1.+.19*wob);
    z=clamp(z+.07*wob*(1.-t),.095,1.);
    n=normalize(vec3(n.xy+position.xy*.48,n.z+.24));
    vec3 color=mix(vec3(.25,.379,.266),vec3(.495,.582,.307),hue);
    if(con) color=mix(vec3(.145,.28,.225),vec3(.26,.41,.31),hue);
    vC=uMode<.5?color:vec3(.33);
  `}
  vHeight=z;
  vec3 local=vec3(rot*p.xy,z*h)+aA.xyz;
  vN=vec3(rot*n.xy,n.z);
  vec4 w=modelMatrix*vec4(local,1.);
  vW=w.xyz;
  gl_Position=projectionMatrix*(modelViewMatrix*vec4(local,1.));
}`;

const leafNoise = `
uniform highp sampler3D uLeaves;
in vec3 vW,vN,vC; in float vHeight;
float noiseAt(float scale){return texture(uLeaves,vW*scale).r-.5;}
float foliage() {
  float fine=noiseAt(.43)+.48*noiseAt(.93);
  float mid=noiseAt(.093);
  float mass=noiseAt(.029);
  float density=mid*.72+mass*.44+fine;
  float edge=1.-abs(dot(normalize(vN),normalize(vW-uCam)));
  if(density < -.24+.27*edge) discard;
  return clamp(density,-.35,.55);
}`;

export const treeFS = (trunk, distant=false) => COMMON + LIGHT + leafNoise + `
uniform float uFade;
layout(location=0) out vec4 o;
void main(){
  if(ign(gl_FragCoord.xy)>=uFade) discard;
  vec3 n=normalize(vN), L;
  ${trunk ? `
    float grain=texture(uLeaves,vW*vec3(.5,.5,.034)).r;
    L=lit(vC*(.81+.34*grain),n,vW,shadow(vW,n));
  ` : `
    float detail=${distant?'noiseAt(.018)':'foliage()'};
    float sun=max(.0,dot(n,uSunDir)*.68+.32);
    float s=uNight<.999?shadow(vW,n):1.;
    float sky=clamp(.53+.28*n.z+.55*(vHeight-.45),.23,1.);
    float back=pow(max(0.,dot(normalize(vW-uCam),uSunDir)),3.);
    L=lin(wx(vC,n,.8))*(uSky*sky+uGnd*.38+uSunCol*(sun*s+.16+.42*back*s)*vec3(1.08,1.,.78));
    L*=clamp(1.+detail*1.7,.35,1.95);
  `}
  o=finish(L,vW);
}`;
export const leafDepth = COMMON + leafNoise + 'void main(){foliage();}';
export const leafPick = COMMON + leafNoise + PICKOUT + 'void main(){foliage();pick(vW,-1.);}';
// street fixtures at their recorded points, standard sizes
export const fixVS = COMMON + `
in vec3 position, normal; in vec4 aA; in float aR; out vec3 vW,vN,vC; out vec4 vF; out vec2 vP; flat out float vId, vFade, vUse; flat out int vKey;
void main(){ vP=vec2(0.); vUse=-1.; vKey=0; vFade=0.; vId=-1.; vF=vec4(0.); int k=int(aA.w+.5); vec3 d=k==2?vec3(1.15,.6,.04):vec3(0.); vC=vec3(.27,.29,.3); if(uMode>.5) vC=vec3(.4);
  float c=cos(aR),s=sin(aR); vec3 q=position*d; vec3 p=aA.xyz+vec3(q.x*c-q.y*s,q.x*s+q.y*c,q.z); vN=vec3(normal.x*c-normal.y*s,normal.x*s+normal.y*c,normal.z); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.)); }`;

export const ptVS = COMMON + `
in vec4 aPos; uniform float uPtW; uniform vec3 uBld, uEv[5]; out vec3 vW; flat out float vId; out vec3 vC;
void main(){ vId=-1.; vec3 p=aPos.xyz*.05; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vC=uMode<.5?uBld*.9:uMode<1.5?uEv[2]:vec3(.55); gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.)); gl_PointSize=uPtW>0.?max(uPtW,1.):clamp(uPx*.95/max(gl_Position.w,.1),1.,26.); }`;
export const ptFS = COMMON + LIGHT + NIGHT + `in vec3 vW,vC; layout(location=0) out vec4 o; void main(){ vec3 v=normalize(uCam-vW), n=normalize(v*.5+vec3(0.,0.,.5)); float s=shadow(vW,uSunDir); o=finish(lin(vC)*(mix(uGnd,uSky,.6)+uSunCol*.5*s+(uMode<.5?street(vW.xy,4.)*.5:vec3(0.))),vW); }`;

export const edgeVS = COMMON + `in vec3 position; in vec3 aE; out vec3 vW,vE; void main(){ vE=aE; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*(modelViewMatrix*vec4(position,1.)); }`;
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
export const finalFS = `precision highp float; precision highp sampler2D; in vec2 vU; uniform sampler2D uC,uA,uD; uniform vec2 uSz,uNF; uniform float uAo, uDim; layout(location=0) out vec4 o;
float lz(vec2 u){ float z=texture(uD,u).r*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
// a pixel that falls through a hairline gap between two walls takes its neighbour's colour
vec2 mend(vec2 u){ vec2 e=1./vec2(textureSize(uD,0)); float c=lz(u); for(int i=0;i<2;i++){ vec2 d=i==0?vec2(e.x,0.):vec2(0.,e.y); float a=lz(u-d),b=lz(u+d); if(max(a,b)*1.015<c&&abs(a-b)<.03*min(a,b)) return u-d; } return u; }
void main(){ vec2 vV=mend(vU); vec3 c=texture(uC,vV).rgb; if(uAo>0.&&texture(uD,vV).r<.99999){ float z=lz(vV),s=0.,w=0.; for(int i=-2;i<=1;i++) for(int j=-2;j<=1;j++){ vec2 u=vV+(vec2(i,j)+.5)/uSz; vec4 a=texture(uA,u); float k=1./(1e-3+abs(lz(u)-z)/z*28.+.06); s+=a.r*k; w+=k; } float ao=mix(1.,s/w,uAo); c*=mix(vec3(ao),vec3(1.),.12*(1.-ao)); } o=vec4(mix(c,vec3(dot(c,vec3(.3,.59,.11)))*.42+vec3(.012,.016,.014),uDim),1.); }`;

// water tanks: a drum with a cone roof at the measured place, size and height; its legs reach the roof
export const tankVS = COMMON + `
in vec3 position, normal; in vec4 aA; in vec2 aB; out vec3 vW,vN,vC; out vec4 vF; out vec2 vP; flat out float vId, vFade, vUse; flat out int vKey;
void main(){ vFade=0.; vId=-1.; vP=vec2(0.); vUse=-1.; vKey=0; vF=vec4(40.,0.,0.,0.); float ev=aA.w-aB.x*aB.y, bt=max(aA.z+.6,ev-min(4.2,aB.x*1.75)); float z=position.z<.5?aA.z:position.z<1.5?bt:position.z<2.5?ev:aA.w; vec3 p=vec3(aA.xy+position.xy*aB.x,z); vN=normal.z>.1?normalize(vec3(normal.xy*aB.y,1.)):normal; vC=uMode<.5?(position.z>1.9&&normal.z>.1?vec3(.70,.66,.60):vec3(.60,.55,.49)):vec3(.5); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.)); }`;

// trains, buses and boats, drawn over the finished picture and hidden by comparing with its depth
const HID = `uniform sampler2D uD; uniform vec2 uNF; float lz(float z){ z=z*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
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
export const streetVS = COMMON + `
in vec3 position,normal; in float part; in vec4 pose,paint;
out vec3 vW,vN,vC; flat out float vPart,vOn;
void main(){
  float a=pose.w,c=cos(a),s=sin(a);
  mat2 turn=mat2(c,s,-s,c);
  vOn=floor(paint.w+.5);   // 0 off, 1 lights on, 2 hazard lights lit
  float grade=paint.w-vOn;
  vW=pose.xyz+vec3(turn*position.xy,position.z+grade*position.x);
  vN=vec3(turn*normal.xy,normal.z); vC=paint.rgb; vPart=part;
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
  // on foot, a vehicle that drives over the viewer isn't drawn from inside
  if(uCam.z-pose.z<3.6&&uCam.z>pose.z){ vec2 v=(uCam.xy-pose.xy)*turn; if(abs(v.x)<7.5&&abs(v.y)<1.7) gl_Position=vec4(2.,2.,2.,1.); }
}`;
export const streetFS = COMMON + LIGHT + HID + `
uniform float uDusk; in vec3 vW,vN,vC; flat in float vPart,vOn; layout(location=0) out vec4 o;
void main(){
  if(hid()) discard;
  int part=int(vPart+.5);
  if(part==12&&ign(gl_FragCoord.xy)>.35) discard;
  vec3 c=part==1?vec3(.13,.21,.27):part==2?vec3(.07,.08,.09):
    part==3?vec3(.92,.93,.87):part==4?vec3(.75,.12,.09):part==5?vec3(.55,.61,.64):part==6?vec3(.86,.85,.8):
    part==7?vec3(.8,.8,.76):part==8?vec3(.3,.05,.04):part==9?vec3(.32,.24,.04):part==10?vec3(.04,.25,.14):
    part==11?vec3(.36,.45,.5):part==12?vec3(.72,.82,.85):part==13?vec3(.2,.22,.24):vC;
  if(part==0&&vC.g==0.&&vC.b==0.) c=vec3(.66,.52,.12); // signal housings
  vec3 n=normalize(vN); c=wx(c,n,.6);
  vec3 light=lit(c,n,vW,uNight>.99?1.:shadow(vW,n));
  light+=lin(c)*(.08+uNight*.13);
  if(part==3 || part==4) light+=vOn>1.5?vec3(2.2,1.,.08):vOn*uNight*(part==3?vec3(2.,1.86,1.4):vec3(1.,.025,.005));
  if(part==7) light+=vOn*mix(vec3(1.7,1.72,1.7),vec3(2.,1.45,.8),step(.68,vC.r));
  if(part==8&&vC.r<.25) light+=vec3(1.9,.06,.03);
  if(part==9&&abs(vC.r-.5)<.2) light+=vec3(1.7,.95,.05);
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
  float k=(1.-r*r)*(1.-r*r)*smoothstep(.6,-3.,d.z); o=vec4(mix(vec3(.92,.95,1.),vec3(1.,.8,.5),step(.68,vL.w))*k*.95,0.); }`;
export const shadeVS = COMMON + `
in vec3 position; in vec4 pose,paint; out vec2 vP; void main(){ vP=position.xy*2.; float c=cos(pose.w),s=sin(pose.w); vec2 q=position.xy*paint.xy; gl_Position=projectionMatrix*viewMatrix*vec4(pose.xyz+vec3(q.x*c-q.y*s,q.x*s+q.y*c,q.x*paint.z),1.); }`;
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
export const lampVS = COMMON + `
in vec3 position; in vec4 spot,tone; out vec3 vT; void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(spot.xyz,1.); gl_PointSize=clamp(spot.w*uPx/max(gl_Position.w,1.)*2.2,3.,26.); vT=tone.rgb+position*0.; }`;
export const lampFS = COMMON + HID + `
in vec3 vT; layout(location=0) out vec4 o; void main(){ if(hid()) discard; float r=length(gl_PointCoord-.5)*2.; o=vec4(vT*(smoothstep(1.,0.,r)*.55+smoothstep(.45,.2,r)),1.); }`;
export const trailVS = COMMON + `
in vec3 position; in vec4 spot,tone; out vec4 vT; void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(spot.xyz+position*0.,1.); vT=tone; }`;
export const trailFS = COMMON + HID + `
in vec4 vT; layout(location=0) out vec4 o; void main(){ if(hid()) discard; o=vT; }`;

// Floodwater, drawn last over the finished picture. Buildings and higher ground hide it, and parked cars stand in it.
const WC = 'uniform vec3 uWc[3];';
export const waterVS = COMMON + `
in vec3 position; in vec3 aW; uniform float uRise; out vec3 vW,vQ;
void main(){ vQ=aW; vec3 p=position; p.z-=(1.-uRise)*.7; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*(viewMatrix*w); }`;
export const waterFS = sea => COMMON + LIGHT + HID + WC + `
in vec3 vW,vQ; uniform vec2 uWFar; uniform float uT,uRise; uniform vec3 uShal,uDeep; uniform sampler2D uSeaM; layout(location=0) out vec4 o;
void main(){ float d=distance(vW,uCam), c; vec3 a; vec2 p=vW.xy;
  ${sea ? 'vec2 u=(p+24000.)/48000.; c=smoothstep(.25,.6,texture(uSeaM,vec2(u.x,1.-u.y)).r); a=mix(uShal,uDeep,.55);' : 'float e=fwidth(vQ.x)+.02; c=smoothstep(.5-e,.5+e,vQ.x); a=mix(mix(uWc[0],uWc[1],vQ.y),uWc[2],vQ.z);'}
  c*=(1.-smoothstep(uWFar.x,uWFar.y,d))*smoothstep(0.,.25,uRise); if(c<.01||hid()) discard;
  float k=1.-smoothstep(40.,600.,d); vec2 g=vec2(sin(p.x*1.9+p.y*.7+uT*1.3)+sin(p.x*.8-p.y*2.3+uT*.9),cos(p.y*1.7-p.x*.6+uT*1.1)+cos(p.y*.9+p.x*2.1-uT*.7))*.011*k; vec3 n=normalize(vec3(g,1.)), v=normalize(uCam-vW);
  float f=.03+.97*pow(1.-max(dot(n,v),0.),5.), s=uNight<.999?shadow(vW,vec3(0.,0.,1.)):0.;
  vec3 L=lin(a)*(uSky*.95+uSunCol*max(uSunDir.z,0.)*s*.8+vec3(.05,.06,.075)*uNight); L=mix(L,uSky*.75,f*.6); L+=uSunCol*pow(max(dot(n,normalize(v+uSunDir)),0.),240.)*.45*s;
  o=finish(L,vW); o.a=c*mix(${sea ? '.94' : 'mix(.72,.84,max(vQ.y,vQ.z))'},.96,f); }`;
// street flood sensors: a dot above each one
export const buoyVS = COMMON + `
in vec4 aA, aB; out vec4 vB; uniform float uLeast; void main(){ vB=aB; gl_Position=projectionMatrix*(viewMatrix*vec4(aA.xyz,1.)); gl_PointSize=uLeast*aA.w; }`;
export const buoyFS = `precision highp float; in vec4 vB; layout(location=0) out vec4 o; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=length(p), e=fwidth(r); if(r>1.) discard; vec3 c=mix(vB.rgb,vec3(.063,.098,.133),smoothstep(.70-e,.70+e,r)); o=vec4(mix(c,vec3(1.),step(1.5,vB.a)*smoothstep(.70-e,.70+e,r)),1.-smoothstep(1.-e*1.5,1.,r)); }`;

// Falling rain and snow fill a box around the camera and wrap at its edges, so they stay put in the city as you move through them
const FALL = `in vec3 position; in float aE; uniform float uT,uBox; out float vA;
vec3 fall(vec3 v){ vec3 o=uCam-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])*uBox*.44, c=o/uBox, p=fract(position+v*uT-c)-.5; vA=smoothstep(.5,.34,max(max(abs(p.x),abs(p.y)),abs(p.z))); return p*uBox+o; }`;
export const rainVS = COMMON + FALL + `
void main(){ vec3 v=vec3(.07,.03,-.62)*(.85+.3*fract(position.x*37.)); vec3 p=fall(v)-v*aE*.06*uBox; vA*=1.-.7*aE; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const rainFS = COMMON + HID + `in float vA; layout(location=0) out vec4 o; void main(){ if(hid()) discard; o=vec4(mix(vec3(.86,.90,.94),vec3(.62,.68,.78),uNight),vA*mix(.5,.3,uNight)); }`;
export const snowVS = COMMON + FALL + `
void main(){ float r=fract(position.y*53.); vec3 p=fall(vec3(.03,.018,-.085)*(.7+.6*r)); p.xy+=vec2(sin(uT*(.6+r)+position.x*40.),cos(uT*(.5+r)+position.z*40.))*.006*uBox; vec4 q=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position=q; gl_PointSize=clamp(uPx*uBox*(.0016+.0016*r)/max(q.w,.01),uPx*.0011,uPx*.0095); }`;
export const snowFS = COMMON + HID + `in float vA; layout(location=0) out vec4 o; void main(){ float r=length(gl_PointCoord*2.-1.); if(r>1.||hid()) discard; o=vec4(mix(vec3(.985),vec3(.72,.77,.86),uNight),vA*(1.-smoothstep(.35,1.,r))*mix(.92,.6,uNight)); }`;
