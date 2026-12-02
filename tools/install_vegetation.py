#!/usr/bin/env python3
"""Install a reviewed Seattle OSM vegetation candidate without changing other layers."""
import argparse
import hashlib
import json
import math
from pathlib import Path

CANDIDATE_SHA256 = "a267903030a8a369fe1dac86ead371a2511af688a4c279067ffa5668809ced91"
RUN_ID = 46744233368
ARTIFACT_ID = 15539737342

def validate_and_apply(world, candidate):
    if world["origin"] != candidate["origin"] or world["bounds"] != candidate["bounds"]:
        raise ValueError("Seattle origin or extent differs")
    lon, lat = world["origin"]
    south, west, north, east = world["bounds"]
    scale = 111320 * math.cos(math.radians(lat))
    x0, x1 = (west-lon)*scale, (east-lon)*scale
    z0, z1 = (lat-north)*110574, (lat-south)*110574
    def point(p):
        return (isinstance(p, list) and len(p)==2 and
                all(type(v) in (int,float) and math.isfinite(v) for v in p) and
                x0-.02 <= p[0] <= x1+.02 and z0-.02 <= p[1] <= z1+.02)
    nodes, rows = candidate["trees"], candidate["treeRows"]
    provenance = candidate["vegetationProvenance"]
    if not nodes or not rows or len(nodes) != provenance["treeNodeCount"] or len(rows) != provenance["treeRowCount"]:
        raise ValueError("Vegetation inventory count mismatch")
    for items, kind in ((nodes,"tree"),(rows,"tree_row")):
        seen=set()
        for item in items:
            ident=item["id"]
            if type(ident) is not int or ident<=0 or ident in seen or item["tags"].get("natural")!=kind:
                raise ValueError("Invalid or duplicate OSM vegetation ID")
            seen.add(ident)
            pts=[item["point"]] if kind=="tree" else item["points"]
            if len(pts)<(1 if kind=="tree" else 2) or not all(point(p) for p in pts):
                raise ValueError("Vegetation coordinate outside Seattle map")
    result={**world,"trees":nodes,"treeRows":rows,"vegetationProvenance":{
        **provenance,"candidateSha256":CANDIDATE_SHA256,"reviewRunId":RUN_ID,"reviewArtifactId":ARTIFACT_ID}}
    return result

def install(world_path, candidate_path):
    raw=candidate_path.read_bytes()
    if hashlib.sha256(raw).hexdigest()!=CANDIDATE_SHA256:
        raise ValueError("Candidate SHA-256 mismatch; refusing replacement")
    world=json.loads(world_path.read_text())
    candidate=json.loads(raw)
    updated=validate_and_apply(world,candidate)
    if len(updated["trees"])!=2352 or len(updated["treeRows"])!=19:
        raise ValueError("Pinned candidate count mismatch")
    if any(updated[k]!=v for k,v in world.items() if k not in {"trees","treeRows","vegetationProvenance"}):
        raise AssertionError("Non-vegetation layer changed")
    tmp=world_path.with_suffix(".tmp")
    tmp.write_text(json.dumps(updated,ensure_ascii=False,separators=(",",":"))+"\n")
    tmp.replace(world_path)
    print("Installed",len(updated["trees"]),"OSM nodes and",len(updated["treeRows"]),"OSM rows; all other layers unchanged")

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("candidate",type=Path)
    p.add_argument("--world",type=Path,default=Path("data/world.json"))
    args=p.parse_args()
    install(args.world,args.candidate)
