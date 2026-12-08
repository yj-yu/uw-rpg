import assert from 'node:assert/strict';
import {ridgeCapSurfaceSample,ridgeJointSample} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';

let checks=0,changed=0,min=Infinity,max=-Infinity;
const check=(v,message)=>{checks++;assert(v,message);};
for(let y=0;y<16;y++)for(let x=0;x<32;x++){
  const [h,r]=ridgeCapSurfaceSample(x,y),[base,,rough]=ridgeJointSample(x);
  check(Number.isInteger(h)&&h>=0&&h<=255&&Number.isInteger(r)&&r>=0&&r<=255,'byte range');
  check(JSON.stringify(ridgeCapSurfaceSample(x+32,y))===JSON.stringify([h,r]),'periodic U');
  check(Math.abs(h-base)<=8&&r>=rough&&r<=rough+4,'bounded cleavage');
  if(Math.min(x,32-x)<=3||y===0||y===15)check(h===base&&r===rough,'joint and clamp edges unchanged');
  if(h!==base)changed++;
  min=Math.min(min,h-base);max=Math.max(max,h-base);
}
check(changed>150,'non-flat face');
for(let x=0;x<32;x++){
  check(JSON.stringify(ridgeCapSurfaceSample(x,-1))===JSON.stringify(ridgeCapSurfaceSample(x,0)),'lower clamp');
  check(JSON.stringify(ridgeCapSurfaceSample(x,16))===JSON.stringify(ridgeCapSurfaceSample(x,15)),'upper clamp');
}
console.log({checks,changed,min,max});
