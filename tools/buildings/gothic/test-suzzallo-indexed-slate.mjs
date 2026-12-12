import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {suzzalloPlan} from '../../../assets/buildings/gothic/suzzallo.mjs';
import {createSuzzalloSlate} from '../../../assets/buildings/gothic/suzzallo-slate.mjs';
const p=suzzalloPlan(JSON.parse(readFileSync(new URL('./suzzallo-fixture.json',import.meta.url))));
assert(p);
for(const [detail,tiles] of [['high',870],['low',2]]){
 const g=createSuzzalloSlate(T,p,detail,new T.MeshStandardMaterial()).geometry;
 assert.equal(g.attributes.position.count,tiles*4);
 assert.equal(g.index.count,tiles*6);
 for(let i=0;i<g.attributes.normal.count;i++)assert(g.attributes.normal.getY(i)>0.68);
 const bin=readFileSync(new URL('../../../assets/buildings/gothic/suzzallo-'+detail+'.glb',import.meta.url));
 const n=bin.readUInt32LE(12),j=JSON.parse(bin.subarray(20,20+n).toString());
 const q=j.meshes[j.nodes.find(o=>o.name==='Inset slate reading-room roof').mesh].primitives[0];
 const read=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],start=28+n+(v.byteOffset||0)+(a.byteOffset||0);return a.componentType===5123?Array.from({length:a.count},(_,k)=>bin.readUInt16LE(start+k*2)):Array.from({length:a.count*3},(_,k)=>bin.readFloatLE(start+k*4));};
 assert.deepEqual(read(q.indices),Array.from(g.index.array));
 for(const [k,name] of [['POSITION','position'],['NORMAL','normal'],['COLOR_0','color']]){
  if(!g.attributes[name])continue;
  const stored=read(q.attributes[k]),actual=g.attributes[name].array;
  assert.equal(stored.length,actual.length);
  for(let i=0;i<actual.length;i++)assert(Math.abs(stored[i]-actual[i])<1e-5);
 }
}
console.log('Suzzallo indexed slate source and GLB geometry match');
