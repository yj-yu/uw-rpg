import assert from 'node:assert/strict';
import fs from 'node:fs';
import {streetNamePlan,signPanelVertices,streetNameRenderPlan,paintStreetNames} from './street-names.mjs';
const origin=[-122.308,47.655],scale=111320*Math.cos(origin[1]*Math.PI/180);
const world={origin,roads:[{id:1,tags:{highway:'secondary',width:'9'},points:[[0,-30],[0,30]]}]};
const point=(x,z,id,extra={})=>({geometry:{type:'Point',coordinates:[origin[0]+x/scale,origin[1]-z/110574]},properties:{UNITID:id,CATEGORY:'SNS',CURRENT_STATUS:'INSVC',TEXT:'University Way NE',FACING:'W',SIGNSZ:'36x8',...extra}});
const plan=streetNamePlan(world,{features:[point(6,0,'a'),point(6,0,'a'),point(0,0,'b'),point(15,0,'c'),point(6,2,'d',{FACING:''}),point(6,3,'e',{TEXT:''}),point(-6,4,'f',{FACING:'E'})]});
assert.equal(plan.sites.length,2);assert.deepEqual(plan.rejected,{invalid:2,duplicate:1,offStreet:2});
const s=plan.sites[0];assert(Math.abs(s.x-6)<1e-7);assert.equal(s.yaw,-Math.PI/2);assert.equal(s.width,36*.0254);assert.equal(s.panelHeight,8*.0254);
const v=signPanelVertices(s,(x,z)=>10+x*.2+z*.1);
assert.equal(v.length,12);assert(v.every(Number.isFinite));assert(Math.abs(v[0]-s.x)<1e-7);assert(Math.abs(v[2]-v[5])>0.9);
// Shared width and grade parity: fixtures, not surveyed sign positions.
const at=(tags,points=[[0,-30],[0,30]])=>({id:2,tags:{highway:'secondary',...tags},points});
const planAt=(roads,x=5,z=0)=>streetNamePlan({origin,roads},{features:[point(x,z,'width')]});
assert.equal(planAt([at({width:'30 ft'})]).sites.length,1);
assert.equal(planAt([at({width:'30 ft'})],4).sites.length,0);
assert.equal(planAt([at({oneway:'yes',lanes:'1'})],2.2).sites.length,1);
for(const tags of [{bridge:'viaduct'},{tunnel:'building_passage'},{indoor:'yes'},{area:'yes'},{layer:'0.0'},{location:'roof'}]){
 assert.equal(planAt([at(tags)]).sites.length,0);
}
assert.equal(planAt([at({bridge:'no',tunnel:'no',layer:'0'})]).sites.length,1);
assert.equal(planAt([at({},[[0,-.1],[0,.1]])]).sites.length,1);
assert.equal(planAt([at({},[[0,-30],null,[0,30]])]).sites.length,0);

// A nearby centerline alone is insufficient if the mapped sign lies in a
// ground-level motor area. Keep pedestrian plazas and separated grades eligible.
const apron=[[4,-2],[8,-2],[8,2],[4,2],[4,-2]];
const motorArea=(tags={},points=apron)=>at({highway:'service',area:'yes',...tags},points);
const mainRoad=at({width:'9'});
assert.equal(planAt([mainRoad,motorArea()],6).sites.length,0);
assert.equal(planAt([mainRoad,motorArea()],8.10).sites.length,0);
assert.equal(planAt([mainRoad,motorArea()],8.20).sites.length,1);
assert.equal(planAt([mainRoad,motorArea()],6).rejected.offStreet,1);
for(const tags of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{location:'roof'},{indoor:'yes'},{highway:'pedestrian'},{highway:'footway'}]){
 assert.equal(planAt([mainRoad,motorArea(tags)],6).sites.length,1);
}
assert.equal(planAt([mainRoad,motorArea({},apron.slice(0,-1))],6).sites.length,1);
assert.equal(planAt([mainRoad,motorArea({},[[4,-2],[8,-2],null,[4,-2]])],6).sites.length,1);
const notch=[[4,-2],[8,-2],[8,-1],[5,-1],[5,1],[8,1],[8,2],[4,2],[4,-2]];
assert.equal(planAt([mainRoad,motorArea({},notch)],6).sites.length,1);
assert.equal(planAt([mainRoad,motorArea({},notch)],6,-1.5).sites.length,0);
assert.equal(planAt([motorArea()],6).sites.length,0);

// The importer may store area:highway in world.areas, not roads.
const mappedArea=(tags={},points=apron)=>({id:3,tags:{'area:highway':'service',...tags},points});
const planWithAreas=(areas,x=6,z=0)=>streetNamePlan({origin,roads:[mainRoad],areas},{features:[point(x,z,'mapped-area')]});
assert.equal(planWithAreas([mappedArea()]).sites.length,0);
assert.equal(planWithAreas([mappedArea()]).rejected.offStreet,1);
assert.equal(planWithAreas([mappedArea()],8.10).sites.length,0);
assert.equal(planWithAreas([mappedArea()],8.20).sites.length,1);
assert.equal(planWithAreas([mappedArea({},notch)],6).sites.length,1);
assert.equal(planWithAreas([mappedArea({},notch)],6,-1.5).sites.length,0);
for(const tags of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{layer:'-1'},{layer:'0.0'},{location:'roof'},{location:'underground'},{indoor:'yes'},{'area:highway':'pedestrian'},{'area:highway':'footway'},{'area:highway':undefined,amenity:'parking'}]){
 assert.equal(planWithAreas([mappedArea(tags)]).sites.length,1);
}
assert.equal(planWithAreas([mappedArea({},apron.slice(0,-1))]).sites.length,1);
assert.equal(planWithAreas([mappedArea({},[[4,-2],[8,-2],null,[4,-2]])]).sites.length,1);
assert.equal(planWithAreas([mappedArea({},[[4,0],[6,0],[8,0],[4,0]])]).sites.length,1);
assert.equal(planWithAreas(null).sites.length,1);
assert.equal(planWithAreas([null,mappedArea({bridge:'no',tunnel:'no',layer:'0'})]).sites.length,0);

 // Render only supported DEM points and retain a single sample for pole/panel.
 // Interleaved support IDs at two distant points must not spawn a third pole.
 const supportSites=[{...s,id:'a',support:'shared',x:6,z:0},
  {...s,id:'b',support:'shared',x:6,z:10},
  {...s,id:'c',support:'shared',x:6,z:.2},
  {...s,id:'shared',support:'',x:6,z:0},
  {...s,id:'d',support:'missing',x:6,z:20}];
 let samples=0;
 const drawPlan=streetNameRenderPlan({sites:supportSites},(x,z)=>{samples++;return z===20?NaN:10+z*.2;});
 assert.equal(samples,5);
 assert.equal(drawPlan.sites.length,4);
 assert.equal(drawPlan.rejectedTerrain,1);
 assert.deepEqual(drawPlan.poles.map(p=>p.id),['a','b','shared']);
 assert.equal(drawPlan.sites[2].base,10.04);
 assert.equal(supportSites[0].base,undefined);
 assert.equal(streetNameRenderPlan({sites:supportSites},()=>Infinity).poles.length,0);
 assert.equal(streetNameRenderPlan({sites:supportSites},()=>-Infinity).sites.length,0);
 for(const row of drawPlan.sites){
  const vertices=signPanelVertices(row,()=>row.base);
  assert(vertices.every(Number.isFinite));
  assert(Math.abs((vertices[1]+vertices[7])/2-row.mountY)<1e-9);
 }


// Prior live review: two same-facing records and one reverse-facing
// record share SAS-138337. Synthetic coordinates reproduce that topology.
const sharedStack=[
 {...s,id:'SGN-201679',support:'SAS-138337',width:.798,panelHeight:.2},
 {...s,id:'SGN-201678',support:'SAS-138337',width:1.197,panelHeight:.2},
 {...s,id:'SGN-201677',support:'SAS-138337',width:1.197,panelHeight:.2,yaw:s.yaw+Math.PI},
 {...s,id:'other-location',support:'SAS-138337',z:s.z+10},
];
const stacked=streetNameRenderPlan({sites:sharedStack},()=>10);
assert.equal(stacked.poles.length,2);
assert.equal(stacked.sites.length,4);
assert.equal(stacked.sites[0].mountY,12.6);
assert.equal(stacked.sites[3].mountY,12.6);
assert(stacked.poles[0].poleHeight>2.6);
assert(Math.abs(stacked.poles[1].poleHeight-2.6)<1e-9);
for(let i=1;i<3;i++){
 const a=stacked.sites[i-1],b=stacked.sites[i];
 assert(b.mountY-b.panelHeight/2-(a.mountY+a.panelHeight/2)>=.039999);
 assert.equal(b.x,sharedStack[i].x);
 assert.equal(b.z,sharedStack[i].z);
 assert.equal(b.yaw,sharedStack[i].yaw);
}
assert.equal(sharedStack[0].mountY,undefined);

// Bad panel attributes or Float32 overflow must not poison a valid sign batch.
const invalidPanels=[{...s,id:'bad-yaw',yaw:NaN},{...s,id:'bad-width',width:0},
 {...s,id:'bad-height',panelHeight:Infinity},{...s,id:'bad-position',x:1e40}];
const invalidTerrain={...s,id:'bad-dem',x:8};
const guarded=streetNameRenderPlan({sites:[...invalidPanels,invalidTerrain,s]},x=>x===8?1e40:10);
assert.deepEqual(guarded.sites.map(p=>p.id),[s.id]);
assert.deepEqual(guarded.poles.map(p=>p.id),[s.id]);
assert.equal(guarded.rejectedGeometry,4);
assert.equal(guarded.rejectedTerrain,1);

// Actual Three.js CPU geometry; the canvas context is a test double, not WebGL.
const T=await import('three');
const canvas=()=>({getContext:()=>({fillRect(){},strokeRect(){},fillText(){},save(){},restore(){},translate(){},scale(){}})});
const scene=new T.Scene();
const group=paintStreetNames(T,scene,{sites:supportSites,rejected:{}},(x,z)=>z===20?NaN:10+z*.2,canvas);
assert.equal(group.userData.count,4);
assert.deepEqual(group.userData.renderedIds,['a','b','c','shared']);
assert.equal(group.userData.rejectedGeometry,0);
assert.equal(group.userData.poleCount,3);
assert.equal(group.userData.rejectedTerrain,1);
assert.equal(group.children.length,4);
assert.equal(group.userData.bracketCount,1);
assert.equal(drawPlan.brackets.length,1);
assert.equal(stacked.brackets.length,0);
const arms=group.children[3],armMatrix=new T.Matrix4();
assert.equal(arms.name,'SDOT street-name mounting arms');
assert.equal(arms.count,1);
assert(Number.isFinite(arms.boundingSphere.radius));
arms.getMatrixAt(0,armMatrix);
const armA=new T.Vector3(0,0,-.5).applyMatrix4(armMatrix);
const armB=new T.Vector3(0,0,.5).applyMatrix4(armMatrix);
const poleAnchor=new T.Vector3(drawPlan.poles[0].x,drawPlan.sites[2].mountY,drawPlan.poles[0].z);
const bladeAnchor=new T.Vector3(drawPlan.sites[2].x+Math.sin(drawPlan.sites[2].yaw)*.044,drawPlan.sites[2].mountY,drawPlan.sites[2].z+Math.cos(drawPlan.sites[2].yaw)*.044);
assert(armA.distanceTo(poleAnchor)<.013);
assert(armB.distanceTo(bladeAnchor)<.013);
assert.equal(drawPlan.sites[2].z,.2);
assert.equal(group.children[0].count,3);
assert.equal(group.children[2].geometry.attributes.position.count,16);
assert([...group.children[0].instanceMatrix.array].every(Number.isFinite));
assert([...group.children[2].geometry.attributes.position.array].every(Number.isFinite));
assert(Number.isFinite(group.children[0].boundingSphere.radius));
assert(Number.isFinite(group.children[2].geometry.boundingSphere.radius));
assert.equal(group.children[2].geometry.index.count,24);
const blades=group.children[1],faceMesh=group.children[2],matrix=new T.Matrix4();
assert.equal(blades.count,4);
assert.equal(blades.name,'SDOT street-name metal blades');
assert(Number.isFinite(blades.boundingSphere.radius));
for(let i=0;i<drawPlan.sites.length;i++){
 const row=drawPlan.sites[i],n=new T.Vector3(Math.sin(row.yaw),0,Math.cos(row.yaw));
 const origin=new T.Vector3(row.x,row.mountY,row.z);
 blades.getMatrixAt(i,matrix);
 const center=new T.Vector3().setFromMatrixPosition(matrix);
 assert(Math.abs(center.clone().sub(origin).dot(n)-.044)<1e-5);
 const front=new T.Vector3(0,0,.006).applyMatrix4(matrix);
 const atlas=new T.Vector3().fromBufferAttribute(faceMesh.geometry.attributes.position,i*4);
 assert(Math.abs(atlas.clone().sub(front).dot(n)-.001)<1e-5);
 assert(Math.abs(new T.Vector3(0,0,-.006).applyMatrix4(matrix).sub(origin).dot(n)-.038)<1e-5);
 const normal=new T.Vector3().fromBufferAttribute(faceMesh.geometry.attributes.normal,i*4);
 assert(normal.dot(n)>.999);
}
group.updateMatrixWorld(true);
const target=drawPlan.sites[1],n=new T.Vector3(Math.sin(target.yaw),0,Math.cos(target.yaw));
const center=new T.Vector3(target.x,target.mountY,target.z);
const ray=new T.Raycaster(center.clone().addScaledVector(n,-.2),n);
assert(ray.intersectObject(blades).some(hit=>hit.instanceId===1));
assert.equal(ray.intersectObject(faceMesh).length,0);
assert(scene.children.includes(group));
const empty=paintStreetNames(T,scene,{sites:supportSites,rejected:{}},()=>NaN,()=>{throw Error('Unexpected canvas allocation');});
assert.equal(empty.children.length,0);
assert.equal(empty.userData.count,0);
assert.equal(empty.userData.bracketCount,0);
assert.equal(empty.userData.rejectedTerrain,5);

const stackedGroup=paintStreetNames(T,new T.Scene(),{sites:sharedStack,rejected:{}},()=>10,canvas);
const poleMatrix=new T.Matrix4(),bladeMatrix=new T.Matrix4();
stackedGroup.children[0].getMatrixAt(0,poleMatrix);
const poleTop=new T.Vector3(0,1.3,0).applyMatrix4(poleMatrix);
assert(Math.abs(poleTop.y-stacked.sites[2].mountY)<1e-5);
 // Verify actual support geometry at the original anchor on sloping terrain,
 // including a taller shared pole and a separate single-panel pole.
 const buriedPoles=stackedGroup.children[0];
 buriedPoles.geometry.computeBoundingBox();
 const box=buriedPoles.geometry.boundingBox;
 for(let i=0;i<stacked.poles.length;i++){
  const row=stacked.poles[i];
  buriedPoles.getMatrixAt(i,poleMatrix);
  const foot=new T.Vector3(0,box.min.y,0).applyMatrix4(poleMatrix);
  const cap=new T.Vector3(0,box.max.y,0).applyMatrix4(poleMatrix);
  assert(Math.abs(foot.y-row.base+.12)<1e-5);
  assert(Math.abs(cap.y-row.base-row.poleHeight)<1e-5);
  assert(Math.abs(foot.x-row.x)<1e-5&&Math.abs(foot.z-row.z)<1e-5);
 }

for(let i=0;i<3;i++){
 stackedGroup.children[1].getMatrixAt(i,bladeMatrix);
 const bladeCenter=new T.Vector3().setFromMatrixPosition(bladeMatrix);
 const atlas=stackedGroup.children[2].geometry.attributes.position;
 assert(Math.abs(bladeCenter.y-stacked.sites[i].mountY)<1e-5);
 assert(Math.abs((atlas.getY(i*4)+atlas.getY(i*4+2))/2-bladeCenter.y)<1e-5);
}
const guardedGroup=paintStreetNames(T,new T.Scene(),{sites:[...invalidPanels,invalidTerrain,s],rejected:{}},x=>x===8?1e40:10,canvas);
assert.equal(guardedGroup.userData.count,1);
assert.equal(guardedGroup.userData.poleCount,1);
assert.equal(guardedGroup.userData.rejectedGeometry,4);
assert.equal(guardedGroup.userData.rejectedTerrain,1);
assert.deepEqual(guardedGroup.userData.renderedIds,[s.id]);
assert(guardedGroup.children.every(mesh=>Number.isFinite((mesh.boundingSphere||mesh.geometry.boundingSphere).radius)));


 // Atlas packing must not squeeze a 36x8 blade's lettering horizontally.
 // Capture canvas calls (not pixels) and verify UV stretch cancellation for
 // measured and fallback widths, with independent transforms per panel.
 const lettering=[],transforms=[],borders=[],centers=[];
 let depth=0;
 const layoutCanvas=()=>({getContext:()=>({
  fillRect(){},strokeRect(...args){borders.push(args);},
  save(){depth++;assert.equal(depth,1);},restore(){depth--;assert.equal(depth,0);},
  translate(...args){centers.push(args);},scale(...args){transforms.push(args);},
  fillText(...args){lettering.push(args);}
 })});
 const layoutSites=[{...s,id:'layout-measured',width:36*.0254,panelHeight:8*.0254},
  {...s,id:'layout-fallback',text:'NE Campus Pkwy',width:.798,panelHeight:.2,z:s.z+2}];
 const layoutGroup=paintStreetNames(T,new T.Scene(),{sites:layoutSites,rejected:{}},()=>10,layoutCanvas);
 assert.equal(layoutGroup.userData.count,2);
 assert.equal(depth,0);
 assert.deepEqual(centers,[[256,32],[768,32]]);
 assert.equal(lettering.length,2);
 for(let i=0;i<layoutSites.length;i++){
  const row=layoutSites[i],w=60*row.width/row.panelHeight;
  assert(Math.abs(transforms[i][0]*w-508)<1e-9);
  assert.equal(transforms[i][1],1);
  assert.equal(lettering[i][0],row.text);
  assert.equal(lettering[i][1],0);assert.equal(lettering[i][2],0);
  assert(Math.abs(lettering[i][3]-(w-12))<1e-9);
  assert(Math.abs(borders[i][2]-(w-6))<1e-9);
  assert.equal(borders[i][3],54);
  assert(Math.abs(transforms[i][0]*row.width/508-row.panelHeight/60)<1e-12);
 }

// Every atlas page, including a sparse tail page, needs opaque green gutters.
const atlasPages=[];
const atlasCanvas=()=>{
 const page={fills:[],labels:0};
 atlasPages.push(page);
 return {getContext:()=>({
  fillStyle:'',
  fillRect(...args){page.fills.push([this.fillStyle,...args]);},
  strokeRect(){},save(){},restore(){},translate(){},scale(){},
  fillText(){page.labels++;}
 })};
};
const pagedSites=Array.from({length:129},(_,i)=>({...s,id:'atlas-'+i,z:s.z+i,support:''}));
const pagedGroup=paintStreetNames(T,new T.Scene(),{sites:pagedSites,rejected:{}},()=>10,atlasCanvas);
assert.equal(pagedGroup.userData.count,129);
assert.equal(atlasPages.length,2);
assert.deepEqual(atlasPages.map(p=>p.labels),[128,1]);
for(const p of atlasPages)assert.deepEqual(p.fills,[['#205b46',0,0,2048,2048]]);
const atlasMeshes=pagedGroup.children.filter(m=>m.material.map);
assert.equal(atlasMeshes.length,2);
assert.deepEqual(atlasMeshes.map(m=>m.geometry.attributes.uv.count),[512,4]);
for(const m of atlasMeshes){
 const uv=m.geometry.attributes.uv.array;
 assert([...uv].every(n=>n>0&&n<1));
 assert.equal(m.material.map.generateMipmaps,true);
}

if(process.argv.includes('--real')){
 const w=JSON.parse(fs.readFileSync('data/world.json','utf8')),inventory=JSON.parse(fs.readFileSync(new URL('./street-names.geojson',import.meta.url),'utf8')),p=streetNamePlan(w,inventory);
 assert(p.sites.length>0,'No actual street-name sign matches');
 assert.equal(p.sites.length+Object.values(p.rejected).reduce((a,b)=>a+b,0),inventory.features.length);
 fs.writeFileSync('udistrict-street-name-review.json',JSON.stringify(p,null,2));console.log('SDOT street name records:',inventory.features.length,'matched:',p.sites.length,'rejected:',JSON.stringify(p.rejected));
}
console.log('Street-name plan and oriented geometry fixtures passed.');
