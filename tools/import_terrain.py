#!/usr/bin/env python3
"""Build Seattle terrain and hydrography from USGS 3DEP + Washington Ecology NHD."""
import json, math
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from rasterio.io import MemoryFile
from dem_raster import read_dem, validate_georeference
from nhd_query import query_features
from shapely import get_coordinates
from shapely.geometry import shape, box

ROOT=Path(__file__).resolve().parents[1]
USGS='https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage'
HYDRO='https://gis.ecology.wa.gov/serverext/rest/services/TCP/EDAT/MapServer'
def fetch(url,timeout=180):
    with urlopen(Request(url,headers={'User-Agent':'UW-RPG geographic terrain builder/1.0'}),timeout=timeout) as r:return r.read()
def json_url(url,params):
    # Leave ArcGIS error envelopes to the NHD retry/classification layer.
    # It reports only status codes, never arbitrary service messages.
    return json.loads(fetch(url+'?'+urlencode(params),90))
def xy(lon,lat,origin):
    lon0,lat0=origin
    return [round((lon-lon0)*111320*math.cos(math.radians(lat0)),3),round((lat0-lat)*110574,3)]
def project_water_level(name,when):
    n=(name or '').lower()
    if 'lake union' in n or 'portage' in n:return 18.6*0.3048
    winter=16.75*0.3048;summer=18.75*0.3048
    def ordinal(month,day):return datetime(when.year,month,day,tzinfo=timezone.utc).timetuple().tm_yday
    day=when.timetuple().tm_yday;refill0,refill1=ordinal(2,15),ordinal(4,1);draw0,draw1=ordinal(10,1),ordinal(12,1)
    if day<refill0 or day>=draw1:return winter
    if day<refill1:return winter+(summer-winter)*(day-refill0)/(refill1-refill0)
    if day<draw0:return summer
    return summer-(summer-winter)*(day-draw0)/(draw1-draw0)
def raster_dem(world):
    validate_georeference(world.get('bounds'), world.get('origin'))
    south,west,north,east=world['bounds'];lon0,lat0=world['origin']
    mx=(east-west)*111320*math.cos(math.radians(lat0));mz=(north-south)*110574;spacing=4.0
    width=max(2,math.ceil(mx/spacing)+1);height=max(2,math.ceil(mz/spacing)+1)
    if width>8000 or height>8000:raise RuntimeError('3DEP export exceeds service dimensions')
    params={'bbox':f'{west},{south},{east},{north}','bboxSR':4326,'imageSR':4326,'size':f'{width},{height}','format':'tiff','pixelType':'F32','interpolation':'RSP_Bilinear','adjustAspectRatio':'false','f':'image'}
    raw=fetch(USGS+'?'+urlencode(params),240)
    if len(raw)<1000 or raw[:4] not in (b'II*\x00',b'MM\x00*'):raise RuntimeError('USGS 3DEP did not return TIFF')
    with MemoryFile(raw) as mem:
        with mem.open() as ds:
            return read_dem(ds, world['bounds'], world['origin'], (width, height))

def geo_query(layer,where,bounds):
    url=HYDRO+'/'+str(layer)+'/query'
    return query_features(lambda params: json_url(url,params),where,bounds)
def rings_from_polygon(poly,origin):
    def conv(coords):return [xy(a,b,origin) for a,b,*_ in coords]
    return {'outer':conv(poly.exterior.coords),'holes':[conv(r.coords) for r in poly.interiors]}
def source_geometry(feature, kind, clip=None):
    """Reject incomplete source geometry before clipping can hide it."""
    geom=shape(feature['geometry'])
    if geom.geom_type not in (kind, 'Multi'+kind) or geom.is_empty:
        raise RuntimeError(f'Invalid NHD source {kind} geometry')
    # Like the SNU/KAIST campus builders, project only geographic lon/lat.
    # ArcGIS outSR=4326 is requested, but validate the response before clipping
    # can conceal swapped axes, projected coordinates or a displaced record.
    for lon, lat in get_coordinates(geom):
        if not (math.isfinite(lon) and math.isfinite(lat)):
            raise RuntimeError(f'Non-finite NHD source {kind} coordinates')
        if not (-180 <= lon <= 180 and -90 <= lat <= 90):
            raise RuntimeError(f'NHD source {kind} coordinates outside EPSG:4326 ranges')
    if kind == 'Polygon':
        geom=geom.buffer(0)
    if geom.is_empty or not geom.is_valid:
        raise RuntimeError(f'Unusable NHD source {kind} geometry')
    # The index queried spatial intersections; allow the requested 7-digit
    # coordinate rounding at the boundary, including boundary-only contact.
    if clip is not None and not geom.intersects(clip.buffer(1e-7)):
        raise RuntimeError(f'NHD source {kind} does not intersect Seattle query bounds')
    return geom

def geometry_parts(geom, kind):
    """Keep matching nonempty parts, including nested mixed clip results."""
    if geom.is_empty:
        return
    if geom.geom_type == kind:
        yield geom
    elif hasattr(geom, 'geoms'):
        for part in geom.geoms:
            yield from geometry_parts(part, kind)

def nhd_source(feature, layer, meta):
    """Keep the query's verified identity on every emitted clip part."""
    field=meta['objectIdField']
    oid=(feature.get('properties') or {}).get(field, feature.get('id'))
    if type(oid) is not int:
        raise RuntimeError('Missing verified NHD object ID')
    return {'layer':layer,'objectIdField':field,'objectId':oid}

def nhd_feature_type(feature, layer, allowed):
    """Verify the ArcGIS FType filter before a feature becomes playable water."""
    value=(feature.get('properties') or {}).get('FType')
    if type(value) is not int or value not in allowed:
        raise RuntimeError(f'NHD layer {layer} returned an unexpected or missing FType')
    return value

def hydrography(world, level_time):
    validate_georeference(world.get('bounds'), world.get('origin'))
    bounds=world['bounds'];origin=world['origin'];clip=box(bounds[1],bounds[0],bounds[3],bounds[2]);water=[];lines=[]
    water_features,water_meta=geo_query(49,'FType IN (390,493)',bounds)
    flow_features,flow_meta=geo_query(48,'FType IN (460,336)',bounds)
    for feature in water_features:
        ftype=nhd_feature_type(feature, 49, (390,493))
        if not feature.get('geometry'):raise RuntimeError('Missing NHD waterbody geometry')
        geom=source_geometry(feature, 'Polygon', clip).intersection(clip).simplify(.000003,preserve_topology=True);props=feature.get('properties') or {};name=props.get('GNIS_Name') or ''
        source=nhd_source(feature, 49, water_meta)
        for poly in geometry_parts(geom, 'Polygon'):
            if poly.area<1e-10:continue
            row=rings_from_polygon(poly,origin);row.update({'name':name,'level':round(project_water_level(name,level_time),3),'ftype':ftype,'source':source});water.append(row)
    for feature in flow_features:
        ftype=nhd_feature_type(feature, 48, (460,336))
        if not feature.get('geometry'):raise RuntimeError('Missing NHD flowline geometry')
        geom=source_geometry(feature, 'LineString', clip).intersection(clip).simplify(.000003,preserve_topology=True);props=feature.get('properties') or {}
        source=nhd_source(feature, 48, flow_meta)
        for line in geometry_parts(geom, 'LineString'):
            if line.length<.000015:continue
            pts=[xy(a,b,origin) for a,b,*_ in line.coords]
            if len(pts)>=2:lines.append({'name':props.get('GNIS_Name') or ('Canal' if ftype==336 else 'Stream'),'ftype':ftype,'order':int(props.get('KnownStreamOrder') or 1),'points':pts,'source':source})
    if not water:raise RuntimeError('Washington Ecology waterbody query returned no polygons')
    return water,lines,{'49':{**water_meta,'renderedParts':len(water)},'48':{**flow_meta,'renderedParts':len(lines)}}
def main():
    world=json.loads((ROOT/'data/world.json').read_text());terrain,lo,hi,coverage=raster_dem(world)
    # Use one UTC snapshot for all polygons, including split shoreline pieces.
    # The existing seasonal model is an approximation, not a gauge observation.
    level_time=datetime.now(timezone.utc)
    water,flowlines,hydro_meta=hydrography(world,level_time)
    level_policy={'version':1,'kind':'seasonal-model','asOf':level_time.isoformat(),
      'lakeWashingtonM':round(project_water_level('Lake Washington',level_time),3),
      'lakeUnionM':round(project_water_level('Lake Union',level_time),3),
      'otherWaterbodies':'lake-washington-model'}
    out={'origin':world['origin'],'bounds':world['bounds'],**terrain,'water':water,'waterways':flowlines,'nhdQuery':hydro_meta,
      'generatedAt':datetime.now(timezone.utc).isoformat(),'waterLevelDatum':'NAVD88','waterLevelPolicy':level_policy,'sources':['USGS 3DEP Bare Earth DEM ImageServer (~4 m output grid; source resolution varies)','Washington State Department of Ecology TCP/EDAT NHD: Waterbody layer 49 and Flowline layer 48; mapping scale varies by feature','USACE Lake Washington Ship Canal seasonal levels converted to NAVD88; Lake Union published 18.6 ft NAVD88'],
      'attribution':'USGS 3DEP; Washington State Department of Ecology NHD; USACE Seattle District',
      'notes':['DEM values are NAVD88 metres. 3DEP source resolution varies; output grid spacing is approximately 4 m.','Waterbody polygons and stream centerlines are official hydrography; stream widths and underwater bathymetry are not supplied by these layers.','Lake Washington uses the seasonal 20–22 ft USACE project datum cycle; Lake Union is set to published 18.6 ft NAVD88.']}
    (ROOT/'data/terrain.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
    print(f'USGS 3DEP grid {terrain["grid"]["nx"]}x{terrain["grid"]["nz"]}; elevation {lo:.2f}..{hi:.2f} m NAVD88; valid {coverage:.1%}')
    print('Washington Ecology NHD waterbodies:',len(water),'flowlines:',len(flowlines))
    print('Waterbody names:',', '.join(sorted(set(x['name'] or '(unnamed)' for x in water))))
if __name__=='__main__':main()
