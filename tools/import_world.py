#!/usr/bin/env python3
"""Import OSM geometry and inventory Mapillary street-photo evidence."""
import argparse, json, math, os
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from urllib.error import HTTPError, URLError

# Initial rectangular coverage, not an official district boundary.
BOUNDS=(47.647, -122.330, 47.669, -122.291)
ORIGIN=(-122.308,47.655)
def request(url, data=None, headers=None):
    try:
        with urlopen(Request(url,data=data,headers={"User-Agent":"UW-RPG-map-import/1.0", **(headers or {})}),timeout=210) as f:
            return json.load(f)
    except HTTPError as e:
        raise SystemExit("Provider HTTP "+str(e.code)) from None
    except URLError:
        raise SystemExit("Provider network error") from None

def xy(lon,lat):
    return [round((lon-ORIGIN[0])*111320*math.cos(math.radians(ORIGIN[1])),2),round((ORIGIN[1]-lat)*110574,2)]

def write(path,obj):
    p=Path(path); p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(json.dumps(obj,ensure_ascii=False,separators=(",",":"))+"\n")

def osm(output):
    bbox=",".join(map(str,BOUNDS))
    endpoints=("https://overpass.kumi.systems/api/interpreter","https://overpass-api.de/api/interpreter","https://overpass.private.coffee/api/interpreter")
    def run_query(q,required=False):
        for endpoint in endpoints:
            try:
                candidate=request(endpoint,urlencode({"data":q}).encode(),{"Content-Type":"application/x-www-form-urlencoded"})
                if not candidate.get("remark") and candidate.get("elements") is not None and (candidate.get("elements") or not required):return candidate.get("elements",[])
                print("Overpass returned a remark; trying another mirror")
            except (SystemExit,TimeoutError) as exc:print("Overpass mirror failed:",exc)
        if required:raise SystemExit("All Overpass mirrors failed for required map geometry")
        print("Optional OSM layer unavailable; continuing without it")
        return []
    core=f'[out:json][timeout:120];(way["highway"]({bbox});way["building"]({bbox}););out tags geom;'
    land=f'[out:json][timeout:90];(way["landuse"]({bbox});way["natural"]({bbox});way["leisure"]({bbox});way["water"]({bbox}););out tags geom;'
    vegetation=f'[out:json][timeout:90];(node["natural"="tree"]({bbox});way["natural"="tree_row"]({bbox}););out tags geom;'
    water=f'[out:json][timeout:90];way["waterway"]({bbox});out tags geom;'
    roads=[];buildings=[];areas=[];trees=[];tree_rows=[];waterways=[]
    def parse_ways(elements,layer):
        for e in elements:
            tags=e.get("tags",{});geo=e.get("geometry",[])
            points=[xy(p["lon"],p["lat"]) for p in geo]
            if len(points)<2:continue
            item={"id":e["id"],"points":points,"tags":tags}
            if layer=="core":
                if "highway" in tags:roads.append(item)
                if "building" in tags and len(points)>=4 and points[0]==points[-1]:buildings.append(item)
            elif layer=="land":
                if len(points)>=4 and points[0]==points[-1] and "building" not in tags and tags.get("natural") not in {"tree","tree_row","coastline"}:areas.append(item)
            elif layer=="vegetation" and tags.get("natural")=="tree_row":tree_rows.append(item)
            elif layer=="water" and tags.get("waterway") in {"river","stream","canal","ditch"}:waterways.append(item)
    parse_ways(run_query(core,True),"core")
    parse_ways(run_query(land),"land")
    vegetation_elements=run_query(vegetation)
    for e in vegetation_elements:
        tags=e.get("tags",{})
        if e.get("type")=="node" and tags.get("natural")=="tree" and "lon" in e and "lat" in e:
            trees.append({"id":e["id"],"point":xy(e["lon"],e["lat"]),"tags":tags})
    parse_ways(vegetation_elements,"vegetation")
    parse_ways(run_query(water),"water")
    if not roads or not buildings:raise SystemExit("Empty OSM core layer")
    write(output,{"origin":ORIGIN,"bounds":BOUNDS,"roads":roads,"buildings":buildings,"areas":areas,"trees":trees,"treeRows":tree_rows,"waterways":waterways,"attribution":"© OpenStreetMap contributors, ODbL","source":"https://www.openstreetmap.org/copyright"})
    print(f"Imported {len(roads)} roads, {len(buildings)} buildings, {len(areas)} landcover polygons, {len(trees)} mapped trees, {len(tree_rows)} tree rows and {len(waterways)} mapped waterways")

def evidence(map_path,output,max_queries):
    token=os.environ.get("MAPILLARY_TOKEN","").strip() or os.environ.get("MAPILLARY_ACCESS_TOKEN","").strip()
    if not token or any(c.isspace() or ord(c)<33 or ord(c)>126 for c in token):
        raise SystemExit("Missing or malformed Mapillary secret (MAPILLARY_TOKEN or MAPILLARY_ACCESS_TOKEN)")
    world=json.loads(Path(map_path).read_text())
    samples={}
    for road in world["roads"]:
        if road["tags"].get("highway") not in {"primary","secondary","tertiary","residential","service","footway","pedestrian","cycleway","unclassified"}: continue
        for a,b in zip(road["points"],road["points"][1:]):
            n=max(1,math.ceil(math.dist(a,b)/60))
            for i in range(n+1):
                x,z=[a[j]+(b[j]-a[j])*i/n for j in range(2)]
                samples.setdefault((round(x/80),round(z/80)),(x,z))
    # Guarantee dedicated photo searches around the two priority landmarks.
    priority=[]
    targets=[('Suzzallo Library',-122.3081,47.6557),('Ai2 Northlake Commons',-122.325460,47.654030)]
    for name,lon,lat in targets:
        cx,cz=xy(lon,lat)
        offsets=[(0,0),(55,0),(-55,0),(0,55),(0,-55)]
        for ox,oz in offsets:priority.append((cx+ox,cz+oz))
    ordered=sorted(samples.values(),key=lambda p:(p[0],p[1]))
    if not ordered: raise SystemExit("No road samples")
    selected=[];seen=set()
    for p in priority:
        k=(round(p[0]/40),round(p[1]/40))
        if k not in seen and len(selected)<max_queries:seen.add(k);selected.append(p)
    remaining=[p for p in ordered if (round(p[0]/40),round(p[1]/40)) not in seen]
    count=min(max(0,max_queries-len(selected)),len(remaining))
    if count:selected.extend(remaining[i*len(remaining)//count] for i in range(count))
    print('Priority photo query points:',len(priority),'selected:',min(len(priority),len(selected)))
    images={}
    for x,z in selected:
        lon=ORIGIN[0]+x/(111320*math.cos(math.radians(ORIGIN[1])))
        lat=ORIGIN[1]-z/110574
        params=urlencode({"bbox":f"{lon-.00065},{lat-.00045},{lon+.00065},{lat+.00045}","limit":100,"fields":"id,computed_geometry,geometry,computed_compass_angle,compass_angle,captured_at,camera_type,sequence"})
        raw=request("https://graph.mapillary.com/images?"+params,headers={"Authorization":"OAuth "+token})
        if "data" not in raw: raise SystemExit("Missing Mapillary data")
        for row in raw["data"]:
            ident=str(row.get("id",""))
            if ident.isdigit():
                images[ident]={**row,"url":"https://www.mapillary.com/app/?pKey="+ident,"review":"unreviewed"}
    write(output,{"provider":"Mapillary","query_count":len(selected),"images":list(images.values()),"note":"Photo references only; verify visibility and image licensing before use."})
    print(f"Collected {len(images)} image references")
if __name__=="__main__":
    p=argparse.ArgumentParser(); p.add_argument("mode",choices=["osm","mapillary"]); p.add_argument("--map",default="data/world.json"); p.add_argument("--output"); p.add_argument("--max-queries",type=int,default=30); a=p.parse_args()
    if not 1<=a.max_queries<=100: p.error("max-queries must be 1..100")
    if a.mode=="osm": osm(a.output or a.map)
    else: evidence(a.map,a.output or "evidence/mapillary.json",a.max_queries)
