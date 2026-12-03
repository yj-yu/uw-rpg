// Minimal glTF 2.0 binary writer for the two original, untextured roof meshes.
// Uses a model-local metric datum, with +Y up and the existing building bearing.
// The roof-only asset is NOT a standalone building and must never be registered separately.
export function encodeCampusRoofGlb(root){
  const j={asset:{version:'2.0',generator:'UW Gothic roof exporter'},scene:0,scenes:[{nodes:[0]}],
    nodes:[{name:root.name,children:[]}],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[{byteLength:0}]};
  const chunks=[];let offset=0;
  const append=(values,component,type,target)=>{
    const size=component===5123?2:4, bytes=new Uint8Array(values.length*size),view=new DataView(bytes.buffer);
    for(let i=0;i<values.length;i++){
      if(!Number.isFinite(values[i]))throw Error('Non-finite roof attribute');
      if(component===5123){if(values[i]<0||values[i]>65535||!Number.isInteger(values[i]))throw Error('Invalid roof index');view.setUint16(i*size,values[i],true);}
      else view.setFloat32(i*size,values[i],true);
    }
    const pad=(4-bytes.length%4)%4,idx=j.bufferViews.length;
    j.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length,target});
    chunks.push(bytes,new Uint8Array(pad));offset+=bytes.length+pad;
    const count=type==='VEC3'?values.length/3:values.length,acc={bufferView:idx,componentType:component,count,type};
    if(type==='VEC3'&&target===34962){
      acc.min=[Infinity,Infinity,Infinity];acc.max=[-Infinity,-Infinity,-Infinity];
      for(let i=0;i<values.length;i++){const k=i%3;acc.min[k]=Math.min(acc.min[k],values[i]);acc.max[k]=Math.max(acc.max[k],values[i]);}
    }
    j.accessors.push(acc);return j.accessors.length-1;
  };
  for(const mesh of root.children){
    const g=mesh.geometry,m=mesh.material, positions=Array.from(g.attributes.position.array);
    // Bake the adapter's root translation into local x/z. Y remains above original ground.
    for(let i=0;i<positions.length;i++)positions[i]=Math.fround(positions[i]+[root.position.x,root.position.y,root.position.z][i%3]);
    const attrs={POSITION:append(positions,5126,'VEC3',34962),NORMAL:append(Array.from(g.attributes.normal.array),5126,'VEC3',34962)};
    if(g.attributes.color)attrs.COLOR_0=append(Array.from(g.attributes.color.array),5126,'VEC3',34962);
    const indices=append(g.index?Array.from(g.index.array):Array.from({length:g.attributes.position.count},(_,i)=>i),5123,'SCALAR',34963);
    const material=j.materials.length;
    j.materials.push({name:mesh.name,pbrMetallicRoughness:{baseColorFactor:[m.color.r,m.color.g,m.color.b,1],metallicFactor:m.metalness,roughnessFactor:m.roughness}});
    const meshIndex=j.meshes.length;
    j.meshes.push({name:mesh.name,primitives:[{attributes:attrs,indices,material,mode:4}]});
    j.nodes[0].children.push(j.nodes.length);j.nodes.push({name:mesh.name,mesh:meshIndex});
  }
  j.buffers[0].byteLength=offset;
  const json=JSON.stringify(j),n=(json.length+3)&~3,out=new Uint8Array(12+8+n+8+offset),dv=new DataView(out.buffer);
  dv.setUint32(0,0x46546c67,true);dv.setUint32(4,2,true);dv.setUint32(8,out.length,true);
  dv.setUint32(12,n,true);dv.setUint32(16,0x4e4f534a,true);out.fill(32,20,20+n);
  for(let i=0;i<json.length;i++){if(json.charCodeAt(i)>127)throw Error('Expected ASCII glTF metadata');out[20+i]=json.charCodeAt(i);}
  dv.setUint32(20+n,offset,true);dv.setUint32(24+n,0x004e4942,true);
  let cursor=28+n;for(const chunk of chunks){out.set(chunk,cursor);cursor+=chunk.length;}
  return out;
}
