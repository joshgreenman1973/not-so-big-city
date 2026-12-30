// One-metre routing grid. Sample the original, finer footprint mask for
// actual steps. Manual walking is free, tap walks prefer sidewalks and stripes.
const free=(x,y)=>!solid(x,y)&&!solid(x+.3,y)&&!solid(x-.3,y)&&!solid(x,y+.3)&&!solid(x,y-.3);
const lineFree=(x,y,X,Y)=>{
  const n=Math.ceil(Math.hypot(X-x,Y-y)*5);
  for(let i=1;i<=n;i++)if(!free(x+(X-x)*i/n,y+(Y-y)*i/n))return false;
  return true
};
let costs;
function paths(){
  const weight=new Uint8Array(WW*HH);
  for(let y=1;y<HH-1;y++)for(let x=1;x<WW-1;x++){
    if(!free(x,y))continue;
    const z=gnd(x,y);
    weight[y*WW+x]=z===1?6:z===0?3:1;
  }
  for(const [x,y,X,Y] of D.cross){
    const n=Math.ceil(Math.hypot(X-x,Y-y)*2)||1;
    for(let i=0;i<=n;i++){
      const a=Math.round(x+(X-x)*i/n),b=Math.round(y+(Y-y)*i/n);
      for(let v=b-1;v<=b+1;v++)for(let u=a-1;u<=a+1;u++)
        if(u>0&&u<WW&&weight[v*WW+u]===6)weight[v*WW+u]=1;
    }
  }
  return weight
}
function cancelWalk(){me.go=null;me.path=[];me.mv=0}
function route(x,y){
  cancelWalk();
  if(!free(x,y))return false;
  const distance=Math.hypot(x-me.x,y-me.y);
  if(distance<8&&lineFree(me.x,me.y,x,y)){me.go=[x,y];return true}
  costs??=paths();
  const snap=(a,b)=>{
    let best=-1,d=3;
    for(let v=Math.round(b)-2;v<=b+2;v++)for(let u=Math.round(a)-2;u<=a+2;u++){
      if(u<1||u>=WW||!costs[v*WW+u])continue;
      const r=Math.hypot(u-a,v-b);
      if(r<d&&lineFree(a,b,u,v)){best=v*WW+u;d=r}
    }
    return best
  };
  const src=snap(me.x,me.y),end=snap(x,y);
  if(src<0||end<0)return false;
  // A* with octile distance. Do not squeeze diagonally between buildings.
  const dist=new Float64Array(costs.length).fill(Infinity),from=new Int32Array(costs.length);
  const done=new Uint8Array(costs.length),heap=[];
  function push(id,score){
    let i=heap.length;
    while(i&&heap[(i-1)>>1][1]>score){heap[i]=heap[(i-1)>>1];i=(i-1)>>1}
    heap[i]=[id,score]
  }
  function next(){
    const id=heap[0][0],tail=heap.pop();
    if(heap.length){
      let i=0;
      while(i*2+1<heap.length){
        let j=i*2+1;
        if(j+1<heap.length&&heap[j+1][1]<heap[j][1])j++;
        if(heap[j][1]>=tail[1])break;
        heap[i]=heap[j];i=j
      }
      heap[i]=tail;
    }
    return id
  }
  dist[src]=0;push(src,0);
  while(heap.length){
    const id=next();
    if(id===end)break;
    if(done[id])continue;
    done[id]=1;
    const a=id%WW,b=id/WW|0;
    for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){
      const j=id+v*WW+u;
      if(!costs[j]||done[j]||u&&v&&(!costs[id+u]||!costs[id+v*WW]))continue;
      const t=dist[id]+costs[j]*(u&&v?Math.SQRT2:1);
      if(t>=dist[j]||!lineFree(a,b,a+u,b+v))continue;
      const dx=Math.abs(a+u-x),dy=Math.abs(b+v-y);
      dist[j]=t;from[j]=id;push(j,t+Math.max(dx,dy)+.414*Math.min(dx,dy))
    }
  }
  if(!Number.isFinite(dist[end]))return false;
  let delta=0;
  for(let j=end;j!==src;j=from[j]){
    if(j-from[j]!==delta)me.path.push([j%WW,j/WW|0]);
    delta=j-from[j];
  }
  me.path.push([src%WW,src/WW|0]);me.path.reverse();me.go=[x,y];
  return true
}
function routeDots(g,cx,cy){
  if(!me.go)return;
  let [a,b]=T(me.x,me.y);
  for(const p of [...me.path,me.go]){
    const [x,y]=T(...p),n=Math.ceil(Math.hypot(a-x,b-y)/9);
    for(let i=1;i<=n;i++){
      const u=Math.round(a+(x-a)*i/n)-cx,v=Math.round(b+(y-b)*i/n)-cy;
      R(g,u-1,v-1,4,4,'#403044');R(g,u,v,2,2,'#ffda68')
    }
    a=x;b=y
  }
}
function walk(dt){
  const k=me.key,dx=(k.r||0)-(k.l||0),dy=(k.d||0)-(k.u||0);
  let wx,wy,step=(k.run?6:3.6)*dt*(gnd(me.x,me.y)===0?.8:1);
  if(dx||dy){
    cancelWalk();
    const o=T(0,0),l=Math.hypot(dx,dy);
    [wx,wy]=TI(o[0]+dx/l*S,o[1]+dy/l*SY)
  }else if(me.go){
    const dest=me.path[0]||me.go,a=dest[0]-me.x,b=dest[1]-me.y,l=Math.hypot(a,b);
    if(l<.001){if(me.path.length)me.path.shift();else cancelWalk();return}
    wx=a/l;wy=b/l;step=Math.min(l,step)
  }else{me.mv=0;return}
  if(!me.told){me.told=1;say('')}
  const x=me.x+wx*step,y=me.y+wy*step;
  if(free(x,y)){me.x=x;me.y=y}
  else if(me.go){cancelWalk();return}
  else if(dx&&dy){if(free(x,me.y))me.x=x;else if(free(me.x,y))me.y=y}
  st.follow=1;me.mv=1;me.dir=DIRW(wx,wy);me.f+=step*2.6
}
