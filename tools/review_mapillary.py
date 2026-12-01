#!/usr/bin/env python3
"""Select geographically distributed Mapillary references for human/AI review."""
import argparse, json, math, os
from pathlib import Path
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from collections import defaultdict

def pos(row, origin):
    g=row.get("computed_geometry") or row.get("geometry") or {}
    c=g.get("coordinates",[])
    if len(c)!=2 or not all(isinstance(v,(int,float)) and math.isfinite(v) for v in c): return None
    return ((c[0]-origin[0])*111320*math.cos(math.radians(origin[1])),(origin[1]-c[1])*110574)

def candidates(world, images):
    bins=defaultdict(list)
    for row in images:
        p=pos(row,world["origin"])
        if p and str(row.get("id","")).isdigit():
            bins[(math.floor(p[0]/100),math.floor(p[1]/100))].append((row,p))
    result=[]
    for b in world["buildings"]:
        ring=b["points"]
        if len(ring)<3: continue
        x=sum(p[0] for p in ring)/len(ring); z=sum(p[1] for p in ring)/len(ring)
        priority=b.get("landmark") or {}
        radius=260 if priority else 100
        ix,iz=math.floor(x/100),math.floor(z/100)
        reach=math.ceil(radius/100)
        scored=[]
        for i in range(ix-reach,ix+reach+1):
            for j in range(iz-reach,iz+reach+1):
                for row,p in bins.get((i,j),[]):
                    d=math.hypot(x-p[0],z-p[1])
                    if d>radius or d<1: continue
                    heading=row.get("computed_compass_angle")
                    bearing=math.degrees(math.atan2(x-p[0],p[1]-z))%360
                    err=abs((heading-bearing+180)%360-180) if isinstance(heading,(int,float)) else 45
                    pano=row.get("camera_type") in ("spherical","equirectangular")
                    if not pano and err>100: continue
                    scored.append((d+(0 if pano else err*.4),str(row["id"]),round(d,1)))
        if scored:
            result.append({"osm_id":b["id"],"name":priority.get("name") or b.get("tags",{}).get("name"),"landmark":priority.get("key"),"center":[round(x,1),round(z,1)],"candidates":[{"id":i,"distance_to_center_m":d,"url":"https://www.mapillary.com/app/?pKey="+i} for _,i,d in sorted(scored)[:8]]})
    return result

def fetch_metadata(ident,token):
    q=urlencode({"fields":"id,creator,thumb_1024_url,captured_at,camera_type"})
    req=Request("https://graph.mapillary.com/"+ident+"?"+q,headers={"Authorization":"OAuth "+token})
    with urlopen(req,timeout=20) as f: return json.load(f)

def main():
    p=argparse.ArgumentParser();p.add_argument("--limit",type=int,default=24);a=p.parse_args()
    if not 1<=a.limit<=60: p.error("limit must be 1..60")
    root=Path("evidence");root.mkdir(exist_ok=True)
    world=json.loads(Path("data/world.json").read_text())
    images=json.loads((root/"mapillary.json").read_text())["images"]
    image_by_id={str(row.get("id")):row for row in images}
    matches=candidates(world,images)
    (root/"building-candidates.json").write_text(json.dumps({"note":"Unreviewed geometric candidates; not verified facade visibility.","buildings":matches},ensure_ascii=False))
    print("Buildings with nearby photo candidates:",len(matches))
    # First reserve up to six directional street views for each named priority landmark.
    selected=[];seen=set()
    for b in sorted((b for b in matches if b.get("landmark")),key=lambda b:b["landmark"]):
        for c in b["candidates"][:6]:
            if c["id"] not in seen and len(selected)<a.limit:seen.add(c["id"]);selected.append(c["id"])
    # Fill remaining slots by geographic cell so the evidence covers the whole playable area.
    buckets=defaultdict(list)
    for b in sorted(matches,key=lambda b:not bool(b["name"])):
        x,z=b["center"];buckets[(math.floor(x/300),math.floor(z/300))].extend(c["id"] for c in b["candidates"])
    while buckets and len(selected)<a.limit:
        for k in list(buckets):
            q=buckets[k]
            while q and q[0] in seen:q.pop(0)
            if not q: del buckets[k];continue
            ident=q.pop(0);seen.add(ident);selected.append(ident)
            if len(selected)>=a.limit:break
    nearby=defaultdict(list)
    for building in matches:
        for c in building["candidates"]:
            nearby[c["id"]].append({"osm_id":building["osm_id"],"name":building.get("name"),"landmark":building.get("landmark"),"distance_m":c["distance_to_center_m"]})
    token=os.environ.get("MAPILLARY_TOKEN","").strip() or os.environ.get("MAPILLARY_ACCESS_TOKEN","").strip()
    if not token: raise SystemExit("Mapillary secret unavailable")
    photos=root/"photos";photos.mkdir(exist_ok=True);report=[]
    for ident in selected:
        source=image_by_id.get(ident,{})
        point=(source.get("computed_geometry") or source.get("geometry") or {}).get("coordinates")
        item={"id":ident,"url":"https://www.mapillary.com/app/?pKey="+ident,"license":"CC BY-SA 4.0","license_url":"https://creativecommons.org/licenses/by-sa/4.0/","review":"unreviewed","location":point,"heading":source.get("computed_compass_angle"),"camera_type":source.get("camera_type"),"captured_at":source.get("captured_at"),"nearby_buildings":nearby.get(ident,[])[:8]}
        try:
            m=fetch_metadata(ident,token)
            creator=m.get("creator") or {}
            item["creator"]=creator.get("username") if isinstance(creator,dict) else None
            item["captured_at"]=item.get("captured_at") or m.get("captured_at")
            url=m.get("thumb_1024_url")
            if not url or urlparse(url).scheme!="https":
                item["status"]="thumbnail unavailable"
            elif not item["creator"]:
                item["status"]="creator attribution unavailable"
            else:
                with urlopen(Request(url,headers={"User-Agent":"UW-RPG evidence review"}),timeout=25) as f:
                    data=f.read(8*1024*1024+1)
                if len(data)>8*1024*1024 or not data.startswith(b"\xff\xd8\xff"): raise ValueError("invalid JPEG")
                (photos/(ident+".jpg")).write_bytes(data)
                item["status"]="downloaded";item["file"]="photos/"+ident+".jpg"
        except HTTPError as e: item["status"]="HTTP "+str(e.code)
        except (URLError,TimeoutError,ValueError,OSError): item["status"]="download or format error"
        report.append(item)
    (root/"photo-review.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
    n=sum(x["status"]=="downloaded" for x in report)
    print("Review JPEGs downloaded:",n,"/",len(report))
    print("Images are evidence only; no automatic geometry or texture changes.")
if __name__=="__main__":main()
