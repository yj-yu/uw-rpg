import test from 'node:test';
import assert from 'node:assert/strict';
import {quadGroundNoise} from './lawn-tint.mjs';
import {brickMortarAt,brickJointDistance,brickTintIndex,brickReliefPixels,brickSurfacePixels,brickReliefTexture,brickColorTint} from './brick-relief.mjs';

function assertLattice(assert) {
  const pixels=brickReliefPixels();
  for(let y=0;y<128;y++) for(let x=0;x<128;x++) {
    const i=(y*128+x)*4;
    const joint=brickJointDistance(x,y)===0;
    assert.equal(brickMortarAt(x,y),joint);
    assert.equal(pixels[i]===48,joint);
    assert.equal(pixels[i],pixels[i+1]);
    assert.equal(pixels[i],pixels[i+2]);
    assert.equal(pixels[i+3],255);
    const repeated=pixels[((y+32)%128*128+(x+32)%128)*4];
    if(pixels[i]<=156) assert.equal(pixels[i],repeated);
    else assert.ok(repeated>=202 && repeated<=218);
  }
}
test("relief follows every shared color mortar pixel and repeats",()=>assertLattice(assert));

function assertBevel(assert) {
  const p=brickReliefPixels(32),at=(x,y)=>p[(y*32+x)*4];
  assert.equal(at(4,0),48);
  assert.equal(at(4,1),156);
  assert.ok(at(4,3)>=202 && at(4,3)<=218);
  assert.equal(at(8,11),48);
  assert.equal(at(9,11),156);
  assert.ok(at(11,11)>=202 && at(11,11)<=218);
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
  for(let x=0;x<128;x++) for(let y=0;y<128;y++) {
    if(!brickMortarAt(x,y)&&!brickMortarAt(x,y+1)) assert.equal(brickTintIndex(x,y),brickTintIndex(x,y+1));
  }
});


test('fired-clay faces have deterministic microrelief while mortar and bevel stay intact',()=>{
  const p=brickReliefPixels(),again=brickReliefPixels(),levels=new Set();
  assert.deepEqual(p,again);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const h=p[(y*128+x)*4],d=brickJointDistance(x,y);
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

test('herringbone covers all 256 cells with exactly 128 two-cell bricks, evenly split by orientation',()=>{
  const groups=new Map();
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){
    const slot=brickTintIndex(x*8+4,y*8+4);
    assert.ok(slot>=0&&slot<128);
    if(!groups.has(slot))groups.set(slot,[]);
    groups.get(slot).push([x,y]);
  }
  assert.equal(groups.size,128);
  let horizontal=0,vertical=0;
  for(const points of groups.values()){
    assert.equal(points.length,2);
    const [[x,y],[u,v]]=points;
    const dx=Math.min(Math.abs(x-u),16-Math.abs(x-u)),dy=Math.min(Math.abs(y-v),16-Math.abs(y-v));
    assert.equal(dx+dy,1);
    horizontal+=dx;vertical+=dy;
  }
  assert.equal(horizontal,64);assert.equal(vertical,64);
});
test('herringbone joints and tint slots agree across both tile seams, including negative coordinates',()=>{
  for(let y=-32;y<32;y++)for(let x=-32;x<32;x++){
    assert.equal(brickJointDistance(x,y),brickJointDistance(x+128,y-128));
    assert.equal(brickTintIndex(x,y),brickTintIndex(x+128,y-128));
  }
  assert.throws(()=>brickReliefPixels(16),RangeError);
});

test('packed brick surface adds mortar aggregate without changing clay or bevels',()=>{
  const relief=brickReliefPixels(),packed=brickSurfacePixels();
  const clay=new Set(),jointBump=new Set(),jointRoughness=new Set();
  assert.deepEqual(packed,brickSurfacePixels());
  for(let i=0;i<relief.length;i+=4){
    assert.equal(packed[i+3],255);
    if(relief[i]===48){
      assert.ok(packed[i]>=44&&packed[i]<=52);
      assert.equal(packed[i+2],packed[i]);
      assert.ok(packed[i+1]>=249&&packed[i+1]<=255);
      jointBump.add(packed[i]);jointRoughness.add(packed[i+1]);
    } else {
      assert.equal(packed[i],relief[i]);
      assert.equal(packed[i+2],relief[i+2]);
      if(relief[i]===156)assert.equal(packed[i+1],244);
      else {assert.ok(packed[i+1]>=220&&packed[i+1]<=232);clay.add(packed[i+1]);}
    }
  }
  assert.ok(clay.size>=5);
  assert.ok(jointBump.size>=5 && jointRoughness.size>=4);
  const T={DataTexture:class{constructor(data){this.data=data;}}};
  assert.deepEqual(brickReliefTexture(T).data,packed);
});

test('continuous mortar ignores individual clay tints and retains every clay sample',()=>{
  const size=128,a=Array.from({length:128},(_,i)=>i%41-20),b=a.map(v=>-v);
  let joints=0,faces=0;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const jitter=((x*17+y*13)%15)-7;
    const value=brickColorTint(x,y,size,a,jitter);
    if(brickMortarAt(x,y)){
      joints++;
      assert.equal(value,brickColorTint(x,y,size,b,jitter));
      assert.ok(Math.abs(value)<=7.5);
    }else{
      faces++;
      assert.equal(value,a[brickTintIndex(x,y,size)]+jitter);
    }
    assert.ok(Math.abs(value-brickColorTint(x+size,y-size,size,a,jitter))<1e-10);
  }
  assert.ok(joints>0&&faces>0);
});
