"""Land use applications in public review, or about to be -> site/review.bin
Reads raw/review/projects.json (fetch_review.py), City Planning's own records. Keeps applications that would change zoning, the street map, or what happens to public land, or that need a special permit,
and leaves out staff sign-offs on single properties, most of them private homes. Applicants' names are never copied. What an application asks for is read out of its description: zoning before and after, stories, homes."""
import json,re,gzip,os,sys,datetime,collections,numpy as np
sys.path.insert(0,'bake')
BIG={'ZM':'a zoning map change','ZR':'a change to the zoning text','ZS':'a special permit','MM':'a change to the city map','PP':'the sale or lease of city property','HA':'an urban development action area','CM':'more time for an earlier approval','PC':'a site for a city facility','PQ':'city purchase of property','HU':'an urban renewal plan change','BD':'a business improvement district','HP':'a housing plan','PS':'a site for a city facility','ZL':'large-scale development rules'}
REC={'Favorable':'For','Conditional Favorable':'For, with conditions','Unfavorable':'Against','Conditional Unfavorable':'Against, unless conditions are met','No Objection':'No objection','Waived':'Waived'}
STEP=['Not yet begun','Community board','Borough president','City Planning Commission','City Council']
FIX=json.load(open('bake/review_fix.json')) if os.path.exists('bake/review_fix.json') else {}
Z=r'[RCM]\d{1,2}[A-Z]?(?:-\d{1,2}[A-Z]{0,2})?(?:\([A-Z0-9, ]+\))?'; ZZ=rf'{Z}(?:\s*/\s*{Z})*'
def text(a):
    b=re.sub(r'\s+',' ',(a.get('dcp-projectbrief') or '').replace('​','')); o={}
    m=re.search(rf'\bfrom (?:an? |the )?(?:existing )?((?:{ZZ})(?:(?:,? and |, )(?:an? )?{ZZ})*)(?: zoning)?(?: districts?)? to (?:an? )?((?:{ZZ})(?:(?:,? and |, )(?:an? )?{ZZ})*)',b); 
    if m: o['was'],o['now']=[re.sub(r'\s*/\s*','/',q) for q in m.groups()]
    n='|'.join('one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split()); W={w:i+1 for i,w in enumerate(n.split('|'))}
    f=[W.get(x.lower(),None) or int(x) for x in re.findall(rf'\b(\d{{1,2}}|{n})(?:\s*\(\d+\))?[- ](?:story|stories)\b',b,re.I)]; e=re.search(r'existing (?:one|two|three|\d+)(?:-to-\w+)?[- ]story',b)
    if f and not (e and len(f)==1): o['fl']=max(f)
    u=[int(x.replace(',','')) for x in re.findall(r'(\d[\d,]*) (?:total |new |affordable |rental |residential |proposed |permanently |income[- ]restricted |market[- ]rate |supportive )*(?:dwelling units|DUs?\b|units|apartments|homes)',b)]
    if u: o['du']=max(u)
    s=0 and [int(x.replace(',','')) for x in re.findall(r'(\d[\d,]{3,})(?: |-)?(?:total |gross |zoning )*(?:sf|SF|square[- ]f(?:ee|oo)t|sq\.? ?ft|gsf|zoning sq ft|GSF)',b)]
    if s: o['sf']=max(s)
    return o,b
def main():
    import planim; R=json.load(open('raw/review/projects.json')); today=R['read']; out=[]; C=collections.Counter()
    for p in R['projects']:
        a=p['data']['attributes']; inc=p.get('included',[]); act=[i['attributes'].get('dcp-action-value') for i in inc if i['type']=='actions']; act=[k for k in dict.fromkeys(act) if k in BIG]; G=(a.get('bbl-featurecollection') or {}).get('features') or []; G=[g for g in G if (g.get('geometry') or {}).get('coordinates')]
        if not act: C['staff sign-off']+=1; continue
        if not G: C['no place']+=1; continue
        ms=sorted([i['attributes'] for i in inc if i['type']=='milestones'],key=lambda m:m.get('dcp-milestonesequence') or 0); name=lambda m:m.get('milestonename') or ''
        where=lambda n:4 if 'City Council' in n else 1 if 'Community Board' in n else 2 if 'Borough' in n else 3 if 'CPC' in n or 'Review Session' in n and 'Certified' not in n else 0
        go=[where(name(m)) for m in ms if m['statuscode']=='In Progress']; did=[where(name(m)) for m in ms if m['statuscode']=='Completed']; st=max(go+[0]) or max(did+[0]); st=0 if p['status']=='Noticed' else max(1,st)
        cb=bp=None; nxt=[]
        for i in inc:
            if i['type']!='dispositions': continue
            d=i['attributes']; h=(d.get('dcp-dateofpublichearing') or '')[:10]; who=d.get('dcp-representing') or ''
            if h>=today: nxt.append([h,(who or 'Public')+' hearing'])
            if d.get('statuscode')=='Deactivated': continue
            cb=cb or REC.get(d.get('dcp-communityboardrecommendation')); bp=bp or REC.get(d.get('dcp-boroughpresidentrecommendation'))
        for m in ms:
            h=(m.get('dcp-reviewmeetingdate') or '')[:10]
            if h>=today: nxt.append([h,'City Planning Commission meeting'])
        P=[]
        for g in G:
            co=g['geometry']['coordinates']; co=[co] if g['geometry']['type']=='Polygon' else co
            P+=[planim.model(np.array(q[0],float))[:,:2] for q in co]
        import shapely as sh; S=sh.union_all([sh.make_valid(sh.Polygon(q)).buffer(.6) for q in P if len(q)>3]); 
        if len(P)>400: S=S.buffer(28).buffer(-28)      # a whole district: join its lots across the streets
        S=S.simplify(.6 if len(P)<400 else 3); big=max(sh.get_parts(S),key=lambda q:q.area); c=big.representative_point(); rings=[np.round(np.asarray(q.exterior.coords)[:-1]*10).astype(int).ravel().tolist() for q in sh.get_parts(S) if q.geom_type=='Polygon' and q.area>15]
        o,b=text(a); o.update(FIX.get(p['id'],{})); nm=re.sub(r'\s+',' ',o.pop('name',None) or a['dcp-projectname']).strip(); nm=re.sub(r'\s*\((?:HPD )?E?ULURP\)|^SD SS ','',nm).replace("'",'’')
        D=re.findall(r'([A-Z])(\d\d)',a.get('dcp-validatedcommunitydistricts') or ''); out.append(dict(id=p['id'],n=nm,s=st,x=round(c.x,1),y=round(c.y,1),area=int(S.area),a=[BIG[k] for k in act],cd=[x+y for x,y in D],r=rings,cert=(a.get('dcp-certifiedreferred') or '')[:10],**({'cb':cb} if cb else {}),**({'bp':bp} if bp else {}),**({'next':min(nxt)} if nxt else {}),**{k:v for k,v in o.items() if v})); C[STEP[st]]+=1
        if 'show' in sys.argv: print(p['id'],'|',nm,'|',STEP[st],'|',{k:v for k,v in out[-1].items() if k in('was','now','fl','du','sf','next','cb','bp','cd')},'\n     ',b[:420])
    assert len(out)>30,'too few'; out.sort(key=lambda o:-(o['s']*1e9+o['area'])); open('site/review.bin','wb').write(gzip.compress(json.dumps(dict(read=today,steps=STEP,p=out),separators=(',',':')).encode(),9,mtime=0)); print(len(out),dict(C),os.path.getsize('site/review.bin')//1024,'KB')
if __name__=='__main__': main()
