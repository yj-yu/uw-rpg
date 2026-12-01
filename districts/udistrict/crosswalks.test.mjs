import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {crosswalkPlan,paintCrosswalks} from './crosswalks.mjs';
const origin=[-122.308,47.655],scale=111320*Math.cos(origin[1]*Math.PI/180);
const point=(x,z,id,props={})=>({geometry:{type:'Point',coordinates:[origin[0]+x/scale,origin[1]-z/110574]},properties:{OBJECTID:id,CATEGORY:'XWK',CURRENT_STATUS:'INSVC',APPROACH:'N',...props}});
const world={origin,roads:[
{id:1,tags:{highway:'secondary',name:'University Way NE',width:'9'},points:[[0,-30],[0,30]]},
{id:2,tags:{highway:'residential',name:'NE 45th Street'},points:[[-30,0],[30,0]]},
{id:3,tags:{highway:'secondary',bridge:'yes'},points:[[30,-30],[30,30]]}]};
const data={features:[point(1,10,1),point(1,10,1),point(0,20,2,{CURRENT_STATUS:'REMOVED'}),point(30,15,3),point(0,0,4,{APPROACH:''}),point(0,-15,5,{MARKING_TYPE:'LADDER'})]};
const plan=crosswalkPlan(world,data);
assert.equal(plan.sites.length,2);assert.equal(plan.rejected,4);
assert.equal(plan.sites[0].roadId,1);assert.equal(plan.sites[0].width,9);
assert.equal(plan.sites[1].style,'bars');
assert.equal(crosswalkPlan({...world,origin:null},data).sites.length,0);
const scene=new T.Scene(),height=(x,z)=>10+x*.2+z*.05;
const group=paintCrosswalks(T,scene,plan,height);
assert.equal(group.children.length,1);
const pos=group.children[0].geometry.attributes.position;
for(let i=0;i<pos.count;i++)assert(Math.abs(pos.getY(i)-height(pos.getX(i),pos.getZ(i))-.14)<1e-5);
console.log('Fixture assertions passed: match, duplicate, retired, bridge, ambiguity, marking style, DEM height.');
if(process.argv.includes('--real')){
 const world=JSON.parse(fs.readFileSync('data/world.json','utf8'));
 const data=JSON.parse(fs.readFileSync(new URL('./crosswalks.geojson',import.meta.url),'utf8'));
 const plan=crosswalkPlan(world,data);
 assert(plan.sites.length>0,'No SDOT point could be aligned to mapped road');
 assert.equal(plan.sites.length+plan.rejected,data.features.length);
 const group=paintCrosswalks(T,new T.Scene(),plan);
 assert(group.children[0].geometry.attributes.position.count>0);
 fs.writeFileSync('udistrict-crosswalk-review.json',JSON.stringify({source:data.source,records:data.features.length,matched:plan.sites.length,rejected:plan.rejected,sites:plan.sites},null,2));
 console.log('Live inventory:',data.features.length,'matched:',plan.sites.length,'rejected:',plan.rejected);
}
