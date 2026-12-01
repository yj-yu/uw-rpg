#!/usr/bin/env python3
"""Refresh only Seattle OSM tree inventory into a candidate map, never main."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlencode
from import_world import BOUNDS, ORIGIN, request, xy

ENDPOINTS = ("https://overpass.kumi.systems/api/interpreter",
             "https://overpass-api.de/api/interpreter",
             "https://overpass.private.coffee/api/interpreter")

def parse(nodes, rows):
    trees, tree_rows = {}, {}
    for e in nodes:
        if e.get("type") != "node" or e.get("tags", {}).get("natural") != "tree":
            continue
        lat, lon = e.get("lat"), e.get("lon")
        if lat is None or lon is None:
            raise ValueError("OSM tree node returned without coordinates")
        if BOUNDS[0] <= lat <= BOUNDS[2] and BOUNDS[1] <= lon <= BOUNDS[3]:
            trees[e["id"]] = {"id": e["id"], "point": xy(lon, lat), "tags": e["tags"]}
    for e in rows:
        if e.get("type") != "way" or e.get("tags", {}).get("natural") != "tree_row":
            continue
        p = [xy(n["lon"], n["lat"]) for n in e.get("geometry", [])]
        if len(p) >= 2:
            tree_rows[e["id"]] = {"id": e["id"], "points": p, "tags": e["tags"]}
    if not trees:
        raise ValueError("No actual OSM tree nodes; refusing empty inventory replacement")
    return list(trees.values()), list(tree_rows.values())

def query(statement, required):
    bbox = ",".join(map(str, BOUNDS))
    q = f'[out:json][timeout:45];{statement}({bbox});out body geom;'
    for endpoint in ENDPOINTS:
        try:
            data = request(endpoint, urlencode({"data": q}).encode(),
                           {"Content-Type": "application/x-www-form-urlencoded"})
            if data.get("remark") or not isinstance(data.get("elements"), list):
                continue
            elements = data["elements"]
            if required and not elements:
                continue
            return elements, {"endpoint": endpoint, "query": q,
                              "osm_base": data.get("osm3s", {}).get("timestamp_osm_base")}
        except (SystemExit, TimeoutError):
            print("OSM vegetation mirror unavailable; trying another")
    raise RuntimeError("All mirrors failed for the vegetation query; candidate unchanged")

def refresh(map_path, output):
    if map_path.resolve() == output.resolve():
        raise ValueError("Use a separate candidate output, not the input map")
    world = json.loads(map_path.read_text())
    if tuple(world["origin"]) != ORIGIN or tuple(world["bounds"]) != BOUNDS:
        raise ValueError("Map origin or bounds differ from Seattle importer")
    nodes, node_source = query('node["natural"="tree"]', True)
    rows, row_source = query('way["natural"="tree_row"]', False)
    trees, tree_rows = parse(nodes, rows)
    world["trees"], world["treeRows"] = trees, tree_rows
    world["vegetationProvenance"] = {
        "source": "OpenStreetMap contributors / ODbL",
        "nodes": node_source, "rows": row_source,
        "treeNodeCount": len(trees), "treeRowCount": len(tree_rows),
        "note": "Actual OSM node and way coordinates; row render spacing is approximate."}
    output.parent.mkdir(parents=True, exist_ok=True)
    tmp = output.with_suffix(output.suffix + ".tmp")
    tmp.write_text(json.dumps(world, ensure_ascii=False, separators=(",", ":")) + "\n")
    tmp.replace(output)
    print("Actual OSM tree nodes:", len(trees), "tree rows:", len(tree_rows))

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--map", type=Path, default=Path("data/world.json"))
    p.add_argument("--output", type=Path, default=Path("evidence/vegetation-world.json"))
    a = p.parse_args()
    refresh(a.map, a.output)
