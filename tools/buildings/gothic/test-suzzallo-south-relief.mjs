import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {planSuzzalloSouthRelief,createSuzzalloSouthRelief} from '../../../assets/buildings/gothic/suzzallo-south-relief.mjs';
import {createSuzzalloLOD} from '../../../assets/buildings/gothic/suzzallo-lod.mjs';
const b=JSON.parse(readFileSync(new URL('./suzzallo-fixture.json',import.meta.url)));

// Check the actual Float32 triangle edges across materials, not merely ray
// intersections exactly on a triangle boundary (which may be ambiguous).
function checkRoofSeams(roof){
 const edges=new Map();
 for(const mesh of roof.children){
  const g=mesh.geometry,p=g.attributes.position,idx=g.index;
  const v=i=>[p.getX(i),p.getY(i),p.getZ(i)];
  const n=idx?idx.count:p.count;
  for(let i=0;i<n;i+=3){
   const tri=[0,1,2].map(j=>v(idx?idx.getX(i+j):i+j));
   for(let j=0;j<3;j++){
    const a=tri[j],b=tri[(j+1)%3],ka=a.join(','),kb=b.join(',');
    assert.notEqual(ka,kb);
    const key=[ka,kb].sort().join('|'),e=edges.get(key)||{count:0,balance:0,bottom:a[1]===20.5&&b[1]===20.5};
    e.count++;e.balance+=ka<kb?1:-1;edges.set(key,e);
   }
  }
 }
 for(const e of edges.values()){
  if(e.count===1)assert(e.bottom,'unmatched non-eave edge');
  else {assert.equal(e.count,2);assert.equal(e.balance,0);}
 }
}

for(const [detail,count,batches] of [['high',323,6],['low',197,3]]){
 const p=planSuzzalloSouthRelief(b,detail);
 assert(p&&p.L>39&&p.L<41&&p.normal[1]>0);
 assert.deepEqual(planSuzzalloSouthRelief({...b,points:b.points.slice().reverse()},detail),p);
 assert.equal(p.rows.length,count);
 assert.equal(p.rows.filter(r=>r.role==='glazing').length,21);
 assert.equal(p.rows.filter(r=>r.role==='cornice').length,3);
 assert.equal(p.rows.filter(r=>r.role==='pier-base').length,8);
 assert.equal(p.rows.filter(r=>r.role==='pier-neck').length,8);
 const bases=p.rows.filter(r=>r.role==='finial-base'),tips=p.rows.filter(r=>r.role==='finial-tip');
 assert.equal(bases.length,8);assert.equal(tips.length,8);
 for(let i=0;i<8;i++){
   assert.equal(bases[i].t,tips[i].t);
   const chain=['finial-base','finial-shoulder','finial-shaft','finial-tip'].map(role=>p.rows.filter(r=>r.role===role)[i]);
   for(let j=1;j<chain.length;j++){
     const a=chain[j-1],c=chain[j];
     assert.equal(a.t,c.t);
     assert(Math.abs(a.y+a.h/2-(c.y-c.h/2))<1e-9);
     assert(c.w<=a.w&&c.d<=a.d);
   }
   assert.equal(tips[i].kind,'pinnacle');
 }
 const model=createSuzzalloSouthRelief(T,b,detail),bounds=new T.Box3().setFromObject(model);
 assert(bounds.min.y>0&&Math.abs(bounds.max.y-24.7)<1e-5);
 const roof=model.getObjectByName('Suzzallo Grant Lane inset gabled roof');
 assert(roof?.children.length===2);
 checkRoofSeams(roof);
 const gable=roof.getObjectByName('South wing brick gables').geometry;
 assert.equal(gable.attributes.position.count,detail==='high'?44:6);
 assert.equal(gable.index?.count??gable.attributes.position.count,detail==='high'?126:6);
 for(let i=0;i<gable.attributes.normal.count;i++){
   const n=new T.Vector3().fromBufferAttribute(gable.attributes.normal,i);
   assert(Math.abs(n.length()-1)<1e-5&&Math.abs(n.y)<1e-4);
 }
 const slope=roof.getObjectByName('South wing slate slopes'),geo=slope.geometry;
 assert.equal(geo.index.count/3,detail==='high'?1000:4);
 for(let i=0;i<geo.attributes.normal.count;i++)assert(geo.attributes.normal.getY(i)>0);
 model.updateMatrixWorld(true);
 const [nx,nz]=p.normal,[a,c]=p.edge,ux=(c[0]-a[0])/p.L,uz=(c[1]-a[1])/p.L;
 const hit=(t,y)=>new T.Raycaster(new T.Vector3(a[0]+ux*t+nx*2,y,a[1]+uz*t+nz*2),new T.Vector3(-nx,0,-nz)).intersectObject(model,true)[0];
 for(const g of p.rows.filter(x=>x.role==='glazing')){
   const frames=p.rows.filter(x=>x.role.startsWith('surround-')&&Math.abs(x.t-g.t)<g.w/2+.1&&Math.abs(x.y-g.y)<g.h/2+.1);
   assert.equal(frames.length,4);
   assert(frames.every(f=>f.out+f.d/2>g.out+g.d/2));
   const glass=hit(g.t+g.w/8,g.y+g.h/8);
   assert.equal(glass?.object.name,'South relief box glass');
   assert(Math.abs(glass.distance-(2-(g.out+g.d/2)))<1e-5);
   const stone=hit(g.t+g.w/2+.06,g.y+g.h/8);
   assert.equal(stone?.object.name,detail==='high'?'South relief surround stone':'South relief box stone');
   assert(Math.abs(stone.distance-1.74)<1e-5);
   const mullion=p.rows.find(x=>x.role==='mullion'&&x.t===g.t&&x.y===g.y);
   assert(mullion&&mullion.kind===(detail==='high'?'surround':'box'));
   const mullionFace=hit(g.t,g.y+g.h/8);
   assert.equal(mullionFace?.object.name,detail==='high'?'South relief surround stone':'South relief box stone');
   assert(Math.abs(mullionFace.distance-(2-mullion.out-mullion.d/2))<1e-5);
   const mullionEdge=hit(g.t+mullion.w*.45,g.y+g.h/8);
   const mullionProfile=detail==='high'?.28+(.5-.45)*(.5-.28)/(.5-.35):.5;
   assert.equal(mullionEdge?.object.name,mullionFace.object.name);
   assert(Math.abs(mullionEdge.distance-(2-mullion.out-mullion.d*mullionProfile))<1e-5);
   if(detail==='high'){
     const jamb=frames.find(f=>f.role==='surround-jamb'&&f.t>g.t);
     const bevel=hit(jamb.t+jamb.w*.45,g.y+g.h/8);
     assert.equal(bevel?.object.name,'South relief surround stone');
     const bevelFace=.28+(.5-.45)*(.5-.28)/(.5-.35);
     assert(Math.abs(bevel.distance-(2-jamb.out-jamb.d*bevelFace))<1e-5);
     const crossbar=frames.find(f=>f.role==='surround-crossbar'&&f.y>g.y);
     const head=hit(g.t+g.w/8,crossbar.y+crossbar.h*.45);
     assert.equal(head?.object.name,'South relief surround stone');
     assert(Math.abs(head.distance-(2-crossbar.out-crossbar.d*bevelFace))<1e-5);
     const v=p.rows.find(x=>x.role==='lead'&&Math.abs(x.t-g.t-g.w/4)<1e-6&&x.y===g.y);
     const h=p.rows.find(x=>x.role==='lead'&&x.t===g.t&&x.y===g.y);
     assert(v&&h&&Math.abs(v.out-h.out-.003)<1e-9);
     const crossing=hit(v.t,g.y);
     assert.equal(crossing?.object.name,'South relief box lead');
     assert(Math.abs(crossing.distance-(2-v.out-v.d/2))<1e-5);
   }
 }
 assert.equal(new T.Raycaster(new T.Vector3(-35,100,-75),new T.Vector3(0,-1,0)).intersectObject(roof,true).length,0);
 const sill=model.getObjectByName('South relief sill stone');
 if(detail==='high'){
   assert.equal(sill.count,21);
   const sp=sill.geometry.attributes.position,nn=sill.geometry.attributes.normal;
   let tops=0;
   for(let i=0;i<sp.count;i++)if(nn.getY(i)>.9){
     tops++;assert(nn.getZ(i)>0);
     assert(Math.abs(sp.getY(i)-(.5-.25*(sp.getZ(i)+.5)))<1e-7);
   }
   assert.equal(tops,4);
   const m=new T.Matrix4();
   for(let i=0;i<sill.count;i++){
     sill.getMatrixAt(i,m);
     const rear=new T.Vector3(0,.5,-.5).applyMatrix4(m),front=new T.Vector3(0,.25,.5).applyMatrix4(m);
     assert(Math.abs(rear.y-front.y-.045)<1e-5);
     assert(Math.abs((front.x-rear.x)*nx+(front.z-rear.z)*nz-.32)<1e-5);
   }
 }else assert(!sill);
 assert.equal(model.children.length,batches+1);
 for(const mesh of model.children.filter(c=>c.isInstancedMesh)){
   const rows=p.rows.filter(r=>mesh.name==='South relief '+r.kind+' '+r.mat);
   const matrix=new T.Matrix4(),pos=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3();
   assert.equal(mesh.count,rows.length);
   rows.forEach((r,i)=>{
     mesh.getMatrixAt(i,matrix);matrix.decompose(pos,q,scale);
     assert(pos.distanceTo(new T.Vector3(r.x,r.y,r.z))<1e-5);
     const cross=r.kind==='surround'&&r.role==='surround-crossbar';
     assert(scale.distanceTo(new T.Vector3(cross?r.h:r.w,cross?r.w:r.h,r.d))<1e-5);
     const rotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),r.angle);
     if(cross)rotation.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI/2));
     assert(q.angleTo(rotation)<.001);
     assert(r.t-r.w/2>=0&&r.t+r.w/2<=p.L);
     assert(r.out+r.d/2<=.4);
   });
 }
}
assert.equal(planSuzzalloSouthRelief({...b,id:222831554}),null);
assert.equal(planSuzzalloSouthRelief({...b,holes:[]}),null);
const root=createSuzzalloLOD(T,b,{baseHeight:5,terrainHeightAt:()=>5});
const camera=new T.PerspectiveCamera();
for(const [d,index] of [[20,0],[100,1],[90,1],[80,0]]){
 camera.position.copy(root.position).x+=d;camera.updateMatrixWorld(true);root.update(camera);
 assert.equal(root.getCurrentLevel(),index);
 assert(root.levels[index].object.visible&&!root.levels[1-index].object.visible);
 assert(root.levels[index].object.getObjectByName('Suzzallo Grant Lane relief'));
}
console.log('Grant Lane relief geometry and LOD checks passed');
