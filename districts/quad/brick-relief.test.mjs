import test from 'node:test';
import assert from 'node:assert/strict';
import {brickMortarAt,brickTintIndex,brickReliefPixels,brickReliefTexture} from './brick-relief.mjs';

function assertLattice(assert) {
  const pixels=brickReliefPixels();
  for(let y=0;y<128;y++) for(let x=0;x<128;x++) {
    const i=(y*128+x)*4;
    const legacy=(((y>>3)%2)*8+x)%128%16<1||y%8<1;
    assert.equal(brickMortarAt(x,y),legacy);
    assert.equal(pixels[i]===48,legacy);
    assert.equal(pixels[i],pixels[i+1]);
    assert.equal(pixels[i],pixels[i+2]);
    assert.equal(pixels[i+3],255);
    assert.equal(pixels[i],pixels[((y+16)%128*128+(x+16)%128)*4]);
  }
}
test("relief follows every legacy color mortar pixel and repeats",()=>assertLattice(assert));

function assertBevel(assert) {
  const p=brickReliefPixels(16),at=(x,y)=>p[(y*16+x)*4];
  assert.equal(at(4,0),48);
  assert.equal(at(4,1),156);
  assert.equal(at(4,3),210);
  assert.equal(at(8,11),48);
  assert.equal(at(7,11),156);
  assert.equal(at(5,11),210);
}
test("brick faces are raised with an intermediate bevel",()=>assertBevel(assert));

function assertSampler(assert) {
  const T={DataTexture:class{constructor(data,width,height){Object.assign(this,{data,width,height});}},NoColorSpace:'linear',RepeatWrapping:'repeat',LinearFilter:'linear',LinearMipmapLinearFilter:'mipmap'};
  const t=brickReliefTexture(T);
  assert.equal(t.width,128);assert.equal(t.height,128);
  assert.equal(t.colorSpace,T.NoColorSpace);assert.equal(t.wrapS,T.RepeatWrapping);assert.equal(t.wrapT,T.RepeatWrapping);
  assert.equal(t.magFilter,T.LinearFilter);assert.equal(t.minFilter,T.LinearMipmapLinearFilter);
  assert.equal(t.anisotropy,4);assert.equal(t.generateMipmaps,true);assert.equal(t.needsUpdate,true);
}
test("relief uses a linear repeating mipmapped sampler",()=>assertSampler(assert));

test('every brick has its own tint slot and seams wrap without a split',()=>{
  const slots=new Set();
  for(let y=0;y<128;y++) for(let x=0;x<128;x++) {
    const i=brickTintIndex(x,y);
    slots.add(i);
    assert.equal(i,brickTintIndex(x+128,y));
    assert.equal(i,brickTintIndex(x,y-128));
    if(!brickMortarAt(x,y)&&!brickMortarAt(x+1,y)) assert.equal(i,brickTintIndex(x+1,y));
  }
  assert.equal(slots.size,128);
  assert.equal(brickTintIndex(127,11),brickTintIndex(0,11));
});
