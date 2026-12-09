import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {posePetal,petalGroveVisible} from './petal-pose.mjs';
import {triangleHeight} from '../../systems/terrain.js';

const world=JSON.parse(readFileSync(new URL('../../data/world.json',import.meta.url),'utf8'));
const dem=JSON.parse(readFileSync(new URL('../../data/terrain.json',import.meta.url),'utf8'));
const trees=world.trees.filter(node=>{
  const [x,z]=node.point??[];
  const u=(x+16-z-207)*Math.SQRT1_2,v=(x+16+z+207)*Math.SQRT1_2;
  return u>17&&u<160&&v>-7&&v<50&&/yoshino|yedoensis/i.test([node.tags?.species,node.tags?.['species:en']].filter(Boolean).join(' '));
});
const height=(x,z)=>triangleHeight(dem.grid,dem.grid.heights,x,z);
function pose(row,age,h=height){
  const o={};
  for(const key of ['position','rotation','scale'])o[key]={set:(...v)=>{o[key].value=v;}};
  posePetal(row,age,h,o);
  return Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v.value]));
}
test('mapped grove poses preserve centimeter-scale depth and DEM clearance',()=>{
  assert(trees.length>1);
  assert.equal(dem.grid.verticalDatum,'NAVD88');
  for(const {point:[x,z]} of trees)for(let i=0;i<400;i++){
    const row={x,z,phase:.29,speed:.097,angle:1.2,reach:3.6,size:.062};
    const age=i*.037,p=pose(row,age),fall=(row.phase+age*row.speed)%1;
    const [px,py,pz]=p.position;
    assert(Math.abs(py-height(px,pz)-.13-row.reach*(1-fall))<1e-9);
    assert(p.scale.every(s=>s===p.scale[0]&&s>=0&&s<=row.size));
    assert(.28*p.scale[2]<=.01736+1e-10);
  }
});
test('continuous clock across 600 seconds, and fade collapses all axes',()=>{
  const row={x:10,z:20,phase:.29,speed:.097,angle:1.2,reach:3.6,size:.045};
  const a=pose(row,599.999,()=>5),b=pose(row,600.001,()=>5);
  assert(Math.hypot(...a.position.map((v,i)=>v-b.position[i]))<.01);
  assert.deepEqual(pose({...row,phase:0},0,()=>5).scale,[0,0,0]);
});
test('visibility agrees with the nearest mapped tree in either OSM order',()=>{
  for(let x=-400;x<=400;x+=5)for(let z=-600;z<=100;z+=5){
    const view={x,z},expected=Math.min(...trees.map(t=>Math.hypot(x-t.point[0],z-t.point[1])))<220;
    assert.equal(petalGroveVisible(trees,view),expected);
    assert.equal(petalGroveVisible([...trees].reverse(),view),expected);
  }
  assert.equal(petalGroveVisible([], {x:0,z:0}),false);
});
