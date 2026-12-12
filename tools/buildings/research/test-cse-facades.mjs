import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {researchProfile,researchPlan,createResearchBuilding} from '../../../assets/buildings/research/cse-facades.mjs';
const world=JSON.parse(fs.readFileSync(new URL('../../../data/world.json',import.meta.url)));
const hits=world.buildings.filter(researchProfile);
assert.deepEqual(hits.map(b=>String(b.id)).sort(),['1256658649','1491155067','222825541','522343055']);
for(const b of hits){
 const before=JSON.stringify(b),p=researchPlan(b);

 // Gates opaque upper spandrels meet, rather than cover, the lower pane edge.
 if(p.profile.kind==='gates'){
  const spandrels=p.panels.filter(q=>q.gatesUpperSpandrel);
  const centers=p.panels.filter(q=>q.gatesUpperMullion||q.gatesPlainUpperMullion);
  assert.equal(spandrels.length,centers.length);
  assert(spandrels.length>0);
  const fh=p.h/p.profile.floors;
  for(const q of spandrels){
   const panes=p.panels.filter(a=>a.mat==='glass'&&!a.roofFixture&&a.edge===q.edge&&Math.abs(a.t-q.t)<1e-8&&Math.abs(a.w-q.w)<1e-8&&Math.abs(a.y-q.y-.45*fh)<1e-8);
   assert.equal(panes.length,1);
   const a=panes[0];
   assert(Math.abs(q.y+q.ht/2-(a.y-a.ht/2))<1e-8);
   assert(Math.abs(q.y-q.ht/2-(a.y-.56*fh))<1e-8);
   assert(Math.abs(q.ht-.22*fh)<1e-8);
   assert.equal(q.d,.12);
   assert(Math.abs((q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle))<1e-7);
   assert(Math.abs((q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle)-.015)<1e-7);
   const along=v=>(v.x-q.x)*Math.cos(q.angle)-(v.z-q.z)*Math.sin(q.angle);
   const normal=v=>(v.x-q.x)*Math.sin(q.angle)+(v.z-q.z)*Math.cos(q.angle);
   const faces=p.panels.filter(v=>v.gatesSpandrelFace&&v.edge===q.edge&&
    Math.abs(v.y-q.y)<1e-7&&Math.abs(along(v))<q.w/2).sort((u,v)=>along(u)-along(v));
   assert.equal(faces.length,2);
   const [left,right]=faces;
   const gap=along(right)-right.w/2-along(left)-left.w/2;
   const scale=q.y+q.ht/2<=p.splitY+1e-8?
    Math.hypot(p.lowerRing[(q.edge+1)%p.ring.length][0]-p.lowerRing[q.edge][0],p.lowerRing[(q.edge+1)%p.ring.length][1]-p.lowerRing[q.edge][1])/
    Math.hypot(p.ring[(q.edge+1)%p.ring.length][0]-p.ring[q.edge][0],p.ring[(q.edge+1)%p.ring.length][1]-p.ring[q.edge][1]):1;
   assert(Math.abs(gap-.018*scale)<1e-7);
   assert(Math.abs(along(left)-left.w/2+q.w/2)<1e-7);
   assert(Math.abs(along(right)+right.w/2-q.w/2)<1e-7);
   assert(Math.abs(along(left)+left.w/2+gap/2)<1e-7);
   for(const v of faces){
    assert.equal(v.mat,'black');assert.equal(v.angle,q.angle);
    assert.equal(v.y,q.y);assert.equal(v.ht,q.ht);assert.equal(v.d,.025);
    assert(Math.abs(normal(v)-v.d/2-q.d/2)<1e-7);
   }
  }
 }

 // Plain upper glazing has an uninterrupted perimeter frame. The central
 // profile stops at the rails rather than overlapping them or the spandrel.
 if(p.profile.kind==='gates'){
  const plain=p.panels.filter(q=>q.gatesPlainUpperMullion);
  assert(plain.length>0);
  assert.equal(p.panels.filter(q=>q.gatesPlainUpperFrame).length,plain.length*4);
  for(const q of plain){
   const panes=p.panels.filter(a=>a.mat==='glass'&&!a.roofFixture&&a.edge===q.edge&&Math.abs(a.t-q.t)<1e-8&&Math.abs(a.y-q.y)<1e-8);
   assert.equal(panes.length,1);
   const a=panes[0];
   const local=v=>(v.x-a.x)*Math.cos(a.angle)-(v.z-a.z)*Math.sin(a.angle);
   const frame=p.panels.filter(v=>v.gatesPlainUpperFrame&&v.edge===q.edge&&
    Math.abs(local(v))<=a.w/2+1e-7&&Math.abs(v.y-a.y)<=a.ht/2+1e-7);
   assert.equal(frame.length,4);
   const jambs=frame.filter(v=>v.gatesPlainUpperFrame==='jamb').sort((u,v)=>local(u)-local(v));
   const rails=frame.filter(v=>v.gatesPlainUpperFrame==='rail').sort((u,v)=>u.y-v.y);
   assert.equal(jambs.length,2);assert.equal(rails.length,2);
   for(const v of frame){
    assert.equal(v.mat,'black');assert.equal(v.d,q.d);assert.equal(v.angle,q.angle);
    assert(Math.abs((v.x-q.x)*Math.sin(a.angle)+(v.z-q.z)*Math.cos(a.angle))<1e-7);
   }
   for(const [i,v] of jambs.entries()){
    assert.equal(v.ht,a.ht);assert.equal(v.y,a.y);
    assert(Math.abs(local(v)+(i===0?-v.w/2:v.w/2)-(i===0?-a.w/2:a.w/2))<1e-7);
   }
   for(const v of rails){
    assert(Math.abs(local(v))<1e-7);
    assert(Math.abs(v.w+jambs[0].w+jambs[1].w-a.w)<1e-8);
   }
   assert(Math.abs(rails[0].y-rails[0].ht/2-(a.y-a.ht/2))<1e-8);
   assert(Math.abs(rails[1].y+rails[1].ht/2-(a.y+a.ht/2))<1e-8);
   assert(Math.abs(q.y-q.ht/2-(rails[0].y+rails[0].ht/2))<1e-8);
   assert(Math.abs(q.y+q.ht/2-(rails[1].y-rails[1].ht/2))<1e-8);
   assert(Math.abs((q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle))<1e-7);
   assert(Math.abs((q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle)-.055)<1e-7);
   const vents=p.panels.filter(v=>v.gatesPlainUpperVentRail&&v.edge===q.edge&&
    local(v)>0&&local(v)<a.w/2&&Math.abs(v.y-(a.y-a.ht*.28))<1e-7);
   assert(vents.length<=1);
   for(const v of vents){
    assert.equal(v.mat,'black');assert.equal(v.d,q.d);assert.equal(v.angle,q.angle);
    assert(Math.abs(local(v)-v.w/2-q.w/2)<1e-7);
    assert(Math.abs(local(v)+v.w/2-(a.w/2-jambs[1].w))<1e-7);
    assert(Math.abs((v.x-q.x)*Math.sin(a.angle)+(v.z-q.z)*Math.cos(a.angle))<1e-7);
    assert(v.y-v.ht/2>rails[0].y+rails[0].ht/2);
    assert(v.y+v.ht/2<rails[1].y-rails[1].ht/2);
   }
  }
  assert(p.panels.some(v=>v.gatesPlainUpperVentRail));
 }

 // Ordinary ground curtain-wall jambs and rails meet at the pane edges.
 // Center profiles fit between rails; entrances and east-base frames stay separate.
 if(p.profile.kind==='gates'){
  const plain=p.panels.filter(q=>q.gatesPlainGroundMullion);
  assert.equal(plain.length,89);
  for(const q of plain){
   const panes=p.panels.filter(a=>a.mat==='lobby'&&a.edge===q.edge&&Math.abs(a.t-q.t)<1e-8&&Math.abs(a.y-q.y)<1e-8);
   assert.equal(panes.length,1);
   const a=panes[0];
   const frame=p.panels.filter(v=>v.gatesPlainGroundFrame&&v.edge===q.edge&&Math.abs(v.t-q.t)<a.w+1&&Math.abs((v.x-a.x)*Math.cos(a.angle)-(v.z-a.z)*Math.sin(a.angle))<=a.w/2+1e-7&&Math.abs(v.y-a.y)<=a.ht/2+1e-7);
   assert.equal(frame.length,4);
   const rails=frame.filter(v=>v.gatesPlainGroundFrame==='rail').sort((u,v)=>u.y-v.y);
   const jambs=frame.filter(v=>v.gatesPlainGroundFrame==='jamb').sort((u,v)=>((u.x-v.x)*Math.cos(a.angle)-(u.z-v.z)*Math.sin(a.angle)));
   assert.equal(rails.length,2);assert.equal(jambs.length,2);
   assert(Math.abs(rails[0].y-rails[0].ht/2-(a.y-a.ht/2))<1e-8);
   assert(Math.abs(rails[1].y+rails[1].ht/2-(a.y+a.ht/2))<1e-8);
   assert(Math.abs(q.y-q.ht/2-(rails[0].y+rails[0].ht/2))<1e-8);
   assert(Math.abs(q.y+q.ht/2-(rails[1].y-rails[1].ht/2))<1e-8);
   for(const v of frame){
    assert.equal(v.mat,'black');assert.equal(v.d,q.d);
    assert(Math.abs((v.x-q.x)*Math.sin(a.angle)+(v.z-q.z)*Math.cos(a.angle))<1e-7);
    assert.equal(v.angle,q.angle);
   }
   for(const v of jambs){assert.equal(v.ht,a.ht);assert.equal(v.y,a.y);}
   for(const v of rails){assert(Math.abs(v.w+jambs[0].w+jambs[1].w-a.w)<1e-8);}
   for(const [i,v] of jambs.entries()){
    const u=(v.x-a.x)*Math.cos(a.angle)-(v.z-a.z)*Math.sin(a.angle);
    assert(Math.abs(u+(i===0?-v.w/2:v.w/2)-(i===0?-a.w/2:a.w/2))<1e-7);
   }
   assert(Math.abs((q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle))<1e-7);
   assert(Math.abs((q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle)-.055)<1e-7);
   const bars=p.panels.filter(v=>v.gatesPlainGroundTransom&&v.edge===q.edge&&
    Math.abs((v.x-a.x)*Math.cos(a.angle)-(v.z-a.z)*Math.sin(a.angle))<a.w/2&&
    Math.abs(v.y-(a.y-a.ht*.17))<1e-8).sort((u,v)=>
     (u.x-v.x)*Math.cos(a.angle)-(u.z-v.z)*Math.sin(a.angle));
   assert.equal(bars.length,2);
   const local=v=>(v.x-a.x)*Math.cos(a.angle)-(v.z-a.z)*Math.sin(a.angle);
   assert(Math.abs(local(bars[0])+bars[0].w/2+q.w/2)<1e-7);
   assert(Math.abs(local(bars[1])-bars[1].w/2-q.w/2)<1e-7);
   assert(Math.abs(local(bars[0])-bars[0].w/2-(local(jambs[0])+jambs[0].w/2))<1e-7);
   assert(Math.abs(local(bars[1])+bars[1].w/2-(local(jambs[1])-jambs[1].w/2))<1e-7);
   for(const v of bars){
    assert.equal(v.mat,'black');assert.equal(v.d,q.d);assert.equal(v.angle,q.angle);
    assert(Math.abs((v.x-q.x)*Math.sin(a.angle)+(v.z-q.z)*Math.cos(a.angle))<1e-7);
    assert(v.y-v.ht/2>=q.y-q.ht/2&&v.y+v.ht/2<=q.y+q.ht/2);
   }
  }
  assert.equal(p.panels.filter(v=>v.gatesPlainGroundTransom).length,178);
 }
 assert(p.panels.length>50);assert.equal(JSON.stringify(b),before);
 assert.deepEqual(researchPlan({...b,points:[...b.points].reverse()}),p);
 const rotated=[...p.ring.slice(1),p.ring[0],p.ring[1]];
 assert.deepEqual(researchPlan({...b,points:rotated}),p);
 if(p.profile.kind==='allen'){
  const coping=p.panels.filter(a=>a.allenRoofCoping);
  assert(coping.length>0&&coping.length%2===0);
  const shared=new Set(["140.3,172.41","143.78,166.61","173.94,177.56","175.1,174.75"]);
  for(const cap of coping.filter(a=>a.allenRoofCoping==='cap')){
   const base=coping.filter(a=>a.roofEdge===cap.roofEdge&&a.allenRoofCoping==='base');
   assert.equal(base.length,1);
   const q=base[0],a=p.ring[cap.roofEdge],b=p.ring[(cap.roofEdge+1)%p.ring.length];
   assert(!(shared.has(a.join(','))&&shared.has(b.join(','))));
   assert.equal(q.x,cap.x);assert.equal(q.z,cap.z);assert.equal(q.w,cap.w);assert.equal(q.angle,cap.angle);
   assert(Math.abs(q.y-q.ht/2-p.h)<1e-8);
   assert(Math.abs(q.y+q.ht/2-cap.y+cap.ht/2)<1e-8);
   assert(Math.abs(cap.y+cap.ht/2-p.h-.25)<1e-8);
   assert.equal(cap.d,.24);assert.equal(q.d,.16);
   assert(Math.abs(cap.w-Math.hypot(b[0]-a[0],b[1]-a[1])+.60)<1e-8);
   const ux=Math.cos(cap.angle),uz=-Math.sin(cap.angle),nx=Math.sin(cap.angle),nz=Math.cos(cap.angle);
   for(let k=0;k<=Math.ceil(cap.w/.20);k++)for(const v of [-.12,0,.12]){
    const u=-cap.w/2+cap.w*k/Math.ceil(cap.w/.20),x=cap.x+u*ux+v*nx,z=cap.z+u*uz+v*nz;
    let inside=false;
    for(let i=0,j=p.ring.length-1;i<p.ring.length;j=i++){
     const a=p.ring[j],b=p.ring[i];
     if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    }
    assert(inside);
   }
  }
  const pent=p.panels.filter(a=>a.allenPenthouse),core=pent.find(a=>a.allenPenthouse==='core'),cap=pent.find(a=>a.allenPenthouse==='cap');
  assert.equal(pent.length,147);assert(core&&cap);
  assert.equal(core.w,24);assert.equal(core.d,8);assert.equal(cap.w,24.24);assert.equal(cap.d,8.24);
  assert(Math.abs(core.y-core.ht/2-p.h)<1e-8);
  assert(Math.abs(cap.y+cap.ht/2-p.h-1.6)<1e-8);
  const under=pent.filter(q=>q.allenPenthouse.startsWith('capUnder'));
  const underCore=under.find(q=>q.allenPenthouse==='capUnderCore');
  assert.equal(under.length,5);assert(underCore);
  assert.equal(underCore.w,core.w);assert.equal(underCore.d,core.d);
  assert(Math.abs(underCore.y-underCore.ht/2-p.h-1.48)<1e-8);
  assert(Math.abs(underCore.y+underCore.ht/2-(cap.y-cap.ht/2))<1e-8);
  const pu=[Math.cos(core.angle),-Math.sin(core.angle)],pv=[Math.sin(core.angle),Math.cos(core.angle)];
  const flash=pent.filter(q=>q.allenPenthouse.startsWith('baseFlashing'));
  assert.equal(flash.length,4);
  assert.equal(flash.filter(q=>q.allenPenthouse==='baseFlashingLong').length,2);
  assert.equal(flash.filter(q=>q.allenPenthouse==='baseFlashingEnd').length,2);
  for(const q of flash){
   const u=(q.x-core.x)*pu[0]+(q.z-core.z)*pu[1],v=(q.x-core.x)*pv[0]+(q.z-core.z)*pv[1];
   assert.equal(q.mat,'shade');assert.equal(q.ht,.04);assert.equal(q.d,.036);
   assert(Math.abs(q.y-q.ht/2-p.h)<1e-8);
   if(q.allenPenthouse==='baseFlashingLong'){
    assert.equal(q.angle,core.angle);assert(Math.abs(q.w-core.w-.072)<1e-8);
    assert(Math.abs(u)<1e-8&&Math.abs(Math.abs(v)-4.018)<1e-8);
   }else{
    assert(Math.abs(q.angle-core.angle-Math.PI/2)<1e-8);assert.equal(q.w,core.d);
    assert(Math.abs(v)<1e-8&&Math.abs(Math.abs(u)-12.018)<1e-8);
   }
   for(const a of pent.filter(q=>q.allenPenthouse==='seam'))
    assert(q.y+q.ht/2<=a.y-a.ht/2+1e-8);
  }
  const covers=pent.filter(q=>q.allenPenthouse.startsWith('cornerCover'));
  assert.equal(covers.length,8);
  assert.equal(covers.filter(q=>q.allenPenthouse==='cornerCoverLong').length,4);
  assert.equal(covers.filter(q=>q.allenPenthouse==='cornerCoverEnd').length,4);
  const cornerBounds=q=>{
   const u=(q.x-core.x)*pu[0]+(q.z-core.z)*pu[1],v=(q.x-core.x)*pv[0]+(q.z-core.z)*pv[1];
   const end=Math.abs(q.angle-core.angle)>1;
   const a=(end?q.d:q.w)/2,b=(end?q.w:q.d)/2;
   return [u-a,u+a,v-b,v+b,q.y-q.ht/2,q.y+q.ht/2];
  };
  for(const q of under){
   const c=cornerBounds(q);
   assert(Math.abs(c[4]-p.h-1.48)<1e-8);
   assert(Math.abs(c[5]-(cap.y-cap.ht/2))<1e-8);
   assert(c[0]>=-12.12-1e-8&&c[1]<=12.12+1e-8&&c[2]>=-4.12-1e-8&&c[3]<=4.12+1e-8);
   if(q!==underCore)assert.equal(q.mat,'black');
   for(const a of pent.filter(a=>a!==q)){
    const b=cornerBounds(a);
    assert(![0,2,4].every(i=>Math.min(c[i+1],b[i+1])-Math.max(c[i],b[i])>1e-8));
   }
  }
  assert.equal(under.filter(q=>q.allenPenthouse==='capUnderLong').length,2);
  assert.equal(under.filter(q=>q.allenPenthouse==='capUnderEnd').length,2);
  assert(Math.abs(under.reduce((s,q)=>s+q.w*q.d,0)-cap.w*cap.d)<1e-8);
  for(const q of covers){
   const c=cornerBounds(q);
   assert.equal(q.mat,'shade');assert.equal(q.ht,1.44);
   assert(Math.abs(c[4]-p.h-.04)<1e-8);
   assert(Math.abs(c[5]-(underCore.y-underCore.ht/2))<1e-8);
   assert(c[0]>=-12.036-1e-8&&c[1]<=12.036+1e-8&&c[2]>=-4.036-1e-8&&c[3]<=4.036+1e-8);
   for(const a of pent.filter(a=>a!==q)){
    const b=cornerBounds(a);
    assert(![0,2,4].every(i=>Math.min(c[i+1],b[i+1])-Math.max(c[i],b[i])>1e-8));
   }
  }
  for(const a of pent.filter(q=>q.allenPenthouse==='seam')){
   const u=(a.x-core.x)*pu[0]+(a.z-core.z)*pu[1],v=(a.x-core.x)*pv[0]+(a.z-core.z)*pv[1];
   assert(Math.abs(Math.abs(u)-12.018)<1e-7||Math.abs(Math.abs(v)-4.018)<1e-7);
   if(Math.abs(Math.abs(u)-12.018)<1e-7)assert(Math.abs(v/.5-Math.round(v/.5-.5)-.5)<1e-7);
   else assert(Math.abs(u/.5-Math.round(u/.5-.5)-.5)<1e-7);
   assert(a.y+a.ht/2<=underCore.y-underCore.ht/2+1e-8);
  }
  for(let i=0;i<=97;i++)for(let j=0;j<=33;j++){
   const u=-12.12+24.24*i/97,v=-4.12+8.24*j/33;
   const x=core.x+u*pu[0]+v*pv[0],z=core.z+u*pu[1]+v*pv[1];
   let inside=false;
   for(let i=0,j=p.ring.length-1;i<p.ring.length;j=i++){
    const a=p.ring[j],b=p.ring[i],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
    const k=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;
    assert(Math.hypot(x-a[0]-k*dx,z-a[1]-k*dz)>=1.49);
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
   }
   assert(inside);
  }
  for(const a of p.panels.filter(q=>q.atriumRoof)){
   const du=Math.abs((a.x-core.x)*pu[0]+(a.z-core.z)*pu[1]),dv=Math.abs((a.x-core.x)*pv[0]+(a.z-core.z)*pv[1]),r=Math.hypot(a.w,a.ht,a.d)/2;
   assert(du>=12.12+r+1||dv>=4.12+r+1);
  }
  const gable=p.panels.filter(a=>a.atriumRoof),base=gable.find(a=>a.mat==='metal');
  assert.equal(gable.length,24);assert(base);
  const slopes=gable.filter(a=>a.mat==='glass'&&!a.shape).sort((a,b)=>a.pitch-b.pitch);
  assert.equal(slopes.length,2);assert.equal(slopes[0].pitch,-.28);assert.equal(slopes[1].pitch,.28);
  for(const a of slopes){
   const along=(a.x-base.x)*Math.sin(a.angle)+(a.z-base.z)*Math.cos(a.angle);
   assert(Math.abs(along-Math.sign(a.pitch)*.75)<1e-7);
   assert(Math.abs(a.y-a.d/2*Math.sin(Math.abs(a.pitch))-p.h-.18)<1e-7);
   assert(Math.abs(a.d*Math.cos(a.pitch)-1.5)<1e-7);
  }
  assert.equal(gable.filter(a=>a.mat==='shade').length,19);
  const eaves=gable.filter(a=>a.mat==='shade'&&a.w===4&&a.d===.06);
  const purlins=gable.filter(a=>a.mat==='shade'&&a.w===3.88&&a.d===.065);
  assert.equal(eaves.length,2);assert.equal(purlins.length,2);
  for(const a of eaves){
   const v=(a.x-base.x)*Math.sin(a.angle)+(a.z-base.z)*Math.cos(a.angle);
   assert(Math.abs(Math.abs(v)-1.47)<1e-7);
   assert(Math.abs(a.y-p.h-.22)<1e-7);assert.equal(a.pitch,0);
  }
  for(const a of purlins){
   const pane=slopes.find(q=>q.pitch===a.pitch);
   assert(pane);
   const v=(a.x-pane.x)*Math.sin(a.angle)+(a.z-pane.z)*Math.cos(a.angle);
   assert(Math.abs(v-.04*Math.sin(a.pitch))<1e-7);
   assert(Math.abs(a.y-pane.y-.04*Math.cos(a.pitch))<1e-7);
  }
  const ends=gable.filter(a=>a.shape==='gable');
  assert.equal(ends.length,2);
  for(const a of ends){
   const u=(a.x-base.x)*Math.cos(a.angle)-(a.z-base.z)*Math.sin(a.angle);
   assert(Math.abs(Math.abs(u)-1.91)<1e-7);
   assert(Math.abs(a.y-a.ht/2-p.h-.18)<1e-7);
   assert(Math.abs(a.ht-1.44*Math.tan(.28))<1e-8);
   assert.equal(a.w,.07);assert.equal(a.d,2.88);assert.equal(a.pitch,0);
   const mullion=gable.find(q=>q.mat==='shade'&&q.w===.11&&Math.hypot(q.x-a.x,q.z-a.z)<.06);
   assert(mullion);assert.equal(mullion.ht,a.ht);
  }
  const endSills=gable.filter(a=>a.atriumEndSill);
  assert.equal(endSills.length,2);
  for(const sill of endSills){
   const u=(sill.x-base.x)*Math.cos(sill.angle)-(sill.z-base.z)*Math.sin(sill.angle);
   const v=(sill.x-base.x)*Math.sin(sill.angle)+(sill.z-base.z)*Math.cos(sill.angle);
   assert(Math.abs(Math.abs(u)-1.94)<1e-7&&Math.abs(v)<1e-7);
   assert.equal(sill.mat,'shade');assert.equal(sill.w,.10);assert.equal(sill.ht,.05);
   assert(Math.abs(sill.y-sill.ht/2-p.h-.18)<1e-7);
   const end=ends.find(a=>Math.hypot(a.x-sill.x,a.z-sill.z)<.04);
   assert(end);assert.equal(sill.d,end.d);
   assert(Math.abs(sill.y-sill.ht/2-(end.y-end.ht/2))<1e-7);
  }
  // Raked metal perimeter follows the true triangular end, not the box roof edge.
  const rakes=gable.filter(a=>a.atriumEndRake);
  assert.equal(rakes.length,4);
  for(const a of rakes){
   const u=(a.x-base.x)*Math.cos(a.angle)-(a.z-base.z)*Math.sin(a.angle);
   const v=(a.x-base.x)*Math.sin(a.angle)+(a.z-base.z)*Math.cos(a.angle);
   const end=ends.find(q=>Math.sign((q.x-base.x)*Math.cos(q.angle)-(q.z-base.z)*Math.sin(q.angle))===Math.sign(u));
   const sill=endSills.find(q=>Math.sign((q.x-base.x)*Math.cos(q.angle)-(q.z-base.z)*Math.sin(q.angle))===Math.sign(u));
   assert(end&&sill);assert.equal(a.mat,'shade');assert.equal(a.w,.10);assert.equal(a.ht,.045);
   assert(Math.abs(Math.abs(u)-1.96)<1e-7);
   assert.equal(a.pitch,Math.sign(v)*.28);
   assert(Math.abs(Math.abs(v)-a.d/2*Math.cos(a.pitch)-.0275)<1e-7);
   assert(Math.abs(Math.abs(v)+a.d/2*Math.cos(a.pitch)-end.d/2)<1e-7);
   assert(Math.abs(a.y-a.d/2*Math.sin(Math.abs(a.pitch))-(end.y-end.ht/2))<1e-7);
   assert(Math.abs(a.y+a.d/2*Math.sin(Math.abs(a.pitch))-(end.y+end.ht/2-.0275*Math.tan(.28)))<1e-7);
   assert(Math.abs(a.y-(end.y+end.ht/2-Math.abs(v)*Math.tan(.28)))<1e-7);
  }
  // Silver standing-seam crown: narrow joints, original corner clearance,
  // same rib count and full containment within each revised bay.
  const crown=p.panels.filter(a=>a.allenCrown);
  const ribs=p.panels.filter(a=>a.allenCrownRib);
  assert.equal(crown.length,56);
  assert(ribs.length>crown.length*3);
  for(const a of crown){
   const {edge,bay:j}=a.allenCrown;
   const start=p.ring[edge],end=p.ring[(edge+1)%p.ring.length];
   const dx=end[0]-start[0],dz=end[1]-start[1],len=Math.hypot(dx,dz);
   const n=Math.max(1,Math.round(len/3.15)),bay=len/n,margin=Math.min(.12,bay*.07);
   const left=j===0?margin/2:Math.min(margin/2,.0125),right=j===n-1?margin/2:Math.min(margin/2,.0125);
   assert.equal(a.mat,'shade');assert(Math.abs(a.w-(bay-left-right))<1e-8);
   const center=((a.x-start[0])*dx+(a.z-start[1])*dz)/len;
   assert(Math.abs(center-((j+.5)*bay+(left-right)/2))<1e-7);
   assert(Math.abs(a.y-(p.h-.52))<1e-8);assert.equal(a.ht,.96);assert.equal(a.d,.16);
   const next=crown.find(q=>q.allenCrown.edge===edge&&q.allenCrown.bay===j+1);
   if(next){
    const gap=((next.x-a.x)*dx+(next.z-a.z)*dz)/len-(a.w+next.w)/2;
    assert(Math.abs(gap-Math.min(margin,.025))<1e-7);
   }
   const along=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
   const outward=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
   const row=ribs.filter(q=>q.angle===a.angle&&Math.abs(outward(q)-.10)<1e-7&&Math.abs(along(q))<a.w/2).sort((q,s)=>along(q)-along(s));
   assert.equal(row.length,Math.max(1,Math.round((bay-margin)/.34)));
   for(let k=0;k<row.length;k++){
    assert(Math.abs(along(row[k]))+row[k].w/2<=a.w/2+1e-7);
    assert(Math.abs(row[k].y-a.y)<1e-7);
    if(k)assert(Math.abs(along(row[k])-along(row[k-1])-a.w/row.length)<1e-7);
   }
  }
  // Each regular upper pane receives one aligned horizontal metal transom.
  const upper=p.panels.filter(a=>a.mat==='glass'&&Math.abs(a.ht-p.h/6*.57)<1e-8);
  const jambs=p.panels.filter(a=>a.allenWindowJamb);
  assert.equal(jambs.length,upper.length*2);
  for(const g of upper){
   const along=q=>(q.x-g.x)*Math.cos(g.angle)-(q.z-g.z)*Math.sin(g.angle);
   const outward=q=>(q.x-g.x)*Math.sin(g.angle)+(q.z-g.z)*Math.cos(g.angle);
   const match=jambs.filter(q=>q.angle===g.angle&&Math.abs(q.y-g.y)<1e-8&&
    Math.abs(outward(q)-.06)<1e-8&&Math.abs(Math.abs(along(q))-(g.w/2-.025))<1e-8);
   assert.equal(match.length,2);
   assert(match.some(q=>along(q)<0)&&match.some(q=>along(q)>0));
   for(const q of match){
    assert.equal(q.mat,'metal');assert.equal(q.w,.05);assert.equal(q.d,.095);
    assert.equal(q.ht,g.ht);
    assert(outward(q)+q.d/2>g.d/2);
    assert(Math.abs(Math.abs(along(q))+q.w/2-g.w/2)<1e-8);
   }
  }
  const rails=p.panels.filter(a=>a.allenWindowRail);
  assert.equal(rails.length,upper.length*2);
  for(const g of upper){
   const along=q=>(q.x-g.x)*Math.cos(g.angle)-(q.z-g.z)*Math.sin(g.angle);
   const outward=q=>(q.x-g.x)*Math.sin(g.angle)+(q.z-g.z)*Math.cos(g.angle);
   const pair=rails.filter(q=>q.angle===g.angle&&Math.abs(along(q))<1e-8&&
    Math.abs(outward(q)-.06)<1e-8&&Math.abs(Math.abs(q.y-g.y)-(g.ht/2-.025))<1e-8);
   assert.equal(pair.length,2);
   assert(pair.some(q=>q.y>g.y)&&pair.some(q=>q.y<g.y));
   for(const q of pair){
    assert.equal(q.mat,'metal');assert.equal(q.ht,.05);assert.equal(q.d,.095);
    assert(Math.abs(q.w+.10-g.w)<1e-8);
    assert(Math.abs(Math.abs(q.y-g.y)+q.ht/2-g.ht/2)<1e-8);
   }
  }
  // Center/paired mullions terminate exactly at the inner perimeter rail edges.
  const fitted=p.panels.filter(q=>q.allenFittedMullion);
  assert(fitted.length>0);
  for(const q of fitted){
   const along=g=>(g.x-q.x)*Math.cos(q.angle)-(g.z-q.z)*Math.sin(q.angle);
   const outward=g=>(g.x-q.x)*Math.sin(q.angle)+(g.z-q.z)*Math.cos(q.angle);
   const ground=q.allenFittedMullion==='ground';
   const panes=p.panels.filter(g=>g.mat==='glass'&&g.angle===q.angle&&Math.abs(g.y-q.y)<1e-8&&
    Math.abs(outward(g)+.06)<1e-8&&Math.abs(g.ht-q.ht-.10)<1e-8&&
    (ground?Math.abs(Math.abs(along(g))-g.w/6)<1e-8:Math.abs(along(g))<1e-8));
   assert.equal(panes.length,1);
   const g=panes[0];
   const rails=p.panels.filter(a=>(ground?a.allenGroundFrame==='rail':a.allenWindowRail)&&
    a.angle===q.angle&&Math.abs(outward(a))<1e-8&&Math.abs(along(a)-along(g))<1e-8&&
    Math.abs(Math.abs(a.y-q.y)-(g.ht/2-.025))<1e-8);
   assert.equal(rails.length,2);
   assert(rails.some(a=>Math.abs(a.y-a.ht/2-q.y-q.ht/2)<1e-8));
   assert(rails.some(a=>Math.abs(a.y+a.ht/2-q.y+q.ht/2)<1e-8));
   assert.equal(q.w,.055);assert.equal(q.d,.16);assert.equal(q.mat,'metal');
  }
  const transoms=p.panels.filter(a=>a.allenSplitTransom);
  assert(upper.length>0);assert.equal(transoms.length,upper.length*2);
  for(const g of upper){
   const along=q=>(q.x-g.x)*Math.cos(g.angle)-(q.z-g.z)*Math.sin(g.angle);
   const outward=q=>(q.x-g.x)*Math.sin(g.angle)+(q.z-g.z)*Math.cos(g.angle);
   const match=transoms.filter(q=>q.angle===g.angle&&Math.abs(outward(q)-.06)<1e-8&&
    Math.abs(q.y-g.y-p.h/6*.14)<1e-8&&Math.abs(along(q))<g.w/2);
   assert.equal(match.length,2);
   assert(match.some(q=>along(q)<0)&&match.some(q=>along(q)>0));
   for(const q of match){
    assert.equal(q.mat,'metal');assert.equal(q.ht,.045);assert.equal(q.d,.16);
    assert(Math.abs(q.w*2+.155-g.w)<1e-8);
    assert(Math.abs(Math.abs(along(q))-q.w/2-.0275)<1e-8);
    assert(Math.abs(Math.abs(along(q))+q.w/2-(g.w/2-.05))<1e-8);
    assert(q.y+q.ht/2<g.y+g.ht/2&&q.y-q.ht/2>g.y-g.ht/2);
   }
  }
  const piers=p.panels.filter(a=>a.mat==='brick');
  assert(piers.length>0);
  for(const a of piers){
   assert(Math.abs(a.y-a.ht/2-.56)<1e-8);
   assert(Math.abs(a.y+a.ht/2-(p.h-1.05))<1e-8);
   assert(a.w<=.45&&a.d===.34);
   const u=[Math.cos(a.angle),-Math.sin(a.angle)];
   const panes=p.panels.filter(g=>g.mat==='glass'&&Math.abs(g.angle-a.angle)<1e-8&&g.y>p.h/6&&g.y<2*p.h/6);
   const nearby=panes.map(g=>({g,along:(g.x-a.x)*u[0]+(g.z-a.z)*u[1],normal:(g.x-a.x)*Math.sin(a.angle)+(g.z-a.z)*Math.cos(a.angle)})).filter(g=>Math.abs(g.normal+.04)<1e-6&&Math.abs(g.along)<2.5);
   assert(nearby.some(g=>g.along>0&&g.along>(a.w+g.g.w)/2));
   assert(nearby.some(g=>g.along<0&&-g.along>(a.w+g.g.w)/2));
  }
  const copings=p.panels.filter(a=>a.allenPierCoping);
  assert.equal(copings.length,piers.length);
  for(const pier of piers){
   const matching=copings.filter(a=>a.angle===pier.angle&&Math.hypot(a.x-pier.x,a.z-pier.z)<1e-8);
   assert.equal(matching.length,1);
   const a=matching[0];
   assert.equal(a.mat,'plinth');assert.equal(a.d,.40);
   assert(Math.abs(a.w-pier.w-.06)<1e-8);
   assert(Math.abs(a.y-a.ht/2-pier.y-pier.ht/2)<1e-8);
  }
  // The terrace is confined to one visible southwest edge and internal pier bays.
  const terrace=p.panels.filter(a=>a.allenTerraceRail);
  assert(terrace.length>0);
  assert.equal(new Set(terrace.map(a=>a.terraceEdge)).size,1);
  const e=terrace[0].terraceEdge, a0=p.ring[e], a1=p.ring[(e+1)%p.ring.length];
  const len=Math.hypot(a1[0]-a0[0],a1[1]-a0[1]),nx=(a1[1]-a0[1])/len,nz=-(a1[0]-a0[0])/len;
  assert(nx<-.30&&nz>.30);
  const bay=len/Math.max(1,Math.round(len/3.15));
  const bays=[...new Set(terrace.map(a=>a.terraceBay))];
  assert.equal(bays.length,Math.round(len/3.15)-2);
  for(const j of bays){
   const parts=terrace.filter(a=>a.terraceBay===j),glass=parts.filter(a=>a.allenTerraceRail==='glass'),top=parts.find(a=>a.allenTerraceRail==='top'),bottom=parts.find(a=>a.allenTerraceRail==='bottom'),skirt=parts.find(a=>a.allenTerraceRail==='skirt');
   const posts=parts.filter(a=>a.allenTerraceRail==='post');
   assert.equal(parts.length,8);assert(top&&bottom&&skirt);assert.equal(posts.length,3);assert.equal(glass.length,2);
   assert(glass.every(a=>a.mat==='glass'));assert(parts.filter(a=>!glass.includes(a)).every(a=>a.mat==='metal'));
   assert(parts.every(a=>a.y+a.ht/2<=p.h-.94+1e-8&&a.y-a.ht/2>=p.h-1.98));
   const along=a=>(a.x-a0[0])*(a1[0]-a0[0])/len+(a.z-a0[1])*(a1[1]-a0[1])/len;
   posts.sort((a,b)=>along(a)-along(b));glass.sort((a,b)=>along(a)-along(b));
   assert(Math.abs(along(posts[1])-along(top))<1e-7);
   for(let k=0;k<2;k++){
    const g=glass[k];
    assert(Math.abs(top.y-top.ht/2-g.y-g.ht/2)<1e-8);
    assert(Math.abs(g.y-g.ht/2-(bottom.y+bottom.ht/2)-.01)<1e-8);
    assert(Math.abs(along(g)-g.w/2-along(posts[k])-posts[k].w/2)<1e-7);
    assert(Math.abs(along(g)+g.w/2-along(posts[k+1])+posts[k+1].w/2)<1e-7);
   }
   assert(Math.abs(skirt.y+skirt.ht/2-(bottom.y-bottom.ht/2))<1e-8);
   for(const post of posts){
    assert(Math.abs(post.y-post.ht/2-(bottom.y+bottom.ht/2))<1e-8);
    assert(Math.abs(post.y+post.ht/2-(top.y-top.ht/2))<1e-8);
   }
   const ux=(a1[0]-a0[0])/len,uz=(a1[1]-a0[1])/len;
   for(const q of parts){
    const u=(q.x-a0[0])*ux+(q.z-a0[1])*uz,v=(q.x-a0[0])*nx+(q.z-a0[1])*nz;
    assert(Math.abs(v-.31)<1e-7);
    const pierWidth=Math.min(.45,bay*.15);
    assert(u-q.w/2>=j*bay+(pierWidth+.06)/2-1e-7);
    assert(u+q.w/2<=(j+1)*bay-(pierWidth+.06)/2+1e-7);
   }
  }
  const cleats=p.panels.filter(a=>a.allenTerraceCleat);
  assert.equal(cleats.length,bays.length*2);
  for(const j of bays){
   const rail=terrace.find(a=>a.terraceBay===j&&a.allenTerraceRail==='bottom');
   const along=a=>(a.x-rail.x)*Math.cos(rail.angle)-(a.z-rail.z)*Math.sin(rail.angle);
   const outward=a=>(a.x-rail.x)*Math.sin(rail.angle)+(a.z-rail.z)*Math.cos(rail.angle);
   const ends=cleats.filter(a=>a.terraceBay===j).sort((a,b)=>along(a)-along(b));
   assert.equal(ends.length,2);
   const pierWidth=Math.min(.45,bay*.15);
   for(const [i,c] of ends.entries()){
    assert.equal(c.mat,'metal');assert.equal(c.terraceEdge,e);
    assert.equal(c.angle,rail.angle);assert.equal(c.y,rail.y);
    assert.equal(c.w,.06);assert.equal(c.ht,rail.ht);assert.equal(c.d,.055);
    assert.equal(Math.sign(along(c)),i===0?-1:1);
    assert(Math.abs(Math.abs(along(c))-c.w/2-(rail.w/2-.01))<1e-7);
    assert(Math.abs(Math.abs(along(c))+c.w/2-(bay/2-pierWidth/2+.01))<1e-7);
    assert(Math.abs(outward(c)+.01)<1e-7);
    assert(outward(c)-c.d/2>=-rail.d/2-1e-7);
    assert(outward(c)+c.d/2<=rail.d/2+1e-7);
   }
  }
  const shades=p.panels.filter(a=>a.mat==='shade'&&a.d===.60);
  assert(shades.length>0);
  for(const a of shades){
   assert.equal(a.pitch,Math.PI/22);
   const along=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
   const outward=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
   const lips=p.panels.filter(q=>q.mat==='metal'&&q.d===.08&&q.pitch===a.pitch&&q.angle===a.angle&&Math.abs(along(q))<1e-7&&Math.abs(outward(q)-.30*Math.cos(a.pitch))<1e-7&&Math.abs(q.y-a.y+.30*Math.sin(a.pitch))<1e-7);
   assert.equal(lips.length,1);
   const ribs=p.panels.filter(q=>q.allenShadeRib&&q.angle===a.angle&&Math.abs(along(q))<1e-7&&Math.abs(q.y-a.y)<.12&&Math.abs(outward(q))<.24);
   assert.equal(ribs.length,a.w>.40?5:0);
   for(const [i,q] of ribs.entries()){
    const s=(i-2)*.09,v=-.073;
    assert.equal(q.mat,'metal');assert.equal(q.pitch,a.pitch);
    assert(Math.abs(q.w-(a.w-.36))<1e-8);assert.equal(q.ht,.016);assert.equal(q.d,.018);
    assert(Math.abs(outward(q)-(v*Math.sin(a.pitch)+s*Math.cos(a.pitch)))<1e-7);
    assert(Math.abs(q.y-a.y-(v*Math.cos(a.pitch)-s*Math.sin(a.pitch)))<1e-7);
    assert(Math.abs(v+q.ht/2+.065)<1e-8);
   }
   const struts=p.panels.filter(q=>q.allenShadeStrut&&q.angle===a.angle&&Math.abs(Math.abs(along(q))-(a.w-.16)*.43)<1e-7&&Math.abs(outward(q)+.015)<1e-7&&Math.abs(q.y-a.y+.23)<1e-7);
   assert.equal(struts.length,2);
   assert(along(struts[0])*along(struts[1])<0);
   for(const q of struts){
    assert.equal(q.mat,'metal');assert.equal(q.w,.055);assert.equal(q.ht,.055);
    assert(Math.abs(q.d*Math.cos(q.pitch)-.47)<1e-8);
    assert(Math.abs(-q.d*Math.sin(q.pitch)-.26)<1e-8);
    assert(Math.abs(outward(q)+.29-q.d*Math.cos(q.pitch)/2-.04)<1e-8);
    const outer=outward(q)+q.d*Math.cos(q.pitch)/2;
    const endY=q.y-q.d*Math.sin(q.pitch)/2;
    const underside=a.y-outer*Math.tan(a.pitch)-a.ht/(2*Math.cos(a.pitch));
    assert(Math.abs(endY-underside)<.025);
   }
  }
  const atrium=p.panels.filter(a=>a.mat==='glass'&&Math.abs(a.ht-(p.h/6-.10))<1e-6);
  assert.equal(atrium.length,5);assert.equal(new Set(atrium.map(a=>`${a.x},${a.z}`)).size,1);
  const braces=p.panels.filter(a=>a.atriumBrace),story=p.h/6;
  assert.equal(braces.length,6);
  for(const pane of atrium){
   const along=q=>(q.x-pane.x)*Math.cos(pane.angle)-(q.z-pane.z)*Math.sin(pane.angle);
   const outward=q=>(q.x-pane.x)*Math.sin(pane.angle)+(q.z-pane.z)*Math.cos(pane.angle);
   const rails=p.panels.filter(q=>q.allenAtriumRail&&q.angle===pane.angle&&Math.abs(q.y-pane.y)<story/2);
   assert.equal(rails.length,6);
   for(const level of [-.25,0,.25]){
    const pair=rails.filter(q=>Math.abs(q.y-pane.y-story*level)<1e-8).sort((a,b)=>along(a)-along(b));
    assert.equal(pair.length,2);
    for(let i=0;i<2;i++){
     const q=pair[i],side=i===0?-1:1;
     assert.equal(q.mat,'metal');
     assert.equal(q.ht,level===0?.06:.045);
     assert.equal(q.d,level===0?.20:.12);
     assert(Math.abs(along(q)-side*pane.w/4)<1e-7);
     assert(Math.abs(q.w-(pane.w/2-.075))<1e-7);
     assert(Math.abs(outward(q)+q.d/2-.19)<1e-7);
     assert(Math.abs(along(q)-q.w/2-(i===0?-pane.w/2+.0375:.0375))<1e-7);
     assert(Math.abs(along(q)+q.w/2-(i===0?-.0375:pane.w/2-.0375))<1e-7);
    }
   }
   const posts=p.panels.filter(q=>q.allenAtriumMullion&&q.angle===pane.angle&&Math.abs(q.y-pane.y)<story/2);
   assert.equal(posts.length,3);
   const heads=p.panels.filter(q=>q.mat==='metal'&&q.ht===.11&&q.d===.22&&q.angle===pane.angle&&Math.abs(along(q))<1e-7&&Math.abs(q.y-pane.y-story/2+.055)<1e-8);
   assert.equal(heads.length,1);
   assert(Math.abs(heads[0].w-pane.w-.075)<1e-8);
   assert(Math.abs(outward(heads[0])-.08)<1e-7);
   const sills=p.panels.filter(q=>q.allenAtriumSill&&q.angle===pane.angle&&Math.abs(q.y-pane.y)<story/2);
   assert.equal(sills.length,1);
   const sill=sills[0];
   assert.equal(sill.mat,'metal');assert.equal(sill.ht,.05);assert.equal(sill.d,.22);
   assert(Math.abs(sill.w-pane.w-.075)<1e-8);
   assert(Math.abs(along(sill))<1e-7&&Math.abs(outward(sill)-.08)<1e-7);
   assert(Math.abs(sill.y+sill.ht/2-(pane.y-pane.ht/2))<1e-8);
   for(const q of posts){
    assert(Math.abs(q.y-q.ht/2-(sill.y+sill.ht/2))<1e-8);
    assert(Math.abs(along(q))+q.w/2<=sill.w/2+1e-7);
   }
   for(const q of posts){
    assert(Math.abs(q.y-q.ht/2-(pane.y-pane.ht/2))<1e-8);
    assert(Math.abs(q.y+q.ht/2-(heads[0].y-heads[0].ht/2))<1e-8);
    assert(Math.abs(outward(q)-.08)<1e-7);
    assert.equal(q.w,.075);
   }
   const offsets=posts.map(along).sort((a,b)=>a-b);
   assert(Math.abs(offsets[0]+pane.w/2)<1e-7&&Math.abs(offsets[1])<1e-7&&Math.abs(offsets[2]-pane.w/2)<1e-7);
   const pair=braces.filter(q=>Math.abs(q.y-pane.y)<1e-8);
   assert.equal(pair.length,pane.y<story*4?2:0);
   for(const q of pair){
    assert.equal(q.angle,pane.angle);
    assert(Math.abs(outward(q)-.2175)<1e-7);
    assert(Math.abs(outward(q)-q.d/2-.19)<1e-7);
    assert(Math.abs(Math.abs(along(q))-pane.w*.25)<1e-7);
    assert(Math.abs(Math.cos(q.roll)*q.w-pane.w*.5)<1e-7);
    assert(Math.abs(Math.abs(along(q))+Math.cos(q.roll)*q.w/2-pane.w/2)<1e-7);
    assert(Math.abs(Math.abs(along(q))-Math.cos(q.roll)*q.w/2)<1e-7);
    assert(Math.abs(Math.abs(Math.sin(q.roll))*q.w-story*.76)<1e-7);
    assert(Math.sign(q.roll)===Math.sign(along(q)));
   }
  }
  const fins=p.panels.filter(a=>a.mat==='shade'&&a.w===.095&&a.d===.27);
  assert.equal(fins.length,2);
  const g=atrium[0],along=a=>(a.x-g.x)*Math.cos(g.angle)-(a.z-g.z)*Math.sin(g.angle);
  const normal=a=>(a.x-g.x)*Math.sin(g.angle)+(a.z-g.z)*Math.cos(g.angle);
  assert(along(fins[0])*along(fins[1])<0);
  for(const a of fins){
   assert.equal(a.angle,g.angle);
   assert(Math.abs(Math.abs(along(a))-g.w*.19)<1e-7);
   assert(Math.abs(normal(a)-.19)<1e-7);
   assert(Math.abs(a.y-a.ht/2-(p.h/6+.06))<1e-7);
   assert(Math.abs(a.y+a.ht/2-(p.h-.35))<1e-7);
  }
  // Ground-based paired Allen leaves, transom and handles remain on the
  // atrium bay; the model is decorative, not a change to the collision shell.
  const entryGlass=p.panels.filter(a=>a.mat==='lobby'&&a.d===.065);
  const leaves=entryGlass.filter(a=>a.allenEntry==='leaf');
  {
   const parts=p.panels.filter(a=>a.allenEntry);
   const get=k=>parts.find(a=>a.allenEntry===k);
   const head=get('head'),top=get('top'),threshold=get('threshold'),center=get('center'),pane=get('transomGlass');
   const sides=parts.filter(a=>a.allenEntry==='side');
   assert.equal(parts.length,15);assert(head&&top&&threshold&&center&&pane);assert.equal(sides.length,2);
   const u=a=>(a.x-head.x)*Math.cos(head.angle)-(a.z-head.z)*Math.sin(head.angle);
   const eq=(a,b)=>assert(Math.abs(a-b)<1e-7);
   const bottom=a=>a.y-a.ht/2,high=a=>a.y+a.ht/2;
   eq(bottom(threshold),0);
   for(const a of [...leaves,center,...sides])eq(bottom(a),high(threshold));
   for(const a of [...leaves,center])eq(high(a),bottom(head));
   for(const a of sides)eq(high(a),bottom(top));
   eq(bottom(pane),high(head));eq(high(pane),bottom(top));
   const posts=[...sides,center].sort((a,b)=>u(a)-u(b));
   leaves.sort((a,b)=>u(a)-u(b));
   for(let i=0;i<2;i++){eq(u(leaves[i])-leaves[i].w/2,u(posts[i])+posts[i].w/2);eq(u(leaves[i])+leaves[i].w/2,u(posts[i+1])-posts[i+1].w/2);}
   for(const a of [pane,head]){eq(u(a)-a.w/2,u(posts[0])+posts[0].w/2);eq(u(a)+a.w/2,u(posts[2])-posts[2].w/2);}
   assert(threshold.w>=u(posts[2])+posts[2].w/2-(u(posts[0])-posts[0].w/2));
  }
  assert.equal(entryGlass.length,3);assert.equal(leaves.length,2);
  const upperEntry=entryGlass.find(a=>!leaves.includes(a));
  assert(upperEntry.y-upperEntry.ht/2>leaves[0].y+leaves[0].ht/2);
  assert.equal(leaves[0].angle,leaves[1].angle);
  assert.equal(leaves[0].ht,leaves[1].ht);
  const centerAlong=leaves.map(along);
  assert(centerAlong[0]*centerAlong[1]<0);
  assert(Math.abs(centerAlong[0]+centerAlong[1])<1e-7);
  assert(leaves.every(a=>Math.abs(normal(a)-.105)<1e-7));
  const handles=p.panels.filter(a=>a.mat==='metal'&&a.ht===.46&&a.d===.075);
  assert.equal(handles.length,2);
  assert(handles.every(a=>a.allenEntry==='pull'&&Math.abs(normal(a)-.22)<1e-7&&a.y-a.ht/2>.06&&a.y+a.ht/2<leaves[0].y+leaves[0].ht/2));
  const mounts=p.panels.filter(a=>a.allenEntry==='mount');
  assert.equal(mounts.length,4);
  for(const handle of handles){
   const leaf=leaves.find(a=>Math.abs(along(a)-along(handle))<a.w/2);
   assert(leaf);
   const pair=mounts.filter(a=>Math.abs(along(a)-along(handle))<1e-7);
   assert.equal(pair.length,2);
   for(const a of pair){
    assert.equal(a.angle,handle.angle);
    assert(Math.abs(normal(a)-a.d/2-normal(leaf)-leaf.d/2)<1e-7);
    assert(Math.abs(normal(a)+a.d/2-normal(handle)+handle.d/2)<1e-7);
    assert(Math.abs(Math.abs(a.y-handle.y)-.18)<1e-7);
    assert(Math.abs(along(a)-along(leaf))+a.w/2<=leaf.w/2);
    assert(Math.abs(a.y-handle.y)+a.ht/2<=handle.ht/2);
   }
  }
  assert(p.panels.some(a=>a.mat==='metal'&&a.y===.035&&a.ht===.07&&Math.abs(along(a))<1e-7));
  assert(p.panels.some(a=>a.mat==='metal'&&a.d===.56));
  const fh=p.h/6,ground=p.panels.filter(a=>a.mat==='glass'&&Math.abs(a.y-a.ht/2-.52)<1e-8);
  assert(ground.length>0);
  const headers=p.panels.filter(a=>a.mat==='shade'&&a.d===.13&&a.y<fh);
  assert.equal(headers.length,ground.length);
  for(const g of ground){
   assert(Math.abs(g.y+g.ht/2-fh*.78)<1e-8);
   const along=a=>(a.x-g.x)*Math.cos(g.angle)-(a.z-g.z)*Math.sin(g.angle);
   const near=a=>Math.abs(a.angle-g.angle)<1e-8&&Math.abs(along(a))<1e-6&&Math.hypot(a.x-g.x,a.z-g.z)<.25;
   assert.equal(headers.filter(a=>near(a)&&a.y-a.ht/2>g.y+g.ht/2).length,1);
   const normal=a=>(a.x-g.x)*Math.sin(g.angle)+(a.z-g.z)*Math.cos(g.angle);
   const frames=p.panels.filter(a=>a.allenGroundFrame&&Math.abs(a.angle-g.angle)<1e-8&&
    Math.abs(normal(a)-.06)<1e-8&&Math.abs(along(a))<g.w/2&&Math.abs(a.y-g.y)<g.ht/2);
   if(g.w>.30){
    assert.equal(frames.length,7);
    const jambs=frames.filter(a=>a.allenGroundFrame==='jamb');
    const rails=frames.filter(a=>a.allenGroundFrame==='rail');
    const transoms=frames.filter(a=>a.allenGroundFrame==='transom').sort((a,b)=>along(a)-along(b));
    assert.equal(jambs.length,2);assert.equal(rails.length,2);assert.equal(transoms.length,3);
    for(const a of jambs){
     assert.equal(a.mat,'metal');assert.equal(a.w,.05);assert.equal(a.ht,g.ht);assert.equal(a.d,.095);
     assert(Math.abs(Math.abs(along(a))+a.w/2-g.w/2)<1e-8);
    }
    for(const a of rails){
     assert.equal(a.mat,'metal');assert.equal(a.ht,.05);assert.equal(a.d,.095);
     assert(Math.abs(a.w+.10-g.w)<1e-8);
     assert(Math.abs(Math.abs(a.y-g.y)+a.ht/2-g.ht/2)<1e-8);
    }
    const endpoints=[-g.w/2+.05,-g.w/6-.0275,-g.w/6+.0275,g.w/6-.0275,g.w/6+.0275,g.w/2-.05];
    for(let k=0;k<3;k++){
     const a=transoms[k];assert.equal(a.mat,'metal');assert.equal(a.ht,.065);assert.equal(a.d,.16);
     assert(Math.abs(along(a)-a.w/2-endpoints[k*2])<1e-8);
     assert(Math.abs(along(a)+a.w/2-endpoints[k*2+1])<1e-8);
     assert(Math.abs(a.y-g.y-g.ht*.23)<1e-8);
    }
   }else assert(p.panels.some(a=>a.mat==='metal'&&a.ht===.065&&near(a)&&a.y>g.y&&a.y<g.y+g.ht/2));
   assert(p.panels.some(a=>a.mat==='plinth'&&a.ht===.11&&near(a)&&Math.abs(a.y+a.ht/2-.52)<1e-8));
  }
 }
 if(p.profile.kind==='gates'){
  // Glazed atrium rooflight: roof-based curb, bounded placement, shared batches.
  const rooflight=p.panels.filter(a=>a.rooflight),curb=rooflight.find(a=>a.mat==='black');
  assert.equal(rooflight.length,126);assert.equal(rooflight.filter(a=>a.rooflightGasket).length,72);assert(curb);
  assert.equal(rooflight.filter(a=>a.mat==='glass').length,18);
  assert.equal(rooflight.filter(a=>a.mat==='metal').length,31);
   // The two rail directions must meet without sharing top-face area.
   const rails=rooflight.filter(a=>a.mat==='metal');
   const longitudinal=rails.filter(a=>a.w===.065),transverse=rails.filter(a=>a.d===.065);
   assert.equal(longitudinal.length,7);assert.equal(transverse.length,24);
   const local=a=>[(a.x-curb.x)*Math.cos(curb.angle)-(a.z-curb.z)*Math.sin(curb.angle),
    (a.x-curb.x)*Math.sin(curb.angle)+(a.z-curb.z)*Math.cos(curb.angle)];
   for(const a of transverse){
    const [u,v]=local(a),cw=(curb.w-.24)/6,cd=(curb.d-.24)/3;
    assert(Math.abs(a.w-cw+.065)<1e-8);
    assert.equal(a.ht,.10);assert(Math.abs(a.y-p.h-.46)<1e-8);
    assert(Math.abs(v/cd+1.5-Math.round(v/cd+1.5))<1e-8);
    const neighbors=longitudinal.filter(b=>Math.abs(Math.abs(local(b)[0]-u)-cw/2)<1e-8);
    assert.equal(neighbors.length,2);
    for(const b of longitudinal)assert(Math.abs(local(b)[0]-u)>=a.w/2+b.w/2-1e-8);
    for(const b of neighbors)assert(Math.abs(Math.abs(local(b)[0]-u)-a.w/2-b.w/2)<1e-8);
   }
  // Folded curb flashing sits on the base, below the raised grid,
  // and meets the existing perimeter without overlapping its top faces.
  const flashing=rooflight.filter(a=>a.rooflightFlashing);
  assert.equal(flashing.length,4);
  assert.equal(flashing.filter(a=>a.rooflightFlashing==='long').length,2);
  assert.equal(flashing.filter(a=>a.rooflightFlashing==='end').length,2);
  for(const a of flashing){
   const [u,v]=local(a);
   assert.equal(a.mat,'black');assert.equal(a.ht,.08);
   assert(Math.abs(a.y-a.ht/2-p.h-.38)<1e-8);
   assert(Math.abs(a.y+a.ht/2-p.h-.46)<1e-8);
   if(a.rooflightFlashing==='long'){
    assert(Math.abs(a.w-curb.w)<1e-8&&Math.abs(a.d-.06)<1e-8);
    assert(Math.abs(u)<1e-8&&Math.abs(Math.abs(v)+a.d/2-curb.d/2)<1e-8);
   }else{
    assert(Math.abs(a.w-.0875)<1e-8&&Math.abs(a.d-curb.d+.12)<1e-8);
    assert(Math.abs(v)<1e-8&&Math.abs(Math.abs(u)+a.w/2-curb.w/2)<1e-8);
   }
   for(const q of [...rails,...flashing.filter(b=>b!==a)]){
    const [x,z]=local(q);
    assert(Math.abs(u-x)>=(a.w+q.w)/2-1e-8||Math.abs(v-z)>=(a.d+q.d)/2-1e-8);
   }
  }
  assert(Math.abs(curb.y-curb.ht/2-p.h)<1e-8);
  assert.equal(curb.w,16);assert.equal(curb.d,6.4);
  const panes=rooflight.filter(a=>a.mat==='glass');
  assert(panes.reduce((sum,a)=>sum+a.w*a.d,0)>90);
  for(const a of panes){
   const [u,v]=local(a),cw=(curb.w-.24)/6,cd=(curb.d-.24)/3;
   assert(Math.abs(a.w-cw+.081)<1e-8);assert(Math.abs(a.d-cd+.081)<1e-8);
   const seals=rooflight.filter(q=>q.rooflightGasket&&Math.abs(local(q)[0]-u)<cw/2&&Math.abs(local(q)[1]-v)<cd/2);
   assert.equal(seals.length,4);
   for(const q of seals){
    const [x,z]=local(q);
    assert.equal(q.mat,'black');assert.equal(q.ht,.07);
    assert(Math.abs(q.y+q.ht/2-p.h-.45)<1e-8);
    if(q.rooflightGasket==='side'){
     assert.equal(q.w,.008);assert(Math.abs(q.d-a.d-.016)<1e-8);
     assert(Math.abs(Math.abs(x-u)-(a.w+.008)/2)<1e-8&&Math.abs(z-v)<1e-8);
    }else{
     assert.equal(q.d,.008);assert(Math.abs(q.w-a.w)<1e-8);
     assert(Math.abs(Math.abs(z-v)-(a.d+.008)/2)<1e-8&&Math.abs(x-u)<1e-8);
    }
    for(const rail of rails){
     const [rx,rz]=local(rail);
     assert(Math.abs(x-rx)>=(q.w+rail.w)/2-1e-8||Math.abs(z-rz)>=(q.d+rail.d)/2-1e-8);
    }
   }
   assert(Math.abs(u/cw+2.5-Math.round(u/cw+2.5))<1e-8);
   assert(Math.abs(v/cd+1-Math.round(v/cd+1))<1e-8);
  }
  const ux=Math.cos(curb.angle),uz=-Math.sin(curb.angle),nx=Math.sin(curb.angle),nz=Math.cos(curb.angle);
  const check=(x,z)=>{
   let hit=false,min=Infinity;
   for(let i=0,j=p.ring.length-1;i<p.ring.length;j=i++){
    const a=p.ring[j],b=p.ring[i],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
    const k=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;
    min=Math.min(min,Math.hypot(x-a[0]-k*dx,z-a[1]-k*dz));
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;
   }
   return hit&&min>=2-1e-8;
  };
  for(let i=0;i<=64;i++)for(let j=0;j<=32;j++){
   const u=(i/64-.5)*curb.w,v=(j/32-.5)*curb.d;
   assert(check(curb.x+u*ux+v*nx,curb.z+u*uz+v*nz));
  }
  for(const a of rooflight){
   assert(a.roofFixture&&a.angle===curb.angle);
   const dx=a.x-curb.x,dz=a.z-curb.z;
   assert(Math.abs(dx*ux+dz*uz)+a.w/2<=curb.w/2+1e-8);
   assert(Math.abs(dx*nx+dz*nz)+a.d/2<=curb.d/2+1e-8);
   assert(a.y-a.ht/2>=p.h-1e-8);
  }
  const equipment=p.panels.filter(a=>a.roofEquipment);
  assert.equal(equipment.length,16);
  for(let unit=0;unit<4;unit++){
   const parts=equipment.filter(a=>a.roofUnit===unit);
   assert.deepEqual(parts.map(a=>a.roofEquipment),['base','housing','vent','cap']);
   let top=p.h;
   for(const a of parts){
    assert(a.roofFixture&&a.angle===curb.angle);
    assert(Math.abs(a.y-a.ht/2-top)<1e-8);
    top=a.y+a.ht/2;
    const dx=a.x-curb.x,dz=a.z-curb.z;
    assert(Math.abs(dx*nx+dz*nz)-a.d/2>curb.d/2);
    assert(Math.abs(dx*ux+dz*uz-[-.36,-.12,.12,.36][unit]*curb.w)<1e-8);
    assert(Math.abs(Math.abs(dx*nx+dz*nz)-curb.d/2-.95)<1e-8);
    for(const u of [-a.w/2,0,a.w/2])for(const v of [-a.d/2,0,a.d/2])
     assert(check(a.x+u*ux+v*nx,a.z+u*uz+v*nz));
   }
   assert(Math.abs(top-p.h-.78)<1e-8);
   const vent=parts.find(a=>a.roofEquipment==='vent');
   assert.equal(vent.w,.99);assert.equal(vent.d,.85);
   const louvers=p.panels.filter(a=>a.roofEquipmentLouver&&a.roofUnit===unit);
   assert.equal(louvers.length,12);
   for(const dy of [-.032,0,.032]){
    const level=louvers.filter(a=>Math.abs(a.y-vent.y-dy)<1e-8);
    assert.equal(level.length,4);
    for(const a of level){
     assert.equal(a.mat,'metal');assert.equal(a.ht,.014);
     assert(a.roofFixture&&a.angle===vent.angle);
     const du=(a.x-vent.x)*ux+(a.z-vent.z)*uz;
     const dv=(a.x-vent.x)*nx+(a.z-vent.z)*nz;
     assert(Math.abs(a.y-vent.y)+a.ht/2<vent.ht/2);
     assert(Math.abs(du)+a.w/2<=.52+1e-8);
     assert(Math.abs(dv)+a.d/2<=.45+1e-8);
     if(a.w===1.04){
      assert(Math.abs(du)<1e-8);
      assert(Math.abs(Math.abs(dv)-a.d/2-vent.d/2)<1e-8);
     }else{
      assert.equal(a.w,.025);assert.equal(a.d,.85);
      assert(Math.abs(dv)<1e-8);
      assert(Math.abs(Math.abs(du)-a.w/2-vent.w/2)<1e-8);
     }
     for(const i of [-a.w/2,a.w/2])for(const j of [-a.d/2,a.d/2])
      assert(check(a.x+i*ux+j*nx,a.z+i*uz+j*nz));
    }
    assert.equal(level.filter(a=>a.w===1.04).length,2);
   }
  }
  const pavilion=p.panels.filter(a=>a.roofPavilion);
  assert.equal(pavilion.length,179);
  const jambs=pavilion.filter(a=>a.roofPavilion==='glazingJamb');
  assert.equal(jambs.length,48);
  const mullions=pavilion.filter(a=>a.roofPavilion==='glazingMullion');
  assert.equal(mullions.length,24);
  const glazingRails=pavilion.filter(a=>a.roofPavilion==='glazingRail');
  assert.equal(glazingRails.length,48);
  const core=pavilion.find(a=>a.roofPavilion==='core'),roofCap=pavilion.find(a=>a.roofPavilion==='roof');
  assert(core&&roofCap);
  assert.equal(core.w,30);assert.equal(core.d,14);
  assert(Math.abs(roofCap.w-core.w-.70)<1e-8);
  assert(Math.abs(roofCap.d-core.d-.70)<1e-8);
  assert(Math.abs(roofCap.ht-.23)<1e-8);assert.equal(roofCap.mat,'black');
  const membrane=pavilion.filter(a=>a.roofPavilion==='roofMembrane');
  assert.equal(membrane.length,1);
  const finish=membrane[0],copingWidth=.12;
  assert.equal(finish.mat,'roof');assert.equal(finish.ht,.05);
  for(const key of ['x','z','angle'])assert.equal(finish[key],roofCap[key]);
  assert(Math.abs(finish.w+2*copingWidth-roofCap.w)<1e-8);
  assert(Math.abs(finish.d+2*copingWidth-roofCap.d)<1e-8);
  assert(Math.abs(finish.y-finish.ht/2-roofCap.y-roofCap.ht/2)<1e-8);
  assert(Math.abs(roofCap.y-roofCap.ht/2-p.h-2.90)<1e-8);
  const longCoping=pavilion.filter(a=>a.roofPavilion==='roofLongCoping');
  const endCoping=pavilion.filter(a=>a.roofPavilion==='roofEndCoping');
  assert.equal(longCoping.length,2);assert.equal(endCoping.length,2);
  const copingLocal=q=>[(q.x-core.x)*Math.cos(core.angle)-(q.z-core.z)*Math.sin(core.angle),
   (q.x-core.x)*Math.sin(core.angle)+(q.z-core.z)*Math.cos(core.angle)];
  for(const q of [...longCoping,...endCoping]){
   assert.equal(q.mat,'black');assert.equal(q.angle,core.angle);assert.equal(q.ht,copingWidth);
   assert(Math.abs(q.y-q.ht/2-roofCap.y-roofCap.ht/2)<1e-8);
   assert(Math.abs(q.y+q.ht/2-p.h-3.25)<1e-8);
   const [u,v]=copingLocal(q);
   if(q.roofPavilion==='roofLongCoping'){
    assert.equal(q.w,roofCap.w);assert.equal(q.d,copingWidth);assert(Math.abs(u)<1e-8);
    assert(Math.abs(Math.abs(v)-(roofCap.d-copingWidth)/2)<1e-8);
   }else{
    assert.equal(q.w,copingWidth);assert.equal(q.d,finish.d);assert(Math.abs(v)<1e-8);
    assert(Math.abs(Math.abs(u)-(roofCap.w-copingWidth)/2)<1e-8);
   }
  }
  assert(copingLocal(longCoping[0])[1]*copingLocal(longCoping[1])[1]<0);
  assert(copingLocal(endCoping[0])[0]*copingLocal(endCoping[1])[0]<0);
  assert.equal(pavilion.filter(a=>a.roofPavilion==='glass').length,24);
  assert.equal(pavilion.filter(a=>a.roofPavilion==='pier').length,28);
  const pavilionPiers=pavilion.filter(a=>a.roofPavilion==='pier');
  const pavilionGlass=pavilion.filter(a=>a.roofPavilion==='glass');
  const clayPiers=pavilionPiers.filter(a=>a.mat==='clay0');
  assert.equal(clayPiers.length,14);
  assert(clayPiers.every(a=>a.w===.44));
  for(const q of pavilionPiers){
   assert(Math.abs(q.y-q.ht/2-p.h)<1e-8);
   assert(Math.abs(q.y+q.ht/2-(roofCap.y-roofCap.ht/2))<1e-8);
   const nX=Math.sin(q.angle),nZ=Math.cos(q.angle);
   const outward=Math.abs((q.x-core.x)*nX+(q.z-core.z)*nZ);
   const half=Math.abs(Math.sin(q.angle-core.angle))>.5?core.w/2:core.d/2;
   assert(Math.abs(outward-q.d/2-half)<1e-7);
   assert(Math.abs(outward+q.d/2-half-.14)<1e-7);
  }
  for(const g of pavilionGlass){
   // +Z is the coloured face; all four pavilion elevations must face out.
   assert((g.x-core.x)*Math.sin(g.angle)+(g.z-core.z)*Math.cos(g.angle)>0);
   assert(Math.abs(g.y+g.ht/2-(roofCap.y-roofCap.ht/2))<1e-8);
   const uX=Math.cos(g.angle),uZ=-Math.sin(g.angle),nX=Math.sin(g.angle),nZ=Math.cos(g.angle);
   const adjacent=pavilionPiers.filter(q=>q.angle===g.angle&&
    Math.abs(Math.abs((q.x-g.x)*nX+(q.z-g.z)*nZ)-.03)<1e-7);
   const gap=q=>Math.abs((q.x-g.x)*uX+(q.z-g.z)*uZ)-q.w/2-g.w/2;
   assert.equal(adjacent.filter(q=>Math.abs(gap(q)-.035)<1e-7).length,2);
   const rails=glazingRails.filter(q=>q.angle===g.angle&&
    Math.abs((q.x-g.x)*uX+(q.z-g.z)*uZ)<1e-7&&
    Math.abs(Math.abs((q.x-g.x)*nX+(q.z-g.z)*nZ)-.045)<1e-7);
   assert.equal(rails.length,2);
   const middle=mullions.filter(q=>q.angle===g.angle&&
    Math.abs((q.x-g.x)*uX+(q.z-g.z)*uZ)<1e-7&&
    Math.abs((q.x-g.x)*nX+(q.z-g.z)*nZ-.045)<1e-7);
   assert.equal(middle.length,1);
   const q=middle[0];
   assert.equal(q.mat,'black');assert.equal(q.w,.065);assert.equal(q.d,.05);
   assert.equal(q.y,g.y);
   assert(Math.abs(q.ht+2*.055-g.ht)<1e-8);
   for(const r of rails)assert(Math.abs(Math.abs(r.y-q.y)-r.ht/2-q.ht/2)<1e-8);
   const sides=jambs.filter(q=>q.angle===g.angle&&
    Math.abs((q.x-g.x)*nX+(q.z-g.z)*nZ-.045)<1e-7&&
    Math.abs(Math.abs((q.x-g.x)*uX+(q.z-g.z)*uZ)-g.w/2-.0175)<1e-7);
   assert.equal(sides.length,2);
   for(const j of sides){
    assert.equal(j.mat,'black');assert.equal(j.w,.055);assert.equal(j.d,.05);
    assert.equal(j.y,g.y);assert(Math.abs(j.ht+2*.055-g.ht)<1e-8);
    assert(Math.abs(j.w/2-.0175-.010)<1e-8);
    for(const r of rails)assert(Math.abs(Math.abs(r.y-j.y)-r.ht/2-j.ht/2)<1e-8);
   }
   for(const q of rails){
    assert.equal(q.mat,'black');assert(Math.abs(q.w-g.w-.070)<1e-8);
    assert.equal(q.ht,.055);assert.equal(q.d,.05);
    assert(Math.abs(Math.abs(q.y-g.y)+q.ht/2-g.ht/2)<1e-7);
    // Rails project outward, never behind the glazing or beyond its bay.
    assert((q.x-g.x)*(g.x-core.x)+(q.z-g.z)*(g.z-core.z)>0);
   }
  }
  assert(core.x<curb.x-10);
  assert(Math.abs(core.y-core.ht/2-p.h)<1e-8);
  assert(Math.abs(finish.y+finish.ht/2-p.h-3.18)<1e-8);
  for(let u=-roofCap.w/2;u<=roofCap.w/2+1e-8;u+=roofCap.w/40)
   for(let v=-roofCap.d/2;v<=roofCap.d/2+1e-8;v+=roofCap.d/24)
    assert(check(core.x+u*ux+v*nx,core.z+u*uz+v*nz));
  for(const a of [...rooflight,...equipment]){
   const du=Math.abs((a.x-core.x)*ux+(a.z-core.z)*uz);
   const dv=Math.abs((a.x-core.x)*nx+(a.z-core.z)*nz);
   assert(du>=roofCap.w/2+a.w/2+1-1e-8||dv>=roofCap.d/2+a.d/2+1-1e-8);
  }
  // Photo-guided closed rooftop enclosure; no hole or collision change.
  const enclosure=p.panels.filter(a=>a.roofEnclosure);
  assert.equal(enclosure.length,6);
  const encBase=enclosure.find(a=>a.roofEnclosure==='base');
  assert(encBase&&encBase.x>curb.x);
  assert.equal(encBase.w,5);assert.equal(encBase.d,1.6);
  assert(Math.abs(encBase.y-encBase.ht/2-p.h)<1e-8);
  assert.equal(enclosure.filter(a=>a.roofEnclosure==='longRim').length,2);
  assert.equal(enclosure.filter(a=>a.roofEnclosure==='endRim').length,2);
  const inset=enclosure.find(a=>a.roofEnclosure==='inset');
  assert(Math.abs(inset.w-4.76)<1e-8&&Math.abs(inset.d-1.36)<1e-8);
  for(const a of enclosure){
   assert(a.roofFixture&&a.angle===curb.angle);
   const du=(a.x-encBase.x)*ux+(a.z-encBase.z)*uz;
   const dv=(a.x-encBase.x)*nx+(a.z-encBase.z)*nz;
   assert(Math.abs(du)+a.w/2<=encBase.w/2+1e-8);
   assert(Math.abs(dv)+a.d/2<=encBase.d/2+1e-8);
   for(const i of [-a.w/2,0,a.w/2])for(const j of [-a.d/2,0,a.d/2])
    assert(check(a.x+i*ux+j*nx,a.z+i*uz+j*nz));
  }
  for(const a of [...rooflight,...equipment,...pavilion]){
   const du=Math.abs((a.x-encBase.x)*ux+(a.z-encBase.z)*uz);
   const dv=Math.abs((a.x-encBase.x)*nx+(a.z-encBase.z)*nz);
   assert(du>=encBase.w/2+a.w/2+1-1e-8||dv>=encBase.d/2+a.d/2+1-1e-8);
  }
  // A compact set of six low housings on the opposite side of the rooflight.
  const vents=p.panels.filter(a=>a.roofVentCluster);
  assert.equal(vents.length,12);
  const ventBases=vents.filter(a=>a.roofVentCluster==='base');
  const ventCaps=vents.filter(a=>a.roofVentCluster==='cap');
  assert.equal(ventBases.length,6);assert.equal(ventCaps.length,6);
  for(const base of ventBases){
   const caps=ventCaps.filter(q=>q.roofVentUnit===base.roofVentUnit);
   assert.equal(caps.length,1);
   const cap=caps[0];
   assert.equal(base.mat,'black');assert.equal(cap.mat,'metal');
   assert.equal(base.angle,curb.angle);assert.equal(cap.angle,base.angle);
   assert.equal(base.x,cap.x);assert.equal(base.z,cap.z);
   assert(Math.abs(base.y-base.ht/2-p.h)<1e-8);
   assert(Math.abs(base.y+base.ht/2-cap.y+cap.ht/2)<1e-8);
   assert(Math.abs(cap.y+cap.ht/2-p.h-.34)<1e-8);
   assert.equal(cap.w,.58);assert.equal(cap.d,.58);
   for(const i of [-.29,0,.29])for(const j of [-.29,0,.29])
    assert(check(cap.x+i*ux+j*nx,cap.z+i*uz+j*nz));
   for(const q of p.panels.filter(a=>a.roofFixture&&!a.roofVentCluster&&!a.roofParapet)){
    const delta=q.angle-cap.angle,c=Math.abs(Math.cos(delta)),s=Math.abs(Math.sin(delta));
    const du=Math.abs((cap.x-q.x)*ux+(cap.z-q.z)*uz);
    const dv=Math.abs((cap.x-q.x)*nx+(cap.z-q.z)*nz);
    assert(du>=.29+(q.w*c+q.d*s)/2+.60-1e-7||dv>=.29+(q.w*s+q.d*c)/2+.60-1e-7);
   }
   for(const q of ventCaps.filter(q=>q!==cap))assert(Math.hypot(q.x-cap.x,q.z-cap.z)>=1.55-1e-7);
   if(equipment.length){
    const side=(equipment[0].x-curb.x)*nx+(equipment[0].z-curb.z)*nz;
    const ventSide=(cap.x-curb.x)*nx+(cap.z-curb.z)*nz;
    assert(side*ventSide<0);
   }
  }
  // Check the roof edge alignment, paired contact and cap clearance.
  {
   const parapets=p.panels.filter(a=>a.roofParapet);
   assert(parapets.length>0);assert.equal(parapets.length%2,0);
   const roofEdges=new Set();
   const parapetInside=(x,z)=>{
    let hit=false;
    for(let i=0,j=p.ring.length-1;i<p.ring.length;j=i++){
     const a=p.ring[j],b=p.ring[i];
     if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;
    }
    return hit;
   };
   for(const cap of parapets.filter(a=>a.roofParapet==='cap')){
    assert(!roofEdges.has(cap.roofEdge));roofEdges.add(cap.roofEdge);
    const a=p.ring[cap.roofEdge],b=p.ring[(cap.roofEdge+1)%p.ring.length];
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len,nx=uz,nz=-ux;
    assert(Math.abs(cap.x-(a[0]+b[0])/2+.14*nx)<1e-8);
    assert(Math.abs(cap.z-(a[1]+b[1])/2+.14*nz)<1e-8);
    assert(Math.abs(cap.w-len+.48)<1e-8);
    assert(Math.abs(Math.sin(cap.angle)-nx)<1e-8);assert(Math.abs(Math.cos(cap.angle)-nz)<1e-8);
    assert.equal(cap.d,.20);assert.equal(cap.ht,.06);assert.equal(cap.mat,'black');
    const walls=parapets.filter(q=>q.roofEdge===cap.roofEdge&&q.roofParapet==='wall');
    assert.equal(walls.length,1);
    const q=walls[0];assert.equal(q.x,cap.x);assert.equal(q.z,cap.z);assert.equal(q.w,cap.w);
    assert.equal(q.angle,cap.angle);assert.equal(q.d,.16);assert.equal(q.ht,.36);assert.equal(q.mat,'black');
    assert(Math.abs(q.y-q.ht/2-p.h)<1e-8);
    assert(Math.abs(q.y+q.ht/2-cap.y+cap.ht/2)<1e-8);
    assert(cap.y+cap.ht/2<p.h+.51);
    for(let i=0;i<=Math.ceil(cap.w/.25);i++){
     const u=-cap.w/2+cap.w*i/Math.ceil(cap.w/.25);
     for(const v of [-.10,.10])assert(parapetInside(cap.x+ux*u+nx*v,cap.z+uz*u+nz*v));
    }
   }
   assert.equal(roofEdges.size*2,parapets.length);
  }
  const clay=p.panels.filter(a=>!a.roofPavilion&&/^clay[0-3]$/.test(a.mat));
  for(const a of clay){
   const f=Math.floor(a.y/(p.h/5));if(f===0)continue;
   const dy=(f%2===1?1:-1)*p.h/5;
   assert(clay.some(q=>q.mat===a.mat&&q.edge===a.edge&&Math.abs(q.t-a.t)<1e-8&&Math.abs(q.y-a.y-dy)<1e-8));
  }
  assert.equal(new Set(clay.map(a=>a.mat)).size,4);
  assert.equal(p.lowerRing.length,p.ring.length);
  const shifts=p.lowerRing.map((q,i)=>Math.hypot(q[0]-p.ring[i][0],q[1]-p.ring[i][1]));
  assert(shifts.some(d=>d>1.2));assert(shifts.every(d=>d<=1.250001));
  assert(shifts.some(d=>d===0));assert.equal(p.splitY,p.h*2/5);
  assert(clay.some(a=>a.y<p.h/5));
  const lamps=p.panels.filter(a=>a.mat==='soffitLight');assert(lamps.length>0);
  assert.equal(lamps.length,21);
  assert(lamps.every(a=>Math.abs(a.y+a.ht/2-p.splitY)<1e-8&&a.y>p.splitY-.1));
  const inRing=(ring,x,z)=>{
   let hit=false;
   for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;
   }
   return hit;
  };
  for(const lamp of lamps){
   const c=Math.cos(lamp.angle),s=Math.sin(lamp.angle);
   for(let i=0;i<=10;i++)for(let j=0;j<=4;j++){
    const u=(lamp.w+.02)*(i/10-.5),v=(lamp.d+.02)*(j/4-.5);
    const x=lamp.x+c*u+s*v,z=lamp.z-s*u+c*v;
    assert(inRing(p.ring,x,z));assert(!inRing(p.lowerRing,x,z));
   }
  }
  // Verify each shifted edge stays within the authoritative polygon (including its boundary).
  const inside=([x,z])=>{
   let hit=false;
   for(let i=0,j=p.ring.length-1;i<p.ring.length;j=i++){
    const a=p.ring[j],b=p.ring[i],dx=b[0]-a[0],dz=b[1]-a[1];
    const k=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
    if(Math.hypot(x-a[0]-k*dx,z-a[1]-k*dz)<1e-6)return true;
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;
   }
   return hit;
  };
  p.lowerRing.forEach((a,i)=>{const b=p.lowerRing[(i+1)%p.lowerRing.length];for(let k=0;k<=20;k++)assert(inside([a[0]+(b[0]-a[0])*k/20,a[1]+(b[1]-a[1])*k/20]));});
  assert.equal(p.panels.filter(a=>a.mat==='metal'&&a.d===.075).length,2);
  // The upper east clay strips receive paired dark reveals, in the bay
  // margins and behind the clay face. Check shifted lower-ring geometry too.
  const eastMax=Math.max(...p.ring.map(q=>q[0]));
  const reveals=p.panels.filter(a=>a.mat==='black'&&a.d===.095);
  let expectedReveals=0;
  for(const a of clay){
   const q=p.ring[a.edge],r=p.ring[(a.edge+1)%p.ring.length],len=Math.hypot(r[0]-q[0],r[1]-q[1]);
   if(a.y<p.h/5||(q[0]+r[0])/2<=eastMax-16||(r[1]-q[1])/len<=.35)continue;
   const n=Math.max(1,Math.round(len/2.35)),margin=Math.min(.12,len/n*.07);
   if(margin<.064)continue;
   const lower=a.y+a.ht/2<=p.splitY+1e-8;
   const lq=p.lowerRing[a.edge],lr=p.lowerRing[(a.edge+1)%p.lowerRing.length];
   const scale=lower?Math.hypot(lr[0]-lq[0],lr[1]-lq[1])/len:1;
   const along=j=>(j.x-a.x)*Math.cos(a.angle)-(j.z-a.z)*Math.sin(a.angle);
   const normal=j=>(j.x-a.x)*Math.sin(a.angle)+(j.z-a.z)*Math.cos(a.angle);
   const pair=reveals.filter(j=>j.edge===a.edge&&Math.abs(j.y-a.y)<1e-8&&Math.abs(Math.abs(along(j))-a.w/2-.032*scale)<1e-7);
   assert.equal(pair.length,2);expectedReveals+=2;
   assert(along(pair[0])*along(pair[1])<0);
   for(const j of pair){
    assert(Math.abs(j.w-.064*scale)<1e-8);
    assert(Math.abs(j.ht-a.ht+.08)<1e-8);
    assert(Math.abs(normal(j)-(.075-(a.d/2+.045)))<1e-7);
    assert(normal(j)+j.d/2<a.d/2);
    assert(Math.abs(along(j))+j.w/2<=a.w/2+margin*scale+1e-8);
   }
  }
  assert(expectedReveals>0);assert.equal(reveals.length,expectedReveals);
  // Curved-end upper clay relief is deeper, with aligned face joints.
  let deepCount=0;
  for(const a of clay){
   const f=Math.floor(a.y/(p.h/5)),q=p.ring[a.edge],r=p.ring[(a.edge+1)%p.ring.length],len=Math.hypot(r[0]-q[0],r[1]-q[1]);
   const deep=f>=2&&(q[0]+r[0])/2>eastMax-16&&(r[1]-q[1])/len>.35;
   const base=Number(a.mat.slice(-1))>=2?.23:.15;
   assert(Math.abs(a.d-base-(deep?.18:0))<1e-8);
   if(!deep)continue;
   deepCount++;
   const nx=Math.sin(a.angle),nz=Math.cos(a.angle),ux=Math.cos(a.angle),uz=-Math.sin(a.angle);
   const shellX=q[0]+ux*a.t,shellZ=q[1]+uz*a.t;
   assert(Math.abs((a.x-shellX)*nx+(a.z-shellZ)*nz-a.d/2-.045)<1e-7);
   const along=j=>(j.x-a.x)*ux+(j.z-a.z)*uz;
   const normal=j=>(j.x-a.x)*nx+(j.z-a.z)*nz;
   const joints=p.panels.filter(j=>j.mat==='clayJoint'&&j.edge===a.edge&&Math.abs(along(j))<a.w/2&&Math.abs(j.y-a.y)<a.ht/2);
   assert.equal(joints.length,Number(a.mat.slice(-1))%2===0?3:5);
   for(const j of joints){
    assert(Math.abs(normal(j)-a.d/2-.007)<1e-7);
    assert(Math.abs(along(j))+j.w/2<=a.w/2+1e-7);
   }
  }
  assert(deepCount>0);
  // Wrap the existing face courses around the two sides of each deep clay strip.
  const sideJoints=p.panels.filter(a=>a.claySideJoint);
  assert.equal(sideJoints.length,deepCount*4);
  for(const a of clay){
   const f=Math.floor(a.y/(p.h/5)),q=p.ring[a.edge],r=p.ring[(a.edge+1)%p.ring.length],len=Math.hypot(r[0]-q[0],r[1]-q[1]);
   if(f<2||(q[0]+r[0])/2<=eastMax-16||(r[1]-q[1])/len<=.35)continue;
   const along=j=>(j.x-a.x)*Math.cos(a.angle)-(j.z-a.z)*Math.sin(a.angle);
   const normal=j=>(j.x-a.x)*Math.sin(a.angle)+(j.z-a.z)*Math.cos(a.angle);
   const wrap=sideJoints.filter(j=>j.edge===a.edge&&Math.abs(Math.abs(along(j))-a.w/2-.007)<1e-7&&Math.abs(j.y-a.y)<a.ht/2&&Math.abs(normal(j))<1e-7);
   assert.equal(wrap.length,4);
   for(const side of [-1,1])for(const k of [-.16,.17]){
    const matches=wrap.filter(j=>Math.sign(along(j))===side&&Math.abs(j.y-a.y-k*p.h/5)<1e-7);
    assert.equal(matches.length,1);
    const j=matches[0];
    assert.equal(j.mat,'clayJoint');
    assert(Math.abs(j.angle-a.angle-Math.PI/2)<1e-8);
    assert(Math.abs(j.w-a.d+.03)<1e-8);
    assert.equal(j.ht,.016);assert.equal(j.d,.016);
    assert(Math.abs(normal(j))+j.w/2<a.d/2);
    assert(Math.abs(along(j))-j.d/2<a.w/2);
    assert(Math.abs(j.y-a.y)+j.ht/2<a.ht/2);
   }
  }
  // The dark closure is on the upper ring even though it straddles splitY.
  const closures=p.panels.filter(a=>a.claySoffit);
  const projecting=clay.filter(a=>{
   const q=p.ring[a.edge],r=p.ring[(a.edge+1)%p.ring.length],len=Math.hypot(r[0]-q[0],r[1]-q[1]);
   return Math.floor(a.y/(p.h/5))===2&&(q[0]+r[0])/2>eastMax-16&&(r[1]-q[1])/len>.35;
  });
  assert(projecting.length>0);assert.equal(closures.length,projecting.length);
  for(const a of projecting){
   const matches=closures.filter(q=>q.edge===a.edge&&q.t===a.t);
   assert.equal(matches.length,1);
   const q=matches[0],nx=Math.sin(a.angle),nz=Math.cos(a.angle);
   assert.equal(q.mat,'black');assert.equal(q.angle,a.angle);
   assert.equal(q.y,p.splitY);assert.equal(q.ht,.14);
   assert(Math.abs(q.y+q.ht/2-(a.y-a.ht/2))<1e-8);
   assert(Math.abs(q.w-(a.w-.04))<1e-8);
   assert(Math.abs(q.d-(a.d+.04))<1e-8);
   const normal=(q.x-a.x)*nx+(q.z-a.z)*nz;
   assert(Math.abs(normal+.045)<1e-7);
   assert(normal+q.d/2<a.d/2);
   assert(Math.abs((q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle))<1e-7);
  }
  const capTransoms=p.panels.filter(a=>a.mat==='black'&&a.ht===.052&&a.d===.11);
  assert(capTransoms.length>0);
  const maxX=Math.max(...p.ring.map(q=>q[0]));
  for(const a of capTransoms){
   const q=p.ring[a.edge],r=p.ring[(a.edge+1)%p.ring.length];
   assert((q[0]+r[0])/2>maxX-16&&Math.sin(a.angle)>.35&&a.y>p.h/5);
   const glazing=p.panels.filter(g=>g.mat==='glass'&&g.edge===a.edge&&Math.abs(g.t-a.t)<1e-8&&Math.abs(g.y-a.y)<g.ht/2);
   assert.equal(glazing.length,1);
   const g=glazing[0];
   const normalOffset=(a.x-g.x)*Math.sin(g.angle)+(a.z-g.z)*Math.cos(g.angle);
   assert(Math.abs(normalOffset-.075)<1e-7);
   assert(Math.abs(normalOffset-a.d/2-.020)<1e-7);
   assert(Math.abs(normalOffset+a.d/2-.130)<1e-7);
   const jambs=p.panels.filter(j=>j.mat==='black'&&j.d===.11&&j.edge===g.edge&&Math.abs(j.y-g.y)<1e-8&&Math.abs(j.t-g.t)<g.w/2+.10);
   const edgeLength=ring=>{const a=ring[g.edge],b=ring[(g.edge+1)%ring.length];return Math.hypot(b[0]-a[0],b[1]-a[1]);};
   const scale=g.y+g.ht/2<=p.splitY+1e-8?edgeLength(p.lowerRing)/edgeLength(p.ring):1;
   if(jambs.length===2){
    assert(Math.abs(a.w-(g.w-.18*scale))<1e-8);
    const along=j=>(j.x-g.x)*Math.cos(g.angle)-(j.z-g.z)*Math.sin(g.angle);
    const normal=j=>(j.x-g.x)*Math.sin(g.angle)+(j.z-g.z)*Math.cos(g.angle);
    assert(along(jambs[0])*along(jambs[1])<0);
    const rails=p.panels.filter(j=>j.mat==='black'&&j.ht===.055&&j.d===.11&&j.edge===g.edge&&Math.abs(j.t-g.t)<1e-8&&Math.abs(j.y-g.y)<g.ht/2);
    assert.equal(rails.length,2);
    assert((rails[0].y-g.y)*(rails[1].y-g.y)<0);
    const centers=p.panels.filter(j=>j.gatesUpperMullion&&j.edge===g.edge&&Math.abs(j.t-g.t)<1e-8&&Math.abs(j.y-g.y)<1e-8);
    assert.equal(centers.length,1);
    const center=centers[0];
    assert.equal(center.mat,'black');assert.equal(center.d,.13);
    assert(Math.abs(center.w-.055*scale)<1e-8);
    assert(Math.abs(along(center))<1e-7);
    assert(Math.abs(normal(center)-.055)<1e-7);
    assert(Math.abs(center.ht-g.ht+.11)<1e-8);
    const lower=rails.reduce((a,b)=>a.y<b.y?a:b),upper=rails.reduce((a,b)=>a.y>b.y?a:b);
    assert(Math.abs(center.y-center.ht/2-lower.y-lower.ht/2)<1e-8);
    assert(Math.abs(center.y+center.ht/2-upper.y+upper.ht/2)<1e-8);
    for(const j of rails){
     assert(Math.abs(j.w-(g.w-.18*scale))<1e-8);
     for(const jamb of jambs)assert(Math.abs(Math.abs(along(jamb))-jamb.w/2-j.w/2)<1e-7);
     assert(Math.abs(Math.abs(j.y-g.y)+j.ht/2-g.ht/2)<1e-8);
     assert(Math.abs(normal(j)-.075)<1e-7);
    }
    for(const j of jambs){
     assert(Math.abs(Math.abs(along(j))-j.w/2-a.w/2)<1e-7);
     assert(Math.abs(j.ht-g.ht)<1e-8);
     assert(Math.abs(normal(j)-.075)<1e-7);
     assert(Math.abs(j.w-.09*scale)<1e-8);
     assert(Math.abs(Math.abs(along(j))+j.w/2-g.w/2)<1e-7);
     assert(Math.abs(along(j))>g.w*.35);
    }
   }else{assert.equal(jambs.length,0);assert.equal(g.w,a.w);}

  }
  const eyebrows=p.panels.filter(a=>a.mat==='black'&&a.d===.42);
  assert(eyebrows.length>0);assert(eyebrows.every(a=>a.y>p.splitY));
  assert.equal(p.panels.filter(a=>a.mat==='black'&&a.d===.08&&a.ht===.14).length,eyebrows.length);
  assert(p.panels.some(a=>a.mat==='black'&&a.d===.14&&a.y<p.h/5));
  const fh=p.h/5,blocks=clay.filter(a=>a.y<fh&&[.36,.64].some(k=>Math.abs(a.ht-fh*k)<1e-8));
  const low=blocks.filter(a=>Math.abs(a.ht-fh*.36)<1e-8),tall=blocks.filter(a=>Math.abs(a.ht-fh*.64)<1e-8);
  assert(low.length>0&&tall.length>0);
  assert(low.every(a=>Math.abs(a.y-fh*.20)<1e-8));
  assert(tall.every(a=>Math.abs(a.y-fh*.64)<1e-8));
  assert(blocks.every(a=>a.y-a.ht/2>=0&&a.y+a.ht/2<fh));
  for(const a of low){
   const glass=p.panels.filter(j=>j.mat==='lobby'&&j.edge===a.edge&&Math.abs(j.t-a.t)<1e-8);
   assert.equal(glass.length,1);
   assert(glass[0].y-glass[0].ht/2>a.y+a.ht/2);
   assert(glass[0].y+glass[0].ht/2<fh);
   const g=glass[0];
   assert.equal(g.gatesLowWindow,'pane');
   // Recessed riser meets both the clay and window; cap closes the horizontal
   // projection without changing the glazing, collision ring or material set.
   const sill=p.panels.filter(q=>q.gatesLowSill&&q.edge===a.edge&&Math.abs(q.t-a.t)<1e-8);
   assert.equal(sill.length,2);
   const riser=sill.find(q=>q.gatesLowSill==='riser'),cap=sill.find(q=>q.gatesLowSill==='cap');
   assert(riser&&cap);
   const outward=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
   const lateral=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
   for(const q of sill){
    assert.equal(q.mat,'black');assert.equal(q.angle,a.angle);
    assert(Math.abs(q.w-a.w)<1e-8);assert(Math.abs(lateral(q))<1e-8);
    assert(Math.abs(q.y-q.ht/2-(a.y+a.ht/2))<1e-8);
   }
   assert(Math.abs(riser.y+riser.ht/2-(g.y-g.ht/2))<1e-8);
   assert(Math.abs(outward(riser)+riser.d/2-outward(cap)+cap.d/2)<1e-8);
   assert(Math.abs(outward(cap)+cap.d/2-a.d/2)<1e-8);
   assert(cap.y+cap.ht/2<g.y-g.ht/2);
   const along=q=>(q.x-g.x)*Math.cos(g.angle)-(q.z-g.z)*Math.sin(g.angle);
   const normal=q=>(q.x-g.x)*Math.sin(g.angle)+(q.z-g.z)*Math.cos(g.angle);
   const trim=p.panels.filter(q=>q.gatesLowWindow&&q!==g&&q.edge===g.edge&&Math.abs(q.y-g.y)<g.ht/2+1e-7&&Math.abs(along(q))+q.w/2<=g.w/2+1e-7);
   const jambs=trim.filter(q=>q.gatesLowWindow==='jamb'),rails=trim.filter(q=>q.gatesLowWindow==='rail');
   const bars=trim.filter(q=>q.gatesLowWindow==='transom'),mullions=trim.filter(q=>q.gatesLowWindow==='mullion');
   assert.deepEqual([jambs.length,rails.length,bars.length,mullions.length],[2,2,3,2]);
   for(const q of trim){
    assert.equal(q.mat,'black');assert(q.w>0&&q.ht>0&&q.d>0);
    assert(Math.abs(q.y-g.y)+q.ht/2<=g.ht/2+1e-7);
    assert(Math.abs(along(q))+q.w/2<=g.w/2+1e-7);
   }
   for(const q of jambs){
    assert(Math.abs(normal(q)-.065)<1e-7);
    assert(Math.abs(Math.abs(along(q))+q.w/2-g.w/2)<1e-7);
    for(const h of rails)assert(Math.abs(Math.abs(along(q))-q.w/2-h.w/2)<1e-7);
   }
   for(const q of rails){
    assert(Math.abs(Math.abs(q.y-g.y)+q.ht/2-g.ht/2)<1e-7);
    for(const v of mullions)assert(Math.abs(Math.abs(q.y-v.y)-q.ht/2-v.ht/2)<1e-7);
   }
   const chain=[...jambs,...bars,...mullions].sort((a,b)=>along(a)-along(b));
   for(const q of trim){assert.equal(q.d,.10);assert(Math.abs(normal(q)-.065)<1e-7);}
   for(let i=1;i<chain.length;i++)assert(Math.abs(along(chain[i])-chain[i].w/2-along(chain[i-1])-chain[i-1].w/2)<1e-7);
  }
  // The tall clay blocks keep a dark framed recess entirely below their base.
  for(const a of tall){
   const pane=p.panels.filter(g=>g.mat==='glass'&&g.edge===a.edge&&Math.abs(g.t-a.t)<1e-8&&g.y<fh);
   assert.equal(pane.length,1);
   const g=pane[0];
   assert(Math.abs(g.y-g.ht/2-.56)<1e-8);
   assert(Math.abs(g.y+g.ht/2-(a.y-a.ht/2-.08))<1e-8);
   assert(g.w<a.w);
   const heads=p.panels.filter(q=>q.gatesHangingHead&&q.edge===a.edge&&Math.abs(q.t-a.t)<1e-8);
   assert.equal(heads.length,1);
   const head=heads[0];
   assert.equal(head.mat,'black');assert.equal(head.angle,g.angle);
   assert(Math.abs(head.w-g.w)<1e-8);
   assert(Math.abs(head.y-head.ht/2-(g.y+g.ht/2))<1e-8);
   assert(Math.abs(head.y+head.ht/2-(a.y-a.ht/2))<1e-8);
   const headNormal=q=>(q.x-g.x)*Math.sin(g.angle)+(q.z-g.z)*Math.cos(g.angle);
   assert(Math.abs(headNormal(head)+head.d/2-headNormal(a)-a.d/2)<1e-8);
   assert(headNormal(head)-head.d/2<g.d/2);
   assert(Math.abs((head.x-g.x)*Math.cos(g.angle)-(head.z-g.z)*Math.sin(g.angle))<1e-8);
   const along=q=>(q.x-g.x)*Math.cos(g.angle)-(q.z-g.z)*Math.sin(g.angle);
   const normal=q=>(q.x-g.x)*Math.sin(g.angle)+(q.z-g.z)*Math.cos(g.angle);
   const frame=p.panels.filter(q=>q.mat==='black'&&q.d===.105&&q.edge===g.edge&&Math.abs(q.y-g.y)<g.ht/2+1e-8&&Math.abs(along(q))<=g.w/2+1e-8&&Math.abs(normal(q)-.07)<1e-8);
   assert.equal(frame.length,4);
   const jambs=frame.filter(q=>Math.abs(q.y-g.y)<1e-8),rails=frame.filter(q=>Math.abs(q.y-g.y)>1e-8);
   assert.equal(jambs.length,2);assert.equal(rails.length,2);
   assert(Math.abs(Math.min(...rails.map(q=>q.y-q.ht/2))-.56)<1e-8);
   assert(along(jambs[0])*along(jambs[1])<0);
   assert((rails[0].y-g.y)*(rails[1].y-g.y)<0);
   for(const q of frame){assert(Math.abs(q.y-g.y)+q.ht/2<=g.ht/2+1e-8);assert(Math.abs(along(q))+q.w/2<=g.w/2+1e-8);}
  }
  for(const a of blocks){
   const rows=p.panels.filter(j=>j.mat==='clayJoint'&&j.ht===.016&&j.edge===a.edge&&Math.abs(j.t-a.t)<1e-8&&Math.abs(j.y-a.y)<a.ht/2).sort((j,k)=>j.y-k.y);
   const courses=Math.max(2,Math.ceil(a.ht/.65));
   assert.equal(rows.length,courses-1);
   for(let k=0;k<rows.length;k++){
    assert(Math.abs(rows[k].y-(a.y+a.ht*((k+1)/courses-.5)))<1e-8);
    assert(rows[k].w<a.w);
    assert(rows[k].y-rows[k].ht/2>a.y-a.ht/2&&rows[k].y+rows[k].ht/2<a.y+a.ht/2);
   }
   const joints=p.panels.filter(j=>j.mat==='clayJoint'&&j.edge===a.edge&&Math.abs(j.t-a.t)<1e-8&&Math.abs(j.y-a.y)<1e-8);
   assert(joints.some(j=>Math.abs(j.ht-(a.ht-.08))<1e-8));
  }
  // The lower-ring scale must not stretch the world-space return seam depth.
  const lowerWrap=p.panels.filter(a=>a.lowerClaySideJoint);
  assert.equal(lowerWrap.length,blocks.reduce((n,a)=>n+2*(Math.max(2,Math.ceil(a.ht/.65))-1),0));
  for(const a of blocks){
   const along=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
   const normal=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
   const courses=Math.max(2,Math.ceil(a.ht/.65));
   const matches=lowerWrap.filter(q=>q.edge===a.edge&&Math.abs(Math.abs(along(q))-a.w/2-.007)<1e-7&&Math.abs(normal(q))<1e-7&&Math.abs(q.y-a.y)<a.ht/2);
   assert.equal(matches.length,2*(courses-1));
   for(let k=1;k<courses;k++)for(const side of [-1,1]){
    const hits=matches.filter(q=>Math.sign(along(q))===side&&Math.abs(q.y-(a.y+a.ht*(k/courses-.5)))<1e-8);
    assert.equal(hits.length,1);
    const q=hits[0];
    assert.equal(q.mat,'clayJoint');
    assert(Math.abs(q.angle-a.angle-Math.PI/2)<1e-8);
    assert(Math.abs(q.w-(a.d-.03))<1e-8);
    assert.equal(q.ht,.016);assert.equal(q.d,.016);
    assert(Math.abs(along(q))-q.d/2<a.w/2);
    assert(Math.abs(normal(q))+q.w/2<a.d/2);
   }
  }
  // The recessed east ground-floor metal base meets its paired pane.
  const bases=p.panels.filter(a=>a.gatesEastBase);
  assert(bases.length>0);
  for(const a of bases){
   const matches=p.panels.filter(q=>q.mat==='lobby'&&q.edge===a.edge&&q.t===a.t&&Math.abs(q.y-fh*.65)<1e-8&&Math.abs(q.ht-fh*.54)<1e-8);
   assert.equal(matches.length,1);
   const q=matches[0];
   assert.equal(a.mat,'black');assert.equal(a.w,q.w);assert.equal(a.angle,q.angle);
   assert(Math.abs(a.y+a.ht/2-(q.y-q.ht/2))<1e-8);
   assert(Math.abs(a.y-a.ht/2-fh*.01)<1e-8);
   assert.equal(a.d,.14);
   assert(Math.abs((a.x-q.x)*Math.sin(a.angle)+(a.z-q.z)*Math.cos(a.angle)-.02)<1e-7);
   const along=j=>(j.x-q.x)*Math.cos(q.angle)-(j.z-q.z)*Math.sin(q.angle);
   const normal=j=>(j.x-q.x)*Math.sin(q.angle)+(j.z-q.z)*Math.cos(q.angle);
   const length=ring=>{const u=ring[q.edge],v=ring[(q.edge+1)%ring.length];return Math.hypot(v[0]-u[0],v[1]-u[1]);};
   const scale=length(p.lowerRing)/length(p.ring);
   const trim=p.panels.filter(j=>j.gatesEastFrame&&j.edge===q.edge&&Math.abs(along(j))+j.w/2<=q.w/2+1e-7&&Math.abs(j.y-q.y)+j.ht/2<=q.ht/2+1e-7);
   const jambs=trim.filter(j=>j.gatesEastFrame==='jamb'),rails=trim.filter(j=>j.gatesEastFrame==='rail');
   const bars=trim.filter(j=>j.gatesEastFrame==='transom'),center=trim.filter(j=>j.gatesEastFrame==='center');
   assert.equal(center.length,1);
   assert.equal(bars.length,q.w/scale>=1.65?4:2);
   const nominal=q.w/scale>.42?.06:0;
   assert.equal(jambs.length,nominal?2:0);assert.equal(rails.length,nominal?2:0);
   const verticals=trim.filter(j=>j.gatesEastFrame==='center'||j.gatesEastFrame==='mullion');
   // In the lower-ring tangent frame, all transom pieces plus the continuous
   // vertical bars exactly tile the opening (no gaps or intersecting boxes).
   const spans=[...bars,...verticals].map(j=>[along(j)-j.w/2,along(j)+j.w/2]).sort((a,b)=>a[0]-b[0]);
   assert(Math.abs(spans[0][0]+q.w/2-nominal*scale)<1e-7);
   assert(Math.abs(spans.at(-1)[1]-q.w/2+nominal*scale)<1e-7);
   for(let i=1;i<spans.length;i++)assert(Math.abs(spans[i][0]-spans[i-1][1])<1e-7);
   for(const j of [...bars,...verticals,...jambs,...rails])
    assert(Math.abs(normal(j)+j.d/2-.13)<1e-7);
   for(const j of bars){
    assert(Math.abs(j.y-q.y-q.ht*.20)<1e-7);assert.equal(j.ht,.045);assert.equal(j.d,.085);
   }
   for(const j of jambs){
    assert(Math.abs(j.w-nominal*scale)<1e-7);
    assert(Math.abs(Math.abs(along(j))+j.w/2-q.w/2)<1e-7);
    assert(Math.abs(normal(j)-.075)<1e-7);
    assert(Math.abs(j.ht-q.ht)<1e-7);
    for(const h of rails)assert(Math.abs(Math.abs(along(j))-j.w/2-h.w/2)<1e-7);
   }
   for(const j of rails){
    assert(Math.abs(Math.abs(j.y-q.y)+j.ht/2-q.ht/2)<1e-7);
    assert(Math.abs(j.ht-nominal)<1e-7);
    assert(Math.abs(normal(j)-.075)<1e-7);
   }
   const mullions=trim.filter(j=>j.gatesEastFrame==='mullion');
   assert.equal(mullions.length,q.w/scale>=1.65?2:0);
   for(const j of [...mullions,...center]){
    assert(Math.abs(j.ht-(q.ht-2*nominal))<1e-7);
    for(const h of rails)assert(Math.abs(Math.abs(h.y-j.y)-h.ht/2-j.ht/2)<1e-7);
   }
  }
  const transoms=p.panels.filter(a=>a.mat==='black'&&a.ht===.045&&a.d===.085);
  const sideMullions=p.panels.filter(a=>a.mat==='black'&&a.w<.05&&a.d===.075);
  assert(transoms.length>0);assert(sideMullions.length>0);
  assert(transoms.every(a=>a.y<fh));assert(sideMullions.every(a=>a.y<fh));
 }
 if(p.profile.kind==='ieb'){
   // Wide flush-window frame fits each pane and has no coplanar crossing.
   const broad=p.panels.filter(a=>a.iebBroadFrame);
   const broadPanes=broad.filter(a=>a.iebBroadFrame==='pane');
   assert(broadPanes.length>0);
   assert.equal(broad.length,broadPanes.length*6);
   for(const a of broadPanes){
    const u=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
    const v=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
    const frame=broad.filter(q=>q.iebBroadFrame!=='pane'&&q.angle===a.angle&&Math.abs(v(q)-.04)<1e-7&&Math.abs(u(q))<a.w/2&&Math.abs(q.y-a.y)<a.ht/2);
    assert.equal(frame.length,5);
    const jambs=frame.filter(q=>q.iebBroadFrame==='jamb'),rails=frame.filter(q=>q.iebBroadFrame==='rail'),mid=frame.filter(q=>q.iebBroadFrame==='mullion');
    assert.equal(jambs.length,2);assert.equal(rails.length,2);assert.equal(mid.length,1);
    for(const q of frame){assert.equal(q.mat,'iebTrim');assert.equal(q.d,.07);}
    for(const q of jambs){assert(Math.abs(Math.abs(u(q))+q.w/2-a.w/2)<1e-7);assert.equal(q.ht,a.ht);assert.equal(q.y,a.y);}
    for(const q of rails){assert(Math.abs(q.w+.09-a.w)<1e-7);assert(Math.abs(Math.abs(q.y-a.y)+q.ht/2-a.ht/2)<1e-7);assert(Math.abs(u(q))<1e-7);}
    assert(Math.abs(mid[0].ht+.10-a.ht)<1e-7);assert.equal(mid[0].y,a.y);assert(Math.abs(u(mid[0]))<1e-7);
   }
   // Upper flush glazing transoms meet the existing frame without overlap.
   {
    const upper=broadPanes.filter(a=>a.y>p.h/p.profile.floors&&a.w>.135);
    const bars=p.panels.filter(q=>q.iebBroadTransom);
    assert(upper.length>0);
    assert.equal(bars.length,upper.length*2);
    for(const a of upper){
     const u=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
     const v=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
     const pair=bars.filter(q=>q.angle===a.angle&&Math.abs(v(q)-.04)<1e-7&&Math.abs(u(q))<a.w/2&&Math.abs(q.y-a.y+a.ht*.12)<1e-7);
     assert.equal(pair.length,2);
     assert(u(pair[0])*u(pair[1])<0);
     for(const q of pair){
      assert.equal(q.mat,'iebTrim');assert.equal(q.ht,.05);assert.equal(q.d,.07);
      assert(Math.abs(Math.abs(u(q))-q.w/2-.0225)<1e-7);
      assert(Math.abs(Math.abs(u(q))+q.w/2-(a.w/2-.045))<1e-7);
      assert(Math.abs(q.y-a.y)+q.ht/2<a.ht/2-.05);
     }
    }
   }
   const fascia=p.panels.filter(a=>a.iebEntryCanopy==='fascia');
   const lamps=p.panels.filter(a=>a.iebEntryCanopy==='light');
   assert.equal(fascia.length,1);
   const f=fascia[0], cap=p.panels.filter(a=>a.iebEntryCanopy==='cap'), soffits=p.panels.filter(a=>a.iebEntryCanopy==='soffit');
   assert.equal(cap.length,1);assert.equal(soffits.length,1);
   const c=cap[0], s=soffits[0];
   assert.equal(c.mat,'black');assert.equal(s.mat,'plinth');
   assert.equal(c.ht,.18);assert.equal(s.ht,.04);
   assert.equal(c.w,f.w);assert.equal(s.w,c.w);
   assert.equal(c.d,.72);assert.equal(s.d,c.d);
   assert.equal(c.x,s.x);assert.equal(c.z,s.z);assert.equal(c.angle,s.angle);assert.equal(c.angle,f.angle);
   assert(Math.abs(c.y-c.ht/2-(s.y+s.ht/2))<1e-8);
   // Reconstruct the prior envelope for existing fascia and fixture checks.
   const canopy={...c,y:c.y-.02,ht:.22};
   assert(Math.abs(c.y+c.ht/2-(canopy.y+canopy.ht/2))<1e-8);
   assert(Math.abs(s.y-s.ht/2-(canopy.y-canopy.ht/2))<1e-8);
   assert.equal(f.mat,'iebTrim');
   const tangent=q=>-(q.x-canopy.x)*Math.cos(canopy.angle)+(q.z-canopy.z)*Math.sin(canopy.angle);
   const normal=q=>(q.x-canopy.x)*Math.sin(canopy.angle)+(q.z-canopy.z)*Math.cos(canopy.angle);
   assert(Math.abs(normal(f)-.34)<1e-8);
   assert(Math.abs(tangent(f))<1e-8);
   assert(Math.abs(f.y-f.ht/2-(canopy.y-canopy.ht/2))<1e-8);
   const inscription='INTERDISCIPLINARY ENGINEERING BUILDING';
   const sign=p.panels.filter(q=>q.iebEntrySign);
   assert.equal(sign.length,176);
   // Reconstruct the actual seven-by-five cells independently of the
   // solid-stroke packing. Exactly one stroke per occupied cell, zero otherwise.
   // Explicit row lists: these are a fixed visual regression fixture, not
   // generated from the production alphabet.
   const cells={I:[31,4,4,4,4,4,31],N:[17,25,25,21,19,19,17],T:[31,4,4,4,4,4,4],E:[31,16,16,30,16,16,31],R:[30,17,17,30,20,18,17],D:[30,17,17,17,17,17,30],S:[15,16,16,14,1,1,30],C:[15,16,16,16,16,16,15],P:[30,17,17,30,16,16,16],L:[16,16,16,16,16,16,31],A:[14,17,17,31,17,17,17],Y:[17,17,10,4,4,4,4],G:[14,17,16,23,17,17,15],B:[30,17,17,30,17,17,30],U:[17,17,17,17,17,17,14]};
   const columns=inscription.length*6-1,sx=Math.min(.012,(f.w-.24)/columns),sy=.012;
   for(let k=0;k<inscription.length;k++)for(let row=0;row<7;row++)for(let col=0;col<5;col++){
    const x=(k*6+col+.5-columns/2)*sx,y=f.y+(3-row)*sy;
    const count=sign.filter(q=>q.signGlyph===k&&Math.abs(-tangent(q)-x)<q.w/2-1e-9&&Math.abs(q.y-y)<q.ht/2-1e-9).length;
    assert.equal(count,((cells[inscription[k]]?.[row]||0)&(16>>col))?1:0);
   }
   const glyphIndices=[...new Set(sign.map(q=>q.signGlyph))];
   assert.deepEqual(glyphIndices,Array.from(inscription,(_,i)=>i).filter(i=>inscription[i]!==' '));
   let previous=-Infinity;
   for(const i of glyphIndices){
    const strokes=sign.filter(q=>q.signGlyph===i);
    const lo=Math.min(...strokes.map(q=>-tangent(q)-q.w/2));
    const hi=Math.max(...strokes.map(q=>-tangent(q)+q.w/2));
    assert(lo>previous);previous=hi;
    for(const q of strokes){
     assert.equal(q.iebEntrySign,inscription);assert.equal(q.mat,'plinth');
     assert.equal(q.angle,f.angle);assert.equal(q.d,.008);
     assert(Math.abs(normal(q)-normal(f)-f.d/2-q.d/2)<1e-8);
     assert(Math.abs(tangent(q))+q.w/2<=f.w/2-.12+1e-8);
     assert(Math.abs(q.y-f.y)+q.ht/2<=f.ht/2-.018+1e-8);
    }
   }
   assert.equal(lamps.length,Math.max(1,Math.floor(canopy.w/1.4)));
   for(const [i,q] of lamps.entries()){
    assert.equal(q.mat,'soffitLight');assert.equal(q.angle,canopy.angle);
    assert(Math.abs(q.y+q.ht/2-(canopy.y-canopy.ht/2))<1e-8);
    assert(Math.abs(normal(q)-.11)<1e-8);
    assert(Math.abs(tangent(q)-canopy.w*((i+.5)/lamps.length-.5))<1e-8);
    assert(Math.abs(tangent(q))+q.w/2<canopy.w/2);
    assert(Math.abs(normal(q))+q.d/2<canopy.d/2);
   }

  // East-facing workshop glazing: tall visual cues, no collision edits.
  const workshop=p.panels.filter(a=>a.workshopGlazing);
  const wp=workshop.filter(a=>a.workshopGlazing==='pane');
  assert(wp.length>0);assert.equal(workshop.length,wp.length*8);
  for(const a of wp){
   const fh=p.h/5;
   assert(Math.sin(a.angle)>.65);assert(Math.abs(a.ht-fh*.84)<1e-8);
   assert(Math.abs(a.y-fh*.49)<1e-8);
   const along=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
   const normal=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
   const trim=workshop.filter(q=>q.mat==='iebTrim'&&q.angle===a.angle&&Math.abs(normal(q)-.04)<1e-8&&Math.abs(along(q))<a.w/2);
   assert.equal(trim.length,7);
   const jambs=trim.filter(q=>q.workshopGlazing==='jamb'),rails=trim.filter(q=>q.workshopGlazing==='rail'),mullions=trim.filter(q=>q.workshopGlazing==='mullion');
   assert.equal(jambs.length,2);assert.equal(rails.length,2);assert.equal(mullions.length,1);
   for(const q of jambs){assert(Math.abs(Math.abs(along(q))-(a.w/2-.025))<1e-8);assert.equal(q.ht,a.ht);}
   for(const q of rails){assert(Math.abs(q.y-a.y)>0);assert(Math.abs(Math.abs(q.y-a.y)-(a.ht/2-.03))<1e-8);assert(Math.abs(along(q))<1e-8);}
   assert(Math.abs(along(mullions[0]))<1e-8);
   assert.equal(mullions[0].ht,a.ht-.12);
   const transoms=trim.filter(q=>q.workshopGlazing==='transom').sort((u,v)=>along(u)-along(v));
   assert.equal(transoms.length,2);
   for(const [i,q] of transoms.entries()){
    assert.equal(q.ht,.05);assert.equal(q.d,.075);
    assert(Math.abs(q.y-a.y-a.ht*.22)<1e-8);
    assert(Math.abs(q.w-(a.w-.145)/2)<1e-8);
    assert(Math.abs(Math.abs(along(q))-q.w/2-.0225)<1e-8);
    assert(Math.abs(Math.abs(along(q))+q.w/2-(a.w/2-.05))<1e-8);
    assert(q.y+q.ht/2<a.y+a.ht/2-.06);
    assert(q.y-q.ht/2>a.y-a.ht/2+.06);
   }
  }
  const reveals=p.panels.filter(a=>a.workshopReveal);
  assert.equal(reveals.length,wp.length*2);
  for(const a of wp){
   const along=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
   const normal=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
   const pair=reveals.filter(q=>q.angle===a.angle&&Math.abs(q.y-a.y-.02)<1e-8&&Math.abs(normal(q)-.005)<1e-7&&Math.abs(Math.abs(along(q))-a.w/2-.08)<1e-7);
   assert.equal(pair.length,2);assert(along(pair[0])*along(pair[1])<0);
   for(const q of pair){
    assert.equal(q.mat,'iebBrick');assert.equal(q.w,.08);assert.equal(q.d,.30);
    assert(Math.abs(q.ht-a.ht-.04)<1e-8);
    assert(Math.abs(q.y-q.ht/2-(a.y-a.ht/2))<1e-8);
    assert(Math.abs(q.y+q.ht/2-(a.y+a.ht/2+.04))<1e-8);
    assert(Math.abs(along(q))-q.w/2>a.w/2);
    assert(normal(q)+q.d/2>a.d/2+.10);
   }
  }
  const revealHeads=p.panels.filter(a=>a.workshopRevealHead);
  assert.equal(revealHeads.length,wp.length);
  for(const a of wp){
   const match=revealHeads.filter(q=>q.angle===a.angle&&
    Math.abs(q.x-a.x-.005*Math.sin(a.angle))<1e-7&&
    Math.abs(q.z-a.z-.005*Math.cos(a.angle))<1e-7&&
    Math.abs(q.y-q.ht/2-(a.y+a.ht/2))<1e-8);
   assert.equal(match.length,1);
   const q=match[0];
   assert.equal(q.mat,'iebBrick');assert.equal(q.d,.30);
   assert.equal(q.ht,.04);assert(Math.abs(q.w-a.w-.08)<1e-8);
   assert(q.y+q.ht/2<p.h/5*.93);
  }
  const workshopSills=p.panels.filter(a=>a.workshopSill);
  assert.equal(workshopSills.length,wp.length);
  for(const a of wp){
   const match=workshopSills.filter(q=>q.angle===a.angle&&
    Math.abs(q.x-a.x-.005*Math.sin(a.angle))<1e-7&&
    Math.abs(q.z-a.z-.005*Math.cos(a.angle))<1e-7&&
    Math.abs(q.y+q.ht/2-(a.y-a.ht/2))<1e-8);
   assert.equal(match.length,1);
   const q=match[0];assert.equal(q.mat,'iebBrick');assert.equal(q.d,.30);
   assert.equal(q.ht,.08);assert(Math.abs(q.w-a.w-.24)<1e-8);
   assert(q.y-q.ht/2>=0);
  }
  const headers=p.panels.filter(a=>a.workshopHeader), fh=p.h/5;
  const eastEdges=p.ring.map((a,i)=>{
   const q=p.ring[(i+1)%p.ring.length], dx=q[0]-a[0], dz=q[1]-a[1], len=Math.hypot(dx,dz);
   return {a,q,len,nx:dz/len,nz:-dx/len};
  }).filter(e=>e.len>=8&&e.nx>.65);
  assert(eastEdges.length>0);assert.equal(headers.length,2*eastEdges.length);
  const workshopBases=p.panels.filter(a=>a.workshopBase);
  assert.equal(workshopBases.length,eastEdges.length);
  for(const e of eastEdges){
   const matching=workshopBases.filter(a=>Math.abs(a.x-(e.a[0]+e.q[0])/2-e.nx*.06)<1e-7&&
    Math.abs(a.z-(e.a[1]+e.q[1])/2-e.nz*.06)<1e-7);
   assert.equal(matching.length,1);assert.equal(matching[0].mat,'iebBrick');
   assert.equal(matching[0].y,.28);assert.equal(matching[0].ht,.56);
  }
  for(const e of eastEdges){
   const x=(e.a[0]+e.q[0])/2,z=(e.a[1]+e.q[1])/2;
   const find=(kind,offset)=>headers.filter(a=>a.workshopHeader===kind&&Math.hypot(a.x-x-e.nx*offset,a.z-z-e.nz*offset)<1e-7);
   const masonry=find('masonry',.09), flashing=find('flashing',.10);
   assert.equal(masonry.length,1);assert.equal(flashing.length,1);
   const m=masonry[0], f=flashing[0];
   assert.equal(m.mat,'iebBrick');assert.equal(f.mat,'metal');
   assert(Math.abs(m.w-e.len+.14)<1e-7);assert.equal(m.w,f.w);
   assert(Math.abs(m.y-m.ht/2-fh*.93)<1e-7);
   assert(Math.abs(m.y+m.ht/2-fh*.98)<1e-7);
   assert(m.y-m.ht/2>fh*.91+.04);
   assert(f.y+f.ht/2<fh);assert(f.y+f.ht/2>m.y+m.ht/2);
   assert(Math.abs(f.y-f.ht/2-(m.y+m.ht/2))<1e-8,'workshop flashing must seat on masonry');
   assert(Math.abs(Math.sin(m.angle)-e.nx)<1e-7);
   assert(Math.abs(Math.cos(m.angle)-e.nz)<1e-7);
   assert.equal(m.angle,f.angle);assert.equal(m.d,.18);assert.equal(f.d,.20);
  }
  // The entry cue uses two ground-based glass leaves, a transom, and hardware.
  const leaves=p.panels.filter(a=>a.iebEntryLeaf);
  assert.equal(leaves.length,2);
  assert.equal(leaves[0].angle,leaves[1].angle);
  assert.equal(leaves[0].ht,leaves[1].ht);
  assert(Math.hypot(leaves[0].x-leaves[1].x,leaves[0].z-leaves[1].z)>0.5);
  const entryGlass=p.panels.filter(a=>a.mat==='lobby'&&a.d===.065);
  assert.equal(entryGlass.length,3);
  const transom=entryGlass.find(a=>!leaves.includes(a));
   assert(transom.iebEntryTransom);
   const near=a=>a.angle===transom.angle&&Math.hypot(a.x-transom.x,a.z-transom.z)<2;
   const rails=p.panels.filter(a=>a.mat==='iebTrim'&&a.d===.18&&near(a));
   const lower=rails.find(a=>a.ht===.08&&Math.abs(a.y+.04-(transom.y-transom.ht/2))<1e-7);
   const upper=rails.find(a=>a.ht===.07&&Math.abs(a.y-.035-(transom.y+transom.ht/2))<1e-7);
   assert(lower&&upper);
   const posts=rails.filter(a=>a.w===.06&&a.y+a.ht/2>transom.y);
   assert.equal(posts.length,2);
   const along=a=>(a.x-transom.x)*Math.cos(transom.angle)-(a.z-transom.z)*Math.sin(transom.angle);
   for(const a of posts)assert(Math.abs(Math.abs(along(a))-a.w/2-transom.w/2)<1e-7);
   const center=rails.find(a=>a.w===.06&&Math.abs(along(a))<1e-7);
   const threshold=p.panels.find(a=>a.mat==='metal'&&a.y===.035&&a.ht===.07&&near(a));
   assert(center&&threshold);
   // The intermediate rail meets the inside faces of the outer posts.
   const orderedOuter=[...posts].sort((a,b)=>along(a)-along(b));
   assert(Math.abs(along(lower)-lower.w/2-along(orderedOuter[0])-orderedOuter[0].w/2)<1e-7);
   assert(Math.abs(along(lower)+lower.w/2-along(orderedOuter[1])+orderedOuter[1].w/2)<1e-7);
   assert(Math.abs(lower.w-transom.w)<1e-8);
   // All three entry posts terminate against the existing horizontal rails.
   for(const a of [...posts,center]){
    assert(Math.abs(a.y-a.ht/2-(threshold.y+threshold.ht/2))<1e-8);
    const head=a===center?lower:upper;
    assert(Math.abs(a.y+a.ht/2-(head.y-head.ht/2))<1e-8);
   }
   const sortedPosts=[...posts,center].sort((a,b)=>along(a)-along(b));
   const sortedLeaves=[...leaves].sort((a,b)=>along(a)-along(b));
   for(const [i,a] of sortedLeaves.entries()){
    assert.equal(a.mat,'lobby');assert.equal(a.d,.065);
    assert(Math.abs(a.y-a.ht/2-threshold.y-threshold.ht/2)<1e-7);
    assert(Math.abs(a.y+a.ht/2-lower.y+lower.ht/2)<1e-7);
    assert(Math.abs(along(a)-a.w/2-along(sortedPosts[i])-sortedPosts[i].w/2)<1e-7);
    assert(Math.abs(along(a)+a.w/2-along(sortedPosts[i+1])+sortedPosts[i+1].w/2)<1e-7);
   }
  assert(transom.y-transom.ht/2>leaves[0].y+leaves[0].ht/2);
  const hardware=p.panels.filter(a=>a.iebEntryHardware);
  const pulls=hardware.filter(a=>a.iebEntryHardware==='pull');
  const mounts=hardware.filter(a=>a.iebEntryHardware==='mount');
  assert.equal(pulls.length,2);assert.equal(mounts.length,4);
  const hardwareOutward=(a,b)=>(a.x-b.x)*Math.sin(b.angle)+(a.z-b.z)*Math.cos(b.angle);
  for(const pull of pulls){
   const leaf=leaves.find(a=>Math.abs(along(pull)-along(a))+pull.w/2<a.w/2);
   assert(leaf);assert.equal(pull.mat,'metal');assert.equal(pull.ht,.46);
   assert.equal(pull.d,.075);
   const matching=mounts.filter(a=>Math.abs(along(a)-along(pull))<1e-7);
   assert.equal(matching.length,2);
   for(const a of matching){
    assert.equal(a.angle,leaf.angle);assert.equal(a.mat,'metal');
    assert(Math.abs(hardwareOutward(a,leaf)-a.d/2-leaf.d/2)<1e-7);
    assert(Math.abs(hardwareOutward(pull,a)-pull.d/2-a.d/2)<1e-7);
    assert(Math.abs(Math.abs(a.y-pull.y)-.16)<1e-7);
    assert(Math.abs(a.y-pull.y)+a.ht/2<pull.ht/2);
    assert(Math.abs(a.y-leaf.y)+a.ht/2<leaf.ht/2);
   }
  }
  assert(p.panels.some(a=>a.mat==='metal'&&a.y===.035&&a.ht===.07));
  const accents=p.panels.filter(a=>a.mat==='iebAccent');
  assert(accents.length>0&&accents.every(a=>a.masonryAccent&&a.w>=.12&&a.w<=.22&&a.ht===.075&&a.d===.022));
  const casings=p.panels.filter(a=>a.mat==='iebTrim'&&(a.d===.12||a.d===.48));
  for(const a of accents){
   const along=q=>(a.x-q.x)*Math.cos(q.angle)-(a.z-q.z)*Math.sin(q.angle);
   const outward=q=>(a.x-q.x)*Math.sin(q.angle)+(a.z-q.z)*Math.cos(q.angle);
   const candidates=casings.filter(q=>q.angle===a.angle&&Math.abs(outward(q)-(.016-q.d/2-.02))<1e-7&&Math.abs(a.y-q.y)<p.h/5*.4&&Math.abs(along(q))<3.25);
   assert(candidates.length>0);
   assert(candidates.every(q=>Math.abs(along(q))-a.w/2>=q.w/2+.07-1e-7));
  }
  assert(p.panels.some(a=>a.mat==='iebTrim'&&a.d>=.48));
  // IEB coping follows the mapped ring; keep it separate from the PV field.
  const coping=p.panels.filter(a=>a.iebRoofCoping);
  const caps=coping.filter(a=>a.iebRoofCoping==='cap');
  assert(caps.length>0);assert.equal(coping.length,caps.length*2);
  const contains=(x,z)=>{
   let hit=false;
   for(let i=0,j=p.ring.length-1;i<p.ring.length;j=i++){
    const a=p.ring[j],b=p.ring[i];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;
   }
   return hit;
  };
  for(const cap of caps){
   const bases=coping.filter(a=>a.iebRoofCoping==='base'&&a.roofEdge===cap.roofEdge);
   assert.equal(bases.length,1);const base=bases[0];
   assert.equal(base.mat,'iebTrim');assert.equal(cap.mat,'metal');
   assert.equal(base.w,cap.w);assert.equal(base.angle,cap.angle);
   assert.equal(base.x,cap.x);assert.equal(base.z,cap.z);
   assert(Math.abs(base.y-base.ht/2-p.h)<1e-8);
   assert(Math.abs(base.y+base.ht/2-cap.y+cap.ht/2)<1e-8);
   assert.equal(cap.d,.20);assert.equal(base.d,.14);
   const a=p.ring[cap.roofEdge],b=p.ring[(cap.roofEdge+1)%p.ring.length];
   const len=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len;
   const nx=uz,nz=-ux;
   assert(Math.abs(cap.w-len+.48)<1e-8);
   assert(Math.abs(cap.x-(a[0]+b[0])/2+nx*.14)<1e-8);
   assert(Math.abs(cap.z-(a[1]+b[1])/2+nz*.14)<1e-8);
   const steps=Math.ceil(cap.w/.20);
   for(let i=0;i<=steps;i++)for(const v of [-.10,0,.10]){
    const u=-cap.w/2+cap.w*i/steps;
    assert(contains(cap.x+ux*u+nx*v,cap.z+uz*u+nz*v));
   }
  }
  const roof=p.panels.filter(a=>a.roofFixture&&!a.iebRoofCoping),modules=roof.filter(a=>a.mat==='pv');
  assert(modules.length>0);assert.equal(roof.length,modules.length*7);
  const inside=(x,z)=>{
   let hit=false;
   for(let i=0,j=p.ring.length-1;i<p.ring.length;j=i++){
    const a=p.ring[j],b=p.ring[i];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;
   }
   return hit;
  };
  for(const a of modules){
   assert.equal(Math.abs(a.pitch),.10);assert(a.pitch*Math.cos(a.angle)>0);assert.equal(a.w,1.05);assert.equal(a.d,1.70);
   const ux=Math.cos(a.angle),uz=-Math.sin(a.angle),nx=Math.sin(a.angle),nz=Math.cos(a.angle);
   for(const u of [-a.w/2,a.w/2])for(const v of [-a.d/2,a.d/2]){
    const x=a.x+u*ux+v*nx,z=a.z+u*uz+v*nz;
    assert(inside(x,z));
    for(let i=0;i<p.ring.length;i++){
     const q=p.ring[i],s=p.ring[(i+1)%p.ring.length],dx=s[0]-q[0],dz=s[1]-q[1],l=dx*dx+dz*dz;
     const k=l?Math.max(0,Math.min(1,((x-q[0])*dx+(z-q[1])*dz)/l)):0;
     assert(Math.hypot(x-q[0]-k*dx,z-q[1]-k*dz)>.60);
    }
   }
   const rails=roof.filter(q=>q.mat==='metal'&&Math.hypot(q.x-a.x,q.z-a.z)<1);
   assert.equal(rails.length,4);
   for(const q of rails){
    assert.equal(q.pitch,a.pitch);assert.equal(q.angle,a.angle);
    const u=(q.x-a.x)*ux+(q.z-a.z)*uz,along=(q.x-a.x)*nx+(q.z-a.z)*nz;
    const dy=q.y-a.y,v=along*Math.cos(a.pitch)-dy*Math.sin(a.pitch),up=along*Math.sin(a.pitch)+dy*Math.cos(a.pitch);
    assert(Math.abs(up-.036)<1e-8);
    assert(Math.abs(u)+q.w/2<=a.w/2+1e-8);assert(Math.abs(v)+q.d/2<=a.d/2+1e-8);
   }
   const supports=roof.filter(q=>q.mat==='iebTrim'&&Math.hypot(q.x-a.x,q.z-a.z)<.7);
   assert.equal(supports.length,2);
   for(const q of supports){
    const v=(q.x-a.x)*nx+(q.z-a.z)*nz;
    assert(Math.abs(Math.abs(v)-.55)<1e-8);assert(Math.abs(q.y-q.ht/2-p.h)<1e-8);
    assert(Math.abs(q.y+q.ht/2-(a.y-v*Math.tan(a.pitch)-a.ht/2/Math.cos(a.pitch)))<1e-8);
   }
  }
  // Narrow glazing receives one projecting sill; it must meet the pane bottom
  // and extend beyond the glass without covering it or changing the roof.
  const sills=p.panels.filter(a=>a.mat==='iebTrim'&&a.ht===.07&&(a.d===.21||a.iebGroundRevealSill||a.iebUpperRevealSill));
  assert(sills.length>0);
  for(const a of sills){
   const fitted=a.iebGroundRevealSill||a.iebUpperRevealSill;
   const offset=fitted?-.005:.03;
   const panes=p.panels.filter(g=>g.mat==='glass'&&g.d===.055&&g.angle===a.angle&&
    Math.abs(g.x-a.x-offset*Math.sin(a.angle))<1e-7&&Math.abs(g.z-a.z-offset*Math.cos(a.angle))<1e-7&&
    Math.abs(g.y-g.ht/2-a.y-a.ht/2)<1e-7);
   assert.equal(panes.length,1);
   assert(a.w>=panes[0].w&&a.w<=panes[0].w+(fitted?.20:.14)+1e-8);
   assert(a.d/2>panes[0].d/2+offset);
  }
    // Each upper narrow recess has two masonry jambs and a head outside the pane.
  const upperReveals=p.panels.filter(a=>a.upperNarrowReveal);
  assert(upperReveals.length>0);assert.equal(upperReveals.length%3,0);
  const claimed=new Set();
  for(const head of upperReveals.filter(a=>a.upperNarrowReveal==='head')){
   const along=q=>(q.x-head.x)*Math.cos(head.angle)-(q.z-head.z)*Math.sin(head.angle);
   const normal=q=>(q.x-head.x)*Math.sin(head.angle)+(q.z-head.z)*Math.cos(head.angle);
   const panes=p.panels.filter(q=>q.mat==='glass'&&q.d===.055&&q.angle===head.angle&&
    Math.abs(along(q))<1e-7&&Math.abs(normal(q)-.005)<1e-7&&
    Math.abs(q.y+q.ht/2-head.y+head.ht/2)<1e-7);
   assert.equal(panes.length,1);const pane=panes[0];
   assert(pane.y>p.h/5);assert.equal(head.mat,'iebBrick');
   assert.equal(head.ht,.06);assert.equal(head.d,.28);assert(Math.abs(head.w-pane.w-.20)<1e-8);
   const jambs=upperReveals.filter(q=>q.upperNarrowReveal==='jamb'&&q.angle===head.angle&&
    q.y===pane.y&&Math.abs(normal(q))<1e-7&&Math.abs(Math.abs(along(q))-pane.w/2-.07)<1e-7);
   assert.equal(jambs.length,2);assert(along(jambs[0])*along(jambs[1])<0);
   for(const q of jambs){assert.equal(q.mat,'iebBrick');assert.equal(q.w,.06);
    assert.equal(q.d,.28);assert.equal(q.ht,pane.ht);
    assert(Math.abs(along(q))-q.w/2>pane.w/2);
    assert(q.d/2>.005+pane.d/2);assert(!claimed.has(q));claimed.add(q);}

   // Inner dark jambs and head rail frame the pane, while its original
   // masonry surround and projecting sill stay unchanged.
   const frame=p.panels.filter(q=>q.iebNarrowFrame&&q.angle===pane.angle&&
    Math.abs(normal(q)-.045)<1e-7&&Math.abs(along(q))<=pane.w/2+1e-7&&
    Math.abs(q.y-pane.y)<=pane.ht/2+1e-7);
   assert.equal(frame.length,4);
   const rails=frame.filter(q=>q.iebNarrowFrame==='head'||q.iebNarrowFrame==='sill');
   assert.equal(rails.length,2);
   assert.equal(rails.filter(q=>q.iebNarrowFrame==='head').length,1);
   assert.equal(rails.filter(q=>q.iebNarrowFrame==='sill').length,1);
   for(const q of rails){
    assert(Math.abs(q.w-(pane.w-.09))<1e-8);
    assert.equal(q.ht,.05);
    const side=q.iebNarrowFrame==='head'?1:-1;
    assert(Math.abs(q.y-pane.y-side*(pane.ht/2-.025))<1e-7);
    assert(Math.abs(along(q))<1e-7);
    assert(Math.abs(q.w/2-(pane.w/2-.045))<1e-8);
   }
   const bars=frame.filter(q=>q.iebNarrowFrame==='jamb');
   assert.equal(bars.length,2);assert(along(bars[0])*along(bars[1])<0);
   for(const q of bars){assert.equal(q.w,.045);assert.equal(q.ht,pane.ht);
    assert.equal(q.y,pane.y);assert(Math.abs(Math.abs(along(q))+q.w/2-pane.w/2)<1e-7);}
   for(const q of frame){assert.equal(q.mat,'iebTrim');assert.equal(q.d,.08);
    assert(normal(q)+q.d/2< head.d/2);assert(normal(q)+q.d/2>.005+pane.d/2);}
   const cross=p.panels.filter(q=>q.iebNarrowTransom&&q.angle===pane.angle&&
    Math.abs(along(q))<1e-7&&Math.abs(normal(q)-.045)<1e-7&&
    Math.abs(q.y-(pane.y-pane.ht*.23))<1e-7);
   assert.equal(cross.length,1);
   const transom=cross[0];
   assert.equal(transom.mat,'iebTrim');assert.equal(transom.ht,.045);
   assert.equal(transom.d,.08);
   assert(Math.abs(transom.w+bars[0].w+bars[1].w-pane.w)<1e-8);
   assert(transom.y-transom.ht/2>rails[0].y+rails[0].ht/2);
   assert(transom.y+transom.ht/2<rails[1].y-rails[1].ht/2);
   assert(normal(transom)+transom.d/2<head.d/2);
   claimed.add(head);
  }
  assert.equal(p.panels.filter(q=>q.iebNarrowTransom).length,upperReveals.length/3);
  assert.equal(claimed.size,upperReveals.length);
  assert.equal(p.panels.filter(q=>q.iebNarrowFrame).length,upperReveals.length/3*4);
  const returns=p.panels.filter(a=>a.mat==='glass'&&a.d===.035&&a.w===.40);
  const popouts=p.panels.filter(a=>a.mat==='iebTrim'&&a.d===.48);
  assert.equal(returns.length,popouts.length*2);
  assert.equal(p.panels.filter(q=>q.iebReturnRail).length,returns.length*2);
  assert.equal(p.panels.filter(q=>q.iebCornerJamb).length,returns.length);
  for(const box of popouts){
   const pair=returns.filter(a=>Math.abs(a.y-box.y)<1e-8&&Math.abs(a.angle-box.angle-Math.PI/2)<1e-8&&Math.hypot(a.x-box.x,a.z-box.z)<2.5);
   assert.equal(pair.length,2);
   const ux=Math.cos(box.angle),uz=-Math.sin(box.angle);
   const sides=pair.map(a=>(a.x-box.x)*ux+(a.z-box.z)*uz);
   assert(sides[0]*sides[1]<0);
   for(const g of pair){
    const jamb=p.panels.filter(q=>q.iebReturnRearJamb&&q.mat==='iebTrim'&&q.w===.05&&q.d===.065&&Math.abs(q.ht-g.ht+.02)<1e-7&&q.angle===g.angle&&q.y===g.y&&
     Math.abs(q.x-g.x+.175*Math.sin(box.angle))<1e-7&&Math.abs(q.z-g.z+.175*Math.cos(box.angle))<1e-7);
    assert.equal(jamb.length,1);
    // The front corner jamb overlaps both glass planes; no unframed seam.
    const side=Math.sign((g.x-box.x)*ux+(g.z-box.z)*uz);
    const along=q=>(q.x-box.x)*ux+(q.z-box.z)*uz;
    const normal=q=>(q.x-box.x)*Math.sin(box.angle)+(q.z-box.z)*Math.cos(box.angle);
    const corners=p.panels.filter(q=>q.iebCornerJamb&&q.angle===box.angle&&q.y===box.y&&
     Math.abs(along(q)-side*((box.w-.08)/2+.035))<1e-7&&Math.abs(normal(q)-.245)<1e-7);
    assert.equal(corners.length,1);
    const corner=corners[0];
    assert.equal(corner.w,.10);assert.equal(corner.d,.155);assert(Math.abs(corner.ht-box.ht+.18)<1e-7);
    assert(Math.abs(along(corner)-along(g))<corner.w/2+g.d/2);
    assert(normal(corner)-corner.d/2<normal(g)+g.w/2);
    assert(normal(corner)+corner.d/2>normal(g)+g.w/2);
    assert(Math.abs(along(corner)) - corner.w/2 < (box.w-.08)/2);
    assert(normal(corner)-corner.d/2<.245+.055/2);
    assert(normal(corner)+corner.d/2>.245-.055/2);
    const rails=p.panels.filter(q=>q.iebReturnRail&&q.angle===g.angle&&
     Math.abs(along(q)-along(g))<1e-7&&Math.abs(normal(q)-normal(g))<.01&&Math.abs(Math.abs(q.y-g.y)-(g.ht/2-.035))<1e-7);
    assert.equal(rails.length,2);
    assert((rails[0].y-g.y)*(rails[1].y-g.y)<0);
    for(const q of rails){
     assert.equal(q.mat,'iebTrim');assert.equal(q.ht,.05);assert.equal(q.d,.065);
     assert(Math.abs(normal(q)-q.w/2-(normal(jamb[0])+jamb[0].w/2))<1e-7);
     assert(Math.abs(normal(q)+q.w/2-(normal(corner)-corner.d/2))<1e-7);
     assert(q.w>0&&q.w<g.w);
    }
   }
   const width=box.w-.08;
   const along=q=>(q.x-box.x)*ux+(q.z-box.z)*uz;
   const normal=q=>(q.x-box.x)*Math.sin(box.angle)+(q.z-box.z)*Math.cos(box.angle);
   const transoms=p.panels.filter(q=>q.iebPopoutTransom&&q.angle===box.angle&&
    Math.abs(q.y-box.y+(box.ht-.08)*.38)<1e-7&&
    Math.abs(normal(q)-.285)<1e-7&&Math.abs(along(q))<width/2).sort((a,b)=>along(a)-along(b));
   assert.equal(transoms.length,3);
   const spans=[[-width/2+.015,-width/6-.0225],
    [-width/6+.0225,width/6-.0225],[width/6+.0225,width/2-.015]];
   for(let k=0;k<3;k++){
    const q=transoms[k],span=spans[k];
    assert.equal(q.mat,'iebTrim');assert.equal(q.ht,.05);assert.equal(q.d,.075);
    assert(Math.abs(along(q)-q.w/2-span[0])<1e-7);
    assert(Math.abs(along(q)+q.w/2-span[1])<1e-7);
   }
   const fascia=p.panels.filter(q=>q.mat==='iebTrim'&&q.ht===.18&&Math.abs(q.d-.5675)<1e-7&&q.angle===box.angle&&
    Math.abs(along(q))<1e-7&&Math.abs(normal(q)-.03875)<1e-7&&Math.abs(q.y-(box.y-(box.ht-.08)/2-.04))<1e-7);
   assert.equal(fascia.length,1);assert(Math.abs(fascia[0].w-box.w-.101)<1e-7);
   const drip=p.panels.filter(q=>q.iebPopoutDrip&&q.angle===box.angle&&
    Math.abs(along(q))<1e-7&&Math.abs(q.y+q.ht/2-fascia[0].y+fascia[0].ht/2)<1e-7);
   assert.equal(drip.length,1);
   const lip=drip[0],f=fascia[0];
   assert.equal(lip.mat,'iebTrim');assert.equal(lip.ht,.03);assert.equal(lip.d,.07);
   assert(Math.abs(lip.w-f.w+.04)<1e-7);
   assert(Math.abs(normal(lip)+lip.d/2-normal(f)-f.d/2+.02)<1e-7);
   const dripReturns=p.panels.filter(q=>q.iebPopoutDripReturn&&q.angle===box.angle&&Math.abs(q.y-lip.y)<1e-7&&Math.abs(along(q))<f.w/2&&Math.abs(normal(q)+q.d/2-(normal(lip)-lip.d/2))<1e-7).sort((a,b)=>along(a)-along(b));
   assert.equal(dripReturns.length,2);
   for(const [i,q] of dripReturns.entries()){
    assert.equal(q.mat,"iebTrim");assert.equal(q.w,.03);assert.equal(q.ht,.03);
    assert(Math.abs(along(q)-(i?1:-1)*(f.w/2-.035))<1e-7);
    assert(Math.abs(normal(q)-q.d/2-(normal(f)-f.d/2+.02))<1e-7);
    assert(Math.abs(normal(q)+q.d/2-(normal(lip)-lip.d/2))<1e-7);
   }
   const head=p.panels.filter(q=>q.mat==='iebTrim'&&q.ht===.10&&Math.abs(q.d-.5675)<1e-7&&q.angle===box.angle&&
    Math.abs(along(q))<1e-7&&Math.abs(normal(q)-.03875)<1e-7&&Math.abs(q.y-box.y-(box.ht-.08)/2)<1e-7);
   assert.equal(head.length,1);
   const front=p.panels.filter(q=>(q.iebPopoutMullion||q.iebCornerJamb)&&q.angle===box.angle&&
    Math.abs(q.y-box.y)<1e-7&&Math.abs(along(q))<width/2+.1);
   assert.equal(front.length,4);
   assert.equal(front.filter(q=>q.iebPopoutMullion).length,2);
   for(const cap of [head[0],fascia[0]]){
    // The cap and fascia cover the outside of the two 65 mm side rails.
    for(const g of pair)assert(Math.abs(cap.w/2-Math.abs(along(g))-.065/2)<1e-7);
    assert(Math.abs(normal(cap)-cap.d/2+.245)<1e-7);
    for(const q of front)assert(Math.abs(normal(cap)+cap.d/2-normal(q)-q.d/2)<1e-7);
   }
   const sideTrim=p.panels.filter(q=>(q.iebReturnRail||q.iebReturnRearJamb)&&Math.abs(q.angle-box.angle-Math.PI/2)<1e-8&&pair.some(g=>Math.abs(along(q)-along(g))<1e-7)&&Math.abs(q.y-box.y)<box.ht/2&&Math.abs(normal(q))<.4);
   assert.equal(sideTrim.length,6);
   const upper=head[0].y-head[0].ht/2,lower=fascia[0].y+fascia[0].ht/2;
   for(const q of sideTrim){
    assert(q.y+q.ht/2<=upper+1e-7&&q.y-q.ht/2>=lower-1e-7);
    if(q.iebReturnRearJamb||q.y>box.y)assert(Math.abs(q.y+q.ht/2-upper)<1e-7);
    if(q.iebReturnRearJamb||q.y<box.y)assert(Math.abs(q.y-q.ht/2-lower)<1e-7);
   }
   for(const q of front){
    assert(Math.abs(q.y+q.ht/2-(head[0].y-head[0].ht/2))<1e-7);
    assert(Math.abs(q.y-q.ht/2-(fascia[0].y+fascia[0].ht/2))<1e-7);
   }
  }
 }
 if(p.profile.kind==='lsb'){
  // Point-supported northeast atrium: keep the southwest PV elevation intact.
  const atrium=p.panels.filter(a=>a.pointAtrium);
  const ap=atrium.filter(a=>a.pointAtrium==='pane'),ac=atrium.filter(a=>a.pointAtrium==='cable');
  const clips=atrium.filter(a=>a.pointAtrium==='clip'),rails=atrium.filter(a=>a.pointAtrium==='rail');
  const arms=atrium.filter(a=>a.pointAtrium==='clipArm');
  const seals=atrium.filter(a=>a.pointAtrium==='sillSeal');
  assert.equal(seals.length,1);
  const seal=seals[0],atriumFH=p.h/6;
  assert.equal(seal.mat,'black');assert.equal(seal.ht,.012);assert.equal(seal.d,.06);
  assert(Math.abs(seal.y-seal.ht/2-atriumFH)<1e-8);
  assert(Math.abs(seal.y+seal.ht/2-(atriumFH+.012))<1e-8);
  const firstRow=ap.filter(a=>Math.abs(a.y-1.5*atriumFH)<1e-8);
  assert.equal(firstRow.length,6);
  const su=a=>(a.x-seal.x)*Math.cos(seal.angle)-(a.z-seal.z)*Math.sin(seal.angle);
  const sv=a=>(a.x-seal.x)*Math.sin(seal.angle)+(a.z-seal.z)*Math.cos(seal.angle);
  assert(Math.abs(Math.min(...firstRow.map(a=>su(a)-a.w/2))+seal.w/2)<1e-8);
  assert(Math.abs(Math.max(...firstRow.map(a=>su(a)+a.w/2))-seal.w/2)<1e-8);
  for(const a of firstRow){
   assert.equal(a.angle,seal.angle);
   assert(Math.abs(a.y-a.ht/2-(seal.y+seal.ht/2))<1e-8);
   assert(Math.abs(sv(a)+.02)<1e-8);
  }
  const verticalSeals=atrium.filter(a=>a.pointAtrium==='verticalSeal');
  assert.equal(verticalSeals.length,25);
  for(const j of verticalSeals){
   assert.equal(j.mat,'black');assert.equal(j.w,.024);assert.equal(j.d,.06);
   const u=x=>(x.x-j.x)*Math.cos(j.angle)-(x.z-j.z)*Math.sin(j.angle);
   const v=x=>(x.x-j.x)*Math.sin(j.angle)+(x.z-j.z)*Math.cos(j.angle);
   const neighbors=ap.filter(x=>x.angle===j.angle&&Math.abs(u(x))<x.w/2+.013&&Math.abs(x.y-j.y)<.2);
   assert.equal(neighbors.length,2);
   for(const x of neighbors){
    assert(Math.abs(Math.abs(u(x))-x.w/2-j.w/2)<1e-7);
    assert(Math.abs(j.y-j.ht/2-(x.y-x.ht/2))<1e-7);
    assert(Math.abs(j.y+j.ht/2-Math.min(x.y+x.ht/2,p.h-.36))<1e-7);
   }
   for(const x of p.panels){
    if(x===j||x.angle!==j.angle)continue;
    assert(Math.abs(u(x))+1e-7>=(x.w+j.w)/2||
     Math.abs(v(x))+1e-7>=(x.d+j.d)/2||
     Math.abs(x.y-j.y)+1e-7>=(x.ht+j.ht)/2);
   }
  }
  const sideSeals=atrium.filter(a=>a.pointAtrium==='sideSeal');
  assert.equal(sideSeals.length,2);
  const sideOrder=sideSeals.slice().sort((a,b)=>su(a)-su(b));
  for(let i=0;i<2;i++){
   const q=sideOrder[i],side=i===0?-1:1;
   assert.equal(q.mat,'black');assert.equal(q.angle,seal.angle);
   assert.equal(q.w,.012);assert.equal(q.d,seal.d);
   assert(Math.abs(su(q)-side*(seal.w/2+q.w/2))<1e-8);
   assert(Math.abs(sv(q))<1e-8);
   assert(Math.abs(q.y-q.ht/2-atriumFH)<1e-8);
   assert(Math.abs(q.y+q.ht/2-(p.h-.36))<1e-8);
   // Same-plane existing panels must not interpenetrate the new seal.
   for(const a of p.panels){
    if(a===q||a.angle!==q.angle)continue;
    assert(Math.abs(su(a)-su(q))+1e-7>=(a.w+q.w)/2||
     Math.abs(sv(a)-sv(q))+1e-7>=(a.d+q.d)/2||
     Math.abs(a.y-q.y)+1e-7>=(a.ht+q.ht)/2);
   }
  }
  assert.equal(ap.length,30);assert.equal(ac.length,12);assert.equal(clips.length,120);assert.equal(arms.length,240);assert.equal(rails.length,5);
  // One recessed backing covers all internal vertical seams without moving panes.
  const backings=atrium.filter(a=>a.pointAtrium==='backing');
  assert.equal(backings.length,1);
  const back=backings[0];
  assert.equal(back.mat,'black');assert.equal(back.d,.04);
  const bu=a=>(a.x-back.x)*Math.cos(back.angle)-(a.z-back.z)*Math.sin(back.angle);
  const bv=a=>(a.x-back.x)*Math.sin(back.angle)+(a.z-back.z)*Math.cos(back.angle);
  assert(Math.abs(back.y-back.ht/2-(p.h/6+.012))<1e-8);
  assert(Math.abs(back.y+back.ht/2-(p.h-.012))<1e-8);
  for(const a of ap){
   assert.equal(a.angle,back.angle);
   assert(Math.abs(bu(a))+a.w/2<=back.w/2+1e-8);
   assert(Math.abs(a.y-back.y)+a.ht/2<=back.ht/2+1e-8);
   assert(Math.abs(bv(a)-.03)<1e-8);
   assert(back.d/2<bv(a)+a.d/2);
  }
  for(const q of rails)assert(back.d/2<bv(q)+q.d/2);
  // Each continuous dark joint covers exactly the six panes of its own row.
  for(const q of rails){
   const row=ap.filter(a=>a.angle===q.angle&&Math.abs(q.y-a.y-p.h/12+(a.y+a.ht/2>p.h-.02?.006:0))<1e-8);
   assert.equal(row.length,6);
   const u=a=>(a.x-q.x)*Math.cos(q.angle)-(a.z-q.z)*Math.sin(q.angle);
   const left=Math.min(...row.map(a=>u(a)-a.w/2)),right=Math.max(...row.map(a=>u(a)+a.w/2));
   assert(Math.abs(left+q.w/2)<1e-8&&Math.abs(right-q.w/2)<1e-8);
  }
  for(const a of ap){
   assert(Math.sin(a.angle)>.30&&Math.cos(a.angle)<-.30);
   assert(a.y>p.h/6&&Math.abs(a.ht-(p.h/6-.024))<1e-8);
   const along=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
   const outward=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
   const nearby=(q,offset)=>q.angle===a.angle&&Math.abs(outward(q)-offset)<1e-8&&Math.abs(along(q))<a.w/2;
   const pair=ac.filter(q=>nearby(q,.05)&&q.y-q.ht/2<=a.y-a.ht/2+1e-8&&q.y+q.ht/2>=a.y+a.ht/2-1e-8);
   const fasteners=clips.filter(q=>nearby(q,.08)&&Math.abs(q.y-a.y)<a.ht/2);
   const roofPane=a.y+a.ht/2>p.h-.02;
   const rail=rails.filter(q=>q.angle===a.angle&&Math.abs(outward(q)-.02)<1e-8&&Math.abs(along(q))+a.w/2<=q.w/2+1e-8&&Math.abs(q.y-a.y-p.h/12+(roofPane?.006:0))<1e-8);
   assert(rail.every(q=>q.mat==='black'&&q.ht===(roofPane?.012:.024)&&q.d===.06&&q.y+q.ht/2<=p.h+1e-8&&outward(q)+q.d/2<a.d/2&&Math.abs(q.y-q.ht/2-(a.y+a.ht/2))<1e-8));
   assert.equal(pair.length,2);assert.equal(fasteners.length,4);assert.equal(rail.length,1);
   for(const c of pair){
    const neighbors=ap.filter(q=>q!==a&&Math.abs(q.y-a.y)<1e-8);
    const bay=Math.min(...neighbors.map(q=>Math.abs(along(q))));
    const previousWidth=bay-2*Math.min(.12,bay*.07);
    assert(Math.abs(a.w-(bay-.024))<1e-8);
    assert(a.w>previousWidth);
    assert(Math.abs(Math.abs(along(c))-previousWidth*.35)<1e-8);
    assert(Math.abs(c.ht-(p.h*5/6-.024))<1e-8);assert.equal(c.w,.018);
    assert(Math.abs(c.y-c.ht/2-(p.h/6+.012))<1e-8);
    assert(Math.abs(c.y+c.ht/2-(p.h-.012))<1e-8);
    const matching=fasteners.filter(q=>Math.abs(along(q)-along(c))<1e-8);
    assert.equal(matching.length,2);
    assert(matching.every(q=>Math.abs(Math.abs(q.y-a.y)-a.ht*.39)<1e-8));
    for(const q of matching){
     assert.equal(q.w,.036);assert.equal(q.ht,.09);assert.equal(q.d,.05);
     assert(Math.abs(outward(q)-q.d/2-a.d/2)<1e-8);
     assert(outward(q)-q.d/2<outward(c)+c.d/2);
     const wings=arms.filter(z=>nearby(z,.08)&&Math.abs(z.y-q.y)<1e-8&&Math.abs(Math.abs(along(z)-along(q))-.0315)<1e-8);
     assert.equal(wings.length,2);
     for(const wing of wings){
      assert.equal(wing.mat,q.mat);assert.equal(wing.w,.027);assert.equal(wing.ht,.036);assert.equal(wing.d,q.d);
      assert(Math.abs(Math.abs(along(wing)-along(q))-wing.w/2-q.w/2)<1e-8);
      assert(Math.abs(Math.abs(along(wing)-along(q))+wing.w/2-.045)<1e-8);
      assert(Math.abs(along(wing))+wing.w/2<=a.w/2+1e-8);
      assert(Math.abs(wing.y-a.y)+wing.ht/2<=a.ht/2+1e-8);
     }
    }
   }
  }
  const leaves=p.panels.filter(a=>a.mat==='lobby'&&a.d===.065&&a.y<p.h/6*.5);
  assert.equal(leaves.length,2);
  assert(leaves.every(a=>Math.abs(a.y-a.ht/2-.345)<1e-8));
  assert.equal(leaves[0].angle,leaves[1].angle);
  const entryTrim=p.panels.filter(a=>a.lsbEntryTrim);
  const pulls=entryTrim.filter(a=>a.lsbEntryTrim==='pull');
  const kicks=entryTrim.filter(a=>a.lsbEntryTrim==='kickRail');
  assert.equal(kicks.length,2);
  assert.equal(pulls.length,2);
  assert.equal(entryTrim.filter(a=>a.lsbEntryTrim==='upperJamb').length,4);
  assert.equal(entryTrim.filter(a=>a.lsbEntryTrim==='mount').length,4);
  for(const leaf of leaves){
   const u=q=>(q.x-leaf.x)*Math.cos(leaf.angle)-(q.z-leaf.z)*Math.sin(leaf.angle);
   const v=q=>(q.x-leaf.x)*Math.sin(leaf.angle)+(q.z-leaf.z)*Math.cos(leaf.angle);
   const kick=kicks.filter(q=>q.angle===leaf.angle&&Math.abs(u(q))<1e-7);
   assert.equal(kick.length,1);
   const rail=kick[0];
   assert.equal(rail.mat,'black');assert.equal(rail.ht,.30);assert.equal(rail.d,.11);
   assert(Math.abs(rail.y-rail.ht/2-.045)<1e-8);
   assert(Math.abs(rail.y+rail.ht/2-(leaf.y-leaf.ht/2))<1e-8);
   assert(Math.abs(rail.w-leaf.w)<1e-8);
   const lowerJambs=entryTrim.filter(q=>q.lsbEntryTrim==='lowerJamb'&&q.angle===leaf.angle&&Math.abs(u(q))<leaf.w/2+.06);
   assert.equal(lowerJambs.length,2);
   const head=p.panels.find(q=>q.mat==='black'&&q.ht===.09&&q.d===.13&&q.angle===leaf.angle&&Math.abs(u(q))<1e-7&&Math.abs(q.y-q.ht/2-leaf.y-leaf.ht/2)<1e-7);
   assert(head);
   for(const q of lowerJambs){
    assert(Math.abs(Math.abs(u(q))-q.w/2-leaf.w/2)<1e-7);
    assert(Math.abs(q.y+q.ht/2-(head.y-head.ht/2))<1e-7);
    assert(Math.abs(q.y-q.ht/2-.045)<1e-7);
   }
   assert(Math.abs(v(rail)-.02)<1e-7);
   assert(v(rail)+rail.d/2>leaf.d/2);
   const pull=pulls.filter(q=>q.angle===leaf.angle&&Math.abs(u(q))<leaf.w/2);
   assert.equal(pull.length,1);
   const bar=pull[0];
   assert.equal(bar.ht,.95);assert.equal(bar.d,.075);
   assert(bar.y-bar.ht/2>leaf.y-leaf.ht/2+.12);
   assert(bar.y+bar.ht/2<leaf.y+leaf.ht/2);
   const mounts=entryTrim.filter(q=>q.lsbEntryTrim==='mount'&&q.angle===leaf.angle&&Math.abs(u(q)-u(bar))<1e-7);
   assert.equal(mounts.length,2);
   for(const q of mounts){
    assert(Math.abs(Math.abs(q.y-bar.y)-.38)<1e-8);
    assert(Math.abs(v(q)-q.d/2-leaf.d/2)<1e-7);
    assert(Math.abs(v(q)+q.d/2-v(bar)+bar.d/2)<1e-7);
   }
   const upper=p.panels.find(q=>q.mat==='lobby'&&q.d===.065&&q.y>leaf.y&&q.angle===leaf.angle&&Math.abs(u(q))<1e-7);
   assert(upper);
   const jambs=entryTrim.filter(q=>q.lsbEntryTrim==='upperJamb'&&q.angle===leaf.angle&&Math.abs(u(q))<leaf.w/2+.06);
   assert.equal(jambs.length,2);
   for(const q of jambs){
    assert(Math.abs(Math.abs(u(q))-(leaf.w+.055)/2)<1e-7);
    assert(Math.abs(q.y-q.ht/2-(upper.y-upper.ht/2))<1e-7);
    assert(Math.abs(q.y+q.ht/2-(upper.y+upper.ht/2))<1e-7);
    assert(Math.abs(Math.abs(u(q))-q.w/2-upper.w/2)<1e-7);
   }
   const topRail=p.panels.find(q=>q.mat==="black"&&q.ht===.07&&q.d===.13&&q.angle===leaf.angle&&Math.abs(u(q))<1e-7&&Math.abs(q.y-(p.h/6*.88-.035))<1e-7);
   assert(topRail);
   assert(Math.abs(topRail.y-topRail.ht/2-(upper.y+upper.ht/2))<1e-7);
   assert(upper.ht>0&&upper.w>0);
   {
   }
  }
  const thresholds=entryTrim.filter(a=>a.lsbEntryTrim==='threshold');
  assert.equal(thresholds.length,2);
  for(const rail of kicks){
   const u=q=>(q.x-rail.x)*Math.cos(rail.angle)-(q.z-rail.z)*Math.sin(rail.angle);
   const v=q=>(q.x-rail.x)*Math.sin(rail.angle)+(q.z-rail.z)*Math.cos(rail.angle);
   const matched=thresholds.filter(q=>q.angle===rail.angle&&Math.abs(u(q))<1e-7);
   assert.equal(matched.length,1);
   const q=matched[0];
   assert.equal(q.mat,'metal');assert.equal(q.d,.20);
   assert(Math.abs(q.y-q.ht/2)<1e-8);
   assert(Math.abs(q.y+q.ht/2-(rail.y-rail.ht/2))<1e-8);
   assert(q.w>rail.w+.11);
   assert(v(q)+q.d/2>=rail.d/2);
  }
  assert.equal(p.panels.filter(a=>a.mat==='lobby'&&a.d===.065).length,4);
  // Ensure sign strokes touch upper glass, stay within the pane,
  // do not overlap and read correctly from the outside.
  const sign=p.panels.filter(q=>q.lsbEntrySign), centers=[];
  assert(sign.length>100);
  for(const word of ['LIFE SCIENCES','BUILDING']){
   const strokes=sign.filter(q=>q.lsbEntrySign===word);
   assert(strokes.length>0);
   const first=strokes[0],u=q=>q.x*Math.cos(first.angle)-q.z*Math.sin(first.angle);
   const v=q=>q.x*Math.sin(first.angle)+q.z*Math.cos(first.angle);
   centers.push((Math.min(...strokes.map(q=>u(q)-q.w/2))+Math.max(...strokes.map(q=>u(q)+q.w/2)))/2);
   const pane=p.panels.find(q=>q.mat==='lobby'&&q.d===.065&&q.y>p.h/6*.5&&q.angle===first.angle&&
    strokes.every(s=>Math.abs(u(s)-u(q))+s.w/2<=q.w/2+1e-8&&Math.abs(s.y-q.y)+s.ht/2<=q.ht/2+1e-8&&
     Math.abs(v(s)-s.d/2-v(q)-q.d/2)<1e-7));
   assert(pane);
   const letters=[...new Set(strokes.map(q=>q.signGlyph))];
   assert.deepEqual(letters,[...word].map((c,i)=>c===' '?-1:i).filter(i=>i>=0));
   for(const s of strokes){
    assert.equal(s.mat,'lsbSilver');assert.equal(s.d,.012);assert(s.ht>=.008);
    assert.equal(s.angle,first.angle);
    for(const q of strokes)if(q!==s)
     assert(Math.abs(u(s)-u(q))>=(s.w+q.w)/2-1e-7||Math.abs(s.y-q.y)>=(s.ht+q.ht)/2-1e-7);
   }
   const ranges=letters.map(k=>strokes.filter(q=>q.signGlyph===k));
   for(let i=1;i<ranges.length;i++)
    assert(Math.max(...ranges[i-1].map(q=>u(q)+q.w/2))<Math.min(...ranges[i].map(q=>u(q)-q.w/2)));
  }
  assert(centers[0]<centers[1]);
  // Timber-lined canopy covers the two adjacent entrance door leaves.
  const canopy=p.panels.filter(a=>a.lsbEntryCanopy);
  const cap=canopy.find(a=>a.lsbEntryCanopy==='cap'), backingSoffit=canopy.find(a=>a.lsbEntryCanopy==='soffitBacking');
  const strips=canopy.filter(a=>a.lsbEntryCanopy==='soffit');
  const lights=canopy.filter(a=>a.lsbEntryCanopy==='light');
  assert.equal(canopy.length,7);assert(cap&&backingSoffit);assert.equal(lights.length,2);
  assert.equal(strips.length,3);
  assert.equal(cap.mat,'black');assert.equal(backingSoffit.mat,'black');
  assert.equal(cap.w,backingSoffit.w);assert.equal(cap.d,backingSoffit.d);
  assert(Math.abs(cap.y-cap.ht/2-backingSoffit.y-backingSoffit.ht/2)<1e-8);
  const soffit=strips[1];
  const soffitDepth=q=>(q.x-cap.x)*Math.sin(cap.angle)+(q.z-cap.z)*Math.cos(cap.angle);
  for(const q of strips){
   assert.equal(q.mat,'lsbCopper');assert.equal(q.angle,cap.angle);
   assert.equal(q.w,cap.w);assert.equal(q.ht,.015);
   assert(Math.abs(q.d-(cap.d-.024)/3)<1e-8);
   assert(Math.abs(q.y+q.ht/2-(backingSoffit.y-backingSoffit.ht/2))<1e-8);
   assert(Math.abs(q.y-q.ht/2-(cap.y-cap.ht/2-.04))<1e-8);
  }
  assert(Math.abs(soffitDepth(strips[0])-strips[0].d/2+cap.d/2)<1e-8);
  assert(Math.abs(soffitDepth(strips[2])+strips[2].d/2-cap.d/2)<1e-8);
  for(let i=1;i<strips.length;i++)assert(Math.abs(soffitDepth(strips[i])-soffitDepth(strips[i-1])-strips[i].d-.012)<1e-8);
  const along=q=>(q.x-cap.x)*Math.cos(cap.angle)-(q.z-cap.z)*Math.sin(cap.angle);
  const outward=q=>(q.x-cap.x)*Math.sin(cap.angle)+(q.z-cap.z)*Math.cos(cap.angle);
  assert(Math.abs(along(leaves[0])+along(leaves[1]))<1e-8);
  for(const q of leaves){assert.equal(q.angle,cap.angle);assert(Math.abs(along(q))+q.w/2<cap.w/2);}
  for(const q of lights){
   assert.equal(q.mat,'soffitLight');assert.equal(q.angle,cap.angle);
   assert(Math.abs(q.y+q.ht/2-(soffit.y-soffit.ht/2))<1e-8);
   assert(Math.abs(along(q))+q.w/2<cap.w/2);
   assert(Math.abs(outward(q))+q.d/2<cap.d/2);
   const outerStrip=strips[2];
   assert(Math.abs(outward(q)-outward(outerStrip))<1e-8);
   assert(Math.abs(outward(q)-outward(outerStrip))+q.d/2<outerStrip.d/2);
   assert(Math.abs(q.y+q.ht/2-(outerStrip.y-outerStrip.ht/2))<1e-8);
  }
  // Timber panel joints expose a recessed backing without changing the former face plane.
  const backing=p.panels.filter(a=>a.mat==='black'&&a.d===.08&&Math.abs(a.ht-(p.h/6-.06))<1e-8);
  const timber=p.panels.filter(a=>a.mat==='lsbCopper'&&!a.lsbEntryCanopy);
  assert(backing.length>0);
  let panelCount=0;
  for(const a of backing){
   const cols=a.w>=1.10?2:1, pw=(a.w-.014*(cols-1))/cols, ph=(a.ht-.014)/2;
   const along=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
   const outward=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
   const pieces=timber.filter(q=>q.angle===a.angle&&Math.abs(outward(q)-.0575)<1e-7&&Math.abs(along(q))<a.w/2&&Math.abs(q.y-a.y)<a.ht/2);
   assert.equal(pieces.length,cols*2);panelCount+=pieces.length;
   for(const q of pieces){
    assert(Math.abs(q.w-pw)<1e-8&&Math.abs(q.ht-ph)<1e-8&&q.d===.045);
    assert(Math.abs(along(q))+q.w/2<=a.w/2+1e-8);
    assert(Math.abs(q.y-a.y)+q.ht/2<=a.ht/2+1e-8);
    assert(Math.abs(outward(q)+q.d/2-.08)<1e-7);
    assert(outward(q)-q.d/2<a.d/2);
   }
   const lower=pieces.filter(q=>q.y<a.y),upper=pieces.filter(q=>q.y>a.y);
   assert.equal(lower.length,cols);assert.equal(upper.length,cols);
   assert(Math.abs(upper[0].y-lower[0].y-ph-.014)<1e-8);
   if(cols===2){for(const row of [lower,upper])assert(Math.abs(Math.abs(along(row[0])-along(row[1]))-pw-.014)<1e-8);}
  }
  assert.equal(panelCount,timber.length);
  // Recessed dark floor seams preserve the vertical timber strips.
  const seams=p.panels.filter(a=>a.lsbTimberSeam), timberFH=p.h/6;
  assert.equal(seams.length,backing.length);
  for(const a of seams){
   assert.equal(a.mat,'black');assert.equal(a.d,.08);
   const matches=backing.filter(q=>q.angle===a.angle&&Math.abs(q.x-a.x)<1e-7&&Math.abs(q.z-a.z)<1e-7&&
    Math.abs(a.y+a.ht/2-(q.y+timberFH/2+(q.y+timberFH/2<p.h-1e-8?.03:0)))<1e-7);
   assert.equal(matches.length,1);
   assert.equal(a.w,matches[0].w);
   assert(a.y+a.ht/2<=p.h+1e-8);
  }
  // Northern timber bands repeat vertically, leaving the central atrium intact.
  const north=p.panels.filter(a=>a.lsbNorthTimber);
  const northEdges=p.ring.map((a,i)=>{
   const q=p.ring[(i+1)%p.ring.length],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz);
   return {a,q,len,nx:dz/len,nz:-dx/len};
  }).filter(e=>e.len>=8&&e.nx>.30&&e.nz<-.30);
  const atriumEdge=northEdges.reduce((best,e)=>!best||e.len>best.len?e:best,null);
  let expected=0;
  for(const e of northEdges){
   const n=Math.max(1,Math.round(e.len/1.45)),bay=e.len/n;
   for(let j=0;j<n;j+=2){
    if(e===atriumEdge&&j>=Math.floor(n/2)-3&&j<Math.floor(n/2)+3)continue;
    for(let f=1;f<6;f++){
     const t=(j+.5)/n,x=e.a[0]+(e.q[0]-e.a[0])*t+e.nx*.06,z=e.a[1]+(e.q[1]-e.a[1])*t+e.nz*.06;
     const matches=north.filter(q=>Math.abs(q.x-x)<1e-7&&Math.abs(q.z-z)<1e-7&&Math.abs(q.y-(f+.5)*p.h/6)<1e-7);
     assert.equal(matches.length,1);assert.equal(matches[0].mat,'black');expected++;
    }
   }
  }
  assert(expected>0);assert.equal(north.length,expected);
  assert(north.every(q=>Math.sin(q.angle)>.30&&Math.cos(q.angle)<-.30));
  // Frame only ordinary north-facing upper glazing, with no overlap at
  // the central mullion, jambs or head/sill joints.
  const northFrames=p.panels.filter(a=>a.lsbNorthWindowFrame);
  let framed=0;
  for(const e of northEdges){
   const n=Math.max(1,Math.round(e.len/1.45)),bay=e.len/n;
   const w=bay-2*Math.min(.12,bay*.07),angle=Math.atan2(e.nx,e.nz),fh=p.h/6;
   if(w<=.32)continue;
   for(let j=1;j<n;j+=2){
    if(e===atriumEdge&&j>=Math.floor(n/2)-3&&j<Math.floor(n/2)+3)continue;
    for(let f=1;f<6;f++){
     const cy=(f+.52)*fh,x=e.a[0]+(e.q[0]-e.a[0])*(j+.5)/n+e.nx*.16,z=e.a[1]+(e.q[1]-e.a[1])*(j+.5)/n+e.nz*.16;
     const along=q=>(q.x-x)*Math.cos(angle)-(q.z-z)*Math.sin(angle);
     const outward=q=>(q.x-x)*Math.sin(angle)+(q.z-z)*Math.cos(angle);
     const group=northFrames.filter(q=>q.angle===angle&&Math.abs(outward(q))<1e-7&&Math.abs(along(q))<w/2&&Math.abs(q.y-cy)<fh/2);
     assert.equal(group.length,8);framed++;
     assert.equal(group.filter(q=>q.lsbNorthWindowFrame==='transom').length,2);
     const half=(w-.10-.055)/2,gh=fh*.88;
     const centers=p.panels.filter(q=>q.mat==='black'&&q.angle===angle&&q.w===.055&&Math.abs(q.ht-gh)<1e-8&&Math.abs(q.y-cy)<1e-8&&Math.abs(along(q))<1e-7&&Math.abs(outward(q))<1e-7);
     assert.equal(centers.length,1);assert.equal(centers[0].d,.08);
     for(const q of group){
      assert.equal(q.mat,'black');assert.equal(q.d,.08);
      if(q.lsbNorthWindowFrame==='jamb'){
       assert.equal(q.w,.05);assert.equal(q.ht,gh);
       assert(Math.abs(Math.abs(along(q))-(w-.05)/2)<1e-7);
      }else{
       assert(Math.abs(q.w-half)<1e-8);assert.equal(q.ht,q.lsbNorthWindowFrame==='transom'?.035:.045);
       assert(Math.abs(Math.abs(along(q))-q.w/2-.055/2)<1e-7);
       assert(Math.abs(Math.abs(along(q))+q.w/2-w/2+.05)<1e-7);
       const dy=q.lsbNorthWindowFrame==='transom'?gh*.28:(q.lsbNorthWindowFrame==='sill'?-1:1)*(gh-.045)/2;
       assert(Math.abs(q.y-cy-dy)<1e-7);
       if(q.lsbNorthWindowFrame==='transom')assert(dy+q.ht/2<gh/2-.045);
      }
     }
    }
   }
  }
  assert(framed>0);assert.equal(northFrames.length,framed*8);
  // Tall northern podium glazing meets the plinth. Head/sill pieces fit
  // between uninterrupted jambs and the central mullion.
  // Ordinary podium frames meet the existing center and perimeter jambs.
  const ordinary=p.panels.filter(q=>q.lsbOrdinaryPodiumFrame);
  const ordinaryPanes=p.panels.filter(q=>q.mat==='lobby'&&q.d===.11&&!q.lsbPodiumFrame&&q.w>.32);
  assert(ordinaryPanes.length>0);
  assert.equal(ordinary.length,ordinaryPanes.length*8);
  for(const a of ordinaryPanes){
   const along=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
   const outward=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
   const parts=ordinary.filter(q=>q.angle===a.angle&&Math.abs(along(q))<a.w/2&&Math.abs(q.y-a.y)<a.ht/2&&Math.abs(outward(q)-.07)<1e-7);
   assert.equal(parts.length,8);
   const jambs=parts.filter(q=>q.lsbOrdinaryPodiumFrame==='jamb').sort((u,v)=>along(u)-along(v));
   assert.equal(jambs.length,2);
   for(const [i,q] of jambs.entries()){
    assert.equal(q.mat,'metal');assert.equal(q.d,.16);assert.equal(q.w,.055);assert.equal(q.ht,a.ht);
    assert(Math.abs(along(q)-(i===0?-1:1)*(a.w-.055)/2)<1e-7);assert.equal(q.y,a.y);
   }
   for(const kind of ['sill','head','transom']){
    const rails=parts.filter(q=>q.lsbOrdinaryPodiumFrame===kind).sort((u,v)=>along(u)-along(v));
    assert.equal(rails.length,2);
    for(const [i,q] of rails.entries()){
     const span=(a.w-.165)/2;
     assert.equal(q.mat,'metal');assert.equal(q.d,.16);assert.equal(q.ht,.055);
     assert(Math.abs(q.w-span)<1e-7);
     assert(Math.abs(along(q)-(i===0?-1:1)*(.055/2+span/2))<1e-7);
     assert(Math.abs(q.y-a.y-(kind==='transom'?a.ht*.15:(kind==='sill'?-1:1)*(a.ht-.055)/2))<1e-7);
     if(kind==='transom')assert(q.y+q.ht/2<a.y+a.ht/2-.055);
    }
   }
  }
  const podiumFrames=p.panels.filter(a=>a.lsbPodiumFrame);
  const podiumGlass=podiumFrames.filter(a=>a.lsbPodiumFrame==='glass');
  assert(podiumGlass.length>0);assert.equal(podiumFrames.length,podiumGlass.length*10);
  for(const a of podiumGlass){
   assert.equal(a.mat,'lobby');assert(Math.sin(a.angle)>.30&&Math.cos(a.angle)<-.30);
   assert(Math.abs(a.y-a.ht/2-.56)<1e-8);
   assert(Math.abs(a.y+a.ht/2-p.h/6*.94)<1e-8);
   const along=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
   const outward=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
   const group=podiumFrames.filter(q=>q.lsbPodiumFrame!=='glass'&&q.angle===a.angle&&Math.abs(along(q))<a.w/2&&Math.abs(q.y-a.y)<a.ht/2&&outward(q)>.06&&outward(q)<.10);
   assert.equal(group.length,9);
   assert.equal(group.filter(q=>q.lsbPodiumFrame==='transom').length,2);
   const mullion=group.find(q=>q.lsbPodiumFrame==='mullion');
   assert(mullion);assert.equal(mullion.w,.055);assert.equal(mullion.ht,a.ht);
   assert.equal(mullion.mat,'black');assert.equal(mullion.d,.08);
   assert(Math.abs(outward(mullion)-.09)<1e-7);
   assert(Math.abs(along(mullion))<1e-7);
   for(const q of group.filter(q=>q!==mullion)){
    assert.equal(q.mat,'black');assert.equal(q.d,.08);
    assert(Math.abs(outward(q)-.09)<1e-7);
    if(q.lsbPodiumFrame==='jamb'){
     assert.equal(q.w,.055);assert.equal(q.ht,a.ht);
     assert(Math.abs(Math.abs(along(q))-(a.w-.055)/2)<1e-7);
    }else{
     assert.equal(q.ht,.055);
     assert(Math.abs(Math.abs(along(q))-q.w/2-.055/2)<1e-7);
     assert(Math.abs(Math.abs(along(q))+q.w/2-a.w/2+.055)<1e-7);
     if(q.lsbPodiumFrame==='transom'){
      assert(Math.abs(q.y-a.y-a.ht*.15)<1e-7);
      assert(q.y+q.ht/2<a.y+a.ht/2-.055);
     }else assert(Math.abs(q.y-a.y-(q.lsbPodiumFrame==='sill'?-1:1)*(a.ht-.055)/2)<1e-7);
    }
   }
  }
  // Continuous solar spandrels span one straight OSM edge, never the adjacent facade.
  const bands=p.panels.filter(a=>a.lsbSolarBand);
  const solarEdges=p.ring.map((a,i)=>{
   const q=p.ring[(i+1)%p.ring.length],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz);
   return {a,q,len,nx:dz/len,nz:-dx/len};
  }).filter(e=>e.len>=1.4&&e.nx<-.30&&e.nz>.30);
  assert.equal(bands.length,solarEdges.length*4);
  const longest=solarEdges.reduce((a,b)=>a.len>b.len?a:b);
  for(const e of solarEdges)for(let f=2;f<6;f++){
   const y=(f+1)*p.h/6-.065,angle=Math.atan2(e.nx,e.nz);
   const outer=e===longest&&(f===3||f===5),offset=outer?.26:.12;
   const x=(e.a[0]+e.q[0])/2+e.nx*offset,z=(e.a[1]+e.q[1])/2+e.nz*offset;
   const matching=bands.filter(q=>Math.abs(q.y-y)<1e-7&&Math.abs(q.x-x)<1e-7&&Math.abs(q.z-z)<1e-7&&q.angle===angle);
   assert.equal(matching.length,1);
   const q=matching[0];
   assert.equal(q.mat,'lsbSilver');assert(Math.abs(q.w-e.len+.04)<1e-7);
   assert.equal(q.ht,.13);assert.equal(q.d,outer?.52:.22);
   assert.equal(q.lsbSolarFrame,outer?'band':undefined);
   assert(q.y+q.ht/2<=p.h+1e-8);
  }
  const frame=p.panels.filter(q=>q.lsbSolarFrame),angle=Math.atan2(longest.nx,longest.nz);
  const base=frame.filter(q=>q.lsbSolarFrame==='base'),jambs=frame.filter(q=>q.lsbSolarFrame==='jamb');
  assert.equal(frame.length,7);assert.equal(base.length,1);assert.equal(jambs.length,4);
  const local=q=>(q.x-longest.a[0])*longest.nz*-1+(q.z-longest.a[1])*longest.nx;
  for(const q of frame){
   assert.equal(q.mat,'lsbSilver');assert.equal(q.angle,angle);assert.equal(q.d,.52);
   assert(Math.abs((q.x-longest.a[0])*longest.nx+(q.z-longest.a[1])*longest.nz-.26)<1e-7);
  }
  assert(Math.abs(base[0].y-p.h/3-.065)<1e-8);
  assert(Math.abs(base[0].w-longest.len+.04)<1e-7);
  for(const q of jambs){
   assert.equal(q.w,.12);
   assert(Math.abs(local(q)-.18)<1e-7||Math.abs(local(q)-longest.len+.18)<1e-7);
   const lo=q.y-q.ht/2,hi=q.y+q.ht/2;
   assert(Math.abs(lo-p.h/3-.13)<1e-8||Math.abs(lo-p.h*2/3)<1e-8);
   assert(Math.abs(hi-p.h*2/3+.13)<1e-8||Math.abs(hi-p.h+.13)<1e-8);
   for(const fin of p.panels.filter(a=>a.mat==='pv'&&!a.roofFixture&&a.angle===angle))
    assert(Math.abs(local(fin)-local(q))>(q.w+fin.w)/2);
  }
  const fins=p.panels.filter(a=>a.mat==='pv'&&!a.roofFixture),fh=p.h/6;
  assert.equal(fins.length,496);
  assert(fins.every(a=>a.w===.028&&a.d>=.45&&a.d<=.70));
  assert(Math.abs(fins.reduce((sum,a)=>sum+a.ht*a.d,0)-6412*.09290304)<.001);
  const stacks=new Map();
  for(const a of fins){
   assert(Math.sin(a.angle)<-.30&&Math.cos(a.angle)>.30);
   assert(a.y-a.ht/2>=p.h/3);
   const key=[a.x,a.z,a.angle].join(',');
   if(!stacks.has(key))stacks.set(key,[]);
   stacks.get(key).push(a);
  }
  assert.equal(stacks.size,62);
  assert.equal(new Set(fins.map(a=>a.y)).size,8);
  for(const stack of stacks.values()){
   assert.equal(stack.length,8);
   stack.sort((a,b)=>a.y-b.y);
   for(let i=0;i<8;i+=2){
    const a=stack[i],b=stack[i+1],cy=(a.y+b.y)/2;
    assert(Math.abs(b.y-b.ht/2-(a.y+a.ht/2)-.025)<1e-8);
    assert(Math.abs(b.y+b.ht/2-(a.y-a.ht/2)-fh*.90)<1e-8);
    const rootDelta=.15+a.d/2-.14;
    const support=p.panels.filter(q=>q.mat==='metal'&&q.w===.105&&q.d===.22&&q.angle===a.angle&&
     Math.abs(q.y-cy)<1e-8&&
     Math.abs(a.x-q.x-rootDelta*Math.sin(a.angle))<1e-7&&Math.abs(a.z-q.z-rootDelta*Math.cos(a.angle))<1e-7);
    assert.equal(support.length,1);
    assert(rootDelta-a.d/2<support[0].d/2);
    // The full fin root must have a continuous supporting metal section.
    assert(Math.abs(support[0].y-support[0].ht/2-(a.y-a.ht/2))<1e-8);
    assert(Math.abs(support[0].y+support[0].ht/2-(b.y+b.ht/2))<1e-8);
   }
  }
  const roof=p.panels.filter(a=>a.roofFixture),modules=roof.filter(a=>a.mat==='pv');
  assert.equal(modules.length,286);assert.equal(roof.length,286*9);
  assert.equal(roof.filter(q=>q.lsbPVBallast).length,572);
  const clearance=(x,z)=>{
   let inside=false,min=Infinity;
   for(let i=0,j=p.ring.length-1;i<p.ring.length;j=i++){
    const a=p.ring[j],b=p.ring[i],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
    const k=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;
    min=Math.min(min,Math.hypot(x-a[0]-k*dx,z-a[1]-k*dz));
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
   }
   return inside&&min>=1.65-1e-8;
  };
  for(const a of modules){
   assert.equal(a.w,1);assert.equal(a.d,1.96);assert.equal(Math.abs(a.pitch),.10);
   assert(a.pitch*Math.cos(a.angle)>0);
   const ux=Math.cos(a.angle),uz=-Math.sin(a.angle),nx=Math.sin(a.angle),nz=Math.cos(a.angle);
   for(const u of [-.50,.50])for(const v of [-.98,.98])
    assert(clearance(a.x+ux*u+nx*v,a.z+uz*u+nz*v));
   for(const b of modules){
    if(a===b)continue;
    const du=Math.abs((a.x-b.x)*ux+(a.z-b.z)*uz),dv=Math.abs((a.x-b.x)*nx+(a.z-b.z)*nz);
    assert(du>=1.19||dv>=2.49);
   }
   const nearby=roof.filter(q=>q.mat!=='pv'&&Math.abs((q.x-a.x)*ux+(q.z-a.z)*uz)<.51&&Math.abs((q.x-a.x)*nx+(q.z-a.z)*nz)<1.01);
   const rails=nearby.filter(q=>q.mat==='metal'),supports=nearby.filter(q=>q.mat==='black');
   assert.equal(rails.length,4);assert.equal(supports.length,2);
   for(const q of rails){
    assert.equal(q.pitch,a.pitch);
    const v=(q.x-a.x)*nx+(q.z-a.z)*nz,dy=q.y-a.y;
    assert(Math.abs(v*Math.sin(a.pitch)+dy*Math.cos(a.pitch)-.036)<1e-8);
   }
   const feet=nearby.filter(q=>q.lsbPVBallast);
   assert.equal(feet.length,2);
   for(const q of supports){
    const v=(q.x-a.x)*nx+(q.z-a.z)*nz;
    assert(Math.abs(q.y-q.ht/2-p.h-.035)<1e-8);
    assert(Math.abs(q.y+q.ht/2-(a.y-v*Math.tan(a.pitch)-a.ht/2/Math.cos(a.pitch)))<1e-8);
    const pads=feet.filter(z=>Math.hypot(z.x-q.x,z.z-q.z)<1e-8);
    assert.equal(pads.length,1);
    const pad=pads[0];
    assert.equal(pad.mat,'plinth');assert.equal(pad.angle,q.angle);
    assert.equal(pad.w,.95);assert.equal(pad.d,.20);assert.equal(pad.ht,.035);
    assert(Math.abs(pad.y-pad.ht/2-p.h)<1e-8);
    assert(Math.abs(pad.y+pad.ht/2-(q.y-q.ht/2))<1e-8);
    assert(pad.w>=q.w&&pad.d>=q.d);
    for(const u of [-pad.w/2,pad.w/2])for(const v of [-pad.d/2,pad.d/2])
     assert(clearance(pad.x+ux*u+nx*v,pad.z+uz*u+nz*v));
   }
  }
  const custom=p.panels.filter(a=>a.mat==='metal'&&a.w===.105&&a.d===.22);
  assert.equal(custom.length,62*4);
  assert(custom.every(a=>Math.sin(a.angle)<-.30&&Math.cos(a.angle)>.30&&a.y-a.ht/2>=p.h/3));
  // Continuous transoms must cover every original glazed bay without
  // extending past an OSM edge or changing the custom mullion geometry.
  const transoms=p.panels.filter(a=>a.lsbSolarTransom);
  assert.equal(transoms.length,solarEdges.length*4*3);
  for(const e of solarEdges)for(let f=2;f<6;f++){
   const angle=Math.atan2(e.nx,e.nz),x=(e.a[0]+e.q[0])/2+e.nx*.13,z=(e.a[1]+e.q[1])/2+e.nz*.13;
   const cy=(f+.52)*fh;
   const rails=transoms.filter(q=>q.angle===angle&&Math.hypot(q.x-x,q.z-z)<1e-7&&Math.abs(q.y-cy)<fh*.4);
   assert.equal(rails.length,3);
   for(const q of rails){
    const offset=q.lsbSolarTransom==='center'?0:(q.lsbSolarTransom==='lower'?-1:1)*fh*.88*.28;
    assert.equal(q.mat,'metal');assert.equal(q.d,.10);
    assert.equal(q.ht,q.lsbSolarTransom==='center'?.045:.04);
    assert(Math.abs(q.y-cy-offset)<1e-7);
    assert(Math.abs(q.w-e.len+.04)<1e-7);
    assert(Math.abs(offset)+q.ht/2<fh*.88/2);
   }
   const n=Math.max(1,Math.round(e.len)),bay=e.len/n;
   for(let j=0;j<n;j++){
    const t=(j+.5)/n,gx=e.a[0]+(e.q[0]-e.a[0])*t+e.nx*.07,gz=e.a[1]+(e.q[1]-e.a[1])*t+e.nz*.07;
    const glass=p.panels.filter(q=>q.mat==='lsbGlass'&&q.angle===angle&&Math.abs(q.y-cy)<1e-7&&Math.hypot(q.x-gx,q.z-gz)<1e-7);
    assert.equal(glass.length,1);
    assert(Math.abs((j+.5)*bay-e.len/2)+glass[0].w/2<=rails[0].w/2+1e-8);
    const mullions=p.panels.filter(q=>q.mat==='metal'&&((q.w===.055&&q.d===.16)||(q.w===.105&&q.d===.22))&&q.angle===angle&&Math.abs(q.y-(q.w===.105?cy-fh*.01:cy))<1e-7&&Math.hypot(q.x-gx-e.nx*.07,q.z-gz-e.nz*.07)<1e-7);
    assert.equal(mullions.length,1);
   }
  }
 }
 if(p.profile.kind==='gates'){
  const entries=p.panels.filter(a=>a.gatesEntry==='head');
  assert(entries.length>0);
  assert.equal(p.panels.filter(a=>a.gatesEntry==='leaf').length,entries.length*2);
  assert.equal(p.panels.filter(a=>a.gatesEntry==='post').length,entries.length*3);
  for(const head of entries){
   const along=a=>(a.x-head.x)*Math.cos(head.angle)-(a.z-head.z)*Math.sin(head.angle);
   const near=a=>a.edge===head.edge&&Math.abs(a.t-head.t)<head.w/2+.2;
   const posts=p.panels.filter(a=>a.gatesEntry==='post'&&near(a)).sort((a,b)=>along(a)-along(b));
   const leaves=p.panels.filter(a=>a.gatesEntry==='leaf'&&near(a)).sort((a,b)=>along(a)-along(b));
   assert.equal(posts.length,3);assert.equal(leaves.length,2);
   const thresholds=p.panels.filter(a=>a.gatesEntry==='threshold'&&near(a));
   assert.equal(thresholds.length,1);
   const threshold=thresholds[0];
   assert.equal(threshold.mat,'black');
   assert(Math.abs(threshold.y-threshold.ht/2)<1e-8);
   assert(Math.abs(threshold.y+threshold.ht/2-.06)<1e-8);
   assert(Math.abs(along(threshold)-threshold.w/2-along(posts[0])+posts[0].w/2)<1e-7);
   assert(Math.abs(along(threshold)+threshold.w/2-along(posts[2])-posts[2].w/2)<1e-7);
   assert.equal(threshold.d,posts[0].d);
   for(const a of [...posts,...leaves]){
    assert(Math.abs(a.y-a.ht/2-.06)<1e-8);
    assert(Math.abs(a.y+a.ht/2-(head.y-head.ht/2))<1e-8);
   }
   const pulls=p.panels.filter(a=>a.gatesEntry==='pull'&&near(a)).sort((a,b)=>along(a)-along(b));
   const mounts=p.panels.filter(a=>a.gatesEntry==='mount'&&near(a));
   assert.equal(pulls.length,2);assert.equal(mounts.length,4);
   const outward=a=>(a.x-head.x)*Math.sin(head.angle)+(a.z-head.z)*Math.cos(head.angle);
   for(let i=0;i<2;i++){
    const pull=pulls[i],leaf=leaves[i],supports=mounts.filter(a=>Math.abs(along(a)-along(pull))<1e-7);
    assert.equal(supports.length,2);
    assert(Math.abs(along(pull)-along(leaf))+pull.w/2<=leaf.w/2+1e-8);
    for(const a of supports){
     assert(Math.abs(outward(a)-a.d/2-outward(leaf)-leaf.d/2)<1e-7);
     assert(Math.abs(outward(a)+a.d/2-outward(pull)+pull.d/2)<1e-7);
     assert(Math.abs(a.y-pull.y)+a.ht/2<=pull.ht/2+1e-8);
     assert(Math.abs(a.y-leaf.y)+a.ht/2<=leaf.ht/2+1e-8);
    }
    assert(supports[0].y!==supports[1].y);
   }
   for(let i=0;i<2;i++){
    const a=leaves[i],left=posts[i],right=posts[i+1];
    assert(Math.abs(along(a)-a.w/2-along(left)-left.w/2)<1e-7);
    assert(Math.abs(along(a)+a.w/2-along(right)+right.w/2)<1e-7);
    assert(a.w>0);
   }
  }
 }
 for(const a of p.panels){assert([a.x,a.y,a.z,a.w,a.ht,a.d,a.angle].every(Number.isFinite));assert(a.w>0&&a.ht>0&&a.d>0);assert(Number.isFinite(a.pitch??0));assert(Number.isFinite(a.roll??0));assert(a.y-a.ht/2>=-.001&&a.y+a.ht/2<=p.h+(a.roofFixture?(p.profile.kind==='lsb'?.31:p.profile.kind==='gates'?(a.roofPavilion?3.251:.79):p.profile.kind==='allen'?(a.allenPenthouse?1.601:.70):.29):.001));}
 const m=createResearchBuilding(T,b,12);
 if(p.profile.kind==='lsb'){
  const trim=m.children.find(c=>c.name==='LSB silver perimeter and trim');
  assert(trim?.isInstancedMesh);
  const plans=p.panels.filter(a=>a.mat==='lsbSilver');
  assert.equal(trim.count,plans.length);
  assert(plans.length>0);
  const shell=m.children.find(c=>!c.isInstancedMesh);
  assert.notEqual(trim.material,shell.material[1]);
  assert.equal(shell.material[1].vertexColors,false);
  assert.equal(shell.material[1].color.getHex(),0xa6b2b8);
  assert.equal(trim.material.color.getHex(),0xffffff);
  assert.equal(trim.material.vertexColors,true);
  const a=trim.geometry.attributes,cube=new T.BoxGeometry(1,1,1);
  assert.deepEqual([...a.position.array],[...cube.attributes.position.array]);
  assert.deepEqual([...a.normal.array],[...cube.attributes.normal.array]);
  assert.deepEqual([...a.uv.array],[...cube.attributes.uv.array]);
  for(let i=0;i<a.normal.count;i++){
   const expected=new T.Color(a.normal.getZ(i)>.5?0xd5d9d8:a.normal.getY(i)>.5?0xbfc8c9:a.normal.getY(i)<-.5?0x889496:0xaab5b7);
   assert(Math.abs(a.color.getX(i)-expected.r)<1e-6);
   assert(Math.abs(a.color.getY(i)-expected.g)<1e-6);
   assert(Math.abs(a.color.getZ(i)-expected.b)<1e-6);
  }
  const matrix=new T.Matrix4(),o=new T.Object3D();
  plans.forEach((q,i)=>{
   o.position.set(q.x,q.y,q.z);o.rotation.set(q.pitch||0,q.angle,q.roll||0,'YXZ');
   o.scale.set(q.w,q.ht,q.d);o.updateMatrix();trim.getMatrixAt(i,matrix);
   assert(matrix.elements.every((v,j)=>Math.abs(v-o.matrix.elements[j])<1e-3));
  });
  cube.dispose();
 }
 m.updateMatrixWorld(true);
 // LSB roof cap uses a pale metric membrane without affecting the wall or PV.
 if(p.profile.kind==='lsb'){
  const shell=m.children.find(c=>!c.isInstancedMesh);
  const cap=shell.material[0],wall=shell.material[1];
  assert.equal(cap.name,'LSB pale roof membrane');
  assert.equal(cap.color.getHex(),0xffffff);
  assert.equal(cap.roughness,.96);assert.equal(cap.bumpScale,.001);
  assert(!wall.map);assert(!wall.bumpMap);
  assert(cap.map.isDataTexture&&cap.bumpMap.isDataTexture);
  for(const tex of [cap.map,cap.bumpMap]){
   assert.equal(tex.image.width,128);assert.equal(tex.image.height,128);
   assert.equal(tex.repeat.x,1/2.56);assert.equal(tex.repeat.y,1/2.56);
   assert.equal(tex.wrapS,T.RepeatWrapping);assert.equal(tex.wrapT,T.RepeatWrapping);
   assert(tex.generateMipmaps);
  }
  assert.equal(cap.map.colorSpace,T.SRGBColorSpace);
  assert.equal(cap.bumpMap.colorSpace,T.NoColorSpace);
  const pixels=cap.map.image.data;
  for(let i=0;i<pixels.length;i+=4){
   assert(pixels[i]>=183&&pixels[i]<=201);
   assert.equal(pixels[i+1],pixels[i]);assert.equal(pixels[i+2],pixels[i]-2);
   assert.equal(pixels[i+3],255);
  }
  assert(cap.bumpMap.image.data[0]>cap.bumpMap.image.data[4*4]);
  const {position,normal,uv}=shell.geometry.attributes;
  let n=0;
  for(let i=0;i<position.count;i++)if(Math.abs(normal.getY(i))>.999){
   assert(Math.abs(uv.getX(i)-position.getX(i))<1e-6);
   assert(Math.abs(uv.getY(i)-position.getZ(i))<1e-6);n++;
  }
  assert(n>0);
  assert(m.children.filter(c=>c.isInstancedMesh).every(c=>c.material!==cap));
 }
 assert.equal(m.userData.height,p.h+(p.panels.some(a=>a.roofPavilion)?3.25:p.panels.some(a=>a.allenPenthouse)?1.60:0));
 if(p.profile.kind==='allen'){
  // Inspect the actual instance matrix: the local outward edge must be lower.
  const ends=m.children.filter(c=>c.isInstancedMesh&&c.geometry.type==='ExtrudeGeometry');
  assert.equal(ends.length,1);assert.equal(ends[0].count,2);
  const glazing=m.children.find(c=>c.name==='Allen facade and skylight glazing');
  const panes=p.panels.filter(a=>a.mat==='glass'&&!a.shape);
  assert(glazing?.isInstancedMesh);assert.equal(glazing.count,panes.length);
  assert.equal(panes.length,353);assert.equal(panes.filter(a=>a.roofFixture).length,2);
  assert.equal(panes.filter(a=>a.allenTerraceRail==="glass").length,16);
  assert.equal(panes.filter(a=>!a.allenTerraceRail).length,337);
  assert.notEqual(glazing.material,ends[0].material);
  assert.equal(ends[0].name,'Allen atrium gable glazing');
  assert.equal(ends[0].material.vertexColors,true);
  assert.equal(ends[0].material.color.getHex(),0xffffff);
  assert.equal(ends[0].material.transparent,false);
  assert(ends[0].geometry.attributes.color);
  assert.equal(glazing.material.vertexColors,true);
  assert.equal(glazing.material.color.getHex(),0xffffff);
  assert.equal(glazing.material.transparent,false);
  assert.equal(glazing.material.roughness,.26);assert.equal(glazing.material.metalness,.22);
  const baseCube=new T.BoxGeometry(1,1,1),attrs=glazing.geometry.attributes;
  for(const key of ['position','normal','uv'])assert.deepEqual([...attrs[key].array],[...baseCube.attributes[key].array]);
  const upper=new T.Color(0x536d7a),lower=new T.Color(0x293f4b),edge=new T.Color(0x344752);
  assert.equal(attrs.color.count,attrs.position.count);
  for(let i=0;i<attrs.color.count;i++){
   const c=Math.abs(attrs.normal.getZ(i))>.5?(attrs.position.getY(i)>0?upper:lower):attrs.normal.getY(i)>.5?upper:edge;
   assert(Math.abs(attrs.color.getX(i)-c.r)<1e-6);
   assert(Math.abs(attrs.color.getY(i)-c.g)<1e-6);
   assert(Math.abs(attrs.color.getZ(i)-c.b)<1e-6);
  }
  assert.equal(glazing.instanceColor?.count,panes.length);
  const allenTints=new Set(),allenTint=new T.Color();
  let officeTintCount=0,untintedSpecialCount=0;
  panes.forEach((a,i)=>{
   glazing.getColorAt(i,allenTint);
   assert(Math.abs(allenTint.r-allenTint.g)<1e-6&&Math.abs(allenTint.g-allenTint.b)<1e-6);
   if(a.roofFixture||a.allenTerraceRail){
    assert(Math.abs(allenTint.r-1)<1e-6);untintedSpecialCount++;
   }else{
    const level=Math.round((allenTint.r-.90)/.04);
    assert(level>=0&&level<5);
    assert(Math.abs(allenTint.r-(.90+level*.04))<1e-6);
    allenTints.add(level);officeTintCount++;
   }
  });
  assert.equal(officeTintCount,335);assert.equal(untintedSpecialCount,18);
  assert.equal(allenTints.size,5);
  assert.equal(ends[0].instanceColor,null);
  const paneTransform=new T.Object3D(),paneMatrix=new T.Matrix4();
  panes.forEach((a,i)=>{
   paneTransform.position.set(a.x,a.y,a.z);
   paneTransform.rotation.set(a.pitch||0,a.angle,a.roll||0,'YXZ');
   paneTransform.scale.set(a.w,a.ht,a.d);paneTransform.updateMatrix();
   glazing.getMatrixAt(i,paneMatrix);
   assert(paneMatrix.elements.every((v,j)=>Math.abs(v-paneTransform.matrix.elements[j])<1e-3));
  });
  baseCube.dispose();
  const geom=ends[0].geometry,positions=geom.attributes.position;
  const vertexSet=new Set();
  for(let i=0;i<positions.count;i++){
   const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
   assert(Math.abs(Math.abs(x)-.5)<1e-6);
   assert(Math.abs(y+.5)<1e-6&&Math.abs(Math.abs(z)-.5)<1e-6||Math.abs(y-.5)<1e-6&&Math.abs(z)<1e-6);
   vertexSet.add([x,y,z].map(v=>Math.round(v*2)).join(','));
  }
  assert.equal(vertexSet.size,6);
  const gableAttrs=geom.attributes, lobby=m.children.find(c=>c.name==='Allen lobby glazing');
  assert.equal(gableAttrs.color.count,gableAttrs.position.count);
  for(let i=0;i<gableAttrs.color.count;i++){
   const c=Math.abs(gableAttrs.normal.getX(i))>.5?(gableAttrs.position.getY(i)>0?upper:lower):edge;
   assert(Math.abs(gableAttrs.color.getX(i)-c.r)<1e-6);
   assert(Math.abs(gableAttrs.color.getY(i)-c.g)<1e-6);
   assert(Math.abs(gableAttrs.color.getZ(i)-c.b)<1e-6);
  }
  const lobbyPlan=p.panels.filter(a=>a.mat==='lobby');
  assert(lobby?.isInstancedMesh);assert.equal(lobby.count,lobbyPlan.length);assert(lobby.count>0);
  assert.notEqual(lobby.material,glazing.material);
  assert.equal(lobby.material.vertexColors,true);assert.equal(lobby.material.color.getHex(),0xffffff);
  assert.equal(lobby.material.transparent,false);
  assert.equal(lobby.material.roughness,.30);assert.equal(lobby.material.metalness,.16);
  const la=lobby.geometry.attributes,lu=new T.Color(0x67858b),ll=new T.Color(0x39545a);
  assert.equal(la.color.count,la.position.count);
  for(let i=0;i<la.color.count;i++){
   const c=Math.abs(la.normal.getZ(i))>.5?(la.position.getY(i)>0?lu:ll):edge;
   assert(Math.abs(la.color.getX(i)-c.r)<1e-6);
   assert(Math.abs(la.color.getY(i)-c.g)<1e-6);
   assert(Math.abs(la.color.getZ(i)-c.b)<1e-6);
  }
  lobbyPlan.forEach((a,i)=>{
   paneTransform.position.set(a.x,a.y,a.z);
   paneTransform.rotation.set(a.pitch||0,a.angle,a.roll||0,'YXZ');
   paneTransform.scale.set(a.w,a.ht,a.d);paneTransform.updateMatrix();
   lobby.getMatrixAt(i,paneMatrix);
   assert(paneMatrix.elements.every((v,j)=>Math.abs(v-paneTransform.matrix.elements[j])<1e-3));
  });
  const keys=[...new Set(p.panels.map(a=>a.allenShadeGrille?'allenShadeGrille':a.shape==='gable'?'gable:'+a.mat:a.mat))];
  const plain=m.children[1+keys.indexOf('shade')],grille=m.children.find(c=>c.name==='Allen projecting shade grille');
  const shadePanels=p.panels.filter(a=>a.mat==='shade'&&!a.allenShadeGrille);
  const grillePanels=p.panels.filter(a=>a.allenShadeGrille);
  assert(grille?.isInstancedMesh);assert.equal(grille.count,220);
  assert.equal(grille.count,grillePanels.length);assert.equal(plain.count,shadePanels.length);
  assert.notEqual(grille.material,plain.material);assert(!plain.material.bumpMap);
  assert.equal(grille.material.color.getHex(),plain.material.color.getHex());
  assert.equal(grille.material.vertexColors,true);
  assert.equal(grille.material.roughness,.46);
  assert.equal(grille.material.metalness,.36);
  assert.equal(plain.material.roughness,.58);
  assert.equal(plain.material.metalness,.23);
  assert.equal(plain.material.vertexColors,false);
  const shadeNormal=grille.geometry.attributes.normal,shadeColor=grille.geometry.attributes.color;
  assert.equal(shadeColor.count,shadeNormal.count);
  for(let i=0;i<shadeNormal.count;i++){
   const ny=shadeNormal.getY(i),tone=ny<-.5?.84:ny>.5?1:.96;
   for(const channel of [shadeColor.getX(i),shadeColor.getY(i),shadeColor.getZ(i)])
    assert(Math.abs(channel-tone)<1e-6);
  }
  const bump=grille.material.bumpMap;
  assert(bump?.isDataTexture);assert.equal(bump.image.width,128);assert.equal(bump.image.height,64);
  assert.equal(bump.colorSpace,T.NoColorSpace);assert.equal(bump.generateMipmaps,true);
  assert.equal(bump.minFilter,T.LinearMipmapLinearFilter);assert.equal(grille.material.bumpScale,.0025);
  const pixels=bump.image.data;
  for(let y=0;y<64;y++)for(let x=0;x<128;x++){
   const i=(y*128+x)*4,dist=Math.min(x%8,8-x%8,y%8,8-y%8);
   assert.equal(pixels[i],dist===0?218:dist===1?172:112);
   assert.equal(pixels[i],pixels[i+1]);assert.equal(pixels[i],pixels[i+2]);assert.equal(pixels[i+3],255);
  }
  const ga=grille.geometry.attributes,pa=plain.geometry.attributes;
  assert.deepEqual([...ga.position.array],[...pa.position.array]);
  assert.deepEqual([...ga.normal.array],[...pa.normal.array]);
  for(let i=0;i<ga.uv.count;i++){
   assert.equal(ga.uv.getX(i),ga.normal.getY(i)<-.5?pa.uv.getX(i):.5);
   assert.equal(ga.uv.getY(i),ga.normal.getY(i)<-.5?pa.uv.getY(i):.5);
  }
  const matrix=new T.Matrix4(),expected=new T.Object3D();
  for(const [batch,panels] of [[plain,shadePanels],[grille,grillePanels]])for(let i=0;i<panels.length;i++){
   const a=panels[i];
   if(a.allenShadeGrille){
    assert.equal(a.mat,'shade');assert.equal(a.d,.60);assert.equal(a.ht,.13);
    expected.position.set(a.x,a.y,a.z);expected.rotation.set(a.pitch||0,a.angle,a.roll||0,'YXZ');
    expected.scale.set(a.w,a.ht,a.d);expected.updateMatrix();batch.getMatrixAt(i,matrix);
    matrix.elements.forEach((v,j)=>assert(Math.abs(v-expected.matrix.elements[j])<1e-4));
   }
   if(a.atriumBrace){
    batch.getMatrixAt(i,matrix);
    const left=new T.Vector3(-.5,0,0).applyMatrix4(matrix),right=new T.Vector3(.5,0,0).applyMatrix4(matrix);
    assert(Math.abs(right.y-left.y-a.w*Math.sin(a.roll))<1e-5);
    assert(Math.abs((right.x-left.x)*Math.cos(a.angle)-(right.z-left.z)*Math.sin(a.angle)-a.w*Math.cos(a.roll))<1e-5);
   }
   if(!a.pitch)continue;
   batch.getMatrixAt(i,matrix);
   const outer=new T.Vector3(0,0,.5).applyMatrix4(matrix);
   assert(Math.abs(outer.y-(a.y-a.d*.5*Math.sin(a.pitch)))<1e-5);
  }
 }
 if(p.profile.kind==='allen'){
  const shell=m.children.find(c=>!c.isInstancedMesh),map=shell.material[1].map;
  assert(map&&map.isDataTexture);assert.equal(map.image.width,256);assert.equal(map.image.height,128);
  assert.equal(shell.material[1].color.getHex(),0xffffff);
  const cap=shell.material[0];
  assert.equal(cap.name,'Allen dark roof membrane');
  assert.equal(cap.color.getHex(),0xffffff);
  assert.equal(cap.roughness,.9);assert.equal(cap.bumpScale,.001);
  assert(cap.map.isDataTexture&&cap.bumpMap.isDataTexture);
  for(const t of [cap.map,cap.bumpMap]){
   assert.equal(t.image.width,128);assert.equal(t.image.height,128);
   assert.equal(t.repeat.x,1/2.56);assert.equal(t.repeat.y,1/2.56);
   assert.equal(t.wrapS,T.RepeatWrapping);assert.equal(t.wrapT,T.RepeatWrapping);
   assert(t.generateMipmaps);
  }
  assert.equal(cap.map.colorSpace,T.SRGBColorSpace);
  assert.equal(cap.bumpMap.colorSpace,T.NoColorSpace);
  for(let i=0;i<cap.map.image.data.length;i+=4){
   const a=cap.map.image.data;
   assert(a[i]>=69&&a[i]<=87);
   assert.equal(a[i+1],a[i]+7);assert.equal(a[i+2],a[i]+11);assert.equal(a[i+3],255);
  }
  const {position:roofPos,normal:roofNormal,uv:roofUV}=shell.geometry.attributes;
  let roofUVs=0;
  for(let i=0;i<roofPos.count;i++)if(Math.abs(roofNormal.getY(i))>.999){
   assert(Math.abs(roofUV.getX(i)-roofPos.getX(i))<1e-6);
   assert(Math.abs(roofUV.getY(i)-roofPos.getZ(i))<1e-6);roofUVs++;
  }
  assert(roofUVs>0);
  assert(m.children.filter(c=>c.isInstancedMesh).every(c=>c.material!==cap));
  assert.equal(map.wrapS,T.RepeatWrapping);assert.equal(map.wrapT,T.RepeatWrapping);
  assert.equal(map.colorSpace,T.SRGBColorSpace);assert.equal(map.generateMipmaps,true);
  assert(Math.abs(map.repeat.x-1/.92)<1e-8);assert(Math.abs(map.repeat.y-1/.304)<1e-8);
  const bump=shell.material[1].bumpMap;
  assert(bump&&bump.isDataTexture);
  assert(bump!==map);assert.equal(bump.image.width,map.image.width);assert.equal(bump.image.height,map.image.height);
  assert.equal(bump.colorSpace,T.NoColorSpace);assert.equal(bump.wrapS,map.wrapS);assert.equal(bump.wrapT,map.wrapT);
  assert.equal(bump.magFilter,map.magFilter);assert.equal(bump.minFilter,map.minFilter);assert.equal(bump.generateMipmaps,true);
  assert.equal(bump.repeat.x,map.repeat.x);assert.equal(bump.repeat.y,map.repeat.y);assert.equal(shell.material[1].bumpScale,.006);
  const relief=bump.image.data,level=(x,y)=>relief[(y*256+x)*4];
  assert.equal(level(0,16),36);assert.equal(level(32,48),36);assert.equal(level(32,0),36);
  assert.equal(level(3,16),144);assert(level(10,16)>level(3,16));assert(level(0,48)>level(32,48));
  for(let i=0;i<relief.length;i+=4){assert.equal(relief[i],relief[i+1]);assert.equal(relief[i],relief[i+2]);assert.equal(relief[i+3],255);}
  const pixels=map.image.data,red=(x,y)=>pixels[(y*256+x)*4];
  assert(red(0,16)>red(32,16));assert(red(32,48)>red(0,48));
  const unitColors=new Set();
  for(let row=0;row<4;row++)for(let unit=0;unit<4;unit++){
   const x=(unit*64+16-(row%2)*32+256)%256,y=row*32+16;
   unitColors.add(red(x,y));
   assert(level(x,y)>level(x,row*32));
  }
  assert(unitColors.size>=6);
  for(let y=0;y<128;y++)for(let x=0;x<256;x++){
   const joint=y%32<4||(x+(Math.floor(y/32)%2)*32)%64<3,i=(y*256+x)*4;
   assert.equal(pixels[i+3],255);
   if(joint){assert.equal(red(x,y),207);assert.equal(level(x,y),36);}
   else{assert(red(x,y)>=168&&red(x,y)<=200);assert.equal(pixels[i]-pixels[i+1],49);assert.equal(pixels[i+1]-pixels[i+2],33);}
  }
  const {position:pos,normal,uv}=shell.geometry.attributes;
  let sideCount=0;
  for(let i=0;i<pos.count;i++)if(Math.abs(normal.getY(i))<=.001){
   sideCount++;
   assert(Math.abs(uv.getX(i)-(-normal.getZ(i)*pos.getX(i)+normal.getX(i)*pos.getZ(i)))<1e-3);
   assert(Math.abs(uv.getY(i)-pos.getY(i))<1e-5);
  }
  assert(sideCount>0);
 }else if(p.profile.kind==='ieb'){
  const shell=m.children.find(c=>!c.isInstancedMesh),mat=shell.material[1];
  const maps=[mat.map,mat.bumpMap,mat.roughnessMap];
  assert(maps.every(t=>t&&t.isDataTexture&&t.image.width===256&&t.image.height===128));
  for(const t of maps){
   assert.equal(t.wrapS,T.RepeatWrapping);assert.equal(t.wrapT,T.RepeatWrapping);
   assert.equal(t.generateMipmaps,true);assert.equal(t.minFilter,T.LinearMipmapLinearFilter);
   assert(Math.abs(t.repeat.x-1/.92)<1e-8);assert(Math.abs(t.repeat.y-1/.304)<1e-8);
  }
  assert.equal(maps[0].colorSpace,T.SRGBColorSpace);
  assert.equal(maps[1].colorSpace,T.NoColorSpace);assert.equal(maps[2].colorSpace,T.NoColorSpace);
  assert.equal(mat.bumpScale,.004);assert.equal(mat.roughness,1);
  const value=(t,x,y)=>t.image.data[(y*256+x)*4];
  assert(value(mat.map,80,16)<value(mat.map,16,16));
  assert(value(mat.roughnessMap,80,16)<value(mat.roughnessMap,16,16));
  assert(value(mat.bumpMap,16,0)<value(mat.bumpMap,16,16));
  assert.equal(value(mat.bumpMap,32,48),45);
  // The mortar is lighter than both clay finishes, yet remains recessed.
  // Top/bottom and side shoulders rise monotonically into the brick face.
  for(const x of [16,80]){
   assert(value(mat.map,x,1)>value(mat.map,x,3));
   for(const ys of [[2,3,4,5],[32,31,30,29]]){
    const relief=ys.map(y=>value(mat.bumpMap,x,y));
    assert(relief.every((v,i)=>i===0||v>relief[i-1]));
   }
  }
  for(const xs of [[1,2,3,4],[64,63,62,61],[65,66,67,68]]){
   const relief=xs.map(x=>value(mat.bumpMap,x,16));
   assert(relief.every((v,i)=>i===0||v>relief[i-1]));
  }
  assert(value(mat.roughnessMap,80,3)>value(mat.roughnessMap,80,4));
  assert(value(mat.roughnessMap,80,4)>value(mat.roughnessMap,80,5));
  const sample=(t,x0)=>{const a=[];for(let y=6;y<26;y++)for(let x=x0+6;x<x0+58;x++)a.push(value(t,x,y));return a;};
  const span=a=>Math.max(...a)-Math.min(...a);
  assert(span(sample(mat.bumpMap,0))>span(sample(mat.bumpMap,64)));
  assert(span(sample(mat.roughnessMap,0))>span(sample(mat.roughnessMap,64)));
  assert(new Set(sample(mat.bumpMap,0)).size>8);
  const {position:pos,normal,uv}=shell.geometry.attributes;
  let sides=0;
  for(let i=0;i<pos.count;i++)if(Math.abs(normal.getY(i))<=.001){
   sides++;assert(Math.abs(uv.getX(i)-(-normal.getZ(i)*pos.getX(i)+normal.getX(i)*pos.getZ(i)))<1e-3);
   assert(Math.abs(uv.getY(i)-pos.getY(i))<1e-5);
  }
  assert(sides>0);
 }else for(const c of m.children.filter(c=>!c.isInstancedMesh)){assert(!c.material[1].map);assert(!c.material[1].bumpMap);assert(!c.material[1].roughnessMap);}
 if(p.profile.kind==='ieb'){
  const glazing=m.children.find(c=>c.name==='IEB projecting and flush glazing');
  const list=p.panels.filter(a=>a.mat==='glass');
  assert(glazing?.isInstancedMesh);
  assert.equal(glazing.count,list.length);assert.equal(list.length,347);
  assert.equal(list.filter(a=>a.d===.035&&a.w===.40).length,28);
  assert.equal(glazing.material.vertexColors,true);
  assert.equal(glazing.material.transparent,false);
  assert.equal(glazing.material.color.getHex(),0xffffff);
  assert.equal(glazing.material.roughness,.26);assert.equal(glazing.material.metalness,.22);
  const cube=new T.BoxGeometry(1,1,1),g=glazing.geometry.attributes;
  for(const key of ['position','normal','uv'])assert.deepEqual([...g[key].array],[...cube.attributes[key].array]);
  assert.equal(g.color.count,g.position.count);
  const upper=new T.Color(0x526b78),lower=new T.Color(0x263d49),edge=new T.Color(0x28363e);
  for(let i=0;i<g.color.count;i++){
   const expected=Math.abs(g.normal.getZ(i))>.5?(g.position.getY(i)>0?upper:lower):edge;
   assert(Math.abs(g.color.getX(i)-expected.r)<1e-6);
   assert(Math.abs(g.color.getY(i)-expected.g)<1e-6);
   assert(Math.abs(g.color.getZ(i)-expected.b)<1e-6);
  }
  const object=new T.Object3D(),matrix=new T.Matrix4();
  list.forEach((a,i)=>{
   object.position.set(a.x,a.y,a.z);object.rotation.set(a.pitch||0,a.angle,a.roll||0,'YXZ');
   object.scale.set(a.w,a.ht,a.d);object.updateMatrix();glazing.getMatrixAt(i,matrix);
   assert(matrix.elements.every((v,j)=>Math.abs(v-object.matrix.elements[j])<1e-3));
  });

  // Entrance leaves and transom use the existing opaque two-sided glazing
  // technique, with a distinct palette and the original metric box geometry.
  const entryGlazing=m.children.find(c=>c.name==='IEB entrance glazing');
  const entryPanes=p.panels.filter(a=>a.mat==='lobby');
  assert(entryGlazing?.isInstancedMesh);
  assert.equal(entryGlazing.count,entryPanes.length);
  assert(entryPanes.length>0);
  assert(entryPanes.every(a=>a.iebEntryLeaf||a.iebEntryTransom));
  assert.equal(entryGlazing.material.vertexColors,true);
  assert.equal(entryGlazing.material.transparent,false);
  assert.equal(entryGlazing.material.color.getHex(),0xffffff);
  assert.equal(entryGlazing.material.roughness,.30);
  assert.equal(entryGlazing.material.metalness,.16);
  const entranceAttrs=entryGlazing.geometry.attributes;
  for(const key of ['position','normal','uv'])assert.deepEqual([...entranceAttrs[key].array],[...cube.attributes[key].array]);
  const entryUpper=new T.Color(0x657b78),entryLower=new T.Color(0x3b4742),entryEdge=new T.Color(0x29383a);
  for(let i=0;i<entranceAttrs.color.count;i++){
   const expected=Math.abs(entranceAttrs.normal.getZ(i))>.5?(entranceAttrs.position.getY(i)>0?entryUpper:entryLower):entryEdge;
   assert(Math.abs(entranceAttrs.color.getX(i)-expected.r)<1e-6);
   assert(Math.abs(entranceAttrs.color.getY(i)-expected.g)<1e-6);
   assert(Math.abs(entranceAttrs.color.getZ(i)-expected.b)<1e-6);
  }
  for(const [i,a] of entryPanes.entries()){
   object.position.set(a.x,a.y,a.z);object.rotation.set(a.pitch||0,a.angle,a.roll||0,'YXZ');
   object.scale.set(a.w,a.ht,a.d);object.updateMatrix();entryGlazing.getMatrixAt(i,matrix);
   assert(matrix.elements.every((v,j)=>Math.abs(v-object.matrix.elements[j])<1e-3));
  }
  const keys=new Set(p.panels.map(a=>a.mat));
  assert.equal(m.children.filter(c=>c.isInstancedMesh).length,keys.size);
  cube.dispose();
 }
 if(p.profile.kind==='gates'){
  // Reuse the LSB vertex-colour technique without new material batches or
  // transparent sorting. Preserve all transforms, including roof glazing.
  const glazing=m.children.find(c=>c.name==='Gates dark blue glazing');
  const list=p.panels.filter(a=>a.mat==='glass');
  assert(glazing?.isInstancedMesh);
  assert.equal(list.length,312);assert.equal(list.filter(a=>a.roofFixture).length,42);
  assert.equal(glazing.count,list.length);
  assert.equal(glazing.material.vertexColors,true);assert.equal(glazing.material.transparent,false);
  assert.equal(glazing.material.color.getHex(),0xffffff);
  assert.equal(glazing.material.roughness,.26);assert.equal(glazing.material.metalness,.22);
  const g=glazing.geometry.attributes,cube=new T.BoxGeometry(1,1,1);
  for(const key of ['position','normal','uv'])assert.deepEqual([...g[key].array],[...cube.attributes[key].array]);
  assert.equal(g.color.count,g.position.count);
  const upper=new T.Color(0x36536a),lower=new T.Color(0x1d303b),edge=new T.Color(0x283944);
  for(let i=0;i<g.color.count;i++){
   const expected=g.normal.getZ(i)>.5?(g.position.getY(i)>0?upper:lower):g.normal.getY(i)>.5?upper:edge;
   assert(Math.abs(g.color.getX(i)-expected.r)<1e-6);
   assert(Math.abs(g.color.getY(i)-expected.g)<1e-6);
   assert(Math.abs(g.color.getZ(i)-expected.b)<1e-6);
  }
  const matrix=new T.Matrix4(),object=new T.Object3D();
  list.forEach((a,i)=>{
   object.position.set(a.x,a.y,a.z);
   object.rotation.set(a.pitch||0,a.angle,a.roll||0,'YXZ');
   object.scale.set(a.w,a.ht,a.d);object.updateMatrix();glazing.getMatrixAt(i,matrix);
   assert(matrix.elements.every((v,j)=>Math.abs(v-object.matrix.elements[j])<1e-3));
  });

  // Ground-level glazing now uses its existing separate lobby batch, with
  // a cooler sky-facing top and muted warmer lower tint on both broad faces.
  const lobby=m.children.find(c=>c.name==='Gates street-level glazing');
  const lobbyPlan=p.panels.filter(a=>a.mat==='lobby');
  assert(lobby?.isInstancedMesh&&lobbyPlan.length>0);
  assert.equal(lobby.count,lobbyPlan.length);
  assert.notEqual(lobby.material,glazing.material);
  assert.equal(lobby.material.vertexColors,true);
  assert.equal(lobby.material.transparent,false);
  assert.equal(lobby.material.color.getHex(),0xffffff);
  assert.equal(lobby.material.roughness,.30);assert.equal(lobby.material.metalness,.16);
  const la=lobby.geometry.attributes;
  for(const key of ['position','normal','uv'])assert.deepEqual([...la[key].array],[...cube.attributes[key].array]);
  assert.equal(la.color.count,la.position.count);
  const lu=new T.Color(0x617985),ll=new T.Color(0x3b4540),le=new T.Color(0x303f40);
  for(let i=0;i<la.color.count;i++){
   const expected=Math.abs(la.normal.getZ(i))>.5?(la.position.getY(i)>0?lu:ll):le;
   assert(Math.abs(la.color.getX(i)-expected.r)<1e-6);
   assert(Math.abs(la.color.getY(i)-expected.g)<1e-6);
   assert(Math.abs(la.color.getZ(i)-expected.b)<1e-6);
  }
  lobbyPlan.forEach((a,i)=>{
   object.position.set(a.x,a.y,a.z);
   object.rotation.set(a.pitch||0,a.angle,a.roll||0,'YXZ');
   object.scale.set(a.w,a.ht,a.d);object.updateMatrix();lobby.getMatrixAt(i,matrix);
   assert(matrix.elements.every((v,j)=>Math.abs(v-object.matrix.elements[j])<1e-3));
  });
  const keys=[...new Set(p.panels.map(a=>a.mat))];
  assert.equal(m.children.filter(c=>c.isInstancedMesh).length,keys.length);
  cube.dispose();
 }
 if(p.profile.kind==='lsb'){
  {
   // Separate facade laminates and roof modules without changing transforms.
   const fins=m.children.find(c=>c.name==='LSB laminated photovoltaic fins');
   const roof=m.children.find(c=>c.name==='Rooftop photovoltaic modules');
   assert(fins?.isInstancedMesh&&roof?.isInstancedMesh);
   assert.notEqual(fins.material,roof.material);
   assert.equal(fins.count,496);assert.equal(roof.count,286);
   assert.equal(fins.material.vertexColors,true);
   assert.equal(fins.material.transparent,false);
   assert.equal(fins.material.color.getHex(),0xffffff);
   assert.equal(fins.material.roughness,.20);assert.equal(fins.material.metalness,.05);
   assert.equal(roof.material.color.getHex(),0xffffff);
   assert.equal(roof.material.roughness,.30);assert.equal(roof.material.metalness,.22);
   assert.equal(roof.material.vertexColors,false);
   assert(!roof.geometry.attributes.color);
   const {normal,color,position}=fins.geometry.attributes;
   assert.equal(color.count,position.count);
   const face=new T.Color(0x66827c),edge=new T.Color(0xa4b7af);
   for(let i=0;i<color.count;i++){
    const expected=Math.abs(normal.getX(i))>.5?face:edge;
    assert(Math.abs(color.getX(i)-expected.r)<1e-6);
    assert(Math.abs(color.getY(i)-expected.g)<1e-6);
    assert(Math.abs(color.getZ(i)-expected.b)<1e-6);
   }
   assert.deepEqual(Array.from(position.array),Array.from(roof.geometry.attributes.position.array));
   const actual=new T.Matrix4(),expected=new T.Object3D();
   for(const [batch,roofFixture] of [[fins,false],[roof,true]]){
    const list=p.panels.filter(a=>a.mat==='pv'&&Boolean(a.roofFixture)===roofFixture);
    assert.equal(batch.count,list.length);
    list.forEach((a,i)=>{
     expected.position.set(a.x,a.y,a.z);
     expected.rotation.set(a.pitch||0,a.angle,a.roll||0,'YXZ');
     expected.scale.set(a.w,a.ht,a.d);expected.updateMatrix();
     batch.getMatrixAt(i,actual);
     assert(actual.elements.every((v,j)=>Math.abs(v-expected.matrix.elements[j])<1e-3));
    });
   }
  }
  // The wood canopy and ground reflections distinguish lobby glazing from
  // the blue upper curtain wall. Preserve the opaque instancing contract.
  const lobby=m.children.find(c=>c.name==='LSB street-level glazing');
  const lobbyPlan=p.panels.filter(a=>a.mat==='lobby');
  assert(lobby?.isInstancedMesh&&lobbyPlan.length>0);
  assert.equal(lobby.count,lobbyPlan.length);
  assert.equal(lobby.material.vertexColors,true);
  assert.equal(lobby.material.transparent,false);
  assert.equal(lobby.material.color.getHex(),0xffffff);
  assert.equal(lobby.material.roughness,.30);
  assert.equal(lobby.material.metalness,.16);
  const la=lobby.geometry.attributes;
  assert.equal(la.color.count,la.position.count);
  for(let i=0;i<la.color.count;i++){
   const expected=new T.Color(Math.abs(la.normal.getZ(i))>.5?(la.position.getY(i)>0?0x607774:0x394b41):0x293b37);
   assert(Math.abs(la.color.getX(i)-expected.r)<1e-6);
   assert(Math.abs(la.color.getY(i)-expected.g)<1e-6);
   assert(Math.abs(la.color.getZ(i)-expected.b)<1e-6);
  }
  const lobbyMatrix=new T.Matrix4(),lobbyObject=new T.Object3D();
  lobbyPlan.forEach((a,i)=>{
   lobbyObject.position.set(a.x,a.y,a.z);
   lobbyObject.rotation.set(a.pitch||0,a.angle,a.roll||0,'YXZ');
   lobbyObject.scale.set(a.w,a.ht,a.d);lobbyObject.updateMatrix();
   lobby.getMatrixAt(i,lobbyMatrix);
   for(let j=0;j<16;j++)assert(Math.abs(lobbyMatrix.elements[j]-lobbyObject.matrix.elements[j])<1e-4);
  });
  const glazing=m.children.find(c=>c.name==='LSB blue-grey curtain wall glazing');
  assert.notEqual(lobby.material,glazing.material);
  assert(glazing?.isInstancedMesh);
  const glassPlan=p.panels.filter(a=>a.mat==='lsbGlass');
  assert.equal(glazing.count,glassPlan.length);assert.equal(glazing.count,1075);
  assert.equal(glazing.material.vertexColors,true);assert.equal(glazing.material.transparent,false);
  assert.equal(glazing.material.color.getHex(),0xffffff);
  const glassAttributes=glazing.geometry.attributes;
  const upper=new T.Color(0x5b7784),lower=new T.Color(0x48636f),edge=new T.Color(0x405760);
  const cube=new T.BoxGeometry(1,1,1);
  assert.deepEqual([...glassAttributes.position.array],[...cube.attributes.position.array]);
  assert.deepEqual([...glassAttributes.normal.array],[...cube.attributes.normal.array]);
  for(let i=0;i<glassAttributes.color.count;i++){
   const expected=glassAttributes.normal.getZ(i)>.5?(glassAttributes.position.getY(i)>0?upper:lower):edge;
   assert(Math.abs(glassAttributes.color.getX(i)-expected.r)<1e-6);
   assert(Math.abs(glassAttributes.color.getY(i)-expected.g)<1e-6);
   assert(Math.abs(glassAttributes.color.getZ(i)-expected.b)<1e-6);
  }
  // Atrium keeps its full base colour; ordinary upper glazing has five
  // bounded neutral tones, stable along a vertical bay. No extra draw batch.
  assert.equal(glazing.instanceColor?.count,glassPlan.length);
  const glassTint=new T.Color(),glassLevels=new Set();
  let atriumTintCount=0;
  glassPlan.forEach((a,i)=>{
   const hash=(Math.imul(Math.round(a.x*100),0x45d9f3b)^Math.imul(Math.round(a.z*100),0x119de1f3))>>>0;
   const expected=a.pointAtrium==='pane'?1:.88+(hash%5)*.02;
   glazing.getColorAt(i,glassTint);
   assert(Math.abs(glassTint.r-expected)<1e-6);
   assert.equal(glassTint.r,glassTint.g);assert.equal(glassTint.g,glassTint.b);
   if(a.pointAtrium==='pane')atriumTintCount++;
   else glassLevels.add(glassTint.r);
  });
  assert.equal(atriumTintCount,30);assert.equal(glassLevels.size,5);
  const glassMatrix=new T.Matrix4(),glassObject=new T.Object3D();
  for(let i=0;i<glassPlan.length;i++){
   const a=glassPlan[i];glassObject.position.set(a.x,a.y,a.z);
   glassObject.rotation.set(a.pitch||0,a.angle,a.roll||0,'YXZ');
   glassObject.scale.set(a.w,a.ht,a.d);glassObject.updateMatrix();
   glazing.getMatrixAt(i,glassMatrix);
   assert(glassMatrix.elements.every((v,j)=>Math.abs(v-glassObject.matrix.elements[j])<1e-3));
  }
  cube.dispose();
  const timber=m.children.filter(c=>c.isInstancedMesh&&c.material.map&&c.name!=='Rooftop photovoltaic modules');
  assert.equal(timber.length,1);
  const material=timber[0].material,map=material.map;
  assert.equal(timber[0].count,p.panels.filter(a=>a.mat==='lsbCopper').length);
  assert.equal(material.color.getHex(),0xffffff);assert.equal(material.roughness,1);
  const finish=material.roughnessMap;
  assert(finish?.isDataTexture);assert.equal(finish.colorSpace,T.NoColorSpace);
  assert.equal(finish.image.width,64);assert.equal(finish.image.height,128);
  assert.equal(finish.wrapS,map.wrapS);assert.equal(finish.wrapT,map.wrapT);
  assert.equal(finish.minFilter,map.minFilter);assert.equal(finish.magFilter,map.magFilter);
  assert.equal(finish.generateMipmaps,true);
  assert(map.isDataTexture);assert.equal(map.image.width,64);assert.equal(map.image.height,128);
  assert.equal(map.colorSpace,T.SRGBColorSpace);assert.equal(map.generateMipmaps,true);
  assert.equal(map.wrapS,T.RepeatWrapping);assert.equal(map.wrapT,T.RepeatWrapping);
  assert.equal(map.minFilter,T.LinearMipmapLinearFilter);
  const data=map.image.data;let horizontal=0,vertical=0;
  for(let y=0;y<128;y++)for(let x=0;x<64;x++){
   const i=(y*64+x)*4;
   assert(data[i]>=142&&data[i]<=162);assert.equal(data[i]-data[i+1],52);
   assert.equal(data[i+1]-data[i+2],29);assert.equal(data[i+3],255);
   horizontal+=Math.abs(data[i]-data[(y*64+(x+1)%64)*4]);
   vertical+=Math.abs(data[i]-data[(((y+1)%128)*64+x)*4]);
  }
  assert(horizontal>vertical*5);
  const bump=material.bumpMap;
  assert(bump&&bump.isDataTexture&&bump!==map);
  assert.equal(bump.image.width,64);assert.equal(bump.image.height,128);
  assert.equal(bump.colorSpace,T.NoColorSpace);
  assert.equal(bump.wrapS,map.wrapS);assert.equal(bump.wrapT,map.wrapT);
  assert.equal(bump.magFilter,map.magFilter);assert.equal(bump.minFilter,map.minFilter);
  assert.equal(bump.generateMipmaps,true);assert.equal(material.bumpScale,.0008);
  for(let i=0;i<data.length;i+=4){
   const value=128+4*(data[i]-152),d=bump.image.data;
   assert.equal(d[i],value);assert.equal(d[i+1],value);assert.equal(d[i+2],value);assert.equal(d[i+3],255);
   const rough=219-2*(data[i]-152),f=finish.image.data;
   assert.equal(f[i],rough);assert.equal(f[i+1],rough);assert.equal(f[i+2],rough);assert.equal(f[i+3],255);
   assert(rough>=199&&rough<=239);
  }
  // The original box UV grain follows local Z on its bottom face. Preserve
  // every panel's envelope, but align the horizontal strips' grain with the
  // long edge; the vertical cladding must retain its previous transform.
  const timberPanels=p.panels.filter(a=>a.mat==='lsbCopper');
  // Existing timber texture remains the base colour; subtle deterministic
  // per-panel linear tints must not introduce extra render batches.
  const timberTint=timber[0].instanceColor;
  assert(timberTint&&timberTint.count===timberPanels.length,'LSB timber instance tints missing');
  const tint=new T.Color(),levels=new Set();
  for(let i=0;i<timberPanels.length;i++){
   const a=timberPanels[i];
   let hash=Math.imul(Math.round(a.x*100),0x45d9f3b)^Math.imul(Math.round(a.y*100),0x27d4eb2d)^Math.imul(Math.round(a.z*100),0x119de1f3);
   hash=Math.imul(hash^(hash>>>16),0x45d9f3b);
   const expected=1-(((hash^(hash>>>16))>>>0)%9)*.0175;
   timber[0].getColorAt(i,tint);
   assert(Math.abs(tint.r-expected)<1e-6);
   assert.equal(tint.r,tint.g);assert.equal(tint.g,tint.b);
   assert(tint.r>=.859999&&tint.r<=1);
   levels.add(tint.r);
  }
  assert.equal(levels.size,9);
  const matrix=new T.Matrix4(),position=new T.Vector3(),rotation=new T.Quaternion(),scale=new T.Vector3();
  let soffits=0;
  timberPanels.forEach((a,i)=>{
   timber[0].getMatrixAt(i,matrix);matrix.decompose(position,rotation,scale);
   const isSoffit=a.lsbEntryCanopy==='soffit';
   if(isSoffit)soffits++;
   assert(position.distanceTo(new T.Vector3(a.x,a.y,a.z))<1e-3);
   assert(scale.distanceTo(new T.Vector3(isSoffit?a.d:a.w,a.ht,isSoffit?a.w:a.d))<1e-5);
   const expected=new T.Quaternion().setFromEuler(new T.Euler(a.pitch||0,a.angle+(isSoffit?Math.PI/2:0),a.roll||0,'YXZ'));
   assert(Math.abs(rotation.dot(expected))>1-1e-6);
   if(isSoffit){
    const grain=new T.Vector3(0,0,1).applyQuaternion(rotation);
    const along=new T.Vector3(1,0,0).applyAxisAngle(new T.Vector3(0,1,0),a.angle);
    assert(Math.abs(grain.dot(along))>1-1e-6);
    const actual=new T.Box3().setFromCenterAndSize(new T.Vector3(),new T.Vector3(1,1,1)).applyMatrix4(matrix);
    const oldTransform=new T.Object3D();oldTransform.position.set(a.x,a.y,a.z);
    oldTransform.rotation.set(a.pitch||0,a.angle,a.roll||0,'YXZ');oldTransform.scale.set(a.w,a.ht,a.d);oldTransform.updateMatrix();
    const prior=new T.Box3().setFromCenterAndSize(new T.Vector3(),new T.Vector3(1,1,1)).applyMatrix4(oldTransform.matrix);
    assert(actual.min.distanceTo(prior.min)<1e-3&&actual.max.distanceTo(prior.max)<1e-3);
   }
  });
  assert.equal(soffits,3);
 }
 if(p.profile.kind==='ieb'||p.profile.kind==='lsb'){
  const roof=m.children.find(c=>c.name==='Rooftop photovoltaic modules');
  assert(roof&&roof.isInstancedMesh);
  assert.equal(roof.count,p.panels.filter(a=>a.mat==='pv'&&a.roofFixture).length);
  const map=roof.material.map;
  assert(map&&map.isDataTexture);
  assert.equal(map.image.width,128);assert.equal(map.image.height,256);
  assert.equal(map.colorSpace,T.SRGBColorSpace);
  assert.equal(map.generateMipmaps,true);
  assert.equal(map.minFilter,T.LinearMipmapLinearFilter);
  assert.equal(roof.material.color.getHex(),0xffffff);
  const {uv,normal,position}=roof.geometry.attributes,base=new T.BoxGeometry(1,1,1).attributes;
  assert.deepEqual([...position.array],[...base.position.array]);
  assert.deepEqual([...normal.array],[...base.normal.array]);
  for(let i=0;i<uv.count;i++){
   if(normal.getY(i)>.5){assert.equal(uv.getX(i),base.uv.getX(i));assert.equal(uv.getY(i),base.uv.getY(i));}
   else{assert(Math.abs(uv.getX(i)-.04)<1e-6);assert(Math.abs(uv.getY(i)-.02)<1e-6);}
  }
  const data=map.image.data,at=(x,y)=>Array.from(data.slice((y*128+x)*4,(y*128+x)*4+4));
  assert.deepEqual(at(0,0),[77,91,99,255]);
  assert.deepEqual(at(5,5),[35,50,64,255]);
  assert(at(11,5)[0]>at(5,5)[0]);
 }
 const roofTop=Math.max(p.h,...p.panels.filter(a=>a.roofFixture).map(a=>a.y+a.ht/2*Math.cos(a.pitch||0)+a.d/2*Math.abs(Math.sin(a.pitch||0))));
 if(p.profile.kind==='allen')assert(Math.abs(roofTop-p.h-1.60)<1e-8);
 if(p.profile.kind==='gates')assert(Math.abs(roofTop-p.h-3.25)<1e-8);
 const bounds=new T.Box3().setFromObject(m);
 assert(!bounds.isEmpty());assert([...bounds.min.toArray(),...bounds.max.toArray()].every(Number.isFinite));
 assert(Math.abs(bounds.min.y)<.001);assert(Math.abs(bounds.max.y-roofTop)<.001);
 const xs=p.ring.map(q=>q[0]),zs=p.ring.map(q=>q[1]);
 assert(bounds.min.x>=Math.min(...xs)-.8&&bounds.max.x<=Math.max(...xs)+.8);
 assert(bounds.min.z>=Math.min(...zs)-.8&&bounds.max.z<=Math.max(...zs)+.8);
 if(p.profile.kind==='gates'){
  const shells=m.children.filter(c=>!c.isInstancedMesh);
  assert.equal(shells.length,2);
  const aggregate=shells[1].material[0],map=aggregate.map,bump=aggregate.bumpMap;
  assert.equal(aggregate.color.getHex(),0xffffff);
  assert.equal(aggregate.roughness,.96);assert.equal(aggregate.bumpScale,.004);
  assert(!shells[0].material[0].map);
  assert(!shells[1].material[1].map);
  assert.equal(map.colorSpace,T.SRGBColorSpace);assert.equal(bump.colorSpace,T.NoColorSpace);
  for(const tex of [map,bump]){
   assert(tex.isDataTexture);assert.equal(tex.image.width,128);assert.equal(tex.image.height,128);
   assert.equal(tex.wrapS,T.RepeatWrapping);assert.equal(tex.wrapT,T.RepeatWrapping);
   assert.equal(tex.repeat.x,1/2.56);assert.equal(tex.repeat.y,1/2.56);
   assert.equal(tex.minFilter,T.LinearMipmapLinearFilter);assert(tex.generateMipmaps);
  }
  const shades=new Set();
  for(let i=0;i<map.image.data.length;i+=4){
   const c=map.image.data,b=bump.image.data;
   assert(c[i]>=151&&c[i]<=197);assert.equal(c[i+1],c[i]-4);assert.equal(c[i+2],c[i]-11);
   assert.equal(c[i+3],255);assert.equal(b[i],128+(c[i]-174)*3);
   assert.equal(b[i],b[i+1]);assert.equal(b[i],b[i+2]);assert.equal(b[i+3],255);shades.add(c[i]);
  }
  assert.equal(shades.size,47);
  const roofAttrs=shells[1].geometry.attributes;
  let capVertices=0;
  for(let i=0;i<roofAttrs.position.count;i++)if(Math.abs(roofAttrs.normal.getY(i))>.999){
   assert(Math.abs(roofAttrs.uv.getX(i)-roofAttrs.position.getX(i))<1e-6);
   assert(Math.abs(roofAttrs.uv.getY(i)-roofAttrs.position.getZ(i))<1e-6);capVertices++;
  }
  assert(capVertices>0);
  const keys=[...new Set(p.panels.map(a=>a.shape==='gable'?'gable:'+a.mat:a.mat))];
  const batch=key=>m.children[2+keys.indexOf(key)];
  const flat= ['clay0','clay2'].map(batch), grooved=['clay1','clay3'].map(batch);
  assert(flat.every(c=>c.isInstancedMesh&&!c.material.bumpMap));
  assert(grooved.every(c=>c.isInstancedMesh&&!c.material.bumpMap));
  const g=grooved[0].geometry;
  assert.equal(grooved[1].geometry,g);assert.notEqual(g,flat[0].geometry);
  assert.equal(g.index.count/3,204);
  // Every shoulder and valley survives; only collinear crest midpoints
  // are removed. Keep the two grooved batches and their material UVs.
  const profileSteps=new Set();
  for(let i=0;i<g.attributes.position.count;i++){
   const pos=g.attributes.position;
   if(pos.getZ(i)>.45)profileSteps.add(Math.round((pos.getX(i)+.5)*32));
  }
  assert.deepEqual([...profileSteps].sort((a,b)=>a-b),
   Array.from({length:33},(_,i)=>i).filter(i=>i===0||i===32||i%4!==0));
  assert.equal(grooved[0].material.roughness,.82);
  assert.equal(grooved[1].material.roughness,.46);
  const {position,normal}=g.attributes;
  const valleys=new Set(),edges=new Map();
  const vertex=i=>[position.getX(i),position.getY(i),position.getZ(i)];
  const keyOf=i=>vertex(i).map(v=>Math.round(v*100000)).join(',');
  let volume=0;
  for(let i=0;i<position.count;i++){
   const [x,y,z]=vertex(i);
   assert([x,y,z,normal.getX(i),normal.getY(i),normal.getZ(i)].every(Number.isFinite));
   assert(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<1e-5);
   assert(Math.abs(x)<=.5&&Math.abs(y)<=.5&&z>=-.5&&z<=.5);
   if(Math.abs(z-.475)<1e-6){assert.equal(Math.round((x+.5)*32)%4,2);valleys.add(x);}
   if(Math.abs(x)===.5)assert(Math.abs(z)===.5);
  }
  assert.equal(valleys.size,8);
  for(let i=0;i<g.index.count;i+=3){
   const ids=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)];
   const [a,b,c]=ids.map(id=>new T.Vector3(...vertex(id)));
   assert(b.clone().sub(a).cross(c.clone().sub(a)).length()/2>1e-8);
   volume+=a.dot(b.clone().cross(c))/6;
   for(let k=0;k<3;k++){
    const [u,v]=[keyOf(ids[k]),keyOf(ids[(k+1)%3])].sort();
    const key=u+'|'+v;edges.set(key,(edges.get(key)||0)+1);
   }
  }
  assert([...edges.values()].every(n=>n===2),'grooved ceramic mesh must be closed');
  assert(Math.abs(volume-.99375)<1e-6);
  assert.deepEqual(g.boundingBox.min.toArray(),[-.5,-.5,-.5]);
  assert.deepEqual(g.boundingBox.max.toArray(),[.5,.5,.5]);
  for(const key of ['clay0','clay1','clay2','clay3'])assert.equal(batch(key).count,p.panels.filter(a=>a.mat===key).length);
 }
 assert(m.children.length<=14);assert(m.children.some(c=>c.isInstancedMesh));
 const grounded=createResearchBuilding(T,b,12,4.25);grounded.updateMatrixWorld(true);
 const gb=new T.Box3().setFromObject(grounded);
 assert(Math.abs(gb.min.y+4.25)<.001);assert(Math.abs(gb.max.y-roofTop)<.001);
 assert(Math.abs(gb.min.x-bounds.min.x)<.001&&Math.abs(gb.max.x-bounds.max.x)<.001);
 assert(Math.abs(gb.min.z-bounds.min.z)<.001&&Math.abs(gb.max.z-bounds.max.z)<.001);
 if(p.profile.kind==='allen'||p.profile.kind==='ieb'){
  const shell=grounded.children.find(c=>!c.isInstancedMesh);
  const {position:pos,normal,uv}=shell.geometry.attributes;
  let bottom=0,top=0;
  for(let i=0;i<pos.count;i++)if(Math.abs(normal.getY(i))<=.001){
   const y=pos.getY(i)+shell.position.y;
   assert(Math.abs(uv.getY(i)-y)<1e-5);
   if(Math.abs(y+4.25)<1e-5)bottom++;
   if(Math.abs(y-p.h)<1e-5)top++;
  }
  assert(bottom>0&&top>0);
 }
 assert.equal(grounded.children.length,m.children.length);
 assert.equal(grounded.userData.height,m.userData.height);
 console.log(b.id,p.profile.kind,p.panels.length,'instances',m.children.length,'draw objects');
}
assert.equal(createResearchBuilding(T,{id:222719074,tags:{ref:'LAW'},points:hits[0].points},12),null);
assert.equal(researchProfile({id:762382399,tags:{ref:'LSB'}}),null);


// Ground-level narrow IEB glazing reuses the dark perimeter profile.
{
 const plan=researchPlan(hits.find(b=>String(b.id)==="1256658649"));
 const panes=plan.panels.filter(q=>q.iebGroundNarrow==="pane");
 const trim=plan.panels.filter(q=>q.iebGroundNarrow&&q.iebGroundNarrow!=="pane");
 assert(panes.length>0);
 assert.equal(trim.length,panes.length*4);
 for(const a of panes){
  assert.equal(a.mat,"glass");
  assert(a.y+a.ht/2<plan.h/plan.profile.floors);
  const along=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
  const outward=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
  const local=trim.filter(q=>q.angle===a.angle&&Math.abs(along(q))<=a.w/2+1e-7&&Math.abs(q.y-a.y)<=a.ht/2+1e-7&&Math.abs(outward(q)-.04)<1e-7);
  assert.equal(local.length,4);
  const jambs=local.filter(q=>q.iebGroundNarrow==="jamb").sort((u,v)=>along(u)-along(v));
  assert.equal(jambs.length,2);
  for(const [i,q] of jambs.entries()){
   assert.equal(q.ht,a.ht);assert.equal(q.w,.045);
   assert(Math.abs(along(q)-(i===0?-1:1)*(a.w/2-.0225))<1e-7);
  }
  for(const [kind,sign] of [["head",1],["sill",-1]]){
   const rails=local.filter(q=>q.iebGroundNarrow===kind);
   assert.equal(rails.length,1);
   const q=rails[0];
   assert(Math.abs(q.w-(a.w-.09))<1e-8);
   assert(Math.abs(along(q))<1e-7);
   assert(Math.abs(q.y-a.y-sign*(a.ht/2-.025))<1e-8);
   assert.equal(q.ht,.05);
  }
  for(const q of local){
   assert.equal(q.mat,"iebTrim");assert.equal(q.d,.08);
   assert(outward(q)+q.d/2>a.d/2);
  }
 }
}


// Ground-level narrow IEB openings reuse the upper masonry reveal profile.
// Derive eligible bays from the actual mapped edge rather than fixing a count.
{
 const p=researchPlan(hits.find(b=>String(b.id)==="1256658649"));
 const panes=p.panels.filter(q=>q.iebGroundNarrow==="pane");
 const reveals=p.panels.filter(q=>q.iebGroundReveal);
 assert(reveals.length>0);
 let expected=0;
 for(const a of panes){
  const along=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
  const outward=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
  const edges=p.ring.map((v,i)=>{
   const end=p.ring[(i+1)%p.ring.length],dx=end[0]-v[0],dz=end[1]-v[1],len=Math.hypot(dx,dz);
   if(len<1.4)return null;
   const ux=dx/len,uz=dz/len,nx=uz,nz=-ux;
   const distance=(a.x-v[0])*nx+(a.z-v[1])*nz;
   const at=(a.x-v[0])*ux+(a.z-v[1])*uz;
   return Math.abs(distance-.145)<1e-7&&at>=0&&at<=len&&Math.abs(Math.atan2(nx,nz)-a.angle)<1e-7?len:null;
  }).filter(v=>v!==null);
  assert(edges.length>0);
  const eligible=edges.some(len=>len/Math.max(1,Math.round(len/3.25))-a.w>=.42);
  const local=reveals.filter(q=>q.angle===a.angle&&Math.abs(along(q))<=a.w/2+.11&&Math.abs(q.y-a.y)<=a.ht/2+.04&&Math.abs(outward(q)+.005)<1e-7);
  assert.equal(local.length,eligible?3:0);
  if(!eligible)continue;
  expected+=3;
  const jambs=local.filter(q=>q.iebGroundReveal==="jamb").sort((u,v)=>along(u)-along(v));
  const heads=local.filter(q=>q.iebGroundReveal==="head");
  assert.equal(jambs.length,2);assert.equal(heads.length,1);
  const head=heads[0];
  assert(Math.abs(head.y-head.ht/2-(a.y+a.ht/2))<1e-7);
  assert(Math.abs(head.w-(a.w+.20))<1e-7);
  assert(Math.abs(along(head))<1e-7);
  assert.equal(head.ht,.06);
  for(const [i,q] of jambs.entries()){
   assert.equal(q.ht,a.ht);assert.equal(q.w,.06);
   assert(Math.abs(along(q)-(i===0?-1:1)*(a.w/2+.07))<1e-7);
   assert(Math.abs(q.y-a.y)<1e-7);
  }
  for(const q of local){
   assert.equal(q.mat,"iebBrick");assert.equal(q.d,.28);
   // Reveal front is ahead of the glass and metal frame, without covering the opening.
   assert(outward(q)+q.d/2>.04+.08/2);
  }
 }
 assert.equal(reveals.length,expected);
}


// Ground masonry returns meet their fitted dark drip sill without crossing
// the glazing or the plinth; no new panel or material batch is needed.
{
 const p=researchPlan(hits.find(b=>String(b.id)==="1256658649"));
 const sills=p.panels.filter(q=>q.iebGroundRevealSill);
 const jambs=p.panels.filter(q=>q.iebGroundReveal==="jamb");
 assert(sills.length>0);
 assert.equal(sills.length*2,jambs.length);
 const claimed=new Set();
 for(const a of sills){
  const along=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
  const outward=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
  const local=jambs.filter(q=>q.angle===a.angle&&Math.abs(along(q))<=a.w/2&&
   Math.abs(q.y-q.ht/2-a.y-a.ht/2)<1e-7&&Math.abs(outward(q)+.01)<1e-7);
  assert.equal(local.length,2);
  assert.equal(a.mat,"iebTrim");assert.equal(a.ht,.07);assert.equal(a.d,.30);
  assert(a.y-a.ht/2>=.56);
  assert(along(local[0])*along(local[1])<0);
  for(const q of local){
   assert(!claimed.has(q));claimed.add(q);
   assert(Math.abs(Math.abs(along(q))+q.w/2-a.w/2)<1e-7);
   assert(Math.abs(a.d/2-(outward(q)+q.d/2)-.02)<1e-7);
  }
  const panes=p.panels.filter(q=>q.iebGroundNarrow==="pane"&&q.angle===a.angle&&
   Math.abs(along(q))<1e-7&&Math.abs(outward(q)+.005)<1e-7&&
   Math.abs(q.y-q.ht/2-a.y-a.ht/2)<1e-7);
  assert.equal(panes.length,1);
  assert(Math.abs(a.w-panes[0].w-.20)<1e-7);
 }
 assert.equal(claimed.size,jambs.length);
}


// Upper IEB narrow openings use the existing ground drip-sill profile.
// Match each sill with both masonry returns and its original pane.
{
 const p=researchPlan(hits.find(b=>String(b.id)==="1256658649"));
 const sills=p.panels.filter(q=>q.iebUpperRevealSill);
 const jambs=p.panels.filter(q=>q.upperNarrowReveal==="jamb");
 assert(sills.length>0);
 assert.equal(sills.length*2,jambs.length);
 const claimed=new Set();
 for(const a of sills){
  const along=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
  const outward=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
  const local=jambs.filter(q=>q.angle===a.angle&&Math.abs(along(q))<=a.w/2+1e-7&&
   Math.abs(q.y-q.ht/2-a.y-a.ht/2)<1e-7&&Math.abs(outward(q)+.01)<1e-7);
  assert.equal(local.length,2);
  assert.equal(a.mat,"iebTrim");assert.equal(a.ht,.07);assert.equal(a.d,.30);
  assert(a.y-a.ht/2>p.h/p.profile.floors);
  assert(along(local[0])*along(local[1])<0);
  for(const q of local){
   assert(!claimed.has(q));claimed.add(q);
   assert(Math.abs(Math.abs(along(q))+q.w/2-a.w/2)<1e-7);
   assert(Math.abs(a.d/2-(outward(q)+q.d/2)-.02)<1e-7);
  }
  const panes=p.panels.filter(q=>q.mat==="glass"&&q.d===.055&&q.angle===a.angle&&
   Math.abs(along(q))<1e-7&&Math.abs(outward(q)+.005)<1e-7&&
   Math.abs(q.y-q.ht/2-a.y-a.ht/2)<1e-7);
  assert.equal(panes.length,1);
  assert(Math.abs(a.w-panes[0].w-.20)<1e-7);
 }
 assert.equal(claimed.size,jambs.length);
}


// Ground-level narrow IEB transoms fit between the existing jambs and rails.
{
 const p=researchPlan(hits.find(b=>String(b.id)==="1256658649"));
 const panes=p.panels.filter(q=>q.iebGroundNarrow==="pane"&&q.ht>.30);
 const bars=p.panels.filter(q=>q.iebGroundTransom);
 assert(panes.length>0);
 assert.equal(bars.length,panes.length);
 const matched=new Set();
 for(const a of panes){
  const along=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
  const outward=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
  const local=bars.filter(q=>q.angle===a.angle&&Math.abs(along(q))<1e-7&&
   Math.abs(outward(q)-.04)<1e-7&&Math.abs(q.y-a.y+a.ht*.23)<1e-7);
  assert.equal(local.length,1);
  const q=local[0];
  assert(!matched.has(q));matched.add(q);
  assert.equal(q.mat,"iebTrim");assert.equal(q.ht,.045);assert.equal(q.d,.08);
  assert(Math.abs(q.w+.09-a.w)<1e-8);
  assert(q.y-q.ht/2>a.y-a.ht/2+.05);
  assert(q.y+q.ht/2<a.y+a.ht/2-.05);
  assert(outward(q)+q.d/2>a.d/2);
 }
 assert.equal(matched.size,bars.length);
}

 
// Ground broad-window transoms reuse the upper metal profile, stopping at
// the center mullion and jambs. The workshop and entry are not modified.
{
 const p=researchPlan(hits.find(b=>String(b.id)==="1256658649"));
 const panes=p.panels.filter(a=>a.iebBroadFrame==="pane"&&a.y<p.h/p.profile.floors&&a.w>.135&&a.ht>.30);
 const bars=p.panels.filter(q=>q.iebGroundBroadTransom);
 assert(panes.length>0);
 assert.equal(bars.length,panes.length*2);
 const claimed=new Set();
 for(const a of panes){
  const u=q=>(q.x-a.x)*Math.cos(a.angle)-(q.z-a.z)*Math.sin(a.angle);
  const v=q=>(q.x-a.x)*Math.sin(a.angle)+(q.z-a.z)*Math.cos(a.angle);
  const pair=bars.filter(q=>q.angle===a.angle&&Math.abs(v(q)-.04)<1e-7&&Math.abs(u(q))<a.w/2&&Math.abs(q.y-a.y+a.ht*.12)<1e-7);
  assert.equal(pair.length,2);
  assert(u(pair[0])*u(pair[1])<0);
  for(const q of pair){
   assert(!claimed.has(q));claimed.add(q);
   assert(q.mat==="iebTrim"&&q.ht===.05&&q.d===.07);
   assert(Math.abs(Math.abs(u(q))-q.w/2-.0225)<1e-7);
   assert(Math.abs(Math.abs(u(q))+q.w/2-(a.w/2-.045))<1e-7);
   assert(Math.abs(q.y-a.y)+q.ht/2<a.ht/2-.05);
  }
 }
 assert.equal(claimed.size,bars.length);
}


// Projecting IEB windows: low return transoms meet the jambs and
// align with the existing front transom without adding a material.
{
 const p=researchPlan(hits.find(b=>String(b.id)==="1256658649"));
 const glass=p.panels.filter(q=>q.mat==="glass"&&q.d===.035&&q.w===.40);
 const bars=p.panels.filter(q=>q.iebReturnTransom);
 const rails=p.panels.filter(q=>q.iebReturnRail);
 assert(glass.length>0);
 assert.equal(bars.length,glass.length);
 const seen=new Set();
 for(const a of glass){
  const angle=a.angle-Math.PI/2;
  const u=q=>(q.x-a.x)*Math.cos(angle)-(q.z-a.z)*Math.sin(angle);
  const v=q=>(q.x-a.x)*Math.sin(angle)+(q.z-a.z)*Math.cos(angle);
  const matching=bars.filter(q=>q.angle===a.angle&&Math.abs(u(q))<1e-7&&Math.abs(v(q)-.00125)<1e-7&&Math.abs(q.y-a.y+(a.ht+.08)*.38)<1e-7);
  assert.equal(matching.length,1);
  const q=matching[0];
  assert(!seen.has(q));seen.add(q);
  const pair=rails.filter(b=>b.angle===a.angle&&Math.abs(u(b))<1e-7&&Math.abs(v(b)-v(q))<1e-7&&Math.abs(Math.abs(b.y-a.y)-(a.ht/2-.035))<1e-7);
  assert.equal(pair.length,2);
  assert.equal(q.mat,"iebTrim");assert.equal(q.ht,.05);assert.equal(q.d,.065);
  assert(q.d>a.d);
  for(const b of pair){
   assert(Math.abs(b.w-q.w)<1e-8);
   assert(Math.abs(b.x-q.x)<1e-7&&Math.abs(b.z-q.z)<1e-7);
   assert(Math.abs(b.y-q.y)> (b.ht+q.ht)/2);
  }
  const front=p.panels.filter(b=>b.iebPopoutTransom&&Math.abs(b.angle-angle)<1e-7&&Math.abs(b.y-q.y)<1e-7&&Math.abs(v(b)-.27)<1e-7&&Math.abs(u(b))<3);
  assert(front.length>0);
 }
 assert.equal(seen.size,bars.length);
}

// Projecting IEB windows: rear posts close the outer side-rail corners.
{
 const p=researchPlan(hits.find(b=>String(b.id)==="1256658649"));
 const rails=p.panels.filter(q=>q.iebReturnRail);
 const posts=p.panels.filter(q=>q.iebReturnRearJamb);
 assert(posts.length>0);
 assert.equal(rails.length,posts.length*2);
 const seen=new Set();
 for(const q of posts){
  const u=a=>(a.x-q.x)*Math.cos(q.angle)-(a.z-q.z)*Math.sin(q.angle);
  const v=a=>(a.x-q.x)*Math.sin(q.angle)+(a.z-q.z)*Math.cos(q.angle);
  const pair=rails.filter(a=>a.angle===q.angle&&Math.abs(v(a))<1e-7&&
   Math.abs(Math.abs(u(a))-(a.w+q.w)/2)<1e-7&&Math.abs(Math.abs(a.y-q.y)+a.ht/2-q.ht/2)<1e-7);
  assert.equal(pair.length,2);
  assert(pair[0].y<q.y&&pair[1].y>q.y);
  assert.equal(q.mat,"iebTrim");assert.equal(q.w,.05);assert.equal(q.d,.065);
  for(const a of pair){assert(!seen.has(a));seen.add(a);assert.equal(a.d,q.d);}
 }
 assert.equal(seen.size,rails.length);
}
