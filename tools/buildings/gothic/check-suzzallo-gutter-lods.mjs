// Rebuild the two lighter gutter roof variants; never edit the native registration.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildSuzzalloGutterLods } from './build-suzzallo-gutter-lods.mjs';
const root=new URL('../../../',import.meta.url), read=p=>readFileSync(new URL(p,root));
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const roof='assets/buildings/gothic/suzzallo-single-asset-roof-';
const native=read('assets/buildings/campus/suzzallo-library.glb'),high=read(roof+'compact.glb'),stored=read(roof+'gutters.glb');
const levels={'medium-colored':read(roof+'medium-colored.glb'),low:read(roof+'low.glb')};
for(const [b,h] of [[native,'08c9a1a1e7bb5275657f40b7fdb53ddb5483a543'],[high,'5385aa8daaff5c8b1433fba3be98f5080d7bd0ee'],[stored,'d943b338709f49bc5077153c3bc82069c5fcb922'],[levels['medium-colored'],'3a9b376561f30fb56e9990200a7e1d2db7e34434'],[levels.low,'ffbce1e1cc0e588b197f9396dd461bc63071e8cb']])if(blob(b)!==h)throw Error('Pinned input changed');
const sites=JSON.parse(read('data/landmark-sites.json')).buildings.filter(b=>b.id==='relation/2955450');
const entries=JSON.parse(read('assets/buildings/campus/landmarks.json')).models.filter(b=>b.osm_id==='relation/2955450');
if(sites.length!==1||entries.length!==1)throw Error('Expected one registered building');
const origin=JSON.parse(read('data/world.json')).origin;
const args=process.argv.slice(2);if(args.some(a=>a!=='--write')||args.length>1)throw Error('Usage: check-suzzallo-gutter-lods.mjs [--write]');
for(const [name,{out,combined,...report}] of Object.entries(buildSuzzalloGutterLods(native,high,stored,levels,sites[0],entries[0],origin))){
  const path=roof+name+'-gutters.glb';
  if(args.includes('--write'))writeFileSync(new URL(path,root),out);
  else if(!Buffer.from(out).equals(read(path)))throw Error('Stored roof is not reproducible: '+name);
  console.log({name,roofBytes:out.length,...report});
}
