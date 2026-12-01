import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {planRacks,paintRacks,rackGrounding} from './bike-racks.mjs';
const origin=[-122.308,47.655],scale=111320*Math.cos(origin[1]*Math.PI/180);
const f=(id,x,z,cap,status='INSVC')=>({properties:{UNITID:id,CURRENT_STATUS:status,RACK_CAPACITY:cap},geometry:{type:'Point',coordinates:[origin[0]+x/scale,origin[1]-z/110574]}});
const w={origin,roads:[{id:1,tags:{highway:'residential',name:'University Way NE'},points:[[0,-50],[0,50]]}],buildings:[]};
const inventory={features:[f('a',4.5,0,2),f('b',5,10,10),f('c',0,15,2),f('d',30,0,2),f('a',4.5,0,2),f('e',5,20,2,'REMVD')]};
const plan=planRacks(w,inventory);
assert.equal(plan.sites.length,2);
assert.deepEqual(plan.sites.map(s=>s.model),['single-hoop','snu-five-hoop']);
assert.deepEqual(plan.rejected,{invalid:1,offAve:1,clearance:1,duplicate:1});
assert.equal(planRacks(w,inventory,{wet:()=>true}).sites.length,0);
const file=fs.readFileSync('assets/cc0/lib/bike_rack.glb');
const gl=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
const scene=new T.Scene(),height=(x,z)=>17+x*.01+z*.02;
const g=paintRacks(T,scene,plan,height,gl.scene);
assert.equal(g.userData.count,2);
assert.equal(g.userData.snu,1);
assert.equal(g.userData.single,1);
const m=new T.Matrix4(),v=new T.Vector3();
g.children.find(c=>c.name==='Original single hoop').getMatrixAt(0,m);v.setFromMatrixPosition(m);
assert(Math.abs(v.y-height(plan.sites[0].x,plan.sites[0].z)-.02)<1e-5);
// A rigid mesh follows the same sloping plane at its base, rather than floating
// over one end of the sidewalk. Test both local axes and four road headings.
for(const yaw of [0,Math.PI/2,-Math.PI/3,Math.PI]){
 const s={...plan.sites[0],yaw},dem=(x,z)=>19+.07*x-.04*z;
 const sample=rackGrounding(s,dem);
 assert(Math.abs(sample.along-(.07*Math.cos(yaw)+.04*Math.sin(yaw)))<1e-9);
 assert(Math.abs(sample.across-(.07*Math.sin(yaw)-.04*Math.cos(yaw)))<1e-9);
 const layer=paintRacks(T,new T.Scene(),{sites:[s],rejected:{}},dem);
 layer.children[0].getMatrixAt(0,m);
 for(const [u,w] of [[-.4,0],[.4,0],[0,-.07],[0,.07]]){
  v.set(u,0,w).applyMatrix4(m);
  assert(Math.abs(v.y-dem(v.x,v.z)-.02)<1e-5);
 }
 assert.equal(layer.userData.invalidGround,0);
}
const invalid=paintRacks(T,new T.Scene(),plan,()=>NaN,gl.scene);
assert.equal(invalid.userData.invalidGround,plan.sites.length);
assert.equal(invalid.userData.count,0);
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
if(process.argv.includes('--real')){
 const real=planRacks(read('data/world.json'),read('districts/udistrict/bike-racks.geojson'));
 assert(real.sites.length>0,'No safely matched Ave bike racks');
 console.log(JSON.stringify({matched:real.sites.length,rejected:real.rejected,models:real.sites.reduce((o,s)=>(o[s.model]=(o[s.model]||0)+1,o),{})}));
}
console.log('Mapped rack fixture and pinned GLB geometry passed.');
