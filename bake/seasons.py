"""How each kind of street and park tree looks through the year: the typical days it leafs out, blooms, turns and drops, and its fall color. Writes site/seasons.js.
Species come from the Parks Department's inventory. The dates are typical for New York City, set from general guidance (NYC Parks and Central Park Conservancy foliage notes), not observed tree by tree. Trees the laser found but nobody has inventoried get a mixed set."""
import numpy as np, re, json
# name, leaf-out day, half-dropped day, bloom start, bloom end, fall color, bloom color, words that identify it
K=[('Mixed',114,318,0,0,'#b9822f','#ffffff',None),
 ('Planetree',119,325,0,0,'#a88a4a','#ffffff','planetree|sycamore$'),
 ('Honeylocust',124,307,0,0,'#e0b83a','#ffffff','honeylocust'),
 ('Red oaks',118,330,0,0,'#a4532f','#ffffff','pin oak|red oak|scarlet|shingle|willow oak|sawtooth|black oak|shumard|^oak$'),
 ('Callery pear',102,331,89,103,'#96393a','#f3f1ea','callery'),
 ('Elm and zelkova',111,317,0,0,'#c58a35','#ffffff','zelkova|elm|hackberry|hornbeam|hophornbeam|rubber'),
 ('Linden',114,311,0,0,'#d2b345','#ffffff','linden|basswood'),
 ('Yellow maples and birch',112,317,0,0,'#e0b030','#ffffff','norway maple|hedge maple|sycamore maple|silver maple|^maple$|birch|tulip|katsura|cottonwood|poplar|willow$|mulberry|heaven|boxelder|miyabe|aspen|hickory|osage|cucumber|princess|corktree'),
 ('Flowering cherry',110,311,98,116,'#cf7a35','#f2b9cb','cherry'),
 ('Ginkgo',112,321,0,0,'#f0c62c','#ffffff','maidenhair|ginkgo'),
 ('Red maple and sweetgum',111,316,0,0,'#c1402c','#ffffff','red maple|sugar maple|japanese maple|amur maple|sweetgum|freeman|black ?gum|tupelo|ironwood|sassafras|shantung|trident|tatarian|paperbark|sumac'),
 ('White oaks',120,326,0,0,'#a8743d','#ffffff','white oak|bur oak|english oak|chestnut oak|overcup|heritage oak|beech|chestnut|hazelnut|buckeye'),
 ('Ash, locust and pagoda tree',127,302,0,0,'#c9b44b','#ffffff','ash$|locust|coffee|pagoda|maackia|walnut|goldenrain|yellowwood|catalpa'),
 ('Redbud',118,310,105,122,'#d6b341','#c268a8','redbud'),
 ('Small flowering trees',108,313,103,121,'#bf5b39','#f4e3e6','apple|hawthorn|serviceberry|dogwood|plum|magnolia|lilac|crab|pear'),
 ('Evergreens',-99,999,0,0,'#000000','#ffffff','pine|redcedar|arborvitae|spruce|holly|cypress leyland|cedar|sawara|fir$|hemlock|yew|juniper|southern magnolia|falsecypress'),
 ('Redwood and bald cypress',117,328,0,0,'#a8582c','#ffffff','dawn redwood|bald cypress|larch|pond cypress')]
n=np.load('work/trees.npz')['names']; order=[16,15,8,4,3,11,10,1,2,5,6,7,9,12,13,14]; C=[]
for s in n:
    s=re.sub(r"^'[^']*'\s*",'',str(s)).strip().lower(); C.append(next((i for i in order if s and re.search(K[i][7],s)),0))
sp=np.load('work/trees.npz')['sp']; con=np.load('work/trees.npz')['con']; c=np.array(C)[sp]; c[con&(c!=16)]=15
print({K[i][0]:int((c==i).sum()) for i in range(len(K))}); print('unsorted:',[str(n[i]) for i in range(1,255) if C[i]==0][:60])
open('site/seasons.js','w').write('// Written by bake/seasons.py. Which kind each species number belongs to, and each kind’s year: [leaves out, half dropped, bloom from, bloom to, fall color, bloom color].\n'
 +'export const KIND = '+json.dumps(C,separators=(',',':'))+';\nexport const YEAR_OF = '+json.dumps([[*k[1:7]] for k in K],separators=(',',':'))+';\nexport const KINDS = '+json.dumps([k[0] for k in K])+';\n'
 +'export const SPECIES = '+json.dumps(n.tolist(),separators=(',',':'))+';\n')
