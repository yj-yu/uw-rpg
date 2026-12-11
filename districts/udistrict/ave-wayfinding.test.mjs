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
assert.equal(signs.geometry.index.count,sites.length*72);
assert.equal(signs.geometry.attributes.position.count,sites.length*48);
// Each blade has six independent flat faces. Check outward normals and
// exact shared corners so the side view cannot expose a gap.
const pos=signs.geometry.attributes.position,norm=signs.geometry.attributes.normal,uv=signs.geometry.attributes.uv;
for(let b=0;b<sites.length*2;b++){
 const start=b*24,center=new T.Vector3();
 for(let j=0;j<8;j++)center.add(new T.Vector3().fromBufferAttribute(pos,start+j));
 center.multiplyScalar(1/8);
 for(let f=0;f<6;f++){
  const k=start+f*4,mid=new T.Vector3();
  for(let j=0;j<4;j++)mid.add(new T.Vector3().fromBufferAttribute(pos,k+j));
  mid.multiplyScalar(.25).sub(center);
  const normal=new T.Vector3().fromBufferAttribute(norm,k);
  assert.ok(normal.dot(mid)>.009);
  if(f>=2){
   for(let j=0;j<4;j++){
    const v=new T.Vector3().fromBufferAttribute(pos,k+j);
    assert.ok(Array.from({length:8},(_,i)=>v.distanceTo(new T.Vector3().fromBufferAttribute(pos,start+i))).some(d=>d===0));
    assert.ok(Math.abs(uv.getX(k+j)-1.5/512)<1e-7);
    assert.ok(Math.abs(uv.getY(k+j)-(1-(b*64+1.5)/(128*sites.length)))<1e-7);
   }
  }
 }
}
const matrix=new T.Matrix4(),position=new T.Vector3();
for(let i=0;i<sites.length;i++){
 pole.getMatrixAt(i,matrix);position.setFromMatrixPosition(matrix);
 assert.ok(Math.abs(position.x-sites[i].x)<.001&&Math.abs(position.z-sites[i].z)<.001);
 const s=sites[i];
 pole.geometry.computeBoundingBox();
 const base=position.y+pole.geometry.boundingBox.min.y;
 const top=position.y+pole.geometry.boundingBox.max.y;
 assert.ok(Math.abs(top-s.y-2.8)<.001);
 assert.ok(Math.abs(base-s.y+.15)<.001);
 // Every sampled perimeter point of the actual 8-sided pole is buried.
 for(let j=0;j<8;j++){
  const angle=j*Math.PI/4;
  const x=s.x+.06*Math.cos(angle),z=s.z+.06*Math.sin(angle);
  assert.equal(terrain.wet(x,z),false);
  assert.ok(base<terrain.height(x,z)-.005);
 }
}
assert.equal(addAveWayfinding(T,scene,world,terrain,dem,blocked,()=>({getContext:()=>null})).group,null);
console.log('Ave wayfinding:',sites.length,'posts,',signs.geometry.index.count/3,'closed blade triangles');
