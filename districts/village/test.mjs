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
for(let i=0;i<18;i++)first.add(`${lv.getX(i)},${lv.getZ(i)}`);
for(let i=lv.count-18;i<lv.count;i++)last.add(`${lv.getX(i)},${lv.getZ(i)}`);
assert.equal([...first].filter(x=>last.has(x)).length,4,'Closed ribbon shares all four strip vertices');
loop.dispose();
for(let i=0;i<realGeom.attributes.position.count;i+=3){
 const v=realGeom.attributes.position;
 const y=(v.getZ(i+1)-v.getZ(i))*(v.getX(i+2)-v.getX(i))-(v.getX(i+1)-v.getX(i))*(v.getZ(i+2)-v.getZ(i));
 assert(y>0,'Mapped OSM face must point up');
}
console.log('Ribbon geometry fixtures passed:',ribbonPaths.length,'faces:',ribbonFaces);
