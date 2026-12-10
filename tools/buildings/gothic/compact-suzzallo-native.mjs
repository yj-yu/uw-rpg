// Original UW native model, bounded normal/color quantization. OSM contributors, ODbL 1.0. No new imagery.
function compactNative(input){
 const d=new DataView(input.buffer,input.byteOffset,input.byteLength),n=d.getUint32(12,true),p=20+n;
 if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==input.length||d.getUint32(16,true)!==0x4e4f534a||d.getUint32(p+4,true)!==0x004e4942||p+8+d.getUint32(p,true)!==input.length)throw Error("Invalid native GLB");
 const j=JSON.parse(String.fromCharCode(...input.subarray(20,p))),bin=input.subarray(p+8);
 if(j.nodes.length!==1||j.nodes[0].name!=="Suzzallo Library"||j.meshes.length!==1||j.meshes[0].primitives.length!==14||j.buffers.length!==1||j.buffers[0].byteLength!==bin.length||j.extensionsRequired||j.extensionsUsed)throw Error("Unexpected native model");
 const targets=new Map();
 for(const pr of j.meshes[0].primitives)for(const attr of ["NORMAL","COLOR_0"]){
  const ac=j.accessors[pr.attributes[attr]],v=j.bufferViews[ac.bufferView];
  if(ac.componentType!==5126||ac.type!=="VEC3"||ac.byteOffset||ac.normalized||v.byteStride||v.byteLength!==ac.count*12||targets.has(ac.bufferView)||j.accessors.filter(a=>a.bufferView===ac.bufferView).length!==1)throw Error("Unexpected attribute layout");
  targets.set(ac.bufferView,{ac,attr});
 }
 let offset=0,normalCount=0,colorCount=0,maxAngle=0,maxColorError=0;const chunks=[];
 for(let i=0;i<j.bufferViews.length;i++){
  const v=j.bufferViews[i],start=v.byteOffset||0;if(v.buffer!==0||start+v.byteLength>bin.length)throw Error("Invalid view");
  const raw=bin.subarray(start,start+v.byteLength),t=targets.get(i);let bytes=raw;
  if(t){const {ac,attr}=t,normal=attr==="NORMAL";bytes=new Uint8Array(ac.count*4);const a=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),b=new DataView(bytes.buffer);
   for(let k=0;k<ac.count;k++){
    const orig=[0,1,2].map(c=>a.getFloat32(k*12+c*4,true));
    if(orig.some(x=>!Number.isFinite(x)||x<(normal?-1.00001:0)||x>1.00001))throw Error("Attribute out of range");
    const q=orig.map(x=>Math.round(Math.max(normal?-1:0,Math.min(1,x))*(normal?127:255)));
    q.forEach((x,c)=>normal?b.setInt8(k*4+c,x):b.setUint8(k*4+c,x));
    if(normal){const den=Math.hypot(...orig)*Math.hypot(...q);if(!den||Math.abs(Math.hypot(...orig)-1)>0.001)throw Error("Invalid native normal");
     const angle=Math.acos(Math.max(-1,Math.min(1,orig.reduce((s,x,c)=>s+x*q[c],0)/den)))*180/Math.PI;if(angle>0.65)throw Error("Normal angle budget exceeded");maxAngle=Math.max(maxAngle,angle);normalCount++;
    }else{const err=Math.max(...orig.map((x,c)=>Math.abs(x-q[c]/255)));if(err>0.002)throw Error("Color budget exceeded");maxColorError=Math.max(maxColorError,err);colorCount++;}
   }
   ac.componentType=normal?5120:5121;ac.normalized=true;delete ac.min;delete ac.max;v.byteStride=4;
  }
  v.byteOffset=offset;v.byteLength=bytes.length;chunks.push({offset,bytes});offset=(offset+bytes.length+3)&~3;
 }
 const packed=new Uint8Array(offset);for(const c of chunks)packed.set(c.bytes,c.offset);
 j.buffers[0].byteLength=packed.length;j.extensionsUsed=["KHR_mesh_quantization"];j.extensionsRequired=["KHR_mesh_quantization"];
 const s=JSON.stringify(j);if([...s].some(c=>c.charCodeAt(0)>127))throw Error("Non ASCII metadata");
 const size=(s.length+3)&~3,out=new Uint8Array(28+size+packed.length),o=new DataView(out.buffer);
 for(const [i,v] of [[0,0x46546c67],[4,2],[8,out.length],[12,size],[16,0x4e4f534a],[20+size,packed.length],[24+size,0x004e4942]])o.setUint32(i,v,true);
 out.fill(32,20,20+size);for(let i=0;i<s.length;i++)out[20+i]=s.charCodeAt(i);out.set(packed,28+size);
 // Independent byte comparison of all untouched views, including position and triangle indices.
 let unchangedViews=0;for(let i=0;i<j.bufferViews.length;i++)if(!targets.has(i)){const c=chunks[i],v=j.bufferViews[i];if(c.bytes.length!==v.byteLength||!c.bytes.every((x,k)=>x===out[28+size+v.byteOffset+k]))throw Error("Untouched view changed");unchangedViews++;}
 return {out,normalCount,colorCount,maxAngle,maxColorError,unchangedViews,saved:input.length-out.length};
}
export {compactNative};
