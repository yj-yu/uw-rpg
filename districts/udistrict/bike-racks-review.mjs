import {chromium} from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1280,height:800}});
try{
 await page.route('https://cdn.jsdelivr.net/npm/three@0.160.1/**',async route=>{
  const rel=new URL(route.request().url()).pathname.split('/three@0.160.1/')[1];
  const root=path.resolve('node_modules/three'),file=path.resolve(root,rel);
  if(file.startsWith(root+path.sep)&&fs.existsSync(file))await route.fulfill({path:file,contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'}});else await route.abort();
 });
 await page.route('http://127.0.0.1:8000/rack-review.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0}</style><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>'}));
 await page.goto('http://127.0.0.1:8000/rack-review.html');
 const result=await page.evaluate(async()=>{
  const T=await import('/node_modules/three/build/three.module.js');
  const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
  const {makeTerrain}=await import('/systems/terrain.js');
  const {buildStreets}=await import('/systems/streets.js');
  const {createBuildingBatches}=await import('/systems/building-batches.js');
  const {addCampusFurniture}=await import('/systems/campus-furniture.js');
  const {addLandcover}=await import('/systems/landcover.js');
  const {planRacks,paintRacks}=await import('/districts/udistrict/bike-racks.mjs');
  const get=async p=>{const r=await fetch(p);if(!r.ok)throw Error(p+': '+r.status);return r.json()};
  const world=await get('/data/world.json'),data=await get('/districts/udistrict/bike-racks.geojson');
  const scene=new T.Scene();scene.background=new T.Color(0xb5c8dc);
  scene.add(new T.HemisphereLight(0xffffff,0x65745b,2));
  const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(100,250,80);scene.add(sun);
  const terrain=makeTerrain(T,scene,await get('/data/terrain.json'));
  const plan=planRacks(world,data,{wet:terrain.wet});
  if(!plan.sites.length)throw Error('No safely aligned rack');
  const asset=await new GLTFLoader().loadAsync('/assets/cc0/lib/bike_rack.glb');
  // Build the real procedural CC0 layer first, using the same mapped spawn
  // and collision convention as game.js. No synthetic rack locations here.
  const [lon,lat]=world.origin,local=(a,b)=>[(a-lon)*111320*Math.cos(lat*Math.PI/180),(lat-b)*110574];
  const [south,west,north,east]=world.bounds,lo=local(west,north),hi=local(east,south);
  const buildings=world.buildings.map(b=>({ring:b.points,minX:Math.min(...b.points.map(p=>p[0])),maxX:Math.max(...b.points.map(p=>p[0])),minZ:Math.min(...b.points.map(p=>p[1])),maxZ:Math.max(...b.points.map(p=>p[1]))}));
  function inside(x,z,ring){let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
  const blocked=(x,z,r=.4)=>terrain.wet(x,z)||x<lo[0]||z<lo[1]||x>hi[0]||z>hi[1]||buildings.some(b=>x+r>=b.minX&&x-r<=b.maxX&&z+r>=b.minZ&&z-r<=b.maxZ&&[[x,z],[x+r,z],[x-r,z],[x,z+r],[x,z-r]].some(p=>inside(...p,b.ring)));
  const origin=local(-122.3078,47.6572),spots=[origin];
  for(let r=4;r<=64;r+=4)for(let i=0;i<16;i++){const a=i*Math.PI/8;spots.push([origin[0]+Math.cos(a)*r,origin[1]+Math.sin(a)*r]);}
  const spawn=spots.find(p=>!blocked(p[0],p[1],1))||origin;
  const proceduralCount=await addCampusFurniture(T,scene,world,blocked,spawn,terrain.height);
  if(!proceduralCount)throw Error('Existing CC0 furniture layer unavailable');
  // Ground rack mounts on the real shared sidewalk surface, built first.
  buildStreets(T,scene,world.roads,terrain.height,terrain.ground.geometry);
  const group=paintRacks(T,scene,plan,terrain.height,asset.scene);
  if(group.userData.count!==plan.sites.length)throw Error('Missing rack geometry');
  const target=plan.sites.find(s=>s.model==='snu-five-hoop')||plan.sites[0];
  // Use the actual shared tree renderer and exact OSM nodes near the review camera.
  // Preserve mapped row geometry; omit unrelated landcover polygons for this close-up.
  const vegetation=addLandcover(T,scene,{...world,areas:[],trees:(world.trees||[]).filter(t=>Array.isArray(t.point)&&Math.hypot(t.point[0]-target.x,t.point[1]-target.z)<150)},terrain.height,blocked,terrain.ground.geometry);
  const batches=createBuildingBatches(T,scene,terrain.height);
  for(const b of world.buildings)if(b.points.some(p=>Math.hypot(p[0]-target.x,p[1]-target.z)<150))batches.add(b,parseFloat(b.tags.height)||((parseFloat(b.tags['building:levels'])||3)*3.2));
  batches.finish();
  const camera=new T.PerspectiveCamera(50,innerWidth/innerHeight,.2,1000),h=terrain.height(target.x,target.z);
  camera.position.set(target.x+Math.cos(target.yaw)*3,h+2.5,target.z-Math.sin(target.yaw)*3+4);
  camera.lookAt(target.x,h+.45,target.z);
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(innerWidth,innerHeight);document.body.append(renderer.domElement);renderer.render(scene,camera);
  return {target,...group.userData,proceduralCount,vegetation,inventory:data.features.length,renderCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
 });
 fs.writeFileSync('udistrict-racks-review.json',JSON.stringify(result,null,2));
 await page.screenshot({path:'udistrict-racks-webgl.png'});
 console.log(JSON.stringify(result));
 await page.goto('http://127.0.0.1:8000/?review=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#loading')?.hidden||document.querySelector('#load-retry')?.hidden===false,{}, {timeout:120000});
 const boot=await page.evaluate(()=>({ready:!!window.__uwReview,hidden:document.querySelector('#loading')?.hidden,status:document.querySelector('#status')?.textContent,canvas:!!document.querySelector('#world canvas')}));
 if(!boot.ready||!boot.hidden||!boot.canvas||!/Seattle map loaded/.test(boot.status))throw Error('Mapped startup failed: '+JSON.stringify(boot));
 await page.screenshot({path:'udistrict-racks-startup.png'});
}finally{await browser.close();}
