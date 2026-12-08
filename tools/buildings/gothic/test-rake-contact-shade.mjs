import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planCampusSuzzalloRoof,rakeBandContactShade} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';
const read=p=>readFileSync(new URL('../../../'+p,import.meta.url));
const site=JSON.parse(read('data/landmark-sites.json')).buildings.find(b=>b.id==='relation/2955450');
const [lon,lat]=JSON.parse(read('data/world.json')).origin;
const rings=site.rings.map(r=>r.map(([x,z])=>[(x-lon)*111320*Math.cos(lat*Math.PI/180),(lat-z)*110574]));
const plan=planCampusSuzzalloRoof({id:site.id,name:site.tags.name,source:'landmark',glbFile:'suzzallo-library.glb',footprint:rings[0],holes:rings.slice(1)});
assert(plan);
const [ax,az]=plan.at(0,0),[bx,bz]=plan.at(1,0),{roof}=plan;
const streams=[];
for(const detail of ['high','low']){
  const b=read('assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb'),n=b.readUInt32LE(12);
  const j=JSON.parse(b.subarray(20,20+n).toString('utf8')),base=28+n;
  const p=j.meshes.find(m=>m.name==='South wing stone rake bands').primitives[0];
  const a=j.accessors[p.attributes.POSITION],bv=j.bufferViews[a.bufferView];
  assert.equal(p.attributes.COLOR_0,undefined,'canonical export stays untextured');
  const colors=[],seen=new Map();let inner=0,outer=0;
  for(let i=0;i<a.count;i++){
    const off=base+(bv.byteOffset??0)+(a.byteOffset??0)+i*(bv.byteStride??12);
    const [x,y,z]=[0,4,8].map(k=>b.readFloatLE(off+k));
    const t=(x-52.057917-ax)*(bx-ax)+(z-95.2208-az)*(bz-az)-roof.start;
    const shade=rakeBandContactShade(t,roof);
    assert(shade>=.84&&shade<=1);
    if(shade<.841)inner++;else if(shade>.999)outer++;
    const key=[x,y,z].join(',');
    if(seen.has(key))assert.equal(seen.get(key),shade);
    seen.set(key,shade);colors.push(shade);
  }
  assert.equal(inner,24);assert.equal(outer,36);
  streams.push(colors);
}
assert.deepEqual(streams[0],streams[1]);
for(let i=0;i<=18;i++){
  const d=i/1000;
  assert(Math.abs(rakeBandContactShade(-d,roof)-rakeBandContactShade(roof.end-roof.start+d,roof))<1e-10);
  if(i>0)assert(rakeBandContactShade(-d,roof)>rakeBandContactShade(-(i-1)/1000,roof));
}
console.log('Stone return contact shade: both canonical GLBs, mirrored metric ramp and LOD parity passed');
