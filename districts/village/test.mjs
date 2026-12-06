import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {villageCenter,inVillage,partitionVillageRoads,pavingGeometry,addVillagePaving,villageFurnitureFlatOK} from './promenades.mjs';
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
const height=(x,z)=>.03*x-.02*z;
const geom=pavingGeometry(T,p.promenades,height),v=geom.attributes.position;
assert(v.count>18);for(let i=0;i<v.count;i++)assert(Math.abs(v.getY(i)-height(v.getX(i),v.getZ(i))-.065)<.001);
const scene=new T.Scene();assert(addVillagePaving(T,scene,p.promenades,height));assert.equal(scene.children.length,1);
assert.equal(addVillagePaving(T,scene,[],height),null);
const world=JSON.parse(fs.readFileSync('data/world.json','utf8'));
p=partitionVillageRoads(world);assert.equal(p.remaining.length+p.promenades.length,world.roads.length);
assert.equal(new Set([...p.remaining,...p.promenades].map(r=>r.id)).size,new Set(world.roads.map(r=>r.id)).size);
const matched=p.promenades.map(r=>({id:r.id,surface:r.tags.surface,highway:r.tags.highway,points:r.points.length}));
const realGeom=pavingGeometry(T,p.promenades,()=>0);
for(const value of realGeom.attributes.position.array)assert(Number.isFinite(value));
fs.mkdirSync('village-review',{recursive:true});
fs.writeFileSync('village-review/matches.json',JSON.stringify({matched,vertices:realGeom.attributes.position.count},null,2));
console.log('Fixture checks passed; real mapped matches:',JSON.stringify(matched));
assert(matched.length>0,'No explicit paved promenades in committed OSM snapshot; inspect matches before integrating');
