import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {trimCoveredDeck} from './trim-suzzallo-covered-deck.mjs';
import {compactNative} from './compact-suzzallo-native.mjs';
import {compactRoof} from './compact-suzzallo-roof.mjs';
import {combine,verify} from '../../../assets/buildings/gothic/suzzallo-single-asset.mjs';
const read=p=>readFileSync(new URL('../../../'+p,import.meta.url));
const native=read('assets/buildings/campus/suzzallo-library.glb'),roof=read('assets/buildings/gothic/suzzallo-single-asset-roof.glb');
const blob=b=>createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
if(blob(native)!=='08c9a1a1e7bb5275657f40b7fdb53ddb5483a543'||blob(roof)!=='153eb611d3cf2fd731def520da39a0acadecb4b8')throw Error('Source blob changed');
const sites=JSON.parse(read('data/landmark-sites.json')).buildings.filter(b=>b.id==='relation/2955450'),entries=JSON.parse(read('assets/buildings/campus/landmarks.json')).models.filter(e=>e.osm_id==='relation/2955450');
if(sites.length!==1||entries.length!==1||JSON.stringify(sites[0].rings)!=="[[[-122.3074772,47.6555261],[-122.3078978,47.6555789],[-122.3078922,47.6556046],[-122.3079265,47.6556086],[-122.3079331,47.655594],[-122.3080857,47.6555445],[-122.3080655,47.6555152],[-122.3081007,47.6555042],[-122.3081214,47.6554977],[-122.3081396,47.655492],[-122.3081596,47.655521],[-122.3086424,47.6553669],[-122.3086645,47.655374],[-122.3087179,47.6554499],[-122.3087348,47.6554739],[-122.308761,47.6555048],[-122.3087645,47.6555144],[-122.3087673,47.6555373],[-122.3087705,47.6555676],[-122.3086928,47.6558644],[-122.308618,47.6561547],[-122.3085662,47.6561489],[-122.3085646,47.6561582],[-122.3085153,47.6561904],[-122.3084487,47.6561819],[-122.3084194,47.6561407],[-122.3084213,47.6561325],[-122.3083651,47.6561253],[-122.3083675,47.6561159],[-122.3083516,47.6561142],[-122.3083447,47.6561135],[-122.3083435,47.6561171],[-122.307887,47.6560621],[-122.3079129,47.6559548],[-122.3073774,47.6558897],[-122.3074772,47.6555261]],[[-122.3082654,47.655683],[-122.3083202,47.6556882],[-122.3083298,47.6556522],[-122.3084335,47.6556641],[-122.3084218,47.6557107],[-122.3084684,47.6557341],[-122.3084753,47.6557544],[-122.3085224,47.6555762],[-122.3085103,47.6555747],[-122.3085172,47.6555447],[-122.3082312,47.6556352],[-122.3082654,47.655683]]]")throw Error('Footprint changed');
const {out:compact,normalCount,maxAngle,saved}=compactRoof(roof);
const stored=read('assets/buildings/gothic/suzzallo-single-asset-roof-compact.glb');
if(!Buffer.from(compact).equals(stored))throw Error('Compact roof is not reproducible');
// Verify simplified slate covers the sampled projection of the high roof before deck removal.
function checkRoofProjection(high,coarse,coarseSlateTriangles=4){
  function slate(b){
    const d=new DataView(b.buffer,b.byteOffset,b.byteLength),n=d.getUint32(12,true),j=JSON.parse(String.fromCharCode(...b.subarray(20,20+n))),bin=28+n;
    if(j.meshes[0].name!=='South wing slate slopes')throw Error('Unexpected slate mesh');
    const p=j.meshes[0].primitives[0],ac=j.accessors[p.attributes.POSITION],v=j.bufferViews[ac.bufferView],ix=j.accessors[p.indices],iv=j.bufferViews[ix.bufferView];
    if(ac.componentType!==5126||ac.type!=='VEC3'||![5121,5123].includes(ix.componentType)||ix.count%3||ix.byteOffset||iv.byteStride)throw Error('Unsupported slate layout');
    const pts=Array.from({length:ac.count},(_,i)=>[0,2].map(k=>d.getFloat32(bin+(v.byteOffset||0)+(ac.byteOffset||0)+i*(v.byteStride||12)+k*4,true)));
    const ind=Array.from({length:ix.count},(_,i)=>ix.componentType===5123?d.getUint16(bin+(iv.byteOffset||0)+i*2,true):d.getUint8(bin+(iv.byteOffset||0)+i));
    if(pts.some(p=>!p.every(Number.isFinite))||ind.some(i=>i>=pts.length))throw Error('Invalid slate geometry');
    return {pts,ind};
  }
  const a=slate(high),b=slate(coarse);
  const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
  const triangles=[];
  for(let i=0;i<b.ind.length;i+=3){const t=b.ind.slice(i,i+3).map(k=>b.pts[k]);if(Math.abs(cross(...t))>1e-8)triangles.push(t)}
  if(triangles.length!==coarseSlateTriangles)throw Error('Unexpected simplified slate');
  const covered=p=>triangles.some(t=>{const sign=Math.sign(cross(...t));return t.every((v,i)=>{const w=t[(i+1)%3];return sign*cross(v,w,p)>=-0.0001*Math.hypot(w[0]-v[0],w[1]-v[1])})});
  let samples=0;
  function sample(p){if(!covered(p))throw Error('Simplified slate exposes projected high roof');samples++}
  a.pts.forEach(sample);
  for(let i=0;i<a.ind.length;i+=3){const t=a.ind.slice(i,i+3).map(k=>a.pts[k]);sample([0,1].map(k=>(t[0][k]+t[1][k]+t[2][k])/3))}
  return samples;
}
const lodArgs=process.argv.slice(2).filter(a=>a.startsWith('--roof-lod'));
if(lodArgs.length>1||lodArgs.some(a=>!['--roof-lod=near','--roof-lod=medium','--roof-lod=medium-colored','--roof-lod=far'].includes(a)))throw Error('Select exactly one valid roof LOD');
const lod=lodArgs[0]?.split('=')[1]||'near';
const candidates={medium:['medium','6cdceeec60c7b6b8e06ea15e5e337f2dbe9a8c8e'],'medium-colored':['medium-colored','3a9b376561f30fb56e9990200a7e1d2db7e34434'],far:['low','ffbce1e1cc0e588b197f9396dd461bc63071e8cb']};
const selected=lod==='near'?compact:read('assets/buildings/gothic/suzzallo-single-asset-roof-'+candidates[lod][0]+'.glb');
if(lod!=='near'&&blob(selected)!==candidates[lod][1])throw Error('LOD source changed');
const projectionSamples=lod==='near'?0:checkRoofProjection(compact,selected,lod==='medium-colored'?64:4);
const optimizeNative=process.argv.includes('--compact-native');
const trim=process.argv.includes('--trim-covered-deck')?trimCoveredDeck(native,compact):null;
const trimmed=trim?.out||native;
const packed=optimizeNative?compactNative(trimmed):null;
const base=packed?.out||trimmed;
const out=combine(base,selected,sites[0],entries[0]);
const nativeReport=packed?Object.fromEntries(Object.entries(packed).filter(([key])=>key!=='out')):null;
console.log({...verify(base,selected,out,sites[0],entries[0]),lod,projectionSamples,normalCount,maxAngle,saved,nativeReport,deckReport:trim?Object.fromEntries(Object.entries(trim).filter(([key])=>key!=='out')):null});
if(process.argv.includes('--write'))writeFileSync(new URL('../../../assets/buildings/gothic/'+(trim?(optimizeNative?'suzzallo-single-asset-trimmed-compact.glb':'suzzallo-single-asset-trimmed.glb'):(optimizeNative?'suzzallo-single-asset-compact.glb':'suzzallo-single-asset.glb')).replace(/\.glb$/,lod==='near'?'.glb':'-'+lod+'.glb'),import.meta.url),out);
