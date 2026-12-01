import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {suzzalloPlan,createSuzzallo} from '../../../assets/buildings/gothic/suzzallo.mjs';
const b=JSON.parse(readFileSync(new URL('./suzzallo-fixture.json',import.meta.url)));
const p=suzzalloPlan(b);
assert(p);assert.equal(p.upperBays,11);assert.equal(p.doorBays,3);
assert(p.L>65&&p.L<67);assert.equal(p.holes.length,1);
assert.equal(p.ornaments.length,103);
assert.equal(p.ornaments.filter(r=>r.kind==='pinnacle').length,38);
const slopes=p.ornaments.filter(r=>r.roll!==0);
assert.equal(slopes.length,12);
for(let i=0;i<12;i+=4){assert.equal(slopes[i].roll,-slopes[i+2].roll);assert.equal(slopes[i].y,slopes[i+2].y);}
for(const r of p.ornaments){
  assert([r.d,r.roll,r.t].every(Number.isFinite));assert(r.d>0);
  assert(r.t>=0&&r.t<=p.L);assert(r.y-r.h/2>=0&&r.y+r.h/2<p.roof.ridge);
  const [x,z]=p.at(r.t);
  assert(Math.hypot(r.x-x,r.z-z)+r.d/2<.63);
}
assert.equal(p.rows.length,789);assert.equal(p.arches.length,44);
const tracery=p.rows.filter(r=>r.roll!==undefined&&!p.ornaments.includes(r));
assert.equal(tracery.length,583);
assert.equal(tracery.filter(r=>r.mat==='lead').length,121);
for(const r of tracery){
  assert([r.roll,r.d].every(Number.isFinite));
  assert(r.y>=8&&r.y<=18.97);
  assert(r.w>0&&r.h>0&&r.d>0);
}
for(const r of [...p.rows,...p.arches]){assert([r.x,r.y,r.z,r.angle,r.w,r.h].every(Number.isFinite));assert(r.w>0&&r.h>0);}
assert.equal(suzzalloPlan({...b,id:222831554}),null);
assert.equal(suzzalloPlan({...b,holes:[]}),null);
assert.equal(suzzalloPlan({...b,points:b.points.map(([x,z])=>[x+10,z])}),null);
assert(suzzalloPlan({...b,points:b.points.slice().reverse()}));
assert(suzzalloPlan({...b,holes:b.holes.map(h=>h.slice().reverse())}));
console.log('Plan:',p.L.toFixed(2),'m facade;',p.rows.length,'boxes;',p.arches.length,'arches');
if(process.argv.includes('--three')){
  const T=await import('three');
  const model=createSuzzallo(T,b);
  const box=new T.Box3().setFromObject(model);
  assert(!box.isEmpty());assert(Math.abs(box.min.y)<.001);assert(Math.abs(box.max.y-26.3)<.001);
  assert(model.children.length<50);
  const tapered=model.children.filter(m=>m.name.startsWith('pinnacle:'));
  assert.equal(tapered.reduce((sum,m)=>sum+m.count,0),38);
  assert(tapered.every(m=>m.geometry.attributes.position.count>0));
  model.updateMatrixWorld(true);
  const core=model.children.find(m=>m.name==='OSM outer shell and open courtyard');
  const ray=(x,z)=>new T.Raycaster(new T.Vector3(x,100,z),new T.Vector3(0,-1,0)).intersectObject(core).length;
  assert(ray(-55,-67)>0);assert.equal(ray(-35,-75),0);
  console.log('Three.js bounds, courtyard roof ray and draw-call budget passed',model.children.length);
}
