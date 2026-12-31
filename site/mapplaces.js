// One catalogue for label placement, tapping a label and text search.
import { normalize } from './search.js';
import { burialPlaces } from './graves.js';

const types = {B:'Borough',h:'Neighborhood',p:'Park',i:'Island',b:'Bridge',l:'Landmark',w:'Water'};
const nicknames = {
  'Bedford-Stuyvesant':['bed stuy','bedstuy'], 'Upper East Side':['ues'],
  'Upper West Side':['uws'], 'Long Island City':['lic'], 'Lower East Side':['les'],
  'Financial District':['fidi'], 'The Bronx':['bronx'], 'Hell’s Kitchen':['hells kitchen'],
  'Verrazzano-Narrows Bridge':['verrazano bridge','verrazzano bridge'],
  'RFK Bridge':['triborough bridge','robert f kennedy bridge'],
  'George Washington Bridge':['gwb'], 'Queensboro Bridge':['59th street bridge'],
  'Met Museum':['metropolitan museum of art','the met','met museum of art'], 'Museum of Modern Art':['moma'],
  'Empire State Building':['empire','empire state','esb'], 'Chrysler Building':['chrysler'],
  'Madison Square Garden':['msg','madison sq garden'], 'Grand Central Terminal':['grand central','grand central station','gct'],
  'One World Trade Center':['one wtc','1 wtc','freedom tower'], 'United Nations':['un headquarters'],
  'Guggenheim Museum':['guggenheim','the guggenheim'], 'Radio City Music Hall':['radio city'],
  'Barclays Center':['barclays'], 'Arthur Ashe Stadium':['arthur ashe']
};
const ranges = {B:36500, h:2200, p:1900, i:2750, b:2400, w:6700};
let catalogue;
export function mapPlaces() {
  return catalogue ??= fetch('labels.json?v=0f53a1f0').then(r=>{
    if (!r.ok) throw new Error('Place names unavailable');
    return r.json();
  }).then(rows=>rows.map(([name,x,y,z,k,rank,borough,building])=>{
    const terms = [name,...(nicknames[name] || [])].map(normalize);
    if (borough) terms.push(...terms.map(n=>n+' '+normalize(borough)));
    const meta = [types[k],borough].filter(Boolean).join(' · ');
    const spot = {name,x,y,z,k,rank,meta,terms,match:terms[0],mapPlace:true};
    // Keep the label over the roof, but navigate to the actual building record.
    if (building) {
      const [bx,by,bin,h]=building;
      return {...spot,bin,h,coordsXY:{x:bx,y:by}};
    }
    const d=ranges[k] || Math.max(450, z*4);
    return {...spot,d,t:k==='B'?81:k==='h'?60:k==='l'?34:46,az:k==='B'?0:28};
  })).catch(e=>{ catalogue=null; throw e; });
}

export async function mapMatches(term,focus,preferred) {
  const list = [...await mapPlaces(), ...await burialPlaces()], unique = new Map();
  for (const p of list) {
    let rank = 3;
    for (const n of p.terms) {
      if (n===term) { rank=0; break; }
      if (n.startsWith(term)) rank=1;
      else if (rank>2 && term.length>=3 && n.includes(' '+term)) rank=2;
    }
    if (rank===3 || preferred.some(q=>normalize(q.name)===p.match)) continue;
    const key=p.match+'|'+p.meta, distance=Math.hypot(p.x-focus.x,p.y-focus.y);
    const old=unique.get(key);
    if (!old || distance<old.distance) unique.set(key,{p,rank,distance});
  }
  return [...unique.values()].sort((a,b)=>a.rank-b.rank || b.p.rank-a.p.rank || a.distance-b.distance)
    .slice(0,5).map(q=>q.p);
}
