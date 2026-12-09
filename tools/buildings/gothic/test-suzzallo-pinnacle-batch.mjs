import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planPinnacleBatch,makePinnacleBatch} from '../../../assets/buildings/gothic/suzzallo-pinnacle-batch.mjs';
function runTests(site,planPinnacleBatch,makePinnacleBatch,assert){
  const origin=[-122.308,47.655],sx=111320*Math.cos(origin[1]*Math.PI/180),sz=110574;
  const project=([x,z])=>[(x-origin[0])*sx,-(z-origin[1])*sz],unproject=([x,z])=>[origin[0]+x/sx,origin[1]-z/sz];
  const rings=site.rings.map(r=>r.map(project));
  const entry={id:site.id,name:'Suzzallo Library',glbFile:'suzzallo-library.glb',source:'landmark',hasPinnacleBatch:false,footprint:rings[0],holes:[rings[1]]};
  const [a,b]=[[-122.3081596,47.655521],[-122.3086424,47.6553669]].map(project);
  const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
  // Synthetic anchors, never production coordinates or surveyed pier heights.
  const anchors=Array.from({length:7},(_,i)=>{const t=(i+1)/8;return {grid:40+i,status:'verified',evidenceId:'TEST-ONLY',lonLat:unproject([a[0]+dx*t-2*dz/L,a[1]+dz*t+2*dx/L]),y:20.4,yaw:.35};});
  let probes=0;
  const support=()=>{probes++;return {id:site.id,source:'native-landmark',y:20.4};};
  const p=planPinnacleBatch(entry,site,origin,anchors,support);
  assert(p?.length===7,'valid fixture');
  assert(probes===63,'nine samples each');
  for(const detail of ['high','low']){
    const batch=makePinnacleBatch(entry,site,origin,anchors,support,detail);
    assert(batch?.count===7,'instance count');assert(batch.matrices.length===112,'matrix buffer');
    assert(batch.geometry.indices.length/3===(detail==='high'?224:144),'shared geometry');
    const {positions,colors,colorNormalized}=batch.geometry;
    if(detail==='high'){
      assert(colors instanceof Uint8Array&&colorNormalized===true,'normalized RGBA survives instancing');
      assert(colors.length===positions.length/3*4,'one RGBA per vertex');
      for(let k=0;k<positions.length/3;k++){
        const y=positions[k*3+1],shade=Math.abs(y-1.333)<1e-6?196:Math.abs(y-1.323)<1e-6?224:255;
        assert(colors[k*4]===shade&&colors[k*4+1]===shade&&colors[k*4+2]===shade&&colors[k*4+3]===255,'authored cap seam color');
      }
    }else assert(colors===null&&colorNormalized===false,'far LOD has no vertex tint');
    for(let i=0;i<7;i++){
      const m=batch.matrices.slice(i*16,i*16+16);
      assert(Math.abs(m[12]-p[i].x)<1e-5&&Math.abs(m[13]-p[i].y)<1e-5&&Math.abs(m[14]-p[i].z)<1e-5,'position');
      assert(Math.abs(m[0]*m[10]-m[2]*m[8]-1)<1e-6,'rotation determinant');
    }
  }
  const reject=(e=entry,a=anchors,s=support)=>assert(planPinnacleBatch(e,site,origin,a,s)===null,'unsafe placement rejected');
  reject({...entry,hasPinnacleBatch:true});reject({...entry,id:'222831554'});reject({...entry,holes:[]});
  reject({...entry,footprint:entry.footprint.map((p,i)=>i===3?[p[0]+.1,p[1]]:p)});
  reject(entry,anchors.slice(0,6));reject(entry,anchors.map((a,i)=>i===0?{...a,status:'estimated'}:a));
  reject(entry,anchors.map((a,i)=>i===1?{...a,grid:40}:a));reject(entry,anchors.map((a,i)=>i===1?{...a,lonLat:anchors[0].lonLat}:a));
  reject(entry,anchors.map((a,i)=>i===0?{...a,lonLat:site.rings[0][10]}:a));
  reject(entry,anchors,()=>({id:'222831554',source:'native-landmark',y:20.4}));
  reject(entry,anchors,()=>({id:site.id,source:'native-landmark',y:20.43}));reject(entry,anchors,()=>null);
  reject(entry,anchors.map((a,i)=>i===0?{...a,yaw:NaN}:a));
  reject(entry,anchors.map((a,i)=>i===1?{...a,grid:42}:i===2?{...a,grid:41}:a));
  assert(planPinnacleBatch({...entry,footprint:[...rings[0]].reverse(),holes:[[...rings[1]].reverse()]},site,origin,anchors,support)?.length===7,'reversed rings');
}
const site=JSON.parse(readFileSync(new URL('../../../data/landmark-sites.json',import.meta.url))).buildings.find(b=>b.id==='relation/2955450');
runTests(site,planPinnacleBatch,makePinnacleBatch,(ok,label)=>assert.ok(ok,label));
console.log('Suzzallo instance batch checks passed');
