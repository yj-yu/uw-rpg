import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {villageCenter} from './promenades.mjs';
// Patch only the disposable CI checkout. Shared game.js is owned by integration.
const file='game.js', original=fs.readFileSync(file,'utf8');
let game="import {partitionVillageRoads,addVillagePaving,addVillageFurniture,inVillage,villageCenter} from './districts/village/promenades.mjs';\n"+original;
const replace=(a,b)=>{assert(game.includes(a),'Integration hook changed: '+a);game=game.replace(a,b)};
replace('buildStreets(THREE,scene,data.roads,height);','const village=partitionVillageRoads(data);buildStreets(THREE,scene,village.remaining,height);addVillagePaving(THREE,scene,village.promenades,height);');
replace('addCampusFurniture(THREE,scene,data,blocked,spawn,height)','addCampusFurniture(THREE,scene,data,(x,z,r)=>inVillage(data,x,z)||blocked(x,z,r),spawn,height)');
replace('// Use mapped road segments for parked starter vehicles','window.__villageFurniture=addVillageFurniture(THREE,scene,data,blocked,height);\n      // Use mapped road segments for parked starter vehicles');
replace("window.dispatchEvent(new Event('uw-ready'));","window.__villageView=(x,z,yaw)=>{player.position.set(x,height(x,z)+.85,z);orbit.yaw=yaw;orbit.pitch=.45;orbit.distance=18;};window.dispatchEvent(new Event('uw-ready'));");
fs.writeFileSync(file,game);
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/?review=1');
 await page.waitForFunction(()=>typeof window.__villageView==='function',{},{timeout:120000});
 assert.match(await page.locator('#status').innerText(),/DEM terrain/);
 const world=JSON.parse(fs.readFileSync('data/world.json','utf8')),center=villageCenter(world);
 const furniture=await page.evaluate(()=>window.__villageFurniture);console.log('SNU CC0 furniture placements:',furniture);
 const {partitionVillageRoads}=await import('./promenades.mjs');
 const {promenades}=partitionVillageRoads(world);
 const positions=promenades.slice(0,3).map(r=>r.points[Math.floor(r.points.length/2)]);
 if(!positions.length)positions.push(center);
 fs.mkdirSync('village-review',{recursive:true});
 for(let i=0;i<positions.length;i++){
  const [x,z]=positions[i];await page.evaluate(([x,z])=>window.__villageView(x,z,.5),[x,z]);
  await page.waitForTimeout(800);await page.screenshot({path:'village-review/promenade-'+i+'.png'});
 }
 assert.deepEqual(errors,[]);assert(furniture>0,'No CC0 furniture rendered');
 fs.writeFileSync('village-review/browser.json',JSON.stringify({furniture,positions,errors},null,2));
}finally{await browser.close();fs.writeFileSync(file,original)}
