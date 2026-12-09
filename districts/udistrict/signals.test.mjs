import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {signalPlan,paintSignals} from './signals.mjs';
import {crosswalkPlan} from './crosswalks.mjs';
import {warningPlan} from './curb-warnings.mjs';
import {streetNamePlan} from './street-names.mjs';
const origin=[-122.308,47.655],scale=111320*Math.cos(origin[1]*Math.PI/180);
const point=(x,z)=>[origin[0]+x/scale,origin[1]-z/110574];
const f=(id,x,z,type='CITY')=>({properties:{UNITID:id,CURRENT_STATUS:'INSVC',INT_SIGNAL_TYPE_CD:type},geometry:{type:'MultiPoint',coordinates:[point(x,z)]}});
const world={origin,roads:[{tags:{highway:'residential'},points:[[0,-50],[0,50]]}],buildings:[]};
const crossings={sites:[{id:'c1',x:0,z:0,ux:0,uz:1,width:6,depth:3,roadName:'University Way Northeast'}]};
const a=signalPlan(world,crossings,{features:[f('A',0,8)]});
assert.equal(a.sites.length,2);
assert(a.sites.every(s=>Math.abs(s.x)>3.38&&s.assemblyId==='A'));
assert.equal(signalPlan(world,crossings,{features:[f('A',0,40)]}).sites.length,0);
assert.equal(signalPlan(world,crossings,{features:[f('A',0,8,'STATE')]}).sites.length,0);
assert.equal(signalPlan(world,crossings,{features:[f('A',0,8),f('B',0,9)]}).sites.length,0);
assert.equal(signalPlan(world,crossings,{features:[f('A',0,8)]},{sites:[{x:3.9,z:-2.65},{x:4.3,z:-2.65},{x:4.8,z:-2.65}]}).sites.length,1);
// Use the rendered carriageway and pedestrian envelope, not a local width table.
const road=(tags,points=[[0,-50],[0,50]])=>({tags:{highway:'residential',...tags},points});
const planRoads=roads=>signalPlan({origin,roads,buildings:[]},crossings,{features:[f('A',0,8)]});
assert.equal(planRoads([road({width:'12 ft'})]).sites.length,2);
assert.equal(planRoads([road({}),road({highway:'pedestrian'},[[2.5,-50],[2.5,50]])]).sites.length,1);
for(const tags of [{bridge:'viaduct'},{tunnel:'building_passage'},{indoor:'yes'},{area:'yes'},{layer:'0.0'},{location:'roof'}]){
 assert.equal(planRoads([road({}),road({width:'20',...tags})]).sites.length,2);
}
assert.equal(planRoads([road({}),road({width:'20',bridge:'no',tunnel:'no',layer:'0'})]).sites.length,0);
assert.equal(planRoads([road({}),road({width:'20'},[[0,-.1],[0,.1]])]).sites.length,0);
assert.equal(planRoads([road({}),road({width:'20'},[[0,-50],null,[0,50]])]).sites.length,2);
// Closed OSM highway areas are actual exclusion polygons, not widened outlines.
// This concave-safe point/ring clearance protects the mapped walking surface.
const plaza=[ [3,-4],[6,-4],[6,-1],[3,-1],[3,-4] ];
const area=(tags={},points=plaza)=>road({highway:'pedestrian',area:'yes',...tags},points);
assert.equal(planRoads([road({}),area()]).sites.length,1);
assert(planRoads([road({}),area()]).sites.every(s=>s.x<0));
// A narrow strip within the pole clearance still blocks that candidate.
const narrow=[[3.55,-3],[3.65,-3],[3.65,-2.3],[3.55,-2.3],[3.55,-3]];
assert(planRoads([road({}),area({},narrow)]).sites.every(s=>s.x<0||s.x>4));
assert.equal(planRoads([road({}),area({highway:'service'})]).sites.length,1);
for(const tags of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{indoor:'yes'},{location:'roof'}]){
 assert.equal(planRoads([road({}),area(tags)]).sites.length,2);
}
assert.equal(planRoads([road({}),area({},plaza.slice(0,-1))]).sites.length,2);
assert.equal(planRoads([road({}),area({},[[3,-4],[6,-4],null,[3,-4]])]).sites.length,2);
// Concave surface: do not block a pole in its open notch.
const notch=[[3,-4],[6,-4],[6,-3.5],[3.4,-3.5],[3.4,-1.8],[6,-1.8],[6,-1],[3,-1],[3,-4]];
assert.equal(planRoads([road({}),area({},notch)]).sites.length,2);
// Explicit area:highway geometry can arrive in world.areas, without a road way.
const importedArea=(kind='pedestrian',tags={},points=plaza)=>({tags:{'area:highway':kind,...tags},points});
const planAreas=areas=>signalPlan({...world,areas},crossings,{features:[f('A',0,8)]});
assert.equal(planAreas([importedArea()]).sites.length,1);
assert(planAreas([importedArea()]).sites.every(s=>s.x<0));
for(const kind of ['service','residential','cycleway','footway']){
 assert.equal(planAreas([importedArea(kind)]).sites.length,1);
}
assert.equal(planAreas([importedArea('pedestrian',{},notch)]).sites.length,2);
assert(planAreas([importedArea('pedestrian',{},narrow)]).sites.every(s=>s.x<0||s.x>4));
for(const tags of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{layer:'0.0'},{indoor:'yes'},{location:'roof'}]){
 assert.equal(planAreas([importedArea('pedestrian',tags)]).sites.length,2);
}
assert.equal(planAreas([importedArea('pedestrian',{},plaza.slice(0,-1))]).sites.length,2);
assert.equal(planAreas([importedArea('pedestrian',{},[[3,-4],[6,-4],null,[3,-4]])]).sites.length,2);
assert.equal(planAreas([{tags:{amenity:'parking'},points:plaza}]).sites.length,2);
assert.equal(planAreas([importedArea('pedestrian',{bridge:'no',tunnel:'no',indoor:'no',layer:'0'})]).sites.length,1);
const scene=new T.Scene(),h=(x,z)=>17+x*.02+z*.03;
const group=paintSignals(T,scene,a,h);
assert.equal(group.userData.count,2);
assert.equal(group.children.length,9);
const matrix=new T.Matrix4(),pos=new T.Vector3();
const armMesh=group.children.find(m=>m.name==='arm');
assert.equal(armMesh.geometry.type,'CylinderGeometry');
assert.equal(armMesh.geometry.parameters.radiusTop,.045);
assert.equal(armMesh.geometry.parameters.radiusBottom,.09);
assert.equal(armMesh.geometry.parameters.height,2.5);
assert.equal(armMesh.count,a.sites.length);
armMesh.geometry.computeBoundingBox();
const ab=armMesh.geometry.boundingBox;
assert(Math.abs(ab.min.z+1.25)<1e-6&&Math.abs(ab.max.z-1.25)<1e-6);
const av=armMesh.geometry.getAttribute('position');
let startRadius=0,endRadius=0;
for(let i=0;i<av.count;i++){
 const radius=Math.hypot(av.getX(i),av.getY(i));
 if(Math.abs(av.getZ(i)+1.25)<1e-6)startRadius=Math.max(startRadius,radius);
 if(Math.abs(av.getZ(i)-1.25)<1e-6)endRadius=Math.max(endRadius,radius);
}
assert(Math.abs(startRadius-.09)<1e-6);
assert(Math.abs(endRadius-.045)<1e-6);
for(let i=0;i<a.sites.length;i++){
 const s=a.sites[i],base=h(s.x,s.z);
 armMesh.getMatrixAt(i,matrix);
 const root=new T.Vector3(0,0,-1.25).applyMatrix4(matrix);
 const tip=new T.Vector3(0,0,1.25).applyMatrix4(matrix);
 assert(Math.abs(root.x-s.x)<1e-5&&Math.abs(root.z-s.z)<1e-5);
 assert(Math.abs(root.y-base-5.35)<1e-5);
 assert(Math.abs(tip.x-s.x-2.5*Math.sin(s.armYaw))<1e-5);
 assert(Math.abs(tip.z-s.z-2.5*Math.cos(s.armYaw))<1e-5);
 assert(Math.abs(tip.y-root.y)<1e-5);
}

const pedFace=group.children.find(m=>m.name==='pedFace');
const pedBody=group.children.find(m=>m.name==='ped');
assert.equal(pedFace.count,2*a.sites.length);
assert.equal(pedFace.geometry.parameters.height,.14);
assert.equal(pedFace.material.emissive.getHex(),0);
for(let i=0;i<a.sites.length;i++){
 const s=a.sites[i],forward=[Math.sin(s.pedYaw),Math.cos(s.pedYaw)];
 pedBody.getMatrixAt(i,matrix);
 const body=new T.Vector3().setFromMatrixPosition(matrix);
 for(let j=0;j<2;j++){
  pedFace.getMatrixAt(i*2+j,matrix);pos.setFromMatrixPosition(matrix);
  assert(Math.abs(pos.y-body.y-[-.09,.09][j])<1e-5);
  assert(Math.abs((pos.x-body.x)*forward[0]+(pos.z-body.z)*forward[1]-.125)<1e-5);
  assert(Math.abs((pos.x-body.x)*forward[1]-(pos.z-body.z)*forward[0])<1e-5);
 }
}
assert(.18-pedFace.geometry.parameters.height>.039);
const visors=group.children.find(m=>m.name==='visor');
assert.equal(visors.count,6);
assert.equal(visors.geometry.parameters.openEnded,true);
assert.equal(visors.geometry.parameters.thetaStart,Math.PI/3);
assert.equal(visors.geometry.parameters.thetaLength,4*Math.PI/3);
assert.equal(visors.material.side,T.DoubleSide);
const lens=group.children.find(m=>m.name==='lens0');
assert.equal(lens.geometry.type,'CylinderGeometry');
assert.equal(lens.geometry.parameters.height,.034);
for(let i=0;i<a.sites.length;i++){
 const s=a.sites[i],forward=[Math.sin(s.vehicleYaw),Math.cos(s.vehicleYaw)];
 lens.getMatrixAt(i,matrix);
 const lp=new T.Vector3().setFromMatrixPosition(matrix);
 for(let j=0;j<3;j++){
  visors.getMatrixAt(i*3+j,matrix);pos.setFromMatrixPosition(matrix);
  assert(Math.abs((pos.x-lp.x)*forward[0]+(pos.z-lp.z)*forward[1]-.072)<1e-5);
  assert(Math.abs(pos.y-(lp.y-j*.30))<1e-5);
 }
}
lens.geometry.computeBoundingBox();
assert(Math.abs(lens.geometry.boundingBox.max.z-lens.geometry.boundingBox.min.z-.034)<1e-6);
visors.geometry.computeBoundingBox();
assert(Math.abs(visors.geometry.boundingBox.max.z-visors.geometry.boundingBox.min.z-.18)<1e-6);
// The arc must face upward after rotation, leaving the lower lens visible.
const vb=visors.geometry.boundingBox;
assert(Math.abs(vb.max.y-.145)<1e-6);
assert(Math.abs(vb.min.y+.0725)<1e-6);
const vp=visors.geometry.getAttribute('position');
for(let i=0;i<vp.count;i++)assert(vp.getY(i)>=-.072501);
// A street-level ray toward the lens must enter through the open underside.
const visorMesh=new T.Mesh(visors.geometry,visors.material);
visorMesh.updateMatrixWorld(true);
const ray=new T.Raycaster(new T.Vector3(0,-1,.05),new T.Vector3(0,1,0),0,.99);
assert.equal(ray.intersectObject(visorMesh).length,0);
const roofRay=new T.Raycaster(new T.Vector3(0,1,.05),new T.Vector3(0,-1,0),0,1);
assert(roofRay.intersectObject(visorMesh).length>0);

group.children.find(m=>m.name==='pole').getMatrixAt(0,matrix);
pos.setFromMatrixPosition(matrix);
assert(Math.abs(pos.y-h(a.sites[0].x,a.sites[0].z)-2.8)<1e-5);
const mast=group.children.find(m=>m.name==='pole');
assert.equal(mast.geometry.type,'LatheGeometry');
mast.geometry.computeBoundingBox();
const mb=mast.geometry.boundingBox;
assert(Math.abs(mb.min.y+3)<1e-6);
assert(Math.abs(mb.max.y-2.8)<1e-6);
assert(Math.abs(mb.max.x-.23)<1e-6);
const mp=mast.geometry.getAttribute('position'),mn=mast.geometry.getAttribute('normal');
for(let i=0;i<mp.count;i++){
 assert(Math.hypot(mp.getX(i),mp.getZ(i))<.230001);
 assert([mn.getX(i),mn.getY(i),mn.getZ(i)].every(Number.isFinite));
}
for(let i=0;i<a.sites.length;i++){
 const s=a.sites[i],ground=h(s.x,s.z);
 mast.getMatrixAt(i,matrix);pos.setFromMatrixPosition(matrix);
 assert(Math.abs(pos.x-s.x)<1e-5&&Math.abs(pos.z-s.z)<1e-5);
 assert(Math.abs(pos.y+mb.min.y-ground+.20)<1e-5);
 assert(Math.abs(pos.y+mb.max.y-ground-5.6)<1e-5);
}

// Count actual instances, not planned poles rejected by DEM or transforms.
const bad={...a.sites[0],id:'bad-yaw',armYaw:NaN};
const mixed={sites:[...a.sites,bad],rejected:a.rejected};
let sampled=0;
const partial=paintSignals(T,new T.Scene(),mixed,(x,z)=>{sampled++;return x===a.sites[0].x?NaN:h(x,z);});
assert.equal(sampled,2);
assert.equal(partial.userData.planned,3);
assert.equal(partial.userData.count,1);
assert.equal(partial.userData.rejectedTerrain,1);
assert.equal(partial.userData.rejectedGeometry,1);
assert.deepEqual(partial.userData.renderedIds,[a.sites[1].id]);
assert.equal(partial.children.length,9);
for(const mesh of partial.children){
 assert.equal(mesh.count,mesh.name==='visor'?3:mesh.name==='pedFace'?2:1);
 assert(mesh.instanceMatrix.array.every(Number.isFinite));
 assert(Number.isFinite(mesh.boundingSphere.radius));
}
partial.children.find(m=>m.name==='pole').getMatrixAt(0,matrix);
pos.setFromMatrixPosition(matrix);
assert(Math.abs(pos.y-h(a.sites[1].x,a.sites[1].z)-2.8)<1e-5);
const empty=paintSignals(T,new T.Scene(),a,()=>Infinity);
assert.equal(empty.userData.count,0);
assert.equal(empty.userData.planned,2);
assert.equal(empty.userData.rejectedTerrain,2);
assert.deepEqual(empty.userData.renderedIds,[]);
assert.equal(empty.children.length,0);
if(process.argv.includes('--real')){
 const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
 const w=read('data/world.json'),base='districts/udistrict/';
 const c=crosswalkPlan(w,read(base+'crosswalks.geojson'));
 const warn=warningPlan(w,c,read(base+'curb-warnings.geojson'));
 const names=streetNamePlan(w,read(base+'street-names.geojson'));
 const plan=signalPlan(w,c,read(base+'signals.geojson'),warn,names);
 assert(plan.sites.length>0,'No safely matched signal props');
 assert(plan.sites.every(s=>s.sourceDistance<=22&&s.assemblyId));
 console.log('SDOT signalized crossing props:',plan.sites.length,'rejected:',JSON.stringify(plan.rejected));
}
console.log('Signal fixture and geometry checks passed.');
