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


// SNU raised-deck pavement shares the adjoining material grain. N22 uses
// UW's existing KAIST-derived concrete map, not the donor asphalt material.
// Exercise both real OSM identity and rotated synthetic profiles.
import {n22CrossingProfile} from '../systems/streets.js';
import {createStreetWetness} from '../systems/street-wetness.js';
{
 const mapped=world.roads.find(r=>Number(r.id)===475752925);
 assert(mapped,'N22 mapped crossing exists');
 const fixture=(points)=>({id:475752925,points,tags:{highway:'footway',footway:'crossing','crossing:markings':'zebra'}});
 for(const crossing of [mapped,fixture([[5,10],[10,10],[15,10]]),fixture([[10,5],[10,10],[10,15]])]){
  const xs=crossing.points.map(p=>p[0]),zs=crossing.points.map(p=>p[1]);
  const x0=Math.min(...xs)-8,x1=Math.max(...xs)+8,z0=Math.min(...zs)-8,z1=Math.max(...zs)+8;
  const terrain=new T.BufferGeometry();
  terrain.parameters={widthSegments:8,heightSegments:8};
  terrain.setAttribute('position',new T.Float32BufferAttribute([x0,0,z0,x1,0,z1],3));
  const roads=[crossing,{id:1,points:[[x0+2,z0+2],[x1-2,z0+2]],tags:{highway:'footway',footway:'sidewalk',surface:'concrete'}}];
  const profile=n22CrossingProfile(roads);
  assert(profile,'three-point N22 profile');
  const height=(x,z)=>.05*(x-x0)+.08*(z-z0);
  const scene=new T.Scene(),wet=createStreetWetness();
  buildStreets(T,scene,roads,height,terrain,wet,new Map(),profile);
  const pavement=scene.getObjectByName('DEM-draped street concrete');
  assert(pavement?.material.map?.isDataTexture,'shared procedural pavement map');
  const map=pavement.material.map;
  const group=scene.getObjectByName('N22 raised crossing and tactile paving');
  assert(group);
  const deck=group.getObjectByName('Concrete crossing deck'),ramp=group.getObjectByName('Sloped approaches to crossing');
  for(const mesh of [deck,ramp]){
   assert(mesh?.isMesh);
   assert.equal(mesh.material.map,map,'reuse the exact texture object; no additional texture allocation');
   const p=mesh.geometry.attributes.position,u=mesh.geometry.attributes.uv;
   assert.equal(u.count,p.count);
   for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    assert(Math.abs(u.getX(i)-x*.5)<1e-4&&Math.abs(u.getY(i)-z*.5)<1e-4,'same world-space UV scale as road');
    assert(Math.abs(p.getY(i)-height(x,z)-profile.lift(x,z)-.062)<1e-4,'existing DEM/raised height');
   }
   assert(mesh.geometry.index.count>0);
  }
  for(const name of ['Paired white crosswalk bars','Tactile warning panels','Tactile warning domes']){
   assert.equal(group.getObjectByName(name)?.material.map,null,'paint and tactile material unchanged');
  }
  const dry=deck.material.color.clone(),rough=deck.material.roughness;
  wet.update(20,.65);
  assert(deck.material.color.equals(dry.clone().multiplyScalar(.7)),'existing SNU wet tint');
  assert(Math.abs(deck.material.roughness-(rough-.45))<1e-9);
  assert.equal(deck.material.map,map,'wetness does not replace map');
  wet.update(120,0);
  assert(deck.material.color.equals(dry),'dry tint restored');
  assert.equal(deck.material.roughness,rough);
  assert.equal(deck.material.map,map);
 }
 console.log('N22 mapped and rotated crossings: shared concrete texture, UVs, DEM and wet/dry checks passed');
}


// The KAIST-derived raw lane count guard also applies to directional lane
// counts. A malformed tag must not move the opposing divider or create a
// two-way left-turn lane; keep the established centered fallback.
import {opposingLaneDivider,sharedTurnBounds,streetLaneCount} from '../systems/streets.js';
{
 const badValues=['0x1','1e0','1.0',' 1','1 ','+1','01','','1;2',true,0,NaN,Infinity];
 for(const bad of badValues){
  assert.equal(opposingLaneDivider({lanes:'4','lanes:forward':bad,'lanes:backward':'3'},4,12),0);
  assert.equal(opposingLaneDivider({lanes:'4','lanes:backward':bad},4,12),0);
  assert.equal(sharedTurnBounds({'lanes:forward':bad,'lanes:backward':'1','lanes:both_ways':'1','turn:lanes:both_ways':'left'},3,9),null);
 }
 for(let n=2;n<=8;n++)for(let f=1;f<n;f++){
  assert.equal(opposingLaneDivider({lanes:String(n),'lanes:forward':String(f),'lanes:backward':String(n-f)},n,12),12*(.5-f/n));
 }
 assert.equal(opposingLaneDivider({lanes:'4','lanes:both_ways':'unknown','lanes:forward':'1','lanes:backward':'3'},4,12),0);
 assert.equal(streetLaneCount({highway:'residential',lanes:'999999999999999999999999'}),2);
 const shared=sharedTurnBounds({'lanes:forward':'1','lanes:backward':'1','lanes:both_ways':'1','turn:lanes:both_ways':'left'},3,9);
 assert(Math.abs(shared[0]+1.5)<1e-9&&Math.abs(shared[1]-1.5)<1e-9);
 console.log('Directional lane counts: strict OSM integers and valid split parity');
}


// The same concrete seam should remain visible when OSM inserts a vertex
// inside the band. Verify both sidewalk and campus-road spacing using the
// actual Three.js scene builder and the existing sloping DEM clipper.
import {concreteJointIntervals} from '../systems/streets.js';
{
 const close=(actual,expected)=>assert(Math.abs(actual-expected)<1e-9);
 for(const spacing of [1.8,4.5]){
  const total=spacing*3+.5;
  const cuts=[0,spacing,spacing*2+.02,spacing*3-.01,total];
  const whole=concreteJointIntervals(0,total,spacing);
  const pieces=cuts.slice(1).flatMap((end,i)=>concreteJointIntervals(cuts[i],end-cuts[i],spacing));
  close(whole.reduce((sum,[a,b])=>sum+b-a,0),3*.052);
  close(pieces.reduce((sum,[a,b])=>sum+b-a,0),3*.052);
  assert.equal(pieces.length,6,'both sides of each split seam survive');
  assert.deepEqual(concreteJointIntervals(0,spacing-.1,spacing),[]);
  assert.deepEqual(concreteJointIntervals(0,0,spacing),[]);
 }
 const terrain=new T.BufferGeometry();
 terrain.parameters={widthSegments:4,heightSegments:4};
 terrain.setAttribute('position',new T.Float32BufferAttribute([0,0,0,24,0,16],3));
 const fixtures=[
  {spacing:1.8,tags:{highway:'footway',footway:'sidewalk',surface:'concrete'}},
  {spacing:4.5,tags:{highway:'residential',name:'Stevens Way',surface:'concrete',sidewalk:'no'}}
 ];
 for(const {spacing,tags} of fixtures){
  const length=spacing*3+.5;
  for(const stations of [[0,length],[0,spacing,spacing*2+.02,spacing*3-.01,length]]){
   const scene=new T.Scene();
   buildStreets(T,scene,[{id:17,tags,points:stations.map(s=>[2+s,8])}],h,terrain);
   const joints=scene.getObjectByName('DEM-draped street joint');
   assert(joints,'concrete seam geometry');
   checkMesh({position:Array.from(joints.geometry.attributes.position.array),index:Array.from(joints.geometry.index.array)},
    3*.052*streetVisualWidth(tags)*.97,h,(spacing===1.8?.045:.039)+.02);
  }
 }
 console.log('DEM concrete joint area and slope invariant under OSM vertex subdivision');
}


// DEM-draped paint is clipped by the same polygon fan as pavement. Splitting
// a straight OSM way inside a stripe must not erase its short end fragment.
{
 const terrain=new T.BufferGeometry();
 terrain.parameters={widthSegments:4,heightSegments:4};
 terrain.setAttribute('position',new T.Float32BufferAttribute([0,0,0,32,0,16],3));
 function checkPaint(tags,stations,expected,offset){
  const scene=new T.Scene();
  buildStreets(T,scene,[{id:17,tags,points:stations.map(s=>[2+s,8])}],h,terrain);
  const paint=scene.getObjectByName('DEM-draped street white');
  assert(paint,'mapped white paint');
  checkMesh({position:Array.from(paint.geometry.attributes.position.array),index:Array.from(paint.geometry.index.array)},expected,h,offset);
 }
 for(const [marking,count,fraction] of [['zebra',4,.9],['zebra:double',4,.74],['zebra:paired',3,.9]]){
  const tags={highway:'footway',footway:'crossing','crossing:markings':marking};
  for(const stations of [[0,3.2],[0,.37,1.45,1.93,2.71,3.2]])
   checkPaint(tags,stations,count*.34*streetVisualWidth(tags)*fraction,.091);
 }
 const tags={highway:'residential',oneway:'yes',lanes:'2',sidewalk:'no'};
 for(const stations of [[0,20],[0,2.98,9.02,11.98,18.02,20]])
  checkPaint(tags,stations,.1*8,.095);
 console.log('DEM zebra and lane paint area is invariant under OSM vertex subdivision');
}


// KAIST-derived DEM clipping can retain short mapped pavement segments.
// Do not drop an entire short OSM edge and advance later markings from
// the wrong station. Coordinates remain unchanged; no bridge box changes.
{
 const terrain=new T.BufferGeometry();
 terrain.parameters={widthSegments:4,heightSegments:4};
 terrain.setAttribute('position',new T.Float32BufferAttribute([0,0,0,32,0,16],3));
 const meshData=mesh=>({position:Array.from(mesh.geometry.attributes.position.array),index:Array.from(mesh.geometry.index.array)});
 const verify=(road,material,expected,offset)=>{
  const scene=new T.Scene();
  buildStreets(T,scene,[road],h,terrain);
  const mesh=scene.getObjectByName('DEM-draped street '+material);
  assert(mesh,'short mapped edge retains pavement');
  checkMesh(meshData(mesh),expected,h,offset);
  return scene;
 };
 // These two actual Seattle OSM ways have a leading edge under 5 cm.
 // Translate just that edge into the synthetic DEM to isolate it from bends.
 for(const [id,material] of [[607284815,'pavers'],[1117930001,'concrete']]){
  const mapped=world.roads.find(r=>r.id===id);
  assert(mapped,'mapped short-edge road '+id);
  const [a,b]=mapped.points;
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
  assert(len>=.001&&len<.050001,'mapped short edge');
  const points=[[8,8],[8+b[0]-a[0],8+b[1]-a[1]]];
  for(const p of [points,[...points].reverse()]){
   verify({...mapped,points:p},material,len*streetVisualWidth(mapped.tags),.062);
  }
 }
 const tags={highway:'residential',oneway:'yes',lanes:'2',sidewalk:'no'};
 for(const stations of [[0,20],[0,.02,.02,2.98,3.02,9.02,11.98,18.02,20]]){
  const scene=verify({id:17,tags,points:stations.map(s=>[2+s,8])},'asphalt',20*streetVisualWidth(tags),.055);
  const paint=scene.getObjectByName('DEM-draped street white');
  assert(paint,'lane paint');
  checkMesh(meshData(paint),.8,h,.095);
 }
 // A short bridge or non-DEM strip still follows the existing box cutoff.
 for(const [ground,extra] of [[terrain,{bridge:'yes'}],[null,{}]]){
  const scene=new T.Scene();
  buildStreets(T,scene,[{id:17,tags:{highway:'footway',...extra},points:[[8,8],[8.02,8]]}],h,ground);
  assert.equal(scene.children.length,0);
 }
 console.log('Short mapped OSM edges: pavement, lane station, duplicate vertex and bridge fallback checks');
}

 
// The existing KAIST-derived independent bridge ribbon must take precedence
// over terrain draping when an OSM refresh loses or changes bridge metadata.
// The supplied deck is a synthetic regression fixture, not a Seattle survey.
{
 const terrain=new T.BufferGeometry();
 terrain.parameters={widthSegments:4,heightSegments:4};
 terrain.setAttribute('position',new T.Float32BufferAttribute([0,0,0,32,0,32],3));
 const deck=(x,z)=>20+.1*x;
 const decks=new Map([['17',{deck}]]);
 const verify=(tags,points)=>{
  const scene=new T.Scene();
  const bins=buildStreets(T,scene,[{id:17,tags,points}],h,terrain,null,decks);
  const motor=tags.highway==='residential',kind=motor?'asphalt':'concrete';
  for(const k of [kind,'railLower','railUpper','railPost',...(motor?['walk','curb','white']:[])]){
   assert(bins[k].length,'reviewed deck keeps '+k);
   assert(scene.getObjectByName('Street '+k),'deck uses raised instance mesh '+k);
  }
  assert(!scene.children.some(o=>o.name.startsWith('DEM-draped street ')),'reviewed deck cannot drape onto the ground');
  for(const [x,y,z] of bins[kind])assert(Math.abs(y-deck(x,z)-(motor?.035:.042))<1e-7,'deck elevation');
 };
 for(const bridge of [undefined,'no','yes','viaduct']){
  const extra=bridge===undefined?{}:{bridge};
  for(const points of [[[4,8],[16,8]],[[16,8],[4,8]]]){
   verify({highway:'footway',surface:'concrete',...extra},points);
   verify({highway:'residential',surface:'asphalt',oneway:'yes',lanes:'2',sidewalk:'both',...extra},points);
  }
  verify({highway:'footway',surface:'concrete',area:'yes',...extra},[[4,4],[12,4],[12,12],[4,12],[4,4]]);
 }
 console.log('Reviewed deck takes precedence over DEM and pedestrian area rendering');
}


// A reviewed elevated crossing must not cut paint from an unrelated ground
// street when an OSM refresh loses the bridge tag. Synthetic shared-node
// fixtures exercise the actual Three.js builder, not a Seattle survey.
{
 const terrain=new T.BufferGeometry();
 terrain.parameters={widthSegments:4,heightSegments:4};
 terrain.setAttribute('position',new T.Float32BufferAttribute([0,0,0,32,0,32],3));
 const host={id:10,points:[[2,16],[16,16],[30,16]],
  tags:{highway:'residential',lanes:'2',sidewalk:'no'}};
 const deck=(x,z)=>20+.1*x;
 const decks=new Map([['17',{deck}]]);
 const render=(roads,decks,ground)=>{
  const scene=new T.Scene();
  const bins=buildStreets(T,scene,roads,h,ground,null,decks);
  const mesh=scene.getObjectByName('DEM-draped street yellow');
  return ground?{p:Array.from(mesh.geometry.attributes.position.array),i:Array.from(mesh.geometry.index.array)}:bins.yellow;
 };
 for(const ground of [null,terrain]){
  const baseline=render([host],new Map(),ground);
  for(const highway of ['footway','cycleway'])for(const marking of ['zebra','ladder','lines']){
   const crossing={id:17,points:[[16,10],[16,16],[16,22]],
    tags:{highway,[highway]:'crossing','crossing:markings':marking}};
   const groundPaint=render([host,crossing],new Map(),ground);
   assert.notDeepEqual(groundPaint,baseline,'ordinary crossing still clears ground paint');
   for(const bridge of [undefined,'no','yes','viaduct']){
    const elevated={...crossing,tags:{...crossing.tags,bridge}};
    assert.deepEqual(render([host,elevated],decks,ground),baseline,'reviewed deck leaves ground paint intact');
   }
   const actual={...crossing,id:18};
   assert.deepEqual(render([host,crossing,actual],decks,ground),groundPaint,'real at-grade crossing keeps its gap');
  }
 }
 console.log('Reviewed bridge crossing does not clear at-grade lane paint');
}


// A hidden or degenerate crossing must not erase visible lane markings.
// The fixtures are synthetic and use the same DEM/box segment thresholds
// as the renderer; no surveyed Seattle geometry is inferred.
{
 const terrain=new T.BufferGeometry();
 terrain.parameters={widthSegments:4,heightSegments:4};
 terrain.setAttribute('position',new T.Float32BufferAttribute([0,0,0,32,0,32],3));
 const host={id:10,points:[[2,16],[16,16],[30,16]],
  tags:{highway:'residential',lanes:'2',sidewalk:'no'}};
 const render=(roads,ground)=>{
  const scene=new T.Scene();
  const bins=buildStreets(T,scene,roads,h,ground);
  const mesh=scene.getObjectByName('DEM-draped street yellow');
  return ground?{p:Array.from(mesh.geometry.attributes.position.array),i:Array.from(mesh.geometry.index.array)}:bins.yellow;
 };
 for(const ground of [null,terrain]){
  const baseline=render([host],ground);
  for(const marking of ['zebra','ladder','lines']){
   const tags={highway:'footway',footway:'crossing','crossing:markings':marking};
   const crossing={id:17,points:[[16,10],[16,16],[16,22]],tags};
   const visible=render([host,crossing],ground);
   assert.notDeepEqual(visible,baseline,'visible crossing still clears lane paint');
   for(const highway of ['proposed','construction','raceway','corridor','elevator',undefined]){
    assert.deepEqual(render([host,{...crossing,tags:{...tags,highway}}],ground),baseline,'hidden crossing must not clear lane paint');
   }
   for(const points of [[[16,16]],[[16,16],[16,16]],[[16,16],[16,16.0001]]]){
    assert.deepEqual(render([host,{...crossing,points}],ground),baseline,'non-rendered segment must not clear lane paint');
   }
   const short={...crossing,points:[[16,16],[16,16.01]]};
   if(ground)assert.notDeepEqual(render([host,short],ground),baseline,'DEM-eligible short segment');
   else assert.deepEqual(render([host,short],ground),baseline,'box-ineligible short segment');
  }
 }
 console.log('Only renderable crossing segments contribute lane paint clearance');
}


// Keep the reviewed N22 surface attached to the original at-grade OSM way.
// A refreshed tag or distorted three-point geometry must not spawn a raised
// crossing (or its lift) on an indoor, elevated or unrelated road.
{
 const mapped=world.roads.find(r=>Number(r.id)===475752925);
 assert(n22CrossingProfile([mapped]),'existing N22 OSM geometry remains eligible');
 for(const angle of [0,.4,1.4,2.8,4,5.4]){
  const p=(u,v)=>[10+u*Math.cos(angle)-v*Math.sin(angle),20+u*Math.sin(angle)+v*Math.cos(angle)];
  const road={...mapped,points:[p(-4,0),p(0,0),p(5,0)]};
  assert(n22CrossingProfile([road]),'rotated valid span');
  for(const tags of [{highway:'construction'},{highway:'proposed'},{highway:'path'},
   {bridge:'yes'},{layer:'1'},{layer:'-1'},{layer:'bad'},{tunnel:'yes'},{indoor:'yes'},{area:'yes'}]){
   assert.equal(n22CrossingProfile([{...road,tags:{...road.tags,...tags}}]),null);
  }
  for(const points of [[p(-4,0),p(6,0),p(5,0)],[p(-4,0),p(-4,0),p(5,0)],
   [p(-4,0),p(0,2),p(5,0)],[p(-4,0),[NaN,0],p(5,0)]]){
   assert.equal(n22CrossingProfile([{...road,points}]),null);
  }
 }
 console.log('N22 profile rejects hidden, grade-separated and invalid spans');
}


// Ground-only bicycle symbols must not be painted under a bridge or on an
// indoor/nonzero-layer road. Ordinary road geometry remains independent.
{
 const terrain=new T.BufferGeometry();
 terrain.parameters={widthSegments:4,heightSegments:4};
 terrain.setAttribute('position',new T.Float32BufferAttribute([0,0,0,80,0,80],3));
 const road={id:90,points:[[4,40],[76,40]],tags:{
  highway:'residential',name:'Stevens Way',oneway:'yes',lanes:'1',
  sidewalk:'no',cycleway:'shared_lane'}};
 const render=(extra,decks=new Map(),shared=true)=>{
  const scene=new T.Scene();
  const tags={...road.tags,...extra};
  if(!shared)delete tags.cycleway;
  buildStreets(T,scene,[{...road,tags}],h,terrain,null,decks);
  const mesh=scene.getObjectByName('DEM-draped street white');
  return mesh?.geometry.index.count??0;
 };
 for(const extra of [{},{bridge:'no',layer:'0',indoor:'no',tunnel:'no',area:'no'},{layer:'+0'}]){
  assert(render(extra)>0,'ordinary mapped shared lanes retain bicycle symbols');
  assert.equal(render(extra,new Map(),false),0);
 }
 for(const extra of [{bridge:'yes'},{bridge:'viaduct'},{layer:'1'},{layer:'-1'},
   {layer:'bad'},{indoor:'yes'},{area:'yes'},{tunnel:'culvert'}]){
  assert.equal(render(extra),0,'no ground symbols for '+JSON.stringify(extra));
 }
 assert.equal(render({},new Map([['90',{deck:()=>20}]])),0,'reviewed deck stays separate');
 console.log('Ground-only shared bicycle lane symbols respect bridge and OSM layer metadata');
}

// Malformed optional OSM paths cannot create crossing paint gaps or prevent
// a valid mapped plaza from rendering. The source inventory remains intact.
{
 const good={id:1,points:concave,tags:{...tag,surface:'concrete'}};
 const bad={id:475752925,points:[[0,0],,[8,0]],tags:{highway:'footway',footway:'crossing','crossing:markings':'zebra'}};
 const roads=[null,bad,good,{id:3,points:[[0,0],[,4]],tags:{highway:'residential'}}];
 const scene=new T.Scene();
 buildStreets(T,scene,roads,h,ground);
 const mesh=scene.getObjectByName('DEM-draped street concrete');
 assert(mesh);
 assert.equal(scene.children.length,1);
 checkMesh({position:Array.from(mesh.geometry.attributes.position.array),index:Array.from(mesh.geometry.index.array)},48,h,.062);
 assert.equal(roads.length,4);
 assert.equal(1 in bad.points,false);
 console.log('Malformed street paths leave valid DEM-draped plaza intact');
}


// The two reviewed Rainier Vista signs are ground-only objects; do not
// generate them under a deck or after a malformed OSM geometry refresh.
import {rainierCrossingSignPoses} from '../systems/streets.js';
{
 for(const id of [313298244,369723301]){
  const road=world.roads.find(r=>Number(r.id)===id);
  assert(road,'mapped Rainier Vista crossing '+id);
  const [a,[x,z],b]=road.points,length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const dx=(b[1]-a[1])/length,dz=(a[0]-b[0])/length;
  const original=[-1,1].map(sign=>({x:x+dx*sign*2.65,z:z+dz*sign*2.65,yaw:Math.atan2(dx,dz)}));
  assert.deepEqual(rainierCrossingSignPoses(road),original);
  assert.deepEqual(rainierCrossingSignPoses({...road,tags:{...road.tags,bridge:'no',layer:'+0',indoor:'no',area:'no',tunnel:'no'}}),original);
  for(const extra of [{bridge:'yes'},{layer:'1'},{layer:'-1'},{layer:'bad'},
   {indoor:'yes'},{area:'yes'},{tunnel:'culvert'},{tunnel:'building_passage'},
   {highway:'construction'},{highway:'path'},{footway:'sidewalk'}]){
   assert.deepEqual(rainierCrossingSignPoses({...road,tags:{...road.tags,...extra}}),[]);
  }
  assert.deepEqual(rainierCrossingSignPoses(road,()=>20),[]);
  for(const points of [[a,a,b],[a,b,b],[a,[NaN,z],b],[a,[2*b[0]-a[0],2*b[1]-a[1]],b],[a,b]]){
   assert.deepEqual(rainierCrossingSignPoses({...road,points}),[]);
  }
 }
 console.log('Rainier Vista sign poses preserve mapped geometry and reject invalid grade/anchors');
}
