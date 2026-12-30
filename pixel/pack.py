"""Joins everything into one page that opens by itself -> site/16-bit/index.html and a copy in outputs/"""
import base64,os
r=lambda n:open('pixel/'+n,encoding='utf-8').read(); h=r('index.html'); data='{'+','.join(p+':'+r(p+'.json').replace('</','<\\/') for p in ('slope','midtown','village'))+'}'
for k,v in dict(FONT=base64.b64encode(open('pixel/dots.ttf','rb').read()).decode(),DATA=data,ART=r('art.js'),TOWER=r('tower.js'),GAME=r('game.js').replace('@TOP@',r('top.js'))).items(): h=h.replace(f'@{k}@',v)
open('outputs/not-so-big-city-16-bit.html','w',encoding='utf-8').write(h); os.makedirs('site/16-bit',exist_ok=True); open('site/16-bit/index.html','w',encoding='utf-8').write(h); print(len(h)//1024,'KB')
