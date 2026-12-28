// Show only the current uninterrupted stretch of AIS reports. Never draw a
// straight line between sightings separated by a gap in the recording.
// The archive begins at 8 p.m. New York time.
export const recordTime = seconds => (seconds + 14400) % 86400;
export const replayMinute = t => ((t + 72000) % 86400) / 60;
export function voyage(el, run, hm, seek) {
  const { x, y, t, n } = run;
  const start = t[0], end = t[n-1];
  let x0=x[0], x1=x[0], y0=y[0], y1=y[0];
  for(let i=1;i<n;i++){
    x0=Math.min(x0,x[i]); x1=Math.max(x1,x[i]);
    y0=Math.min(y0,y[i]); y1=Math.max(y1,y[i]);
  }
  if (end-start < 30 || Math.hypot(x1-x0,y1-y0) < 120) {
    el.hidden = true;
    return () => {};
  }
  const scale=Math.min(280/Math.max(1,x1-x0),106/Math.max(1,y1-y0),.045);
  const X=u=>150+(u-(x0+x1)/2)*scale, Y=v=>64-(v-(y0+y1)/2)*scale;
  const xy=(u,v)=>X(u).toFixed(2)+','+Y(v).toFixed(2);
  const path = Array.from(t,(_,i)=>xy(x[i],y[i])).join(' ');
  const stamp = time => hm(replayMinute(time));
  el.innerHTML = `<svg viewBox="0 0 300 128" role="img" aria-label="Recorded path. The yellow arrow shows the vessel’s position and heading. North is up.">
    <image href="city.svg" x="${X(0)}" y="${Y(48000)}" width="${48000*scale}" height="${48000*scale}" opacity=".64"/>
    <polyline points="${path}" fill="none" stroke="#111311" stroke-width="4.5" stroke-linejoin="round"/>
    <polyline points="${path}" fill="none" stroke="white" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="${X(x[0])}" cy="${Y(y[0])}" r="3.5" fill="#111311" stroke="white" stroke-width="1.7"/>
    <path class="vessel" d="M0 -9 6 7 0 4 -6 7Z" stroke="#111311" stroke-width="1.7" fill="#ffc629" stroke-linejoin="round"/>
  </svg>
  <div><span>${stamp(start)}</span><strong></strong><span>${stamp(end)}</span></div>
  <input type="range" min="${start}" max="${end}" step="1" aria-label="Move along this recording and pause the city clock">`;
  const marker=el.querySelector('.vessel'), current=el.querySelector('strong'), slider=el.querySelector('input');
  slider.oninput = () => seek(replayMinute(+slider.value));
  let last;
  return w => {
    const second = Math.floor(w.time);
    if(second===last) return;
    last=second;
    marker.setAttribute('transform', 'translate('+xy(w.x,w.y)+') rotate('+w.c+')');
    current.textContent=stamp(second);
    slider.value=second;
    slider.setAttribute('aria-valuetext', stamp(second));
  };
}
