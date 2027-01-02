# Every script and style sheet carries a mark made from its contents, so a browser never pairs an old file with a new one and a refresh always gets the latest.
# The marks for scripts live in the import map in index.html, which the browser applies to every import.
import re,json,glob,hashlib,os
mark=lambda f: hashlib.sha1(open('site/'+f,'rb').read()).hexdigest()[:8]
def stamp(host,files):
    s=t=open('site/'+host).read()
    for f in files:
        s,n=re.subn(r"((?:\./)?"+re.escape(f)+r")(?:\?v=\w+)?(['\"])",lambda m:m[1]+'?v='+mark(f)+m[2],s); assert n,(host,f)
    if s!=t: open('site/'+host,'w').write(s)
# The manifest gives byte offsets into the skyline, including for streaming.
skyline=['manifest.json','city0.bin']
stamp('worker.js',['facade.bin','mixed.bin'])
stamp('app.js',['worker.js',*skyline])
stamp('index.html',skyline)
stamp('beaches.js',['beaches.json'])
stamp('boards.js',['boards.json'])
stamp('mapplaces.js',['labels.json'])
stamp('graves.js',['graves.json','buried.json'])
stamp('only.js',['only.bin'])
stamp('plans.js',['rights.bin'])      # review.bin is refreshed every week, so it carries no mark
stamp('address.js',['rights.bin'])
stamp('signs.js',['scorecard.bin'])
stamp('future.js',['future.bin','climate.bin']); stamp('tools.js',['tour.json'])      # first, because the marks below depend on these
J=sorted(os.path.relpath(f,'site') for f in glob.glob('site/*.js')+glob.glob('site/vendor/*.js'))
s=open('site/index.html').read(); s,n=re.subn(r'<script type="importmap">.*?</script>',lambda m:'<script type="importmap">'+json.dumps({'imports':{'./'+f:f'./{f}?v={mark(f)}' for f in J}},separators=(',',':'))+'</script>',s); assert n==1; open('site/index.html','w').write(s)
s=re.sub(r'(<link rel="modulepreload" href=")([\w./]+?)(?:\?v=\w+)?"',lambda m:f'{m[1]}{m[2]}?v={mark(m[2])}"',s); s=re.sub(r'((?:href|src)=")(viewer\.css|start\.js)(?:\?v=\w+)?"',lambda m:f'{m[1]}{m[2]}?v={mark(m[2])}"',s); open('site/index.html','w').write(s)
# The standalone address page imports shared search, clock and building data helpers.
stamp('address.html',['address.css','address.js'])
address_modules=['names.js','paper.js','search.js','time.js','towers.js']
s=open('site/address.html').read()
imports={'./'+f:f'./{f}?v={mark(f)}' for f in address_modules}
s,n=re.subn(r'<script type="importmap">.*?</script>','<script type="importmap">'+json.dumps({'imports':imports},separators=(',',':'))+'</script>',s)
assert n==1
open('site/address.html','w').write(s)
print(len(J),'scripts marked')
