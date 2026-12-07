import {readFileSync,writeFileSync} from 'node:fs';
import {planCampusSuzzalloRoof} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';
import {repackCampusRoofGlb} from './repack-campus-roof-glb.mjs';
const read=p=>readFileSync(new URL('../../../'+p,import.meta.url));
const sites=JSON.parse(read('data/landmark-sites.json')).buildings.filter(b=>b.id==='relation/2955450');
const items=JSON.parse(read('assets/buildings/campus/landmarks.json')).models.filter(b=>b.osm_id==='relation/2955450');
if(sites.length!==1||items.length!==1||items[0].file!=='suzzallo-library.glb')throw Error('Expected one authoritative Suzzallo');
const site=sites[0],item=items[0],[lon,lat]=JSON.parse(read('data/world.json')).origin;
const rings=site.rings.map(r=>r.map(([x,z])=>[(x-lon)*111320*Math.cos(lat*Math.PI/180),(lat-z)*110574]));
const plan=planCampusSuzzalloRoof({id:site.id,name:site.tags.name,source:'landmark',glbFile:item.file,footprint:rings[0],holes:rings.slice(1)});
if(!plan)throw Error('Mapped roof guard failed');
const results=['high','low'].map(lod=>{const path='assets/buildings/gothic/suzzallo-south-roof-'+lod+'.glb',src=read(path),out=repackCampusRoofGlb(src,plan,item.center),again=repackCampusRoofGlb(out.bytes,plan,item.center);if(out.bytes.length!==again.bytes.length||!out.bytes.every((v,i)=>v===again.bytes[i]))throw Error('Non-idempotent GLB');return {path,src,out};});
// Default is a read-only reproducibility check; opt in to write both verified outputs.
for(const {path,src,out} of results){console.log(path,src.length,out.bytes.length,JSON.stringify(out.stats));if(process.argv.includes('--write'))writeFileSync(new URL('../../../'+path,import.meta.url),out.bytes);else if(src.length!==out.bytes.length||!src.every((v,i)=>v===out.bytes[i]))throw Error('Checked-in roof is not canonical');}
