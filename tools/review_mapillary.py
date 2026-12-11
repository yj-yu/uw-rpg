#!/usr/bin/env python3
"""Select geographically distributed Mapillary references for human/AI review."""
import argparse, hashlib, json, math, os
from pathlib import Path
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from http.client import HTTPException
from collections import defaultdict

# Directly reused with maintainer authorization from yj-yu/gwanak-rpg,
# tools/mapillary_evidence.py, blob deeed76b70fd620705b3e7137da318d110e08d56.
# Only the Seattle world schema, search radii and review artifact are adapted.
def distance_segment(x, z, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]
    f = max(0, min(1, ((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz or 1)))
    return math.hypot(x-a[0]-f*dx,z-a[1]-f*dz)


def sequence_id(value):
    """Normalize Graph API string/object sequence references; unknown stays unknown."""
    if isinstance(value, dict):
        value = value.get("id")
    return value.strip() if isinstance(value, str) and value.strip() else None


def captured_ms(value):
    # Mapillary timestamps are Unix milliseconds. Unknown dates must not
    # outrank known dates when geometric scores are comparable.
    if type(value) in (int, float) and math.isfinite(value) and value > 0:
        return int(value)
    return None


def finite_number(value):
    return type(value) in (int, float) and math.isfinite(value)


def image_coordinates(row):
    # Optional computed metadata may be missing or invalid; fall back to the
    # original GeoJSON point rather than ranking a malformed position.
    for key in ("computed_geometry", "geometry"):
        geom = row.get(key)
        if not isinstance(geom, dict) or geom.get("type", "Point") != "Point":
            continue
        coords = geom.get("coordinates")
        if (isinstance(coords, (list, tuple)) and len(coords) == 2
                and all(finite_number(v) for v in coords)
                and -180 <= coords[0] <= 180 and -90 <= coords[1] <= 90):
            return coords
    return None


def select_candidates(candidates):
    # Preserve geometry as the primary criterion; prefer recent imagery
    # within a 5-point geometry-score band, with deterministic tie breaks.
    ordered = sorted(candidates, key=lambda v: (
        math.floor(v["score"] / 5), -(captured_ms(v.get("captured_at")) or 0),
        v["score"], v["id"]))
    selected, counts, seen = [], {}, set()
    for v in ordered:
        if v["id"] in seen:
            continue
        key = ("sequence", sequence_id(v.get("sequence"))) if sequence_id(v.get("sequence")) else ("image", v["id"])
        if counts.get(key, 0) >= 3:
            continue
        selected.append(v)
        seen.add(v["id"])
        counts[key] = counts.get(key, 0) + 1
        if len(selected) >= 12:
            break
    return selected


def valid_image_id(ident):
    """Use the same positive ASCII ID rule as the SNU evidence importer."""
    return (isinstance(ident, str) and ident.isascii()
            and ident.isdigit() and bool(ident.strip("0")))


def index_images(images):
    """Keep the first usable observation per ID for both ranking and review.

    Duplicate snapshot rows must not attach a different GPS position or
    heading to a ranked candidate. Unusable observations cannot shadow a
    later valid one. This is not a claim of verified facade visibility.
    """
    indexed = {}
    for row in images:
        if not isinstance(row, dict):
            continue
        value = row.get("id")
        if type(value) not in (str, int):
            continue
        ident = str(value)
        if valid_image_id(ident) and ident not in indexed and image_coordinates(row) is not None:
            indexed[ident] = row
    return indexed


def pos(row, origin):
    c = image_coordinates(row)
    if c is None:
        return None
    return ((c[0]-origin[0])*111320*math.cos(math.radians(origin[1])),
            (origin[1]-c[1])*110574)


def camera_heading(row):
    heading = row.get("computed_compass_angle")
    if not finite_number(heading):
        heading = row.get("compass_angle")
    return heading % 360 if finite_number(heading) else None


def candidates(world, images):
    bins=defaultdict(list)
    for row in index_images(images).values():
        p=pos(row,world["origin"])
        if p is not None:
            bins[(math.floor(p[0]/100),math.floor(p[1]/100))].append((row,p))
    result=[]
    for b in world["buildings"]:
        ring=b["points"]
        if len(ring)<3: continue
        # Exclude the closing duplicate from the center/bearing calculation.
        vertices=ring[:-1] if ring[0]==ring[-1] else ring
        x=sum(p[0] for p in vertices)/len(vertices); z=sum(p[1] for p in vertices)/len(vertices)
        priority=b.get("landmark") or {}
        radius=260 if priority else 100
        # Search the expanded footprint, not just the centroid's cell.
        ix0=math.floor((min(p[0] for p in vertices)-radius)/100)
        ix1=math.floor((max(p[0] for p in vertices)+radius)/100)
        iz0=math.floor((min(p[1] for p in vertices)-radius)/100)
        iz1=math.floor((max(p[1] for p in vertices)+radius)/100)
        scored=[]
        for i in range(ix0,ix1+1):
            for j in range(iz0,iz1+1):
                for row,p in bins.get((i,j),[]):
                    d=math.hypot(x-p[0],z-p[1])
                    edge=min(distance_segment(*p,a,b) for a,b in zip(vertices,vertices[1:]+vertices[:1]))
                    if edge>radius or d<1: continue
                    heading=camera_heading(row)
                    bearing=math.degrees(math.atan2(x-p[0],p[1]-z))%360
                    err=abs((heading-bearing+180)%360-180) if heading is not None else None
                    pano=row.get("camera_type") in ("spherical","equirectangular")
                    if not pano and err is not None and err>100: continue
                    ident=str(row["id"])
                    scored.append({"id":ident,"distance_to_center_m":round(d,1),
                        "distance_to_footprint_m":round(edge,1),
                        "heading_error_deg":round(err,1) if err is not None else None,
                        "bearing_to_center_deg":round(bearing,1),
                        "sequence":sequence_id(row.get("sequence")),
                        "captured_at":captured_ms(row.get("captured_at")),
                        "score":round(edge+(0 if pano else err*.45 if err is not None else 30),1),
                        "url":"https://www.mapillary.com/app/?pKey="+ident})
        selected=select_candidates(scored)
        if selected:
            result.append({"osm_id":b["id"],"name":priority.get("name") or b.get("tags",{}).get("name"),"landmark":priority.get("key"),"center":[round(x,1),round(z,1)],"candidates":selected})
    return result


def with_live_landmarks(world, sites, manifest):
    """Use the same OSM relation identities and projection as systems/landmark-sites.js.

    The raw Overpass snapshot contains ways only; the game's rendered relation
    supplement and model manifest are separate. Never match by name or invent
    a footprint from a GLB center.
    """
    lon0, lat0 = world["origin"]
    scale = 111320 * math.cos(math.radians(lat0))
    buildings = {str(b["id"]): dict(b) for b in world["buildings"]}
    for site in sites["buildings"]:
        ident = str(site["id"])
        if ident in buildings:
            continue
        outer, *_ = site["rings"]
        buildings[ident] = {"id": site["id"], "tags": site["tags"],
                            "points": [[(lon-lon0)*scale, (lat0-lat)*110574]
                                       for lon, lat in outer]}
    # The older way-only snapshot labeled Allen Library and an adjacent
    # Northlake way as the two priority landmarks. The verified relation
    # supplements supersede those labels, not the underlying way geometry.
    for legacy, key, canonical in (("222831554", "suzzallo", "relation/2955450"),
                                    ("238213605", "ai2-northlake", "relation/16056550")):
        if canonical in buildings and legacy in buildings:
            if (buildings[legacy].get("landmark") or {}).get("key") == key:
                buildings[legacy].pop("landmark")
    for model in manifest["models"]:
        ident = str(model["osm_id"])
        if ident in buildings:
            building = buildings[ident]
            building["landmark"] = {**(building.get("landmark") or {}),
                                    "key": ident, "name": model["name"]}
    return {**world, "buildings": list(buildings.values())}


def review_selection(matches, limit):
    """Give each live landmark a first view before spending slots on repeats."""
    priority = sorted((b for b in matches if b.get("landmark")),
                      key=lambda b: str(b["landmark"]))
    selected, seen = [], set()
    # Reserve room for geographic coverage when the budget permits, while
    # retaining one opportunity per landmark and the existing six-view cap.
    budget = min(limit, max(len(priority), limit * 3 // 4))
    queues = [iter(b["candidates"][:6]) for b in priority]
    for _ in range(6):
        for q in queues:
            if len(selected) >= budget:
                break
            for c in q:
                ident = c["id"]
                if ident not in seen:
                    seen.add(ident)
                    selected.append(ident)
                    break
    buckets = defaultdict(list)
    for b in sorted(matches, key=lambda b: (bool(b.get("landmark")), not bool(b["name"]))):
        x, z = b["center"]
        buckets[(math.floor(x/300), math.floor(z/300))].extend(c["id"] for c in b["candidates"])
    while buckets and len(selected) < limit:
        for k in list(buckets):
            q = buckets[k]
            while q and q[0] in seen:
                q.pop(0)
            if not q:
                del buckets[k]
                continue
            ident = q.pop(0)
            seen.add(ident)
            selected.append(ident)
            if len(selected) >= limit:
                break
    return selected


def fetch_metadata(ident,token):
    # Apply the upstream SNU query response identity check (see provenance
    # above) to the detail endpoint before associating a JPEG with GPS data.
    if not valid_image_id(ident):
        raise ValueError("invalid image ID")
    q=urlencode({"fields":"id,creator,thumb_1024_url,captured_at,camera_type"})
    req=Request("https://graph.mapillary.com/"+ident+"?"+q,headers={"Authorization":"OAuth "+token})
    with urlopen(req,timeout=20) as f:
        metadata=json.load(f)
    value=metadata.get("id") if isinstance(metadata, dict) else None
    if (not isinstance(metadata, dict) or "error" in metadata
            or type(value) not in (str, int) or str(value)!=ident):
        raise ValueError("Mapillary detail identity mismatch")
    return metadata


def creator_username(metadata):
    creator=metadata.get("creator")
    name=creator.get("username") if isinstance(creator, dict) else None
    return name.strip() if isinstance(name, str) and name.strip() else None

def verify_world_snapshot(world_bytes, inventory):
    """Require the exact Seattle world snapshot used by the evidence importer."""
    digest = hashlib.sha256(world_bytes).hexdigest()
    if not isinstance(inventory, dict) or inventory.get("world_sha256") != digest:
        raise ValueError("Mapillary evidence world snapshot mismatch; recollect against the current world")
    if not isinstance(inventory.get("images"), list):
        raise ValueError("Mapillary evidence missing image list")
    return digest


def jpeg_sha256(data):
    """Reject incomplete JPEG framing and fingerprint the exact review bytes.

    This is not a JPEG decoder or proof that the target facade is visible.
    """
    if (len(data) > 8 * 1024 * 1024 or len(data) < 6
            or not data.startswith(b"\xff\xd8\xff")
            or not data.endswith(b"\xff\xd9")):
        raise ValueError("invalid or incomplete JPEG")
    return hashlib.sha256(data).hexdigest()


def main():
    p=argparse.ArgumentParser();p.add_argument("--limit",type=int,default=24);a=p.parse_args()
    if not 1<=a.limit<=60: p.error("limit must be 1..60")
    root=Path("evidence");root.mkdir(exist_ok=True)
    # The importer already ports SNU's pinned SHA-256 provenance. Enforce
    # it before ranking, writing reports, or contacting the detail endpoint.
    world_bytes = Path("data/world.json").read_bytes()
    inventory = json.loads((root/"mapillary.json").read_text())
    world_sha256 = verify_world_snapshot(world_bytes, inventory)
    sites_bytes = Path("data/landmark-sites.json").read_bytes()
    manifest_bytes = Path("assets/buildings/campus/landmarks.json").read_bytes()
    provenance = {"world_sha256": world_sha256,
                  "landmark_sites_sha256": hashlib.sha256(sites_bytes).hexdigest(),
                  "landmark_manifest_sha256": hashlib.sha256(manifest_bytes).hexdigest()}
    world=with_live_landmarks(json.loads(world_bytes), json.loads(sites_bytes),
                              json.loads(manifest_bytes))
    images=inventory["images"]
    image_by_id=index_images(images)
    matches=candidates(world,image_by_id.values())
    (root/"building-candidates.json").write_text(json.dumps({"note":"Unreviewed geometric candidates; not verified facade visibility.","source":provenance,"buildings":matches},ensure_ascii=False))
    print("Buildings with nearby photo candidates:",len(matches))
    selected=review_selection(matches,a.limit)
    nearby=defaultdict(list)
    for building in matches:
        for c in building["candidates"]:
            nearby[c["id"]].append({"osm_id":building["osm_id"],"name":building.get("name"),"landmark":building.get("landmark"),"distance_m":c["distance_to_center_m"],"distance_to_footprint_m":c["distance_to_footprint_m"],"heading_error_deg":c["heading_error_deg"],"bearing_to_center_deg":c["bearing_to_center_deg"]})
    token=os.environ.get("MAPILLARY_TOKEN","").strip() or os.environ.get("MAPILLARY_ACCESS_TOKEN","").strip()
    if not token: raise SystemExit("Mapillary secret unavailable")
    photos=root/"photos";photos.mkdir(exist_ok=True);report=[]
    for ident in selected:
        source=image_by_id.get(ident,{})
        point=image_coordinates(source)
        item={"id":ident,"url":"https://www.mapillary.com/app/?pKey="+ident,"license":"CC BY-SA 4.0","license_url":"https://creativecommons.org/licenses/by-sa/4.0/","review":"unreviewed","location":point,"heading":camera_heading(source),"camera_type":source.get("camera_type"),"captured_at":source.get("captured_at"),"nearby_buildings":sorted(nearby.get(ident,[]),key=lambda b:(not bool(b["landmark"]),b["distance_to_footprint_m"]))[:8]}
        item["source"] = provenance
        try:
            m=fetch_metadata(ident,token)
            item["creator"]=creator_username(m)
            item["captured_at"]=captured_ms(item.get("captured_at")) or captured_ms(m.get("captured_at"))
            url=m.get("thumb_1024_url")
            if not isinstance(url, str) or urlparse(url).scheme!="https":
                item["status"]="thumbnail unavailable"
            elif not item["creator"]:
                item["status"]="creator attribution unavailable"
            else:
                with urlopen(Request(url,headers={"User-Agent":"UW-RPG evidence review"}),timeout=25) as f:
                    data=f.read(8*1024*1024+1)
                digest = jpeg_sha256(data)
                (photos/(ident+".jpg")).write_bytes(data)
                item["sha256"] = digest
                item["bytes"] = len(data)
                item["status"]="downloaded";item["file"]="photos/"+ident+".jpg"
        except HTTPError as e: item["status"]="HTTP "+str(e.code)
        except (URLError,TimeoutError,ValueError,OSError,HTTPException): item["status"]="download or format error"
        report.append(item)
    (root/"photo-review.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
    n=sum(x["status"]=="downloaded" for x in report)
    print("Review JPEGs downloaded:",n,"/",len(report))
    print("Images are evidence only; no automatic geometry or texture changes.")
if __name__=="__main__":main()
