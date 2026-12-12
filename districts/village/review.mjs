import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import * as T from 'three';
import {villageCenter,partitionVillageRoads,isVillageUnitPaver,isVillagePlaza,pavingGeometry} from './promenades.mjs';
// Reuse the passing Village #193 review harness (e9ac23f0).
// Preserve shared production entrypoint. Patch only the disposable CI checkout.
// Match the current integration signature without dropping DEM/wetness/bridge/crossing arguments.
const file='game.js', original=fs.readFileSync(file,'utf8');
let game="import {partitionVillageRoads,addVillagePaving,addVillageFurniture,inVillage,addVillageTurf,addVillageGardenGround} from './districts/village/promenades.mjs';\n"+original;
const replace=(a,b)=>{assert.equal(game.split(a).length,2,'Integration hook changed: '+a);game=game.replace(a,b)};
const streetHook='buildStreets(THREE,scene,data.roads,height,terrain?.ground.geometry,streetWetness,bridgeDecks,raisedCrossing,sky.uniforms);';
replace(streetHook,'const village=partitionVillageRoads(data);'+streetHook.replace('data.roads','village.remaining')+'window.__villagePaving=addVillagePaving(THREE,scene,village.promenades,height,terrain?.ground.geometry,sky.uniforms);');
// Current main mounts the optional Ave wayfinding layer first. Pass its
// furniture-only reservation to both district passes, not player collision.
// Await the Village promise as part of the existing review furniture promise.
const mountedHook='return import(\'./systems/campus-furniture.js\').then(m=>m.addCampusFurniture(THREE,scene,data,mount.furnitureBlocked,spawn,height,sky.uniforms));';
if(game.includes(mountedHook)){
 replace(mountedHook,"window.__villageFurniture=addVillageFurniture(THREE,scene,data,mount.furnitureBlocked,height,sky.uniforms);return Promise.all([import('./systems/campus-furniture.js').then(m=>m.addCampusFurniture(THREE,scene,data,(x,z,r)=>inVillage(data,x,z)||mount.furnitureBlocked(x,z,r),spawn,height,sky.uniforms)),window.__villageFurniture]).then(([count])=>count);");
}else{
 const furnitureHooks=['addCampusFurniture(THREE,scene,data,blocked,spawn,height,sky.uniforms)','addCampusFurniture(THREE,scene,data,blocked,spawn,height)'].filter(h=>game.includes(h));
 assert.equal(furnitureHooks.length,1,'Expected exactly one supported campus furniture hook');
 replace(furnitureHooks[0],furnitureHooks[0].replace('data,blocked,','data,(x,z,r)=>inVillage(data,x,z)||blocked(x,z,r),'));
 replace('if(reviewMode)await Promise.all([furniture,transitKiosk,shuttleBody,dennyPewen]);','window.__villageFurniture=addVillageFurniture(THREE,scene,data,blocked,height,sky.uniforms);\n      if(reviewMode)await Promise.all([furniture,transitKiosk,shuttleBody,dennyPewen,window.__villageFurniture]);');
}
const landcoverHook='landcoverStats=addLandcover(THREE,scene,quad.landcoverData,height,blocked,groundGeometry,treeGuide';
const landcoverSkyArg=game.includes(landcoverHook+',sky.uniforms);')?',sky.uniforms':'';
replace(landcoverHook+landcoverSkyArg+');','const turf=addVillageTurf(THREE,scene,quad.landcoverData,height,groundGeometry,sky.uniforms);window.__villageTurf=turf.meshes;const gardenGround=addVillageGardenGround(THREE,scene,turf.landcoverData,height,groundGeometry,undefined,sky.uniforms);window.__villageGardenGround=gardenGround.meshes;landcoverStats=addLandcover(THREE,scene,gardenGround.landcoverData,height,blocked,groundGeometry,treeGuide'+landcoverSkyArg+');if(gardenGround.meshes.length)landcoverStats.areas.garden=(landcoverStats.areas.garden||0)+gardenGround.meshes.length;');
let browser;
try{
 fs.writeFileSync(file,game);
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 // Existing Village #35 review serves the pinned Three.js dependency from CI.
 const prefix='https://cdn.jsdelivr.net/npm/three@0.160.1/';
 await page.route(prefix+'**',async route=>{
  const rel=route.request().url().slice(prefix.length);
  if(!/^(build|examples\/jsm)\/[a-zA-Z0-9_./-]+\.js$/.test(rel)||rel.includes('..'))return route.abort();
  const path='node_modules/three/'+rel;
  if(!fs.existsSync(path))return route.abort();
  await route.fulfill({path,contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}});
 });
 await page.goto('http://127.0.0.1:8000/?review=1');
 await page.waitForFunction(()=>typeof window.__uwReview?.focusGround==='function',{},{timeout:120000});
 assert.match(await page.locator('#status').innerText(),/USGS 3DEP terrain|DEM terrain/);
 const world=JSON.parse(fs.readFileSync('data/world.json','utf8')),center=villageCenter(world);
 const furniture=await page.evaluate(()=>window.__villageFurniture);
 const vertices=await page.evaluate(()=>window.__villagePaving?.geometry.attributes.position.count||0);
 assert(vertices>0,'No mapped promenade mesh rendered');
 assert(furniture>0,'No CC0 furniture rendered');
 const {promenades}=partitionVillageRoads(world);
 const paver=promenades.find(isVillageUnitPaver);
 const candidates=[...(paver?[paver]:[]),...promenades.filter(r=>r!==paver)].slice(0,3);
 const positions=candidates.map(r=>r.points[Math.floor(r.points.length/2)]);
 const paverVertices=await page.evaluate(()=>window.__villagePaving?.geometry.groups.find(g=>g.materialIndex===1)?.count||0);
 assert(paverVertices>0,'No explicit unit-paver batch rendered');
 if(!positions.length)positions.push(center);
 fs.mkdirSync('village-review',{recursive:true});
 for(let i=0;i<positions.length;i++){
  const [x,z]=positions[i];
  // Reuse the existing force-rendered camera hook; the review loop is frozen.
  assert(await page.evaluate(([x,z])=>window.__uwReview.focusGround(x,z,12,.5,.45),[x,z]));
  await page.screenshot({path:'village-review/promenade-'+i+'.png'});
 }
 // The existing render hook also needs a view inside each mapped plaza,
 // rather than an arbitrary outline vertex. Reuse the production fill's
 // largest triangle centroid; it lies in the filled surface even if concave.
 const plazas=[];
 for(const road of promenades.filter(isVillagePlaza)){
  const geometry=pavingGeometry(T,[road],()=>0),p=geometry.attributes.position;
  let best=0,point=null;
  for(let i=0;i<p.count;i+=3){
   const ax=p.getX(i),az=p.getZ(i),bx=p.getX(i+1),bz=p.getZ(i+1),cx=p.getX(i+2),cz=p.getZ(i+2);
   const area=Math.abs((bx-ax)*(cz-az)-(bz-az)*(cx-ax));
   if(area>best){best=area;point=[(ax+bx+cx)/3,(az+bz+cz)/3];}
  }
  geometry.dispose();assert(point,'Mapped plaza has no interior triangle: '+road.id);
  const [x,z]=point;
  assert(await page.evaluate(([x,z])=>window.__uwReview.focusGround(x,z,12,.5,.45),[x,z]));
  const file='plaza-'+plazas.length+'.png';
  await page.screenshot({path:'village-review/'+file});
  plazas.push({id:road.id,point,file});
 }
 assert(plazas.length>0,'No mapped plaza screenshot targets');
 const gardenGround=await page.evaluate(()=>(window.__villageGardenGround||[]).map(m=>({id:m.userData.osmId,vertices:m.geometry.attributes.position.count,leafDetail:!!m.material.userData.uwLeafDetail})));
 assert(gardenGround.length>0,'No mapped garden ground replacements');
 assert(gardenGround.every(g=>g.vertices>0&&g.leafDetail));
 const gardens=await page.evaluate(()=>{
  const mesh=window.__villagePaving?.parent?.getObjectByName('University Village mapped garden shrub proxies');
  return mesh?{count:mesh.count,sites:mesh.userData.sites,castsShadow:mesh.castShadow,receivesShadow:mesh.receiveShadow}:null;
 });
 if(gardens?.count){
  assert(gardens.castsShadow&&gardens.receivesShadow,'Village shrub batch must cast and receive shadows');
  const s=gardens.sites[0];
  assert(await page.evaluate(([x,z])=>window.__uwReview.focusGround(x,z,12,.5,.45),[s.x,s.z]));
  await page.screenshot({path:'village-review/mapped-garden.png'});
 }
 const tufts=await page.evaluate(()=>{
  const mesh=window.__villagePaving?.parent?.getObjectByName('University Village mapped garden tuft proxies');
  return mesh?{count:mesh.count,sites:mesh.userData.sites}:null;
 });
 if(tufts?.count){
  const s=tufts.sites[0];
  assert(await page.evaluate(([x,z])=>window.__uwReview.focusGround(x,z,12,.5,.45),[s.x,s.z]));
  await page.screenshot({path:'village-review/mapped-garden-tuft.png'});
  // Review the new OSM garden infill directly, with a steep close camera to
  // reduce foreground obstruction. Keep the original overview for comparison.
  const infill=tufts.sites.find(site=>site.infill);
  if(infill){
   assert(await page.evaluate(([x,z])=>window.__uwReview.focusGround(x,z,4,.5,1.6),[infill.x,infill.z]));
   await page.screenshot({path:'village-review/mapped-garden-infill-detail.png'});
  }
 }
 const seating=await page.evaluate(()=>{
  const group=window.__villagePaving?.parent?.getObjectByName('University Village mapped outdoor seating proxies');
  return group?{sites:group.userData.sites,instances:group.children.map(m=>m.count),receivers:group.children.map(m=>m.receiveShadow&&!m.castShadow),cloudMaterials:group.children.map(m=>(Array.isArray(m.material)?m.material:[m.material]).filter(x=>x?.isMeshStandardMaterial).map(x=>x.customProgramCacheKey().includes('uw-snu-terrain-cloud-v2')))}:null;
 });
 if(seating?.sites.length){
  assert(seating.instances.every(n=>n===seating.sites.length));
  assert(seating.receivers.every(Boolean));
  assert(seating.cloudMaterials.every(flags=>flags.every(Boolean)));
  const s=seating.sites[0];
  assert(await page.evaluate(([x,z])=>window.__uwReview.focusGround(x,z,5,.5,.45),[s.x,s.z]));
  await page.screenshot({path:'village-review/mapped-outdoor-seating.png'});
 }
 // Reuse the indexed DEM interior camera selection for both ground finishes.
 const groundTargets=key=>page.evaluate(key=>{
  return (window[key]||[]).map(mesh=>{
   const g=mesh.geometry,p=g.attributes.position,idx=g.index;
   let best=0,point=null;
   for(let i=0;i<idx.count;i+=3){
    const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);
    const ax=p.getX(a),az=p.getZ(a),bx=p.getX(b),bz=p.getZ(b),cx=p.getX(c),cz=p.getZ(c);
    const area=Math.abs((bx-ax)*(cz-az)-(bz-az)*(cx-ax));
    if(area>best){best=area;point=[(ax+bx+cx)/3,(az+bz+cz)/3];}
   }
   return {id:mesh.userData.osmId,point,vertices:p.count,triangleArea:best/2};
  });
 },key);
 const turf=await groundTargets('__villageTurf');
 assert(turf.some(t=>t.id===876643300),'Village Green replacement did not render');
 for(const t of turf){
  assert(t.point&&t.vertices>0);
  assert(await page.evaluate(([x,z])=>window.__uwReview.focusGround(x,z,12,.5,.45),t.point));
  t.file='turf-'+t.id+'.png';
  await page.screenshot({path:'village-review/'+t.file});
 }
 // Capture the widest mapped garden triangle as a dedicated ground-detail
 // close-up rather than relying on a shrub or tuft camera target.
 const groundViews=await groundTargets('__villageGardenGround');
 assert.equal(groundViews.length,gardenGround.length);
 const detail=groundViews.reduce((a,b)=>a.triangleArea>=b.triangleArea?a:b);
 assert(detail.point&&detail.vertices>0&&detail.triangleArea>0);
 assert(await page.evaluate(([x,z])=>window.__uwReview.focusGround(x,z,5,.5,.65),detail.point));
 detail.file='garden-ground-'+detail.id+'.png';
 await page.screenshot({path:'village-review/'+detail.file});
 assert.deepEqual(errors,[]);
 fs.writeFileSync('village-review/browser.json',JSON.stringify({furniture,vertices,paverVertices,positions,plazas,gardenGround,gardenGroundDetail:detail,gardens,tufts,seating,turf,errors},null,2));
 console.log('SNU CC0 furniture placements:',furniture,'promenade vertices:',vertices,'rendered garden shrub proxies:',gardens?.count??0,'rendered garden tuft proxies:',tufts?.count??0);
}finally{
 try{if(browser)await browser.close()}finally{fs.writeFileSync(file,original)}
}
