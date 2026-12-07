import assert from 'node:assert/strict';
import {slateTileTint} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';
let changed=0, min=255, max=0;
for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const along=(x+Math.floor(y/32)*32)%64,course=y%32;
  const coverage=1-Math.min(1,Math.min(along,64-along)/2,course/2);
  const old=Math.round(255-24*coverage),value=slateTileTint(x,y);
  assert(Number.isInteger(value)&&value>=231&&value<=255);
  assert(value<=old&&old-value<=6);
  assert.equal(value,slateTileTint(x+64,y-64));
  if(coverage===1)assert.equal(value,old);
  if(value!==old)changed++;
  min=Math.min(min,value);max=Math.max(max,value);
}
assert.equal(changed,3794);assert.equal(min,231);assert.equal(max,255);
console.log('Slate mineral tint: periodic, bounded, unchanged seam centers (CPU only)');
