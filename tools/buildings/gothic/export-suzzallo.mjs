// Offline asset export, using the official Three.js exporter rather than a new mesh generator.
// Usage: npm install --no-save --package-lock=false three@0.160.1
//        node tools/buildings/gothic/export-suzzallo.mjs
import {indexSuzzalloArches,verifySuzzalloArchIndex} from './index-suzzallo-arches.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createSuzzallo,suzzalloPlan} from '../../../assets/buildings/gothic/suzzallo.mjs';

export function createSuzzalloAsset(T,b,detail='high'){
  const p=suzzalloPlan(b);
  if(!p)throw new Error('Expected verified OSM relation 2955450');
  const model=createSuzzallo(T,b,{detail});
  const x=p.outer.map(v=>v[0]),z=p.outer.map(v=>v[1]);
  const anchorXZ=[(Math.min(...x)+Math.max(...x))/2,(Math.min(...z)+Math.max(...z))/2];
  model.position.set(-anchorXZ[0],0,-anchorXZ[1]);
  // The exported root is local, at ground. Restore the world anchor once in the existing
  // landmark dispatch; the source footprint and collision remain owned by integration.
  Object.assign(model.userData,{anchorXZ,units:'metres',axes:'+X east, +Y up, +Z south',
    source:'OpenStreetMap relation 2955450',license:'OSM footprint: ODbL 1.0',
    reference:'docs/buildings/gothic-suzzallo.md'});
  model.updateMatrixWorld(true);
  return model;
}

export function inspectSuzzalloGLB(buffer){
  const d=new DataView(buffer);
  if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||
     d.getUint32(8,true)!==buffer.byteLength||d.getUint32(16,true)!==0x4e4f534a)
    throw new Error('Invalid GLB 2 header');
  const n=d.getUint32(12,true);
  const json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n)));
  const start=20+n;
  if(d.getUint32(start+4,true)!==0x004e4942||start+8+d.getUint32(start,true)!==buffer.byteLength)
    throw new Error('Invalid binary chunk');
  if(!json.extensionsRequired?.includes('EXT_mesh_gpu_instancing'))
    throw new Error('Missing required instancing extension');
  if(json.buffers[0].byteLength>d.getUint32(start,true))
    throw new Error('Truncated buffer');
  for(const v of json.bufferViews)
    if((v.byteOffset||0)+v.byteLength>json.buffers[v.buffer].byteLength)
      throw new Error('Buffer view out of bounds');
  let count=0,batches=0;
  for(const node of json.nodes){
    const a=node.extensions?.EXT_mesh_gpu_instancing?.attributes;
    if(!a)continue;
    const t=json.accessors[a.TRANSLATION],r=json.accessors[a.ROTATION],s=json.accessors[a.SCALE];
    if(t.type!=='VEC3'||r.type!=='VEC4'||s.type!=='VEC3'||t.count!==r.count||t.count!==s.count)
      throw new Error('Inconsistent instance transforms');
    count+=t.count;batches++;
  }
  return {json,count,batches,bytes:buffer.byteLength};
}

// CLI (Node 20+). GLTFExporter uses the browser FileReader API for its binary blobs.
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const T=await import('three');
  const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js');
  if(!globalThis.FileReader)globalThis.FileReader=class{
    readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.();},error=>{this.error=error;this.onerror?.(error);});}
  };
  const b=JSON.parse(readFileSync(new URL('./suzzallo-fixture.json',import.meta.url)));
  for(const detail of ['high','low']){
    const model=createSuzzalloAsset(T,b,detail);
    const glb=await new GLTFExporter().parseAsync(model,{binary:true,onlyVisible:true});
    const original=new Uint8Array(glb);
    const indexed=indexSuzzalloArches(original);
    if(indexed.stats.length)verifySuzzalloArchIndex(original,indexed.bytes);
    const report=inspectSuzzalloGLB(indexed.bytes.buffer);
    const expected=model.children.reduce((n,m)=>n+(m.isInstancedMesh?m.count:0),0);
    if(report.count!==expected)throw new Error('Lost instances during export');
    const url=new URL('../../../assets/buildings/gothic/suzzallo-'+detail+'.glb',import.meta.url);
    writeFileSync(url,indexed.bytes);
    console.log(detail,report.bytes,'bytes;',report.count,'instances;',report.batches,'batches');
  }
}
