"""Match an exact Northlake Commons OSM feature to the local game's footprint.
No nearest-building guesses: named/addressed way or contained named/address node only.
Run against the public OSM extract in CI, write a review copy and evidence.
"""
import json, math, re
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from city_footprint import resolve as resolve_city
import subprocess, sys
ROOT=Path(__file__).resolve().parents[2]
subprocess.run([sys.executable, str(Path(__file__).with_name('test_city_footprint.py'))], check=True)
world=json.loads((ROOT/'data/world.json').read_text())
south,west,north,east=world['bounds']; lon0,lat0=world['origin']
def xy(lon,lat):return [round((lon-lon0)*111320*math.cos(math.radians(lat0)),2),round((lat0-lat)*110574,2)]
def match(tags):
    return bool(re.search(r'\bnorthlake commons\b', ' '.join(str(tags.get(k,'')) for k in ('name','name:en','official_name')),re.I)) or str(tags.get('addr:housenumber',''))=='3800' and bool(re.fullmatch(r'Latona (Ave|Avenue)(\.?\s+(NE|Northeast))?\.?',tags.get('addr:street',''),re.I))
def inside(p,ring):
    x,z=p;hit=False
    for a,b in zip(ring,ring[1:]+ring[:1]):
        if (a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]:hit=not hit
    return hit
local=[b for b in world['buildings'] if match(b.get('tags',{}))]
source='existing OSM world'
city_evidence={}
if len(local)!=1:
    try:
        b,city_evidence=resolve_city(world,xy)
        local=[b];source='Seattle exact active MAF address + independent 2023 outline overlap with existing OSM way'
    except Exception as e:
        print('City evidence unavailable:',type(e).__name__,str(e) if isinstance(e,ValueError) else '')
if len(local)!=1:
    bbox=','.join(map(str,world['bounds']))
    query=f'[out:json][timeout:40];(nwr["name"~"Northlake Commons",i]({bbox});nwr["addr:housenumber"="3800"]["addr:street"~"Latona",i]({bbox}););out tags geom;'
    raw=None
    for url in ('https://overpass.kumi.systems/api/interpreter','https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter'):
        try:
            req=Request(url,data=urlencode({'data':query}).encode(),headers={'User-Agent':'UW-RPG Northlake footprint review/1.0'})
            with urlopen(req,timeout=55) as r:raw=json.load(r)
            if not raw.get('remark'):break
        except Exception as e:print('Overpass query failed:',type(e).__name__)
    if not raw or raw.get('remark'):raise SystemExit('No verified live OSM response; leave geography unchanged')
    found=[]
    byid={b['id']:b for b in world['buildings']}
    for e in raw.get('elements',[]):
        if not match(e.get('tags',{})):continue
        if e['type']=='way' and e.get('tags',{}).get('building') and e['id'] in byid:found.append(byid[e['id']])
        if e['type']=='node' and 'lon' in e and 'lat' in e:
            hits=[b for b in world['buildings'] if inside(xy(e['lon'],e['lat']),b['points'])]
            if len(hits)==1:found.extend(hits)
    local=list({b['id']:b for b in found}.values());source='live OSM exact name/address; same way ID or unique polygon containing address node'
if len(local)!=1:raise SystemExit(f'Expected one verified existing OSM footprint, got {len(local)}; refusing substitute building')
b=local[0]
evidence={'osmWayId':b['id'],'source':source,'address':'3800 Latona Ave NE, Seattle, WA','originalTags':b['tags'],'points':b['points'],'origin':world['origin'],**city_evidence}
out=ROOT/'review-screenshots';out.mkdir(exist_ok=True)
(out/'northlake-footprint.json').write_text(json.dumps(evidence,indent=2)+'\n')
# Only persist the verified ID; never mutate world geometry or tags.
(ROOT/'districts/ai2/verified-footprint.mjs').write_text('// Verified by exact-address OSM review.\nexport const verifiedWayId = '+str(int(b['id']))+';\n')
print('Verified OSM way:',b['id'],'vertices:',len(b['points']),source)
