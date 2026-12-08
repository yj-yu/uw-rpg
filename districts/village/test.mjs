import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {villageCenter,inVillage,partitionVillageRoads,promenadeWidth,pavingGeometry,addVillagePaving} from './promenades.mjs';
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
// Explicit concrete covers the entire mapped way; unknown paving retains its old styling.
for(const surface of ['concrete','concrete:plates','paved','paving_stones']){
 const geometry=pavingGeometry(T,[{tags:{highway:'footway',surface},points:[[0,0],[0,8]]}],(x,z)=>.03*x-.02*z);
 const colors=geometry.attributes.color;
 const distinct=new Set();
 for(let i=0;i<colors.count;i++)distinct.add([colors.getX(i),colors.getY(i),colors.getZ(i)].join(','));
 if(surface.startsWith('concrete')){
  const expected=new T.Color(0xb6b3aa);
  assert.equal(distinct.size,1);
  assert(Math.abs(colors.getX(0)-expected.r)<1e-6);
  assert(Math.abs(colors.getY(0)-expected.g)<1e-6);
  assert(Math.abs(colors.getZ(0)-expected.b)<1e-6);
 }else assert.equal(distinct.size,2);
 geometry.dispose();
}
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
