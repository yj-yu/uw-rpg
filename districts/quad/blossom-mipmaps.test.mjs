import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BLOSSOM_ALPHA_TEST, blossomMipmaps} from './blossom-mipmaps.mjs';
import {flowerTexture} from '../../systems/flowering-cherry.js';

const T = {
  DataTexture:class { constructor(data,width,height){ this.image={data,width,height}; } },
  SRGBColorSpace:'srgb', RepeatWrapping:1000, ClampToEdgeWrapping:1001,
  LinearFilter:1006, LinearMipmapLinearFilter:1008,
};
const coverage = data => {
  let count=0;
  for(let i=3;i<data.length;i+=4) if(data[i]/255>=BLOSSOM_ALPHA_TEST) count++;
  return count/(data.length/4);
};

test('live Yoshino texture preserves base alpha and supplies a complete mip chain',()=>{
  const texture=flowerTexture(T);
  assert.equal(texture.generateMipmaps,false);
  assert.equal(texture.wrapS,T.ClampToEdgeWrapping);
  assert.equal(texture.wrapT,T.ClampToEdgeWrapping);
  assert.equal(texture.minFilter,T.LinearMipmapLinearFilter);
  assert.deepEqual(texture.mipmaps.map(m=>m.width),[256,128,64,32,16,8,4,2,1]);
  assert.equal(texture.mipmaps[0].data,texture.image.data);
  let hash=2166136261;
  for(let i=3;i<texture.image.data.length;i+=4) hash=Math.imul(hash^texture.image.data[i],16777619)>>>0;
  assert.equal(hash,2931610464);
  for(const m of texture.mipmaps) {
    assert.equal(m.width,m.height); assert.equal(m.data.length,m.width*m.height*4);
  }
});

test('the mapped grove uses cutout coverage close to the original at intermediate sizes',()=>{
  const texture=flowerTexture(T), base=coverage(texture.image.data);
  for(const m of texture.mipmaps.filter(m=>m.width>=8)) {
    assert(Math.abs(coverage(m.data)-base)<.025, 'coverage at '+m.width);
  }
  assert(coverage(texture.mipmaps.at(-1).data)>0, 'retain the ordinary final mip');
});

test('transparent colors do not bleed into downsampled opaque blossoms',()=>{
  const rgba=new Uint8Array([255,0,0,255,0,255,0,0,0,255,0,0,0,255,0,0]);
  const levels=blossomMipmaps(rgba,2);
  assert.deepEqual(Array.from(levels[1].data),[255,0,0,64]);
  assert.deepEqual(Array.from(rgba),[255,0,0,255,0,255,0,0,0,255,0,0,0,255,0,0]);
  assert.throws(()=>blossomMipmaps(new Uint8Array(36),3),RangeError);
});

// sRGB texture samples are decoded before GPU lighting; do not average encoded bytes.
test('mip RGB averages linear light with alpha weights',()=>{
  const equal=new Uint8Array([0,0,0,255,255,255,255,255,0,255,0,0,255,0,0,0]);
  assert.deepEqual(Array.from(blossomMipmaps(equal,2)[1].data),[188,188,188,128]);
  const weighted=new Uint8Array([0,0,0,255,255,255,255,85,0,255,0,0,255,0,0,0]);
  assert.deepEqual(Array.from(blossomMipmaps(weighted,2)[1].data),[137,137,137,85]);
});

test('deep blossom mips retain exact base alpha mass before final quantization',()=>{
  const rgba=new Uint8Array(4*4*4);
  // Four 2x2 blocks have alpha sums 2, 2, 2, 1. Rounding each
  // intermediate block would produce 1,1,1,0 and incorrectly round the
  // final alpha up to 1 instead of rounding the actual 7/16 down to 0.
  for(const [x,y,a] of [[0,0,2],[2,0,2],[0,2,2],[2,2,1]]) {
    rgba.set([255,0,0,a],4*(y*4+x));
  }
  const chain=blossomMipmaps(rgba,4);
  assert.deepEqual(Array.from(chain.at(-1).data),[255,0,0,0]);
});

test('deep blossom RGB preserves sub-byte alpha weights from the original pixels',()=>{
  const rgba=new Uint8Array(4*4*4);
  rgba.set([255,0,0,1],0);
  rgba.set([0,0,255,3],4*(2*4+2));
  // Even a block whose intermediate alpha rounds to zero contributes its
  // original red radiance to the final sample, in linear light.
  assert.deepEqual(Array.from(blossomMipmaps(rgba,4).at(-1).data),[137,0,225,0]);
});

test('clear mip neighbours inherit adjacent blossom RGB without changing alpha',()=>{
  const rgba=new Uint8Array(8*8*4);
  for(let i=0;i<rgba.length;i+=4) rgba.set([0,255,0,0],i);
  // The first 2x2 block is red and the next block down is blue.
  for(let y=0;y<2;y++) for(let x=0;x<2;x++) rgba.set([255,0,0,255],4*(y*8+x));
  for(let y=2;y<4;y++) for(let x=0;x<2;x++) rgba.set([0,0,255,255],4*(y*8+x));
  const before=rgba.slice(), chain=blossomMipmaps(rgba,8);
  const pixel=(x,y)=>Array.from(chain[1].data.slice(4*(y*4+x),4*(y*4+x)+4));
  assert.deepEqual(pixel(1,0),[188,0,188,0]);
  assert.deepEqual(pixel(0,0),[255,0,0,255]);
  assert.deepEqual(pixel(0,1),[0,0,255,255]);
  assert.deepEqual(pixel(3,3),[0,255,0,0]);
  assert.deepEqual(Array.from(rgba),Array.from(before));
});
