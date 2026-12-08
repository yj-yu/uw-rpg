import assert from 'node:assert/strict';
import {test} from 'node:test';
import {posePetal} from './petal-motion.mjs';

const row={x:10,z:20,phase:.29,speed:.097,angle:1.2,reach:3.6,size:.045};
function pose(age,height,r=row){
  const o={};
  for(const key of ['position','rotation','scale'])o[key]={set:(...v)=>{o[key].value=v;}};
  posePetal(r,age,height,o);
  return Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v.value]));
}
test('all drifted petal centers clear uphill and downhill DEM surfaces',()=>{
  for(const height of [(x,z)=>2*x-3*z,(x,z)=>-2*x+3*z,(x,z)=>Math.abs(x-10)*4+z]){
    for(let i=0;i<1000;i++){
      const age=i*.037, fall=(row.phase+age*row.speed)%1;
      const [x,y,z]=pose(age,height).position;
      assert(Math.abs(y-height(x,z)-.13-row.reach*(1-fall))<1e-10);
      assert(y-height(x,z)>=.13-1e-10);
    }
  }
});
test('flat ground retains the original drift and fade formulas',()=>{
  const age=12.34, fall=(row.phase+age*row.speed)%1, flutter=row.angle+fall*8+age*.81;
  const p=pose(age,()=>5);
  assert.deepEqual(p.position,[row.x+fall*1.12+Math.sin(flutter)*.31,5+.13+row.reach*(1-fall),row.z+Math.cos(flutter*.77)*.35-fall*.74]);
  assert.deepEqual(p.rotation,[flutter,flutter*.7,-flutter*.51,'YXZ']);
  const size=row.size*Math.min(1,fall*13,(1-fall)*15);
  assert.deepEqual(p.scale,[size,size,1]);
});
test('no discontinuity at the previous 600-second clock reset',()=>{
  const height=(x,z)=>.3*x-.2*z;
  const a=pose(599.999,height),b=pose(600.001,height);
  assert(Math.hypot(...a.position.map((v,i)=>v-b.position[i]))<.01);
  assert(Math.abs(a.scale[0]-b.scale[0])<.001);
});
