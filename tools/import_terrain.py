#!/usr/bin/env python3
"""Build Seattle terrain and hydrography from USGS 3DEP + Washington Ecology NHD."""
import json, math
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
import numpy as np
import rasterio
from rasterio.io import MemoryFile
from rasterio.fill import fillnodata
from shapely.geometry import shape, box

ROOT=Path(__file__).resolve().parents[1]
USGS='https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage'
HYDRO='https://gis.ecology.wa.gov/serverext/rest/services/TCP/EDAT/MapServer'
def fetch(url,timeout=180):
    with urlopen(Request(url,headers={'User-Agent':'UW-RPG geographic terrain builder/1.0'}),timeout=timeout) as r:return r.read()
def json_url(url,params):
    data=json.loads(fetch(url+'?'+urlencode(params),90))
    if 'error' in data:raise RuntimeError(str(data['error']))
    return data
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
    south,west,north,east=world['bounds'];lon0,lat0=world['origin']
    mx=(east-west)*111320*math.cos(math.radians(lat0));mz=(north-south)*110574;spacing=4.0
    width=max(2,math.ceil(mx/spacing)+1);height=max(2,math.ceil(mz/spacing)+1)
    if width>8000 or height>8000:raise RuntimeError('3DEP export exceeds service dimensions')
    params={'bbox':f'{west},{south},{east},{north}','bboxSR':4326,'imageSR':4326,'size':f'{width},{height}','format':'tiff','pixelType':'F32','interpolation':'RSP_Bilinear','adjustAspectRatio':'false','f':'image'}
    raw=fetch(USGS+'?'+urlencode(params),240)
    if len(raw)<1000 or raw[:4] not in (b'II*\x00',b'MM\x00*'):raise RuntimeError('USGS 3DEP did not return TIFF')
    with MemoryFile(raw) as mem:
        with mem.open() as ds:arr=ds.read(1).astype('float32');nodata=ds.nodata;actual_width=ds.width;actual_height=ds.height
    from rasterio.transform import from_bounds
    tr=from_bounds(west,south,east,north,actual_width,actual_height)
    valid=np.isfinite(arr)
    if nodata is not None:valid &= arr!=nodata
    valid &= (arr>-1000)&(arr<10000)
    if valid.mean()<.90:raise RuntimeError(f'3DEP valid coverage too low: {valid.mean():.1%}')
    if not valid.all():arr=fillnodata(arr,mask=valid.astype('uint8'),max_search_distance=32,smoothing_iterations=1)
    x0=(tr.c+tr.a*.5-lon0)*111320*math.cos(math.radians(lat0));z0=(lat0-(tr.f+tr.e*.5))*110574
    dx=tr.a*111320*math.cos(math.radians(lat0));dz=-tr.e*110574
    if dx<=0 or dz<=0:raise RuntimeError('Unexpected 3DEP raster axes')
    return {'grid':{'x':round(x0,3),'z':round(z0,3),'dx':round(dx,4),'dz':round(dz,4),'nx':int(arr.shape[1]),'nz':int(arr.shape[0]),'heights':np.round(arr,2).ravel().tolist(),'resolution':'USGS 3DEP source, ~4 m output grid','verticalDatum':'NAVD88'}},float(np.nanmin(arr)),float(np.nanmax(arr)),float(valid.mean())
def geo_query(layer,where,bounds):
    south,west,north,east=bounds
    params={'f':'geojson','where':where,'geometry':f'{west},{south},{east},{north}','geometryType':'esriGeometryEnvelope','inSR':4326,'outSR':4326,'outFields':'*','returnGeometry':'true','returnZ':'true','geometryPrecision':7,'spatialRel':'esriSpatialRelIntersects'}
    return json_url(HYDRO+'/'+str(layer)+'/query',params).get('features',[])
def rings_from_polygon(poly,origin):
    def conv(coords):return [xy(a,b,origin) for a,b,*_ in coords]
    return {'outer':conv(poly.exterior.coords),'holes':[conv(r.coords) for r in poly.interiors]}
def hydrography(world):
    bounds=world['bounds'];origin=world['origin'];clip=box(bounds[1],bounds[0],bounds[3],bounds[2]);water=[];lines=[]
    for feature in geo_query(49,'FType IN (390,493)',bounds):
        if not feature.get('geometry'):continue
        geom=shape(feature['geometry']).buffer(0).intersection(clip).simplify(.000003,preserve_topology=True);props=feature.get('properties') or {};name=props.get('GNIS_Name') or ''
        polys=[geom] if geom.geom_type=='Polygon' else list(geom.geoms) if geom.geom_type=='MultiPolygon' else []
        for poly in polys:
            if poly.area<1e-10:continue
            row=rings_from_polygon(poly,origin);row.update({'name':name,'level':round(project_water_level(name,datetime.now(timezone.utc)),3),'ftype':props.get('FType')});water.append(row)
    for feature in geo_query(48,'FType IN (460,336)',bounds):
        if not feature.get('geometry'):continue
        geom=shape(feature['geometry']).intersection(clip).simplify(.000003,preserve_topology=True);props=feature.get('properties') or {}
        geoms=[geom] if geom.geom_type=='LineString' else list(geom.geoms) if geom.geom_type=='MultiLineString' else []
        for line in geoms:
            if line.length<.000015:continue
            pts=[xy(a,b,origin) for a,b,*_ in line.coords]
            if len(pts)>=2:lines.append({'name':props.get('GNIS_Name') or ('Canal' if int(props.get('FType') or 460)==336 else 'Stream'),'ftype':int(props.get('FType') or 460),'order':int(props.get('KnownStreamOrder') or 1),'points':pts})
    if not water:raise RuntimeError('Washington Ecology waterbody query returned no polygons')
    return water,lines
def main():
    world=json.loads((ROOT/'data/world.json').read_text());terrain,lo,hi,coverage=raster_dem(world);water,flowlines=hydrography(world)
    out={'origin':world['origin'],'bounds':world['bounds'],**terrain,'water':water,'waterways':flowlines,
      'generatedAt':datetime.now(timezone.utc).isoformat(),'waterLevelDatum':'NAVD88','sources':['USGS 3DEP Bare Earth DEM ImageServer (~4 m output grid; source resolution varies)','Washington State Department of Ecology TCP/EDAT NHD: Waterbody layer 49 and Flowline layer 48; mapping scale varies by feature','USACE Lake Washington Ship Canal seasonal levels converted to NAVD88; Lake Union published 18.6 ft NAVD88'],
      'attribution':'USGS 3DEP; Washington State Department of Ecology NHD; USACE Seattle District',
      'notes':['DEM values are NAVD88 metres. 3DEP source resolution varies; output grid spacing is approximately 4 m.','Waterbody polygons and stream centerlines are official hydrography; stream widths and underwater bathymetry are not supplied by these layers.','Lake Washington uses the seasonal 20–22 ft USACE project datum cycle; Lake Union is set to published 18.6 ft NAVD88.']}
    (ROOT/'data/terrain.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
    print(f'USGS 3DEP grid {terrain["grid"]["nx"]}x{terrain["grid"]["nz"]}; elevation {lo:.2f}..{hi:.2f} m NAVD88; valid {coverage:.1%}')
    print('Washington Ecology NHD waterbodies:',len(water),'flowlines:',len(flowlines))
    print('Waterbody names:',', '.join(sorted(set(x['name'] or '(unnamed)' for x in water))))
if __name__=='__main__':main()
