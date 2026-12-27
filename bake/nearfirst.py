"""Puts the blocks in site/city0.bin nearest the opening view first, so that part of the city appears while the rest downloads. Run after far.py and pack_misc.py, or surface.py."""
import json
m=json.load(open('site/manifest.json')); raw=open('site/city0.bin','rb').read(); s=m['start']; out=[]; o=0
B=sorted(m['blocks'],key=lambda b:(b[0]*2000+1000-s['x'])**2+(b[1]*2000+1000-s['y'])**2)
for b in B: out.append(raw[b[2]:b[2]+b[3]]); b[2]=o; o+=b[3]
assert o==len(raw); m['blocks']=B; open('site/city0.bin','wb').write(b''.join(out)); json.dump(m,open('site/manifest.json','w'),separators=(',',':')); json.dump(B,open('work/faridx.json','w'))
print(len(B),'blocks; within 6 km',round(sum(b[3] for b in B if (b[0]*2000+1000-s['x'])**2+(b[1]*2000+1000-s['y'])**2<36e6)/1e6,2),'of',round(o/1e6,2),'MB')
