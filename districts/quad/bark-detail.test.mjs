import test from 'node:test';
import assert from 'node:assert/strict';
import {barkReliefPixels, applyQuadBarkDetail} from './bark-detail.mjs';
const rng = seed => () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
test('deterministic opaque grayscale relief with measurable lenticels', () => {
  const a = barkReliefPixels(rng(40491));
  assert.deepEqual(a, barkReliefPixels(rng(40491)));
  assert.equal(a.length,128*128*4);
  let pits=0, du=0, dv=0;
  const at=(u,v)=>a[4*((v%128)*128+u%128)];
  for(let v=0;v<128;v++) for(let u=0;u<128;u++) {
    const i=4*(v*128+u),h=a[i];
    assert.equal(h,a[i+1]); assert.equal(h,a[i+2]); assert.equal(a[i+3],255);
    if(h<110) pits++;
    du+=Math.abs(h-at(u+1,v)); dv+=Math.abs(h-at(u,v+1));
  }
  assert.ok(pits>500 && pits<8192);
  assert.ok(du>dv, 'relief must be elongated around the tube, not along it');
});
test('only the live Quad wood material changes; geometry, instances and other materials survive', () => {
  const wood={name:'Yoshino cherry trunks, roots and branches',material:{color:0x4b3a34},geometry:{attributes:{uv:{}}},instanceMatrix:{},count:17};
  const flowers={name:'Yoshino cherry bloom clusters',material:{}};
  const group={children:[flowers,wood]}, oldGeometry=wood.geometry, oldMatrix=wood.instanceMatrix;
  const T={NoColorSpace:''}; let calls=0;
  const textureFactory=(namespace,size,pixels)=>{calls++;assert.equal(namespace,T);assert.equal(size,128);assert.equal(pixels.length,65536);return {colorSpace:'srgb'};};
  assert.equal(applyQuadBarkDetail(T,group,textureFactory,rng),true);
  assert.equal(wood.material.bumpMap.colorSpace,''); assert.equal(wood.material.bumpMap.anisotropy,4);
  assert.equal(wood.material.bumpScale,.012);assert.equal(wood.material.needsUpdate,true);
  assert.equal(wood.material.color,0x4b3a34);assert.equal(wood.geometry,oldGeometry);assert.equal(wood.instanceMatrix,oldMatrix);assert.equal(wood.count,17);
  assert.deepEqual(flowers.material,{});
  assert.equal(applyQuadBarkDetail(T,group,textureFactory,rng),false);
  assert.equal(applyQuadBarkDetail(T,{children:[flowers]},textureFactory,rng),false);
  assert.equal(calls,1);
});
