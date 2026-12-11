import assert from 'node:assert/strict';
import {test} from 'node:test';
import {verifyPublishData} from './verify_publish_data.mjs';
import {appendFlowlineSurface,validateTerrainDataset,osmWaterwayLines,makeTerrain,verifyNhdProvenance,verifyWorldTerrainCompatibility,makeWaterLookup,waterBounds} from '../systems/terrain.js';
import {terrainClip,walkLine} from '../systems/landcover.js';
import {selectTreeLocations} from '../systems/tree-placement.js';
import {validStreetPath,n22CrossingProfile} from '../systems/streets.js';

function fixture(){
 const origin=[-122.308,47.655],sx=111320*Math.cos(origin[1]*Math.PI/180),sz=110574;
 const bounds=[origin[1]-999/sz,origin[0]-999/sx,origin[1]+999/sz,origin[0]+999/sx];
 const n=501,d=1998/n,outer=[[0,0],[5,0],[5,5],[0,0]];
 const world={origin,bounds};
 const terrain={origin:[...origin],bounds:[...bounds],waterLevelDatum:'NAVD88',
  grid:{nx:n,nz:n,x:-999+d/2,z:-999+d/2,dx:d,dz:d,verticalDatum:'NAVD88',heights:Array(n*n).fill(12)},
  water:['Lake Union','Lake Washington'].map(name=>({name,outer,holes:[],source:{layer:49,objectIdField:'OBJECTID',objectId:name==='Lake Union'?1:2},level:name==='Lake Union'?5.669:5.715})),
  generatedAt:'2026-07-01T00:01:00+00:00',
  waterLevelPolicy:{version:1,kind:'seasonal-model',asOf:'2026-07-01T00:00:00+00:00',
   lakeWashingtonM:5.715,lakeUnionM:5.669,otherWaterbodies:'lake-washington-model'},
  waterways:[{points:[[0,0],[1,1]],source:{layer:48,objectIdField:'OBJECTID',objectId:7}}],
  demRaster:{horizontalCRS:'EPSG:4326',rowOrder:'north-to-south, west-to-east',requestedSize:[n,n],actualSize:[n,n],
   affine:[d/sx,0,bounds[1],0,-d/sz,bounds[2]],bounds:[bounds[1],bounds[0],bounds[3],bounds[2]],
   sourceBandScale:1,sourceBandOffset:0,sourceBandUnit:null,
   originalValidFraction:1,interpolatedCells:0,interpolationSearchPixels:32},
  nhdQuery:{49:{matchedFeatures:2,retrievedFeatures:2,objectIdField:'OBJECTID',renderedParts:2},48:{matchedFeatures:1,retrievedFeatures:1,objectIdField:'OBJECTID',renderedParts:1}}};
 return {world,terrain};
}
test('fresh and legacy valid data use the browser terrain contract',()=>{
 const {world,terrain}=fixture();
 assert.equal(verifyPublishData(world,terrain,{fresh:true}).nx,501);
 delete terrain.demRaster;delete terrain.nhdQuery;delete terrain.waterLevelPolicy;
 for(const p of [...terrain.water,...terrain.waterways])delete p.source;
 assert.equal(verifyPublishData(world,terrain).water,2);
 assert.throws(()=>verifyPublishData(world,terrain,{fresh:true}),/provenance/);
});
test('reject stale origin and bounds after a world refresh',()=>{
 const {world,terrain}=fixture();
 assert.throws(()=>verifyPublishData({...world,origin:[-122.309,47.655]},terrain),/origin mismatch/);
 assert.throws(()=>verifyPublishData({...world,bounds:[...world.bounds.slice(0,3),-122.29]},terrain),/bounds mismatch/);
});
test('reject nonnumeric, missing and noData elevations',()=>{
 const {world,terrain}=fixture();
 for(const h of [null,NaN,-9999,'12']){
  terrain.grid.heights[0]=h;
  assert.throws(()=>verifyPublishData(world,terrain),/Invalid Seattle DEM/);
 }
 delete terrain.grid.heights[0];
 assert.throws(()=>verifyPublishData(world,terrain),/Invalid Seattle DEM/);
});
test('reject internally aligned but coarse grids',()=>{
 const {world,terrain}=fixture(),g=terrain.grid;
 g.nx=g.nz=500;g.dx=g.dz=4.02;g.x=g.z=-1005+2.01;g.heights=Array(500*500).fill(12);
 const [lon,lat]=world.origin,sx=111320*Math.cos(lat*Math.PI/180),sz=110574;
 world.bounds=terrain.bounds=[lat-1005/sz,lon-1005/sx,lat+1005/sz,lon+1005/sx];
 assert.throws(()=>verifyPublishData(world,terrain),/4 m/);
});
test('reject wrong water datum and collapsed NHD geometry',()=>{
 const {world,terrain}=fixture();
 terrain.waterLevelDatum='unknown';
 assert.throws(()=>verifyPublishData(world,terrain),/NAVD88/);
 terrain.waterLevelDatum='NAVD88';terrain.water[0].outer=[[0,0],[1,1],[2,2],[0,0]];
 assert.throws(()=>verifyPublishData(world,terrain),/polygon/);
});
test('reject inconsistent DEM dimensions and incomplete NHD retrieval',()=>{
 const {world,terrain}=fixture();
 terrain.demRaster.actualSize=[500,501];
 assert.throws(()=>verifyPublishData(world,terrain),/actualSize/);
 terrain.demRaster.actualSize=[501,501];terrain.nhdQuery[48].retrievedFeatures=0;
 assert.throws(()=>verifyPublishData(world,terrain),/Incomplete NHD/);
});
test('reject reversed, rotated or shifted raster provenance despite a valid grid',()=>{
 const {world,terrain}=fixture(),r=terrain.demRaster;
 const original=[...r.affine];
 for(const [index,value] of [[4,-original[4]],[1,0.00001],[2,original[2]+0.0001]]){
  r.affine=[...original];r.affine[index]=value;
  assert.throws(()=>verifyPublishData(world,terrain),/affine/);
 }
 r.affine=original;r.bounds[0]+=0.0001;
 assert.throws(()=>verifyPublishData(world,terrain),/extent/);
});
test('reject inconsistent coverage, excessive noData and missing fresh provenance',()=>{
 const {world,terrain}=fixture(),r=terrain.demRaster,total=terrain.grid.nx*terrain.grid.nz;
 r.interpolatedCells=100;r.originalValidFraction=(total-100)/total;
 assert.equal(verifyPublishData(world,terrain,{fresh:true}).nx,501);
 r.originalValidFraction=1;
 assert.throws(()=>verifyPublishData(world,terrain),/coverage/);
 r.interpolatedCells=Math.ceil(total*.11);r.originalValidFraction=(total-r.interpolatedCells)/total;
 assert.throws(()=>verifyPublishData(world,terrain),/coverage/);
 delete r.originalValidFraction;delete r.interpolatedCells;delete r.interpolationSearchPixels;
 delete r.affine;delete r.bounds;
 assert.equal(verifyPublishData(world,terrain).nx,501);
 assert.throws(()=>verifyPublishData(world,terrain,{fresh:true}),/affine/);
});

test('raw affine and serialized grid must agree even within the geographic extent tolerance',()=>{
 const {world,terrain}=fixture(),g=terrain.grid;
 // Each perturbation is smaller than the browser's 0.3 m extent tolerance.
 for(const [key,delta] of [['x',.08],['z',-.08],['dx',.0002],['dz',-.0002]]){
  const original=g[key];g[key]+=delta;
  assert.throws(()=>verifyPublishData(world,terrain,{fresh:true}),/affine disagrees/);
  g[key]=original;
 }
});
test('accept the producer rounding of affine-derived centers and spacing',()=>{
 const {world,terrain}=fixture(),g=terrain.grid;
 for(const key of ['x','z'])g[key]=Number(g[key].toFixed(3));
 for(const key of ['dx','dz'])g[key]=Number(g[key].toFixed(4));
 assert.equal(verifyPublishData(world,terrain,{fresh:true}).nx,501);
});

test('reject mismatched modeled shoreline levels and missing fresh policy',()=>{
 const {world,terrain}=fixture();
 terrain.water.push({...terrain.water[0],name:'Portage Bay'});
 terrain.water.push({...terrain.water[1],name:''});
 terrain.nhdQuery[49].renderedParts=4;
 assert.equal(verifyPublishData(world,terrain,{fresh:true}).water,4);
 terrain.water[2].level=5.715;
 assert.throws(()=>verifyPublishData(world,terrain,{fresh:true}),/disagrees with level policy/);
 terrain.water[2].level=5.669;
 terrain.water[3].level=5.669;
 assert.throws(()=>verifyPublishData(world,terrain,{fresh:true}),/disagrees with level policy/);
 terrain.water[3].level=5.715;
 delete terrain.waterLevelPolicy;
 assert.throws(()=>verifyPublishData(world,terrain,{fresh:true}),/policy provenance/);
 assert.equal(verifyPublishData(world,terrain).water,4);
});
test('reject invalid modeled lake level metadata and future snapshot relative to import',()=>{
 const {world,terrain}=fixture(),p=terrain.waterLevelPolicy;
 for(const [field,value] of [['lakeUnionM',5.715],['lakeWashingtonM',6],['asOf','2026-07-02T00:00:00Z'],['asOf','invalid'],['kind','gauge-observation']]){
  const original=p[field];p[field]=value;
  assert.throws(()=>verifyPublishData(world,terrain,{fresh:true}),/policy provenance/);
  p[field]=original;
 }
 assert.equal(verifyPublishData(world,terrain,{fresh:true}).water,2);
});

test('NHD polygons and flowlines stay inside the clipped Seattle map extent',()=>{
 const {world,terrain}=fixture();
 terrain.waterways[0].points[1]=[999.0008,-999.0008];
 assert.equal(verifyPublishData(world,terrain,{fresh:true}).flowlines,1);
 terrain.water[0].outer[1]=[1000,0];
 assert.throws(()=>verifyPublishData(world,terrain),/NHD water polygon outside/);
 terrain.water[0].outer[1]=[5,0];
 terrain.water[0].holes=[[[0,0],[0,-1000],[1,1],[0,0]]];
 assert.throws(()=>verifyPublishData(world,terrain),/NHD water polygon outside/);
 terrain.water[0].holes=[];
 terrain.waterways[0].points[1]=[0,1000];
 assert.throws(()=>verifyPublishData(world,terrain),/NHD flowline outside/);
});
test('reject collapsed NHD flowlines while allowing repeated intermediate vertices',()=>{
 const {world,terrain}=fixture();
 terrain.waterways[0].points=[[1,1],[1,1],[1,1]];
 assert.throws(()=>verifyPublishData(world,terrain),/Collapsed NHD flowline/);
 terrain.waterways[0].points.push([2,2]);
 assert.equal(verifyPublishData(world,terrain,{fresh:true}).flowlines,1);
});

test('reject missing or inconsistent NHD source provenance before publishing',()=>{
 const {world,terrain}=fixture(),row=terrain.nhdQuery[49],p=terrain.water[0];
 row.renderedParts=1;
 assert.throws(()=>verifyPublishData(world,terrain),/rendered part provenance/);
 row.renderedParts=2;
 const source=p.source;
 for(const changed of [null,{...source,layer:48},{...source,objectIdField:'OID'},{...source,objectId:'1'}]){
  p.source=changed;
  assert.throws(()=>verifyPublishData(world,terrain),/source identity/);
 }
 p.source=source;row.matchedFeatures=row.retrievedFeatures=1;
 assert.throws(()=>verifyPublishData(world,terrain),/exceed retrieved/);
});
test('accept split source features and older snapshots without source identity',()=>{
 const {world,terrain}=fixture(),row=terrain.nhdQuery[49];
 terrain.water.push({...terrain.water[0]});row.renderedParts=3;
 assert.equal(verifyPublishData(world,terrain,{fresh:true}).water,3);
 for(const layer of ['49','48'])delete terrain.nhdQuery[layer].renderedParts;
 for(const p of [...terrain.water,...terrain.waterways])delete p.source;
 assert.equal(verifyPublishData(world,terrain).water,3);
 assert.throws(()=>verifyPublishData(world,terrain,{fresh:true}),/rendered part provenance/);
});

test('Seattle flowline ribbon stays consistently oriented at reversed mapped stations',()=>{
 const clip=terrainClip([-10,-10,10,10],{parameters:{widthSegments:5,heightSegments:5}});
 const cross=([a,b,c])=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const paths=[
  [[-4,0],[4,0],[-2,0]],
  [[-4,0],[4,0],[-2,.03]],
  [[-4,0],[4,0],[4,0],[-2,-.03]],
  [[4,0],[-4,0],[2,0]],
  [[-4,0],[0,0],[4,2]]
 ];
 for(const points of paths){
  const raw=[],mesh={position:[],uv:[],index:[]};
  const original=JSON.stringify(points);
  appendFlowlineSurface(mesh,points,1,()=>5.08,(tri,emit)=>{raw.push(tri);clip(tri,emit);});
  assert.equal(raw.length,4);
  for(const tri of raw)assert(cross(tri)>0,'Crossed centerline ribbon');
  assert(mesh.index.length>0);
  for(let i=0;i<mesh.index.length;i+=3){
   const tri=mesh.index.slice(i,i+3).map(n=>[mesh.position[n*3],mesh.position[n*3+2]]);
   assert(cross(tri)<0,'Rendered triangle must face upward');
  }
  for(let i=1;i<mesh.position.length;i+=3)assert.equal(mesh.position[i],5.08);
  assert.equal(JSON.stringify(points),original);
 }
});

test('mapped tree nodes reject missing coordinates before terrain or collision sampling',()=>{
 const bad=[Array(2),[5,],[,6],[NaN,2],[2,Infinity],[null,2]];
 // Keep the first two malformed points at length two.
 bad[1].length=2;
 const nodes=bad.map((point,i)=>({id:i+1,point}));
 nodes.push({id:1,point:[2,3]},{id:10,point:[3,3]});
 const queries=[];
 const selected=selectTreeLocations(nodes,[],(x,z)=>{queries.push([x,z]);return false;},walkLine);
 assert.deepEqual(queries,[[2,3],[3,3]]);
 assert.deepEqual(selected.map(t=>t.point),[[2,3],[3,3]]);
 assert.deepEqual(selected.map(t=>t.id),[1,10]);
});
test('tree inventory adapter preserves exact nodes and valid row sampling',()=>{
 const selected=selectTreeLocations([{id:1,point:[0,0]}],[{id:2,points:[[0,0],[24,0]]}],()=>false,walkLine);
 assert.deepEqual(selected.map(t=>[t.point,t.rowSample]),[[[0,0],false],[[4,0],true],[[12,0],true],[[20,0],true]]);
 assert.deepEqual(selectTreeLocations({},null,()=>false,walkLine),[]);
 assert.deepEqual(selectTreeLocations(null,{},()=>false,walkLine),[]);
});


test('mapped street mesh input rejects sparse or invalid vertices without joining across gaps',()=>{
 const valid=[[0,0],[0,0],[5,0],[10,0]];
 assert.equal(validStreetPath(valid),true);
 for(const points of [null,{},[],[[0,0]],[[0,0],,[10,0]],[[0,0],[,0],[10,0]],[[0,0],[5,NaN]],[[0,0],[5,Infinity]],[[0,0],[5,'0']]])assert.equal(validStreetPath(points),false);
 const road=points=>({id:475752925,points,tags:{highway:'footway',footway:'crossing','crossing:markings':'zebra'}});
 for(const points of [[[0,0],,[10,0]],[[0,0],[,0],[10,0]],[[0,0],[5,NaN],[10,0]]])assert.equal(n22CrossingProfile([null,road(points)]),null);
 assert(n22CrossingProfile([null,road([[0,0],[5,0],[10,0]])]));
 assert.equal(n22CrossingProfile(null),null);
});

test('runtime rejects absent or displaced NHD even when optional OSM is valid',()=>{
 const osm=[{points:[[0,0],[10,0]],tags:{waterway:'stream'}}];
 const {terrain}=fixture();
 delete terrain.waterways;
 assert.throws(()=>makeTerrain(null,null,terrain,null,osm),/Invalid Seattle waterway centerline/);
 const fresh=fixture().terrain;
 fresh.waterways[0].points=[[0,0],[1000,0]];
 assert.throws(()=>validateTerrainDataset(fresh),/NHD flowline outside/);
 const polygon=fixture().terrain;
 polygon.water[0].outer=[[0,0],[1000,0],[1000,10],[0,0]];
 assert.throws(()=>validateTerrainDataset(polygon),/NHD water polygon outside/);
 const collapsed=fixture().terrain;
 collapsed.waterways[0].points=[[1,1],[1,1]];
 assert.throws(()=>validateTerrainDataset(collapsed),/Collapsed NHD flowline/);
});
test('optional OSM overlay preserves valid repeated stations but skips collapsed paths',()=>{
 const {terrain}=fixture();
 assert.doesNotThrow(()=>validateTerrainDataset(terrain));
 const valid=[[0,0],[0,0],[1000,0]];
 const ways=[{points:valid,tags:{waterway:'stream',width:'2 m'}},
  {points:[[0,0],[0,0]],tags:{waterway:'stream'}},
  {points:[[0,0],,[2,0]],tags:{waterway:'stream'}},
  {points:[[0,0],[2,0]],tags:{waterway:'stream',tunnel:'culvert'}}];
 const lines=osmWaterwayLines(ways);
 assert.equal(lines.length,1);
 assert.equal(lines[0].points,valid);
 assert.equal(lines[0].width,2);
 assert.equal(terrain.waterways.length,1);
});

test('runtime and publication share the modeled water level policy before mesh creation',()=>{
 const {world,terrain}=fixture();
 assert.doesNotThrow(()=>validateTerrainDataset(terrain));
 terrain.water[0].level=5.715;
 assert.throws(()=>makeTerrain(null,null,terrain),/disagrees with level policy/);
 assert.throws(()=>verifyPublishData(world,terrain),/disagrees with level policy/);
 terrain.water[0].level=5.669;
 terrain.waterLevelPolicy.asOf='invalid';
 assert.throws(()=>validateTerrainDataset(terrain),/policy provenance/);
 delete terrain.waterLevelPolicy;
 assert.doesNotThrow(()=>validateTerrainDataset(terrain));
 assert.throws(()=>validateTerrainDataset(terrain,{fresh:true}),/policy provenance/);
});

// Startup must reject contradictory provenance before any Three.js allocation.
test('runtime refuses corrupted DEM provenance before constructing terrain meshes',()=>{
 for(const [mutate,message] of [
  [d=>{d.demRaster.rowOrder='south-to-north'},/raster provenance/],
  [d=>{d.demRaster.actualSize=[500,501]},/actualSize/],
  [d=>{d.grid.x+=.08},/affine disagrees/],
  [d=>{d.demRaster.originalValidFraction=.5},/coverage/]
 ]){
  const {world,terrain}=fixture();mutate(terrain);
  assert.throws(()=>makeTerrain(null,null,terrain,null),message);
  assert.throws(()=>verifyPublishData(world,terrain),message);
 }
});

test('runtime refuses contradictory NHD source identity before constructing meshes',()=>{
 for(const [mutate,message] of [
  [d=>{d.nhdQuery[48].retrievedFeatures=0},/Incomplete NHD/],
  [d=>{d.nhdQuery[49].renderedParts=1},/rendered part provenance/],
  [d=>{d.waterways[0].source.layer=49},/source identity/],
  [d=>{d.water[0].source=null},/source identity/],
  [d=>{d.nhdQuery[49].matchedFeatures=d.nhdQuery[49].retrievedFeatures=1},/exceed retrieved/]
 ]){
  const {world,terrain}=fixture();mutate(terrain);
  assert.throws(()=>makeTerrain(null,null,terrain),message);
  assert.throws(()=>verifyPublishData(world,terrain),message);
 }
});
test('shared NHD validation allows split features and legacy snapshots',()=>{
 const {world,terrain}=fixture();
 terrain.water.push({...terrain.water[0]});terrain.nhdQuery[49].renderedParts=3;
 assert.equal(verifyPublishData(world,terrain,{fresh:true}).water,3);
 assert.doesNotThrow(()=>verifyNhdProvenance(terrain));
 delete terrain.nhdQuery;
 for(const p of [...terrain.water,...terrain.waterways])delete p.source;
 assert.doesNotThrow(()=>verifyNhdProvenance(terrain));
 assert.throws(()=>verifyNhdProvenance(terrain,{fresh:true}),/Incomplete NHD/);
});

test('browser and publication reject incompatible world/DEM pairing and coarse sampling',()=>{
 const {world,terrain}=fixture(),g=terrain.grid;
 assert.doesNotThrow(()=>verifyWorldTerrainCompatibility(world,terrain));
 for(const field of ['origin','bounds']){
  const changed={...world,[field]:world[field].map((v,i)=>i===0?v+.001:v)};
  assert.throws(()=>verifyWorldTerrainCompatibility(changed,terrain),new RegExp(field+' mismatch'));
 }
 for(const [key,value] of [['nx',499],['nz',499],['dx',4.02],['dz',4.02],['dx',0],['dz',NaN],['nx',500.5]]){
  const original=g[key];g[key]=value;
  assert.throws(()=>verifyWorldTerrainCompatibility(world,terrain),/4 m/);
  g[key]=original;
 }
 assert.throws(()=>verifyWorldTerrainCompatibility(world,{...terrain,grid:null}),/4 m/);
 assert.doesNotThrow(()=>verifyWorldTerrainCompatibility(world,terrain));
});

test('world/DEM compatibility rejects identical malformed georeferences',()=>{
 const {world,terrain}=fixture();
 for(const [field,length] of [['origin',2],['bounds',4]]){
  const bad=[undefined,null,[],Array(length),Array(length).fill(null),
   Array(length).fill(NaN),Array(length).fill(Infinity),Array(length).fill('1')];
  for(const value of bad)
   assert.throws(()=>verifyWorldTerrainCompatibility({...world,[field]:value},{...terrain,[field]:value}),new RegExp(field+' mismatch'));
 }
 for(const bounds of [[48,-123,47,-122],[47,-122,48,-123],[47,-123,48,-122.5]]){
  assert.throws(()=>verifyWorldTerrainCompatibility({...world,bounds},{...terrain,bounds}),/Invalid Seattle terrain bounds/);
 }
 assert.doesNotThrow(()=>verifyWorldTerrainCompatibility(world,terrain));
});

test('water raster row cache preserves point lookup at shores, holes, overlaps and fallback',()=>{
 const ring=(x,z,w,h)=>[[x,z],[x+w,z],[x+w,z+h],[x,z+h],[x,z]];
 const polygons=[
  {name:'outer',level:5.669,outer:ring(-260,-140,530,280),holes:[ring(-10,-10,20,20)]},
  {name:'overlap',level:5.715,outer:[[-50,-50],[190,-25],[40,160],[-50,-50]],holes:[]},
  {name:'concave',level:5.2,outer:[[300,0],[430,0],[430,80],[370,80],[370,170],[300,170],[300,0]],holes:[]}
 ];
 for(const fallback of [false,true]){
  const input=fallback?[...polygons,{name:'large',level:5.1,outer:ring(-1e5,-1e5,2e5,2e5),holes:[]}]:polygons;
  const lookup=makeWaterLookup(input.map(waterBounds));
  for(const z of [...Array.from({length:101},(_,i)=>-200+i*4),-140,-50,-25,-10,0,10,80,140,160,170]){
   const row=lookup.forRow(z);
   for(const x of [...Array.from({length:201},(_,i)=>-300+i*4),-260,-50,-10,0,10,270,300,370,430]){
    assert.equal(row(x),lookup(x,z),'row mismatch at '+x+','+z);
   }
  }
 }
});

test('runtime and publication validate decoded DEM band provenance without reapplying scale',()=>{
 const {world,terrain}=fixture(),r=terrain.demRaster;
 const values=[['sourceBandScale',0],['sourceBandScale',-1],['sourceBandScale','1'],
  ['sourceBandScale',null],['sourceBandScale',Infinity],['sourceBandOffset',null],
  ['sourceBandOffset',NaN],['sourceBandOffset','0'],['sourceBandUnit','ft'],
  ['sourceBandUnit',' '],['sourceBandUnit',0],['sourceBandUnit',false]];
 for(const [key,value] of values){
  const saved=r[key];r[key]=value;
  assert.throws(()=>verifyPublishData(world,terrain),/elevation band provenance/);
  assert.throws(()=>makeTerrain(null,null,terrain),/elevation band provenance/);
  r[key]=saved;
 }
 for(const unit of [null,'','m',' Metres ','METER']){
  r.sourceBandScale=.1;r.sourceBandOffset=10;r.sourceBandUnit=unit;
  assert.equal(verifyPublishData(world,terrain,{fresh:true}).min,12);
 }
 delete r.sourceBandUnit;
 assert.throws(()=>verifyPublishData(world,terrain),/elevation band provenance/);
 delete r.sourceBandScale;delete r.sourceBandOffset;
 assert.equal(verifyPublishData(world,terrain).nx,501);
 assert.throws(()=>verifyPublishData(world,terrain,{fresh:true}),/elevation band provenance/);
});
