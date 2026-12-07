import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {selectRegisteredCampusSuzzallo,loadRegisteredCampusSuzzalloRoofLOD,planCampusSuzzalloRoof} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';

const read=path=>JSON.parse(readFileSync(new URL('../../../'+path,import.meta.url),'utf8'));
const site=read('data/landmark-sites.json').buildings.find(b=>b.id==='relation/2955450');
const [lon,lat]=read('data/world.json').origin;
const rings=site.rings.map(r=>r.map(([x,z])=>[(x-lon)*111320*Math.cos(lat*Math.PI/180),(lat-z)*110574]));
const mesh={isObject3D:true,getObjectByName:()=>null,parent:{}};
const entry={id:site.id,name:site.tags.name,source:'landmark',glbFile:'suzzallo-library.glb',mesh,footprint:rings[0],holes:rings.slice(1)};
const allen={id:222831554,name:'Allen Library',source:'landmark',glbFile:'allen-library.glb',mesh:{isObject3D:true}};
assert(planCampusSuzzalloRoof(entry));
assert.equal(selectRegisteredCampusSuzzallo([allen,entry]),entry);
for(const list of [null,[],[allen],[entry,entry],[entry,{...entry,mesh:{}}],[entry,{...allen,name:entry.name}],
 [entry,{...allen,glbFile:entry.glbFile}],[entry,{...allen,mesh}],[{...entry,holes:[]}],
 [{...entry,id:222831554}],[{...entry,glbFile:'other.glb'}]])
 assert.equal(selectRegisteredCampusSuzzallo(list),null);
let calls=0,sceneReads=0;
const loader={loadAsync:()=>{calls++;return Promise.resolve({get scene(){sceneReads++;return {};}})}};
assert.equal(await loadRegisteredCampusSuzzalloRoofLOD({},[entry,entry],loader),null);
assert.equal(calls,0);
const registry=[entry,allen];
const pending=loadRegisteredCampusSuzzalloRoofLOD({},registry,loader);
registry.push({...entry,mesh:{}});
assert.equal(await pending,null);
assert.equal(calls,2);
// A null alone could also mean a rejected mock GLB. Verify that the late
// duplicate prevents even accessing either decoded scene.
assert.equal(sceneReads,0);
console.log('Suzzallo registry identity and late duplicate guard passed (mock transport, real OSM rings)');


// A legacy alias must block the canonical model, not register a second visual.
// Keep the OSM relation and way namespaces distinct.
const aliases=[
 {...allen,id:2955450,osmType:'relation'},
 {...allen,id:'2955450',osmType:'relation'},
 {...allen,id:' RELATION/2955450 '},
 {...allen,name:' suzzallo library '},
 {...allen,glbFile:'assets/buildings/campus/SUZZALLO-LIBRARY.GLB'}
];
for(const alias of aliases){
 assert.equal(selectRegisteredCampusSuzzallo([entry,alias]),null);
 assert.equal(selectRegisteredCampusSuzzallo([alias]),null);
}
assert.equal(selectRegisteredCampusSuzzallo([entry,{...allen,id:2955450,osmType:'way'}]),entry);
const aliasedRegistry=[entry,allen];
const aliasedPending=loadRegisteredCampusSuzzalloRoofLOD({},aliasedRegistry,loader);
aliasedRegistry.push(aliases[0]);
assert.equal(await aliasedPending,null);
assert.equal(calls,4);
assert.equal(sceneReads,0);
