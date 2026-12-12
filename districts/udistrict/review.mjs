// Branch review: use the real game terrain, road and building modules.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
// The intercepted review HTML can load before the background server listens.
async function waitForModule(){
 const url='http://127.0.0.1:8000/node_modules/three/build/three.module.js';
 let last;
 for(let i=0;i<40;i++){
  try{
   const response=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(1000)});
   if(response.ok&&/javascript/i.test(response.headers.get('content-type')||''))return;
   last='HTTP '+response.status+' '+response.headers.get('content-type');
  }catch(e){last=String(e);}
  await new Promise(resolve=>setTimeout(resolve,250));
 }
 throw Error('Review HTTP server did not serve Three.js: '+last);
}
await waitForModule();
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:900}});
try {
 await page.route('https://cdn.jsdelivr.net/npm/three@0.160.1/**',async route=>{
  const rel=new URL(route.request().url()).pathname.split('/three@0.160.1/')[1];
  const root=path.resolve('node_modules/three'),file=path.resolve(root,rel);
  if(file.startsWith(root+path.sep)&&fs.existsSync(file))await route.fulfill({path:file,contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'}});else await route.abort();
 });
 // Use a separate review scene so the integration owner's game.js is unchanged.
 await page.route('http://127.0.0.1:8000/udistrict-review.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>U District review</title><style>body{margin:0}canvas{display:block}</style>'}));
 await page.goto('http://127.0.0.1:8000/udistrict-review.html');
 const info=await page.evaluate(async()=>{
  const load=async(url)=>{try{return await import(url)}catch(e){throw Error('Review module '+url+': '+String(e))}};
  const T=await load('/node_modules/three/build/three.module.js');
  const {buildStreets}=await load('/systems/streets.js');
  const {createBuildingBatches}=await load('/systems/building-batches.js');
  const {makeTerrain}=await load('/systems/terrain.js');
  const {crosswalkPlan,paintCrosswalks}=await load('/districts/udistrict/crosswalks.mjs');
  const {warningPlan,paintWarnings}=await load('/districts/udistrict/curb-warnings.mjs');
  const {streetNamePlan,paintStreetNames}=await load('/districts/udistrict/street-names.mjs');
  const {signalPlan,paintSignals}=await load('/districts/udistrict/signals.mjs');
  const world=await (await fetch('/data/world.json')).json();
  const inventory=await (await fetch('/districts/udistrict/crosswalks.geojson')).json();
  const plan=crosswalkPlan(world,inventory);
  if(!plan.sites.length)throw Error('No aligned crosswalk');
  const warnings=warningPlan(world,plan,await (await fetch('/districts/udistrict/curb-warnings.geojson')).json());
  const names=streetNamePlan(world,await (await fetch('/districts/udistrict/street-names.geojson')).json());
  const signals=signalPlan(world,plan,await (await fetch('/districts/udistrict/signals.geojson')).json(),warnings,names);
  const scene=new T.Scene();scene.background=new T.Color(0xb5c8dc);
  scene.add(new T.HemisphereLight(0xffffff,0x65745b,2));
  const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(100,250,80);scene.add(sun);
  const terrain=makeTerrain(T,scene,await (await fetch('/data/terrain.json')).json());
  // Match the public game's DEM-clipped street surface, not the legacy box fallback.
  buildStreets(T,scene,world.roads,terrain.height,terrain.ground.geometry);
  const crossingGroup=paintCrosswalks(T,scene,plan,terrain.height,terrain.ground.geometry,world.roads);
  const renderedCrossingIds=new Set([...crossingGroup.userData.renderedIds,...crossingGroup.userData.mappedPaintIds]);
  const renderedCrossings=plan.sites.filter(s=>renderedCrossingIds.has(s.id));
  if(!renderedCrossings.length)throw Error('No crossing rendered with valid DEM');
  const sceneTarget=warnings.sites.find(s=>renderedCrossingIds.has(s.crossingId)&&/University Way/i.test(s.roadName))||warnings.sites.find(s=>renderedCrossingIds.has(s.crossingId));
  const site=renderedCrossings.find(s=>s.id===sceneTarget?.crossingId)||renderedCrossings.find(s=>/University Way/i.test(s.roadName))||renderedCrossings[0];
  const batches=createBuildingBatches(T,scene,terrain.height);
  for(const b of world.buildings)if(b.points.some(p=>Math.hypot(p[0]-site.x,p[1]-site.z)<200))batches.add(b,parseFloat(b.tags.height)||((parseFloat(b.tags['building:levels'])||3)*3.2));
  batches.finish();const warningGroup=paintWarnings(T,scene,warnings,terrain.height,terrain.ground.geometry);const signGroup=paintStreetNames(T,scene,names,terrain.height);const signalGroup=paintSignals(T,scene,signals,terrain.height);
  const camera=new T.PerspectiveCamera(50,innerWidth/innerHeight,.2,1000);
  const h=terrain.height(site.x,site.z);
  camera.position.set(site.x+site.ux*16+site.uz*4,h+11,site.z+site.uz*16-site.ux*4);
  camera.lookAt(site.x,h,site.z);
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(innerWidth,innerHeight);document.body.append(renderer.domElement);renderer.render(scene,camera);
  const renderedWarningIds=new Set(warningGroup.userData.renderedIds);
  const renderedWarnings=warnings.sites.filter(s=>renderedWarningIds.has(s.id));
  const target=renderedWarnings.find(s=>/University Way/i.test(s.roadName))||renderedWarnings[0];
  if(target)window.__warningCloseup=()=>{const h=terrain.height(target.x,target.z);camera.position.set(target.x+target.ux*1.8-target.uz*1.8*target.side,h+1.55,target.z+target.uz*1.8+target.ux*1.8*target.side);camera.lookAt(target.x,h+(target.panelOffset??.14),target.z);renderer.render(scene,camera);};
  const renderedSignIds=new Set(signGroup.userData.renderedIds);
  const renderedSigns=names.sites.filter(s=>renderedSignIds.has(s.id));
  const sign=renderedSigns.find(s=>/University Way/i.test(s.text))||renderedSigns[0];
  if(sign)window.__streetNameCloseup=()=>{const y=terrain.height(sign.x,sign.z)+2.6;camera.position.set(sign.x+Math.sin(sign.yaw)*4,y+.3,sign.z+Math.cos(sign.yaw)*4);camera.lookAt(sign.x,y,sign.z);renderer.render(scene,camera);};
  const renderedSignalIds=new Set(signalGroup.userData.renderedIds);
  const renderedSignals=signals.sites.filter(s=>renderedSignalIds.has(s.id));
  const signal=renderedSignals.find(s=>/University Way/i.test(s.roadName))||renderedSignals[0];
  if(signal)window.__signalCloseup=()=>{const y=terrain.height(signal.x,signal.z);camera.position.set(signal.x+Math.sin(signal.vehicleYaw)*12,y+5,signal.z+Math.cos(signal.vehicleYaw)*12);camera.lookAt(signal.x,y+3,signal.z);renderer.render(scene,camera);};
  return {signalProps:signalGroup.userData.count,signalPropsPlanned:signalGroup.userData.planned,signalRejectedTerrain:signalGroup.userData.rejectedTerrain,signalRejectedGeometry:signalGroup.userData.rejectedGeometry,signalTarget:signal||null,streetNames:signGroup.userData.count,streetNamesPlanned:names.sites.length,streetNamePoles:signGroup.userData.poleCount,streetNamesRejectedTerrain:signGroup.userData.rejectedTerrain,streetNamesRejectedGeometry:signGroup.userData.rejectedGeometry,streetNameTarget:sign||null,site,renderCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,matched:plan.sites.length,crossingsRendered:crossingGroup.userData.count,crossingsUsingMappedPaint:crossingGroup.userData.mappedPaintIds.length,crossingsRejectedTerrainOrGeometry:crossingGroup.userData.rejectedTerrainOrGeometry,warningPanels:warningGroup.userData.count,warningPanelsPlanned:warningGroup.userData.planned,warningPanelsRejectedTerrainOrGeometry:warningGroup.userData.rejectedTerrainOrGeometry,warningTarget:target||null};
 });
 await page.screenshot({path:'udistrict-crosswalk-webgl.png'});
 if(info.warningTarget){await page.evaluate(()=>window.__warningCloseup());await page.screenshot({path:'udistrict-warning-closeup-webgl.png'});}
 if(info.streetNameTarget){await page.evaluate(()=>window.__streetNameCloseup());await page.screenshot({path:'udistrict-street-name-webgl.png'});}
 if(info.signalTarget){await page.evaluate(()=>window.__signalCloseup());await page.screenshot({path:'udistrict-signal-webgl.png'});}
 fs.writeFileSync('udistrict-render-review.json',JSON.stringify(info,null,2));
 console.log('Rendered real DEM and OSM road scene:',JSON.stringify(info));
 // Capture the district first so an independent startup failure cannot erase its evidence.
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 page.on('requestfailed',r=>errors.push(r.url()+': '+r.failure()?.errorText));
 try {
  await page.goto('http://127.0.0.1:8000/?review=1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#loading')?.hidden||document.querySelector('#load-retry')?.hidden===false,{}, {timeout:120000});
  const boot=await page.evaluate(()=>({ready:!!window.__uwReview,hidden:document.querySelector('#loading')?.hidden,status:document.querySelector('#status')?.textContent,stage:document.querySelector('#load-stage')?.textContent,canvas:!!document.querySelector('#world canvas')}));
  if(!boot.ready||!boot.hidden||!boot.canvas||!/Seattle map loaded/.test(boot.status))throw Error('Mapped startup failed: '+JSON.stringify(boot));
  await page.screenshot({path:'udistrict-game-startup.png'});
 }catch(error){
  const state=await page.evaluate(()=>({status:document.querySelector('#status')?.textContent,stage:document.querySelector('#load-stage')?.textContent})).catch(()=>null);
  fs.writeFileSync('udistrict-startup-failure.json',JSON.stringify({error:String(error),state,errors},null,2));
  await page.screenshot({path:'udistrict-startup-failure.png'}).catch(()=>{});
  throw error;
 }
}finally{await browser.close();}
