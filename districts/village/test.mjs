import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {villageCenter,inVillage,partitionVillageRoads,pavingGeometry,addVillagePaving} from './promenades.mjs';
const origin=[-122.308,47.655],center=villageCenter({origin});
const pt=(x,z)=>[center[0]+x,center[1]+z];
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

const height=(x,z)=>.03*x-.02*z;
const geom=pavingGeometry(T,p.promenades,height),v=geom.attributes.position;
assert(v.count>18);for(let i=0;i<v.count;i++)assert(Math.abs(v.getY(i)-height(v.getX(i),v.getZ(i))-.065)<.001);
const scene=new T.Scene();assert(addVillagePaving(T,scene,p.promenades,height));assert.equal(scene.children.length,1);
assert.equal(addVillagePaving(T,scene,[],height),null);
const world=JSON.parse(fs.readFileSync('data/world.json','utf8'));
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
