import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {planAveWayfinding,addAveWayfinding} from './ave-wayfinding.mjs';
import {makeTerrain,triangleHeight,verifyWorldTerrainCompatibility} from '../../systems/terrain.js';
import {insideBuilding} from '../../systems/landmark-sites.js';
const read=name=>JSON.parse(readFileSync(new URL('../../data/'+name,import.meta.url),'utf8'));
const world=read('world.json'),dem=read('terrain.json');
verifyWorldTerrainCompatibility(world,dem);
const scene=new T.Scene(),terrain=makeTerrain(T,scene,dem,undefined,world.waterways);
const blocked=(x,z,r)=>world.buildings.some(b=>[[x,z],[x+r,z],[x-r,z],[x,z+r],[x,z-r]].some(([a,c])=>insideBuilding(a,c,b.points,b.holes)));
const sites=planAveWayfinding(world,terrain,dem,blocked);
assert.ok(sites.length>0&&sites.length<=16);
for(const s of sites){
 const matches=id=>world.roads.find(r=>r.id===id)?.points.some(p=>p[0]===s.junction[0]&&p[1]===s.junction[1]);
 assert.ok(matches(s.aveId)&&matches(s.crossId));
 assert.equal(world.roads.find(r=>r.id===s.crossId).tags.name,s.crossName);
 assert.ok(Math.abs(terrain.height(s.x,s.z)-s.y)<1e-6);
 assert.ok(Math.abs(triangleHeight(dem.grid,dem.grid.heights,s.x,s.z)-s.y)<.001);
 assert.equal(terrain.wet(s.x,s.z),false);
 assert.equal(blocked(s.x,s.z,.35),false);
}
assert.equal(planAveWayfinding(world,terrain,{...dem,grid:{...dem.grid,verticalDatum:'unknown'}},blocked).length,0);
assert.equal(planAveWayfinding(world,terrain,dem,()=>true).length,0);
assert.equal(planAveWayfinding(world,{...terrain,wet:()=>true},dem,blocked).length,0);
assert.equal(planAveWayfinding({...world,origin:[127,36]},terrain,dem,blocked).length,0);
const drawn=[];
const ctx={fillRect(){},strokeRect(){},fillText(name){drawn.push(name)}};
const result=addAveWayfinding(T,scene,world,terrain,dem,blocked,()=>({getContext:()=>ctx}));
assert.equal(result.count,sites.length);
assert.equal(result.group.children.length,2);
assert.deepEqual(drawn,sites.flatMap(s=>[s.aveLabel,s.crossLabel]));
const [pole,signs]=result.group.children;
assert.equal(pole.count,sites.length);
assert.equal(signs.geometry.index.count,sites.length*24);
assert.equal(signs.geometry.attributes.position.count,sites.length*16);
const matrix=new T.Matrix4(),position=new T.Vector3();
for(let i=0;i<sites.length;i++){
 pole.getMatrixAt(i,matrix);position.setFromMatrixPosition(matrix);
 assert.ok(Math.abs(position.x-sites[i].x)<.001&&Math.abs(position.z-sites[i].z)<.001);
 assert.ok(Math.abs(position.y-1.4-sites[i].y)<.001);
}
assert.equal(addAveWayfinding(T,scene,world,terrain,dem,blocked,()=>({getContext:()=>null})).group,null);
console.log('Ave wayfinding:',sites.length,'posts,',signs.geometry.index.count/3,'sign-face triangles');
