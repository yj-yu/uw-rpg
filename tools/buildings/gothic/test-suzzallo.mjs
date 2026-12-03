import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {suzzalloPlan,createSuzzallo,suzzalloDetailRows} from '../../../assets/buildings/gothic/suzzallo.mjs';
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
assert.equal(p.rows.length,1133-8+p.ashlar.length+p.lowerTracery.length+p.glazing.length);assert.equal(p.arches.length,44);
// Every glazing/door panel is matched to a hollow, projecting stone surround.
for(let i=0;i<p.arches.length;i+=2){
  const [frame,panel]=p.arches.slice(i,i+2),a=frame.aperture;
  assert.equal(frame.mat,'stone');assert(a);assert(!panel.aperture);
  assert.equal(a.w,panel.w);assert.equal(a.h,panel.h);
  assert(Math.abs(frame.y+a.y-panel.y)<1e-8);
  assert(frame.w>a.w&&a.y>0&&frame.h>a.y+a.h);
  const offset=Math.hypot(panel.x-frame.x,panel.z-frame.z);
  assert(offset>0&&offset+panel.depth<frame.depth);
  assert.equal(frame.angle,panel.angle);
}
assert.equal(p.arches.filter(r=>r.aperture).length,22);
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
assert.equal(p.towers.length,26);
for(const t of [2.1,p.L-2.1]){
  const rows=p.towers.filter(r=>r.tower===t);
  assert.equal(rows.length,13);
  assert.equal(rows.filter(r=>r.role==='pier').length,4);
  assert.equal(rows.filter(r=>r.role==='lintel').length,4);
  assert.equal(rows.filter(r=>r.kind==='pinnacle').length,1);
  for(const r of rows){
    assert([r.x,r.y,r.z,r.w,r.h,r.d,r.angle].every(Number.isFinite));
    assert(r.w>0&&r.h>0&&r.d>0);
    assert(r.y-r.h/2>=p.roof.eave-1e-8&&r.y+r.h/2<=27.05+1e-8);
  }
  const [x,z]=p.at(t,-1.7);
  const piers=rows.filter(r=>r.role==='pier');
  assert(piers.every(r=>Math.hypot(r.x-x,r.z-z)>.9));
}
assert.equal(suzzalloPlan({...b,points:b.points.slice().reverse()}).towers.length,26);
// Actual two-edge facing: shallow, staggered and behind all arch overlays.
assert.equal(p.ashlar.filter(r=>r.role==='mortar').length,2);
const anchors=[[-57.78,-62.76],[-51.95,-95.58],[-46.34,-127.68]];
for(let edge=0;edge<2;edge++){
  const a=anchors[edge], b=anchors[edge+1], len=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const ux=(b[0]-a[0])/len, uz=(b[1]-a[1])/len;
  for(let course=0;course<6;course++){
    const row=p.ashlar.filter(r=>r.edge===edge&&r.course===course);
    assert.equal(row.length,Math.ceil(len/1.65)+(course%2));
    assert(row[0].left<.02&&row.at(-1).right>len-.02);
    for(let i=0;i<row.length;i++){
      const r=row[i], t=(r.left+r.right)/2;
      assert(Math.abs(r.x-a[0]-ux*t-uz*.021)<1e-8);
      assert(Math.abs(r.z-a[1]-uz*t+ux*.021)<1e-8);
      assert(r.w>0&&r.h>0&&r.d>0&&r.y-r.h/2>=1.18&&r.y+r.h/2<=7.01);
      assert(.021+r.d/2<.05);
      if(i)assert(Math.abs(r.left-row[i-1].right-.018)<1e-8);
    }
  }
}
assert.equal(suzzalloPlan({...b,points:b.points.slice().reverse()}).ashlar.length,p.ashlar.length);
// Eight non-entrance lower bays, paired pointed lights and open ornamental heads.
assert.equal(p.lowerTracery.length,392);
for(const i of [0,1,2,3,7,8,9,10]){
  const rows=p.lowerTracery.filter(r=>r.bay===i),t=(i+.5)*p.L/11;
  assert.equal(rows.length,49);
  assert.equal(rows.filter(r=>r.role==='lancet').length,20);
  assert.equal(rows.filter(r=>r.role==='jamb').length,4);
  assert.equal(rows.filter(r=>r.role==='rosette').length,16);
  assert.equal(rows.filter(r=>r.role==='came').length,8);
  for(const r of rows){
    assert([r.x,r.y,r.z,r.w,r.h,r.d,r.angle,r.roll].every(Number.isFinite));
    assert(r.w>0&&r.h>0&&r.d>0&&Math.abs(r.t-t)<1.325);
    const [x,z]=p.at(r.t);
    assert(Math.hypot(x-r.x,z-r.z)+r.d/2<.34);
    const halfY=(Math.abs(Math.sin(r.roll))*r.w+Math.abs(Math.cos(r.roll))*r.h)/2;
    assert(r.y-halfY>=1.3&&r.y+halfY<6.15);
  }
}
assert.equal(suzzalloPlan({...b,points:b.points.slice().reverse()}).lowerTracery.length,392);
const tracery=p.rows.filter(r=>r.roll!==undefined&&!p.ornaments.includes(r)&&!p.roofline.includes(r)&&!p.portals.includes(r)&&!p.towers.includes(r)&&!p.lowerTracery.includes(r));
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
assert.equal(p.glazing.length,66);
for(let i=0;i<11;i++){
  const panes=p.glazing.filter(r=>r.bay===i),center=(i+.5)*p.L/11;
  assert.equal(panes.length,6);
  for(const r of panes){
    assert(Math.abs(r.t-center)+r.w/2<3.65/2);
    assert(r.y-r.h/2>8&&r.y+r.h/2<8+10.97*.62);
    const [x,z]=p.at(r.t);
    assert(Math.abs(Math.hypot(r.x-x,r.z-z)-.249)<1e-8);
  }
}
const farRows=suzzalloDetailRows(p,'low');
assert(!farRows.some(r=>r.role==='colored-pane'));
assert(farRows.length<p.rows.length*.4);
assert.equal(farRows.filter(r=>r.role==='mullion').length,30);
assert.equal(farRows.filter(r=>r.role==='ashlar').length,0);
assert.equal(suzzalloDetailRows(p,'high'),p.rows);
console.log('Plan:',p.L.toFixed(2),'m facade;',p.rows.length,'boxes;',p.arches.length,'arches');
if(process.argv.includes('--three')){
  const T=await import('three');
  const model=createSuzzallo(T,b);
  const box=new T.Box3().setFromObject(model);
  assert(!box.isEmpty());assert(Math.abs(box.min.y)<.001);assert(Math.abs(box.max.y-27.05)<.001);
  assert(model.children.length<50);
  const tapered=model.children.filter(m=>m.name.startsWith('pinnacle:'));
  assert.equal(tapered.reduce((sum,m)=>sum+m.count,0),40);
  assert(tapered.every(m=>m.geometry.attributes.position.count>0));
  // Geometry-local rays verify the stone meshes have true apertures, not dark overlays.
  for(const m of model.children.filter(m=>m.name.startsWith('arch:stone:'))){
    const [w,h,depth,aw,ah,ay]=m.name.split(':').slice(2).map(Number);
    const proxy=new T.Mesh(m.geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));
    proxy.updateMatrixWorld(true);
    const ray=(x,y)=>new T.Raycaster(new T.Vector3(x,y,depth+1),new T.Vector3(0,0,-1)).intersectObject(proxy).length;
    assert.equal(ray(0,ay+ah*.4),0);
    assert(ray((w+aw)/4,ay+ah*.4)>0);
    proxy.material.dispose();
  }
  model.updateMatrixWorld(true);
  const core=model.children.find(m=>m.name==='OSM outer shell and open courtyard');
  const ray=(x,z)=>new T.Raycaster(new T.Vector3(x,100,z),new T.Vector3(0,-1,0)).intersectObject(core).length;
  assert(ray(-55,-67)>0);assert.equal(ray(-35,-75),0);

  // Both detail levels use the same building, shell, hollow surrounds and height.
  const low=createSuzzallo(T,b,{detail:'low'});low.updateMatrixWorld(true);
  const lowBox=new T.Box3().setFromObject(low);
  assert(Math.abs(lowBox.min.y)<.001&&Math.abs(lowBox.max.y-27.05)<.001);
  assert.equal(low.userData.osmId,model.userData.osmId);
  assert.equal(low.children.filter(m=>m.name.startsWith('arch:')).reduce((n,m)=>n+m.count,0),44);
  const lowCore=low.children.find(m=>m.name==='OSM outer shell and open courtyard');
  const lowRay=(x,z)=>new T.Raycaster(new T.Vector3(x,100,z),new T.Vector3(0,-1,0)).intersectObject(lowCore).length;
  assert(lowRay(-55,-67)>0);assert.equal(lowRay(-35,-75),0);
  const {createSuzzalloAsset,inspectSuzzalloGLB}=await import('./export-suzzallo.mjs');
  for(const detail of ['high','low']){
    const asset=createSuzzalloAsset(T,b,detail);
    const bytes=readFileSync(new URL('../../../assets/buildings/gothic/suzzallo-'+detail+'.glb',import.meta.url));
    const result=inspectSuzzalloGLB(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
    assert.equal(result.count,asset.children.reduce((n,m)=>n+(m.isInstancedMesh?m.count:0),0));
    assert(result.json.nodes.some(n=>n.extras?.osmId===2955450&&n.extras?.detail===detail));
  }
  console.log('Three.js bounds, courtyard roof ray and draw-call budget passed',model.children.length);
}
