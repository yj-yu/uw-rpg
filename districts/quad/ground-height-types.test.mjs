import test from 'node:test';
import assert from 'node:assert/strict';
import {stageQuadGroundHeights} from './ground-normals.mjs';
const pos={count:3,getX:i=>[1,3,1][i],getZ:i=>[2,4,2][i]};
test('absent and nonnumeric DEM samples cannot become near sea-level overlays',()=>{
  for(const invalid of [null,false,true,'','12',[],[12],undefined,NaN,Infinity,-Infinity,1e39]){
    assert.equal(stageQuadGroundHeights(pos,x=>x===3?invalid:5,.075),null,`invalid: ${String(invalid)}`);
  }
});
test('invalid elevation biases cannot be coerced into numeric offsets',()=>{
  for(const bias of [null,false,'0.075',NaN,Infinity])assert.equal(stageQuadGroundHeights(pos,()=>5,bias),null);
});
test('valid negative and zero NAVD88 elevations stay valid and cached',()=>{
  let reads=0;
  const h=x=>{reads++;return x===3?0:-1.5;};
  assert.deepEqual(stageQuadGroundHeights(pos,h,.075),Float32Array.from([-1.425,.075,-1.425]));
  assert.equal(reads,2);
});
