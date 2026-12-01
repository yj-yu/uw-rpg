#!/usr/bin/env python3
"""Match named UW landmarks to existing OSM building footprints; never add duplicate footprints."""
import json,math
from pathlib import Path
from shapely.geometry import Point,Polygon

ROOT=Path(__file__).resolve().parents[1]
WORLD=ROOT/'data/world.json'
LANDMARKS=[
 {'key':'suzzallo','name':'Suzzallo Library','type':'suzzallo','lon':-122.3081,'lat':47.6557,'source':'https://lib.uw.edu/location/suzzallo-and-allen-libraries/','max_distance_m':65,'min_area_m2':700},
 {'key':'ai2-northlake','name':'Ai2 Northlake Commons','type':'timber','lon':-122.325460,'lat':47.654030,'source':'https://apps.ecology.wa.gov/separ/Main/SEPA/Record.aspx?SEPANumber=202106226','max_distance_m':65,'min_area_m2':700}
]
def xy(lon,lat,origin):
 return ((lon-origin[0])*111320*math.cos(math.radians(origin[1])),(origin[1]-lat)*110574)
def main():
 world=json.loads(WORLD.read_text());origin=world['origin'];buildings=world['buildings'];used=set();report=[]
 for landmark in LANDMARKS:
  pt=Point(*xy(landmark['lon'],landmark['lat'],origin));candidates=[]
  for b in buildings:
   if b['id'] in used or len(b['points'])<4:continue
   try:p=Polygon(b['points'])
   except Exception:continue
   if not p.is_valid:p=p.buffer(0)
   if p.is_empty or p.area<landmark['min_area_m2']:continue
   d=p.distance(pt)
   if d<=landmark['max_distance_m']:candidates.append((d,-p.area,b,p))
  if not candidates:
   report.append({'name':landmark['name'],'matched':False});continue
  d,_,b,p=min(candidates,key=lambda x:(x[0],x[1]));used.add(b['id'])
  b['landmark']={'key':landmark['key'],'name':landmark['name'],'type':landmark['type'],'source':landmark['source'],'matchDistanceM':round(d,1)}
  report.append({'name':landmark['name'],'matched':True,'osm_id':b['id'],'distance_m':round(d,1),'area_m2':round(p.area)})
 WORLD.write_text(json.dumps(world,ensure_ascii=False,separators=(',',':'))+'\n')
 for x in report:print(json.dumps(x))
 if not all(x['matched'] for x in report):raise SystemExit('At least one priority landmark needs a better verified footprint match; no duplicate geometry was created.')
if __name__=='__main__':main()
