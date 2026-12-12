import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {roadGrain} from '../../systems/streets.js';
import {villageGroundCoverValid,configureVillageSeatLighting,villageSeatingClearance,villageGardenClearance,villageLeafMaterial,isVillageGardenGround,addVillageGardenGround,villageRibbonFaces,villagePlantContactAttribute,villagePlantSupport,villageBenchSupport,villageBenchContacts,villageBenchYaw,villageSeatingSites,villageTurfProjectedArea,villageTurfCoverageOK,villageShrubNormals,villagePavingFace,compactVillageTurf,villageTurfFaceIndices,villageTuftNormalChunk,villageTuftGrade,villageGardenTuftGeometry,splitVillageGardenSites,addVillageGardenTufts,paverPixels,paverReliefPixels,isVillageTurf,addVillageTurf,villageTurfPixels,villageTurfReliefPixels,villageTurfBrightness,villageShrubGeometry,villageGardenSites,addVillageGardenShrubs,isVillageUnitPaver,villageCenter,inVillage,partitionVillageRoads,promenadeWidth,promenadeDrape,pavingGeometry,addVillagePaving,villageFurnitureFlatOK,villageTreeClearance,villageParkingClearance,villageFurnitureFootprintFree,villageDedicatedAreaClearance,villagePlantingClearance,villageFurnitureRoads,villageCrossingClearance,villageFurnitureInputRoads,villageStairClearance,villageRoadFootprintClearance,villageFurnitureRoadWidth,villagePavedFootprintClearance} from './promenades.mjs';
// Match shared Seattle widths, including explicit OSM imperial units.
for(const [highway,width,expected] of [["footway","6 ft",1.8288],["pedestrian","8' 6\"",2.5908],["path","2.5 m",2.5],["footway","0",2.1],["pedestrian","50 m",4],["path","1;2",1.4],["footway",null,2.1],["pedestrian","4",4],["footway","0x10",2.1],["path","1e1",1.4]]){
 const r={tags:{highway,width,surface:'concrete'},points:[[0,0],[0,8]]};
 assert(Math.abs(promenadeWidth(r)-expected)<1e-8);
 const mesh=pavingGeometry(T,[r],()=>0),v=mesh.attributes.position;
 let lo=Infinity,hi=-Infinity;
 for(let i=0;i<v.count;i++){lo=Math.min(lo,v.getX(i));hi=Math.max(hi,v.getX(i));}
 assert(Math.abs(hi-lo-expected)<1e-5);
 mesh.dispose();
}
// Mapped paved surfaces use one finish; generic paving has no mapped dark border.
for(const surface of ['concrete','concrete:plates','paved','paving_stones']){
 const geometry=pavingGeometry(T,[{tags:{highway:'footway',surface},points:[[0,0],[0,8]]}],(x,z)=>.03*x-.02*z);
 const colors=geometry.attributes.color;
 const distinct=new Set();
 for(let i=0;i<colors.count;i++)distinct.add([colors.getX(i),colors.getY(i),colors.getZ(i)].join(','));
 {
  const expected=new T.Color(surface.startsWith('concrete')?0xb6b3aa:0xbab5aa);
  assert.equal(distinct.size,1);
  assert(Math.abs(colors.getX(0)-expected.r)<1e-6);
  assert(Math.abs(colors.getY(0)-expected.g)<1e-6);
  assert(Math.abs(colors.getZ(0)-expected.b)<1e-6);
 }
 geometry.dispose();
}
// The shared loader must not seed ground furniture from grade-separated or
// polygon-boundary routes. A long crossing segment remains in the road grid.
const furnitureRoadOrigin=[-122.308,47.655], furnitureRoadCenter=villageCenter({origin:furnitureRoadOrigin});
const furnitureRoad=(id,tags,coords)=>({id,tags,points:coords.map(([x,z])=>[furnitureRoadCenter[0]+x,furnitureRoadCenter[1]+z])});
const foot={highway:'footway'};
const furnitureRoadFixtures=[
 furnitureRoad(1,foot,[[-400,0],[400,0]]), furnitureRoad(2,foot,[[0,0],[10,0]]),
 furnitureRoad(3,{...foot,layer:'1'},[[0,0],[10,0]]), furnitureRoad(4,{...foot,tunnel:'building_passage'},[[0,0],[10,0]]),
 furnitureRoad(5,{...foot,bridge:'yes'},[[0,0],[10,0]]), furnitureRoad(6,{...foot,indoor:'yes'},[[0,0],[10,0]]),
 furnitureRoad(7,{...foot,level:'-1'},[[0,0],[10,0]]), furnitureRoad(8,{...foot,area:'yes'},[[0,0],[10,0]]),
 furnitureRoad(9,{...foot,bridge:'no',layer:'0'},[[0,0],[10,0]]), furnitureRoad(10,foot,[[-400,300],[400,300]]),
 furnitureRoad(11,{amenity:'parking'},[[0,0],[10,0]]), furnitureRoad(12,{...foot,location:'underground'},[[0,0],[10,0]])
];
assert.deepEqual(villageFurnitureRoads({origin:furnitureRoadOrigin,roads:furnitureRoadFixtures}).map(r=>r.id),[1,2,9]);
console.log('Village furniture road classification fixtures:',furnitureRoadFixtures.length);

// Denied pedestrian lines remain obstacles with identical widths and points,
// but cannot be selected as seed paths by the shared CC0 loader.
const accessFixtures=[
 furnitureRoad(31,{...foot,access:'no'},[[0,0],[20,0]]),
 furnitureRoad(32,{highway:'pedestrian',access:'private',width:'5'},[[0,5],[20,5]]),
 furnitureRoad(33,{highway:'path',foot:'no',access:'yes'},[[0,10],[20,10]]),
 furnitureRoad(34,{...foot,access:'private',foot:'yes'},[[0,15],[20,15]]),
 furnitureRoad(35,{...foot,access:'customers'},[[0,20],[20,20]]),
 furnitureRoad(36,{...foot,foot:'private'},[[0,25],[20,25]]),
 furnitureRoad(37,{highway:'service',access:'private'},[[0,30],[20,30]]),
 furnitureRoad(38,{...foot,access:'no',foot:'designated'},[[0,35],[20,35]])
];
const accessBefore=JSON.stringify(accessFixtures);
const adaptedAccess=villageFurnitureInputRoads({origin:furnitureRoadOrigin,roads:accessFixtures});
assert.equal(adaptedAccess.length,accessFixtures.length);
for(const [i,w] of [[0,2.1],[1,5],[2,1.4],[5,2.1]]){
 assert.equal(adaptedAccess[i].tags.highway,undefined);
 assert.equal(adaptedAccess[i].tags.width,w);
 assert.equal(adaptedAccess[i].points,accessFixtures[i].points);
}
for(const i of [3,4,6,7]){
 assert.equal(adaptedAccess[i].tags.highway,accessFixtures[i].tags.highway);
 assert.equal(adaptedAccess[i].tags.width,villageFurnitureRoadWidth(accessFixtures[i]));
 assert.equal(adaptedAccess[i].points,accessFixtures[i].points);
}
assert.equal(JSON.stringify(accessFixtures),accessBefore);
console.log('Village restricted pedestrian seed fixtures:',accessFixtures.length);

// Stair runs and landings reuse the existing indexed clearance and mapped points.
const stairFixtures=[
 furnitureRoad(101,{highway:'steps'},[[0,0],[20,0]]),
 furnitureRoad(102,{highway:'steps',width:'4'},[[40,0],[60,0]]),
 furnitureRoad(103,{highway:'steps',bridge:'yes'},[[80,0],[100,0]]),
 furnitureRoad(104,{highway:'footway'},[[120,0],[140,0]]),
 furnitureRoad(105,{highway:'steps'},[[160,0],[160,0]]),
 furnitureRoad(106,{highway:'steps',width:'-2'},[[180,0],[200,0]]),
 furnitureRoad(107,{highway:'steps',width:'12 ft'},[[0,30],[20,30]]),
 furnitureRoad(108,{highway:'steps',width:'8\' 6"'},[[40,30],[60,30]]),
 furnitureRoad(109,{highway:'steps',width:'24 m'},[[80,30],[100,30]]),
 furnitureRoad(110,{highway:'steps',width:'0x10'},[[120,30],[140,30]])
];
const stairHit=villageStairClearance({origin:furnitureRoadOrigin,roads:stairFixtures});
const stairCases=[[10,2.89,1.4,true],[10,2.91,1.4,false],[-3.99,0,1.4,true],[-4.01,0,1.4,false],[23.99,0,1.4,true],[24.01,0,1.4,false],[50,3.99,1.4,true],[50,4.01,1.4,false],[90,0,1.4,false],[130,0,1.4,false],[160,0,1.4,false],[190,2.89,1.4,true],[190,2.91,1.4,false], [10,33.82,1.4,true],[10,33.84,1.4,false],[50,33.29,1.4,true],[50,33.31,1.4,false],[90,43.99,1.4,true],[90,44.01,1.4,false],[130,32.89,1.4,true],[130,32.91,1.4,false]];
for(const [x,z,r,want] of stairCases)assert.equal(stairHit(furnitureRoadCenter[0]+x,furnitureRoadCenter[1]+z,r),want);
console.log('Village stair clearance fixtures:',stairCases.length);

// Full 1.4 m CC0 footprint must stay outside the road edge, not only
// the legacy 1.1 m center setback. Ground-only and exact width fallbacks.
const roadEdgeFixture=[
 furnitureRoad(201,{highway:'footway',width:'4'},[[0,0],[20,0]]),
 furnitureRoad(202,{highway:'service'},[[0,30],[20,30]]),
 furnitureRoad(203,{highway:'footway',bridge:'yes'},[[0,60],[20,60]]),
 furnitureRoad(204,{highway:'path',width:'-4'},[[0,90],[20,90]]),
 furnitureRoad(205,{highway:'footway',width:'100'},[[0,120],[20,120]])
];
const edgeHit=villageRoadFootprintClearance({origin:furnitureRoadOrigin,roads:roadEdgeFixture});
const edgeChecks=[[10,3.2,1.4,true],[10,3.41,1.4,false],[10,33.49,1.4,true],[10,33.51,1.4,false],[10,60,1.4,false],[10,92.09,1.4,true],[10,92.11,1.4,false],[10,122.44,1.4,true],[10,122.46,1.4,false],[-3.39,0,1.4,true],[-3.41,0,1.4,false]];
for(const [x,z,r,want] of edgeChecks)assert.equal(edgeHit(furnitureRoadCenter[0]+x,furnitureRoadCenter[1]+z,r),want);
assert.equal(villageFurnitureRoadWidth(roadEdgeFixture[1]),4.2);
assert.equal(villageFurnitureRoadWidth(roadEdgeFixture[3]),1.4);
assert.equal(villageFurnitureRoadWidth(roadEdgeFixture[4]),2.1);
console.log('Village full road-footprint fixtures:',edgeChecks.length+3);

// Shared renderer widths must also drive the SNU CC0 loader's numeric input.
{
 const cases=[
  [{highway:'footway',width:'12 ft'},3.6576],
  [{highway:'footway',footway:'sidewalk',segregated:'yes'},3.5],
  [{highway:'service',service:'parking_aisle'},4.5],
  [{highway:'service',service:'driveway'},3.35],
  [{highway:'primary',width:'26 m'},26],
  [{highway:'footway',width:'0x10',access:'private'},2.1],
  [{highway:'residential',oneway:'yes',lanes:'2'},6.5]
 ];
 for(const [tags,w] of cases){
  const road=furnitureRoad(600,tags,[[0,0],[20,0]]);
  const local={origin:furnitureRoadOrigin,roads:[road]},before=JSON.stringify(local);
  const adapted=villageFurnitureInputRoads(local)[0];
  assert(Math.abs(adapted.tags.width-w)<1e-8);
  assert(Math.abs(villageFurnitureRoadWidth(road)-w)<1e-8);
  assert.equal(adapted.tags.highway,tags.access==='private'?undefined:tags.highway);
  const hit=villageRoadFootprintClearance(local),[x,z]=furnitureRoadCenter;
  assert(hit(x+10,z+w/2+1.39,1.4));
  assert(!hit(x+10,z+w/2+1.41,1.4));
  assert.equal(JSON.stringify(local),before);
 }
 const bad=furnitureRoad(601,foot,[[0,0],[20,0],[30,0]]);
 bad.points[2]=null;
 assert.deepEqual(villageFurnitureInputRoads({origin:furnitureRoadOrigin,roads:[bad]}),[]);
 console.log('Village shared-width and malformed-line fixtures:',cases.length+1);
}

// Preserve the approach to a mapped crossing, even if its paint is unmarked.
const crossingFixtures=[
 furnitureRoad(21,{...foot,footway:'crossing',crossing:'unmarked'},[[0,0],[0,10]]),
 furnitureRoad(22,{highway:'cycleway',cycleway:'crossing'},[[30,0],[30,10]]),
 furnitureRoad(23,{...foot,footway:'crossing',bridge:'yes'},[[60,0],[60,10]]),
 furnitureRoad(24,{...foot,footway:'crossing',tunnel:'yes'},[[90,0],[90,10]]),
 furnitureRoad(25,{...foot},[[120,0],[120,10]]),
 furnitureRoad(26,{...foot,footway:'crossing',area:'yes'},[[150,0],[150,10]]),
 furnitureRoad(27,{...foot,footway:'crossing',layer:'0',bridge:'no'},[[-10,40],[0,40],[0,50]]),
 furnitureRoad(28,{...foot,footway:'crossing'},[[180,0],[180,0]])
];
const crossingHit=villageCrossingClearance({origin:furnitureRoadOrigin,roads:crossingFixtures});
const crossingChecks=[[0,5,1.4,true],[2.49,5,1.4,true],[2.51,5,1.4,false],[0,-2.49,1.4,true],[0,-2.51,1.4,false],[30,5,1.4,true],[60,5,1.4,false],[90,5,1.4,false],[120,5,1.4,false],[150,5,1.4,false],[-5,40,1.4,true],[0,45,1.4,true],[180,0,1.4,false]];
for(const [x,z,r,want] of crossingChecks)assert.equal(crossingHit(furnitureRoadCenter[0]+x,furnitureRoadCenter[1]+z,r),want);
console.log('Village mapped crossing clearance fixtures:',crossingChecks.length);

 // The existing SNU loader only seeds slots on >=12 m pedestrian segments.
 // Reserve crossings and islands in its obstacle input without seeding props.
 {
  const cases=[[{},false],[{footway:'crossing'},true],[{footway:'traffic_island'},true],
   [{cycleway:'crossing'},true],[{crossing:'marked'},true],[{crossing:'unmarked'},true],
   [{crossing:'no'},false],[{access:'private',foot:'yes'},false],
   [{access:'yes',foot:'no'},true],[{footway:'sidewalk'},false]];
  for(const [tags,excluded] of cases){
   const way=furnitureRoad(901,{highway:'footway',width:'6 ft',...tags},[[0,0],[20,0]]);
   const local={origin:furnitureRoadOrigin,roads:[way]},before=JSON.stringify(local);
   const adapted=villageFurnitureInputRoads(local);
   assert.equal(adapted.length,1);
   assert.equal(adapted[0].tags.highway,excluded?undefined:'footway');
   assert.equal(adapted[0].points,way.points);
   assert.equal(adapted[0].tags.width,villageFurnitureRoadWidth(way));
   assert.equal(JSON.stringify(local),before);
  }
  console.log('Village crossing scenery seed fixtures:',cases.length);
 }


function gradeTests(assert,flatOK){
 const fixtures=[
  [()=>10,1.4,true],
  [(x,z)=>.1*x+.1*z,1.4,true],
  [(x,z)=>.4*x,1.4,false],
  [(x,z)=>.25*(x+z),1.4,false],
  [(x,z)=>x===0&&z===0?0:NaN,1.4,false],
  [()=>Infinity,1.4,false],
  [()=>10,NaN,false],
  [()=>10,-1,false],
  [(x,z)=>x===0&&z===0?0:.45,1.4,false],
  [(x,z)=>Math.abs(x)>.3?1:0,.1,false],
  [(x,z)=>x*z,1.4,false]
 ];
 for(const [gnd,r,want] of fixtures)assert.equal(flatOK(gnd,0,0,r),want);
 return fixtures.length;
}
console.log('Village furniture grade fixtures passed:',gradeTests(assert,villageFurnitureFlatOK));
// Reuse the exact tree inventory and row sampling used by the shared landcover renderer.
import {selectTreeLocations} from '../../systems/tree-placement.js';
import {walkLine} from '../../systems/landcover.js';
const treeFixture={trees:[{id:1,point:[0,0]},{id:2,point:[20,0]}],treeRows:[{id:3,points:[[40,0],[56,0]]}]};
const treeHit=villageTreeClearance(treeFixture,(x,z)=>x===20);
for(const [x,z,r,want] of [[0,0,0,true],[2.59,0,1.4,true],[2.6,0,1.4,false],[3,0,1.4,false],[20,0,1.4,false],[44,0,1.4,true],[52,0,1.4,true],[48,0,1.4,false]])
 assert.equal(treeHit(x,z,r),want,'Mapped tree clearance at '+[x,z,r]);
// Exact OSM parking rings only: keep the CC0 footprint out of car bays.
const parkingRing=[[0,0],[8,0],[8,8],[0,8],[0,0]];
const parkingArea=(tags,points=parkingRing)=>({tags:{amenity:'parking',...tags},points});
const parkingHit=villageParkingClearance({areas:[parkingArea({parking:'surface'})]});
const parkingCases=[[4,4,0,true],[8,4,0,true],[9.25,4,1.25,true],[9.41,4,1.4,false],[9,9,1.4,false],[9,9,1.42,true],[-2,4,1.4,false]];
for(const [x,z,r,want] of parkingCases)assert.equal(parkingHit(x,z,r),want);
for(const tags of [{parking:'underground'},{parking:'multi-storey'},{parking:'rooftop'},{layer:'1'},{location:'underground'},{indoor:'yes'}])
 assert.equal(villageParkingClearance({areas:[parkingArea(tags)]})(4,4,1.4),false);
assert.equal(villageParkingClearance({areas:[parkingArea({},parkingRing.slice(0,-1))]})(4,4,1.4),false);
assert.equal(villageParkingClearance({roads:[parkingArea({})]})(4,4,1.4),true);
console.log('Village mapped parking clearance fixtures passed:',parkingCases.length+8);

// Extracted Village #35 dedicated ground uses: reserve exact OSM polygons.
function dedicatedTests(assert,clearance){
 const cases=[
  [{leisure:'pitch'},true],[{leisure:'playground'},true],
  [{leisure:'golf_course',landuse:'grass'},true],[{leisure:'outdoor_seating'},true],
  [{landuse:'construction'},true],[{natural:'water',water:'pond'},true],
  [{landuse:'reservoir'},true],[{natural:'water',layer:'1'},false],
  [{natural:'water',location:'underground'},false],[{natural:'wetland'},false],
  [{leisure:'park'},false],
  [{leisure:'garden'},false],[{landuse:'grass'},false],
  [{leisure:'recreation_ground'},false],[{leisure:'outdoor_seating',layer:'1'},false],
  [{leisure:'pitch',indoor:'yes'},false],[{landuse:'construction',location:'underground'},false],
  [{leisure:'outdoor_seating',level:'0',bridge:'no'},true]
 ];
 const ring=[[0,0],[8,0],[8,8],[0,8],[0,0]];
 let n=0;
 for(const [tags,want] of cases){
  const hit=clearance({areas:[{tags,points:ring}]});
  for(const [x,z,r,expected] of [[4,4,0,want],[9,4,1,want],[9.5,4,1,false],[9,9,1,false]]){
   assert.equal(hit(x,z,r),expected);n++;
  }
 }
 assert.equal(clearance({areas:[{tags:{leisure:'pitch'},points:ring.slice(0,-1)}]})(4,4,0),false);n++;
 assert.equal(clearance({roads:[{tags:{leisure:'outdoor_seating'},points:ring}]})(4,4,0),true);n++;
 return n;
}
console.log('Village dedicated ground use fixtures passed:',dedicatedTests(assert,villageDedicatedAreaClearance));

function plantingTests(assert,clearance){
 const ring=[[0,0],[8,0],[8,8],[0,8],[0,0]];
 const cases=[
  [{leisure:'garden'},true],[{natural:'scrub'},true],
  [{landuse:'flowerbed'},true],[{landuse:'grass',surface:'artificial_turf'},true],
  [{landuse:'grass'},false],[{leisure:'park'},false],[{highway:'footway',surface:'artificial_turf'},false],
  [{leisure:'garden',layer:'1'},false],[{leisure:'garden',location:'underground'},false],
  [{natural:'scrub',bridge:'yes'},false],[{landuse:'flowerbed',indoor:'yes'},false],
  [{leisure:'garden',level:'0',bridge:'no'},true]
 ];
 let n=0;
 for(const [tags,want] of cases){
  const hit=clearance({areas:[{tags,points:ring}]});
  for(const [x,z,r,expected] of [[4,4,0,want],[8,4,0,want],[9.4,4,1.41,want],[9.5,4,1.4,false],[9,9,1.4,false]]){
   assert.equal(hit(x,z,r),expected);n++;
  }
 }
 for(const points of [ring.slice(0,-1),[[0,0],[1,1],[2,2],[0,0]],[[0,0],[8,0],[8,NaN],[0,0]]]){
  assert.equal(clearance({areas:[{tags:{leisure:'garden'},points}]})(4,4,1.4),false);n++;
 }
 assert.equal(clearance({roads:[{tags:{landuse:'flowerbed'},points:ring}]})(4,4,0),true);n++;
 return n;
}

console.log('Village planting fixtures passed:',plantingTests(assert,villagePlantingClearance));
function plantingMappedTests(assert,world){
 const hit=villagePlantingClearance(world);
 let count=0,probes=0;
 for(const a of world.areas){
  const t=a.tags||{},p=a.points;
  if(!(t.leisure==='garden'||t.natural==='scrub'||t.landuse==='flowerbed'||(t.landuse==='grass'&&t.surface==='artificial_turf')))continue;
  if(!Array.isArray(p)||p.length<4||p[0][0]!==p.at(-1)[0]||p[0][1]!==p.at(-1)[1])continue;
  if(t.location==='underground'||(t.indoor&&t.indoor!=='no')||(t.bridge&&t.bridge!=='no')||(t.tunnel&&t.tunnel!=='no')||(t.layer&&String(t.layer)!=='0')||(t.level&&String(t.level)!=='0'))continue;
  let matched=false;
  for(const [x,z] of p){
   if(!inVillage(world,x,z))continue;
   assert.equal(hit(x,z,1.4),true,'Keep mapped planting edge '+a.id);probes++;matched=true;
  }
  if(matched)count++;
 }
 assert(count>0,'Expected mapped Village garden/planting polygons');
 return {count,probes};
}

const origin=[-122.308,47.655],center=villageCenter({origin});
const pt=(x,z)=>[center[0]+x,center[1]+z];

const freeWorld={origin},[fx,fz]=center,fr=1.4;
const clear=()=>false;
assert(villageFurnitureFootprintFree(freeWorld,clear,fx,fz,fr));
assert(!villageFurnitureFootprintFree(freeWorld,()=>true,fx,fz,fr));
for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],
 [Math.SQRT1_2,Math.SQRT1_2],[-Math.SQRT1_2,Math.SQRT1_2],
 [Math.SQRT1_2,-Math.SQRT1_2],[-Math.SQRT1_2,-Math.SQRT1_2]]){
 // Simulate the shared NHD wet callback: the centre is dry, one edge is wet.
 const wet=(x,z)=>Math.hypot(x-fx-dx*fr,z-fz-dz*fr)<.001;
 assert(!villageFurnitureFootprintFree(freeWorld,wet,fx,fz,fr));
}
assert(!villageFurnitureFootprintFree(freeWorld,clear,fx+229,fz,fr));
assert(villageFurnitureFootprintFree(freeWorld,clear,fx+228,fz,fr));
assert(!villageFurnitureFootprintFree(freeWorld,clear,fx,fz,NaN));
assert(!villageFurnitureFootprintFree(freeWorld,clear,fx,fz,-1));
assert(!villageFurnitureFootprintFree({},clear,fx,fz,fr));
console.log('Village CC0 full-footprint fixtures passed: 15');

const road=(id,tags,points)=>({id,tags,points});
const base={highway:'footway',surface:'paving_stones'};
const fixture={origin,roads:[
 road(1,base,[pt(0,0),pt(0,8),pt(4,12)]),
 road(2,{...base,footway:'crossing'},[pt(0,0),pt(3,0)]),
 road(3,{...base,bridge:'yes'},[pt(0,0),pt(0,10)]),
 road(4,{...base,surface:'gravel'},[pt(0,0),pt(4,10)]),
 road(5,base,[pt(0,0),pt(300,0)]),
 road(6,{highway:'service',surface:'paved'},[pt(0,0),pt(10,0)]),
 road(7,{...base,access:'private'},[pt(1,0),pt(4,0)])
]};
let p=partitionVillageRoads(fixture);
assert.deepEqual(p.promenades.map(r=>r.id),[1]);assert.equal(p.remaining.length,6);
assert.equal(partitionVillageRoads({...fixture,origin:undefined}).promenades.length,0);
assert(inVillage(fixture,...center));assert(!inVillage(fixture,...pt(300,0)));
// PR #35 crossing/access slice, preserving the original OSM way object.
const crossingCases=[[{},true],[{footway:'traffic_island'},false],[{cycleway:'crossing'},false],[{crossing:'marked'},false],[{footway:'crossing'},false],[{crossing:'no'},true],[{access:'no'},false],[{access:'private'},false],[{foot:'private'},false],[{foot:'no'},false],[{footway:'sidewalk'},false],[{bridge:'yes'},false],[{tunnel:'yes'},false]];
for(const [extra,ok] of crossingCases){
 const way=road(99,{...base,...extra},[pt(0,0),pt(2,0)]),sample={origin,roads:[way]},before=JSON.stringify(sample),result=partitionVillageRoads(sample);
 assert.equal(result.promenades.length,Number(ok));
 assert.equal(result.remaining.length,Number(!ok));
 assert.equal((ok?result.promenades:result.remaining)[0],way);
 assert.equal(JSON.stringify(sample),before);
}
console.log('Crossing/access cases passed:',crossingCases.length);

// Keep ground-only Village replacement meshes away from indoor, underground
// and multilevel lines. Explicit no/zero tags do not imply a deck.
const gradeCases=[[{},true],[{bridge:'no',tunnel:'no',layer:'0',level:'0',indoor:'no'},true],
 [{level:'1'},false],[{level:'-1'},false],[{level:'0;1'},false],
 [{indoor:'yes'},false],[{indoor:'room'},false],[{location:'underground'},false],
 [{parking:'underground'},false],[{bridge:'yes'},false],[{tunnel:'building_passage'},false],
 [{layer:'1'},false],[{layer:'-1'},false],[{bridge:'no',level:'1'},false]];
for(const [tags,ok] of gradeCases){
 const way=road(100,{...base,...tags},[pt(0,0),pt(8,0)]),sample={origin,roads:[way]};
 const before=JSON.stringify(sample),result=partitionVillageRoads(sample);
 assert.equal(result.promenades.length,Number(ok));
 assert.equal(result.remaining.length,Number(!ok));
 assert.equal((ok?result.promenades:result.remaining)[0],way);
 assert.equal(JSON.stringify(sample),before);
}
for(const points of [[pt(0,0),null,pt(8,0)],[pt(0,0),,pt(8,0)],
 [pt(0,0),[NaN,0],pt(8,0)],[pt(0,0),[...pt(4,0),0],pt(8,0)],
 'invalid',[pt(0,0),[String(center[0]+8),center[1]]]]){
 const way=road(101,base,points),result=partitionVillageRoads({origin,roads:[way]});
 assert.equal(result.promenades.length,0);
 assert.equal(result.remaining[0],way);
}
for(const invalid of [[String(origin[0]),origin[1]],[origin[0],String(origin[1])],
 [NaN,origin[1]],[origin[0],null],[origin[0],Infinity]])
 assert.equal(villageCenter({origin:invalid}),null);
console.log('Village ground-tag and dense-coordinate checks: 73 passed');

// Reconcile mode-specific access with the existing furniture adapter and reserve traffic-island approaches.
for(const [tags,ok] of [[{access:'private',foot:'yes'},true],[{access:'no',foot:'designated'},true],[{access:'yes',foot:'private'},false],[{access:'customers'},true]]){
 const r=road(199,{...base,...tags},[pt(0,0),pt(8,0)]),sample={origin,roads:[r]};
 assert.equal(partitionVillageRoads(sample).promenades.length,Number(ok));
 assert.equal(villageFurnitureInputRoads(sample)[0].tags.highway==='footway',ok);
}
const trafficIsland=road(200,{...base,footway:'traffic_island'},[pt(0,0),pt(8,0)]);
assert(villageCrossingClearance({origin,roads:[trafficIsland]})(...pt(4,0),1.4));
const height=(x,z)=>.03*x-.02*z;
const geom=pavingGeometry(T,p.promenades,height),v=geom.attributes.position;
assert(v.count>18);for(let i=0;i<v.count;i++)assert(Math.abs(v.getY(i)-height(v.getX(i),v.getZ(i))-.065)<.001);
const scene=new T.Scene();assert(addVillagePaving(T,scene,p.promenades,height));assert.equal(scene.children.length,1);
assert.equal(addVillagePaving(T,scene,[],height),null);
const world=JSON.parse(fs.readFileSync('data/world.json','utf8'));
const roadFootprint=villageRoadFootprintClearance(world);
let mappedRoadEdgeWays=0,mappedRoadEdgeChecks=0;
for(const road of villageFurnitureRoads(world)){
 const half=villageFurnitureRoadWidth(road)/2;
 let checked=false;
 for(let i=1;i<road.points.length;i++){
  const a=road.points[i-1],b=road.points[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
  if(len<.1)continue;
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
  if(!inVillage(world,x,z))continue;
  for(const side of [-1,1]){
   const off=(half+1.25)*side;
   assert(roadFootprint(x-dz/len*off,z+dx/len*off,1.4),'Reserve full CC0 footprint at OSM road '+road.id);
   mappedRoadEdgeChecks++;
  }
  checked=true;
 }
 if(checked)mappedRoadEdgeWays++;
}
assert(mappedRoadEdgeWays>0);
console.log('Mapped Village road footprint probes:',{ways:mappedRoadEdgeWays,probes:mappedRoadEdgeChecks});
const mappedStairHit=villageStairClearance(world);
let mappedStairWays=0,mappedStairProbes=0;
for(const road of villageFurnitureRoads(world)){
 if(road.tags.highway!=='steps')continue;
 let checked=false;
 for(const [x,z] of road.points){
  if(!inVillage(world,x,z))continue;
  assert(mappedStairHit(x,z,1.4),'Keep mapped stair clearance '+road.id);
  mappedStairProbes++;checked=true;
 }
 if(checked)mappedStairWays++;
}
assert(mappedStairWays>0,'Expected mapped Village stairs');
console.log('Mapped Village stair clearance:',{ways:mappedStairWays,probes:mappedStairProbes});
const mappedCrossingHit=villageCrossingClearance(world);
let mappedCrossingWays=0,mappedCrossingChecks=0;
for(const road of villageFurnitureRoads(world)){
 if(road.tags.footway!=='crossing'&&road.tags.cycleway!=='crossing')continue;
 let checked=false;
 for(let i=1;i<road.points.length;i++){
  const a=road.points[i-1],b=road.points[i];
  if(Math.hypot(b[0]-a[0],b[1]-a[1])<=.05)continue;
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
  if(!inVillage(world,x,z))continue;
  assert(mappedCrossingHit(x,z,1.4),'Keep mapped crossing approach '+road.id);
  mappedCrossingChecks++;checked=true;
 }
 if(checked)mappedCrossingWays++;
}
assert(mappedCrossingWays>0,'Expected actual Village mapped crossings');
console.log('Mapped Village crossing clearance:',{ways:mappedCrossingWays,segments:mappedCrossingChecks});
const furnitureRoads=villageFurnitureRoads(world);
assert(furnitureRoads.length>0);
assert(furnitureRoads.every(r=>world.roads.includes(r)&&r.tags.area!=='yes'&&(!r.tags.bridge||r.tags.bridge==='no')&&(!r.tags.tunnel||r.tags.tunnel==='no')&&(!r.tags.layer||String(r.tags.layer)==='0')));
console.log('Mapped ground furniture road lines:',furnitureRoads.length);
const adaptedMapped=villageFurnitureInputRoads(world);
assert.equal(adaptedMapped.length,furnitureRoads.length);
const mappedPedestrianCrossing=t=>['footway','pedestrian','path'].includes(t.highway)&&
 (t.footway==='crossing'||t.footway==='traffic_island'||t.cycleway==='crossing'||!!(t.crossing&&t.crossing!=='no'));
const deniedMapped=adaptedMapped.filter((r,i)=>r.tags.highway===undefined&&!mappedPedestrianCrossing(furnitureRoads[i].tags));
const mappedCrossings=furnitureRoads.filter(r=>mappedPedestrianCrossing(r.tags));
const longMappedCrossings=mappedCrossings.filter(r=>r.points.some((q,i)=>i&&Math.hypot(q[0]-r.points[i-1][0],q[1]-r.points[i-1][1])>=12));
assert(longMappedCrossings.length>0,'Expected real crossings eligible for the old loader seed filter');
assert(deniedMapped.length>0,'Expected actual denied pedestrian ways');
for(let i=0;i<adaptedMapped.length;i++){
 const r=adaptedMapped[i],source=furnitureRoads[i];
 assert.equal(r.points,source.points);
 assert.equal(r.tags.width,villageFurnitureRoadWidth(source));
 if(r.tags.highway===undefined){
  assert(mappedPedestrianCrossing(source.tags)||['no','private'].includes(source.tags.foot)||['no','private'].includes(source.tags.access));
 }else assert.equal(r.tags.highway,source.tags.highway);
 if(mappedPedestrianCrossing(source.tags))assert.equal(r.tags.highway,undefined,'Mapped crossing must not seed CC0 props');
}
console.log('Mapped denied pedestrian ways retained as obstacles:',deniedMapped.map(r=>r.id));
console.log('Mapped pedestrian crossings excluded as furniture seeds:',mappedCrossings.length,'long crossings:',longMappedCrossings.map(r=>r.id));

console.log('Mapped Village planting clearance:',plantingMappedTests(assert,world));
// Verify indexed clearance at actual OSM dedicated-area boundary vertices.
const dedicated=villageDedicatedAreaClearance(world);
let dedicatedChecks=0;
for(const area of [...world.areas,...world.roads]){
 const t=area.tags||{};
 if(!['pitch','playground','golf_course','outdoor_seating'].includes(t.leisure)&&t.landuse!=='construction'&&t.natural!=='water'&&t.landuse!=='reservoir')continue;
 if((t.location==='underground'||t.parking==='underground'||(t.indoor&&t.indoor!=='no')||(t.bridge&&t.bridge!=='no')||(t.tunnel&&t.tunnel!=='no')||(t.layer&&String(t.layer)!=='0')||(t.level&&String(t.level)!=='0')))continue;
 const ring=area.points;
 if(ring.length<4||ring[0][0]!==ring.at(-1)[0]||ring[0][1]!==ring.at(-1)[1])continue;
 const a=ring[0];let area2=0;
 for(let i=1;i+1<ring.length;i++)area2+=(ring[i][0]-a[0])*(ring[i+1][1]-a[1])-(ring[i][1]-a[1])*(ring[i+1][0]-a[0]);
 if(!Number.isFinite(area2)||Math.abs(area2)<=1e-6)continue;
 for(const [x,z] of ring){
  if(!inVillage(world,x,z))continue;
  assert.equal(dedicated(x,z,1.4),true,'Reserve mapped dedicated boundary '+area.id);
  dedicatedChecks++;
 }
}
// The committed OSM pond is an independent scenery exclusion, not NHD water geometry.
const mappedPond=world.areas.find(a=>a.id===508247602&&a.tags?.natural==='water'&&a.tags?.water==='pond');
assert(mappedPond,'Expected mapped Village pond');
const pondOnly=villageDedicatedAreaClearance({areas:[mappedPond]});
let pondChecks=0;
for(const [x,z] of mappedPond.points){
 assert(pondOnly(x,z,0),'Mapped pond edge must exclude a prop center');
 assert(pondOnly(x,z,1.4),'Mapped pond edge must exclude full furniture footprint');
 pondChecks+=2;
}
console.log('Mapped Village pond scenery clearance checks:',pondChecks);
assert(dedicatedChecks>0);
console.log('Village dedicated mapped boundary probes:',dedicatedChecks);
const roots=selectTreeLocations(world.trees,world.treeRows,()=>false,walkLine);
const nearTree=villageTreeClearance(world,()=>false),vc=villageCenter(world);
let rootQueries=0,rootHits=0;
for(let x=vc[0]-230;x<=vc[0]+230;x+=5)for(let z=vc[1]-230;z<=vc[1]+230;z+=5){
 if(!inVillage(world,x,z))continue;
 const expected=roots.some(t=>Math.hypot(x-t.point[0],z-t.point[1])<2.6);
 assert.equal(nearTree(x,z,1.4),expected);
 rootQueries++;if(expected)rootHits++;
}
assert(rootHits>0,'Expected mapped tree clearance in the Village');
console.log('Mapped tree collar queries:',rootQueries,'blocked sample points:',rootHits);
p=partitionVillageRoads(world);assert.equal(p.remaining.length+p.promenades.length,world.roads.length);
assert.equal(new Set([...p.remaining,...p.promenades].map(r=>r.id)).size,new Set(world.roads.map(r=>r.id)).size);
// Mapped traffic island on the NE University Village crossing approach.
const island=world.roads.find(r=>r.id===477348380);
assert(island&&island.tags.footway==='traffic_island');
assert(p.remaining.includes(island),'Traffic island must stay in shared streets');
assert(!p.promenades.includes(island));
const matched=p.promenades.map(r=>({id:r.id,surface:r.tags.surface,highway:r.tags.highway,points:r.points.length}));
const realGeom=pavingGeometry(T,p.promenades,()=>0);
for(const value of realGeom.attributes.position.array)assert(Number.isFinite(value));
fs.mkdirSync('village-review',{recursive:true});
fs.writeFileSync('village-review/matches.json',JSON.stringify({matched,vertices:realGeom.attributes.position.count},null,2));
console.log('Fixture checks passed; real mapped matches:',JSON.stringify(matched));
assert(matched.length>0,'No explicit paved promenades in committed OSM snapshot; inspect matches before integrating');

// Current-main extraction from PR #35: actual Three.js geometry, no map changes.
const ribbonPaths=[[[0,0],[0,8]],[[0,0],[0,8],[0,8]],[[0,0],[0,8],[5,8],[5,0],[0,0]],[[0,0],[0,8],[1,8.1]],[[0,0],[0,8],[0,7.9995]]];
const ribbon=points=>road(100,base,points);
let ribbonFaces=0;
for(const points of ribbonPaths){
 const snapshot=JSON.stringify(points),g=pavingGeometry(T,[ribbon(points)],height),v=g.attributes.position;
 assert(v.count>0);assert.equal(JSON.stringify(points),snapshot);
 for(let i=0;i<v.count;i+=3){
  const y=(v.getZ(i+1)-v.getZ(i))*(v.getX(i+2)-v.getX(i))-(v.getX(i+1)-v.getX(i))*(v.getZ(i+2)-v.getZ(i));
  assert(y>0,'Nondegenerate upward-facing ribbon triangle');
  for(let j=i;j<i+3;j++)assert(g.attributes.normal.getY(j)>0);
  ribbonFaces++;
 }
 for(let i=0;i<v.count;i++)assert(Math.abs(v.getY(i)-height(v.getX(i),v.getZ(i))-.065)<1e-5);
 g.dispose();
}
const straight=pavingGeometry(T,[ribbon(ribbonPaths[0])],()=>0),duplicate=pavingGeometry(T,[ribbon(ribbonPaths[1])],()=>0);
assert.deepEqual(straight.attributes.position.array,duplicate.attributes.position.array);
straight.dispose();duplicate.dispose();
const loop=pavingGeometry(T,[ribbon(ribbonPaths[2])],()=>0),lv=loop.attributes.position,first=new Set(),last=new Set();
for(let i=0;i<6;i++)first.add(`${lv.getX(i)},${lv.getZ(i)}`);
for(let i=lv.count-6;i<lv.count;i++)last.add(`${lv.getX(i)},${lv.getZ(i)}`);
assert.equal([...first].filter(x=>last.has(x)).length,2,'Closed full-width ribbon shares both edge vertices');
loop.dispose();
for(let i=0;i<realGeom.attributes.position.count;i+=3){
 const v=realGeom.attributes.position;
 const y=(v.getZ(i+1)-v.getZ(i))*(v.getX(i+2)-v.getX(i))-(v.getX(i+1)-v.getX(i))*(v.getZ(i+2)-v.getZ(i));
 assert(y>0,'Mapped OSM face must point up');
}
console.log('Ribbon geometry fixtures passed:',ribbonPaths.length,'faces:',ribbonFaces);

// Directly reuse Village #35's non-planar 4m DEM fixture. Test triangle
// interiors as well as vertices: interpolated ribbon triangles must not cut
// through a rendered terrain cell diagonal, even with an inaccurate fallback.
{
 const ground=new T.PlaneGeometry(8,8,2,2).rotateX(-Math.PI/2).translate(4,0,4);
 const gp=ground.attributes.position;
 [0,2,1,3,9,2,1,4,0].forEach((y,i)=>gp.setY(i,y));
 const drape=promenadeDrape(ground);assert(drape);
 assert.equal(drape.height(2,2),2.5);
 assert.equal(drape.height(3,3),5.75);
 const way={tags:{highway:'footway',surface:'concrete',width:'1'},points:[[1,1],[7,7]]};
 const before=JSON.stringify(way),flat=pavingGeometry(T,[way],()=>0),draped=pavingGeometry(T,[way],()=>-999,ground);
 const p=draped.attributes.position,n=draped.attributes.normal;
 assert(p.count>flat.attributes.position.count);
 assert.equal(JSON.stringify(way),before);
 for(let i=0;i<p.count;i+=3){
  for(let j=i;j<i+3;j++){
   assert(Math.abs(p.getY(j)-drape.height(p.getX(j),p.getZ(j))-.065)<.0001);
   assert(n.getY(j)>0);
  }
  const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;
  const y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3;
  assert(Math.abs(y-drape.height(x,z)-.065)<.0001,'Ribbon interior follows rendered DEM triangle');
 }
 const invalid=ground.clone();invalid.attributes.position.setY(4,NaN);
 assert.equal(promenadeDrape(invalid),null);
 const fallback=pavingGeometry(T,[way],()=>0,invalid);
 assert.deepEqual(fallback.attributes.position.array,flat.attributes.position.array);
 console.log('Village DEM triangle interior checks:',p.count/3);
 for(const g of [ground,flat,draped,invalid,fallback])g.dispose();
}

{

 // A large plaza interior and a sharp mapped ribbon miter are not scenery slots.
 // Verify the same shared geometry, without adding a second road or moving nodes.
 const origin=[-122.29892,47.66309];
 const plaza={id:1001,tags:{highway:'pedestrian',area:'yes'},points:[[40,40],[60,40],[60,60],[40,60],[40,40]]};
 const elevated={...plaza,id:1002,tags:{...plaza.tags,bridge:'yes'},points:plaza.points.map(([x,z])=>[x+40,z])};
 const bend={id:1003,tags:{highway:'footway',surface:'concrete',width:'4'},points:[[0,0],[10,0],[10,10]]};
 const local={origin,roads:[plaza,elevated,bend],areas:[]};
 const before=JSON.stringify(local),hit=villagePavedFootprintClearance(local);
 assert(hit(50,50,0));assert(hit(61,50,1.4));assert(!hit(62,50,1.4));assert(!hit(90,50,0));
 assert(hit(11.8,-1.8,0),'Miter tip lies outside the circular road envelope');
 assert(!villageRoadFootprintClearance(local)(11.8,-1.8,0));
 assert(!hit(13,-3,0));assert.equal(JSON.stringify(local),before);
 const g=pavingGeometry(T,[bend],()=>0),v=g.attributes.position;
 for(let i=0;i<v.count;i+=3){
  const x=(v.getX(i)+v.getX(i+1)+v.getX(i+2))/3,z=(v.getZ(i)+v.getZ(i+1)+v.getZ(i+2))/3;
  assert(hit(x,z,0),'Every rendered ribbon triangle interior is reserved');
 }
 g.dispose();
 console.log('Village plaza and ribbon footprint fixtures passed');
}

{
 const hit=villagePavedFootprintClearance(world),v=realGeom.attributes.position;
 let probes=0;
 for(let i=0;i<v.count;i+=3){
  const x=(v.getX(i)+v.getX(i+1)+v.getX(i+2))/3,z=(v.getZ(i)+v.getZ(i+1)+v.getZ(i+2))/3;
  assert(hit(x,z,.001),'Mapped ribbon must not seed furniture on its actual surface');
  probes++;
 }
 assert(probes>0);
 console.log('Mapped Village ribbon footprint probes:',probes);
}

// Material-only extraction from Village #35: preserve positions and exact DEM
// triangles; only explicitly tagged unit pavers get the donor texture.
{
 const scene=new T.Scene();
 const road=(surface,z)=>({tags:{highway:'footway',surface},points:[[0,z],[8,z]]});
 const roads=[road('paving_stones',0),road('concrete',6),road('sett',12),road('paved',18)];
 const mesh=addVillagePaving(T,scene,roads,()=>0),g=mesh.geometry,uv=g.attributes.uv,p=g.attributes.position;
 assert.equal(mesh.receiveShadow,true);assert.equal(mesh.castShadow,false);
 assert.equal(g.groups.length,2);assert.equal(g.groups[0].materialIndex,0);assert.equal(g.groups[1].materialIndex,1);
 assert.equal(g.groups.reduce((sum,group)=>sum+group.count,0),p.count);
 // KAIST road-material depth bias affects rasterization, never DEM or UVs.
 for(const material of mesh.material){
  assert.equal(material.polygonOffset,true);
  assert.equal(material.polygonOffsetFactor,-1);
  assert.equal(material.polygonOffsetUnits,-2);
 }
 const baseline=pavingGeometry(T,roads,()=>0);
 for(const name of ['position','normal','color','uv'])
  assert.deepEqual(g.attributes[name].array,baseline.attributes[name].array);
 assert.deepEqual(g.groups,baseline.groups);
 baseline.dispose();
 const aggregate=mesh.material[0].map;
 assert.equal(mesh.material[0].bumpMap,aggregate);
 assert.equal(mesh.material[0].bumpScale,.004);
 assert(aggregate.isDataTexture);assert(mesh.material[1].map.isDataTexture);
 const {size,bytes}=roadGrain();
 assert.equal(aggregate.image.width,size);assert.equal(aggregate.image.height,size);
 assert.deepEqual(aggregate.image.data,bytes.map((_v,i)=>i%4===3?255:Math.round(195+bytes[i-i%4]*(60/255))));
 for(let i=0;i<aggregate.image.data.length;i+=4){
  assert.equal(aggregate.image.data[i],aggregate.image.data[i+1]);
  assert.equal(aggregate.image.data[i],aggregate.image.data[i+2]);
 }
 assert(aggregate.image.data.every(v=>v>=195),'Aggregate must not wrap to dark pixels');
 const prior=bytes.map((v,i)=>i%4===3?255:Math.min(255,Math.round(195+v*.32)));
 const bright=Array.from({length:size*size},(_,i)=>i*4).filter(i=>bytes[i]>188);
 assert(bright.length>0,'Donor has bright aggregate grains');
 assert(bright.some(i=>prior[i]===255&&aggregate.image.data[i]<255),'Bright donor grains must not all clip');
 for(let i=0;i<bytes.length;i+=4){
  const recovered=(aggregate.image.data[i]-195)*255/60;
  assert(Math.abs(recovered-bytes[i])<=255/120+1e-9);
 }
 assert.equal(aggregate.wrapS,T.RepeatWrapping);assert.equal(aggregate.wrapT,T.RepeatWrapping);
 assert.equal(aggregate.colorSpace,T.NoColorSpace);
 assert.equal(aggregate.minFilter,T.LinearMipmapLinearFilter);assert(aggregate.generateMipmaps);
 assert.equal(aggregate.repeat.x,.12);assert.equal(aggregate.repeat.y,.12);
 assert.equal(mesh.material[1].map.repeat.x,1);assert.notEqual(aggregate,mesh.material[1].map);
 assert(mesh.material[1].bumpMap.isDataTexture);assert.equal(mesh.material[1].bumpScale,.004);
 assert.equal(mesh.material[1].map.colorSpace,T.SRGBColorSpace);
 assert.equal(mesh.material[1].map.wrapS,T.RepeatWrapping);
 // SNU's capped anisotropic surface sampling, not the indexed grain lookup.
 for(const map of [aggregate,mesh.material[1].map,mesh.material[1].bumpMap]){
  assert.equal(map.anisotropy,8);assert.equal(map.wrapS,T.RepeatWrapping);
  assert.equal(map.wrapT,T.RepeatWrapping);assert.equal(map.magFilter,T.LinearFilter);
  assert.equal(map.minFilter,T.LinearMipmapLinearFilter);assert.equal(map.generateMipmaps,true);
 }
 for(let i=0;i<p.count;i++){
  assert(Math.abs(uv.getX(i)-p.getX(i)/.24)<1e-5);
  assert(Math.abs(uv.getY(i)-p.getZ(i)/.24)<1e-5);
 }
 const shader={uniforms:{},fragmentShader:T.ShaderLib.standard.fragmentShader};
 mesh.material[1].onBeforeCompile(shader);
 const grain=shader.uniforms.villageStoneGrain.value;
 assert(grain.isDataTexture);assert.equal(grain.image.width,256);
 assert.deepEqual(grain.image.data,roadGrain().bytes);
 assert.equal(grain.minFilter,T.NearestFilter);assert.equal(grain.magFilter,T.NearestFilter);
 assert.equal(grain.colorSpace,T.NoColorSpace);assert.equal(grain.generateMipmaps,false);
 assert.equal(grain.anisotropy,1);
 assert(shader.fragmentShader.includes('uniform sampler2D villageStoneGrain;'));
 assert(shader.fragmentShader.includes('tile=vMapUv*vec2(1.,2.)'));
 assert(shader.fragmentShader.includes('tile.x+=.5*mod(floor(tile.y),2.)'));
 assert(shader.fragmentShader.includes('smoothstep(.20,.98,max(fw.x,fw.y))'));
 assert(shader.fragmentShader.includes('texture2D(villageStoneGrain,(mod(c,251.)+.5)/256.)'));
 assert(shader.fragmentShader.includes('diffuseColor.rgb*=1.+fade*shade*.26'));
 assert.notEqual(mesh.material[1].customProgramCacheKey(),mesh.material[0].customProgramCacheKey());
 const shader2={uniforms:{},fragmentShader:T.ShaderLib.standard.fragmentShader};
 const again=addVillagePaving(T,scene,[roads[0]],()=>0);
 again.material[1].onBeforeCompile(shader2);
 assert.equal(shader2.uniforms.villageStoneGrain.value,grain);
 assert.equal(again.material[1].map,mesh.material[1].map);assert.equal(again.material[0].map,null);
 const concrete=addVillagePaving(T,scene,[roads[1]],()=>0);
 assert.equal(concrete.geometry.groups.length,1);
 assert.equal(concrete.geometry.groups[0].materialIndex,0);assert.equal(concrete.material[1].map,null);
 assert.equal(concrete.material[0].map,aggregate);
 assert.equal(concrete.material[0].bumpMap,aggregate);
 assert.equal(again.material[0].bumpMap,null);
 assert.equal(concrete.material[1].bumpMap,null);
 // The concrete macro tone reuses its linear aggregate and existing world UV.
 const aggregateShader={uniforms:{},fragmentShader:T.ShaderLib.standard.fragmentShader};
 mesh.material[0].onBeforeCompile(aggregateShader);
 assert(aggregateShader.fragmentShader.includes('texture2D(map,vMapUv*(2.0/59.0))'));
 assert(aggregateShader.fragmentShader.includes('diffuseColor.rgb*=1.+villageMottle*.12'));
 assert(aggregateShader.fragmentShader.includes('/(60.0/255.0)-.5'));
 assert.equal(mesh.material[0].customProgramCacheKey(),'village-aggregate-tone-v2');
 assert(aggregateShader.fragmentShader.includes('#ifdef USE_MAP'));
 assert.equal(Object.keys(aggregateShader.uniforms).length,0);
 assert.equal(concrete.material[0].customProgramCacheKey(),mesh.material[0].customProgramCacheKey());
 assert.notEqual(mesh.material[0].customProgramCacheKey(),mesh.material[1].customProgramCacheKey());
 for(const x of [-2048,-59,-1,0,1,59,2048]){
  assert(Math.abs(x/.24*aggregate.repeat.x*(2/59)-x/59)<1e-12);
 }
 for(let v=0;v<256;v++){
  const baked=Math.round(195+v*(60/255));
  const tone=1+.12*Math.max(-.5,Math.min(.5,(baked/255-195/255)/(60/255)-.5));
  assert(tone>=.94&&tone<=1.06);
  assert(Math.abs(tone-(1+.12*(v/255-.5)))<=.12*.5/60+1e-12);
 }
 const pixels=mesh.material[1].bumpMap.image.data;
 assert.equal(pixels[0],0);assert.equal(pixels[(16*64+16)*4],255);
 const real=addVillagePaving(T,new T.Scene(),partitionVillageRoads(world).promenades,()=>0);
 assert(real.geometry.groups.some(group=>group.materialIndex===1&&group.count>0));
 console.log('Village unit paver texture and batch fixtures passed; mapped paver vertices:',real.geometry.groups.find(group=>group.materialIndex===1).count);
}

// Explicit unit-paver surfaces use the existing full-width concrete color
// rule. Keep the texture, ribbon geometry, UV phase and OSM points intact.
{
 const cases=[['paving_stones',0xbab5aa],['sett',0xada095],['brick',0xada095],['bricks',0xada095],['concrete',0xb6b3aa],['concrete:plates',0xb6b3aa]];
 for(const [surface,tint] of cases){
  const road={tags:{highway:'footway',surface,width:'2'},points:[[0,0],[6,0],[6,4]]};
  const snapshot=JSON.stringify(road),g=pavingGeometry(T,[road],()=>0);
  const reference=pavingGeometry(T,[{...road,tags:{...road.tags,surface:'concrete'}}],()=>0);
  assert.deepEqual(g.attributes.position.array,reference.attributes.position.array);
  assert.deepEqual(g.attributes.uv.array,reference.attributes.uv.array);
  const c=new T.Color(tint),colors=g.attributes.color;
  assert(colors.count>0);
  for(let i=0;i<colors.count;i++){
   assert(Math.abs(colors.getX(i)-c.r)<1e-6);
   assert(Math.abs(colors.getY(i)-c.g)<1e-6);
   assert(Math.abs(colors.getZ(i)-c.b)<1e-6);
  }
  assert.equal(JSON.stringify(road),snapshot);
  g.dispose();reference.dispose();
 }
 const mapped=partitionVillageRoads(world).promenades.filter(isVillageUnitPaver);
 assert(mapped.length>0);
 for(const road of mapped){
  const g=pavingGeometry(T,[road],()=>0),colors=g.attributes.color;
  const tint=new T.Color(['sett','brick','bricks'].includes(road.tags.surface)?0xada095:0xbab5aa);
  assert(colors.count>0);
  for(let i=0;i<colors.count;i++){
   assert(Math.abs(colors.getX(i)-tint.r)<1e-6);
   assert(Math.abs(colors.getY(i)-tint.g)<1e-6);
   assert(Math.abs(colors.getZ(i)-tint.b)<1e-6);
  }
  g.dispose();
 }
 console.log('Village full-width unit-paver color checks:',mapped.length,'mapped ways');
}

// Village #35 two-edge ribbon: preserve full width and world UVs while
// eliminating redundant, identically colored interior strips.
for(const surface of ['concrete','concrete:plates','paving_stones','sett','brick','bricks','paved']){
 const way={tags:{highway:'footway',width:'2',surface},points:[[0,0],[0,8]]};
 const g=pavingGeometry(T,[way],()=>0),p=g.attributes.position,uv=g.attributes.uv;
 assert.equal(p.count,24,surface+' vertex count');
 g.computeBoundingBox();
 assert(Math.abs(g.boundingBox.max.x-g.boundingBox.min.x-promenadeWidth(way))<1e-5,surface+' width');
 assert(Math.abs(g.boundingBox.max.z-g.boundingBox.min.z-8)<1e-5,surface+' length');
 for(let j=0;j<p.count;j++){
  assert(Math.abs(uv.getX(j)-p.getX(j)/.24)<1e-5,surface+' U');
  assert(Math.abs(uv.getY(j)-p.getZ(j)/.24)<1e-5,surface+' V');
 }
 g.dispose();
}
console.log('Full-width two-edge ribbon material fixtures: 7');

// Village #35 plaza fill, extracted without changing the existing ribbon materials.
{
 const tags={highway:'pedestrian',area:'yes',surface:'paving_stones'};
 const plaza={id:201,tags,points:[[1,1],[7,1],[7,3],[3,3],[3,7],[1,7],[1,1]]};
 const local={origin:[-122.29892,47.66309],roads:[plaza,{...plaza,id:202,tags:{...tags,access:'private'}},{...plaza,id:203,points:plaza.points.slice(0,-1)}]};
 assert.deepEqual(partitionVillageRoads(local).promenades.map(r=>r.id),[201]);
 const ground=new T.PlaneGeometry(8,8,2,2).rotateX(-Math.PI/2).translate(4,0,4);
 [0,2,1,3,9,2,1,4,0].forEach((y,i)=>ground.attributes.position.setY(i,y));
 const drape=promenadeDrape(ground);assert(drape);
 for(const useDEM of [false,true]){
  const geometry=pavingGeometry(T,[plaza],()=>useDEM?-999:0,useDEM?ground:undefined);
  const v=geometry.attributes.position,uv=geometry.attributes.uv;let area=0;
  for(let i=0;i<v.count;i+=3){
   const a=[v.getX(i),v.getZ(i)],b=[v.getX(i+1),v.getZ(i+1)],c=[v.getX(i+2),v.getZ(i+2)];
   const det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);assert(det<0);area-=det/2;
   for(let j=i;j<i+3;j++){assert(Math.abs(uv.getX(j)-v.getX(j)/.24)<1e-5);assert(Math.abs(uv.getY(j)-v.getZ(j)/.24)<1e-5);}
   const x=(a[0]+b[0]+c[0])/3,z=(a[1]+b[1]+c[1])/3;
   const y=(v.getY(i)+v.getY(i+1)+v.getY(i+2))/3;
   assert(Math.abs(y-(useDEM?drape.height(x,z):0)-.078)<.0001);
  }
  assert(Math.abs(area-20)<.0001);assert.equal(geometry.groups[0].materialIndex,1);geometry.dispose();
 }
 ground.dispose();
 const mapped=partitionVillageRoads(world).promenades.filter(r=>r.tags.area==='yes');
 assert(mapped.length>0,'Expected mapped Village plaza polygons');
 console.log('Mapped Village plaza replacements:',mapped.map(r=>r.id));
}


// Match Quad #253 on a non-planar Three.js terrain while preserving mesh data.
{
 const ground=new T.PlaneGeometry(8,8,2,2).rotateX(-Math.PI/2).translate(4,0,4);
 [0,2,1,3,9,2,1,4,0].forEach((y,i)=>ground.attributes.position.setY(i,y));
 ground.computeVertexNormals();
 const normal=ground.attributes.normal,drape=promenadeDrape(ground);
 const at=(attr,i)=>new T.Vector3().fromBufferAttribute(attr,i);
 assert(at(normal,0).distanceTo(new T.Vector3(...drape.normal(0,0)))<1e-6);
 assert(at(normal,1).add(at(normal,3)).normalize().distanceTo(new T.Vector3(...drape.normal(2,2)))<1e-6);
 assert(at(normal,4).distanceTo(new T.Vector3(...drape.normal(4,4)))<1e-6);
 assert.equal(drape.normal(-1,2),null);
 const ways=[{tags:{highway:'footway',surface:'concrete',width:'1'},points:[[1,1],[7,7]]},
  {tags:{highway:'pedestrian',area:'yes',surface:'paving_stones'},points:[[2,2],[6,2],[6,6],[2,6],[2,2]]}];
 const noNormals=ground.clone();noNormals.deleteAttribute('normal');
 const flat=pavingGeometry(T,ways,()=>0,noNormals),smooth=pavingGeometry(T,ways,()=>0,ground);
 for(const name of ['position','color','uv'])assert.deepEqual(smooth.attributes[name].array,flat.attributes[name].array);
 const p=smooth.attributes.position,n=smooth.attributes.normal;
 let changed=0;
 for(let i=0;i<p.count;i++){
  const actual=at(n,i),want=new T.Vector3(...drape.normal(p.getX(i),p.getZ(i)));
  assert(actual.distanceTo(want)<1e-6);assert(Math.abs(actual.length()-1)<1e-6);
  if(actual.distanceTo(at(flat.attributes.normal,i))>1e-4)changed++;
 }
 assert(changed>0,'DEM normals change independently clipped face lighting');
 const invalid=ground.clone();invalid.attributes.normal.array.fill(NaN);
 const fallback=pavingGeometry(T,ways,()=>0,invalid);
 assert.deepEqual(fallback.attributes.normal.array,flat.attributes.normal.array);
 const outside=[{tags:{highway:'footway',surface:'concrete',width:'1'},points:[[-6,2],[-2,2]]}];
 const outsideFlat=pavingGeometry(T,outside,()=>0),outsideSmooth=pavingGeometry(T,outside,()=>0,ground);
 assert.deepEqual(outsideSmooth.attributes.normal.array,outsideFlat.attributes.normal.array);
 console.log('Village shared DEM normals:',p.count,'vertices,',changed,'changed');
 for(const g of [ground,noNormals,flat,smooth,invalid,fallback,outsideFlat,outsideSmooth])g.dispose();
}


{
 const [cx,cz]=villageCenter(world);
 const ring=[[0,0],[16,0],[16,16],[0,16],[0,0]].map(([x,z])=>[cx+x,cz+z]);
 const area={id:100,tags:{leisure:'garden'},points:ring};
 const fixture={origin:world.origin,areas:[area,{...area,id:101,tags:{...area.tags,layer:'1'}}]};
 const snapshot=JSON.stringify(fixture),height=(x,z)=>2+(x-cx)*.01;
 const sites=villageGardenSites(fixture,()=>false,height);
 assert(sites.length>0);assert.deepEqual(sites,villageGardenSites(fixture,()=>false,height));
 assert.equal(JSON.stringify(fixture),snapshot);
 assert.equal(villageGardenSites(fixture,()=>true,height).length,0);
 for(const s of sites){
  assert.equal(s.id,100);assert(s.x-cx>=s.radius+.15&&cx+16-s.x>=s.radius+.15);
  assert(s.z-cz>=s.radius+.15&&cz+16-s.z>=s.radius+.15);assert.equal(s.y,height(s.x,s.z));
 }
 const scene=new T.Scene(),material=new T.MeshStandardMaterial({vertexColors:true});
 const mesh=addVillageGardenShrubs(T,scene,sites,material),matrix=new T.Matrix4(),v=new T.Vector3();
 assert.equal(mesh.receiveShadow,true);assert.equal(mesh.castShadow,false);
 assert.equal(mesh.count,sites.length);assert.equal(scene.children.length,1);
 for(let i=0;i<sites.length;i++){
  const s=sites[i];mesh.getMatrixAt(i,matrix);
  for(let j=0;j<mesh.geometry.attributes.position.count;j++){
   v.fromBufferAttribute(mesh.geometry.attributes.position,j).applyMatrix4(matrix);
   assert(Math.hypot(v.x-s.x,v.z-s.z)<=s.radius+.0002);
   assert(v.y>=s.y-.035-.0002&&v.y<=s.y-.035+s.h+.0002);
  }
 }
 assert.equal(addVillageGardenShrubs(T,scene,[],material),null);
 // Ground the actual KAIST roadside shrub's rotated support envelope,
 // retaining the 35 mm visual embed on the uphill side.
 const steep=(x,z)=>2+.20*(x-cx)-.18*(z-cz); // keep the full 1.5 m footprint within the 45 cm support budget
 const slopeSites=sites.map(s=>({...s,y:steep(s.x,s.z)}));
 const slopeMesh=addVillageGardenShrubs(T,new T.Scene(),slopeSites,material,steep);
 const fallbackMesh=addVillageGardenShrubs(T,new T.Scene(),sites,material);
 assert.equal(addVillageGardenShrubs(T,new T.Scene(),sites,material,()=>NaN),null);
 const gp=slopeMesh.geometry.attributes.position;
 let bottom=0;
 for(let j=1;j<gp.count;j++)if(gp.getY(j)<gp.getY(bottom))bottom=j;
 let adjusted=0;
 for(let i=0;i<sites.length;i++){
  const s=slopeSites[i];slopeMesh.getMatrixAt(i,matrix);
  let minGap=Infinity;
  for(let j=0;j<gp.count;j++){
   v.fromBufferAttribute(gp,j).applyMatrix4(matrix);
   minGap=Math.min(minGap,v.y-steep(v.x,v.z));
   assert(Math.hypot(v.x-s.x,v.z-s.z)<=s.radius+.0002);
  }
  assert(Math.abs(minGap+.035)<.0002);
  v.fromBufferAttribute(gp,bottom).applyMatrix4(matrix);
  if(Math.abs(v.y-(s.y-.035))>.001)adjusted++;
  fallbackMesh.getMatrixAt(i,matrix);
  v.fromBufferAttribute(gp,bottom).applyMatrix4(matrix);
  assert(Math.abs(v.y-(sites[i].y-.035))<.0002);
 }
 assert(adjusted>0,'Uphill support envelope must follow local terrain');
 console.log('Village shrub terrain contact:',adjusted,'adjusted of',sites.length,'synthetic slope instances');
 slopeMesh.geometry.dispose();fallbackMesh.geometry.dispose();
 mesh.geometry.dispose();material.dispose();
 const guards=[villageTreeClearance(world,()=>false),villageParkingClearance(world),villageDedicatedAreaClearance(world),villageCrossingClearance(world),villageStairClearance(world),villageRoadFootprintClearance(world),villagePavedFootprintClearance(world)];
 const occupied=(x,z,r)=>guards.some(fn=>fn(x,z,r));
 const mapped=villageGardenSites(world,occupied,()=>0);
 assert(mapped.length>0,'Expected candidate sites in mapped Village gardens');
 assert(mapped.every(s=>!occupied(s.x,s.z,s.radius)));
 console.log('Village garden proxy CPU candidates:',mapped.length,'mapped garden IDs:',new Set(mapped.map(s=>s.id)).size);
}

// Nested explicit mapped landcover keeps its own surface and vegetation.
// The garden parent still permits shrubs; elevated or invalid rings do not reserve ground.
{
 const [cx,cz]=villageCenter({origin:[-122.308,47.655]});
 const rect=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1],[x0,z0]].map(([x,z])=>[cx+x,cz+z]);
 const garden={id:1,tags:{leisure:'garden'},points:rect(0,0,20,20)};
 const base={origin:[-122.308,47.655],areas:[garden]},height=()=>2,blocked=()=>false;
 const baseline=villageGardenSites(base,blocked,height);
 assert(baseline.length>0);
 for(const tags of [{landuse:'flowerbed'},{natural:'scrub'},{landuse:'grass',surface:'artificial_turf'}]){
  const full={id:2,tags,points:garden.points};
  assert.equal(villageGardenSites({...base,areas:[garden,full]},blocked,height).length,0);
  assert.deepEqual(villageGardenSites({...base,areas:[garden,{...full,tags:{...tags,layer:'1'}}]},blocked,height),baseline);
  assert.deepEqual(villageGardenSites({...base,areas:[garden,{...full,points:full.points.slice(0,-1)}]},blocked,height),baseline);
  const half={...full,points:rect(0,0,10,20)};
  const fixture={...base,areas:[garden],roads:[half]};
  const before=JSON.stringify(fixture);
  const sites=villageGardenSites(fixture,blocked,height);
  assert(sites.length>0&&sites.length<baseline.length);
  assert(sites.every(s=>s.x-s.radius>cx+10));
  assert.equal(JSON.stringify(fixture),before);
 }
}

// Direct KAIST roadside shrub with a rescaled off-axis donor crown lobe.
{
 const g=villageShrubGeometry(T),p=g.attributes.position;
 assert.equal(p.count,780);
 assert.equal(g.attributes.normal.count,p.count);
 assert.equal(g.attributes.color.count,p.count);
 assert([...g.attributes.color.array].every(Number.isFinite));
 g.dispose();
}

// The shared drape can produce distinct double-precision points that collapse
// at Seattle's Float32 position magnitude. Keep upward nonzero faces only.
{
 const p=new T.Float32BufferAttribute([2048,0,0,2048,0,1,2049,0,0,2048+.00001,0,0,2048,0,2,NaN,0,1,2049,NaN,1,999999,0,999999],3);
 const idx=new T.Uint16BufferAttribute([0,1,2,0,2,1,0,3,1,0,1,4,0,1,5,0,1,99,0,1,6],1);
 assert.deepEqual(villageTurfFaceIndices(p,idx),[0,1,2]);
 assert.deepEqual(compactVillageTurf(p,villageTurfFaceIndices(p,idx)),{vertices:[2048,0,0,2048,0,1,2049,0,0],indices:[0,1,2]});
 assert.deepEqual(compactVillageTurf(p,[]),{vertices:[],indices:[]});
 assert.deepEqual(villageTurfFaceIndices(p,new T.Uint16BufferAttribute([0,3,1],1)),[]);
 assert.deepEqual(villageTurfFaceIndices(p,null),[]);
}
 

// The donor's 1e-5 m cache can assign multiple IDs to one Float32 XZ.
// Adjacent faces must share the surviving vertex; duplicate faces must not
// draw twice even when their original IDs (or pre-drape heights) differ.
{
 const p=new T.Float32BufferAttribute([
  2048,2,0, 2048,2,1, 2049,2,0,
  2048+.00001,3,0, 2048+.00001,3,1, 2049+.00001,3,0,
  2049,2,1, 2049+.0003,2,0
 ],3);
 const i=new T.Uint16BufferAttribute([0,1,2,3,5,4,5,4,6,2,6,7],1);
 const faces=villageTurfFaceIndices(p,i);
 assert.deepEqual(faces,[0,1,2,2,1,6,2,6,7]);
 const c=compactVillageTurf(p,faces);
 assert.equal(c.vertices.length/3,5);
 assert.deepEqual(c.indices,[0,1,2,2,1,3,2,3,4]);
 assert.equal(new Set(c.vertices.filter((_,i)=>i%3===0)).size,3);
 const rebuilt=new T.Float32BufferAttribute(c.vertices,3);
 assert.deepEqual(villageTurfFaceIndices(rebuilt,new T.Uint16BufferAttribute(c.indices,1)),c.indices);
}

// Actual OSM artificial turf, including Village Green. A synthetic nonplanar
// 4 m grid isolates the rendered-triangle contract from network DEM access.
{
 const [cx,cz]=villageCenter(world);
 const targets=world.areas.filter(a=>isVillageTurf(world,a));
 assert(targets.some(a=>a.tags.name==='Village Green'));
 const before=JSON.stringify(world);
 const ground=new T.PlaneGeometry(480,480,120,120).rotateX(-Math.PI/2).translate(cx,0,cz);
 const p=ground.attributes.position;
 for(let i=0;i<p.count;i++)p.setY(i,2+Math.sin(p.getX(i)*.17)*Math.cos(p.getZ(i)*.12));
 ground.computeVertexNormals();
 const drape=promenadeDrape(ground),scene=new T.Scene();
 const result=addVillageTurf(T,scene,world,()=>-999,ground);
 assert.equal(result.meshes.length,targets.length);
 assert.equal(result.landcoverData.areas.length,world.areas.length-targets.length);
 assert.equal(result.landcoverData.trees,world.trees);
 assert.equal(JSON.stringify(world),before);
 for(const m of result.meshes){
  assert.equal(m.receiveShadow,true);assert.equal(m.castShadow,false);
  const g=m.geometry,p=g.attributes.position;
  assert(g.index.count>0);
  assert.deepEqual(villageTurfFaceIndices(p,g.index),Array.from(g.index.array));
  assert.equal(new Set(g.index.array).size,p.count,'Every turf vertex belongs to a rendered triangle');
  for(const attr of Object.values(g.attributes))assert.equal(attr.count,p.count,'Compacted turf attributes must match positions');
  assert.equal(m.material,result.meshes[0].material);
  assert.equal(m.material.map.colorSpace,T.SRGBColorSpace);
  assert.equal(m.material.map.anisotropy,8);
  assert.equal(m.material.map.wrapS,T.RepeatWrapping);
  assert.equal(m.material.map.wrapT,T.RepeatWrapping);
  assert.equal(m.material.map.magFilter,T.LinearFilter);
  assert.equal(m.material.map.minFilter,T.LinearMipmapLinearFilter);
  assert.equal(m.material.map.generateMipmaps,true);
  const relief=m.material.bumpMap;
  assert(relief&&relief!==m.material.map);
  assert.equal(relief.colorSpace,T.NoColorSpace);
  assert.equal(relief.anisotropy,8);
  assert.equal(relief.wrapS,T.RepeatWrapping);
  assert.equal(relief.wrapT,T.RepeatWrapping);
  assert.equal(relief.magFilter,T.LinearFilter);
  assert.equal(relief.minFilter,T.LinearMipmapLinearFilter);
  assert.equal(relief.generateMipmaps,true);
  assert.equal(m.material.bumpScale,.004);
  assert.deepEqual(relief.image.data,villageTurfReliefPixels());
  assert.equal(m.material.vertexColors,true);
  assert.equal(g.attributes.color.count,p.count);
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i);
   assert(Math.abs(p.getY(i)-drape.height(x,z)-.075)<.0001);
   assert(Math.abs(g.attributes.uv.getX(i)-x/.64)<.0002);
   const c=g.attributes.color,tone=villageTurfBrightness(x,z);
   assert(Math.abs(c.getX(i)-tone)<1e-6);
   assert.equal(c.getX(i),c.getY(i));assert.equal(c.getX(i),c.getZ(i));
   assert(Math.abs(g.attributes.uv.getY(i)-z/.64)<.0002);
  }
  g.dispose();
 }
 result.meshes[0].material.map.dispose();result.meshes[0].material.bumpMap.dispose();result.meshes[0].material.dispose();
 assert.equal(addVillageTurf(T,new T.Scene(),world,()=>0,null).landcoverData,world);
 const tiny=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2).translate(cx,0,cz);
 assert.equal(addVillageTurf(T,new T.Scene(),world,()=>0,tiny).landcoverData,world);
 tiny.dispose();ground.dispose();
 const a=targets[0];
 for(const patch of [{layer:'1'},{bridge:'yes'},{surface:'grass'}]){
  assert(!isVillageTurf(world,{...a,tags:{...a.tags,...patch}}));
 }
 assert(!isVillageTurf(world,{...a,points:a.points.slice(0,-1)}));
 const pixels=villageTurfPixels();
 assert.deepEqual(pixels,villageTurfPixels());
 assert.equal(pixels.length,128*128*4);
 for(let i=3;i<pixels.length;i+=4)assert.equal(pixels[i],255);
 console.log('Village mapped artificial turf replacements:',targets.map(a=>a.id).join(','));
}

// World-space neutral detail should not reset at parcel or texture boundaries.
{
 let lo=1,hi=0;
 for(let z=-100;z<=100;z+=2)for(let x=-100;x<=100;x+=2){
  const v=villageTurfBrightness(x,z);
  assert(v>=.9-1e-12&&v<=1+1e-12);
  assert.equal(v,villageTurfBrightness(x,z));
  assert(Math.abs(v-villageTurfBrightness(x+.001,z))<.0001);
  assert(Math.abs(v-villageTurfBrightness(x,z+.001))<.0001);
  lo=Math.min(lo,v);hi=Math.max(hi,v);
 }
 assert(hi-lo>.04,'Macro variation should remain visible without strong color shifts');
 console.log('Village neutral turf macro brightness range:',lo,hi);
}

// Color and linear relief must agree at each staggered joint, bevel and face.
// Both halves of the tile and both wrap edges retain the same geometry mask.
{
 for(const size of [32,64,128]){
  const color=paverPixels(size),relief=paverReliefPixels(size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const i=4*(y*size+x),course=size/2;
   const sx=(x+(y>=course?course:0))%size,sy=y%course;
   const d=Math.min(sx,size-sx,sy,course-sy);
   const expected=d===0?0:d===1?128:255;
   assert.equal(relief[i],expected);
   assert.equal(color[i]===125,expected===0);
   assert.equal(color[i]===174,expected===128);
   assert.equal(color[i]>=204&&color[i]<=216,expected===255);
   for(const map of [color,relief]){
    assert.equal(map[i],map[i+1]);assert.equal(map[i],map[i+2]);assert.equal(map[i+3],255);
   }
  }
 }
 console.log('Village paver albedo and relief masks agree at all tile sizes');
}

// Reuse KAIST two-segment foliage in existing garden slots; no new sites.
{
 const sites=Array.from({length:100},(_,i)=>({id:i,x:i*2,z:0,y:2,radius:.6,h:.8,turn:i/100,tone:i/100}));
 const {shrubs,tufts}=splitVillageGardenSites(sites);
 assert.equal(shrubs.length,68);assert.equal(tufts.length,32);
 assert.equal(new Set([...shrubs,...tufts]).size,sites.length);
 assert([...shrubs,...tufts].every(s=>sites[s.id]===s));
 const geometry=villageGardenTuftGeometry(T),p=geometry.attributes.position;
 assert.equal(p.count,135);assert.equal(geometry.attributes.color.count,p.count);
 const normals=geometry.attributes.normal;
 assert.equal(normals.count,p.count);
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),normal=new T.Vector3();
 for(let i=0;i<p.count;i+=3){
  a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1).sub(a);c.fromBufferAttribute(p,i+2).sub(a);
  const expected=b.cross(c).normalize();
  assert(expected.lengthSq()>.99,'Nondegenerate donor blade triangle');
  for(let j=i;j<i+3;j++){
   normal.fromBufferAttribute(normals,j);
   assert(Math.abs(normal.length()-1)<1e-6);
   assert(normal.dot(expected)>.99999,'Face normal must follow the actual blade triangle');
  }
 }
 const copy=villageGardenTuftGeometry(T);
 assert.deepEqual(copy.attributes.position.array,p.array);
 copy.dispose();geometry.dispose();
 const height=(x,z)=>2+.17*x-.13*z;
 const slope=tufts.map(s=>({...s,y:height(s.x,s.z)}));
 const scene=new T.Scene(),mesh=addVillageGardenTufts(T,scene,slope,height);
 assert.equal(mesh.count,tufts.length);assert.equal(scene.children.length,1);
 assert(mesh.material.isMeshLambertMaterial,'Tufts must respond to the scene lighting');
 assert.equal(mesh.material.vertexColors,true);assert.equal(mesh.material.side,T.DoubleSide);
 assert.equal(mesh.material.emissive.getHex(),0);
 const normalChunk=villageTuftNormalChunk(T.ShaderChunk.defaultnormal_vertex);
 assert.notEqual(normalChunk,T.ShaderChunk.defaultnormal_vertex);
 assert(normalChunk.includes('cross( im[1], im[2] )'));
 assert(normalChunk.includes('cross( im[2], im[0] )'));
 assert(normalChunk.includes('cross( im[0], im[1] )'));
 assert(normalChunk.includes('bm * transformedNormal'));
 assert(!normalChunk.includes('transformedNormal = im * transformedNormal;'));
 const shader={vertexShader:'#include <defaultnormal_vertex>'};
 mesh.material.onBeforeCompile(shader);
 assert.equal(shader.vertexShader,normalChunk);
 const normalMatrix=new T.Matrix3(),aa=new T.Vector3(),bb=new T.Vector3(),cc=new T.Vector3();
 const cofactor=new T.Matrix3(),cx=new T.Vector3(),cy=new T.Vector3(),cz=new T.Vector3();
 const n=new T.Vector3(),want=new T.Vector3(),actual=new T.Vector3();
 for(let i=0;i<slope.length;i++){
  const matrix=new T.Matrix4();mesh.getMatrixAt(i,matrix);
  normalMatrix.getNormalMatrix(matrix);
  aa.setFromMatrixColumn(matrix,0);bb.setFromMatrixColumn(matrix,1);cc.setFromMatrixColumn(matrix,2);
  cx.crossVectors(bb,cc);cy.crossVectors(cc,aa);cz.crossVectors(aa,bb);
  cofactor.set(cx.x,cy.x,cz.x,cx.y,cy.y,cz.y,cx.z,cy.z,cz.z);
  for(let j=0;j<mesh.geometry.attributes.normal.count;j++){
   n.fromBufferAttribute(mesh.geometry.attributes.normal,j);
   want.copy(n).applyMatrix3(normalMatrix).normalize();
   actual.copy(n).applyMatrix3(cofactor).normalize();
   assert(actual.dot(want)>.999999,'Sheared blade lighting must use inverse-transpose normals');
  }
 }
 const v=new T.Vector3(),m=new T.Matrix4();
 for(let i=0;i<slope.length;i++){
  const s=slope[i];mesh.getMatrixAt(i,m);let gap=Infinity;
  // KAIST's grass instance uses the complete site height, even on a slope.
  assert(Math.abs(m.elements[5]-s.h)<1e-6);
  // Horizontal local axes retain the KAIST depth variation through the Y shear.
  assert(Math.abs(Math.hypot(m.elements[0],m.elements[2])-s.radius)<1e-6);
  assert(Math.abs(Math.hypot(m.elements[8],m.elements[10])-s.radius*(.69+.26*s.turn))<1e-6);
  const tint=new T.Color(),expectedTint=new T.Color(s.tone>.72?'#9c9c67':'#78874d').multiplyScalar(.90+.19*s.tone);
  mesh.getColorAt(i,tint);
  assert(Math.abs(tint.r-expectedTint.r)<1e-6&&Math.abs(tint.g-expectedTint.g)<1e-6&&Math.abs(tint.b-expectedTint.b)<1e-6);
  let maximumRelativeHeight=-Infinity;
  for(let j=0;j<mesh.geometry.attributes.position.count;j++){
   v.fromBufferAttribute(mesh.geometry.attributes.position,j).applyMatrix4(m);
   assert(Math.hypot(v.x-s.x,v.z-s.z)<=s.radius+.0002);
   assert(mesh.boundingSphere.containsPoint(v),'Sheared mesh must be inside its culling bounds');
   if(mesh.geometry.attributes.position.getY(j)===0)
    assert(Math.abs(v.y-height(v.x,v.z)+.035)<.0002,'Every root follows the planar slope');
   gap=Math.min(gap,v.y-height(v.x,v.z));
   maximumRelativeHeight=Math.max(maximumRelativeHeight,v.y-height(v.x,v.z));
  }
  assert(Math.abs(gap+.035)<.0002);
  assert(Math.abs(maximumRelativeHeight-(s.h-.035))<.0002,'Full donor blade height follows the DEM plane');
 }
 assert.equal(addVillageGardenTufts(T,scene,[],height),null);
 mesh.geometry.dispose();mesh.material.dispose();
 console.log('Village garden tuft mesh: 45 triangles per instance, existing site partition and slope support verified');
}

// SNU cardinal slope probes preserve the exact horizontal donor envelope.
{
 const origin=new T.Vector3(8,0,12),q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),.71);
 const base=new T.Matrix4().compose(origin,q,new T.Vector3(.6,.52,.6));
 const height=(x,z)=>2+.17*(x-8)-.13*(z-12);
 const m=base.clone();
 assert(villageTuftGrade(m,height,8,12,.6));
 for(const [x,y,z] of [[-.4,0,.3],[.4,.5,-.2],[0,1,0]]){
  const a=new T.Vector3(x,y,z).applyMatrix4(base);
  const b=new T.Vector3(x,y,z).applyMatrix4(m);
  assert.equal(a.x,b.x);assert.equal(a.z,b.z);
  assert(Math.abs(b.y-a.y-(height(a.x,a.z)-height(8,12)))<1e-9);
 }
 for(const invalid of [undefined,()=>NaN,(x,z)=>3*x]){
  const m=base.clone();
  assert.equal(villageTuftGrade(m,invalid,8,12,.6),false);
  assert.deepEqual(m.elements,base.elements);
 }
}


// A narrow mapped garden missed by the donor's coarse jittered grid can
// recover one small proxy, but never bypass the existing clearance contract.
{
 const [cx,cz]=villageCenter(world);
 const rect=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1],[x0,z0]].map(([x,z])=>[cx+x,cz+z]);
 const garden={id:123,tags:{leisure:'garden'},points:rect(0,0,1.6,1.8)};
 const fixture={origin:world.origin,areas:[garden]},height=()=>2,clear=()=>false;
 const snapshot=JSON.stringify(fixture),sites=villageGardenSites(fixture,clear,height);
 assert.equal(sites.length,1);
 assert.deepEqual(sites,villageGardenSites(fixture,clear,height));
 const [site]=sites;assert.equal(site.radius,.48);assert.equal(site.h,.48);
 assert(site.x-cx>=.63&&cx+1.6-site.x>=.63&&site.z-cz>=.63&&cz+1.8-site.z>=.63);
 assert.equal(JSON.stringify(fixture),snapshot);
 assert.equal(villageGardenSites(fixture,()=>true,height).length,0);
 assert.equal(villageGardenSites(fixture,clear,()=>NaN).length,0);
 assert.equal(villageGardenSites(fixture,clear,(x,z)=>4*x).length,0);
 assert.equal(villageGardenSites({...fixture,areas:[garden,{...garden,id:124,tags:{landuse:'flowerbed'}}]},clear,height).length,0);
 assert.equal(villageGardenSites({...fixture,areas:[{...garden,points:rect(0,0,1.1,1.8)}]},clear,height).length,0);
 console.log('Village bounded empty-garden fallback verified');
}


// The relief follows the existing periodic blade field, not random albedo noise.
{
 for(const size of [32,64,128,256]){
  const relief=villageTurfReliefPixels(size),albedo=villageTurfPixels(size);
  assert.deepEqual(relief,villageTurfReliefPixels(size));
  let seed=8402,min=255,max=0;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const u=x/size*2*Math.PI,v=y/size*2*Math.PI;
   const blade=Math.sin(13*u+43*v)*Math.sin(3*u+14*v);
   const i=4*(y*size+x),h=Math.round(127.5+127.5*blade);
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const tint=blade*9+(seed/4294967296-.5)*16;
   assert.deepEqual(albedo.subarray(i,i+4),new Uint8Array([79+tint,150+tint,64+tint,255]));
   assert.deepEqual(relief.subarray(i,i+4),new Uint8Array([h,h,h,255]));
   min=Math.min(min,h);max=Math.max(max,h);
  }
  assert(max-min>150);
 }
 console.log('Village turf blade relief and unchanged albedo verified');
}


// Sample the actual Float32 XZ coordinate before emitting Y and world UVs.
{
 const h=(x,z)=>.04*x-.13*z;
 for(let i=0;i<1000;i++){
  const x=1000+i*.123,z=-500+i*.017;
  const a=[x,z],b=[x+1,z],c=[x,z+1];
  const face=villagePavingFace(a,b,c,h,.065);
  assert.deepEqual(face,villagePavingFace(a,c,b,h,.065));
  assert(face.every(([x,y,z])=>y===Math.fround(h(x,z)+.065)));
  const [p,q,r]=face;
  assert((q[0]-p[0])*(r[2]-p[2])-(q[2]-p[2])*(r[0]-p[0])<0);
  assert.equal(villagePavingFace(a,b,c,(x,z)=>x===Math.fround(a[0])?NaN:0,.065),null);
 }
 for(const bad of [NaN,Infinity,-Infinity,undefined,null,1e40]){
  assert.equal(villagePavingFace([0,0],[1,0],[0,1],()=>bad,.065),null);
 }
 assert.equal(villagePavingFace([1000,0],[1000.000001,0],[1000,1],()=>0,.065),null);
 const road={tags:{highway:'footway',surface:'concrete'},points:[[1000.123456,-500.123456],[1004.123456,-498.123456]]};
 const g=pavingGeometry(T,[road],h);
 const p=g.attributes.position,uv=g.attributes.uv;
 assert(p.count>0);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i);
  assert.equal(p.getY(i),Math.fround(h(x,z)+.065));
  assert.equal(uv.getX(i),Math.fround(x/.24));
  assert.equal(uv.getY(i),Math.fround(z/.24));
 }
 const bad=pavingGeometry(T,[road],()=>NaN);
 for(const key of ['position','color','uv'])assert.equal(bad.attributes[key].count,0);
 g.dispose();bad.dispose();
 console.log('Village Float32 pavement sample/attribute fixtures passed');
}


// The retained KAIST canopy positions have radial roughness, so their
// original sphere normals no longer describe the actual triangles.
// Join only seam copies within a single lobe, using area-weighted faces.
{
 const p=[0,0,0,1,0,0,0,1,0, 0,0,0,0,0,2,1,0,0];
 const keys=['a','b','c','a','d','b'],fallback=Array(18).fill(0);
 const n=villageShrubNormals(p,keys,fallback);
 for(const j of [0,1,3,5]){
  assert(Math.abs(n[3*j])<1e-12);
  assert(Math.abs(n[3*j+1]-2/Math.sqrt(5))<1e-12);
  assert(Math.abs(n[3*j+2]-1/Math.sqrt(5))<1e-12);
 }
 assert.deepEqual(n.slice(6,9),[0,0,1]);
 assert.deepEqual(n.slice(12,15),[0,1,0]);
 const g=villageShrubGeometry(T),pos=g.attributes.position,normal=g.attributes.normal;
 assert.equal(pos.count,780);assert.equal(normal.count,pos.count);
 for(let lobe=0;lobe<4;lobe++){
  const seen=new Map();
  for(let i=lobe*240;i<Math.min((lobe+1)*240,pos.count);i++){
   const a=new T.Vector3().fromBufferAttribute(normal,i);
   assert(Math.abs(a.length()-1)<1e-6);
   const key=[pos.getX(i),pos.getY(i),pos.getZ(i)].map(x=>Math.round(x*1e5)).join(',');
   if(seen.has(key))assert(a.dot(seen.get(key))>.99999,'Shared lobe seam normal');
   else seen.set(key,a);
  }
 }
 g.dispose();
 console.log('Village shrub area-weighted displaced normals verified');
}


// Keep the original ground cover if the KAIST-derived turf clipping loses
// a material fraction of the parcel. Measure rendered XZ, not DEM slope.
{
 const p=new T.Float32BufferAttribute([1000,4,-500,1004,9,-500,1004,1,-494,1000,3,-494,1002,8,-497],3);
 const full=[0,1,2,0,2,3],split=[0,1,4,1,2,4,2,3,4,3,0,4];
 const expected=villageTurfProjectedArea(p,full);
 assert.equal(expected,24);
 assert.equal(villageTurfProjectedArea(p,split),expected);
 assert.equal(villageTurfProjectedArea(p,[2,1,0,3,2,0]),expected);
 assert(villageTurfCoverageOK(expected,villageTurfProjectedArea(p,split)));
 assert(!villageTurfCoverageOK(expected,villageTurfProjectedArea(p,split.slice(0,-3))));
 assert(!villageTurfCoverageOK(expected,villageTurfProjectedArea(p,[...full,0,1,2])));
 assert(Number.isNaN(villageTurfProjectedArea(p,[0,1,5])));
 assert(Number.isNaN(villageTurfProjectedArea(p,[0,1])));
 assert(villageTurfCoverageOK(100,99.95));
 assert(!villageTurfCoverageOK(100,99.8));
 for(const bad of [0,NaN,Infinity,-1])assert(!villageTurfCoverageOK(expected,bad));
 console.log('Village turf projected area preservation fixtures passed');
}

 // Rigid CC0 furniture sits upright at one elevation. Both footprint edges
 // must satisfy the donor's 45 cm tolerance together, not only against centre.
 {
  assert(villageFurnitureFlatOK((x,z)=>.25*x,0,0,1.4));
  assert(!villageFurnitureFlatOK((x,z)=>.25*x,0,0,1.4,true));
  assert(villageFurnitureFlatOK((x,z)=>.1*x,0,0,1.4,true));
  assert(!villageFurnitureFlatOK((x,z)=>x===0&&z===0?0:NaN,0,0,1.4,true));
  assert(!villageFurnitureFlatOK(()=>0,0,0,-1,true));
  for(let k=0;k<360;k++){
   const angle=k*Math.PI/180,rad=1.4;
   for(const rise of [.04,.15,.20,.30,.44,.46,.9]){
    const h=(x,z)=>100+rise/rad*(x*Math.cos(angle)+z*Math.sin(angle));
    const levels=Array.from({length:8},(_,j)=>h(rad*Math.cos(j*Math.PI/4),rad*Math.sin(j*Math.PI/4)));
    const legacy=villageFurnitureFlatOK(h,0,0,rad);
    const rigid=villageFurnitureFlatOK(h,0,0,rad,true);
    assert.equal(rigid,legacy&&Math.max(...levels)-Math.min(...levels)<.45);
   }
  }
  console.log('Village rigid furniture support span fixtures passed');
 }

// The existing CC0 bench proxy is confined to mapped outdoor seating,
// with the same grade, terrain and occupancy rules as generic furniture.
{
 const [cx,cz]=villageCenter(world);
 const ring=[[0,0],[8,0],[8,5],[0,5],[0,0]].map(([x,z])=>[cx+x,cz+z]);
 const area={id:1,tags:{leisure:'outdoor_seating'},points:ring};
 const fixture={origin:world.origin,areas:[area]},clear=()=>false,height=(x,z)=>2+(x-cx)*.01;
 const before=JSON.stringify(fixture),sites=villageSeatingSites(fixture,clear,height);
 assert.equal(sites.length,1);
 const [s]=sites;
 assert.equal(s.id,1);assert.equal(s.radius,1);
 assert(s.x-cx>=1.15&&cx+8-s.x>=1.15&&s.z-cz>=1.15&&cz+5-s.z>=1.15);
 assert.equal(s.y,height(s.x,s.z));assert(s.yaw===0||Math.abs(s.yaw)===Math.PI);
 assert.deepEqual(villageSeatingSites(fixture,clear,height),sites);
 assert.equal(JSON.stringify(fixture),before);
 for(const tags of [{access:'private'},{layer:'1'},{indoor:'yes'}])
  assert.equal(villageSeatingSites({...fixture,areas:[{...area,tags:{...area.tags,...tags}}]},clear,height).length,0);
 assert.equal(villageSeatingSites(fixture,()=>true,height).length,0);
 assert.equal(villageSeatingSites(fixture,clear,()=>NaN).length,0);
 assert.equal(villageSeatingSites(fixture,clear,(x,z)=>x).length,0);
 assert.equal(villageSeatingSites({...fixture,areas:[area,{id:2,points:ring,tags:{natural:'water'}}]},clear,height).length,0);
 const mapped=villageSeatingSites(world,clear,()=>0);
 assert.deepEqual(mapped.map(s=>s.id).sort((a,b)=>a-b),[913605375,913605379,913605380,913605388]);
 const manifest=JSON.parse(fs.readFileSync('assets/cc0/library.json','utf8')).items.bench_wood;
 assert.equal(manifest.license,'CC0-1.0');
 assert.equal(manifest.file,'lib/bench_wood.glb');
 assert(Math.hypot(manifest.size[0],manifest.size[2])/2<1);
 const bytes=fs.readFileSync(new URL('./assets/bench_wood.glb',import.meta.url));
 assert.equal(bytes.length,12404);assert.equal(bytes.toString('ascii',0,4),'glTF');
 const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
 const box=gltf.accessors[gltf.meshes[0].primitives[0].attributes.POSITION];
 assert.equal(box.count,369);assert.equal(box.min[1],0);
 assert(Math.hypot(Math.max(Math.abs(box.min[0]),Math.abs(box.max[0])),Math.max(Math.abs(box.min[2]),Math.abs(box.max[2])))<1);
 console.log('Village mapped outdoor seating CPU candidates (flat fixture):',mapped.length);
}

// The exact CC0 bench's +Z side is open. Keep the parcel axis and all
// clearances, but choose the half-turn facing the nearest public approach.
{
 const road=(points,tags={})=>({points,tags:{highway:'footway',...tags}});
 const front=road([[-5,5],[5,5]]),rear=road([[-5,-5],[5,-5]]);
 const cases=[
  [[],0,0],[[front],0,0],[[rear],0,Math.PI],
  [[road([[5,-5],[-5,-5]])],0,Math.PI],
  [[rear,front],0,0],[[front,rear],0,0],
  [[road([[-5,-4],[5,-4]]),front],0,Math.PI],
  [[road([[-5,-21],[5,-21]])],0,0],
  [[road([[-5,-5],[5,-5]],{access:'private'})],0,0],
  [[road([[-5,-5],[5,-5]],{footway:'crossing'})],0,0],
  [[road([[-5,-5],[5,-5]],{bridge:'yes'})],0,0],
  [[road([[-5,-5],[5,-5]],{area:'yes'})],0,0],
  [[road([[-5,-5],null,[5,-5]])],0,0],
  [[road([[-5,-5],[-5,-5]])],0,0],
  [[road([[-5,-3],[-5,3]])],Math.PI/2,Math.PI*1.5],
  [[road([[-5,0],[5,0]])],0,0],
  [[road([[-5,-5],[5,-5]],{access:'private',foot:'yes'})],0,Math.PI],
  [[road([[-5,-5],[5,-5]],{highway:'service'})],0,0]
 ];
 for(const [roads,yaw,expected] of cases)assert(Math.abs(villageBenchYaw(roads,0,0,yaw)-expected)<1e-10);
 // Three nearly equidistant segments: the closest rear/front tie must
 // preserve the original facing independent of OSM iteration order.
 const tieRear=road([[-5,-4],[5,-4]]),tieFront=road([[-5,4.0000008],[5,4.0000008]]),farRear=road([[-5,-4.0000016],[5,-4.0000016]]);
 for(const order of [[tieRear,tieFront,farRear],[tieRear,farRear,tieFront],[tieFront,tieRear,farRear],[tieFront,farRear,tieRear],[farRear,tieRear,tieFront],[farRear,tieFront,tieRear]])
  assert.equal(villageBenchYaw(order,0,0,0),0);
 assert.equal(villageBenchYaw([tieRear,road([[-5,4.000003],[5,4.000003]])],0,0,0),Math.PI);

 for(let i=0;i<360;i++){
  const theta=i*Math.PI/180,fx=Math.sin(theta),fz=Math.cos(theta),sx=Math.cos(theta),sz=-Math.sin(theta);
  const back=road([[-fx*4-sx*2,-fz*4-sz*2],[-fx*4+sx*2,-fz*4+sz*2]]);
  assert(Math.abs(villageBenchYaw([back],0,0,theta)-theta-Math.PI)<1e-10);
 }
 // Verify the exact pinned binary rather than guessing its front axis.
 const bytes=fs.readFileSync(new URL('./assets/bench_wood.glb',import.meta.url));
 const n=bytes.readUInt32LE(12),gltf=JSON.parse(bytes.toString('utf8',20,20+n));
 const p=gltf.accessors[gltf.meshes[0].primitives[0].attributes.POSITION],v=gltf.bufferViews[p.bufferView];
 assert.equal(p.componentType,5126);assert.equal(p.type,'VEC3');
 const offset=28+n+(v.byteOffset||0)+(p.byteOffset||0),stride=v.byteStride||12;
 let backrest=0;
 for(let i=0;i<p.count;i++){
  const at=offset+i*stride;
  if(bytes.readFloatLE(at+4)>.75){assert(bytes.readFloatLE(at+8)<0);backrest++;}
 }
 assert.equal(backrest,87);
 // A real placement fixture: only yaw may change; the reserved circle,
 // centre elevation and selected site remain identical.
 const [cx,cz]=villageCenter(world),ring=[[0,0],[8,0],[8,5],[0,5],[0,0]].map(([x,z])=>[cx+x,cz+z]);
 const area={id:1,tags:{leisure:'outdoor_seating'},points:ring};
 const base={origin:world.origin,areas:[area]},clear=()=>false,height=()=>0;
 const [a]=villageSeatingSites(base,clear,height);
 const side=a.yaw===0?-1:1,z=cz+(side<0?-10:15);
 const [b]=villageSeatingSites({...base,roads:[road([[cx,z],[cx+8,z]])]},clear,height);
 assert(b);assert.deepEqual({...b,yaw:a.yaw},a);assert.equal(b.yaw,a.yaw+Math.PI);
 console.log('Village bench approach orientation fixtures passed:',cases.length+360,'backrest vertices:',backrest);
}

// Exact pinned CC0 donor support: preserve horizontal placement and upright pose.
{
 const bytes=fs.readFileSync(new URL('./assets/bench_wood.glb',import.meta.url));
 const n=bytes.readUInt32LE(12),gltf=JSON.parse(bytes.toString('utf8',20,20+n));
 const p=gltf.accessors[gltf.meshes[0].primitives[0].attributes.POSITION],v=gltf.bufferViews[p.bufferView];
 const offset=28+n+(v.byteOffset||0)+(p.byteOffset||0),stride=v.byteStride||12;
 const vertices=Array.from({length:p.count},(_,i)=>[0,4,8].map(d=>bytes.readFloatLE(offset+i*stride+d)));
 for(let deg=0;deg<360;deg++){
  const site={x:20,y:15,z:-30,yaw:deg*Math.PI/180},c=Math.cos(site.yaw),s=Math.sin(site.yaw);
  for(const height of [()=>15,(x,z)=>15+.11*(x-20)-.09*(z+30),(x,z)=>15+.04*(x-20)*(z+30)]){
   const y=villageBenchSupport(vertices,site,height);assert(y!==null);
   const gaps=vertices.map(([a,b,d])=>y+b-height(site.x+c*a+s*d,site.z-s*a+c*d));
   assert(Math.abs(Math.min(...gaps)-.005)<1e-10);assert(Math.abs(y-site.y)<.45);
  }
 }
 const site={x:0,y:0,z:0,yaw:0};
 assert.equal(villageBenchSupport(vertices,site,()=>NaN),null);
 assert.equal(villageBenchSupport(vertices,site,()=>1),null);
 assert.equal(villageBenchSupport([],site,()=>0),null);
 assert.equal(villageBenchSupport([[0,NaN,0]],site,()=>0),null);
 assert(Math.abs(villageBenchSupport(vertices,site,()=>0)-.005)<1e-12);

 // Exact loaded footprint can span a steep interior grade even when the
 // centre and highest support are each within the original 45 cm limit.
 const pair=[[-.6,0,0],[.6,0,0]];
 assert.equal(villageBenchSupport(pair,site,x=>.4*x),null);
 assert.equal(villageBenchSupport(pair,site,x=>-.4*x),null);
 assert.equal(villageBenchSupport(pair,site,x=>x<0?-.3:.2),null);
 assert(Math.abs(villageBenchSupport(pair,site,x=>.25*x)-.155)<1e-12);
 for(let deg=0;deg<360;deg++){
  const yaw=deg*Math.PI/180,c=Math.cos(yaw),s=Math.sin(yaw);
  const pose={...site,yaw};
  assert.equal(villageBenchSupport(pair,pose,(x,z)=>.4*(x*c-z*s)),null);
  assert(Math.abs(villageBenchSupport(pair,pose,(x,z)=>.25*(x*c-z*s))-.155)<1e-12);
 }
 console.log('Village CC0 bench support: 1080 rotated flat/slope/saddle fixtures');
}

// Do not render optional plants across a partially missing DEM footprint.
// Compact surviving instance slots and metadata, with the same donor poses.
{
 const sites=[0,10,20].map((x,id)=>({id,x,z:0,y:2,radius:.65,h:.7,turn:.37,tone:.5}));
 const material=new T.MeshStandardMaterial({vertexColors:true});
 const height=(x,z)=>x>10.05&&x<11?NaN:2;
 for(const build of [
  (scene,sites,height)=>addVillageGardenShrubs(T,scene,sites,material,height),
  (scene,sites,height)=>addVillageGardenTufts(T,scene,sites,height)
 ]){
  const scene=new T.Scene(),mesh=build(scene,sites,height),m=new T.Matrix4();
  assert(mesh);assert.equal(mesh.count,2);assert.deepEqual(mesh.userData.sites,[sites[0],sites[2]]);
  assert.equal(scene.children.length,1);
  mesh.getMatrixAt(0,m);assert.equal(m.elements[12],0);
  mesh.getMatrixAt(1,m);assert.equal(m.elements[12],20);
  assert(Math.abs(m.elements[13]-1.965)<.001);
  const empty=new T.Scene();
  assert.equal(build(empty,sites,()=>NaN),null);assert.equal(empty.children.length,0);
  mesh.dispose();mesh.geometry.dispose();if(mesh.material!==material)mesh.material.dispose();
 }
 material.dispose();
 const p=new T.Float32BufferAttribute([0,0,0,.3,.1,.4,-.3,.2,-.4],3);
 const m=new T.Matrix4(),v=new T.Vector3();
 assert.equal(villagePlantSupport(p,m,v,()=>2,9),2);
 assert.equal(villagePlantSupport(p,m,v,x=>x>0?NaN:2,9),null);
 assert.equal(villagePlantSupport(p,m,v,undefined,9),9);
 assert.equal(villagePlantSupport(p,m,v,undefined,NaN),null);
 console.log('Village garden missing DEM: compact valid shrub and tuft instances');
}

// SNU flatOK centre tolerance must also hold at the actual donor vertices,
// not just the earlier eight radial probes. Retain gentle valid slopes.
{
 const p=new T.Float32BufferAttribute([0,0,0,.3,.1,.4,-.3,.2,-.4],3);
 const m=new T.Matrix4(),v=new T.Vector3();
 for(let i=0;i<360;i++){
  const a=i*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  m.makeRotationY(a).setPosition(1000,0,-800);
  const local=(x,z)=>(x-1000)*c-(z+800)*s;
  assert.equal(villagePlantSupport(p,m,v,(x,z)=>local(x,z)>.15?3:2,2),null);
  assert.equal(villagePlantSupport(p,m,v,(x,z)=>local(x,z)<-.15?1:2,2),null);
  assert.equal(villagePlantSupport(p,m,v,()=>2,2),2);
  assert.notEqual(villagePlantSupport(p,m,v,x=>2+.1*(x-1000),2),null);
  // Both edges can individually pass the centre check yet span 60 cm.
  const wide=(x,z)=>2+(local(x,z)>.15?.3:local(x,z)<-.15?-.3:0);
  const mild=(x,z)=>2+(local(x,z)>.15?.15:local(x,z)<-.15?-.15:0);
  assert.equal(villagePlantSupport(p,m,v,wide,2),null);
  assert.notEqual(villagePlantSupport(p,m,v,mild,2),null);
 }
 const sites=[0,10,20].map((x,id)=>({id,x,z:0,y:2,radius:.65,h:.7,turn:.37,tone:.5}));
 const material=new T.MeshStandardMaterial({vertexColors:true});
 for(const build of [
  (scene,sites,height)=>addVillageGardenShrubs(T,scene,sites,material,height),
  (scene,sites,height)=>addVillageGardenTufts(T,scene,sites,height)
 ]){
  const scene=new T.Scene(),mesh=build(scene,sites,x=>x>10.05&&x<11?3:2);
  assert(mesh);assert.equal(mesh.count,2);
  assert.deepEqual(mesh.userData.sites,[sites[0],sites[2]]);
  mesh.dispose();mesh.geometry.dispose();if(mesh.material!==material)mesh.material.dispose();
 }
 material.dispose();
 console.log('Village planting hidden DEM discontinuities: rotated support and compact instance regressions');
}

// Generic OSM paving is a single neutral finish, not an inferred curb.
{
 const mapped=partitionVillageRoads(world).promenades.filter(r=>r.tags.surface==='paved');
 assert(mapped.length>0,'Expected real Village generic paved ways');
 const tint=new T.Color(0xbab5aa);
 for(const way of mapped){
  const before=JSON.stringify(way),g=pavingGeometry(T,[way],()=>0);
  const concrete=pavingGeometry(T,[{...way,tags:{...way.tags,surface:'concrete'}}],()=>0);
  assert(g.attributes.position.count>0);
  assert.deepEqual(g.attributes.position.array,concrete.attributes.position.array);
  assert.deepEqual(g.attributes.uv.array,concrete.attributes.uv.array);
  assert.deepEqual(g.groups,concrete.groups);
  for(let i=0;i<g.attributes.color.count;i++){
   const c=g.attributes.color;
   assert(Math.abs(c.getX(i)-tint.r)<1e-6&&Math.abs(c.getY(i)-tint.g)<1e-6&&Math.abs(c.getZ(i)-tint.b)<1e-6);
  }
  assert.equal(JSON.stringify(way),before);
  g.dispose();concrete.dispose();
 }
 console.log('Village generic paved full-width mapped ways:',mapped.length);
}

// Reject a partial shared plaza fill and retry the existing per-face DEM clip.
// Force the second triangulation (the shared area adapter) to omit one face.
// The first triangulation establishes the intended mapped area.
{
 const ground=new T.PlaneGeometry(8,8,2,2).rotateX(-Math.PI/2).translate(4,0,4);
 [0,2,1,3,9,2,1,4,0].forEach((y,i)=>ground.attributes.position.setY(i,y));
 const drape=promenadeDrape(ground);assert(drape);
 const plaza={tags:{highway:'pedestrian',area:'yes',surface:'paving_stones'},points:[[2,2],[6,2],[6,6],[2,6],[2,2]]};
 const snapshot=JSON.stringify(plaza),normal=pavingGeometry(T,[plaza],()=>-999,ground);
 let calls=0;
 const partial={...T,ShapeUtils:{triangulateShape(ring,holes){
  const faces=T.ShapeUtils.triangulateShape(ring,holes);
  return ++calls===2?faces.slice(0,1):faces;
 }}};
 const repaired=pavingGeometry(partial,[plaza],()=>-999,ground);
 assert.equal(calls,2,'Exercise shared partial area emission');
 for(const g of [normal,repaired]){
  const p=g.attributes.position;
  assert(Math.abs(villageTurfProjectedArea(p)-16)<.016);
  assert.equal(g.attributes.color.count,p.count);
  assert.equal(g.attributes.uv.count,p.count);
  assert.equal(g.groups.reduce((sum,group)=>sum+group.count,0),p.count);
  for(let i=0;i<p.count;i++){
   assert(Math.abs(p.getY(i)-drape.height(p.getX(i),p.getZ(i))-.078)<1e-5);
   assert(g.attributes.normal.getY(i)>0);
  }
 }
 assert.equal(JSON.stringify(plaza),snapshot);
 normal.dispose();repaired.dispose();ground.dispose();
 console.log('Village plaza partial shared fill regression passed');
}


// Exact duplicate clipped faces must not compensate for a missing half of a
// mapped plaza. Reuse the nonplanar DEM fixture, with equal-area source faces.
{
 const ground=new T.PlaneGeometry(8,8,2,2).rotateX(-Math.PI/2).translate(4,0,4);
 [0,2,1,3,9,2,1,4,0].forEach((y,i)=>ground.attributes.position.setY(i,y));
 const drape=promenadeDrape(ground);assert(drape);
 const plaza={tags:{highway:'pedestrian',area:'yes',surface:'paving_stones'},points:[[2,2],[6,2],[6,6],[2,6],[2,2]]};
 const snapshot=JSON.stringify(plaza);
 const normal=pavingGeometry(T,[plaza],()=>-999,ground);
 const keys=g=>{
  const p=g.attributes.position,out=[];
  for(let i=0;i<p.count;i+=3)out.push([0,1,2].map(j=>[p.getX(i+j),p.getZ(i+j)].join(',')).sort().join(';'));
  return out;
 };
 assert.equal(new Set(keys(normal)).size,keys(normal).length);
 for(const omit of [true,false]){
  let calls=0;
  const faulty={...T,ShapeUtils:{triangulateShape(ring,holes){
   const faces=T.ShapeUtils.triangulateShape(ring,holes);
   if(++calls!==2)return faces;
   const duplicate=faces[0].slice().reverse();
   return omit?[faces[0],duplicate]:[...faces,duplicate];
  }}};
  const repaired=pavingGeometry(faulty,[plaza],()=>-999,ground);
  assert.equal(calls,2);
  assert.equal(new Set(keys(repaired)).size,keys(repaired).length);
  assert(Math.abs(villageTurfProjectedArea(repaired.attributes.position)-16)<.016);
  assert.equal(repaired.attributes.color.count,repaired.attributes.position.count);
  assert.equal(repaired.attributes.uv.count,repaired.attributes.position.count);
  for(let i=0;i<repaired.attributes.position.count;i++){
   const p=repaired.attributes.position;
   assert(Math.abs(p.getY(i)-drape.height(p.getX(i),p.getZ(i))-.078)<1e-5);
  }
  repaired.dispose();
 }
 assert.equal(JSON.stringify(plaza),snapshot);
 normal.dispose();ground.dispose();
 console.log('Village duplicate plaza face coverage regression passed');
}


// Two distinct equal-area triangles can overlap while the summed projected
// area remains correct. Compare to the existing fallback on the same DEM.
{
 const ground=new T.PlaneGeometry(8,8,2,2).rotateX(-Math.PI/2).translate(4,0,4);
 [0,2,1,3,9,2,1,4,0].forEach((y,i)=>ground.attributes.position.setY(i,y));
 const plaza={tags:{highway:'pedestrian',area:'yes',surface:'paving_stones'},points:[[2,2],[6,2],[6,6],[2,6],[2,2]]};
 const snapshot=JSON.stringify(plaza);
 function buildWith(second){
  let calls=0;
  const injected={...T,ShapeUtils:{triangulateShape(ring,holes){
   const faces=T.ShapeUtils.triangulateShape(ring,holes);
   return ++calls===2?second(faces):faces;
  }}};
  const g=pavingGeometry(injected,[plaza],()=>-999,ground);
  assert.equal(calls,2);return g;
 }
 const fallback=buildWith(()=>[]);
 const repaired=buildWith(faces=>{
  const first=faces[0],missing=[0,1,2,3].find(i=>!first.includes(i));
  // Share one outer edge instead of the diagonal of the first triangle.
  const pair=first.flatMap((a,i)=>first.slice(i+1).map(b=>[a,b])).find(([a,b])=>Math.abs(a-b)===1||Math.abs(a-b)===3);
  return [first,[...pair,missing]];
 });
 for(const name of ['position','uv','color','normal']){
  assert.deepEqual(repaired.attributes[name].array,fallback.attributes[name].array,name);
 }
 assert.deepEqual(repaired.groups,fallback.groups);
 assert(Math.abs(villageTurfProjectedArea(repaired.attributes.position)-16)<.016);
 assert.equal(JSON.stringify(plaza),snapshot);
 fallback.dispose();repaired.dispose();ground.dispose();
 console.log('Village distinct overlapping plaza source faces regression passed');
}

// A rectangular candidate search is only a broad phase for the existing
// circular Village review scope. Both planting passes and seating must
// keep the whole decorative footprint inside it, including corner parcels.
{
 const origin=[-122.308,47.655], [cx,cz]=villageCenter({origin});
 const rect=(x,z,w,h)=>[[x,z],[x+w,z],[x+w,z+h],[x,z+h],[x,z]].map(([a,b])=>[cx+a,cz+b]);
 const clear=()=>false,height=()=>2;
 for(const [kind,build] of [['garden',villageGardenSites],['outdoor_seating',villageSeatingSites]]){
  const make=(x,z,w,h)=>({origin,areas:[{id:1,tags:{leisure:kind},points:rect(x,z,w,h)}]});
  assert.equal(build(make(170,170,10,10),clear,height).length,0);
  const inside=make(200,0,10,10);
  assert(build(inside,clear,height).length>0);
  const edge=make(223,-6,12,12),before=JSON.stringify(edge);
  for(const s of build(edge,clear,height))
   assert(inVillage(edge,s.x,s.z,s.radius));
  assert.equal(JSON.stringify(edge),before);
 }
 for(const radius of [.48,.75,1,1.4]){
  assert(inVillage({origin},cx+229-radius,cz,radius));
  assert(!inVillage({origin},cx+230.01-radius,cz,radius));
 }
 assert(!inVillage({origin},cx,cz,-1));
 assert(!inVillage({origin},cx,cz,NaN));
 assert(!inVillage({origin},cx,cz,Infinity));
 console.log('Village circular planting and seating scope fixtures passed');
}

// A reversed miter can form a bow-tie even when both triangles have positive
// absolute area. Keep the incoming segment filled and the original diagonal.
{
 const sides=[[[-1,0],[1,0]],[[-1,2],[1,2]],[[1,4],[-1,4]],[[1,2],[-1,2]]];
 const faces=[...villageRibbonFaces(sides)];
 assert.deepEqual(faces.slice(0,2),[[[1,0],[1,2],[-1,0]],[[-1,0],[1,2],[-1,2]]]);
 const contains=([a,b,c],p)=>{
  const cross=(u,v)=> (v[0]-u[0])*(p[1]-u[1])-(v[1]-u[1])*(p[0]-u[0]);
  const signs=[cross(a,b),cross(b,c),cross(c,a)];
  return signs.every(x=>x>=-1e-9)||signs.every(x=>x<=1e-9);
 };
 for(let x=-.95;x<1;x+=.1)for(let z=2.037;z<4;z+=.1)
  assert(faces.slice(2,4).some(f=>contains(f,[x,z])),'Incoming reversal ribbon has a hole');
 assert.deepEqual(sides[2],[[1,4],[-1,4]],'Do not mutate the shared miter stations');
 console.log('Village reversed-miter ribbon coverage regression passed');
}

// Long, narrow mapped garden strips use bounded interior infill after the
// original passes, retaining the same minimum spacing and clearance.
{
 const origin=[-122.308,47.655], [cx,cz]=villageCenter({origin});
 const rect=(w,h)=>[[0,0],[w,0],[w,h],[0,h],[0,0]].map(([x,z])=>[cx+x,cz+z]);
 const garden={id:901,tags:{leisure:'garden'},points:rect(13.2,2.1)};
 const fixture={origin,areas:[garden]},height=()=>2,clear=()=>false;
 const before=JSON.stringify(fixture),sites=villageGardenSites(fixture,clear,height);
 assert(sites.length>=3);
 assert.deepEqual(sites,villageGardenSites(fixture,clear,height));
 assert.equal(JSON.stringify(fixture),before);
 for(const s of sites){
  assert(s.x-cx>=s.radius+.15&&cx+13.2-s.x>=s.radius+.15);
  assert(s.z-cz>=s.radius+.15&&cz+2.1-s.z>=s.radius+.15);
 }
 for(let i=0;i<sites.length;i++)for(let j=0;j<i;j++)
  assert(Math.hypot(sites[i].x-sites[j].x,sites[i].z-sites[j].z)>=2.5);
 const blocked=(x,z,r)=>Math.abs(x-cx-6.6)<2+r;
 const remaining=villageGardenSites(fixture,blocked,height);
 assert(remaining.every(s=>!blocked(s.x,s.z,s.radius)));
 assert.equal(villageGardenSites(fixture,()=>true,height).length,0);
 assert.equal(villageGardenSites({...fixture,areas:[{...garden,points:rect(13.2,1.1)}]},clear,height).length,0);
 console.log('Village narrow mapped garden infill verified:',sites.length);
}


 // A diagonal mapped bed is narrow despite wide axis-aligned bounds.
 // Reuse the existing KAIST interior infill, preserving exact OSM edges.
 {
  const origin=[-122.308,47.655], [cx,cz]=villageCenter({origin});
  const c=Math.SQRT1_2;
  const ring=[[0,0],[16,0],[16,1.9],[0,1.9],[0,0]].map(([u,v])=>[cx+c*(u-v),cz+c*(u+v)]);
  const garden={id:902,tags:{leisure:'garden'},points:ring};
  const fixture={origin,areas:[garden]},clear=()=>false,height=()=>2;
  const snapshot=JSON.stringify(fixture),sites=villageGardenSites(fixture,clear,height);
  assert(sites.length>=3);
  assert.deepEqual(sites,villageGardenSites(fixture,clear,height));
  assert.equal(JSON.stringify(fixture),snapshot);
  for(const s of sites){
   const u=c*(s.x-cx+s.z-cz),v=c*(s.z-cz-s.x+cx);
   assert(u>=s.radius+.15-1e-8&&16-u>=s.radius+.15-1e-8);
   assert(v>=s.radius+.15-1e-8&&1.9-v>=s.radius+.15-1e-8);
   assert(inVillage(fixture,s.x,s.z,s.radius));
  }
  for(let i=0;i<sites.length;i++)for(let j=0;j<i;j++)
   assert(Math.hypot(sites[i].x-sites[j].x,sites[i].z-sites[j].z)>=2.5);
  assert.equal(villageGardenSites(fixture,()=>true,height).length,0);
  assert.equal(villageGardenSites(fixture,clear,()=>NaN).length,0);
  console.log('Village diagonal narrow garden infill:',sites.length);
 }


// Sparse wider gardens use the same bounded KAIST interior probe after
// all existing jitter, empty-parcel and narrow-bed passes.
{
 const origin=[-122.308,47.655],[cx,cz]=villageCenter({origin});
 const points=[[0,0],[4.5,0],[4.5,5],[0,5],[0,0]].map(([x,z])=>[cx+x,cz+z]);
 const fixture={origin,areas:[{id:903,tags:{leisure:'garden'},points}]};
 const snapshot=JSON.stringify(fixture),clear=()=>false,height=()=>2;
 const sites=villageGardenSites(fixture,clear,height);
 assert.equal(sites.length,3,'Retain one jittered proxy and add at most two interior proxies');
 assert.deepEqual(sites,villageGardenSites(fixture,clear,height));
 assert.equal(JSON.stringify(fixture),snapshot);
 for(const s of sites){
  assert(inVillage(fixture,s.x,s.z,s.radius));
  assert(s.x-cx>=s.radius+.15&&cx+4.5-s.x>=s.radius+.15);
  assert(s.z-cz>=s.radius+.15&&cz+5-s.z>=s.radius+.15);
  assert.equal(s.y,2);
 }
 for(let i=0;i<sites.length;i++)for(let j=0;j<i;j++)
  assert(Math.hypot(sites[i].x-sites[j].x,sites[i].z-sites[j].z)>=2.5);
 assert.equal(villageGardenSites(fixture,()=>true,height).length,0);
 assert.equal(villageGardenSites(fixture,clear,()=>NaN).length,0);
 console.log('Village sparse wider garden bounded infill verified:',sites.length);
}


// Exact garden ring replacement, using the existing KAIST foliage shader.
{
 const [cx,cz]=villageCenter(world),targets=world.areas.filter(a=>isVillageGardenGround(world,a));
 assert(targets.length>0);
 const ground=new T.PlaneGeometry(480,480,120,120).rotateX(-Math.PI/2).translate(cx,0,cz);
 const p=ground.attributes.position;
 for(let i=0;i<p.count;i++)p.setY(i,2+Math.sin(p.getX(i)*.17)*Math.cos(p.getZ(i)*.12));
 ground.computeVertexNormals();
 const canvas={getContext:()=>({fillRect(){},beginPath(){},ellipse(){},fill(){}})};
 const before=JSON.stringify(world),scene=new T.Scene(),drape=promenadeDrape(ground);
 const result=addVillageGardenGround(T,scene,world,()=>-999,ground,canvas);
 assert.equal(result.meshes.length,targets.length);
 assert.equal(result.landcoverData.areas.length,world.areas.length-targets.length);
 assert.equal(result.landcoverData.trees,world.trees);
 assert.equal(JSON.stringify(world),before);
 for(const m of result.meshes){
  assert.equal(m.receiveShadow,true);assert.equal(m.castShadow,false);
  assert.equal(m.material,result.meshes[0].material);
  assert.equal(m.material.userData.uwLeafDetail,true);
  assert.equal(m.material.side,T.DoubleSide);
  assert.equal(m.material.polygonOffset,true);
  assert.equal(m.material.polygonOffsetFactor,-1);
  assert.equal(m.material.polygonOffsetUnits,-2);
  assert.equal(m.name,'University Village mapped garden ground');
  const a=targets.find(t=>t.id===m.userData.osmId),g=m.geometry,v=g.attributes.position,c=g.attributes.color;
  assert(a&&g.index.count>0);
  for(const attr of Object.values(g.attributes))assert.equal(attr.count,v.count,'Compacted garden attributes must match positions');
  assert.deepEqual(villageTurfFaceIndices(v,g.index),Array.from(g.index.array));
  const expected=new T.Color(0x7b9a66);
  for(let i=0;i<v.count;i++){
   const x=v.getX(i),z=v.getZ(i),tone=.965+.035*Math.sin(x*.19+z*.07)*Math.cos(z*.13);
   assert(Math.abs(v.getY(i)-drape.height(x,z)-.045)<.0001);
   assert(Math.abs(c.getX(i)-expected.r*tone)<1e-6);
   assert(Math.abs(c.getY(i)-expected.g*tone)<1e-6);
   assert(Math.abs(c.getZ(i)-expected.b*tone)<1e-6);
  }
  g.dispose();
 }
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
 result.meshes[0].material.onBeforeCompile(shader);
 assert(shader.uniforms.leafDetail.value.isTexture);
 const detailTexture=shader.uniforms.leafDetail.value;
 assert.equal(detailTexture.anisotropy,8);
 assert.equal(detailTexture.minFilter,T.LinearMipmapLinearFilter);
 assert.equal(detailTexture.magFilter,T.LinearFilter);
 assert.equal(detailTexture.wrapS,T.RepeatWrapping);
 assert.equal(detailTexture.wrapT,T.RepeatWrapping);
 assert.equal(detailTexture.generateMipmaps,true);
 const textureVersion=detailTexture.version;
 const shaderAgain={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
 result.meshes[0].material.onBeforeCompile(shaderAgain);
 assert.equal(shaderAgain.uniforms.leafDetail.value,detailTexture);
 assert.equal(detailTexture.version,textureVersion,'Do not re-upload foliage on a shader variant');
 const shrubMaterial=villageLeafMaterial(T,canvas);
 const shrubShader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
 shrubMaterial.onBeforeCompile(shrubShader);
 assert.equal(shrubShader.uniforms.leafDetail.value.anisotropy,8);
 assert(shrubShader.vertexShader.includes('instanceMatrix*vec4(position,1.)'));
 assert(shrubShader.fragmentShader.includes('texture2D(leafDetail'));
 shrubShader.uniforms.leafDetail.value.dispose();shrubMaterial.dispose();
 assert(shader.vertexShader.includes('foliagePosition=position'));
 assert(shader.fragmentShader.includes('texture2D(leafDetail'));
 shader.uniforms.leafDetail.value.dispose();result.meshes[0].material.dispose();
 assert.equal(addVillageGardenGround(T,new T.Scene(),world,()=>0,null,canvas).landcoverData,world);
 const tiny=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2).translate(cx,0,cz);
 assert.equal(addVillageGardenGround(T,new T.Scene(),world,()=>0,tiny,canvas).landcoverData,world);
 tiny.dispose();ground.dispose();
 for(const patch of [{surface:'paved'},{layer:'1'},{bridge:'yes'},{leisure:'park'}])
  assert(!isVillageGardenGround(world,{...targets[0],tags:{...targets[0].tags,...patch}}));
 console.log('Village mapped garden ground replacements:',targets.map(a=>a.id).join(','));
}

// Explicit non-grass garden surfaces must not receive procedural 3D plants.
// Use the same ground-cover classification, without changing mapped rings.
{
 const origin=[-122.308,47.655],[cx,cz]=villageCenter({origin});
 const points=[[0,0],[12,0],[12,8],[0,8],[0,0]].map(([x,z])=>[cx+x,cz+z]);
 for(const surface of [undefined,'grass','paved','concrete','asphalt','paving_stones','artificial_turf','gravel','wood','sand']){
  const area={id:42,tags:{leisure:'garden',...(surface?{surface}:{})},points},fixture={origin,areas:[area]};
  const snapshot=JSON.stringify(fixture),expected=surface===undefined||surface==='grass';
  assert.equal(isVillageGardenGround(fixture,area),expected);
  assert.equal(villageGardenSites(fixture,()=>false,()=>2).length>0,expected);
  assert.equal(JSON.stringify(fixture),snapshot);
 }
 console.log('Village explicit garden surface and plant eligibility fixtures passed');
}

 // The additional off-axis lobe must retain real 3D volume, not duplicate
 // the first two. Instance normalization preserves the reserved site envelope.
 {
  const g=villageShrubGeometry(T),p=g.attributes.position;
  const mean=(start)=>{const v=new T.Vector3();for(let j=start;j<start+240;j++)v.add(new T.Vector3().fromBufferAttribute(p,j));return v.multiplyScalar(1/240);};
  const a=mean(0),b=mean(240),c=mean(480);
  const rear=new T.Vector3();for(let j=720;j<780;j++)rear.add(new T.Vector3().fromBufferAttribute(p,j));rear.multiplyScalar(1/60);
  assert(rear.z<a.z-.25&&rear.z<c.z-.45);
  assert(c.x>a.x&&c.x>b.x&&c.z>a.z&&c.z>b.z);
  assert(c.distanceTo(a)>.3&&c.distanceTo(b)>.5);
  const material=new T.MeshStandardMaterial({vertexColors:true});
  for(const turn of [0,.13,.37,.62,.88]){
   const height=(x,z)=>2+.15*(x-1000)-.12*(z+800);
   const s={id:1,x:1000,z:-800,y:2,radius:.65,h:.7,turn,tone:.5};
   const mesh=addVillageGardenShrubs(T,new T.Scene(),[s],material,height),m=new T.Matrix4(),v=new T.Vector3();
   assert(mesh&&mesh.count===1);mesh.getMatrixAt(0,m);
   let minGap=Infinity,maxRadius=0;
   for(let i=0;i<mesh.geometry.attributes.position.count;i++){
    v.fromBufferAttribute(mesh.geometry.attributes.position,i).applyMatrix4(m);
    maxRadius=Math.max(maxRadius,Math.hypot(v.x-s.x,v.z-s.z));
    minGap=Math.min(minGap,v.y-height(v.x,v.z));
   }
   assert(maxRadius<=s.radius+.0002&&maxRadius>=s.radius*(.69+.26*s.turn)-.0002);
   const scale=new T.Vector3().setFromMatrixScale(m);
   assert(Math.abs(scale.x-s.radius)<.0002);
   assert(Math.abs(scale.y-s.h)<.0002);
   assert(Math.abs(scale.z-s.radius*(.69+.26*s.turn))<.0002);
   assert(Math.abs(minGap+.035)<.0002);
   assert(Math.abs(mesh.geometry.boundingBox.max.y-1)<.0002);
   mesh.geometry.dispose();mesh.dispose();
  }
  material.dispose();g.dispose();
  console.log('Village off-axis shrub lobe and bounded terrain support verified');
 }


// KAIST footprint / SNU clearance: actual rotated mesh vertices must also
// avoid narrow physical obstacles between the earlier radial probes.
{
 const p=new T.Float32BufferAttribute([0,0,0,.3,.1,.4,-.3,.2,-.4],3);
 const m=new T.Matrix4(),v=new T.Vector3(),q=new T.Vector3();
 for(let i=0;i<360;i++){
  m.makeRotationY(i*Math.PI/180).setPosition(1000,0,-800);
  q.fromBufferAttribute(p,1).applyMatrix4(m);
  const blocked=(x,z,r)=>r===0&&Math.hypot(x-q.x,z-q.z)<.01;
  assert.equal(villagePlantSupport(p,m,v,()=>2,2,blocked),null);
  assert.equal(villagePlantSupport(p,m,v,()=>2,2,()=>false),2);
  assert.equal(villagePlantSupport(p,m,v,()=>2,2,(x,z)=>Math.hypot(x-q.x-.1,z-q.z)<.01),2);
 }
 const sites=[0,10,20].map((x,id)=>({id,x,z:0,y:2,radius:.65,h:.7,turn:.37,tone:.5}));
 const material=new T.MeshStandardMaterial({vertexColors:true});
 for(const build of [
  (scene,sites,height,blocked)=>addVillageGardenShrubs(T,scene,sites,material,height,blocked),
  (scene,sites,height,blocked)=>addVillageGardenTufts(T,scene,sites,height,blocked)
 ]){
  const scene=new T.Scene(),mesh=build(scene,sites,()=>2,(x,z,r)=>r===0&&Math.abs(x-10)<1);
  assert(mesh);assert.equal(mesh.count,2);
  assert.deepEqual(mesh.userData.sites,[sites[0],sites[2]]);
  const empty=new T.Scene();
  assert.equal(build(empty,sites,()=>2,()=>true),null);
  assert.equal(empty.children.length,0);
  mesh.dispose();mesh.geometry.dispose();if(mesh.material!==material)mesh.material.dispose();
 }
 material.dispose();
 console.log('Village planting exact transformed vertex physical clearance verified');
}


// Reuse the plant exact-point clearance for the loaded CC0 seating envelope.
// An obstacle between the candidate's radial probes must omit the instance
// without moving it or modifying the existing terrain/collision callback.
{
 const vertices=[[0,0,0],[.31,.04,.42],[-.31,.04,-.42]];
 for(let degree=0;degree<360;degree++){
  const site={x:20,y:15,z:-30,yaw:degree*Math.PI/180},c=Math.cos(site.yaw),s=Math.sin(site.yaw);
  const [vx,,vz]=vertices[1],px=site.x+c*vx+s*vz,pz=site.z-s*vx+c*vz;
  const blocked=(x,z,r)=>r===0&&Math.hypot(x-px,z-pz)<.01;
  const snapshot=JSON.stringify(site);
  assert.equal(villageBenchSupport(vertices,site,()=>15,blocked),null);
  assert.equal(villageBenchSupport(vertices,site,()=>15,()=>false),15.005);
  assert.equal(villageBenchSupport(vertices,site,()=>15),15.005);
  assert.equal(JSON.stringify(site),snapshot);
 }
 console.log('Village exact seating clearance: 360 rotated fixtures');
}

 
// The pinned CC0 bench has indexed triangles whose interior can intersect a
// narrow obstacle or DEM hole without touching any source vertex.
{
 const bytes=fs.readFileSync(new URL('./assets/bench_wood.glb',import.meta.url));
 const n=bytes.readUInt32LE(12),gltf=JSON.parse(bytes.toString('utf8',20,20+n));
 const primitive=gltf.meshes[0].primitives[0],p=gltf.accessors[primitive.attributes.POSITION],v=gltf.bufferViews[p.bufferView];
 const offset=28+n+(v.byteOffset||0)+(p.byteOffset||0),stride=v.byteStride||12;
 const vertices=Array.from({length:p.count},(_,i)=>[0,4,8].map(d=>bytes.readFloatLE(offset+i*stride+d)));
 const ix=gltf.accessors[primitive.indices],iv=gltf.bufferViews[ix.bufferView],io=28+n+(iv.byteOffset||0)+(ix.byteOffset||0);
 assert.equal(ix.componentType,5123);
 const indices=Array.from({length:ix.count},(_,i)=>bytes.readUInt16LE(io+i*2));
 const contacts=villageBenchContacts(vertices,indices);
 assert.equal(contacts.length,vertices.length+indices.length/3*4);
 const target=contacts.slice(vertices.length).find(q=>vertices.every(p=>Math.hypot(q[0]-p[0],q[2]-p[2])>.025));
 assert(target,'Pinned model contains a genuinely new interior footprint probe');
 for(let degree=0;degree<360;degree++){
  const site={x:20,y:15,z:-30,yaw:degree*Math.PI/180},c=Math.cos(site.yaw),s=Math.sin(site.yaw);
  const px=site.x+c*target[0]+s*target[2],pz=site.z-s*target[0]+c*target[2];
  const pocket=(x,z)=>Math.hypot(x-px,z-pz)<.01;
  assert.equal(villageBenchSupport(vertices,site,()=>15,pocket),15.005);
  assert.equal(villageBenchSupport(contacts,site,()=>15,pocket),null);
  assert.equal(villageBenchSupport(contacts,site,(x,z)=>pocket(x,z)?NaN:15),null);
  assert.equal(villageBenchSupport(contacts,site,()=>15),15.005);
 }
 const tri=[[0,0,0],[1,0,0],[0,0,1]];
 assert.deepEqual(villageBenchContacts(tri),villageBenchContacts(tri,[0,1,2]));
 assert.equal(villageBenchContacts(tri,[0,1,3]),null);
 assert.equal(villageBenchContacts(tri,[0,1]),null);
 assert.equal(villageBenchContacts([[0,NaN,0],tri[1],tri[2]]),null);
 console.log('Village CC0 bench interior clearance: 360 rotated real-asset fixtures');
}


// KAIST's pinned crownGeometry radial phase differs for each lobe.
// Check actual donor vertex order and adapted dimensions, not a second shape.
{
 const g=villageShrubGeometry(T),p=g.attributes.position,normal=g.attributes.normal;
 const base=new T.IcosahedronGeometry(1,1),coarse=new T.IcosahedronGeometry(1,0);
 const lobes=[[0,.44,0,1.05,.57,.88],[-.47,.35,.02,.67,.4,.71],[.378,.3488,.2464,.6825,.3819,.6072],[.0945,.3431,-.352,.6825,.3477,.5632]];
 const v=new T.Vector3(),seen=new Set();
 assert.equal(p.count,3*base.attributes.position.count+coarse.attributes.position.count);
 for(let l=0;l<lobes.length;l++){
  const [cx,cy,cz,rx,ry,rz]=lobes[l],q=(l===3?coarse:base).attributes.position;
  for(let i=0;i<q.count;i++){
   v.fromBufferAttribute(q,i);
   const ripple=Math.sin(v.x*12+v.y*7+cx*21)*Math.cos(v.z*8-v.y*6+cz*13),factor=1+.085*ripple,j=l*base.attributes.position.count+i;
   assert(Math.abs(p.getX(j)-(cx+v.x*factor*rx))<2e-7);
   assert(Math.abs(p.getY(j)-(cy+v.y*factor*ry))<2e-7);
   assert(Math.abs(p.getZ(j)-(cz+v.z*factor*rz))<2e-7);
   assert(Math.abs(v.fromBufferAttribute(normal,j).length()-1)<1e-6);
   if(i===0)seen.add(factor.toFixed(7));
  }
 }
 assert.equal(seen.size,4);
 base.dispose();coarse.dispose();g.dispose();
 console.log('Village donor canopy phase, dimensions and seam normals verified');
}

// Reuse the CC0 seating interior samples for the actual KAIST ornamental
// blade mesh. A terrain hole between vertices must not render a floating tuft.
{
 const g=villageGardenTuftGeometry(T),p=g.attributes.position;
 const contacts=villagePlantContactAttribute(T,g);
 assert(contacts&&contacts.count>p.count);
 assert(contacts.array instanceof Float64Array);
 assert.equal(new Set(Array.from({length:contacts.count},(_,i)=>[contacts.getX(i),contacts.getY(i),contacts.getZ(i)].join(','))).size,contacts.count);
 const site={id:1,x:20,z:-30,y:2,radius:.65,h:.7,turn:.37,tone:.8};
 const o=new T.Object3D(),v=new T.Vector3();
 o.position.set(site.x,0,site.z);o.rotation.y=site.turn*2*Math.PI;
 o.scale.set(site.radius,site.h,site.radius*(.69+.26*site.turn));o.updateMatrix();
 const points=a=>Array.from({length:a.count},(_,i)=>v.fromBufferAttribute(a,i).applyMatrix4(o.matrix).clone());
 const vertices=points(p),samples=points(contacts);
 const target=samples.find(q=>vertices.every(p=>Math.hypot(q.x-p.x,q.z-p.z)>.005));
 assert(target,'Donor blade must have a new interior footprint sample');
 const pocket=(x,z)=>Math.hypot(x-target.x,z-target.z)<.002;
 assert.equal(villagePlantSupport(p,o.matrix,v,()=>2,2,pocket),2);
 assert.equal(villagePlantSupport(contacts,o.matrix,v,()=>2,2,pocket),null);
 assert.equal(villagePlantSupport(contacts,o.matrix,v,(x,z)=>pocket(x,z)?NaN:2,2),null);
 const empty=new T.Scene();
 assert.equal(addVillageGardenTufts(T,empty,[site],()=>2,pocket),null);
 assert.equal(empty.children.length,0);
 const good=addVillageGardenTufts(T,new T.Scene(),[site],()=>2,()=>false);
 assert(good&&good.count===1);
 assert.equal(good.geometry.attributes.position.count,p.count);
 good.geometry.dispose();good.material.dispose();good.dispose();g.dispose();
 console.log('Village actual blade interior support and geometry preservation verified');
}


// Reuse the ornamental blade interior sampler on the normalized shrub mesh.
// The canopy can cross a small terrain gap between its rendered vertices.
{
 const material=new T.MeshStandardMaterial({vertexColors:true});
 const scene=new T.Scene();
 const site={id:1,x:20,z:-30,y:2,radius:.65,h:.7,turn:0,tone:.5};
 const good=addVillageGardenShrubs(T,scene,[site],material,()=>2);
 assert(good&&good.count===1);
 const p=good.geometry.attributes.position,contacts=villagePlantContactAttribute(T,good.geometry);
 assert.equal(p.count,780);
 assert(contacts&&contacts.count>p.count);
 assert.equal(Object.keys(good.geometry.attributes).sort().join(','),'color,normal,position');
 const o=new T.Object3D(),v=new T.Vector3();
 const vertices=Array.from({length:p.count},(_,i)=>v.fromBufferAttribute(p,i).clone());
 const local=Array.from({length:contacts.count},(_,i)=>v.fromBufferAttribute(contacts,i).clone())
   .find(q=>vertices.every(p=>Math.hypot((q.x-p.x)*site.radius,(q.z-p.z)*site.radius)>.003));
 assert(local,'Normalized canopy must have a distinct interior sample');
 for(let degree=0;degree<360;degree+=15){
  const s={...site,turn:degree/360};
  o.position.set(s.x,0,s.z);o.rotation.y=s.turn*2*Math.PI;
  o.scale.set(s.radius,s.h,s.radius*(.69+.26*s.turn));o.updateMatrix();
  const target=local.clone().applyMatrix4(o.matrix);
  const pocket=(x,z)=>Math.hypot(x-target.x,z-target.z)<.001;
  assert.equal(villagePlantSupport(p,o.matrix,v,()=>2,2,pocket),2);
  assert.equal(villagePlantSupport(contacts,o.matrix,v,()=>2,2,pocket),null);
  const empty=new T.Scene();
  assert.equal(addVillageGardenShrubs(T,empty,[s],material,()=>2,pocket),null);
  assert.equal(addVillageGardenShrubs(T,empty,[s],material,(x,z)=>pocket(x,z)?NaN:2),null);
  assert.equal(empty.children.length,0);
  const accepted=addVillageGardenShrubs(T,new T.Scene(),[s],material,()=>2,()=>false);
  assert(accepted&&accepted.count===1);
  const m=new T.Matrix4();accepted.getMatrixAt(0,m);
  assert(Math.abs(m.elements[12]-s.x)<1e-6&&Math.abs(m.elements[14]-s.z)<1e-6&&Math.abs(m.elements[13]-1.965)<1e-6);
  assert.equal(accepted.geometry.attributes.position.count,780);
  accepted.dispose();accepted.geometry.dispose();
 }
 good.dispose();good.geometry.dispose();material.dispose();
 console.log('Village normalized canopy interior support and geometry preservation verified');
}


// Use the exact same OSM and shared obstacle guards for the final mesh
// contact checks, not just for the procedural site's radial probes.
{
 const site={id:1,x:20,z:-30,y:2,radius:.65,h:.7,turn:.37,tone:.8};
 const square=(x,z,r)=>[[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r],[x-r,z-r]];
 const garden={id:1,tags:{leisure:'garden'},points:square(site.x,site.z,3)};
 const world={areas:[garden],roads:[]};
 const material=new T.MeshStandardMaterial({vertexColors:true});
 const ground=()=>2,clear=villageGardenClearance(world,()=>false);
 assert.equal(clear(site.x,site.z,site.radius),false,'The parent garden is not itself an obstacle');
 const scene=new T.Scene(),good=addVillageGardenShrubs(T,scene,[site],material,ground,clear);
 assert(good&&good.count===1);
 const contact=villagePlantContactAttribute(T,good.geometry),matrix=new T.Matrix4(),v=new T.Vector3();
 good.getMatrixAt(0,matrix);
 const target=v.fromBufferAttribute(contact,Math.floor(contact.count/2)).applyMatrix4(matrix);
 const bed={id:2,tags:{landuse:'flowerbed'},points:square(target.x,target.z,.004)};
 const mapped=villageGardenClearance({...world,areas:[garden,bed]},()=>false);
 assert(mapped(target.x,target.z,0));
 assert.equal(addVillageGardenShrubs(T,new T.Scene(),[site],material,ground,mapped),null);
 assert.equal(addVillageGardenShrubs(T,new T.Scene(),[site],material,ground,villageGardenClearance(world,(x,z)=>Math.hypot(x-target.x,z-target.z)<.004)),null);
 good.dispose();good.geometry.dispose();material.dispose();
 const tuft=addVillageGardenTufts(T,new T.Scene(),[site],ground,clear);
 assert(tuft&&tuft.count===1);
 tuft.getMatrixAt(0,matrix);
 const blade=villagePlantContactAttribute(T,tuft.geometry);
 v.fromBufferAttribute(blade,Math.floor(blade.count/2)).applyMatrix4(matrix);
 const scrub={id:3,tags:{natural:'scrub'},points:square(v.x,v.z,.004)};
 assert.equal(addVillageGardenTufts(T,new T.Scene(),[site],ground,villageGardenClearance({...world,areas:[garden,scrub]},()=>false)),null);
 tuft.dispose();tuft.geometry.dispose();tuft.material.dispose();
 console.log('Village final mesh contacts respect mapped beds and shared occupancy');
}

// Mapped seating and the final rotated CC0 contacts use one cached guard.
// A seating parcel exempts itself, never another mapped dedicated area.
{
 const square=(x,z,r)=>[[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r],[x-r,z-r]];
 const site={id:10,x:0,z:0,y:2,yaw:.37};
 const area={id:10,tags:{leisure:'outdoor_seating'},points:square(0,0,4)};
 const world={origin:[-122.29892,47.66309],areas:[area],roads:[],trees:[],treeRows:[]};
 const free=()=>false,height=()=>2;
 const clear=villageSeatingClearance(world,free);
 assert.equal(clear(10,0,0,1),false);
 assert.equal(clear(999,0,0,0),true);
 assert.equal(villageSeatingClearance({...world,areas:[area,{...area}]},free)(10,0,0,0),true);
 const vertices=[[-.8,0,-.3],[.8,0,-.3],[.8,0,.3]];
 const contacts=villageBenchContacts(vertices);
 const mid=contacts[3],c=Math.cos(site.yaw),s=Math.sin(site.yaw);
 const x=c*mid[0]+s*mid[2],z=-s*mid[0]+c*mid[2];
 assert.equal(villageBenchSupport(contacts,site,height,(x,z,r)=>clear(site.id,x,z,r)),2.005);
 for(const tags of [{amenity:'parking'},{landuse:'flowerbed'},{natural:'water'},{leisure:'outdoor_seating'},{leisure:'playground'}]){
  const mapped={id:11,tags,points:square(x,z,.005)};
  const reserve=villageSeatingClearance({...world,areas:[area,mapped]},free);
  assert.equal(reserve(10,x,z,0),true);
  assert.equal(villageBenchSupport(vertices,site,height,(x,z,r)=>reserve(10,x,z,r)),2.005);
  assert.equal(villageBenchSupport(contacts,site,height,(x,z,r)=>reserve(10,x,z,r)),null);
 }
 const blocked=villageSeatingClearance(world,(px,pz)=>Math.hypot(px-x,pz-z)<.004);
 assert.equal(villageBenchSupport(contacts,site,height,(x,z,r)=>blocked(10,x,z,r)),null);
 assert.equal(villageSeatingSites(world,free,height,clear).length,1);
}


// The KAIST centred 2.2 m lattice fills only spare broad garden interiors,
// after the existing site passes, and reuses the existing tuft draw batch.
{
 const origin=[-122.308,47.655],[cx,cz]=villageCenter({origin});
 const rect=(w,h)=>[[0,0],[w,0],[w,h],[0,h],[0,0]].map(([x,z])=>[cx+x,cz+z]);
 const fixture={origin,areas:[{id:904,tags:{leisure:'garden'},points:rect(10,10)}]};
 const height=(x,z)=>2+.01*(x-cx),clear=()=>false,snapshot=JSON.stringify(fixture);
 const sites=villageGardenSites(fixture,clear,height),added=sites.filter(s=>s.infill);
 assert.equal(added.filter(s=>!s.extraInfill).length,2);
 assert(added.length<=4);
 assert.equal(JSON.stringify(fixture),snapshot);
 assert.deepEqual(sites,villageGardenSites(fixture,clear,height));
 assert(sites.length<=96);
 for(const s of added){
  assert.equal(s.id,904);assert.equal(s.radius,.48);assert.equal(s.h,.48);
  assert(s.tone>=.68&&s.tone<=1);assert.equal(s.y,height(s.x,s.z));
  assert(s.x-cx>=s.radius+.15&&cx+10-s.x>=s.radius+.15);
  assert(s.z-cz>=s.radius+.15&&cz+10-s.z>=s.radius+.15);
  assert(inVillage(fixture,s.x,s.z,s.radius));
  for(const other of sites)if(other!==s)assert(Math.hypot(s.x-other.x,s.z-other.z)>=2.5);
 }
 const {tufts}=splitVillageGardenSites(sites);
 assert(added.every(s=>tufts.includes(s)));
 const mesh=addVillageGardenTufts(T,new T.Scene(),added,height,clear);
 assert(mesh&&mesh.count===added.length);
 mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();
 assert.equal(villageGardenSites(fixture,()=>true,height).length,0);
 assert.equal(villageGardenSites(fixture,clear,()=>NaN).length,0);
 const small={...fixture,areas:[{...fixture.areas[0],points:rect(4.5,5)}]};
 assert.equal(villageGardenSites(small,clear,height).filter(s=>s.infill).length,0);
 const blocked=(x,z,r)=>Math.abs(x-cx-5)<1+r;
 const partial=villageGardenSites(fixture,blocked,height);
 assert(partial.every(s=>!blocked(s.x,s.z,s.radius)));
 console.log('Village broad garden KAIST ornamental infill:',added.length,'extra tuft proxies');
}

// Deferred donor-lattice pass fills spare gaps only after original sites.
{
 const origin=[-122.308,47.655],[cx,cz]=villageCenter({origin});
 const rect=(x,z,w,h)=>[[x,z],[x+w,z],[x+w,z+h],[x,z+h],[x,z]].map(([a,b])=>[cx+a,cz+b]);
 const world={origin,areas:[{id:1,tags:{leisure:'garden'},points:rect(0,0,30,15)},{id:2,tags:{leisure:'garden'},points:rect(38,0,30,15)}],roads:[]};
 const snapshot=JSON.stringify(world),height=(x,z)=>2+.01*(x-cx),clear=()=>false;
 const sites=villageGardenSites(world,clear,height),extras=sites.filter(s=>s.extraInfill);
 const dense=sites.filter(s=>s.denseInfill);
 assert.equal(extras.length,4);assert.equal(dense.length,4);
 assert.deepEqual(sites.slice(-8,-4),extras);assert.deepEqual(sites.slice(-4),dense);
 assert.deepEqual(sites,villageGardenSites(world,clear,height));assert.equal(JSON.stringify(world),snapshot);
 assert(sites.length<=96);assert.equal(sites.length,64);
 for(const id of [1,2])assert.equal(dense.filter(s=>s.id===id).length,2);
 assert(dense.every(s=>s.infill&&s.tone>=.68&&s.tone<=1&&s.y===height(s.x,s.z)));
 for(const s of dense)for(const other of sites)if(other!==s)assert(Math.hypot(s.x-other.x,s.z-other.z)>=2.5);
 for(const id of [1,2])assert.equal(extras.filter(s=>s.id===id).length,2);
 for(const s of extras){
  assert(s.infill&&s.tone>=.68&&s.tone<=1);assert.equal(s.y,height(s.x,s.z));
  for(const other of sites)if(other!==s)assert(Math.hypot(s.x-other.x,s.z-other.z)>=2.5);
 }
 const mesh=addVillageGardenTufts(T,new T.Scene(),[...extras,...dense],height,clear);
 assert(mesh&&mesh.count===extras.length+dense.length);mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();
 const small={...world,areas:[{...world.areas[0],points:rect(0,0,7,7)}]};
 assert.equal(villageGardenSites(small,clear,height).filter(s=>s.extraInfill).length,0);
 assert.equal(villageGardenSites(world,()=>true,height).length,0);
}


// The shared SNU cloud shader must compose with both KAIST texture hooks,
// never change the mapped geometry or bind a different clock/uniform set.
{
 const roads=[{tags:{highway:'footway',surface:'concrete'},points:[[0,0],[0,8]]},
  {tags:{highway:'footway',surface:'paving_stones'},points:[[6,0],[6,8]]}];
 const height=(x,z)=>.03*x-.02*z;
 const sky={uCloud:{value:new T.Vector4(.8,0,0,.6)},sunDir:{value:new T.Vector3(0,1,0)},uCloudShadowStrength:{value:.55}};
 const old=addVillagePaving(T,new T.Scene(),roads,height);
 const shaded=addVillagePaving(T,new T.Scene(),roads,height,undefined,sky);
 assert(old&&shaded);
 assert.deepEqual(shaded.geometry.groups,old.geometry.groups);
 for(const key of ['position','normal','color','uv'])assert.deepEqual(shaded.geometry.attributes[key].array,old.geometry.attributes[key].array);
 for(const [i,material] of shaded.material.entries()){
  const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
  material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uwCloud,sky.uCloud);
  assert.equal(shader.uniforms.uwCloudSun,sky.sunDir);
  assert.equal(shader.uniforms.uwCloudStrength,sky.uCloudShadowStrength);
  assert(shader.vertexShader.includes('uwCloudWorld = (modelMatrix * uwCloudLocal).xyz'));
  assert(shader.fragmentShader.includes('directLight.color *= uwTerrainCloudShade(uwCloudWorld)'));
  assert(shader.fragmentShader.includes(i===0?'villageMottle':'villageStoneGrain'));
  assert.equal(shader.fragmentShader.split('directLight.color *= uwTerrainCloudShade(uwCloudWorld)').length,2);
  assert(material.customProgramCacheKey().includes('uw-snu-terrain-cloud-v2'));
  assert(material.customProgramCacheKey().includes(i===0?'village-aggregate-tone-v2':'village-stone-tone-v1'));
  assert.notEqual(material.customProgramCacheKey(),old.material[i].customProgramCacheKey());
  const bare={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
  old.material[i].onBeforeCompile(bare);
  assert(!bare.uniforms.uwCloud);
 }
 assert.notEqual(shaded.material[0].customProgramCacheKey(),shaded.material[1].customProgramCacheKey());
 assert(shaded.receiveShadow);
 old.geometry.dispose();shaded.geometry.dispose();
 for(const m of [...old.material,...shaded.material])m.dispose();
 console.log('Village SNU cloud shader composition and unchanged geometry verified');
}


// Both mapped ground replacements must use the same live sky uniforms as paving.
{
 const [cx,cz]=villageCenter(world);
 const ground=new T.PlaneGeometry(480,480,120,120).rotateX(-Math.PI/2).translate(cx,0,cz);
 const p=ground.attributes.position;
 for(let i=0;i<p.count;i++)p.setY(i,2+Math.sin(p.getX(i)*.17)*Math.cos(p.getZ(i)*.12));
 ground.computeVertexNormals();
 const sky={uCloud:{value:new T.Vector4(.8,0,0,.6)},sunDir:{value:new T.Vector3(0,1,0)},uCloudShadowStrength:{value:.55}};
 const canvas=()=>({getContext:()=>({fillRect(){},beginPath(){},ellipse(){},fill(){}})});
 const build=(garden,uniforms)=>garden?addVillageGardenGround(T,new T.Scene(),world,()=>-999,ground,canvas(),uniforms):
  addVillageTurf(T,new T.Scene(),world,()=>-999,ground,uniforms);
 const snapshot=JSON.stringify(world);
 for(const garden of [false,true]){
  const bare=build(garden,null),shaded=build(garden,sky);
  assert(bare.meshes.length>0);
  assert.equal(shaded.meshes.length,bare.meshes.length);
  assert.deepEqual(shaded.landcoverData.areas,bare.landcoverData.areas);
  assert.equal(shaded.landcoverData.trees,world.trees);
  for(let i=0;i<bare.meshes.length;i++){
   const a=bare.meshes[i],b=shaded.meshes[i];
   assert.equal(a.userData.osmId,b.userData.osmId);
   assert.deepEqual(a.geometry.index.array,b.geometry.index.array);
   assert.deepEqual(Object.keys(a.geometry.attributes),Object.keys(b.geometry.attributes));
   for(const key of Object.keys(a.geometry.attributes))assert.deepEqual(a.geometry.attributes[key].array,b.geometry.attributes[key].array);
   assert.equal(b.material,shaded.meshes[0].material);
   assert(b.receiveShadow&&!b.castShadow);
   a.geometry.dispose();b.geometry.dispose();
  }
  for(const [result,enabled] of [[bare,false],[shaded,true]]){
   const material=result.meshes[0].material;
   const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
   material.onBeforeCompile(shader);
   if(enabled){
    assert.equal(shader.uniforms.uwCloud,sky.uCloud);
    assert.equal(shader.uniforms.uwCloudSun,sky.sunDir);
    assert.equal(shader.uniforms.uwCloudStrength,sky.uCloudShadowStrength);
    assert.equal(shader.fragmentShader.split('directLight.color *= uwTerrainCloudShade(uwCloudWorld)').length,2);
    assert(material.customProgramCacheKey().includes('uw-snu-terrain-cloud-v2'));
   }else assert(!shader.uniforms.uwCloud);
   if(garden){
    assert(shader.uniforms.leafDetail.value.isTexture);
    assert(shader.fragmentShader.includes('texture2D(leafDetail'));
    shader.uniforms.leafDetail.value.dispose();
   }else{
    assert(material.map&&material.bumpMap);
    material.map.dispose();material.bumpMap.dispose();
   }
   material.dispose();
  }
 }
 assert.equal(JSON.stringify(world),snapshot);
 ground.dispose();
 console.log('Village garden and turf live cloud uniforms and preserved OSM geometry verified');
}

// Cloud projection must follow instance transforms without replacing KAIST foliage.
{
 const sky={uCloud:{value:new T.Vector4(.8,0,0,.6)},sunDir:{value:new T.Vector3(0,1,0)},uCloudShadowStrength:{value:.55}};
 const prior=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>({fillRect(){},beginPath(){},ellipse(){},fill(){}})})}});
 try{
  const sites=[{x:0,z:0,y:2,radius:.45,h:.6,turn:.3,tone:.4}],height=()=>2,clear=()=>false;
  const bare=addVillageGardenShrubs(T,new T.Scene(),sites,undefined,height,clear);
  const shaded=addVillageGardenShrubs(T,new T.Scene(),sites,undefined,height,clear,sky);
  const external=new T.MeshStandardMaterial({vertexColors:true});
  const shared=addVillageGardenShrubs(T,new T.Scene(),sites,external,height,clear,sky);
  assert(bare&&shaded&&shared);
  assert.equal(shaded.count,bare.count);
  assert.deepEqual(shaded.instanceMatrix.array,bare.instanceMatrix.array);
  assert.deepEqual(shaded.instanceColor.array,bare.instanceColor.array);
  for(const key of Object.keys(bare.geometry.attributes))assert.deepEqual(shaded.geometry.attributes[key].array,bare.geometry.attributes[key].array);
  assert.equal(shared.material,external);
  for(const [mesh,enabled,leaf] of [[bare,false,true],[shaded,true,true],[shared,false,false]]){
   const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
   mesh.material.onBeforeCompile(shader);
   if(enabled){
    assert.equal(shader.uniforms.uwCloud,sky.uCloud);
    assert.equal(shader.uniforms.uwCloudSun,sky.sunDir);
    assert.equal(shader.uniforms.uwCloudStrength,sky.uCloudShadowStrength);
    assert(shader.vertexShader.includes('uwCloudLocal = instanceMatrix * uwCloudLocal'));
    assert(shader.fragmentShader.includes('directLight.color *= uwTerrainCloudShade(uwCloudWorld)'));
    assert(mesh.material.customProgramCacheKey().includes('uw-snu-terrain-cloud-v2'));
   }else assert(!shader.uniforms.uwCloud);
   if(leaf){assert(shader.uniforms.leafDetail.value.isTexture);shader.uniforms.leafDetail.value.dispose();}
   mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();
  }
 }finally{if(prior)Object.defineProperty(globalThis,'document',prior);else delete globalThis.document;}
 console.log('Village shrub instance cloud projection preserves donor foliage and geometry');
}

// The loaded CC0 bench receives the same live cloud projection as adjacent paving.
{
 const sky={uCloud:{value:new T.Vector4(.8,0,0,.6)},sunDir:{value:new T.Vector3(0,1,0)},uCloudShadowStrength:{value:.55}};
 const geometry=new T.BoxGeometry(1.6,1,.9),material=new T.MeshStandardMaterial({color:0x80654a});
 const unlit=new T.MeshBasicMaterial(),mesh=new T.InstancedMesh(geometry,[material,unlit],2);
 const matrix=new T.Matrix4().makeTranslation(11,2,17);mesh.setMatrixAt(0,matrix);
 const before=mesh.instanceMatrix.array.slice(),positions=geometry.attributes.position.array.slice();
 const plain=new T.InstancedMesh(geometry,new T.MeshStandardMaterial(),1);
 const shader=m=>{const s={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};m.onBeforeCompile(s);return s;};
 assert.equal(configureVillageSeatLighting(T,mesh,sky),mesh);
 assert(mesh.receiveShadow&&!mesh.castShadow);
 assert.equal(mesh.geometry,geometry);
 assert.equal(mesh.material[0],material);
 assert.equal(mesh.material[1],unlit);
 assert.deepEqual(mesh.instanceMatrix.array,before);
 assert.deepEqual(geometry.attributes.position.array,positions);
 const shaded=shader(material);
 assert.equal(shaded.uniforms.uwCloud,sky.uCloud);
 assert.equal(shaded.uniforms.uwCloudSun,sky.sunDir);
 assert.equal(shaded.uniforms.uwCloudStrength,sky.uCloudShadowStrength);
 assert(shaded.vertexShader.includes('uwCloudLocal = instanceMatrix * uwCloudLocal'));
 assert(shaded.fragmentShader.includes('directLight.color *= uwTerrainCloudShade(uwCloudWorld)'));
 const key=material.customProgramCacheKey();
 configureVillageSeatLighting(T,mesh,sky);
 assert.equal(material.customProgramCacheKey(),key);
 assert.equal(shader(material).fragmentShader.split('directLight.color *= uwTerrainCloudShade(uwCloudWorld)').length,2);
 assert(!shader(unlit).uniforms.uwCloud);
 configureVillageSeatLighting(T,plain,null);
 assert(plain.receiveShadow&&!plain.castShadow);
 assert(!shader(plain.material).uniforms.uwCloud);
 geometry.dispose();material.dispose();unlit.dispose();plain.material.dispose();mesh.dispose();plain.dispose();
 console.log('Village CC0 seating cloud and shadow receiver preserves geometry and instance transforms');
}


// SNU grass receivers and cloud projection compose with the KAIST blade
// geometry's sheared-instance normal correction on the actual r160 Lambert shader.
{
 const sky={uCloud:{value:new T.Vector4(.8,0,0,.6)},sunDir:{value:new T.Vector3(0,1,0)},uCloudShadowStrength:{value:.55}};
 const sites=[{x:0,z:0,y:2,radius:.45,h:.6,turn:.3,tone:.8},{x:3,z:2,y:2,radius:.48,h:.72,turn:.8,tone:.7}];
 const height=(x,z)=>2+.06*x-.03*z,clear=()=>false;
 const bare=addVillageGardenTufts(T,new T.Scene(),sites,height,clear);
 const shaded=addVillageGardenTufts(T,new T.Scene(),sites,height,clear,sky);
 assert(bare&&shaded);
 assert.equal(shaded.count,sites.length);
 assert.equal(shaded.count,bare.count);
 assert(shaded.receiveShadow&&!shaded.castShadow);
 assert(bare.receiveShadow&&!bare.castShadow);
 assert(shaded.material.isMeshLambertMaterial);
 assert.equal(shaded.material.side,T.DoubleSide);
 assert.deepEqual(shaded.instanceMatrix.array,bare.instanceMatrix.array);
 assert.deepEqual(shaded.instanceColor.array,bare.instanceColor.array);
 assert.deepEqual(shaded.userData.sites,bare.userData.sites);
 for(const key of Object.keys(bare.geometry.attributes))assert.deepEqual(shaded.geometry.attributes[key].array,bare.geometry.attributes[key].array);
 const compile=mesh=>{const s={uniforms:{},vertexShader:T.ShaderLib.lambert.vertexShader,fragmentShader:T.ShaderLib.lambert.fragmentShader};mesh.material.onBeforeCompile(s);return s;};
 const a=compile(bare),b=compile(shaded);
 for(const s of [a,b])assert(s.vertexShader.includes('cross( im[1], im[2] )'));
 assert(!a.uniforms.uwCloud);
 assert.equal(b.uniforms.uwCloud,sky.uCloud);
 assert.equal(b.uniforms.uwCloudSun,sky.sunDir);
 assert.equal(b.uniforms.uwCloudStrength,sky.uCloudShadowStrength);
 assert(b.vertexShader.includes('uwCloudLocal = instanceMatrix * uwCloudLocal'));
 assert(b.fragmentShader.includes('directLight.color *= uwTerrainCloudShade(uwCloudWorld)'));
 assert(shaded.material.customProgramCacheKey().includes('village-tuft-cofactor-normal-r160'));
 assert(shaded.material.customProgramCacheKey().includes('uw-snu-terrain-cloud-v2'));
 sky.uCloudShadowStrength.value=.2;
 assert.equal(b.uniforms.uwCloudStrength.value,.2);
 for(const mesh of [bare,shaded]){mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();}
 console.log('Village ornamental blade cloud and normal hooks preserve the exact donor geometry');
}

// The cardinal grade probes extend to at least 0.5 m, beyond a .48 m
// donor blade's footprint. An invalid probe must not become an upright
// fallback just because the interior mesh contacts happen to be valid.
{
 const sites=[0,4,8].map(x=>({x,z:0,y:2,radius:.48,h:.6,turn:.3,tone:.8}));
 const flat=()=>2,clear=()=>false;
 const baseline=addVillageGardenTufts(T,new T.Scene(),sites,flat,clear);
 assert(baseline&&baseline.count===3);
 for(const bad of [NaN,Infinity,2.46,1.54]){
  const height=(x,z)=>x===4.5&&z===0?bad:2;
  const scene=new T.Scene(),mesh=addVillageGardenTufts(T,scene,sites,height,clear);
  assert(mesh&&mesh.count===2);
  assert.deepEqual(mesh.userData.sites,[sites[0],sites[2]]);
  assert.equal(scene.children.length,1);
  const actual=new T.Matrix4(),expected=new T.Matrix4();
  for(const [i,j] of [[0,0],[1,2]]){
   mesh.getMatrixAt(i,actual);baseline.getMatrixAt(j,expected);
   assert.deepEqual(actual.elements,expected.elements);
  }
  mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();
 }
 const empty=new T.Scene();
 assert.equal(addVillageGardenTufts(T,empty,[sites[1]],(x,z)=>x===4.5&&z===0?NaN:2,clear),null);
 assert.equal(empty.children.length,0);
 baseline.dispose();baseline.geometry.dispose();baseline.material.dispose();
 console.log('Village blade batches reject failed cardinal DEM probes without moving valid instances');
}


// Final blade grade uses the existing eight-direction SNU support guard,
// including diagonal DEM holes beyond the narrower donor mesh footprint.
{
 const sites=[0,4,8].map(x=>({x,z:0,y:2,radius:.48,h:.6,turn:.3,tone:.8}));
 const d=.5*Math.SQRT1_2,flat=()=>2,clear=()=>false;
 const baseline=addVillageGardenTufts(T,new T.Scene(),sites,flat,clear);
 assert(baseline&&baseline.count===3);
 for(const height of [
  (x,z)=>x===4+d&&z===d?NaN:2,
  (x,z)=>x===4-d&&z===-d?Infinity:2,
  (x,z)=>x===4.5&&z===0?2.3:x===3.5&&z===0?1.7:2,
  (x,z)=>x===4+d&&z===d?2.3:x===4-d&&z===-d?1.7:2
 ]){
  const scene=new T.Scene(),mesh=addVillageGardenTufts(T,scene,sites,height,clear);
  assert(mesh&&mesh.count===2);
  assert.deepEqual(mesh.userData.sites,[sites[0],sites[2]]);
  assert.equal(scene.children.length,1);
  const a=new T.Matrix4(),b=new T.Matrix4();
  for(const [i,j] of [[0,0],[1,2]]){
   mesh.getMatrixAt(i,a);baseline.getMatrixAt(j,b);
   assert.deepEqual(a.elements,b.elements);
  }
  mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();
 }
 baseline.dispose();baseline.geometry.dispose();baseline.material.dispose();
 console.log('Village blade final support rejects diagonal DEM holes and excessive opposite-edge relief');
}


// Repeated exact projected coordinates (e.g. vertical bench legs and
// duplicate GLTF vertices) need only one DEM and occupancy query per site.
// Retain the lowest local Y contact, not just the first vertex at that XZ.
{
 const vertices=[[-.5,0,-.2],[-.5,.45,-.2],[-.5,.9,-.2],
  [.5,0,-.2],[.5,.5,-.2],[.5,.8,-.2],[.5,0,.2],[.5,.7,.2],[-.5,0,.2],[-.5,.7,.2]];
 for(let i=0;i<360;i++){
  const site={x:4,z:8,y:2,yaw:i*Math.PI/180};
  const h=(x,z)=>2+.07*(x-4)-.04*(z-8);
  let probes=0,clearances=0;
  const c=Math.cos(site.yaw),s=Math.sin(site.yaw);
  const expected=Math.max(...vertices.map(([x,y,z])=>h(site.x+c*x+s*z,site.z-s*x+c*z)-y))+.005;
  assert.equal(villageBenchSupport(vertices,site,(x,z)=>{probes++;return h(x,z)},()=>{clearances++;return false}),expected);
  assert.equal(probes,4);assert.equal(clearances,4);
  const x=site.x+c*.5+s*.2,z=site.z-s*.5+c*.2;
  assert.equal(villageBenchSupport(vertices,site,h,(px,pz)=>px===x&&pz===z),null);
  assert.equal(villageBenchSupport(vertices,site,(px,pz)=>px===x&&pz===z?NaN:h(px,pz)),null);
 }
 const site={x:0,y:2,z:0,yaw:0};
 assert.equal(villageBenchSupport([[0,.2,0],[0,0,0],[0,.9,0]],site,()=>2),2.005);
 assert.equal(villageBenchSupport([[0,0,0],[0,NaN,0]],site,()=>2),null);
 console.log('Village seating reuses exact XZ terrain and occupancy probes without dropping vertical contacts');
}


// The same exact XZ cache as rigid seating must retain every vertical
// contact in the actual Three.js shrub/blade transform (including shear).
{
 const rows=[[-.5,.8,-.2],[-.5,0,-.2],[-.5,.9,-.2],
  [.5,.5,-.2],[.5,0,-.2],[.5,.7,.2],[.5,0,.2],[-.5,.7,.2],[-.5,0,.2]];
 const p=new T.Float32BufferAttribute(rows.flat(),3),v=new T.Vector3();
 for(let i=0;i<360;i++){
  const a=i*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const m=new T.Matrix4().set(c,0,s,4,.03,1,-.04,0,-s,0,c,8,0,0,0,1);
  const h=(x,z)=>2+.07*(x-4)-.04*(z-8);
  const transformed=rows.map((_,j)=>new T.Vector3().fromBufferAttribute(p,j).applyMatrix4(m));
  const expected=Math.max(...transformed.map(q=>h(q.x,q.z)-q.y));
  let probes=0,clearances=0;
  assert.equal(villagePlantSupport(p,m,v,(x,z)=>{probes++;return h(x,z)},2,()=>{clearances++;return false}),expected);
  assert.equal(probes,5);assert.equal(clearances,4);
  const q=transformed[6],pocket=(x,z)=>x===q.x&&z===q.z;
  assert.equal(villagePlantSupport(p,m,v,h,2,pocket),null);
  assert.equal(villagePlantSupport(p,m,v,(x,z)=>pocket(x,z)?NaN:h(x,z),2),null);
 }
 const invalid=new T.Matrix4().makeTranslation(NaN,0,0);
 assert.equal(villagePlantSupport(p,invalid,v,()=>2,2),null);
 console.log('Village plant support reuses exact XZ probes while retaining all Y contacts');
}

// Reuse one validated SNU terrain envelope for the KAIST-derived grade shear.
// A finite, stable height sampler must be queried at exactly nine positions;
// no failed probe or malformed matrix may produce a partial transformation.
{
 const base=new T.Matrix4().compose(new T.Vector3(8,0,12),
  new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),.71),new T.Vector3(.6,.52,.6));
 const probes=new Set();
 const h=(x,z)=>{
  const key=x+','+z;
  assert(!probes.has(key),'DEM support must not be sampled twice');
  probes.add(key);return 2+.17*(x-8)-.13*(z-12);
 };
 const m=base.clone();
 assert(villageTuftGrade(m,h,8,12,.6));
 assert.equal(probes.size,9);
 const d=.6*Math.SQRT1_2;
 const missing=base.clone();
 assert.equal(villageTuftGrade(missing,(x,z)=>Math.abs(x-8-d)<1e-8&&Math.abs(z-12-d)<1e-8?NaN:2,8,12,.6),false);
 assert.deepEqual(missing.elements,base.elements);
 const invalid=base.clone();invalid.elements[0]=NaN;
 const invalidSnapshot=invalid.elements.slice();
 assert.equal(villageTuftGrade(invalid,()=>2,8,12,.6),false);
 assert.deepEqual(invalid.elements,invalidSnapshot);
 assert.equal(villageFurnitureFlatOK(()=>2,NaN,12,.6,true),false);
 console.log('Village tuft grade: exactly nine unique DEM probes, invalid diagonal and matrix rejected');
}

// Optional ground cover must never replace the mapped parcel with a mesh
// using clamped off-grid samples or non-finite rendered elevations.
{
 const ground=new T.PlaneGeometry(4,4,1,1).rotateX(-Math.PI/2).translate(2,0,2);
 const drape=promenadeDrape(ground);
 assert(drape);
 const attr=points=>new T.Float32BufferAttribute(points.flat(),3);
 assert(villageGroundCoverValid(attr([[0,.045,0],[4,.075,4],[1,0,3]]),drape));
 for(const point of [[4.00001,2,4],[-.00001,0,1],[1,NaN,1],[1,Infinity,1],[NaN,2,2],[1,2,Infinity]])
  assert(!villageGroundCoverValid(attr([[1,.045,1],point]),drape));
 assert(!villageGroundCoverValid(attr([]),drape));
 assert(!villageGroundCoverValid(attr([[1,1,1]]),null));
 ground.dispose();
}


// The shared KAIST triangleHeight clamps for player queries, but Village
// surface generation must not treat the edge elevation as off-grid evidence.
{
 const ground=new T.PlaneGeometry(4,4,1,1).rotateX(-Math.PI/2).translate(2,0,2);
 const p=ground.attributes.position;
 [0,2,3,10].forEach((h,i)=>p.setY(i,h));
 const drape=promenadeDrape(ground);
 assert(drape);
 assert.equal(drape.height(0,0),0);
 assert.equal(drape.height(4,4),10);
 assert.equal(drape.height(2,2),2.5);
 for(const [x,z] of [[-1e-8,2],[4+1e-8,2],[2,-1e-8],[2,4+1e-8],[Infinity,2],[2,-Infinity],[NaN,2],[2,NaN]]){
  assert(!drape.contains(x,z));
  assert(Number.isNaN(drape.height(x,z)));
 }
 // An invalid sample must reject the entire emitted face, not invent a Y.
 assert.equal(villagePavingFace([3,2],[5,2],[3,3],drape.height,.065),null);
 assert(villagePavingFace([3,2],[4,2],[3,3],drape.height,.065));
 ground.dispose();
}
