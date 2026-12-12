#!/usr/bin/env python3
"""Download in-service Seattle bicycle rack points in the U District.
City of Seattle SDOT open data (PDDL); no credentials required.
"""
import datetime
import json
import math
import pathlib
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent
URL = "https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/Bicycle_Racks_CDL/FeatureServer/0/query"
BBOX = (-122.322, 47.651, -122.309, 47.669)
FIELDS = "OBJECTID,UNITID,UNITDESC,CURRENT_STATUS,RACK_CAPACITY,MODEL_TYPE,UNITTYPE"
WHERE = "CURRENT_STATUS = 'INSVC'"

def normalize_features(features, multipoint=False, bbox=BBOX):
    """Clip ArcGIS projected-envelope results in WGS84 without moving points."""
    accepted, seen = [], set()
    outside = 0
    for row in features:
        geom = row["geometry"]
        kind = geom["type"]
        if kind != "Point" and not (multipoint and kind == "MultiPoint"):
            raise RuntimeError("Unexpected SDOT geometry: " + str(kind))
        points = [geom["coordinates"]] if kind == "Point" else geom["coordinates"]
        if not points or not all(len(p) >= 2 and all(math.isfinite(v) for v in p[:2]) for p in points):
            raise RuntimeError("Invalid SDOT coordinates")
        ident = row["properties"]["OBJECTID"]
        if ident in seen:
            raise RuntimeError("Duplicate SDOT OBJECTID: " + str(ident))
        seen.add(ident)
        inside = [p for p in points if bbox[0] <= p[0] <= bbox[2]
                  and bbox[1] <= p[1] <= bbox[3]]
        if not inside:
            outside += 1
            continue
        if kind == "MultiPoint":
            row = {**row, "geometry": {**geom, "coordinates": inside}}
        accepted.append(row)
    if not accepted:
        raise RuntimeError("Empty bounded in-service SDOT inventory; preserve prior snapshot")
    return accepted, {"returned": len(features), "accepted": len(accepted), "outside_bbox": outside}

def acquire(url=URL, fields=FIELDS, where=WHERE, multipoint=False):
    features = []
    offset = 0
    while True:
        params = dict(f="geojson", where=where, geometry=",".join(map(str, BBOX)),
                      geometryType="esriGeometryEnvelope", inSR=4326, outSR=4326,
                      spatialRel="esriSpatialRelIntersects", outFields=fields,
                      returnGeometry="true", orderByFields="OBJECTID",
                      resultOffset=offset, resultRecordCount=500)
        req = urllib.request.Request(url + "?" + urllib.parse.urlencode(params),
                                     headers={"User-Agent": "UW-RPG/SDOT-rack-import"})
        with urllib.request.urlopen(req, timeout=60) as response:
            data = json.load(response)
        if data.get("type") != "FeatureCollection":
            raise RuntimeError("SDOT response is not GeoJSON")
        page = data.get("features", [])
        if not page:
            break
        features.extend(page)
        offset += len(page)
        if len(page) < 500 and not data.get("exceededTransferLimit"):
            break
        if offset > 3000:
            raise RuntimeError("Unexpected inventory extent")
    features, counts = normalize_features(features, multipoint=multipoint)
    return {"type": "FeatureCollection", "features": features, "source": url,
            "license": "PDDL-1.0", "retrieved": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "bbox": BBOX, "acquisition_counts": counts}

if __name__ == "__main__":
    data = acquire()
    path = ROOT / "bike-racks.geojson"
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    tmp.replace(path)
    print("SDOT in-service bicycle racks:", json.dumps(data["acquisition_counts"], sort_keys=True))
