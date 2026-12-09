import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planCampusSuzzalloRoof,planSuzzalloGutterMesh,fitSuzzalloGutterSupport} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';
const read=path=>readFileSync(new URL('../../../'+path,import.meta.url));
const sites=JSON.parse(read('data/landmark-sites.json')),world=JSON.parse(read('data/world.json'));
const bytes=read('assets/buildings/campus/suzzallo-library.glb');
let count=0;const check=(value,msg)=>{count++;assert.ok(value,msg);};
const decodeText=bytes=>new TextDecoder().decode(bytes);
function test(){
const site=sites.buildings.find(b=>b.id==='relation/2955450');
const [lon,lat]=world.origin;
const rings=site.rings.map(r=>r.map(([x,z])=>[(x-lon)*111320*Math.cos(lat*Math.PI/180),(lat-z)*110574]));
const plan=planCampusSuzzalloRoof({id:site.id,name:site.tags.name,source:'landmark',glbFile:'suzzallo-library.glb',footprint:rings[0],holes:rings.slice(1)});
check(plan,'stored OSM footprint');
const data=planSuzzalloGutterMesh(plan);check(data,'planned gutter');
const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
check(dv.getUint32(0,true)===0x46546c67&&dv.getUint32(4,true)===2,'GLB header');
const len=dv.getUint32(12,true),j=JSON.parse(decodeText(bytes.subarray(20,20+len))),bin=28+len;
const n=j.nodes[j.scenes[j.scene??0].nodes[0]],q=n.rotation,scale=n.scale;
check(j.scenes[j.scene??0].nodes.length===1&&q[0]===0&&q[2]===0&&!n.translation&&!n.children,'expected fitted asset transform');
const cos=1-2*q[1]*q[1],sin=2*q[1]*q[3],center=[-52.057917,-95.2208];
const read=i=>{
  const a=j.accessors[i],v=j.bufferViews[a.bufferView],size=a.type==='VEC3'?3:1,ct=a.componentType,step=ct===5123?2:4;
  check([5123,5125,5126].includes(ct)&&!a.sparse&&!a.normalized&&v.buffer===0,'supported actual accessor');
  const off=bin+(v.byteOffset||0)+(a.byteOffset||0),stride=v.byteStride||step*size;
  return {count:a.count,get:(idx,c=0)=>ct===5126?dv.getFloat32(off+idx*stride+c*step,true):ct===5123?dv.getUint16(off+idx*stride+c*step,true):dv.getUint32(off+idx*stride+c*step,true)};
};
const hits=data.probes.map(()=>({y:-Infinity,m:null}));let triangles=0;
for(const prim of j.meshes[n.mesh].primitives){
  check((prim.mode??4)===4,'triangle primitive');
  const pos=read(prim.attributes.POSITION),idx=read(prim.indices);
  const pts=Array.from({length:pos.count},(_,i)=>{
    const x=pos.get(i,0)*scale[0],y=pos.get(i,1)*scale[1],z=pos.get(i,2)*scale[2];
    return [cos*x+sin*z+center[0],y,-sin*x+cos*z+center[1]];
  });
  for(let i=0;i<idx.count;i+=3){
    triangles++;
    const [a,b,c]=[0,1,2].map(k=>pts[idx.get(i+k)]);
    const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],det=ux*vz-uz*vx;
    // Negative XZ determinant is an upward-facing triangle in glTF Y-up.
    if(det>=-1e-10)continue;
    for(let k=0;k<hits.length;k++){
      const [x,z]=data.probes[k],dx=x-a[0],dz=z-a[2],u=(dx*vz-dz*vx)/det,v=(ux*dz-uz*dx)/det;
      if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8){
        const y=a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);
        if(y>hits[k].y)hits[k]={y,m:j.materials[prim.material].name};
      }
    }
  }
}
for(const h of hits)check(h.m==='Later wings muted roof'&&Math.abs(h.y-20.4)<.0001,'actual native roof probe');
const checkFit=heights=>{
  const fit=fitSuzzalloGutterSupport(data,heights);check(fit,'valid support');
  for(let side=0;side<2;side++){
    const start=side*168,end=start+168,base=Math.min(...Array.from(fit.positions.slice(start,end)).filter((v,i)=>i%3===1));
    const h=heights.slice(side*15,(side+1)*15);
    check(Math.abs(base-Math.max(...h)-.002)<.000003,'2 mm minimum clearance');
    check(base-Math.min(...h)<=.006003,'bounded maximum clearance');
    for(let i=start;i<end;i++){
      if(i%3===1)check(Math.abs(fit.positions[i]-data.positions[i]-fit.offsets[side])<.000003,'rigid section');
      else check(fit.positions[i]===data.positions[i],'unchanged footprint coordinate');
    }
  }
  return fit;
};
const actual=checkFit(hits.map(h=>h.y));
const shifted=checkFit([...Array(15).fill(20.423),...Array(15).fill(20.378)]);
check(shifted.offsets[0]>.02&&shifted.offsets[1]<-.02,'independent channel placement');
checkFit([20.4,20.404,...Array(28).fill(20.401)]);
// Outer/inner edge and centre probes must all contribute to the support fit.
for(const k of [0,1,2,12,13,14,15,16,17,27,28,29]){
  const h=Array(30).fill(20.4);h[k]=20.405;
  check(fitSuzzalloGutterSupport(data,h)===null,'raised perimeter or centre rejected');
}
for(const bad of [[20.4],[NaN,...Array(29).fill(20.4)],[Infinity,...Array(29).fill(20.4)],[20.426,...Array(29).fill(20.4)],[20.405,...Array(29).fill(20.4)]])
  check(fitSuzzalloGutterSupport(data,bad)===null,'invalid support rejected');
check(Math.min(...Array.from(data.positions).filter((_,i)=>i%3===1))>20.401,'input plan unchanged');
return {triangles,probes:hits.length,height:hits[0].y,offsets:actual.offsets,shifted:shifted.offsets};
}
console.log('Native GLB upward-triangle support and fitted gutter clearance:',test(),count+' checks');
