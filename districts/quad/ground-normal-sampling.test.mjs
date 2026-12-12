import test from 'node:test';
import assert from 'node:assert/strict';
import {applyQuadGroundNormals,stageQuadGroundHeights} from './ground-normals.mjs';

// Minimal BufferAttribute adapter, with a counter on the DEM normal reads.
const attribute=(array,read=()=>{})=>({count:array.length/3,
  getX(i){read();return array[3*i];},getY(i){read();return array[3*i+1];},
  getZ(i){read();return array[3*i+2];}});
const T={BufferAttribute:class{constructor(array,itemSize){Object.assign(this,{array,itemSize});}}};
function fixture(points){
  let reads=0;
  const ground={parameters:{widthSegments:1,heightSegments:1},attributes:{
    position:attribute([0,0,0,4,0,0,0,0,4,4,3,4]),
    normal:attribute([0,1,0,-.2,.98,0,0,.98,-.2,-.4,.82,-.4],()=>reads++)}};
  const geometry={attributes:{position:attribute(points),normal:{fallback:true}},
    setAttribute(key,value){this.attributes[key]=value;}};
  return {ground,geometry,reads:()=>reads};
}
test('shared clipped XZ samples read terrain normals only once, without welding vertices',()=>{
  const points=[0,0,0,2,.075,2,3,.075,3,2,.123,2,0,.123,0,3,.123,3];
  const {ground,geometry,reads}=fixture(points);
  const position=geometry.attributes.position;
  assert.equal(applyQuadGroundNormals(T,geometry,ground),true);
  assert.equal(reads(),27);
  assert.equal(geometry.attributes.position,position);
  const n=geometry.attributes.normal.array;
  assert.equal(n.length,18);
  assert.deepEqual(n.slice(0,3),n.slice(12,15));
  assert.deepEqual(n.slice(3,6),n.slice(9,12));
  assert.deepEqual(n.slice(6,9),n.slice(15,18));
});
test('nonfinite overlay coordinates do not overwrite fallback normals',()=>{
  for(const x of [Infinity,-Infinity,NaN]){
    const {ground,geometry}=fixture([1,.075,1,x,.075,2]);
    const previous=geometry.attributes.normal;
    assert.equal(applyQuadGroundNormals(T,geometry,ground),false);
    assert.equal(geometry.attributes.normal,previous);
  }
});
test('nearby coordinates stay separate and each invocation reads fresh terrain normals',()=>{
  const {ground,geometry,reads}=fixture([1,0,1,1.0001,0,1]);
  assert.equal(applyQuadGroundNormals(T,geometry,ground),true);
  assert.equal(reads(),18);
  assert.notDeepEqual(geometry.attributes.normal.array.slice(0,3),geometry.attributes.normal.array.slice(3,6));
  const first=geometry.attributes.normal;
  assert.equal(applyQuadGroundNormals(T,geometry,ground),true);
  assert.equal(reads(),36);
  assert.notEqual(first,geometry.attributes.normal);
  assert.deepEqual(first.array,geometry.attributes.normal.array);
});

test('Quad overlay elevations reuse exact shared coordinates and preserve Float32 output',()=>{
  const points=[1,0,2,3,0,4,1,0,2,1.0001,0,2];
  const pos=attribute(points);
  let reads=0;
  const h=(x,z)=>{reads++;return .42*x-.17*z;};
  for(const bias of [.075,.123]){
    reads=0;
    const actual=stageQuadGroundHeights(pos,h,bias);
    assert.equal(reads,3);
    assert.deepEqual(actual,Float32Array.from([1,3,1,1.0001].map((x,i)=>.42*x-.17*[2,4,2,2][i]+bias)));
    assert.deepEqual(points,[1,0,2,3,0,4,1,0,2,1.0001,0,2]);
  }
});
test('invalid or Float32-overflow heights reject the staged overlay without changing positions',()=>{
  const points=[1,0,2,3,0,4,1,0,2],pos=attribute(points);
  for(const invalid of [NaN,Infinity,-Infinity,1e39]){
    assert.equal(stageQuadGroundHeights(pos,x=>x===3?invalid:5,.075),null);
    assert.deepEqual(points,[1,0,2,3,0,4,1,0,2]);
  }
  assert.equal(stageQuadGroundHeights(attribute([NaN,0,2]),()=>5,.123),null);
  assert.deepEqual(stageQuadGroundHeights(pos,()=>5,.075),new Float32Array(3).fill(5.075));
});
