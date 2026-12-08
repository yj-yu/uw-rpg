import assert from 'node:assert/strict';
import {slateLapHeight} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';

let checks=0,changed=0,maxDelta=0,min=255,max=0;
const check=(v,msg)=>{checks++;assert(v,msg);};
for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const along=(x+Math.floor(y/32)*32)%64,course=y%32;
  const edge=Math.min(along,64-along);
  const old=Math.round(120+110*Math.min(1,edge/2)*Math.min(1,course/2)*
    (1-.35*Math.max(0,course-2)/29));
  const h=slateLapHeight(x,y),delta=Math.abs(h-old);
  check(Number.isInteger(h)&&h>=0&&h<=255,'byte range');
  check(h===slateLapHeight(x+64,y-64),'periodic atlas');
  check(delta<=6,'bounded cleft relief');
  if(Math.min(edge,course,32-course)<=2)check(h===old,'preserve seam and lap');
  if(delta)changed++;
  maxDelta=Math.max(maxDelta,delta);min=Math.min(min,h);max=Math.max(max,h);
}
check(changed>2000,'non-flat tile faces');
console.log({checks,changed,maxDelta,min,max});
