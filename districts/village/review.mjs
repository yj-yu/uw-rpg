import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {villageCenter,partitionVillageRoads,isVillageUnitPaver} from './promenades.mjs';
// Reuse the passing Village #193 review harness (e9ac23f0).
// Preserve shared production entrypoint. Patch only the disposable CI checkout.
// Match the current integration signature without dropping DEM/wetness/bridge/crossing arguments.
const file='game.js', original=fs.readFileSync(file,'utf8');
let game="import {partitionVillageRoads,addVillagePaving,addVillageFurniture,inVillage} from './districts/village/promenades.mjs';\n"+original;
const replace=(a,b)=>{assert.equal(game.split(a).length,2,'Integration hook changed: '+a);game=game.replace(a,b)};
const streetHook='buildStreets(THREE,scene,data.roads,height,terrain?.ground.geometry,streetWetness,bridgeDecks,raisedCrossing);';
replace(streetHook,'const village=partitionVillageRoads(data);'+streetHook.replace('data.roads','village.remaining')+'window.__villagePaving=addVillagePaving(THREE,scene,village.promenades,height,terrain?.ground.geometry);');
replace('addCampusFurniture(THREE,scene,data,blocked,spawn,height)','addCampusFurniture(THREE,scene,data,(x,z,r)=>inVillage(data,x,z)||blocked(x,z,r),spawn,height)');
replace('if(reviewMode)await Promise.all([furniture,transitKiosk,shuttleBody,dennyPewen]);','window.__villageFurniture=addVillageFurniture(THREE,scene,data,blocked,height);\n      if(reviewMode)await Promise.all([furniture,transitKiosk,shuttleBody,dennyPewen,window.__villageFurniture]);');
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
 assert.deepEqual(errors,[]);
 fs.writeFileSync('village-review/browser.json',JSON.stringify({furniture,vertices,paverVertices,positions,errors},null,2));
 console.log('SNU CC0 furniture placements:',furniture,'promenade vertices:',vertices);
}finally{
 try{if(browser)await browser.close()}finally{fs.writeFileSync(file,original)}
}
