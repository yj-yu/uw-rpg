import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {eaveContactShade,planCampusSuzzalloRoof} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';
const read=p=>readFileSync(new URL('../../../'+p,import.meta.url));
const site=JSON.parse(read('data/landmark-sites.json')).buildings.find(b=>b.id==='relation/2955450');
const [lon,lat]=JSON.parse(read('data/world.json')).origin;
const rings=site.rings.map(r=>r.map(([x,z])=>[(x-lon)*111320*Math.cos(lat*Math.PI/180),(lat-z)*110574]));
const plan=planCampusSuzzalloRoof({id:site.id,name:site.tags.name,source:'landmark',glbFile:'suzzallo-library.glb',footprint:rings[0],holes:rings.slice(1)});
assert(plan);
const [ax,az]=plan.at(0,0),[cx,cz]=plan.at(0,-1),{roof}=plan;
let checks=0;
const check=(value,message)=>{checks++;assert(value,message);};
const streams=[];
for(const detail of ['high','low']){
  const b=read('assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb'),n=b.readUInt32LE(12);
  const j=JSON.parse(b.subarray(20,20+n).toString('utf8')),base=28+n;
  const p=j.meshes.find(m=>m.name==='South wing slate eave edging').primitives[0];
  const a=j.accessors[p.attributes.POSITION],bv=j.bufferViews[a.bufferView];
  const nv=j.accessors[p.attributes.NORMAL],nb=j.bufferViews[nv.bufferView];
  check(p.attributes.COLOR_0===undefined,'canonical GLB has no runtime color');
  const colors=[],seen=new Map();let top=0,bottom=0;
  for(let i=0;i<a.count;i++){
    const off=base+(bv.byteOffset??0)+(a.byteOffset??0)+i*(bv.byteStride??12);
    const [x,y,z]=[0,4,8].map(k=>b.readFloatLE(off+k));
    const d=(x-52.057917-ax)*(cx-ax)+(z-95.2208-az)*(cz-az);
    const c=Math.round(255*eaveContactShade(d,y,roof));colors.push(c);
    check(c===209||c===255,'baked corner is contact or top');
    const noff=base+(nb.byteOffset??0)+(nv.byteOffset??0)+i*(nb.byteStride??6);
    if(b.readInt16LE(noff+2)/32767>.5)check(c===255,'unmodified top face');
    const key=[x,y,z].join(',');
    if(seen.has(key))check(seen.get(key)===c,'hard-edge duplicate tint');
    else seen.set(key,c);
    if(c===255)top++;else bottom++;
  }
  check(top>0&&bottom>0,'both contact and top present');
  streams.push(colors);
  console.log(detail,{vertices:a.count,top,bottom});
}
check(JSON.stringify(streams[0])===JSON.stringify(streams[1]),'same LOD color stream');
for(let i=0;i<=160;i++){
  const d=roof.near+i/1000,pitch=2*(roof.ridge-roof.eave)/(roof.far-roof.near);
  const base=roof.eave+pitch*(d-roof.near),lip=.025-.017*i/160;
  check(eaveContactShade(d,base,roof)===209/255,'contact');
  check(eaveContactShade(d,base+lip,roof)===1,'upper lip');
  const mid=eaveContactShade(d,base+lip/2,roof);
  check(mid>209/255&&mid<1,'interpolated return');
  check(mid===eaveContactShade(roof.far-(d-roof.near),base+lip/2,roof),'mirror');
}
console.log({checks});
