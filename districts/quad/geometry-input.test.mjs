import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import * as T from 'three';
import {addQuadLandscape} from '../../systems/quad-landscape.js';
import {triangleHeight} from '../../systems/terrain.js';

const world=JSON.parse(readFileSync(new URL('../../data/world.json',import.meta.url)));
const {grid:g}=JSON.parse(readFileSync(new URL('../../data/terrain.json',import.meta.url)));
const height=(x,z)=>triangleHeight(g,g.heights,x,z);
const ground=new T.PlaneGeometry(g.dx*(g.nx-1),g.dz*(g.nz-1),g.nx-1,g.nz-1)
  .rotateX(-Math.PI/2).translate(g.x+g.dx*(g.nx-1)/2,0,g.z+g.dz*(g.nz-1)/2);

test('mapped Quad surfaces remain finite and follow the Seattle DEM',()=>{
  const scene=new T.Scene();
  const result=addQuadLandscape(T,scene,world,height,()=>false,ground);
  assert.equal(result.stats.trees,28);
  assert.equal(result.stats.lawns,28);
  assert.ok(result.stats.walkSegments>=71);
  const meshes=scene.children[0].children.filter(o=>o.isMesh&&!o.isInstancedMesh);
  assert.equal(meshes.length,2);
  // The two formerly overlapping PRs must render together, not replace each other.
  const wood=scene.getObjectByName('Yoshino cherry trunks, roots and branches');
  const near=scene.getObjectByName('Yoshino cherry bloom clusters');
  const far=scene.getObjectByName('Yoshino cherry bloom clusters-distant');
  assert.ok(wood?.material.bumpMap && near?.parent.isLOD && far);
  assert.equal(near.parent,far.parent);
  assert.equal(near.instanceMatrix,far.instanceMatrix);
  assert.equal(near.geometry.index.count,24);
  assert.equal(far.geometry.index.count,6);
  assert.equal(far.visible,false);
  assert.equal(result.stats.petals,result.stats.trees*11);
  assert.ok(meshes.find(m=>m.name.includes('brick')).material.bumpMap);
  assert.equal(typeof result.update,'function');
  for(const mesh of meshes){
    const p=mesh.geometry.attributes.position;
    const bias=mesh.name.includes('brick')?.123:.075;
    for(let i=0;i<p.count;i++){
      assert.ok(Math.abs(p.getY(i)-height(p.getX(i),p.getZ(i))-bias)<.001);
    }
    for(const key of ['position','normal','uv','color'])
      assert.ok(mesh.geometry.attributes[key].array.every(Number.isFinite));
  }
});

const points=[[-16,-207],[-12,-207],[-12,-211],[-16,-211],[-16,-207]];
const tag={landuse:'grass'};
const good={id:835345016,tags:tag,points};
const road={id:343612258,tags:{surface:'paving_stones'}};
test('malformed mapped inputs cannot enter the Quad mesh builder',()=>{
  const badAreas=[
    {id:835345013,tags:tag,points:points.slice(0,4)},
    {id:835345014,tags:tag,points:[points[0],points[1],,points[0]]},
    {id:835345015,tags:tag,points:Array(4).fill(points[0])},
  ];
  const badRoads=[road,{...road,points:[points[0],,points[1]]},{...road,points:[[NaN,0],points[1]]}];
  const badTree={id:1,tags:{species:'Yoshino'},point:[,-200]};
  const scene=new T.Scene();
  const result=addQuadLandscape(T,scene,{origin:world.origin,areas:[...badAreas,good],roads:badRoads,trees:[badTree]},height,()=>false,ground);
  assert.equal(result.stats.lawns,1);
  assert.equal(result.stats.walkSegments,0);
  assert.equal(result.stats.trees,0);
  assert.deepEqual(result.landcoverData.areas,badAreas);
  assert.equal(result.landcoverData.trees[0],badTree);
  assert.equal(scene.children[0].children.length,1);
});

test('a surface fully outside the DEM does not publish an empty mesh',()=>{
  const scene=new T.Scene();
  addQuadLandscape(T,scene,{origin:world.origin,areas:[{...good,points:points.map(([x,z])=>[x+10000,z+10000])}],roads:[],trees:[]},height,()=>false,ground);
  assert.equal(scene.children.length,0);
});

test('an invalid DEM tree anchor cannot contaminate the remaining mapped grove',()=>{
  const data={origin:world.origin,trees:world.trees,areas:[],roads:[]};
  const baseline=new T.Scene();
  const expected=addQuadLandscape(T,baseline,data,height,()=>false,ground);
  assert.equal(expected.stats.trees,28);
  const tree=data.trees.find(t=>!expected.landcoverData.trees.includes(t));
  const [x,z]=tree.point;
  const missing=(px,pz)=>px===x&&pz===z?NaN:height(px,pz);
  const scene=new T.Scene();
  const result=addQuadLandscape(T,scene,data,missing,()=>false,ground);
  assert.equal(result.stats.trees,27);
  assert.equal(result.stats.replacedTreeNodes,expected.stats.replacedTreeNodes);
  assert.equal(result.stats.petals,27*11);
  assert.ok(!result.landcoverData.trees.includes(tree));
  scene.traverse(o=>{if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite));});
});

test('a nonfinite lawn elevation does not publish a broken overlay or count it as rendered',()=>{
  const scene=new T.Scene();
  const result=addQuadLandscape(T,scene,{origin:world.origin,areas:[good],roads:[],trees:[]},
    ()=>NaN,()=>false,ground);
  assert.equal(scene.children.length,0);
  assert.equal(result.stats.lawns,0);
  assert.equal(result.stats.walkSegments,0);
});
