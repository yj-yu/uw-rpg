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
assert.equal(p.rows.length,1107);assert.equal(p.arches.length,44);
assert.equal(p.roofline.length,234);
assert.equal(p.roofline.filter(r=>r.role==='parapet').length,135);
assert.equal(p.roofline.filter(r=>r.role==='ridge').length,99);
for(const r of p.roofline){
  assert([r.t,r.roll,r.d].every(Number.isFinite));
  assert(r.t>=0&&r.t<=p.L&&r.w>0&&r.h>0&&r.d>0);
  const out=r.role==='ridge'?-(p.roof.near+p.roof.far)/2:.035;
  const [x,z]=p.at(r.t,out);
  assert(Math.hypot(x-r.x,z-r.z)<1e-8);
  const halfY=(Math.abs(Math.sin(r.roll))*r.w+Math.abs(Math.cos(r.roll))*r.h)/2;
  const base=r.role==='ridge'?p.roof.ridge:p.roof.eave;
  const height=r.role==='ridge'?.48:.88;
  assert(r.y-halfY>=base-.04&&r.y+halfY<=base+height+.04);
}
assert.equal(p.portals.length,90);
for(const i of [4,5,6]){
  const a=p.portals.filter(r=>r.portal===i);
  assert.equal(a.length,30);
  assert.equal(a.filter(r=>r.role==='leaf').length,2);
  assert.equal(a.filter(r=>r.role==='pointed-head').length,16);
  assert.equal(a.filter(r=>r.role==='handle').length,2);
  const center=(i+.5)*p.L/11;
  for(const r of a){
    assert([r.x,r.y,r.z,r.w,r.h,r.d,r.roll,r.angle].every(Number.isFinite));
    assert(r.w>0&&r.h>0&&r.d>0&&Math.abs(r.t-center)<1.5);
    const [x,z]=p.at(r.t);
    assert(Math.hypot(r.x-x,r.z-z)+r.d/2<.5);
    const halfY=(Math.abs(Math.sin(r.roll))*r.w+Math.abs(Math.cos(r.roll))*r.h)/2;
    assert(r.y-halfY>=0&&r.y+halfY<4.7);
  }
}
const tracery=p.rows.filter(r=>r.roll!==undefined&&!p.ornaments.includes(r)&&!p.roofline.includes(r)&&!p.portals.includes(r));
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
  assert(!box.isEmpty());assert(Math.abs(box.min.y)<.001);assert(Math.abs(box.max.y-26.78)<.001);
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
