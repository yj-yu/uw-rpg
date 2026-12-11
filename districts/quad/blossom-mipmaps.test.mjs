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
  // Three r160 uses explicit mipmaps[0] for the uploaded base level.
  const source=texture.image.data, base=texture.mipmaps[0].data;
  assert.notEqual(base,source);
  let padded=0;
  for(let i=0;i<source.length;i+=4) {
    assert.equal(base[i+3],source[i+3]);
    if(source[i+3]) assert.deepEqual(Array.from(base.slice(i,i+3)),Array.from(source.slice(i,i+3)));
    else if(base[i]!==source[i]||base[i+1]!==source[i+1]||base[i+2]!==source[i+2]) padded++;
  }
  assert(padded>0,'the live full-resolution blossom edges are padded');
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

test('full-resolution cutout padding extends only adjacent clear RGB, without touching input',()=>{
  const rgba=new Uint8Array(4*4*4);
  for(let i=0;i<rgba.length;i+=4)rgba.set([0,255,0,0],i);
  rgba.set([255,0,0,255],0);
  rgba.set([0,0,255,128],4*(4+0));
  const before=rgba.slice(), chain=blossomMipmaps(rgba,4);
  const pixel=(x,y)=>Array.from(chain[0].data.slice(4*(y*4+x),4*(y*4+x)+4));
  assert.deepEqual(pixel(0,0),[255,0,0,255]);
  assert.deepEqual(pixel(0,1),[0,0,255,128]);
  assert.deepEqual(pixel(1,0),[213,0,156,0]);
  assert.deepEqual(pixel(3,3),[0,255,0,0]);
  assert.deepEqual(Array.from(rgba),Array.from(before));
});

test('coverage correction retains fully opaque live flower cores at every mip',()=>{
  const texture=flowerTexture(T);
  const source=texture.image.data, size=texture.image.width;
  let opaque=0;
  for(const level of texture.mipmaps.filter(m=>m.width>=8 && m.width<size)){
    const span=size/level.width;
    for(let y=0;y<level.width;y++)for(let x=0;x<level.width;x++){
      let solid=true;
      for(let dy=0;dy<span;dy++)for(let dx=0;dx<span;dx++)
        if(source[4*((y*span+dy)*size+x*span+dx)+3]!==255)solid=false;
      if(solid){opaque++;assert.equal(level.data[4*(y*level.width+x)+3],255);}
    }
  }
  assert.ok(opaque>0);
});

test('boosting sparse cutout coverage does not saturate distinct dense cores',()=>{
  const rgba=new Uint8Array(16*16*4);
  const block=(i,alphas)=>{
    const x=2*(i%8),y=2*Math.floor(i/8);
    alphas.forEach((a,j)=>rgba[4*((y+Math.floor(j/2))*16+x+j%2)+3]=a);
  };
  for(let i=0;i<10;i++)block(i,[80,0,0,0]);
  for(let i=10;i<20;i++)block(i,[120,0,0,0]);
  for(let i=20;i<30;i++)block(i,[80,80,0,0]);
  block(30,[100,100,100,100]);
  block(31,[180,180,180,180]);
  block(32,[255,255,255,255]);
  const mip=blossomMipmaps(rgba,16)[1].data;
  assert.equal(coverage(mip),13/64);
  assert.equal(mip[4*20+3],Math.ceil(BLOSSOM_ALPHA_TEST*255));
  assert.ok(mip[4*30+3]<mip[4*31+3] && mip[4*31+3]<255);
  assert.equal(mip[4*32+3],255);
});

test('live 4x4 Yoshino cutout reduces distant silhouette inflation without erasing it',()=>{
  const texture=flowerTexture(T), base=coverage(texture.image.data);
  const coarse=texture.mipmaps.find(m=>m.width===4);
  assert.equal(coverage(coarse.data),4/16);
  assert(Math.abs(coverage(coarse.data)-base)<1/16);
  assert.equal(coverage(texture.mipmaps.at(-2).data),1/4);
  assert.equal(coverage(texture.mipmaps.at(-1).data),1);
});
test('coarse coverage trim cannot erase a tied visible silhouette or boost an empty mip',()=>{
  const tied=new Uint8Array(8*8*4);
  for(let y=0;y<8;y+=2)for(let x=0;x<8;x+=2)tied[4*(y*8+x)+3]=255;
  assert.equal(coverage(blossomMipmaps(tied,8)[1].data),1);
  const sparse=new Uint8Array(8*8*4);sparse[3]=128;
  assert.equal(coverage(blossomMipmaps(sparse,8)[1].data),0);
});

test('live 2x2 Yoshino cutout tracks base coverage without losing the last visible texel',()=>{
  const texture=flowerTexture(T), base=coverage(texture.image.data);
  const coarse=texture.mipmaps.find(m=>m.width===2);
  assert.equal(coverage(coarse.data),1/4);
  assert(Math.abs(coverage(coarse.data)-base)<1/8);
  // The final mip is the original box average, not a filter of the trimmed mip.
  const source=texture.image.data;
  let sum=0;for(let i=3;i<source.length;i+=4)sum+=source[i];
  assert.equal(texture.mipmaps.at(-1).data[3],Math.round(sum/(source.length/4)));
});
test('2x2 trim retains tied coverage and never boosts a fully clear cutout',()=>{
  const tied=new Uint8Array(4*4*4);
  for(let y=0;y<4;y+=2)for(let x=0;x<4;x+=2)tied[4*(y*4+x)+3]=255;
  assert.equal(coverage(blossomMipmaps(tied,4)[1].data),1);
  const sparse=new Uint8Array(4*4*4);sparse[3]=128;
  assert.equal(coverage(blossomMipmaps(sparse,4)[1].data),0);
  const original=new Uint8Array([20,30,40,64,20,30,40,64,20,30,40,64,20,30,40,0]);
  assert.deepEqual(blossomMipmaps(original,2)[0].data.filter((_,i)=>i%4===3),original.filter((_,i)=>i%4===3));
});

test('trilinear fine-level clear texels inherit color two pixels away without changing coverage',()=>{
  const rgba=new Uint8Array(16*16*4);
  for(let i=0;i<rgba.length;i+=4)rgba.set([0,255,0,0],i);
  for(let y=0;y<2;y++)for(let x=0;x<2;x++)rgba.set([255,0,0,255],4*(y*16+x));
  const before=rgba.slice(), chain=blossomMipmaps(rgba,16);
  const pixel=(m,x,y)=>Array.from(m.data.slice(4*(y*m.width+x),4*(y*m.width+x)+4));
  assert.deepEqual(pixel(chain[0],3,0),[255,0,0,0]);
  assert.deepEqual(pixel(chain[0],4,0),[0,255,0,0]);
  assert.deepEqual(pixel(chain[1],2,0),[255,0,0,0]);
  assert.deepEqual(pixel(chain[1],3,0),[0,255,0,0]);
  assert.deepEqual(Array.from(rgba),Array.from(before));
});
