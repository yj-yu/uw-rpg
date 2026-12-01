import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {suzzalloPlan,createSuzzallo} from '../../../assets/buildings/gothic/suzzallo.mjs';
const b=JSON.parse(readFileSync(new URL('./suzzallo-fixture.json',import.meta.url)));
const p=suzzalloPlan(b);
assert(p);assert.equal(p.upperBays,11);assert.equal(p.doorBays,3);
assert(p.L>65&&p.L<67);assert.equal(p.holes.length,1);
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
  model.updateMatrixWorld(true);
  const core=model.children.find(m=>m.name==='OSM outer shell and open courtyard');
  const ray=(x,z)=>new T.Raycaster(new T.Vector3(x,100,z),new T.Vector3(0,-1,0)).intersectObject(core).length;
  assert(ray(-55,-67)>0);assert.equal(ray(-35,-75),0);
  console.log('Three.js bounds, courtyard roof ray and draw-call budget passed',model.children.length);
}
