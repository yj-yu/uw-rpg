// Reuse the exact UW Grant Lane gutter geometry at all authored roof LODs.
// OSM contributors, ODbL 1.0. Estimated section, no reference pixels embedded.
import { bakeGutters } from '../../../assets/buildings/gothic/suzzallo-baked-gutters.mjs';
import { trimCoveredDeck } from './trim-suzzallo-covered-deck.mjs';
import { compactNative } from './compact-suzzallo-native.mjs';
import { combine, verify } from '../../../assets/buildings/gothic/suzzallo-single-asset.mjs';

function parse(b) {
  const d=new DataView(b.buffer,b.byteOffset,b.byteLength), n=d.getUint32(12,true), p=20+n;
  if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==b.length||
     d.getUint32(16,true)!==0x4e4f534a||d.getUint32(p+4,true)!==0x004e4942||p+8+d.getUint32(p,true)!==b.length)throw Error('Invalid roof GLB');
  return {j:JSON.parse(String.fromCharCode(...b.subarray(20,p))),bin:b.subarray(p+8)};
}
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
function gutter(g) {
  const p=g.j.meshes[4].primitives[1];
  if(!p||g.j.meshes[4].primitives.length!==2||g.j.materials[p.material].name!=='Estimated south roof gutters')throw Error('Missing or duplicate gutter');
  const attributes={...p.attributes,indices:p.indices};
  return {material:g.j.materials[p.material],attributes:Object.fromEntries(Object.entries(attributes).map(([k,i])=>{
    const a=g.j.accessors[i],v=g.j.bufferViews[a.bufferView];
    if(a.byteOffset||v.byteStride||v.buffer!==0||v.byteOffset+v.byteLength>g.bin.length)throw Error('Unexpected gutter accessor');
    const {bufferView,...layout}=a;
    return [k,{layout,bytes:g.bin.subarray(v.byteOffset,v.byteOffset+v.byteLength)}];
  }))};
}
export function buildSuzzalloGutterLods(native,high,stored,levels,site,entry,origin) {
  const deck=trimCoveredDeck(native,high), base=compactNative(deck.out).out;
  const reference=bakeGutters(native,deck.out,high,site,entry,origin);
  if(!equal(reference.out,stored))throw Error('High detail gutter is not reproducible');
  const expected=gutter(parse(stored));
  const results={};
  for(const name of ['medium-colored','low']) {
    const input=levels[name], old=parse(input);
    const built=bakeGutters(native,deck.out,input,site,entry,origin), next=parse(built.out);
    const actual=gutter(next);
    if(JSON.stringify(actual.material)!==JSON.stringify(expected.material))throw Error('Gutter material changed between LODs');
    for(const [key,a] of Object.entries(expected.attributes)){
      const b=actual.attributes[key];
      if(!b||JSON.stringify(a.layout)!==JSON.stringify(b.layout)||!equal(a.bytes,b.bytes))throw Error('Gutter geometry changed between LODs: '+key);
    }
    if(!old.bin.every((v,i)=>next.bin[i]===v)||JSON.stringify(old.j.nodes)!==JSON.stringify(next.j.nodes))throw Error('Original LOD geometry or placement changed');
    if(!old.j.meshes.every((m,i)=>JSON.stringify(m.primitives)===JSON.stringify(next.j.meshes[i].primitives.slice(0,m.primitives.length))))throw Error('Original LOD primitive changed');
    const combined=combine(base,built.out,site,entry), report=verify(base,built.out,combined,site,entry);
    results[name]={out:built.out,combined,report,gutterTriangles:built.triangles,gutterVertices:built.vertices,probes:built.probes,weldedEdges:built.weldedEdges};
  }
  return results;
}
