import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {chromium} from 'playwright';
import * as T from 'three';
import {villageCenter} from './promenades.mjs';
// Patch only the disposable CI checkout. Shared game.js is owned by integration.
const file='game.js', original=fs.readFileSync(file,'utf8');
const loadingFile='loading.js',originalLoading=fs.readFileSync(loadingFile,'utf8');
let game="import {partitionVillageRoads,addVillagePaving,addVillageFurniture,inVillage,villageCenter,addVillageLandcover} from './districts/village/promenades.mjs';\n"+original;
const replace=(a,b)=>{assert(game.includes(a),'Integration hook changed: '+a);game=game.replace(a,b)};
const wetHook='buildStreets(THREE,scene,data.roads,height,terrain?.ground.geometry,streetWetness);';
const bridgeHook='buildStreets(THREE,scene,data.roads,height,terrain?.ground.geometry,streetWetness,bridgeDecks);';
const crossingHook='buildStreets(THREE,scene,data.roads,height,terrain?.ground.geometry,streetWetness,bridgeDecks,raisedCrossing);';
const hasWetness=game.includes(crossingHook)||game.includes(bridgeHook)||game.includes(wetHook);
const streetHook=game.includes(crossingHook)?crossingHook:game.includes(bridgeHook)?bridgeHook:game.includes(wetHook)?wetHook:game.includes('buildStreets(THREE,scene,data.roads,height,terrain?.ground.geometry);')?'buildStreets(THREE,scene,data.roads,height,terrain?.ground.geometry);':'buildStreets(THREE,scene,data.roads,height);';
replace(streetHook,'const village=partitionVillageRoads(data);'+streetHook.replace('data.roads','village.remaining')+'window.__villagePaving=addVillagePaving(THREE,scene,village.promenades,height,terrain?.ground.geometry'+(hasWetness?',streetWetness':'')+');');
// Preserve the latest Quad's already-partitioned OSM area and tree inventory.
const quadGuideHook='addLandcover(THREE,scene,quad.landcoverData,height,blocked,groundGeometry,treeGuide)';
const quadHook='addLandcover(THREE,scene,quad.landcoverData,height,blocked,groundGeometry)';
const hasGuide=game.includes(quadGuideHook),hasQuad=hasGuide||game.includes(quadHook);
const landcoverHook=hasGuide?quadGuideHook:hasQuad?quadHook:game.includes('addLandcover(THREE,scene,data,height,blocked,terrain?.ground.geometry)')?'addLandcover(THREE,scene,data,height,blocked,terrain?.ground.geometry)':'addLandcover(THREE,scene,data,height,blocked)';
replace(landcoverHook,'addVillageLandcover(THREE,scene,'+(hasQuad?'quad.landcoverData,height,blocked,groundGeometry':'data,height,blocked,terrain?.ground.geometry')+',addLandcover'+(hasWetness?',streetWetness':',null')+(hasGuide?',treeGuide':'')+')');
replace("console.info('OSM landcover and mapped trees:',landcoverStats);","window.__villageSeats=scene.children.filter(m=>m.name==='OSM outdoor seating area');window.__villageGuideCount=scene.children.filter(m=>m.name==='Brockman Tree Tour specimens').reduce((n,m)=>n+m.children.length,0);console.info('OSM landcover and mapped trees:',landcoverStats);");
replace('addCampusFurniture(THREE,scene,data,blocked,spawn,height)','addCampusFurniture(THREE,scene,data,(x,z,r)=>inVillage(data,x,z)||blocked(x,z,r),spawn,height)');
replace('// Use mapped road segments for parked starter vehicles','window.__villageFurniture=addVillageFurniture(THREE,scene,data,blocked,height,terrain?.ground.geometry);\n      // Use mapped road segments for parked starter vehicles');
// Current main freezes rendering in review mode; moving the avatar alone
// does not update the canvas. Force exactly one frame on that version.
const forceFrame=game.includes('function frame(force=false)')?'frame(true);':'';
replace("window.dispatchEvent(new Event('uw-ready'));","window.__villageView=(x,z,yaw)=>{reviewTarget=null;player.position.set(x,height(x,z)+.85,z);orbit.yaw=yaw;orbit.pitch=.45;orbit.distance=7;"+forceFrame+"};window.__villageCamera=()=>({x:camera.position.x,z:camera.position.z,px:player.position.x,pz:player.position.z});window.dispatchEvent(new Event('uw-ready'));");
fs.writeFileSync(file,game);
// The production loader deliberately hides import failures. Log the reason only in this disposable checkout.
fs.writeFileSync(loadingFile,originalLoading.replace("import('./game.js').catch(fail)","import('./game.js').catch(error=>{console.error('Review module import:',error.message);fail()})"));
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 // Serve the exact installed Three.js release; don't rely on the CDN during CI.
 const prefix='https://cdn.jsdelivr.net/npm/three@0.160.1/';
 await page.route(prefix+'**',async route=>{
  const rel=route.request().url().slice(prefix.length);
  if(!/^(build|examples\/jsm)\/[a-zA-Z0-9_./-]+\.js$/.test(rel)||rel.includes('..'))return route.abort();
  const path='node_modules/three/'+rel;
  if(!fs.existsSync(path))return route.abort();
  await route.fulfill({path,contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}});
 });
 const diagnostics=[],failedRequests=[],parseFailures=[];
 const cdp=await page.context().newCDPSession(page);
 cdp.on('Debugger.scriptFailedToParse',event=>{
  // Keep only public local/static module paths; never dump script source or queries.
  if(!event.url)return;
  try{const u=new URL(event.url);if(['127.0.0.1','cdn.jsdelivr.net'].includes(u.hostname))parseFailures.push({path:u.pathname,line:event.startLine,column:event.startColumn})}catch{}
 });
 await cdp.send('Debugger.enable');
 // Syntax-check local ES modules before launching the browser. stdin forces
 // module mode even in a static repository with no package.json.
 function checkModule(file,seen=new Set()){
  const full=path.resolve(file);
  if(seen.has(full)||!fs.existsSync(full))return;
  seen.add(full);
  const source=fs.readFileSync(full,'utf8');
  const check=spawnSync(process.execPath,['--input-type=module','--check'],{input:source,encoding:'utf8'});
  if(check.status!==0)throw Error('Module syntax check failed: '+path.relative(process.cwd(),full)+'\n'+check.stderr);
  for(const m of source.matchAll(/(?:from\s*|import\s*\(\s*|import\s*)['"](\.[^'"]+)['"]/g))checkModule(path.resolve(path.dirname(full),m[1]),seen);
 }
 checkModule('game.js');
 page.on('requestfailed',r=>{const url=new URL(r.url());if(['127.0.0.1','cdn.jsdelivr.net'].includes(url.hostname))failedRequests.push({path:url.pathname,reason:r.failure()?.errorText})});
 page.on('console',m=>{if(m.type()==='error')diagnostics.push(m.text().slice(0,500))});
 fs.mkdirSync('village-review',{recursive:true});
 try{
  await page.goto('http://127.0.0.1:8000/?review=1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.__villageView==='function'||document.querySelector('#load-retry')?.hidden===false,{},{timeout:120000,polling:500});
  assert(await page.evaluate(()=>typeof window.__villageView==='function'),'Game loader reported startup failure');
 }catch(error){
  fs.writeFileSync('village-review/startup-failure.json',JSON.stringify({errors,diagnostics,failedRequests,parseFailures,status:await page.locator('#status').innerText({timeout:3000}).catch(()=>null),stage:await page.locator('#load-stage').innerText({timeout:3000}).catch(()=>null)},null,2));
  await page.screenshot({path:'village-review/startup-failure.png',timeout:10000}).catch(()=>{});
  console.error('Review startup diagnostics:',JSON.stringify({errors,diagnostics,failedRequests,parseFailures}));
  throw error;
 }
 assert.match(await page.locator('#status').innerText(),/USGS 3DEP terrain|DEM terrain/);
 const world=JSON.parse(fs.readFileSync('data/world.json','utf8')),center=villageCenter(world);
 const landcover=await page.evaluate(()=>window.__uwReview?.landcover);console.log('Village mapped landscape replacements:',landcover?.villageDrapedAreas);
 assert(landcover?.villageDrapedAreas>0,'No mapped Village landcover replacements');
 if(hasGuide){
  const guideCount=await page.evaluate(()=>window.__villageGuideCount);
  assert(guideCount>0,'Shared guide specimens missing from review scene');
  assert.equal(guideCount,landcover.guideTrees,'Guide specimen group/count mismatch');
 }
 assert(landcover?.villageTurfAreas>0,'No mapped artificial turf replacements');
 assert(landcover?.villageSeatingAreas>0,'No mapped outdoor seating polygons rendered');
 const furniture=await page.evaluate(()=>window.__villageFurniture);console.log('SNU CC0 furniture placements:',furniture);
 const {partitionVillageRoads,partitionVillageSeating,isVillagePlaza,pavingGeometry}=await import('./promenades.mjs');
 const {promenades}=partitionVillageRoads(world);
 // Review actual OSM-tagged pavers closest to the geotagged reference photo.
const [lon,lat]=world.origin;
const camera=[(-122.299164-lon)*111320*Math.cos(lat*Math.PI/180),(lat-47.661858)*110574];
function distance(r){
 let best=Infinity;
 for(let i=1;i<r.points.length;i++){
  const a=r.points[i-1],b=r.points[i],dx=b[0]-a[0],dz=b[1]-a[1],ll=dx*dx+dz*dz;
  const t=ll?Math.max(0,Math.min(1,((camera[0]-a[0])*dx+(camera[1]-a[1])*dz)/ll)):0;
  best=Math.min(best,Math.hypot(camera[0]-a[0]-t*dx,camera[1]-a[1]-t*dz));
 }
 return best;
}
const selected=promenades.filter(r=>!isVillagePlaza(r)&&['paving_stones','sett','bricks'].includes(r.tags.surface)).sort((a,b)=>distance(a)-distance(b)).slice(0,3);
const positions=selected.map(r=>{const i=Math.max(1,Math.floor(r.points.length/2)),a=r.points[i-1],b=r.points[i];return [(a[0]+b[0])/2,(a[1]+b[1])/2]});
const photoProximity=selected.map(r=>({id:r.id,metres:distance(r)}));
console.log('Photo camera proximity (not a confirmed visible-way match):',JSON.stringify(photoProximity));
 if(!positions.length)positions.push(center);
 const lawn=world.areas.find(a=>a.tags?.name==='Village Green'&&a.tags?.surface==='artificial_turf');
 assert(lawn,'Mapped Village Green not found');
 const ring=lawn.points.slice(0,-1);
 const lawnCenter=ring.reduce((p,q)=>[p[0]+q[0]/ring.length,p[1]+q[1]/ring.length],[0,0]);
 const seatAreas=partitionVillageSeating(world).seating;
 const centers=seatAreas.map(a=>{const ring=a.points.slice(0,-1);return ring.reduce((p,q)=>[p[0]+q[0]/ring.length,p[1]+q[1]/ring.length],[0,0])});
 centers.sort((a,b)=>Math.hypot(a[0]-camera[0],a[1]-camera[1])-Math.hypot(b[0]-camera[0],b[1]-camera[1]));
 assert(centers.length,'Mapped outdoor seating target missing');
 const plazas=promenades.filter(isVillagePlaza);
 const plazaIds=await page.evaluate(()=>window.__villagePaving?.geometry.userData.osmPlazaIds);
 assert.deepEqual(plazaIds.slice().sort(),plazas.map(r=>r.id).sort());
 const plazaShots=plazas.map(r=>{
  // Select a triangle interior, not an average that could land outside a concave area.
  const g=pavingGeometry(T,[r],()=>0),p=g.attributes.position;
  let best=-1,target=null;
  for(let i=0;i<p.count;i+=3){
   const a=[p.getX(i),p.getZ(i)],b=[p.getX(i+1),p.getZ(i+1)],c=[p.getX(i+2),p.getZ(i+2)];
   const area=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]));
   if(area>best){best=area;target=[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3];}
  }
  g.dispose();assert(target);return {p:target,name:'plaza-'+r.id};
 });
 const asphaltWays=promenades.filter(r=>r.tags.surface==='asphalt');
 const asphaltIds=await page.evaluate(()=>window.__villagePaving?.geometry.userData.osmAsphaltIds);
 assert.deepEqual(asphaltIds.slice().sort(),asphaltWays.map(r=>r.id).sort());
 assert(asphaltWays.length>0);
 const asphaltWay=asphaltWays[0],ai=Math.max(1,Math.floor(asphaltWay.points.length/2)),aa=asphaltWay.points[ai-1],ab=asphaltWay.points[ai];
 const asphaltShot={p:[(aa[0]+ab[0])/2,(aa[1]+ab[1])/2],name:'asphalt-'+asphaltWay.id};
 const concreteWay=promenades.find(r=>r.id===114714438&&r.tags.surface==='concrete');
 assert(concreteWay,'Expected mapped Village Terrace concrete path');
 const ci=Math.max(1,Math.floor(concreteWay.points.length/2)),ca=concreteWay.points[ci-1],cb=concreteWay.points[ci];
 const concreteShot={p:[(ca[0]+cb[0])/2,(ca[1]+cb[1])/2],name:'concrete-'+concreteWay.id};
 const genericWay=promenades.find(r=>r.id===913605367&&r.tags.surface==='paved');
 assert(genericWay,'Mapped Village Green paved loop missing');
 const gi=Math.max(1,Math.floor(genericWay.points.length/2)),ga=genericWay.points[gi-1],gb=genericWay.points[gi];
 const genericShot={p:[(ga[0]+gb[0])/2,(ga[1]+gb[1])/2],name:'generic-paved-'+genericWay.id};
 const shots=[genericShot,concreteShot,asphaltShot,...plazaShots,...positions.map((p,i)=>({p,name:'promenade-'+i})),{p:lawnCenter,name:'village-green'},{p:centers[0],name:'outdoor-seating'}];
 const captures=[],hashes=new Set();
 fs.mkdirSync('village-review',{recursive:true});
 for(const {p:[x,z],name} of shots){
  await page.evaluate(([x,z])=>window.__villageView(x,z,.5),[x,z]);
  await page.waitForTimeout(800);
  const camera=await page.evaluate(()=>window.__villageCamera());
  assert(Math.hypot(camera.px-x,camera.pz-z)<.1,'Player not at mapped target');
  assert(Math.hypot(camera.x-x,camera.z-z)<10,'Camera not at mapped target');
  const bytes=await page.screenshot({path:'village-review/'+name+'.png'});
  const sha256=createHash('sha256').update(bytes).digest('hex');
  assert(!hashes.has(sha256),'Repeated screenshot: '+name);hashes.add(sha256);
  captures.push({name,target:[x,z],camera,sha256});
 }
 let wetness=null;
 if(hasWetness){
  const read=()=>page.evaluate(()=>[...window.__villagePaving.geometry.groups.map(g=>window.__villagePaving.material[g.materialIndex]),...new Set(window.__villageSeats.map(m=>m.material))].map(m=>({color:m.color.r,roughness:m.roughness})));
  assert(await page.evaluate(()=>window.__villageSeats.length>0&&window.__villageSeats.every(m=>m.material.userData.uwVillageGrain)),'Mapped seating grain missing');
  const dry=await read();
  await page.evaluate(()=>{window.__uwReview.weather('rain');window.__uwReview.advanceWetness(10);});
  const wet=await read();
  assert(wet.every((m,i)=>m.color<dry[i].color&&m.roughness<dry[i].roughness),'Village surfaces did not respond to shared rain');
  await page.evaluate(([x,z])=>window.__villageView(x,z,.5),asphaltShot.p);
  const bytes=await page.screenshot({path:'village-review/rain-'+asphaltShot.name+'.png'});
  const sha256=createHash('sha256').update(bytes).digest('hex');
  assert(!hashes.has(sha256),'Rain view identical to previous screenshot');
  captures.push({name:'rain-'+asphaltShot.name,target:asphaltShot.p,camera:await page.evaluate(()=>window.__villageCamera()),sha256});
  await page.evaluate(([x,z])=>window.__villageView(x,z,.5),centers[0]);
  const seatRain=await page.screenshot({path:'village-review/rain-outdoor-seating.png'});
  const seatHash=createHash('sha256').update(seatRain).digest('hex');
  assert(!hashes.has(seatHash)&&seatHash!==sha256,'Wet seating view identical to previous capture');
  captures.push({name:'rain-outdoor-seating',target:centers[0],camera:await page.evaluate(()=>window.__villageCamera()),sha256:seatHash});
  await page.evaluate(()=>{window.__uwReview.weather('clear');window.__uwReview.advanceWetness(100);});
  const restored=await read();
  assert(restored.every((m,i)=>Math.abs(m.color-dry[i].color)<1e-8&&Math.abs(m.roughness-dry[i].roughness)<1e-8),'Village surfaces did not dry');
  wetness={dry,wet,restored};
 }
 assert.deepEqual(errors,[]);assert(furniture>0,'No CC0 furniture rendered');
 assert(await page.evaluate(()=>window.__villagePaving.material[0].userData.uwVillageGrain===true),'Village plain pavement grain missing');
 assert.deepEqual(diagnostics.filter(message=>/WebGLProgram|shader error|VALIDATE_STATUS/i.test(message)),[],'WebGL shader diagnostics');
 fs.writeFileSync('village-review/browser.json',JSON.stringify({furniture,positions,photoProximity,plazaIds,asphaltIds,landcover,errors,captures,wetness},null,2));
}finally{await browser.close();fs.writeFileSync(file,original);fs.writeFileSync(loadingFile,originalLoading)}
