import assert from 'node:assert/strict';
import {test} from 'node:test';
import {verifyPublishData} from './verify_publish_data.mjs';

function fixture(){
 const origin=[-122.308,47.655],sx=111320*Math.cos(origin[1]*Math.PI/180),sz=110574;
 const bounds=[origin[1]-999/sz,origin[0]-999/sx,origin[1]+999/sz,origin[0]+999/sx];
 const n=501,d=1998/n,outer=[[0,0],[5,0],[5,5],[0,0]];
 const world={origin,bounds};
 const terrain={origin:[...origin],bounds:[...bounds],waterLevelDatum:'NAVD88',
  grid:{nx:n,nz:n,x:-999+d/2,z:-999+d/2,dx:d,dz:d,verticalDatum:'NAVD88',heights:Array(n*n).fill(12)},
  water:['Lake Union','Lake Washington'].map(name=>({name,outer,holes:[],level:5})),
  waterways:[{points:[[0,0],[1,1]]}],
  demRaster:{horizontalCRS:'EPSG:4326',rowOrder:'north-to-south, west-to-east',requestedSize:[n,n],actualSize:[n,n]},
  nhdQuery:{49:{matchedFeatures:2,retrievedFeatures:2},48:{matchedFeatures:1,retrievedFeatures:1}}};
 return {world,terrain};
}
test('fresh and legacy valid data use the browser terrain contract',()=>{
 const {world,terrain}=fixture();
 assert.equal(verifyPublishData(world,terrain,{fresh:true}).nx,501);
 delete terrain.demRaster;delete terrain.nhdQuery;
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
