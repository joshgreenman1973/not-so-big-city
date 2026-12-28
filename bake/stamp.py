# Files the page asks for late (the 20-year view, sunset, panorama) skip a forced refresh. Each address carries a mark made from the file's contents, so a changed file is always fetched anew.
import re,hashlib
mark=lambda f: hashlib.sha1(open('site/'+f,'rb').read()).hexdigest()[:8]
def stamp(host,files):
    s=t=open('site/'+host).read()
    for f in files:
        s,n=re.subn(r"((?:\./)?"+re.escape(f)+r")(?:\?v=\w+)?'",lambda m:m[1]+'?v='+mark(f)+"'",s); assert n,(host,f)
    if s!=t: open('site/'+host,'w').write(s)
    print(host,re.findall(r"[\w.]+\?v=\w+",s))
stamp('future.js',['future.bin','climate.bin'])      # first, because the mark on future.js depends on it
stamp('tools.js',['tour.json'])
stamp('app.js',['future.js','sunset.js','panorama.js'])
