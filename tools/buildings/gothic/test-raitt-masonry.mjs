import assert from 'node:assert/strict';
import {raittMasonryDetails} from '../../../assets/buildings/gothic/raitt-masonry.mjs';
const spans=[[Math.hypot(41.68-25.9,-291.9+307.79),3,true],[Math.hypot(85.86-41.68,-335.21+291.9),10,false]];
let total=0;
for(const [length,count,portal] of spans){
 const rows=raittMasonryDetails(length,count,portal), panels=rows.filter(r=>r.role==='parapet-panel'), frames=rows.filter(r=>r.role==='parapet-frame'), quoins=rows.filter(r=>r.role==='quoin');
 assert.equal(quoins.length,32);assert.equal(panels.length,(count-Number(portal))*3);assert.equal(frames.length,panels.length*4);
 assert.ok(rows.every(r=>[r.t,r.y,r.w,r.h,r.d,r.out].every(Number.isFinite)&&r.w>0&&r.h>0&&r.d>0&&r.t-r.w/2>0&&r.t+r.w/2<length&&r.y-r.h/2>2.8&&r.y+r.h/2<15.8));
 assert.ok(quoins.every(r=>r.out+r.d/2>.28));
 assert.ok(frames.every(r=>r.out-r.d/2<.235&&r.out+r.d/2>.235));
 assert.equal(new Set(rows.map(r=>JSON.stringify(r))).size,rows.length);
 if(portal)assert.ok(panels.every(r=>Math.abs(r.t-length/2)-r.w/2>2.65));
 total+=rows.length;
}
assert.equal(total,244);
assert.throws(()=>raittMasonryDetails(0,3));
assert.throws(()=>raittMasonryDetails(12,0));
assert.throws(()=>raittMasonryDetails(9,3));
console.log('Raitt masonry checks passed:',total,'instances (64 quoins, 36 panels, 144 frame strips)');
