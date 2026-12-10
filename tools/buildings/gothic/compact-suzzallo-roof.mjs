// Original UW roof geometry; loss-controlled KHR_mesh_quantization normal packing. OSM contributors, ODbL 1.0.
function compactRoof(input){
 const fail=msg=>{throw Error(msg)};
 const d=new DataView(input.buffer,input.byteOffset,input.byteLength);
 if(input.length<28||d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==input.length)fail("Invalid GLB");
 const n=d.getUint32(12,true),p=20+n;
 if(p+8>input.length||d.getUint32(16,true)!==0x4e4f534a||d.getUint32(p+4,true)!==0x004e4942||p+8+d.getUint32(p,true)!==input.length)fail("Invalid chunks");
 const j=JSON.parse(String.fromCharCode(...input.subarray(20,p))),bin=input.subarray(p+8);
 if(j.buffers.length!==1||j.buffers[0].byteLength!==bin.length||!j.extensionsRequired?.includes("KHR_mesh_quantization"))fail("Unexpected roof format");
 const normalIds=new Set(j.meshes.flatMap(m=>m.primitives.map(pr=>pr.attributes.NORMAL)));
 const normalViews=new Map();for(const id of normalIds){const ac=j.accessors[id],v=j.bufferViews[ac.bufferView];if(ac.componentType!==5122||ac.type!=="VEC3"||ac.normalized!==true||ac.byteOffset||v.byteStride!==8||v.byteLength!==ac.count*8||normalViews.has(ac.bufferView)||j.accessors.filter(a=>a.bufferView===ac.bufferView).length!==1)fail("Unexpected normal layout");normalViews.set(ac.bufferView,ac);}
 let offset=0,normalCount=0,maxAngle=0;const chunks=[];
 for(let i=0;i<j.bufferViews.length;i++){const v=j.bufferViews[i],start=v.byteOffset||0;if(v.buffer!==0||start+v.byteLength>bin.length)fail("View outside buffer");const raw=bin.subarray(start,start+v.byteLength);let next=raw;const ac=normalViews.get(i);
 if(ac){next=new Uint8Array(ac.count*4);const from=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),to=new DataView(next.buffer);for(let k=0;k<ac.count;k++){const a=[0,1,2].map(c=>Math.max(-1,from.getInt16(k*8+c*2,true)/32767));const q=a.map(x=>Math.round(x*127));q.forEach((x,c)=>to.setInt8(k*4+c,x));const den=Math.hypot(...a)*Math.hypot(...q);if(!den)fail("Zero normal");const angle=Math.acos(Math.max(-1,Math.min(1,a.reduce((s,x,c)=>s+x*q[c],0)/den)))*180/Math.PI;if(angle>0.6)fail("Normal angular error too high");maxAngle=Math.max(maxAngle,angle);normalCount++;}ac.componentType=5120;delete ac.min;delete ac.max;v.byteStride=4;}
 v.byteOffset=offset;v.byteLength=next.length;chunks.push({offset,next});offset=(offset+next.length+3)&~3;
 }
 const packed=new Uint8Array(offset);for(const c of chunks)packed.set(c.next,c.offset);j.buffers[0].byteLength=packed.length;
 const s=JSON.stringify(j);if([...s].some(c=>c.charCodeAt(0)>127))fail("Unexpected metadata");const size=(s.length+3)&~3,out=new Uint8Array(28+size+packed.length),o=new DataView(out.buffer);for(const [i,v] of [[0,0x46546c67],[4,2],[8,out.length],[12,size],[16,0x4e4f534a],[20+size,packed.length],[24+size,0x004e4942]])o.setUint32(i,v,true);out.fill(32,20,20+size);for(let i=0;i<s.length;i++)out[20+i]=s.charCodeAt(i);out.set(packed,28+size);return {out,normalCount,maxAngle,saved:input.length-out.length};
}
export {compactRoof};
