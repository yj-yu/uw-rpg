#!/usr/bin/env python3
"""Download in-service, marked Seattle crosswalk points in the U District.
City of Seattle SDOT open data (PDDL); no credentials required.
"""
import datetime
import json
import math
import pathlib
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent
URL = "https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/Marked_Crosswalks_CDL/FeatureServer/0/query"
BBOX = (-122.322, 47.651, -122.309, 47.669)
FIELDS = "OBJECTID,UNITID,UNITDESC,CATEGORY,CURRENT_STATUS,APPROACH,MARKING_TYPE"
WHERE = "CATEGORY IN ('XWK','XWK-STBR') AND CURRENT_STATUS = 'INSVC'"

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
                                     headers={"User-Agent": "UW-RPG/SDOT-crosswalk-import"})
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
    seen = set()
    for row in features:
        geom = row["geometry"]
        kind = geom["type"]
        assert kind == "Point" or (multipoint and kind == "MultiPoint")
        points = [geom["coordinates"]] if kind == "Point" else geom["coordinates"]
        assert points and all(len(p) >= 2 and all(math.isfinite(v) for v in p[:2]) for p in points)
        inside = [p for p in points if BBOX[0] - 1e-6 <= p[0] <= BBOX[2] + 1e-6
                  and BBOX[1] - 1e-6 <= p[1] <= BBOX[3] + 1e-6]
        assert inside
        if kind == "MultiPoint":
            geom["coordinates"] = inside
        ident = row["properties"]["OBJECTID"]
        assert ident not in seen
        seen.add(ident)
    if not features:
        raise RuntimeError("Empty in-service SDOT inventory; preserve prior snapshot")
    return {"type": "FeatureCollection", "features": features, "source": url,
            "license": "PDDL-1.0", "retrieved": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "bbox": BBOX}

if __name__ == "__main__":
    data = acquire()
    path = ROOT / "crosswalks.geojson"
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    tmp.replace(path)
    print("SDOT in-service point records:", len(data["features"]))

    # Same bounded/paginated public SDOT inventory acquisition and validation.
    ramps = acquire(
        url="https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/Curb_Ramps_CDL/FeatureServer/0/query",
        fields="OBJECTID,UNITID,CURRENT_STATUS,CATEGORY,DIRECTION,RAMP_WIDTH,DETWARN_EXISTS,DETWARN_COLOR",
        where="CURRENT_STATUS = 'INSVC' AND CATEGORY = 'SINGLE' AND DETWARN_EXISTS = 'Y'")
    ramp_path = ROOT / "curb-warnings.geojson"
    tmp = ramp_path.with_suffix(".tmp")
    tmp.write_text(json.dumps(ramps, separators=(",", ":")) + "\n")
    tmp.replace(ramp_path)
    print("SDOT in-service single ramps with detectable warnings:", len(ramps["features"]))

    # Street-name signs only: retain actual inventory text, facing and point.
    names = acquire(
        url="https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/SDOT_Street_Signs/FeatureServer/1/query",
        fields="OBJECTID,UNITID,CATEGORY,CURRENT_STATUS,TEXT,FACING,SIGNSZ,SUPPORTID",
        where="CURRENT_STATUS = 'INSVC' AND CATEGORY = 'SNS' AND TEXT IS NOT NULL")
    names_path = ROOT / "street-names.geojson"
    tmp = names_path.with_suffix(".tmp")
    tmp.write_text(json.dumps(names, separators=(",", ":")) + "\n")
    tmp.replace(names_path)
    print("SDOT in-service street-name signs:", len(names["features"]))

    # Full city signal assemblies are multipoint intersection records, not pole surveys.
    signals = acquire(
        url="https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/Traffic_Signal_Assemblies_CDL/FeatureServer/0/query",
        fields="OBJECTID,UNITID,UNITDESC,CURRENT_STATUS,INT_SIGNAL_TYPE_CD",
        where="CURRENT_STATUS = 'INSVC' AND INT_SIGNAL_TYPE_CD = 'CITY'",
        multipoint=True)
    signal_path = ROOT / "signals.geojson"
    tmp = signal_path.with_suffix(".tmp")
    tmp.write_text(json.dumps(signals, separators=(",", ":")) + "\n")
    tmp.replace(signal_path)
    print("SDOT in-service full signal assemblies:", len(signals["features"]))
