import test from 'node:test';
import assert from 'node:assert/strict';
import {barkReliefPixels, barkColorPixels, applyQuadBarkDetail, barkFurrow, barkMacroRelief, barkSurfacePixels} from './bark-detail.mjs';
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
  const T={NoColorSpace:'',SRGBColorSpace:'srgb'}; let calls=0;
  const textureFactory=(namespace,size,pixels)=>{calls++;assert.equal(namespace,T);assert.equal(size,128);assert.equal(pixels.length,65536);return {colorSpace:'srgb'};};
  assert.equal(applyQuadBarkDetail(T,group,textureFactory,rng),true);
  assert.equal(wood.material.bumpMap.colorSpace,''); assert.equal(wood.material.bumpMap.anisotropy,4);
  assert.equal(wood.material.bumpScale,.012);assert.equal(wood.material.needsUpdate,true);
  assert.equal(wood.material.color,0x4b3a34);assert.equal(wood.geometry,oldGeometry);assert.equal(wood.instanceMatrix,oldMatrix);assert.equal(wood.count,17);
  assert.deepEqual(flowers.material,{});
  assert.equal(applyQuadBarkDetail(T,group,textureFactory,rng),false);
  assert.equal(applyQuadBarkDetail(T,{children:[flowers]},textureFactory,rng),false);
  assert.equal(wood.material.map.colorSpace,'srgb');
  assert.equal(wood.material.map.anisotropy,4);
  assert.notEqual(wood.material.map,wood.material.bumpMap);
  assert.equal(calls,2);
});

test('bark albedo follows the same lenticel mask without changing relief', () => {
  const relief=barkReliefPixels(rng(40491)), before=relief.slice();
  const color=barkColorPixels(relief);
  assert.deepEqual(relief,before);
  assert.deepEqual(color,barkColorPixels(relief));
  let dark=0, pale=0;
  for(let i=0;i<relief.length;i+=4){
    assert.equal(color[i],color[i+1]);
    assert.equal(color[i],color[i+2]);
    assert.equal(color[i+3],255);
    if(relief[i]<110){assert.ok(color[i]<235);dark++;}
    if(relief[i]>=124){assert.ok(color[i]>=245);pale++;}
  }
  assert.ok(dark>500 && pale>500);
});
test('existing authored albedo is preserved', () => {
  const map={authored:true}, wood={name:'Yoshino cherry trunks, roots and branches',
    material:{map},geometry:{attributes:{uv:{}}}};
  const T={NoColorSpace:'',SRGBColorSpace:'srgb'};
  let calls=0;
  assert.equal(applyQuadBarkDetail(T,{children:[wood]},()=>{calls++;return {};},rng),true);
  assert.equal(wood.material.map,map);
  assert.equal(calls,1);
});

test('fine bark grain is correlated around the tube, including the repeating V seam', () => {
  const size=32; let draws=0;
  const pattern=()=>{
    const i=draws++;
    // Alternating circumferential rows, plus a separate axial stripe.
    // Place all lenticel draws at zero, away from the probed axial columns.
    if(i>=size*size)return 0;
    return (Math.floor(i/size)%2 ? .75 : .25)+(i%size===18?.24:0);
  };
  const p=barkReliefPixels(pattern,size);
  const at=(u,v)=>p[4*(v*size+u)];
  for(let v=0;v<size;v++){
    assert.equal(at(16,v),130);
    assert.equal(at(18,v),133);
  }
  // One draw per background pixel plus four per existing lenticel.
  assert.equal(draws,size*size+112*4);
});

test('mature bark adds seamless coarse furrows without moving deep lenticel cores', () => {
  const size=128, relief=barkReliefPixels(rng(40491),size), before=relief.slice();
  const result=barkMacroRelief(relief,size);
  assert.deepEqual(relief,before);
  assert.deepEqual(result,barkMacroRelief(relief,size));
  let changed=0, protectedCores=0;
  for(let v=0;v<size;v++)for(let u=0;u<size;u++){
    const i=4*(v*size+u), h=result[i], old=relief[i];
    assert.ok(Math.abs(barkFurrow(u,v,size)-barkFurrow(u+size,v,size))<1e-10);
    assert.ok(Math.abs(barkFurrow(u,v,size)-barkFurrow(u,v+size,size))<1e-10);
    assert.ok(h<=old && old-h<=14);
    assert.equal(result[i+1],h);assert.equal(result[i+2],h);assert.equal(result[i+3],255);
    if(old<=100){assert.equal(h,old);protectedCores++;}
    if(h!==old)changed++;
  }
  assert.ok(changed>size*size/3 && protectedCores>0);
});

test('the live wood bump and albedo use the same coarse relief, not a second random field',()=>{
  const wood={name:'Yoshino cherry trunks, roots and branches',material:{},geometry:{attributes:{uv:{}}}};
  const T={NoColorSpace:'',SRGBColorSpace:'srgb'};
  const factory=(_T,size,pixels)=>({size,pixels});
  assert.equal(applyQuadBarkDetail(T,{children:[wood]},factory,rng),true);
  const expected=barkMacroRelief(barkReliefPixels(rng(40491)));
  assert.deepEqual(wood.material.bumpMap.pixels,barkSurfacePixels(expected));
  assert.deepEqual(wood.material.map.pixels,barkColorPixels(expected));
});

test('packed bark retains red bump height and adds restrained green roughness', () => {
  const relief = barkMacroRelief(barkReliefPixels(rng(40491))), before=relief.slice();
  const packed = barkSurfacePixels(relief);
  assert.deepEqual(relief,before);
  let ridges=0, cracks=0;
  for(let i=0;i<relief.length;i+=4){
    assert.equal(packed[i],relief[i]);
    assert.equal(packed[i+2],relief[i+2]);
    assert.equal(packed[i+3],255);
    assert.ok(packed[i+1]>=232 && packed[i+1]<=255);
    if(relief[i]<=100){assert.equal(packed[i+1],255);cracks++;}
    if(relief[i]>=124){assert.ok(packed[i+1]<=240);ridges++;}
  }
  assert.ok(ridges>0 && cracks>0);
});

test('live material shares the packed texture and preserves an authored roughness map',()=>{
  const T={NoColorSpace:'',SRGBColorSpace:'srgb'};
  const factory=(_T,size,pixels)=>({size,pixels});
  const make=material=>({name:'Yoshino cherry trunks, roots and branches',material,geometry:{attributes:{uv:{}}}});
  const wood=make({roughness:1});
  assert.equal(applyQuadBarkDetail(T,{children:[wood]},factory,rng),true);
  assert.equal(wood.material.roughnessMap,wood.material.bumpMap);
  assert.equal(wood.material.roughness,1);
  assert.equal(wood.material.roughnessMap.colorSpace,T.NoColorSpace);
  const authored={authored:true};
  const other=make({roughnessMap:authored});
  assert.equal(applyQuadBarkDetail(T,{children:[other]},factory,rng),true);
  assert.equal(other.material.roughnessMap,authored);
});
