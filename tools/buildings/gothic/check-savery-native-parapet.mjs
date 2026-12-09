import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {refineSavery,verifySavery,verifySaverySillSupport} from '../../../assets/buildings/gothic/savery-native-parapet.mjs';
const read=p=>readFileSync(new URL('../../../'+p,import.meta.url));
const native=read('assets/buildings/campus/savery-hall.glb');
if(createHash('sha1').update(Buffer.from('blob '+native.length+'\0')).update(native).digest('hex')!=='d61db5e6c0f794623109bf64d47a8d7c2f9cf8ba')throw Error('Native GLB blob changed');
const building=JSON.parse(read('data/world.json')).buildings.find(b=>b.id===26447622);
const entry=JSON.parse(read('assets/buildings/campus/landmarks.json')).models.find(e=>e.osm_id===26447622);
const generated=refineSavery(native,building,entry);
const output=new URL('../../../assets/buildings/gothic/savery-native-parapet.glb',import.meta.url);
if(process.argv.includes('--write'))writeFileSync(output,generated);
else if(!Buffer.from(generated).equals(readFileSync(output)))throw Error('Candidate differs from reproducible output');
console.log(verifySavery(native,generated));
for(const bad of [{...building,id:1},{...building,points:building.points.slice(1)}]){let rejected=false;try{refineSavery(native,bad,entry)}catch{rejected=true}if(!rejected)throw Error('Unmatched building accepted')}

const support=verifySaverySillSupport(native,generated,building,entry);
if(support.total!==18||support.supported!==18)throw Error('Sill lacks native masonry/roof support: '+JSON.stringify(support));
console.log(support);
