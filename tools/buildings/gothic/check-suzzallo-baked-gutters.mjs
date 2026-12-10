// Run from any directory; original asset remains untouched.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {bakeGutters} from '../../../assets/buildings/gothic/suzzallo-baked-gutters.mjs';
import {trimCoveredDeck} from './trim-suzzallo-covered-deck.mjs';
import {compactNative} from './compact-suzzallo-native.mjs';
import {combine,verify} from '../../../assets/buildings/gothic/suzzallo-single-asset.mjs';
const root=new URL('../../../',import.meta.url),read=p=>readFileSync(new URL(p,root));
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const native=read('assets/buildings/campus/suzzallo-library.glb'),roof=read('assets/buildings/gothic/suzzallo-single-asset-roof-compact.glb');
if(blob(native)!=='08c9a1a1e7bb5275657f40b7fdb53ddb5483a543'||blob(roof)!=='5385aa8daaff5c8b1433fba3be98f5080d7bd0ee')throw Error('Pinned input changed');
const sites=JSON.parse(read('data/landmark-sites.json')).buildings.filter(b=>b.id==='relation/2955450'),entries=JSON.parse(read('assets/buildings/campus/landmarks.json')).models.filter(b=>b.osm_id==='relation/2955450'),origin=JSON.parse(read('data/world.json')).origin;
if(sites.length!==1||entries.length!==1)throw Error('Expected one registration');
const deck=trimCoveredDeck(native,roof),{out,...stats}=bakeGutters(native,deck.out,roof,sites[0],entries[0],origin);
const baked='assets/buildings/gothic/suzzallo-single-asset-roof-gutters.glb';
if(blob(out)!=='d943b338709f49bc5077153c3bc82069c5fcb922'||!Buffer.from(out).equals(read(baked)))throw Error('Stored baked gutters are not reproducible');
const base=compactNative(deck.out).out,combined=combine(base,out,sites[0],entries[0]),report=verify(base,out,combined,sites[0],entries[0]);
let rejected=false;try{bakeGutters(native,deck.out,out,sites[0],entries[0],origin)}catch(e){rejected=/duplicate/.test(String(e));}
if(!rejected)throw Error('Duplicate gutter test failed');
if(process.argv.slice(2).some(x=>x!=='--write'))throw Error('Unknown argument');
if(process.argv.includes('--write'))writeFileSync(new URL('assets/buildings/gothic/suzzallo-single-asset-gutters-candidate.glb',root),combined);
console.log({...stats,roofBytes:out.length,combined:report,duplicateRejected:rejected});
