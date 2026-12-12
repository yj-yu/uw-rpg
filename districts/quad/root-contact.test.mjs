import assert from 'node:assert/strict';
import {buriedBranchStart} from './root-contact.mjs';

const flat=()=>10;
assert(Math.abs(buriedBranchStart(flat,0,0,.12)-(10-.12*1.06-.02))<1e-10);
for(const [sx,sz] of [[.2,0],[-.2,0],[0,.3],[0,-.3],[.2,.3]]){
 const h=(x,z)=>10+sx*x+sz*z;
 const r=.12,cap=r*1.06,base=buriedBranchStart(h,2,3,r);
 // All sampled cap points remain below the local slope. This bounds the
 // rotated endpoint on the linear terrain fixtures without flattening it.
 for(let i=0;i<64;i++){
  const a=i*Math.PI/32;
  assert(base+cap<h(2+cap*Math.cos(a),3+cap*Math.sin(a)));
 }
}
assert(Number.isNaN(buriedBranchStart((x,z)=>x<0?NaN:10,0,0,.12)));
assert(Number.isNaN(buriedBranchStart(flat,0,0,0)));
assert(Number.isNaN(buriedBranchStart(()=>NaN,0,0,.12)));

// A piecewise-linear trough (a possible terrain triangle seam) crosses the
// root cap interior. Center and circumference alone miss the lowest point.
const radius=.4,cap=radius*1.06;
const trough=(x,z)=>10+Math.min(.12,Math.abs(x-cap*.5));
const base=buriedBranchStart(trough,0,0,radius);
assert.ok(base+cap<=trough(cap*.5,0)-.019);
// Missing interior DEM samples must not produce a seemingly valid base.
assert.ok(Number.isNaN(buriedBranchStart((x,z)=>Math.abs(x-cap*.5)<1e-10&&Math.abs(z)<1e-10?NaN:10,0,0,radius)));
console.log('Quad root contact: flat ground, five slopes (320 samples), three invalid inputs, interior trough and missing sample passed');
