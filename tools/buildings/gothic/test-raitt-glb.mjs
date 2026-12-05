import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {matchesRaittGLB,createRaittGLBLOD,createRaittTerrainSkirt,raittTerrainSections} from '../../../assets/buildings/gothic/raitt-glb.mjs';
const fixture=JSON.parse(readFileSync(new URL('./raitt-fixture.json',import.meta.url)));
const read=async detail=>{const b=readFileSync(new URL('../../../assets/buildings/gothic/raitt-'+detail+'.glb',import.meta.url));return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');};

const high=await read('high'),low=await read('low');
assert.ok(matchesRaittGLB(fixture));
assert.ok(matchesRaittGLB({...fixture,points:[...fixture.points].reverse()}));
const rotated=fixture.points.slice(0,-1);rotated.push(rotated.shift());rotated.push(rotated[0]);assert.ok(matchesRaittGLB({...fixture,points:rotated}));
const changed=structuredClone(fixture);changed.points[7][0]+=.3;assert.equal(matchesRaittGLB(changed),false);
assert.equal(createRaittGLBLOD(T,changed,high,low),null);
assert.throws(()=>createRaittGLBLOD(T,fixture,low,high));
assert.equal(high.scene.parent,null);assert.equal(low.scene.parent,null);
const root=createRaittGLBLOD(T,fixture,high,low,{baseHeight:12,foundationDepth:3});
root.updateMatrixWorld(true);
const bounds=new T.Box3().setFromObject(root);
assert.ok(Math.abs(bounds.min.y-9)<1e-5&&Math.abs(bounds.max.y-33.2)<1e-4);
assert.ok(Math.abs(bounds.min.x-25.9)<1&&Math.abs(bounds.max.x-85.86)<1);
assert.ok(Math.abs(bounds.min.z+350.45)<1&&Math.abs(bounds.max.z+291.9)<1);
const skirt=root.getObjectByName('Mapped Raitt terrain foundation');
assert.ok(skirt.geometry.attributes.position.array.every(Number.isFinite));
const camera=new T.PerspectiveCamera();const lod=root.children[0];
const at=d=>{camera.position.copy(root.position);camera.position.z+=d;camera.updateMatrixWorld(true);lod.update(camera);};
at(30);assert.ok(high.scene.visible&&!low.scene.visible);
at(120);assert.ok(!high.scene.visible&&low.scene.visible);
at(90);assert.ok(!high.scene.visible&&low.scene.visible);
at(70);assert.ok(high.scene.visible&&!low.scene.visible);
assert.ok(skirt.visible);
console.log('Raitt binary GLB round trip and terrain LOD checks passed');

// Terrain-following foundation: synthetic slope exercises geometry, not surveyed elevation.
const anchor=[55.88,-321.175],height=(x,z)=>12+(x-anchor[0])*.08+(z-anchor[1])*.02;
const slope=createRaittTerrainSkirt(T,12,height);
const vertices=slope.geometry.attributes.position,normals=slope.geometry.attributes.normal;
assert.equal(slope.userData.perimeterSamples,101);
assert.equal(vertices.count/3,202);
assert.ok(vertices.array.every(Number.isFinite)&&normals.array.every(Number.isFinite));
assert.ok(slope.geometry.boundingBox.min.y< -2);
assert.ok(Math.abs(slope.geometry.boundingBox.max.y-.08)<1e-6);
for(let i=0;i<vertices.count;i++){
  const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i);
  if(y<0)assert.ok(Math.abs(y-Math.min(-.02,height(x+anchor[0],z+anchor[1])-12-.08))<1e-5);
  assert.ok(Math.abs(normals.getY(i))<1e-6);
}
const h2=await read('high'),l2=await read('low');
assert.throws(()=>createRaittGLBLOD(T,fixture,h2,l2,{baseHeight:12,terrainHeightAt:()=>NaN}),RangeError);
assert.equal(h2.scene.parent,null);assert.equal(l2.scene.parent,null);
const graded=createRaittGLBLOD(T,fixture,h2,l2,{baseHeight:12,foundationDepth:3,terrainHeightAt:height});
graded.updateMatrixWorld(true);
assert.equal(graded.children.length,2);
assert.deepEqual(graded.position.toArray(),[55.88,12,-321.175]);
const skirt2=graded.getObjectByName('Mapped Raitt terrain foundation');
assert.equal(skirt2.userData.perimeterSamples,101);
camera.position.copy(graded.position).add(new T.Vector3(0,0,130));camera.updateMatrixWorld(true);
graded.children[0].update(camera);
assert.ok(!h2.scene.visible&&l2.scene.visible&&skirt2.visible);
console.log('Raitt terrain-following skirt checks passed');

// Use the shipped Seattle terrain and the same affine triangle sampler as game.js.
const {triangleHeight}=await import('../../../systems/terrain.js');
const {grid}=JSON.parse(readFileSync(new URL('../../../data/terrain.json',import.meta.url)));
const points=fixture.points;
const datum=triangleHeight(grid,grid.heights,points.reduce((a,p)=>a+p[0]/points.length,0),points.reduce((a,p)=>a+p[1]/points.length,0));
const realHeight=(x,z)=>triangleHeight(grid,grid.heights,x,z);
const exact=createRaittTerrainSkirt(T,datum,realHeight,grid);
let sections=0;
for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],cuts=raittTerrainSections(a,b,grid);
  const h=t=>realHeight(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]));
  sections+=cuts.length-1;
  for(let j=1;j<cuts.length;j++){
    const s=cuts[j-1],e=cuts[j],A=h(s),B=h(e);
    for(let k=1;k<32;k++){
      const u=k/32,actual=h(s+(e-s)*u);
      assert.ok(Math.abs(A+(B-A)*u-actual)<1e-8,'DEM edge crosses a triangle without a cut');
      const bottom=(1-u)*Math.min(-.02,A-datum-.08)+u*Math.min(-.02,B-datum-.08);
      assert.ok(bottom<=actual-datum+1e-8,'Foundation bottom above terrain');
    }
  }
}
assert.equal(exact.userData.perimeterSamples,sections);
assert.equal(exact.geometry.attributes.position.count/3,2*sections);
assert.ok(exact.geometry.attributes.normal.array.every(Number.isFinite));
assert.throws(()=>createRaittTerrainSkirt(T,datum,realHeight,{...grid,dx:0}),RangeError);
console.log('Raitt exact Seattle DEM triangle seam checks passed');
