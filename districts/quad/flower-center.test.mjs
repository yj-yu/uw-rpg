import assert from 'node:assert/strict';
import {test} from 'node:test';
import {flowerTexture} from '../../systems/flowering-cherry.js';

const T={
  DataTexture:class { constructor(data,width,height){this.image={data,width,height};} },
  SRGBColorSpace:'srgb',RepeatWrapping:1,LinearFilter:2,LinearMipmapLinearFilter:3,
};

test('Yoshino center tint remains visible over opaque petals',()=>{
  const {data,width,height}=flowerTexture(T).image;
  assert.equal(width,256);assert.equal(height,256);
  const i=(129*width+195)*4;
  // This fully covered center was formerly indistinguishable from its pale petal.
  assert.deepEqual(Array.from(data.slice(i,i+4)),[211,161,168,255]);
  assert.deepEqual(flowerTexture(T).image.data,data);
});

test('Yoshino texture retains the previous alpha silhouette',()=>{
  const {data}=flowerTexture(T).image;
  // FNV-1a over the unmodified main-branch texture alpha channel.
  // This catches changes to coverage, not intentional RGB improvements.
  let hash=2166136261;
  for(let i=3;i<data.length;i+=4)hash=Math.imul(hash^data[i],16777619)>>>0;
  assert.equal(hash,2931610464);
});
