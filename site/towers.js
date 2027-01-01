// BIN is stable even when a project gets a new address. These links are
// references only. Nothing is fetched from publishers when the map loads.
export const towerNotes = {
  1089694: ["Two Manhattan West","Glass with curved corners","https://newyorkyimby.com/2024/02/two-manhattan-west-completes-construction-in-midtown-west-manhattan-2.html"],
  1089698: ["111 Murray Street","Flared glass crown","https://newyorkyimby.com/2017/12/crane-coming-down-completion-imminent-at-111-murray-street-tribeca.html"],
  1089972: ["One Manhattan West","Glass with curved corners","https://newyorkyimby.com/2024/02/two-manhattan-west-completes-construction-in-midtown-west-manhattan-2.html"],
  1090365: ["Sutton Tower","Limestone piers and a recessed crown","https://newyorkyimby.com/2022/07/sutton-towers-exterior-nears-completion-at-430-east-58th-street-in-sutton-place-manhattan.html"],
  1090524: ["The Centrale","Glass and vertical terracotta strips","https://newyorkyimby.com/2018/12/pelli-clarke-pelli-designed-138-east-50th-street-nears-full-completion-in-midtown-east-manhattan.html"],
  1090777: ["53W53","Tapered glass and diagonal metal framing","https://newyorkyimby.com/2019/04/yimby-takes-a-peak-of-the-growing-skyline-from-atop-53-west-53rd-street-in-midtown.html"],
  1090825: ["One Vanderbilt","Glass with white terracotta bands","https://newyorkyimby.com/2018/08/one-vanderbilts-terracotta-facade-installation-begins-as-superstructure-passes-halfway-point-in-midtown-manhattan.html"],
  1091010: ["270 Park Avenue","Bronze framing and diagonal braces","https://newyorkyimby.com/2025/06/led-lights-shine-brighter-on-foster-partners-270-park-avenue-in-midtown-east-manhattan.html"],
  3429697: ["Anagram Gowanus","Stepped brick exterior along the canal","https://www.newyorkyimby.com/2026/01/anagram-gowanus-tops-out-at-450-union-street-in-gowanus-brooklyn.html"],
  3426300: ["Brooklyn Crossing","Dark glass, metal fins and gray brick","https://newyorkyimby.com/2022/11/brooklyn-crossing-completes-construction-at-18-sixth-avenue-in-prospect-heights-brooklyn.html"],
  3430437: ["The Dupont","Glazing between pale piers","https://newyorkyimby.com/2025/11/the-dupont-completes-construction-at-16-dupont-street-in-greenpoint-brooklyn.html"],
  4005166: ["Skyline Tower","Glass and a louvered crown","https://newyorkyimby.com/2021/07/skyline-tower-completes-construction-in-long-island-city-queens.html"],
  4622937: ["Sven","Glass with pale bands every two floors","https://newyorkyimby.com/2021/04/svens-exterior-hoist-begins-disassembly-at-29-37-41st-avenue-in-long-island-city-queens.html"],
  4624423: ["The Orchard","Glass and gray panels above a brick base","https://www.newyorkyimby.com/2025/12/the-orchard-nears-completion-at-42-06-orchard-street-in-long-island-city-queens.html"],
};

// Alternate project addresses in the linked reporting. Use the same BIN
// as the lot address and keep both in the search index.
export const towerAddresses = {
  3429697: ['450 UNION STREET'],
  4624423: ['42-06 ORCHARD STREET', '27-48 JACKSON AVENUE', '43-01 QUEENS STREET'],
  4622937: ['29-37 41ST AVENUE'],
};

// Wall codes are shared with bake/recent_towers.py. For curved glass, wrap
// the bays continuously around the building, not around individual facets.
// A custom facade keeps the same light, shadow and occupancy clocks as the
// rest of the city. All dimensions here are metres above the sidewalk.
export const highRise = `
float rib(float d,float width,float px) {
  float a=max(.003,px*.58);
  return (1.-smoothstep(width-a,width+a,abs(d)))*min(1.,width/a*1.7);
}
float repeatLine(float x,float w){ return abs(fract(x/w+.5)-.5)*w; }
vec3 towerGlass(int k,vec3 n,float sh) {
  vec2 xy=vW.xy+24000., axis=vec2(.8746,-.4848);
  vec2 p=xy-vec2(23865.88,29818.02);
  if(k==68) p=xy-vec2(24050.15,29170.86);
  if(k==67) p=xy-vec2(20945.6,24667.5);
  if(k==66) p=xy-vec2(22183.33,28731.59);
  if(k==62) axis=vec2(.431,-.902);
  if(k==63) axis=vec2(.991,.131);
  if(k==64) axis=vec2(.962,-.272);
  if(k==69) axis=vec2(.935,-.356);
  bool end=abs(dot(n.xy,axis))>.70;
  vec2 crossAxis=vec2(-axis.y,axis.x);
  float u=dot(p,end?crossAxis:axis), h=vF.x;
  if(k==67||k==66) {
    vec2 a=vec2(dot(p,axis),dot(p,crossAxis));
    u=atan(a.y,a.x)*((k==67?56.:120.)*1.52/6.283185307);
  }
  // Walls drawn from scan triangles carry no width of their own, so
  // measure along the wall from a fixed point instead.
  float along=vP.y>0.?vP.x:dot(vW.xy,normalize(vec2(-n.y,n.x)));
  if(k==69 || k==70 || k==71 || k==72) u=along;
  bool work=k==66||k==68||k==71||k==72;
  float useKind=work?3.:2.;
  vec3 panel=vec3(.29,.34,.37), metal=vec3(.19,.22,.23);
  float fh=3.55, bay=1.54, strip=.50, pier=.047;
  if(k==73){
    // Other high-rises where the wall material is recorded. Keep the
    // existing building color and follow the actual width of each wall.
    float pitch=vF.y/max(vF.z,1.);
    fh=pitch>=2.55&&pitch<=5.5 ? pitch : vUse==3.?4.:3.2;
    bay=vP.y>1.?vP.y/max(1.,floor(vP.y/1.56+.5)):1.56;
    u=along; strip=vUse==3.?.38:.5;
    panel=vC*.80; useKind=clamp(vUse,2.,4.);
  }
  if(k==60){ fh=4.08; bay=1.47; strip=.43; panel=vec3(.25,.28,.30); }
  if(k==61){ fh=3.52; bay=2.67; strip=.49; pier=.38; panel=vec3(.78,.75,.68); }
  if(k==62){ fh=3.39; bay=1.59; strip=.56; panel=vec3(.43,.45,.46); }
  if(k==63){ fh=2.94; bay=1.55; strip=.41; panel=vec3(.22,.235,.25); }
  if(k==64){ fh=3.13; bay=1.51; strip=.52; panel=vec3(.225,.245,.26); }
  if(k==65){ fh=3.72; bay=2.02; pier=.13; panel=vec3(.38,.405,.42); }
  if(k==66||k==72){ fh=4.4; bay=1.52; strip=.28; panel=vec3(.37,.47,.53); }
  if(k==67){ fh=3.68; bay=1.52; strip=.28; panel=vec3(.43,.51,.54); }
  if(k==68){ fh=5.42; bay=1.53; strip=.63; panel=vec3(.255,.216,.18); }
  if(k==69){ fh=3.49; bay=1.60; strip=.29; panel=vec3(.31,.41,.43); }
  if(k==70){ fh=3.32; bay=1.50; strip=.48; }
  if(k==71){ fh=4.85; bay=1.58; strip=.43; panel=vec3(.79,.78,.74); }
  bool plinth=(k==62&&h<17.)||(k==64&&h<34.5);
  if(plinth){ panel=k==62?vec3(.54,.32,.25):vec3(.39,.38,.37); pier=.49; strip=.66; bay=3.33; }
  bool lobby=h<5.4;
  if(lobby){ fh=5.4; bay=1.78; strip=.15; pier=.055; }
  float y=h-(lobby?0.:5.4);
  vec2 pixel=max(fwidth(vec2(u,h)),vec2(.001));
  vec2 local=vec2(u/bay,y/fh);
  ivec2 cell=ivec2(floor(local));
  int key=KEY+int(n.x*9.+n.y*4.);
  vec3 noise=rnd(ivec3(cell,key));
  float sx=repeatLine(u,bay), sy=repeatLine(y,fh);
  float x=rib(sx,pier,pixel.x), floorBand=rib(sy,strip,pixel.y);
  vec3 view=normalize(vW-uCam), reflected=reflect(view,n);
  float grazing=1.-abs(dot(n,view));
  vec3 sky=lin(skyc(vec3(reflected.xy,max(.015,reflected.z))));
  // Reflected sky above the horizon and a darker band at street level.
  float exposure=smoothstep(-.21,.34,reflected.z+.11*clamp(h/80.,0.,1.));
  vec3 tintGlass=k==68?vec3(.265,.252,.239):k==64||k==60||k==63?vec3(.22,.28,.315):
      k==66||k==67||k==72?vec3(.41,.53,.60):vec3(.325,.425,.48);
  if(k==73) tintGlass=mix(tintGlass,vC,.44);
  vec3 glass=lit(tintGlass,n,vW,sh)*(.54+.24*noise.x);
  glass+=sky*(.09+.58*pow(grazing,4.))*(.21+.79*exposure);
  float shade=smoothstep(.96-noise.z*.48,.99-noise.z*.48,fract(local.y))*step(.61,noise.y);
  glass+=shade*vec3(.056,.05,.04)*uSky;
  if(uDusk>0. && lamp(cell,key,useKind,local.y)) glass+=tint(useKind,noise.x)*(.26+.56*noise.z)*(1.-.65*shade);
  if(plinth) panel=cladding(panel,vec2(u,h),1,.15,.5);
  vec3 frame=mix(panel,metal,.48);
  if(k==61||plinth) frame=panel;
  if(k==65) frame=mix(vec3(.55,.49,.43),vec3(.85,.81,.74),.5+.5*cos(floor(u/bay+.5)*2.7));
  gGlass=(1.-floorBand)*(1.-x);
  vec3 L=mix(glass,lit(panel,n,vW,sh),floorBand);
  L=mix(L,lit(frame,n,vW,sh),x);
  if(k==60) {
    // The diagonal perimeter structure continues across the floor lines.
    float a=repeatLine(u+.37*h,18.6), b=repeatLine(u-.29*h+5.,19.6);
    float c=repeatLine(u+.12*h-7.,27.);
    float d=min(a,min(b,c)), px=pixel.x+.37*pixel.y;
    vec3 rail=mix(vec3(.18,.18,.19),vec3(.72,.66,.55),smoothstep(252.,318.,h));
    L=mix(L,lit(rail*(.75+.5*smoothstep(.3,.54,d)),n,vW,sh),rib(d,.65,px));
  }
  if(k==63||k==64){
    float line=repeatLine(u,(k==63?3.:2.)*bay);
    vec3 col=k==63?vec3(.79,.78,.73):vec3(.43,.42,.41);
    float width=k==63?.275:.108;
    L*=1.-.28*rib(line,width+.24,pixel.x);
    L=mix(L,lit(col,n,vW,sh),rib(line,width,pixel.x));
  }
  if(k==68){
    // Diamond braces on Park and Madison, verticals on 47th and 48th.
    float px=pixel.x+.47*pixel.y;
    float d=end?min(repeatLine(u+.47*(h-22.),52.),repeatLine(u-.47*(h-22.),52.)):repeatLine(u-6.,12.);
    float cut=repeatLine(u,12.);
    float brace=rib(d,end?1.12:.84,px);
    float belt=rib(repeatLine(h-18.,55.),1.05,pixel.y);
    vec3 bronze=vec3(.63,.45,.29)*(.72+.36*smoothstep(.4,.80,d));
    L=mix(L,lit(bronze,n,vW,sh),max(brace,max(belt,rib(cut,.2,pixel.x))));
    L+=uNight*vec3(.89,.59,.285)*(.72*rib(d,.39,px)+.53*rib(h-vF.y+1.2,1.,pixel.y));
  }
  if(k==69) L=mix(L,lit(vec3(.79,.82,.81),n,vW,sh),rib(repeatLine(y,2.*fh),.16,pixel.y));
  if(k==61 && h>=225.) {
    float edge=max(rib(sx,.19,pixel.x),rib(repeatLine(h-225.,4.6),.19,pixel.y));
    L=lit(vec3(.62,.60,.54)*(.67+.41*edge),n,vW,sh);
  }
  if((k==70&&h>219.)||(k==62&&h>233.)||(k==63&&h>=117.)){
    L=lit(vec3(.48,.50,.51)*(.64+.35*rib(repeatLine(u,.53),.085,pixel.x)),n,vW,sh);
  }
  if((k==66||k==72)&&h>vF.y-4.) L+=vec3(.65,.77,1.)*uNight*.55;
  if(k==67&&h>222.) L=mix(L,sky*.22+lit(vec3(.49,.58,.63),n,vW,sh)*.60,.87);
  return L;
}
`;
