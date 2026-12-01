"""Exact Seattle MAF address + 2023 outline corroboration for an existing OSM way.
City data is evidence only; do not replace OSM polygons or export city geometry.
Sources: https://catalog.data.gov/dataset/active-addresses-maf
https://catalog.data.gov/dataset/building-outlines-2023 (City of Seattle / Eagleview).
"""
import json, math
from urllib.parse import urlencode
from urllib.request import Request, urlopen

BASE = 'https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/'
MAF = BASE + 'Active_Addresses_%28MAF%29NEW/FeatureServer/0/query'
OUTLINES = BASE + 'Building_Outlines_2023/FeatureServer/0/query'
ADDRESSES = ('3800 LATONA AVE NE', '3800 LATONA AVENUE NE')

def request(url, params):
    req = Request(url + '?' + urlencode(dict(params, f='json', outSR=4326)),
                  headers={'User-Agent': 'UW-RPG Northlake footprint review/1.1'})
    with urlopen(req, timeout=25) as response:
        result = json.load(response)
    if result.get('error') or result.get('exceededTransferLimit'):
        raise ValueError('Incomplete city GIS response')
    sr = result.get('spatialReference', {})
    if sr.get('latestWkid', sr.get('wkid')) != 4326:
        raise ValueError('Expected WGS84 city GIS geometry')
    return result.get('features', [])

def inside(point, ring):
    x, z = point
    hit = False
    for a, b in zip(ring, ring[1:] + ring[:1]):
        if (a[1] > z) != (b[1] > z) and x < (b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]:
            hit = not hit
    return hit

def contains(point, rings):
    return sum(inside(point, ring) for ring in rings) % 2 == 1

def bounds(rings):
    return (min(p[0] for ring in rings for p in ring),
            min(p[1] for ring in rings for p in ring),
            max(p[0] for ring in rings for p in ring),
            max(p[1] for ring in rings for p in ring))

def overlap(a, b):
    """Deterministic midpoint-grid IoU estimate, NOT a surveyed geometry change."""
    ax, az, bx, bz = bounds(a)
    cx, cz, dx, dz = bounds(b)
    x0, z0, x1, z1 = min(ax,cx), min(az,cz), max(bx,dx), max(bz,dz)
    if x1 <= x0 or z1 <= z0 or x1-x0 > 300 or z1-z0 > 300:
        return 0
    n = max(24, min(180, math.ceil(max(x1-x0, z1-z0))))
    both = either = 0
    for i in range(n):
        for j in range(n):
            p = (x0+(i+.5)*(x1-x0)/n, z0+(j+.5)*(z1-z0)/n)
            u, v = contains(p,a), contains(p,b)
            both += u and v
            either += u or v
    return both/either if either else 0

def choose(world, point, outlines):
    # No nearest-building heuristic: the exact point must be inside both polygons.
    city = [(oid, rings) for oid,rings in outlines if contains(point,rings)]
    if len(city) != 1:
        raise ValueError('City outline missing or ambiguous at exact address')
    oid, rings = city[0]
    hits = [b for b in world['buildings'] if contains(point,[b['points']])]
    if len(hits) != 1:
        raise ValueError('OSM footprint missing or ambiguous at exact address')
    building = hits[0]
    score = overlap([building['points']],rings)
    if score < .85:
        raise ValueError('City and existing OSM footprints disagree')
    return building, {'cityOutlineObjectId':oid,'sampledFootprintIoU':round(score,4)}

def resolve(world, xy, get=request):
    rows = get(MAF, {'where':"UPPER(MAF_ADDRESS) IN ('3800 LATONA AVE NE','3800 LATONA AVENUE NE')",
                     'outFields':'MAF_ADDRESS,MAF_ID','returnGeometry':'true'})
    points = []
    for row in rows:
        a, g = row.get('attributes', {}), row.get('geometry', {})
        if str(a.get('MAF_ADDRESS','')).strip().upper() not in ADDRESSES:
            continue
        lon, lat = g.get('x'), g.get('y')
        if not all(isinstance(v,(int,float)) and math.isfinite(v) for v in (lon,lat)):
            continue
        south, west, north, east = world['bounds']
        if west <= lon <= east and south <= lat <= north:
            points.append((lon,lat,a.get('MAF_ID')))
    if not points:
        raise ValueError('Exact active city address missing inside map')
    results = []
    for lon,lat,mid in points:
        rows = get(OUTLINES, {'where':'1=1','geometry':json.dumps({'x':lon,'y':lat,'spatialReference':{'wkid':4326}}),
                            'geometryType':'esriGeometryPoint','inSR':4326,
                            'spatialRel':'esriSpatialRelIntersects','outFields':'OBJECTID','returnGeometry':'true'})
        outlines = []
        for row in rows:
            oid = row.get('attributes',{}).get('OBJECTID')
            rings = row.get('geometry',{}).get('rings',[])
            if oid is None or not rings or any(len(r)<4 for r in rings):
                continue
            projected = [[xy(p[0],p[1]) for p in ring] for ring in rings]
            outlines.append((oid,projected))
        building,evidence = choose(world,xy(lon,lat),outlines)
        results.append((building,dict(evidence,cityMafId=mid)))
    if len({str(b['id']) for b,_ in results}) != 1:
        raise ValueError('Multiple address records disagree on OSM building')
    building = results[0][0]
    return building, {'cityAddressSource':MAF,'cityOutlineSource':OUTLINES,
                      'cityMatches':[e for _,e in results]}
