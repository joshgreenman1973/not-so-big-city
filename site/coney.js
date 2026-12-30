// The same track and wheel drive both the street model and the pixel city.
// Plan coordinates in model metres. Heights above local grade. The scan resolves
// the high turns very well. The returns under them are an interpretation.
// The parks opened March 28, 2026, and the Wheel's last day was October 25.
export function ridesOpen(day){return day>=87&&day<=298}
export function coneyRides(){
  const tau=2*Math.PI,cos=Math.cos,sin=Math.sin;
  const axle=[23787.55,8966.1],u=[.9953,-.0968],radius=20.57,hub=21.1;
  const wheel=(x,z,d=0)=>[axle[0]+u[0]*x-u[1]*d,axle[1]+u[1]*x+u[0]*d,hub+z];
  // Two winding slides per eighth of the wheel. Keep the cabins upright
  // and let the low end of each slide change as it goes over the top.
  function rotor(t,beam,cabin){
    const phase=t*tau/62;
    for(let i=0;i<8;i++){
      const a=phase+i*tau/8;
      const pt=(r,b)=>[r*cos(b),r*sin(b)];
      cabin(...pt(radius-1.05,a),0,i);
      for(let j=0;j<2;j++){
        const b=a+(j+.5)*tau/16;
        const rail=f=>pt(9.6+9*f,b+.111*Math.sin(tau*f-.9));
        beam(pt(2,b-tau/32),pt(radius,b-tau/32),0);
        let p=rail(0);
        for(let k=1;k<=10;k++){
          const q=rail(k/10);beam(p,q,1);p=q
        }
        const f=.5-.46*Math.tanh(4.2*sin(b-.22))+.024*sin(5*b);
        cabin(...rail(f),1+((i+j)&1),8+2*i+j)
      }
    }
  }
  // Local x east of 23910, y north of 9027. Station on the west,
  // lift towards the ocean, high south turn, crossovers, lower circuits.
  const path=[
    [-7,38,3],[-5,26,3],[-1,18,3],[6,16,3],[11,20,4],[11,36,6],[10,49,7],[7,55,7],
    [2,56,7],[-2,52,8],[-2,45,10],[0,34,15],[2,23,20],[4,12,25],[5,5,26.6],
    [5,0,26.3],[5,-5,23.8],[4,-11,16],[2,-17,6.4],[0,-21,2.4],[-3,-26,1.3],
    [-2,-33,2],[-8,-39,4],[-13,-45,10],[-16,-54,16],[-15,-63,20],[-9,-69,21],[-1,-69,21],
    [4,-65,19],[5,-57,14],[4,-51,9],[2,-43,5],[1,-38,5],[3,-28,10],[7,-17,15],[10,-8,17],
    [12,2,13],[13,10,5],[14,17,3],[15,26,9],[16,37,15],[16,52,18],[14,62,18],[9,67,17],
    [2,68,16],[-4,65,15],[-6,59,12],[-6,53,9],[-5,46,6],[-3,37,4],[1,27,7],[4,18,10],
    [5,9,9],[5,0,6],[4,-9,3],[2,-17,5],[-1,-24,7],[-6,-32,5],[-11,-42,3],[-13,-54,7],
    [-11,-61,10],[-5,-64,11],[0,-62,10],[2,-57,9],[1,-49,6],[-2,-39,3],[-3,-33,3],
    [-2,-23,6],[0,-15,5],[2,-6,3],[6,6,6],[9,17,4],[12,30,3],[13,48,3],[12,58,4],
    [8,63,5],[1,64,5],[-4,61,4],[-7,54,3]
  ];
  const track=[],dist=[],time=[],len=path.length;
  let s=0,sec=0,last;
  for(let i=0;i<len;i++){
    const a=path[(i+len-1)%len],b=path[i],c=path[(i+1)%len],d=path[(i+2)%len];
    for(let k=0;k<10;k++){
      const t=k/10;
      const p=b.map((v,j)=>v+.5*t*((c[j]-a[j])+t*((2*a[j]-5*v+4*c[j]-d[j])+t*(3*(v-c[j])+d[j]-a[j]))));
      p[0]+=23910;p[1]+=9027;
      const ds=last?Math.hypot(...p.map((x,l)=>x-last[l])):0;
      const speed=i<15?3.5:i>len-8?4.8:Math.sqrt(38+19.6*Math.max(0,26.7-p[2]));
      s+=ds;sec+=ds/speed;track.push(p);dist.push(s);time.push(sec);last=p
    }
  }
  const end=Math.hypot(...last.map((x,l)=>x-track[0][l]));
  s+=end;sec+=end/3.5;dist.push(s);time.push(sec);
  function sample(values,v,points){
    let l=0,r=track.length;
    while(l+1<r){const k=(l+r)>>1;if(values[k]<=v)l=k;else r=k}
    const f=(v-values[l])/(values[r]-values[l]);
    if(!points)return dist[l]+f*(dist[r]-dist[l]);
    const a=track[l],b=track[r%track.length];return a.map((x,j)=>x+(b[j]-x)*f)
  }
  // Use distance, not a delay, for spacing on the drop. Shorten the lift
  // for the miniature so the train comes around while you're watching.
  // Out of season it waits on the flat stretch before the lift.
  function train(t,car,parked=false){
    const lead=parked?dist[18]:sample(time,(time[140]+t*1.65)%sec,false);
    const at=d=>sample(dist,(s+lead+d)%s,true);
    for(let i=0;i<3;i++)car(at(-i*4.65-2.12),at(-i*4.65+2.12),i)
  }
  return {wheel,rotor,track,train,radius,hub,axle,u}
}
