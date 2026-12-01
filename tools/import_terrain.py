#!/usr/bin/env python3
"""Generate Seattle DEM and hydrography for the existing game coordinate system."""
import json, math, io, functools
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from PIL import Image
from shapely.geometry import shape, box

ROOT=Path(__file__).resolve().parents[1]
BASE='https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer'
def get(url):
    with urlopen(Request(url,headers={'User-Agent':'UW-RPG terrain import/1.0'}),timeout=60) as r:return r.read()
def query(url,params):return json.loads(get(url+'?'+urlencode(params)))
world=json.loads((ROOT/'data/world.json').read_text())
lon0,lat0=world['origin']; south,west,north,east=world['bounds']
scale=111320*math.cos(math.radians(lat0))
def xy(lon,lat):return ((lon-lon0)*scale,(lat0-lat)*110574)
xmin,zmin=xy(west,north);xmax,zmax=xy(east,south)
# Sample on a regular local grid, roughly 10 metres apart.
nx=math.ceil((xmax-xmin)/10)+1;nz=math.ceil((zmax-zmin)/10)+1
dx=(xmax-xmin)/(nx-1);dz=(zmax-zmin)/(nz-1);zoom=15;size=256*2**zoom
@functools.lru_cache(maxsize=64)
def tile(x,y):
    return Image.open(io.BytesIO(get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{x}/{y}.png'))).convert('RGB')
def pixel(x,y):
    r,g,b=tile(x//256,y//256).getpixel((x%256,y%256));return r*256+g+b/256-32768
def dem(lon,lat):
    u=(lon+180)/360*size-.5;v=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*size-.5
    i,j=math.floor(u),math.floor(v);a,b=u-i,v-j
    return (pixel(i,j)*(1-a)+pixel(i+1,j)*a)*(1-b)+(pixel(i,j+1)*(1-a)+pixel(i+1,j+1)*a)*b
heights=[round(dem(lon0+(xmin+i*dx)/scale,lat0-(zmin+j*dz)/110574),2) for j in range(nz) for i in range(nx)]
assert max(heights)-min(heights)>15 and all(-200<h<300 for h in heights),'Invalid terrain'
layers=query(BASE,{'f':'json'})['layers']
candidates=[l for l in layers if 'waterbody' in l['name'].lower().replace(' ','') or l['name'].lower().replace(' ','')=='nhdarea']
# Pick the most detailed queryable waterbody layer and area layer.
water=[]
for family in ('waterbody','area'):
    ls=[l for l in candidates if family in l['name'].lower().replace(' ','')]
    ls.sort(key=lambda l: (l.get('minScale') or 0,l['id']))
    for layer in ls:
        meta=query(BASE+'/'+str(layer['id']),{'f':'json'})
        if meta.get('geometryType')!='esriGeometryPolygon':continue
        result=query(BASE+'/'+str(layer['id'])+'/query',{'f':'geojson','where':'1=1','geometry':f'{west},{south},{east},{north}','geometryType':'esriGeometryEnvelope','inSR':4326,'outSR':4326,'spatialRel':'esriSpatialRelIntersects','outFields':'*','returnGeometry':'true'})
        if 'features' not in result:continue
        for f in result['features']:
            if not f.get('geometry'):continue
            g=shape(f['geometry']).buffer(0).intersection(box(west,south,east,north)).simplify(.000008,preserve_topology=True)
            props={k.lower():v for k,v in f.get('properties',{}).items()}
            # Exclude wetlands and other non-open-water categories.
            code=str(props.get('ftype') or props.get('fcode') or '')
            if code.startswith(('466','361','336')):continue
            for p in ([g] if g.geom_type=='Polygon' else getattr(g,'geoms',[])):
                if p.geom_type!='Polygon' or p.area<1e-10:continue
                ring=lambda pts:[[round(a,2),round(b,2)] for a,b in (xy(*q[:2]) for q in pts)]
                water.append({'name':props.get('gnis_name') or props.get('gnisname') or '','outer':ring(p.exterior.coords),'holes':[ring(h.coords) for h in p.interiors]})
        break
assert water,'No hydrography polygons returned'
out={'origin':world['origin'],'bounds':world['bounds'],'grid':{'x':xmin,'z':zmin,'dx':dx,'dz':dz,'nx':nx,'nz':nz,'heights':heights},'water':water,'waterLevel':5.4,'sources':['Mapzen / AWS Terrain Tiles (Terrarium zoom 15)','USGS National Hydrography Dataset','USGS SIR 2026-5050: typical managed water surface 5.1–5.7 m NAVD88; midpoint used for illustration; DEM datum may differ']}
p=ROOT/'data/terrain.json';p.write_text(json.dumps(out,separators=(',',':'))+'\n')
print('DEM',nx,nz,'range',min(heights),max(heights),'water polygons',len(water))
