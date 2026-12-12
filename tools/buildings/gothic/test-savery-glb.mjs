import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {matchesSaveryGLB,createSaveryGLBLOD,createSaveryTerrainSkirt,saveryTerrainSections} from '../../../assets/buildings/gothic/savery-glb.mjs';
import {triangleHeight} from '../../../systems/terrain.js';
const fixture=JSON.parse(readFileSync(new URL('./savery-fixture.json',import.meta.url)));
const read=async detail=>{const b=readFileSync(new URL('../../../assets/buildings/gothic/savery-'+detail+'.glb',import.meta.url));return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');};
const high=await read('high'),low=await read('low');
assert.ok(matchesSaveryGLB(fixture));
assert.ok(matchesSaveryGLB({...fixture,points:[...fixture.points].reverse()}));
const changed=structuredClone(fixture);changed.points[2][0]+=.2;
assert.equal(createSaveryGLBLOD(T,changed,high,low),null);
assert.throws(()=>createSaveryGLBLOD(T,fixture,low,high));
assert.equal(high.scene.parent,null);assert.equal(low.scene.parent,null);
const {grid}=JSON.parse(readFileSync(new URL('../../../data/terrain.json',import.meta.url)));
const height=(x,z)=>triangleHeight(grid,grid.heights,x,z);
const anchor=[-26.31,-234.97],datum=height(...anchor);
const skirt=createSaveryTerrainSkirt(T,fixture,datum,height,grid);
const samples=skirt.userData.perimeterSamples;
assert.equal(skirt.geometry.attributes.position.count,samples*6);
assert.ok(skirt.geometry.attributes.position.array.every(Number.isFinite));
assert.ok(skirt.geometry.attributes.normal.array.every(Number.isFinite));
for(let i=1;i<fixture.points.length;i++){
 const a=fixture.points[i-1],b=fixture.points[i],cuts=saveryTerrainSections(a,b,grid);
 const h=t=>height(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]));
 for(let j=1;j<cuts.length;j++){
  const s=cuts[j-1],e=cuts[j],A=h(s),B=h(e);
  for(let k=1;k<16;k++){const u=k/16;assert.ok(Math.abs(A+(B-A)*u-h(s+(e-s)*u))<1e-8);}
 }
}
assert.throws(()=>createSaveryGLBLOD(T,fixture,high,low,{baseHeight:datum,terrainHeightAt:()=>NaN}));
assert.equal(high.scene.parent,null);assert.equal(low.scene.parent,null);
const root=createSaveryGLBLOD(T,fixture,high,low,{baseHeight:datum,terrainHeightAt:height,terrainGrid:grid});
root.updateMatrixWorld(true);
assert.deepEqual(root.position.toArray(),[anchor[0],datum,anchor[1]]);
const lod=root.children[0],camera=new T.PerspectiveCamera();
for(const [d,want] of [[30,true],[120,false],[90,false],[70,true]]){
 camera.position.copy(root.position);camera.position.z+=d;camera.updateMatrixWorld(true);lod.update(camera);
 assert.equal(high.scene.visible,want);assert.equal(low.scene.visible,!want);assert.ok(root.children[1].visible);
}
const bounds=new T.Box3().setFromObject(root);
assert.ok(Math.abs(bounds.max.y-datum-21.2)<1e-4);
assert.ok(Math.abs(bounds.min.x+68.49)<1.5&&Math.abs(bounds.max.x-15.87)<1.5);
assert.ok(Math.abs(bounds.min.z+282.99)<1.5&&Math.abs(bounds.max.z+186.95)<1.5);
console.log('Savery GLB round trip, exact DEM and LOD checks passed');
