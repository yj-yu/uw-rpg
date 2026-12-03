import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {planCampusSuzzalloRoof,attachCampusSuzzalloRoof} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';

const read=p=>readFileSync(new URL('../../../'+p,import.meta.url));
const site=JSON.parse(read('data/landmark-sites.json')).buildings.find(b=>b.id==='relation/2955450');
const [lon,lat]=JSON.parse(read('data/world.json')).origin;
const rings=site.rings.map(r=>r.map(([x,z])=>[(x-lon)*111320*Math.cos(lat*Math.PI/180),(lat-z)*110574]));
const bytes=read('assets/buildings/campus/suzzallo-library.glb');
const {scene:model}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
model.position.set(-52.057917,10,-95.220800);
const entry={id:site.id,name:site.tags.name,source:'landmark',glbFile:'suzzallo-library.glb',mesh:model,footprint:rings[0],holes:rings.slice(1)};
const p=planCampusSuzzalloRoof(entry);assert(p);
assert(planCampusSuzzalloRoof({...entry,footprint:rings[0].slice().reverse(),holes:[rings[1].slice().reverse()]}));
assert.equal(planCampusSuzzalloRoof({...entry,holes:[]}),null);
assert.equal(planCampusSuzzalloRoof({...entry,id:'way/2955450'}),null);
assert.equal(attachCampusSuzzalloRoof(T,{...entry,glbFile:'other.glb'}),null);
const before=model.children.length;
const patch=attachCampusSuzzalloRoof(T,entry);assert(patch);
assert.equal(patch.userData.probes,55);
assert.equal(model.children.length,before+1);
assert.equal(attachCampusSuzzalloRoof(T,entry),null);
const box=new T.Box3().setFromObject(patch);
assert(Math.abs(box.min.y-30.38)<1e-5&&Math.abs(box.max.y-34.7)<1e-5);
for(const mesh of patch.children){
 const g=mesh.geometry;
 for(let i=0;i<g.attributes.normal.count;i++)assert(Math.abs(new T.Vector3().fromBufferAttribute(g.attributes.normal,i).length()-1)<1e-5);
}
const {start,end,near,far,eave,ridge}=p.roof;
for(let i=1;i<=9;i++)for(const d of [2,4,6,8]){
 const [x,z]=p.at(start+(end-start)*i/10,-d);
 const hit=new T.Raycaster(new T.Vector3(x,100,z),new T.Vector3(0,-1,0)).intersectObject(model,true)[0];
 const expected=10+eave+(ridge-eave)*(1-Math.abs(d-(near+far)/2)/((far-near)/2));
 assert.equal(hit?.object.name,'South wing slate slopes');assert(Math.abs(hit.point.y-expected)<1e-4);
}
assert.equal(new T.Raycaster(new T.Vector3(-35,100,-75),new T.Vector3(0,-1,0)).intersectObject(patch,true).length,0);
model.remove(patch);
model.traverse(o=>{const mats=Array.isArray(o.material)?o.material:[o.material];for(const mat of mats)if(mat?.name==='Later wings muted roof')mat.name='upgraded roof';});
assert.equal(attachCampusSuzzalloRoof(T,entry),null);
assert.equal(model.children.length,before);
console.log('Campus Suzzallo actual GLB roof integration passed');
