// Branch review: use the real game terrain, road and building modules.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:900}});
try {
 await page.route('https://cdn.jsdelivr.net/npm/three@0.160.1/**',async route=>{
  const rel=new URL(route.request().url()).pathname.split('/three@0.160.1/')[1];
  const root=path.resolve('node_modules/three'),file=path.resolve(root,rel);
  if(file.startsWith(root+path.sep)&&fs.existsSync(file))await route.fulfill({path:file,contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'}});else await route.abort();
 });
 await page.goto('http://127.0.0.1:8000/?review=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__uwReview&&document.querySelector('#loading')?.hidden,{}, {timeout:120000});
 await page.screenshot({path:'udistrict-game-startup.png'});
 // Use a separate review scene so the integration owner's game.js is unchanged.
 await page.route('http://127.0.0.1:8000/udistrict-review.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>U District review</title><style>body{margin:0}canvas{display:block}</style>'}));
 await page.goto('http://127.0.0.1:8000/udistrict-review.html');
 const info=await page.evaluate(async()=>{
  const T=await import('/node_modules/three/build/three.module.js');
  const {buildStreets}=await import('/systems/streets.js');
  const {createBuildingBatches}=await import('/systems/building-batches.js');
  const {makeTerrain}=await import('/systems/terrain.js');
  const {crosswalkPlan,paintCrosswalks}=await import('/districts/udistrict/crosswalks.mjs');
  const world=await (await fetch('/data/world.json')).json();
  const inventory=await (await fetch('/districts/udistrict/crosswalks.geojson')).json();
  const plan=crosswalkPlan(world,inventory);
  if(!plan.sites.length)throw Error('No aligned crosswalk');
  const site=plan.sites.find(s=>/University Way/i.test(s.roadName))||plan.sites[0];
  const scene=new T.Scene();scene.background=new T.Color(0xb5c8dc);
  scene.add(new T.HemisphereLight(0xffffff,0x65745b,2));
  const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(100,250,80);scene.add(sun);
  const terrain=makeTerrain(T,scene,await (await fetch('/data/terrain.json')).json());
  buildStreets(T,scene,world.roads,terrain.height);
  const batches=createBuildingBatches(T,scene,terrain.height);
  for(const b of world.buildings)if(b.points.some(p=>Math.hypot(p[0]-site.x,p[1]-site.z)<200))batches.add(b,parseFloat(b.tags.height)||((parseFloat(b.tags['building:levels'])||3)*3.2));
  batches.finish();paintCrosswalks(T,scene,plan,terrain.height);
  const camera=new T.PerspectiveCamera(50,innerWidth/innerHeight,.2,1000);
  const h=terrain.height(site.x,site.z);
  camera.position.set(site.x+site.ux*16+site.uz*4,h+11,site.z+site.uz*16-site.ux*4);
  camera.lookAt(site.x,h,site.z);
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(innerWidth,innerHeight);document.body.append(renderer.domElement);renderer.render(scene,camera);
  return {site,renderCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,matched:plan.sites.length};
 });
 await page.screenshot({path:'udistrict-crosswalk-webgl.png'});
 fs.writeFileSync('udistrict-render-review.json',JSON.stringify(info,null,2));
 console.log('Rendered real DEM and OSM road scene:',JSON.stringify(info));
}finally{await browser.close();}
