// Original metric cast-stone component for Suzzallo's 1935 south elevation.
// Seven pinnacles are documented; the dimensions here are estimates.
// No world placement, scene registration, or collision is performed here.
// Estimated recessed cap joint in high LOD only; do not infer surveyed masonry dimensions.
const profiles={
  high:[[0,.42],[.12,.42],[.18,.36],[.22,.36],[.29,.31],[.36,.31],[1.12,.27],[1.19,.32],[1.26,.32],[1.32,.24],[1.323,.226],[1.333,.222],[1.337,.233625],[1.80,.06]],
  // Retuned estimated far collar to balance the two profile errors at 0.18/0.22 m.
  low:[[0,.42],[.12,.42],[.196,.36],[.29,.31],[1.12,.27],[1.19,.32],[1.26,.32],[1.32,.24],[1.80,.06]]
};
export const PINNACLE_SITE='relation/2955450';
export const DOCUMENTED_PINNACLE_COUNT=7;
export function makePinnacle(detail='high'){
  const profile=profiles[detail];if(!profile)throw new RangeError('Unknown pinnacle detail');
  const positions=[],normals=[],indices=[],weld=new Map();
  const ring=([y,r])=>{const c=r*.78;return [[r,y,c],[c,y,r],[-c,y,r],[-r,y,c],[-r,y,-c],[-c,y,-r],[c,y,-r],[r,y,-c]];};
  const rings=profile.map(ring);
  function face(points,out){
    const [a,b,c]=points,u=b.map((v,k)=>v-a[k]),v=c.map((v,k)=>v-a[k]);
    let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    if(n.reduce((s,x,k)=>s+x*out[k],0)<0){points=[...points].reverse();n=n.map(x=>-x);}
    const length=Math.hypot(...n);if(!(length>1e-8))throw Error('Degenerate face');
    n=n.map(x=>Math.round(x/length*1e9)/1e9);
    const ids=points.map(p=>{
      const key=[...p,...n].join(',');let i=weld.get(key);
      if(i===undefined){i=positions.length/3;weld.set(key,i);positions.push(...p);normals.push(...n);}
      return i;
    });
    for(let i=1;i<ids.length-1;i++)indices.push(ids[0],ids[i],ids[i+1]);
  }
  for(let k=0;k<rings.length-1;k++)for(let i=0;i<8;i++){
    const j=(i+1)%8,a=rings[k][i],b=rings[k][j];
    face([a,b,rings[k+1][j],rings[k+1][i]],[a[0]+b[0],0,a[2]+b[2]]);
  }
  for(let i=0;i<8;i++){
    const j=(i+1)%8,a=rings.at(-1)[i],b=rings.at(-1)[j];
    face([a,b,[0,1.90,0]],[a[0]+b[0],0,a[2]+b[2]]);
    face([[0,0,0],rings[0][i],rings[0][j]],[0,-1,0]);
  }
  const p=Float32Array.from(positions);
  // High-only neutral linear-light vertex tint makes the estimated cap seam readable
  // without another material, texture, draw call or geometry change.
  const colors=detail==='high'?new Uint8Array(p.length/3*4):null;
  if(colors)for(let k=0;k<p.length/3;k++){
    const y=p[k*3+1];
    const shade=Math.abs(y-1.333)<1e-6?196:Math.abs(y-1.323)<1e-6?224:255;
    colors.set([shade,shade,shade,255],k*4);
  }
  return {positions:p,normals:Float32Array.from(normals),indices:Uint16Array.from(indices),colors,colorNormalized:colors!==null};
}
// Portable GLB writer; no third-party runtime or Blender dependency.
// Y up, meters, one material, one indexed primitive, no texture.
export function encodePinnacleGLB(detail='high'){
  const {positions:p,normals:n,indices:i,colors}=makePinnacle(detail);
  const pad=x=>(x+3)&~3,colorOffset=p.byteLength+n.byteLength+pad(i.byteLength);
  const nb=colorOffset+(colors?.byteLength||0);
  const bin=new Uint8Array(nb),dv=new DataView(bin.buffer);
  for(let k=0;k<p.length;k++){dv.setFloat32(k*4,p[k],true);dv.setFloat32(p.byteLength+k*4,n[k],true);}
  for(let k=0;k<i.length;k++)dv.setUint16(p.byteLength+n.byteLength+k*2,i[k],true);
  if(colors)bin.set(colors,colorOffset);
  const min=[0,1,2].map(a=>Math.min(...p.filter((_,k)=>k%3===a)));
  const max=[0,1,2].map(a=>Math.max(...p.filter((_,k)=>k%3===a)));
  const json={asset:{version:'2.0',generator:'UW RPG gothic metric component'},
    scene:0,scenes:[{nodes:[0]}],nodes:[{name:'Estimated 1935 cast stone pinnacle',mesh:0}],
    meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1},indices:2,material:0,mode:4}]}],
    materials:[{name:'Pale cast stone',pbrMetallicRoughness:{baseColorFactor:[.61,.55,.46,1],metallicFactor:0,roughnessFactor:.8}}],
    buffers:[{byteLength:nb}],bufferViews:[
      {buffer:0,byteOffset:0,byteLength:p.byteLength,target:34962},
      {buffer:0,byteOffset:p.byteLength,byteLength:n.byteLength,target:34962},
      {buffer:0,byteOffset:p.byteLength+n.byteLength,byteLength:i.byteLength,target:34963}],
    accessors:[{bufferView:0,componentType:5126,count:p.length/3,type:'VEC3',min,max},
      {bufferView:1,componentType:5126,count:n.length/3,type:'VEC3'},
      {bufferView:2,componentType:5123,count:i.length,type:'SCALAR'}],
    extras:{site:PINNACLE_SITE,documentedCount:DOCUMENTED_PINNACLE_COUNT,estimatedDimensions:true,placementVerified:false,detail}};
  if(colors){
    json.bufferViews.push({buffer:0,byteOffset:colorOffset,byteLength:colors.byteLength,target:34962});
    json.accessors.push({bufferView:3,componentType:5121,normalized:true,count:p.length/3,type:'VEC4'});
    json.meshes[0].primitives[0].attributes.COLOR_0=3;
  }
  const raw=JSON.stringify(json),jl=pad(raw.length),out=new Uint8Array(28+jl+nb),h=new DataView(out.buffer);
  h.setUint32(0,0x46546c67,true);h.setUint32(4,2,true);h.setUint32(8,out.length,true);
  h.setUint32(12,jl,true);h.setUint32(16,0x4e4f534a,true);
  out.fill(32,20,20+jl);for(let k=0;k<raw.length;k++)out[20+k]=raw.charCodeAt(k);
  h.setUint32(20+jl,nb,true);h.setUint32(24+jl,0x004e4942,true);out.set(bin,28+jl);
  return out;
}
