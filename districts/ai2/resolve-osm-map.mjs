// Read-only OSM API fallback; no Overpass, keys or licensed city outline copies.
// ODbL: https://www.openstreetmap.org/copyright
// Address corroboration: https://allenai.org/contact
// OSM-derived tenant node: https://mapcarta.com/N9061374496
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
export const poiId=9061374496;
export const mapURL='https://api.openstreetmap.org/api/0.6/map.json?bbox=-122.3270,47.6533,-122.3230,47.6558';
const address=t=>String(t['addr:housenumber'])==='3800'&&/^latona (?:ave|avenue)\.? (?:ne|northeast)\.?$/i.test(t['addr:street']||'');
const name=t=>[t.name,t['name:en'],t.official_name].some(n=>/^northlake commons$/i.test((n||'').trim()));
const building=t=>!!t.building&&t.building!=='no'&&!t['building:part'];
export function inside(p,ring){
 let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[i],b=ring[j];
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;
 }return hit;
}
const bbox=p=>[Math.min(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[0])),Math.max(...p.map(q=>q[1]))];
const area=p=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1]},0))/2;
const intersect=(a,b)=>Math.min(a[2],b[2])>Math.max(a[0],b[0])&&Math.min(a[3],b[3])>Math.max(a[1],b[1]);
function samples(a,b){
 const x=bbox(a),y=bbox(b);if(!intersect(x,y))return 0;
 const minX=Math.min(x[0],y[0]),minZ=Math.min(x[1],y[1]),maxX=Math.max(x[2],y[2]),maxZ=Math.max(x[3],y[3]);
 let both=0,either=0;for(let i=0;i<80;i++)for(let j=0;j<80;j++){
  const p=[minX+(i+.5)*(maxX-minX)/80,minZ+(j+.5)*(maxZ-minZ)/80],u=inside(p,a),v=inside(p,b);
  if(u||v)either++;if(u&&v)both++;
 }return either?both/either:0;
}
export function resolveMappedNorthlake(world,raw){
 const [lon0,lat0]=world.origin,[south,west,north,east]=world.bounds;
 const nodes=new Map(raw.elements.filter(e=>e.type==='node').map(n=>[n.id,n]));
 const poi=nodes.get(poiId);
 if(!poi||!address(poi.tags||{})||!(/allen institute for artificial intelligence/i.test(poi.tags?.name||'')||/^ai2$/i.test(poi.tags?.name||'')))throw Error('Exact tenant node/address missing');
 if(Math.abs(poi.lon+122.32505)>.0005||Math.abs(poi.lat-47.65456)>.0005)throw Error('Tenant node moved outside corroborated address area');
 const xy=n=>{if(!n||!Number.isFinite(n.lon)||!Number.isFinite(n.lat)||n.lon<west||n.lon>east||n.lat<south||n.lat>north)throw Error('OSM geometry outside map or missing node');return [Math.round((n.lon-lon0)*111320*Math.cos(lat0*Math.PI/180)*100)/100,Math.round((lat0-n.lat)*110574*100)/100]};
 const anchor=xy(poi);
 if(raw.elements.some(e=>e.type==='relation'&&building(e.tags||{})&&(name(e.tags)||address(e.tags))))throw Error('Named building relation requires multipolygon review; no substitution');
 const ways=raw.elements.filter(e=>e.type==='way'&&building(e.tags||{})&&(name(e.tags)||address(e.tags)));
 if(ways.length!==1)throw Error('Expected one exact named/addressed building way, got '+ways.length);
 const w=ways[0],ids=w.nodes;
 if(!Number.isSafeInteger(w.id)||[222831554,238213605].includes(w.id)||!Array.isArray(ids)||ids.length<4||ids[0]!==ids.at(-1))throw Error('Not a verified closed building way');
 const points=ids.map(id=>xy(nodes.get(id)));
 if(area(points)<10||!inside(anchor,points))throw Error('Exact building way does not contain tenant node');
 const local=world.buildings.filter(b=>String(b.id)===String(w.id));
 if(local.length>1)throw Error('Duplicate mapped way ID');
 if(local.length===1){
  const score=samples(local[0].points,points);
  if(score<.85||!inside(anchor,local[0].points))throw Error('Local OSM footprint differs; refresh required');
  return {building:local[0],candidate:{id:w.id,tags:w.tags,points},stagedMissing:false,score};
 }
 const bounds=bbox(points);
 // Never hide an overlapping historic building: integration must reconcile the data.
 const clashes=world.buildings.filter(b=>intersect(bounds,bbox(b.points))&&samples(b.points,points)>.005);
 if(clashes.length)throw Error('New OSM way overlaps existing IDs: '+clashes.map(b=>b.id).join(','));
 const candidate={id:w.id,tags:w.tags,points};
 return {building:candidate,candidate,stagedMissing:true,score:null};
}
async function main(){
 const world=JSON.parse(fs.readFileSync('data/world.json','utf8'));
 const response=await fetch(mapURL,{signal:AbortSignal.timeout(45000),headers:{'User-Agent':'UW-RPG exact footprint review (https://github.com/yj-yu/uw-rpg)'}});
 if(!response.ok)throw Error('OSM map HTTP '+response.status);
 const raw=await response.json(),result=resolveMappedNorthlake(world,raw);
 const out='review-screenshots';fs.mkdirSync(out,{recursive:true});
 fs.writeFileSync(out+'/northlake-footprint.json',JSON.stringify({osmWayId:result.building.id,osmTenantNode:poiId,source:mapURL,address:'3800 Latona Ave NE, Seattle',originalTags:result.candidate.tags,points:result.candidate.points,origin:world.origin,stagedMissing:result.stagedMissing,localIoU:result.score,attribution:'© OpenStreetMap contributors (ODbL)'},null,2));
 if(result.stagedMissing){
  if(!process.argv.includes('--stage-missing'))throw Error('Verified new footprint absent in main; artifact only');
  // Temporary CI checkout only. Do not commit generated world or identity automatically.
  fs.writeFileSync('data/world.json',JSON.stringify({...world,buildings:[...world.buildings,result.candidate]}));
 }
 fs.writeFileSync('districts/ai2/verified-footprint.mjs','// Temporary verified OSM review identity.\nexport const verifiedWayId = '+result.building.id+';\n');
 console.log('Verified Northlake OSM way:',result.building.id,'preview-only missing footprint:',result.stagedMissing);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e.message);process.exitCode=1});
