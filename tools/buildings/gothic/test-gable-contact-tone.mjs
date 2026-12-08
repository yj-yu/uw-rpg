import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gableContactTone} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';

const roof={eave:20.38,ridge:24.7};
let checks=0;
const check=(v,msg)=>{checks++;assert(v,msg);};
const close=(a,b)=>Math.abs(a-b)<2e-6;
function readGable(detail){
  const bytes=readFileSync(new URL('../../../assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb',import.meta.url));
  const size=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,20+size));
  const bin=20+size+8;
  const p=json.meshes.flatMap(m=>m.primitives).find(p=>json.materials[p.material].name==='South wing brick gables');
  check(!!p,'gable primitive');
  const a=json.accessors[p.attributes.POSITION],v=json.bufferViews[a.bufferView];
  check(a.componentType===5126&&a.type==='VEC3','float metric position');
  const stride=v.byteStride??12,offset=bin+(v.byteOffset??0)+(a.byteOffset??0);
  return Array.from({length:a.count},(_,i)=>bytes.readFloatLE(offset+i*stride+4));
}
for(const detail of ['high','low']){
  const ys=readGable(detail);
  check(ys.length>0,'actual vertices');
  for(const y of ys){
    check(y>=roof.eave-1e-4&&y<=roof.ridge+1e-4,'height inside mapped roof envelope');
    const c=gableContactTone(y,roof);
    check(c.every(v=>Number.isFinite(v)&&v>=.87&&v<=1),'bounded linear RGB');
  }
  check(close(Math.min(...ys),roof.eave)&&close(Math.max(...ys),roof.ridge),'both LODs span same height');
  console.log(detail,ys.length,'packed gable vertices');
}
for(let i=0;i<=100;i++){
  const t=i/100, y=roof.eave+(roof.ridge-roof.eave)*t;
  const c=gableContactTone(y,roof),a=gableContactTone(roof.eave,roof),b=gableContactTone(roof.ridge,roof);
  check(c.every((v,k)=>close(v,(1-t)*a[k]+t*b[k])),'linear interpolation across both tessellations');
}
check(gableContactTone(roof.eave-1,roof).every((v,i)=>v===gableContactTone(roof.eave,roof)[i]),'lower clamp');
check(gableContactTone(roof.ridge+1,roof).every((v,i)=>v===1),'upper clamp');
console.log(checks,'checks');
