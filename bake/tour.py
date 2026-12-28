"""Makes the Explore list: site/tour.json and its small pictures. Usage: tour.py folder, where folder holds one 1280 by 800 screenshot of each view in bake/tour_views.json, named t_<img>.jpg."""
import json,os,sys
from PIL import Image
S=sys.argv[1]; V=json.load(open('bake/tour_views.json')); os.makedirs('site/tour',exist_ok=True); n=0; T=[{'name': 'The Panorama', 'text': 'Start over Lower Manhattan, then pull back through the roof of the Queens Museum until all five boroughs are in view.', 'img': 'panorama', 'film': 1}]   # the Panorama opening, whose picture was taken by hand
for v in V:
    im=Image.open(f"{S}/t_{v['img']}.jpg").convert('RGB').resize((640,400),Image.LANCZOS); f=f"site/tour/{v['img']}.webp"; im.save(f,quality=74,method=6); n+=os.path.getsize(f)
    view=v['view']
    if v['img']=='land': view=view.replace('953.7,wp860,2026,0','953.52,wp860,2026,1')   # starts a few seconds early, so the plane flies into the picture
    T.append(dict(name=v['name'],text=v['text'],img=v['img'],view='#'+view))
json.dump(T,open('site/tour.json','w'),ensure_ascii=False,indent=1); print(len(T),'places',n//1024,'KB'); print([(t['name'],t['text']) for t in T])
