import assert from 'node:assert/strict';
import {gableDiffuseByte,gableBrickShade,gableMortarCoverage} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';

// Reference IEC 61966-2-1 inverse transfer. Compare in linear light, not bytes.
const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const brick=[0x98,0x6c,0x51].map(v=>linear(v/255));
const mortar=[0xb7,0xa5,0x8e].map(v=>linear(v/255));
for(let i=0;i<256;i++)assert.equal(gableDiffuseByte(linear(i/255)),i);
assert.equal(gableDiffuseByte(-1),0);
assert.equal(gableDiffuseByte(2),255);
let previous=0,encoded=0,n=0,oldMax=0,newMax=0;
for(let y=0;y<64;y++)for(let x=0;x<128;x++){
 const coverage=gableMortarCoverage(x,y),s=gableBrickShade(x,y),shade=s===1?.91:s;
 for(let k=0;k<3;k++){
  const v=brick[k]*shade*(1-coverage)+mortar[k]*coverage;
  const byte=gableDiffuseByte(v);
  assert(Number.isInteger(byte)&&byte>=0&&byte<=255);
  const oldError=Math.abs(Math.round(v*255)/255-v),newError=Math.abs(linear(byte/255)-v);
  previous+=oldError**2;encoded+=newError**2;n++;
  oldMax=Math.max(oldMax,oldError);newMax=Math.max(newMax,newError);
 }
}
assert.equal(n,24576);
// Compare aggregate error for this exact authored atlas, not a universal
// claim that sRGB quantization beats linear bytes for every bright sample.
assert(encoded<previous*.75);
console.log({samples:n,linearRMSE:Math.sqrt(previous/n),srgbRMSE:Math.sqrt(encoded/n),oldMax,newMax});
