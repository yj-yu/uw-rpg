import test from 'node:test';
import assert from 'node:assert/strict';
import {quadGroundNoise} from './lawn-tint.mjs';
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
    const repeated=pixels[((y+16)%128*128+(x+16)%128)*4];
    if(pixels[i]<=156) assert.equal(pixels[i],repeated);
    else assert.ok(repeated>=202 && repeated<=218);
  }
}
test("relief follows every legacy color mortar pixel and repeats",()=>assertLattice(assert));

function assertBevel(assert) {
  const p=brickReliefPixels(16),at=(x,y)=>p[(y*16+x)*4];
  assert.equal(at(4,0),48);
  assert.equal(at(4,1),156);
  assert.ok(at(4,3)>=202 && at(4,3)<=218);
  assert.equal(at(8,11),48);
  assert.equal(at(7,11),156);
  assert.ok(at(5,11)>=202 && at(5,11)<=218);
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


test('fired-clay faces have deterministic microrelief while mortar and bevel stay intact',()=>{
  const p=brickReliefPixels(),again=brickReliefPixels(),levels=new Set();
  assert.deepEqual(p,again);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const h=p[(y*128+x)*4],jx=(x+((y>>3)%2)*8)%16,jy=y%8;
    const d=Math.min(jx,16-jx,jy,8-jy);
    if(d===0)assert.equal(h,48);
    else if(d===1)assert.equal(h,156);
    else {assert.ok(h>=202&&h<=218);levels.add(h);}
  }
  assert.ok(levels.size>=8,'flat brick faces should have varied relief');
});

test('SNU noise lattice wraps at both texture edges including negative samples',()=>{
  for(const period of [8,16,64])for(const x of [-.2,0,.7,period-.1])for(const y of [-.3,.2,period-.2]){
    const a=quadGroundNoise(x,y,period);
    assert.ok(a>=0&&a<=1);
    assert.ok(Math.abs(a-quadGroundNoise(x+period,y,period))<1e-10);
    assert.ok(Math.abs(a-quadGroundNoise(x,y-period,period))<1e-10);
  }
  assert.ok(Math.abs(quadGroundNoise(-.001,3.4,64)-quadGroundNoise(.001,3.4,64))<.001);
});
