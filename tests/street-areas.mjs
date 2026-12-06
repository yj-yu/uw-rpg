import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {appendPedestrianArea,buildStreets,streetVisualWidth} from '../systems/streets.js';
import {terrainClip} from '../systems/landcover.js';

const world=JSON.parse(fs.readFileSync(new URL('../data/world.json',import.meta.url),'utf8'));
const blank=()=>({position:[],uv:[],index:[]});
const flat=(ring,emit)=>emit(ring);
const h=(x,z)=>.2*x+.3*z;
const tag={area:'yes',highway:'pedestrian'};
function area(ring){
 const [x,z]=ring[0];
 return Math.abs(ring.slice(1,-1).reduce((a,p,i)=>{
  const q=ring[i+2];
  return a+(p[0]-x)*(q[1]-z)-(p[1]-z)*(q[0]-x);
 },0))/2;
}
function checkMesh(mesh,expected,height,offset){
 let total=0;
 for(let j=0;j<mesh.position.length;j+=3){
  const [x,y,z]=mesh.position.slice(j,j+3);
  assert(Math.abs(y-height(x,z)-offset)<1e-5);
 }
 for(let i=0;i<mesh.index.length;i+=3){
  const [a,b,c]=mesh.index.slice(i,i+3).map(k=>mesh.position.slice(3*k,3*k+3));
  const signed=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
  assert(signed<0,'upward facing, nondegenerate triangle');
  total-=signed/2;
 }
 assert(Math.abs(total-expected)<Math.max(1e-5,expected*1e-6),'filled polygon area');
}
const concave=[[0,0],[8,0],[8,4],[4,4],[4,8],[0,8],[0,0]];
const grid=new T.PlaneGeometry(8,8,2,2);
const drape=terrainClip([0,0,8,8],grid);
for(const ring of [concave,[...concave].reverse()]){
 const d=blank();
 assert(appendPedestrianArea(T,d,ring,tag,h,.062,drape));
 checkMesh(d,48,h,.062);
}
for(const bad of [{area:'no'},{bridge:'yes'},{tunnel:'yes'},{indoor:'yes'},{footway:'crossing'},{highway:'residential'}]){
 const d=blank();
 assert(!appendPedestrianArea(T,d,concave,{...tag,...bad},h,.062,drape));
 assert.equal(d.index.length,0);
}
assert(!appendPedestrianArea(T,blank(),concave.slice(0,-1),tag,h,.062,drape));
assert(!appendPedestrianArea(T,blank(),concave,tag,h,.062,null));
const matched=[];
for(const road of world.roads){
 const d=blank();
 if(!appendPedestrianArea(T,d,road.points,road.tags,h,.062,flat))continue;
 matched.push(road.id);
 checkMesh(d,area(road.points),h,.062);
}
for(const id of [369723296,442480345,1106230019])assert(matched.includes(id),'mapped plaza '+id);
// Exercise the actual scene builder, not just the helper. A 48m² L-shaped
// plaza must fill its footprint without a perimeter road or fake centerline.
const ground=new T.BufferGeometry();
ground.parameters={widthSegments:2,heightSegments:2};
ground.setAttribute('position',new T.Float32BufferAttribute([0,0,0,8,0,8],3));
const scene=new T.Scene();
buildStreets(T,scene,[{id:1,points:concave,tags:{...tag,surface:'concrete'}}],h,ground);
const mesh=scene.getObjectByName('DEM-draped street concrete');
assert(mesh);
assert.equal(scene.children.length,1);
checkMesh({position:Array.from(mesh.geometry.attributes.position.array),index:Array.from(mesh.geometry.index.array)},48,h,.062+0);
console.log('Verified mapped filled pedestrian areas:',matched.length);

 // KAIST lane count parity: ordinary one-way roads only. All values are
 // visual estimates; explicit OSM widths and complex road tags win.
 const oneWay={highway:'residential',oneway:'yes',lanes:'1'};
 const close=(a,b)=>assert(Math.abs(a-b)<1e-9);
 close(streetVisualWidth(oneWay),3.45);
 close(streetVisualWidth({...oneWay,oneway:'-1',lanes:'2'}),6.5);
 close(streetVisualWidth({...oneWay,width:'12 ft'}),3.6576);
 for(const extra of [{bridge:'yes'},{tunnel:'culvert'},{indoor:'yes'},{area:'yes'},
  {covered:'yes'},{layer:'1'},{parking:'lane'},{shoulder:'yes'},
  {'lanes:forward':'1'},{width:'unknown'},{oneway:'no'},{lanes:'3'},{lanes:undefined}]){
  close(streetVisualWidth({...oneWay,...extra}),6);
 }
 close(streetVisualWidth({highway:'service',service:'driveway',oneway:'yes',lanes:'1'}),3.35);
 close(streetVisualWidth({highway:'service',service:'parking_aisle',oneway:'yes',lanes:'1'}),4.5);
 for(const road of world.roads)assert(Number.isFinite(streetVisualWidth(road.tags))&&streetVisualWidth(road.tags)>0);
 for(const id of [4921004,4921005,6342970]){
  const road=world.roads.find(r=>r.id===id);
  assert(road,'mapped Seattle road '+id);
  close(streetVisualWidth(road.tags),Number(road.tags.lanes)*3.05+.4);
 }
 console.log('Verified ordinary Seattle one-way lane-width defaults');
