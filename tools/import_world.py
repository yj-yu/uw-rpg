#!/usr/bin/env python3
"""Import OSM geometry and inventory Mapillary street-photo evidence."""
import argparse, hashlib, json, math, os
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from urllib.error import HTTPError, URLError
from http.client import HTTPException

# Initial rectangular coverage, not an official district boundary.
BOUNDS=(47.647, -122.330, 47.669, -122.291)
ORIGIN=(-122.308,47.655)
def request(url, data=None, headers=None):
    try:
        with urlopen(Request(url,data=data,headers={"User-Agent":"UW-RPG-map-import/1.0", **(headers or {})}),timeout=210) as f:
            return json.load(f)
    except HTTPError as e:
        raise SystemExit("Provider HTTP "+str(e.code)) from None
    except (URLError, OSError, HTTPException):
        # As in the upstream SNU/KAIST tools/fetch_osm.py download retry,
        # a transport failure while reading the body must allow failover.
        # IncompleteRead and connection resets can occur after HTTP 200.
        # Never include the raw exception: it may contain a credential or body.
        raise SystemExit("Provider network error") from None
    except (json.JSONDecodeError, UnicodeDecodeError):
        # A mirror can return an HTML error page with HTTP 200. Do not log
        # its body or request URL (Mapillary uses the same request helper).
        raise SystemExit("Provider returned invalid JSON") from None

def xy(lon,lat):
    return [round((lon-ORIGIN[0])*111320*math.cos(math.radians(ORIGIN[1])),2),round((ORIGIN[1]-lat)*110574,2)]

def write(path,obj):
    p=Path(path); p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(json.dumps(obj,ensure_ascii=False,separators=(",",":"))+"\n")

# SNU/KAIST tools/fetch_osm.py retry failed provider downloads before giving
# up (blobs 1b2a7d15eb18eac343fa25af91505d1a1992208b and
# 2a31dbd5b1c39243c168ff20d68bf0077d45e9ab). Keep UW's existing
# Overpass queries, mirrors and Seattle bounds; validate JSON before accepting.
OVERPASS_ENDPOINTS = ("https://overpass.kumi.systems/api/interpreter",
                      "https://overpass-api.de/api/interpreter",
                      "https://overpass.private.coffee/api/interpreter")


# Like the upstream KAIST build_campus.py node/way dictionaries
# (blob 29c06fb21ae0208cf1993948851c16927cdf867b), identify records
# by OSM type and id. Overpass already supplies full geometry; reject
# incomplete records at the mirror boundary rather than dropping features.
def valid_lonlat(point):
    return isinstance(point, dict) and all(
        type(point.get(key)) in (int, float) and -limit <= point[key] <= limit
        for key, limit in (("lon", 180), ("lat", 90))
    )


# Both upstream tools/build_campus.py constrain POI nodes to the campus
# bbox (SNU f1fb7e958aa456ca32654ac65bac639a36836540, KAIST
# 29c06fb21ae0208cf1993948851c16927cdf867b). Apply the invariant to UW's
# provider boundary. Keep complete ways crossing/enclosing the Seattle
# extent: envelope overlap is a conservative guard, not polygon clipping.
def intersects_world_bounds(points, bounds=BOUNDS):
    south, west, north, east = bounds
    return (min(p["lat"] for p in points) <= north
            and max(p["lat"] for p in points) >= south
            and min(p["lon"] for p in points) <= east
            and max(p["lon"] for p in points) >= west)


# Adapt the tag-based road/area classification in both upstream
# tools/build_campus.py (SNU f1fb7e958aa456ca32654ac65bac639a36836540,
# KAIST 29c06fb21ae0208cf1993948851c16927cdf867b) to validate the
# Seattle Overpass query response before accepting a mirror. Match the
# query selectors, not the narrower rendering filters: an unsupported
# waterway subtype, for example, is valid source data.
def matches_layer(kind, tags, layer):
    if layer in ("core", "core tile"):
        return kind == "way" and any(k in tags for k in ("highway", "building"))
    if layer == "landcover":
        return kind == "way" and any(k in tags for k in ("landuse", "natural", "leisure", "water"))
    if layer == "vegetation":
        return tags.get("natural") == ("tree" if kind == "node" else "tree_row")
    if layer == "waterways":
        return kind == "way" and "waterway" in tags
    return False


def checked_elements(elements, layer, *, bounds=BOUNDS):
    if not isinstance(elements, list):
        return None
    seen = {}
    for row in elements:
        if not isinstance(row, dict):
            return None
        kind, ident, tags = row.get("type"), row.get("id"), row.get("tags")
        if (kind not in ("node", "way") or (kind == "node" and layer != "vegetation")
                or type(ident) is not int or ident <= 0
                or not isinstance(tags, dict)
                or not all(isinstance(k, str) and isinstance(v, str) for k, v in tags.items())):
            return None
        if not matches_layer(kind, tags, layer):
            return None
        if kind == "node":
            if not valid_lonlat(row) or not intersects_world_bounds([row], bounds):
                return None
        else:
            geometry = row.get("geometry")
            if (not isinstance(geometry, list) or len(geometry) < 2
                    or not all(map(valid_lonlat, geometry))
                    or not intersects_world_bounds(geometry, bounds)):
                return None
        key = (kind, ident)
        if key in seen and seen[key] != row:
            return None
        seen[key] = row
    return list(seen.values())


def run_overpass_query(query, layer, require_nonempty=False, *, blocked=None, bounds=BOUNDS,
                       require_complete=False):
    # Keep the normal POST mirror sequence. Some gateways reject POST or
    # return an HTML error page; try the equivalent short, read-only GET
    # query only after POST failover is exhausted. Do not retry rate limits
    # or valid but incomplete responses through this transport fallback.
    # One import shares this set across the full query, tiles and optional
    # layers. A 429 is a provider signal, not a reason to send more requests.
    # A new import starts with a fresh set; no permanent mirror blacklist.
    if blocked is None:
        blocked = set()
    get_candidates = []
    encoded = urlencode({"data": query})

    def accepted(candidate):
        elements = checked_elements(candidate.get("elements"), layer, bounds=bounds) if isinstance(candidate, dict) else None
        if (isinstance(candidate, dict) and not candidate.get("remark")
                and elements is not None
                and (elements or not require_nonempty)
                and (not require_complete or core_complete(elements))):
            return elements
        return None

    for endpoint in OVERPASS_ENDPOINTS:
        if endpoint in blocked:
            continue
        try:
            candidate = request(endpoint, encoded.encode(),
                                {"Content-Type": "application/x-www-form-urlencoded"})
        except (SystemExit, TimeoutError) as exc:
            print("Overpass mirror failed:", exc)
            if str(exc) == "Provider HTTP 429":
                blocked.add(endpoint)
            elif str(exc) in {"Provider HTTP 405", "Provider HTTP 502",
                            "Provider returned invalid JSON"}:
                get_candidates.append(endpoint)
            continue
        elements = accepted(candidate)
        if elements is not None:
            return elements
        print("Overpass returned an incomplete or invalid response; trying another mirror")
    for endpoint in get_candidates:
        if endpoint in blocked:
            continue
        url = endpoint + "?" + encoded
        if len(url) > 2048:
            continue
        try:
            candidate = request(url)
        except (SystemExit, TimeoutError) as exc:
            print("Overpass GET fallback failed:", exc)
            if str(exc) == "Provider HTTP 429":
                blocked.add(endpoint)
            continue
        elements = accepted(candidate)
        if elements is not None:
            print("Overpass GET fallback succeeded")
            return elements
        print("Overpass GET fallback returned an incomplete or invalid response")
    # A genuine empty optional layer is valid. An unavailable layer is not:
    # do not publish a fresh snapshot that silently erases mapped features.
    raise SystemExit("All Overpass mirrors failed for " + layer + " layer")


# Adapt the bounded tile iteration in upstream SNU and KAIST
# tools/fetch_osm.py (blobs 1b2a7d15eb18eac343fa25af91505d1a1992208b and
# 2a31dbd5b1c39243c168ff20d68bf0077d45e9ab). Keep UW's Overpass
# response format and exact Seattle extent; never import upstream geography.
def core_query(bounds):
    bbox=",".join(map(str,bounds))
    return f'[out:json][timeout:120];(way["highway"]({bbox});way["building"]({bbox}););out tags geom;'


# Both upstream campus builders use OSM node identity for closed ways.
# Overpass supplies coordinates instead of node refs here: compare the
# unrounded geographic endpoints, not the quantized game coordinates.
# Reuse KAIST campus-surface-mesh.js emitFace's translated triangle-fan
# area guard (blob 3586ccb62d9d28436bc0ba0078d309ef1946ca07) on the actual
# serialized footprint. This is a degeneracy check, not a topology survey.
def closed_area(geometry, points):
    if len(points) < 4 or any(geometry[0][k] != geometry[-1][k] for k in ("lon", "lat")):
        return False
    x, z = points[0]
    twice_area = sum((a[0]-x)*(b[1]-z) - (a[1]-z)*(b[0]-x)
                     for a, b in zip(points[1:-1], points[2:]))
    return abs(twice_area) > 1e-10


# Reuse the explicit building=no exclusion from both upstream campus builders
# (SNU tools/build_campus.py f1fb7e958aa456ca32654ac65bac639a36836540;
# KAIST tools/build_campus.py 29c06fb21ae0208cf1993948851c16927cdf867b).
# A negative tag cannot satisfy core completeness or create collision geometry.
def core_complete(elements):
    return (any("highway" in e["tags"] for e in elements)
            and any("building" in e["tags"] and e["tags"]["building"] != "no" and closed_area(
                e["geometry"], [xy(p["lon"], p["lat"]) for p in e["geometry"]])
                    for e in elements))


def core_elements(blocked=None):
    if blocked is None:
        blocked = set()
    try:
        # Reuse the full-core completeness predicate at the mirror boundary.
        # Like upstream fetch_osm.py's retry-before-tiling workflow, exhaust
        # equivalent full responses before increasing the query count.
        elements = run_overpass_query(core_query(BOUNDS), "core", True,
                                      blocked=blocked, require_complete=True)
        if core_complete(elements):
            return elements
    except SystemExit:
        pass
    # The full-bounds request may exceed a mirror's available capacity.
    # Fetch each quarter with full way geometry, including boundary-crossing
    # ways. Empty quarters are allowed but failed quarters are not.
    print("Retrying OSM core as four bounded queries")
    combined = []
    for bounds in quarter_bounds(BOUNDS):
        # Bind validation to the same tile as the request, as the upstream
        # fetch_osm.py tile loops bind each download to its own bbox. A mirror
        # returning another Seattle quarter must not satisfy this tile.
        combined.extend(run_overpass_query(core_query(bounds), "core tile",
                                           blocked=blocked, bounds=bounds))
    elements = checked_elements(combined, "core")
    if elements is None:
        raise SystemExit("Incomplete or conflicting OSM core tiles: invalid or conflicting records")
    if not core_complete(elements):
        raise SystemExit("Incomplete or conflicting OSM core tiles: missing roads or valid buildings")
    return elements


def quarter_bounds(bounds):
    south, west, north, east = bounds
    midlat, midlon = (south+north)/2, (west+east)/2
    for s,n in ((south,midlat),(midlat,north)):
        for w,e in ((west,midlon),(midlon,east)):
            yield (s,w,n,e)


def optional_query(layer, bounds):
    bbox=",".join(map(str,bounds))
    if layer == "landcover":
        return f'[out:json][timeout:90];(way["landuse"]({bbox});way["natural"]({bbox});way["leisure"]({bbox});way["water"]({bbox}););out tags geom;'
    if layer == "vegetation":
        return f'[out:json][timeout:90];(node["natural"="tree"]({bbox});way["natural"="tree_row"]({bbox}););out tags geom;'
    if layer == "waterways":
        return f'[out:json][timeout:90];way["waterway"]({bbox});out tags geom;'
    raise ValueError("Unknown optional OSM layer")


# Extend the existing SNU/KAIST fetch_osm.py bounded tile adaptation to
# optional layers: landcover can exceed the mirror's capacity even when
# the core succeeds. All four tiles must succeed, with full way geometry.
# An empty valid response is still valid; never replace a failed tile
# with an empty list. Keep the same layer name for vegetation node checks.
def optional_elements(layer, blocked):
    try:
        return run_overpass_query(optional_query(layer, BOUNDS), layer, blocked=blocked)
    except SystemExit:
        print("Retrying OSM " + layer + " as four bounded queries")
    combined = []
    for bounds in quarter_bounds(BOUNDS):
        combined.extend(run_overpass_query(optional_query(layer, bounds), layer,
                                           blocked=blocked, bounds=bounds))
    elements = checked_elements(combined, layer)
    if elements is None:
        raise SystemExit("Conflicting OSM " + layer + " tiles")
    return elements


def osm(output):
    roads=[];buildings=[];areas=[];trees=[];tree_rows=[];waterways=[]
    def parse_ways(elements,layer):
        for e in elements:
            tags=e.get("tags",{});geo=e.get("geometry",[])
            points=[xy(p["lon"],p["lat"]) for p in geo]
            if len(points)<2:continue
            item={"id":e["id"],"points":points,"tags":tags}
            if layer=="core":
                if "highway" in tags:roads.append(item)
                if "building" in tags and tags["building"] != "no" and closed_area(geo, points):buildings.append(item)
            elif layer=="land":
                if closed_area(geo, points) and "building" not in tags and tags.get("natural") not in {"tree","tree_row","coastline"}:areas.append(item)
            elif layer=="vegetation" and tags.get("natural")=="tree_row":tree_rows.append(item)
            elif layer=="water" and tags.get("waterway") in {"river","stream","canal","ditch"}:waterways.append(item)
    blocked = set()
    parse_ways(core_elements(blocked),"core")
    parse_ways(optional_elements("landcover",blocked),"land")
    vegetation_elements=optional_elements("vegetation",blocked)
    for e in vegetation_elements:
        tags=e.get("tags",{})
        if e.get("type")=="node" and tags.get("natural")=="tree" and "lon" in e and "lat" in e:
            trees.append({"id":e["id"],"point":xy(e["lon"],e["lat"]),"tags":tags})
    parse_ways(vegetation_elements,"vegetation")
    parse_ways(optional_elements("waterways",blocked),"water")
    if not roads or not buildings:raise SystemExit("Empty OSM core layer")
    write(output,{"origin":ORIGIN,"bounds":BOUNDS,"roads":roads,"buildings":buildings,"areas":areas,"trees":trees,"treeRows":tree_rows,"waterways":waterways,"attribution":"© OpenStreetMap contributors, ODbL","source":"https://www.openstreetmap.org/copyright"})
    print(f"Imported {len(roads)} roads, {len(buildings)} buildings, {len(areas)} landcover polygons, {len(trees)} mapped trees, {len(tree_rows)} tree rows and {len(waterways)} mapped waterways")

# Reuse SNU tools/mapillary_evidence.py query's response validation
# (yj-yu/gwanak-rpg blob deeed76b70fd620705b3e7137da318d110e08d56); retain UW's bbox and request budget.
MAPILLARY_FIELDS = "id,computed_geometry,geometry,computed_compass_angle,compass_angle,captured_at,camera_type,sequence,creator"


def mapillary_rows(raw):
    """Validate before publishing; never include provider error bodies."""
    if not isinstance(raw, dict) or "error" in raw or not isinstance(raw.get("data"), list):
        raise SystemExit("Mapillary response missing valid data list") from None
    rows = []
    for row in raw["data"]:
        value = row.get("id") if isinstance(row, dict) else None
        ident = str(value) if type(value) in (str, int) else ""
        if not ident.isascii() or not ident.isdigit() or not ident.strip("0"):
            raise SystemExit("Mapillary response contains invalid image ID") from None
        # Keep only requested metadata, never an unexpected provider URL or
        # extra response field. Missing creator metadata stays unknown.
        record = {k: row[k] for k in MAPILLARY_FIELDS.split(",") if k in row}
        record["id"] = ident
        creator = record.get("creator")
        if isinstance(creator, dict):
            record["creator"] = {k: creator[k] for k in ("id", "username")
                                 if isinstance(creator.get(k), str) and creator[k]}
        else:
            record.pop("creator", None)
        record.update(url="https://www.mapillary.com/app/?pKey="+ident, review="unreviewed")
        rows.append(record)
    return rows


def photo_query_bbox(x, z):
    """Return the existing search window clipped to the Seattle map extent."""
    lon = ORIGIN[0] + x / (111320 * math.cos(math.radians(ORIGIN[1])))
    lat = ORIGIN[1] - z / 110574
    south, west, north, east = BOUNDS
    if not (west <= lon <= east and south <= lat <= north):
        return None
    return [max(west, lon-.00065), max(south, lat-.00045),
            min(east, lon+.00065), min(north, lat+.00045)]


def evidence(map_path,output,max_queries):
    token=os.environ.get("MAPILLARY_TOKEN","").strip() or os.environ.get("MAPILLARY_ACCESS_TOKEN","").strip()
    if not token or any(c.isspace() or ord(c)<33 or ord(c)>126 for c in token):
        raise SystemExit("Missing or malformed Mapillary secret (MAPILLARY_TOKEN or MAPILLARY_ACCESS_TOKEN)")
    # Reuse the SNU evidence inventory's input SHA-256 provenance
    # (tools/mapillary_evidence.py, blob deeed76b70fd620705b3e7137da318d110e08d56).
    # UW keeps its own metric projection and geographic bounds.
    map_bytes = Path(map_path).read_bytes()
    world = json.loads(map_bytes)
    if world.get("origin") != list(ORIGIN):
        raise SystemExit("Mapillary map origin does not match Seattle projection")
    samples={}
    for road in world["roads"]:
        if road["tags"].get("highway") not in {"primary","secondary","tertiary","residential","service","footway","pedestrian","cycleway","unclassified"}: continue
        for a,b in zip(road["points"],road["points"][1:]):
            n=max(1,math.ceil(math.dist(a,b)/60))
            for i in range(n+1):
                x,z=[a[j]+(b[j]-a[j])*i/n for j in range(2)]
                if photo_query_bbox(x,z) is not None:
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
        if k not in seen and len(selected)<max_queries and photo_query_bbox(*p) is not None:seen.add(k);selected.append(p)
    remaining=[p for p in ordered if (round(p[0]/40),round(p[1]/40)) not in seen]
    count=min(max(0,max_queries-len(selected)),len(remaining))
    if count:selected.extend(remaining[i*len(remaining)//count] for i in range(count))
    print('Priority photo query points:',len(priority),'selected:',min(len(priority),len(selected)))
    images={}
    query_bboxes = [photo_query_bbox(*p) for p in selected]
    for bbox in query_bboxes:
        params=urlencode({"bbox":",".join(map(str,bbox)),"limit":100,"fields":MAPILLARY_FIELDS})
        raw=request("https://graph.mapillary.com/images?"+params,headers={"Authorization":"OAuth "+token})
        for row in mapillary_rows(raw):
            images[row["id"]]=row
    write(output,{"provider":"Mapillary","query_count":len(query_bboxes),
                  "world_sha256":hashlib.sha256(map_bytes).hexdigest(),
                  "query_bboxes_lonlat":query_bboxes,"images":list(images.values()),"note":"Photo references only; verify visibility and image licensing before use."})
    print(f"Collected {len(images)} image references")
if __name__=="__main__":
    p=argparse.ArgumentParser(); p.add_argument("mode",choices=["osm","mapillary"]); p.add_argument("--map",default="data/world.json"); p.add_argument("--output"); p.add_argument("--max-queries",type=int,default=30); a=p.parse_args()
    if not 1<=a.max_queries<=100: p.error("max-queries must be 1..100")
    if a.mode=="osm": osm(a.output or a.map)
    else: evidence(a.map,a.output or "evidence/mapillary.json",a.max_queries)
