import {readFileSync,writeFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {attachCampusSuzzalloRoof} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';
import {encodeCampusRoofGlb} from './encode-campus-roof-glb.mjs';
const read=p=>readFileSync(new URL('../../../'+p,import.meta.url));
const site=JSON.parse(read('data/landmark-sites.json')).buildings.find(b=>b.id==='relation/2955450');
const [lon,lat]=JSON.parse(read('data/world.json')).origin;
const rings=site.rings.map(r=>r.map(([x,z])=>[(x-lon)*111320*Math.cos(lat*Math.PI/180),(lat-z)*110574]));
const bytes=read('assets/buildings/campus/suzzallo-library.glb');
const {scene:model}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
model.position.set(-52.057917,0,-95.220800);
const entry={id:site.id,name:site.tags.name,source:'landmark',glbFile:'suzzallo-library.glb',mesh:model,footprint:rings[0],holes:rings.slice(1)};
for(const detail of ['high','low']){
 const roof=attachCampusSuzzalloRoof(T,entry,{detail});if(!roof)throw Error('Source GLB no longer matches guarded roof');
 writeFileSync(new URL('../../../assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb',import.meta.url),encodeCampusRoofGlb(roof));model.remove(roof);
}
