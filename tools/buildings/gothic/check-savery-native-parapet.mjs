import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {refineSavery,verifySavery,verifySaverySillSupport,verifySaveryCopingContact,countSaveryRidgeInternalFaces} from '../../../assets/buildings/gothic/savery-native-parapet.mjs';
const read=p=>readFileSync(new URL('../../../'+p,import.meta.url));
const native=read('assets/buildings/campus/savery-hall.glb');
if(createHash('sha1').update(Buffer.from('blob '+native.length+'\0')).update(native).digest('hex')!=='d61db5e6c0f794623109bf64d47a8d7c2f9cf8ba')throw Error('Native GLB blob changed');
const buildings=JSON.parse(read('data/world.json')).buildings.filter(b=>b.id===26447622);
const entries=JSON.parse(read('assets/buildings/campus/landmarks.json')).models.filter(e=>e.osm_id===26447622);
if(buildings.length!==1||entries.length!==1)throw Error('Expected exactly one native Savery footprint and registration');
const [building]=buildings,[entry]=entries;
const generated=refineSavery(native,building,entry);
const output=new URL('../../../assets/buildings/gothic/savery-native-parapet.glb',import.meta.url);
if(process.argv.includes('--write'))writeFileSync(output,generated);
else if(!Buffer.from(generated).equals(readFileSync(output)))throw Error('Candidate differs from reproducible output');
console.log(verifySavery(native,generated));
for(const bad of [{...building,id:1},{...building,points:building.points.slice(1)}]){let rejected=false;try{refineSavery(native,bad,entry)}catch{rejected=true}if(!rejected)throw Error('Unmatched building accepted')}

const support=verifySaverySillSupport(native,generated,building,entry);
if(support.total!==18||support.supported!==18)throw Error('Sill lacks native masonry/roof support: '+JSON.stringify(support));
console.log(support);

// The two chamfered sill ends must appear in the stone mesh, not only in the source.
const dv=new DataView(generated.buffer,generated.byteOffset,generated.byteLength),jsonLength=dv.getUint32(12,true);
const j=JSON.parse(Buffer.from(generated.subarray(20,20+jsonLength)).toString('utf8'));
const ac=j.accessors[j.meshes[0].primitives[7].attributes.POSITION],view=j.bufferViews[ac.bufferView];
let chamfer=0;for(let i=0;i<ac.count;i++){const y=dv.getFloat32(28+jsonLength+view.byteOffset+i*12+4,true);if(Math.abs(y-14.49)<1e-4)chamfer++;}
if(chamfer<8)throw Error('Missing chamfered sill ends');

const contact=verifySaveryCopingContact(generated,building,entry);
if(contact.total!==48||contact.supported!==48)throw Error('Open brick/coping seam: '+JSON.stringify(contact));
console.log(contact);

if(countSaveryRidgeInternalFaces(generated,building,entry)!==0)throw Error('Buried coping ridge faces');
