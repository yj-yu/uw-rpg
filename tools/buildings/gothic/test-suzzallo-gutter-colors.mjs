import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planCampusSuzzalloRoof,planSuzzalloGutterMesh,fitSuzzalloGutterSupport,compactSuzzalloGutterMesh,gutterChannelColors} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';
const read=path=>JSON.parse(readFileSync(new URL('../../../'+path,import.meta.url),'utf8'));
const site=read('data/landmark-sites.json').buildings.find(b=>b.id==='relation/2955450');
function test(){
const [lon,lat]=read('data/world.json').origin;
const rings=site.rings.map(r=>r.map(([x,z])=>[(x-lon)*111320*Math.cos(lat*Math.PI/180),(lat-z)*110574]));
const plan=planCampusSuzzalloRoof({id:site.id,name:site.tags.name,source:'landmark',glbFile:'suzzallo-library.glb',footprint:rings[0],holes:rings.slice(1)});
assert(plan);
const data=planSuzzalloGutterMesh(plan,[-52.057917,-95.2208]);assert(data);
const fit=fitSuzzalloGutterSupport(data,Array(30).fill(20.4));assert(fit);
const shifted=fitSuzzalloGutterSupport(data,[...Array(15).fill(20.423),...Array(15).fill(20.378)]);assert(shifted);
const mesh=compactSuzzalloGutterMesh(data,fit.positions),shiftedMesh=compactSuzzalloGutterMesh(data,shifted.positions);assert(mesh&&shiftedMesh);
const colors=gutterChannelColors(mesh),shiftedColors=gutterChannelColors(shiftedMesh);
assert(colors instanceof Uint8Array);assert(colors.length===288);assert(colors.every((v,i)=>v===shiftedColors[i]));
assert(mesh.indices.length===168);assert(mesh.positions.length===288);
for(let side=0;side<2;side++){
  const vertices=new Set(mesh.indices.subarray(side*84,(side+1)*84));
  const bottom=Math.min(...Array.from(vertices,i=>mesh.positions[i*3+1]));
  const top=Math.max(...Array.from(vertices,i=>mesh.positions[i*3+1]));
  for(const i of vertices){
    const v=colors[i*3];assert(v>=214&&v<=255);assert(v===colors[i*3+1]&&v===colors[i*3+2]);
    if(mesh.positions[i*3+1]===bottom)assert(v===214);
    if(mesh.positions[i*3+1]===top)assert(v===255);
  }
}
assert(gutterChannelColors({...mesh,indices:new Uint16Array(168)})===null);
assert(gutterChannelColors({...mesh,normals:new Float32Array(288)})===null);
assert(gutterChannelColors({...mesh,positions:Float32Array.from(mesh.positions,(v,i)=>i%3===1?v*2:v)})===null);
return {vertices:mesh.positions.length/3,triangles:mesh.indices.length/3,colorBytes:colors.byteLength,range:[Math.min(...colors),Math.max(...colors)]};
}
console.log('Estimated gutter contact tone, invariant support shifts and RGB8 budget:',test());
