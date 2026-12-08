// Minimal glTF 2.0 binary writer for the two original, untextured roof meshes.
// Uses a model-local metric datum, with +Y up and the existing building bearing.
// The roof-only asset is NOT a standalone building and must never be registered separately.
export function encodeCampusRoofGlb(root){
  const j={asset:{version:'2.0',generator:'UW Gothic roof exporter'},scene:0,scenes:[{nodes:[0]}],
    nodes:[{name:root.name,children:[]}],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[{byteLength:0}],
    extensionsUsed:['KHR_mesh_quantization'],extensionsRequired:['KHR_mesh_quantization']};
  const chunks=[];let offset=0;
  const append=(values,component,type,target)=>{
    // Normalized SHORT normals use an aligned eight-byte VEC3 record.
    // Positions stay float32: preserve exact footprint alignment.
    const normal=component===5122, size=component===5121?1:component===5123||normal?2:4;
    const bytes=new Uint8Array(normal?values.length/3*8:values.length*size),view=new DataView(bytes.buffer);
    for(let i=0;i<values.length;i++){
      if(!Number.isFinite(values[i]))throw Error('Non-finite roof attribute');
      if(component===5123){if(values[i]<0||values[i]>=65535||!Number.isInteger(values[i]))throw Error('Invalid roof index');view.setUint16(i*size,values[i],true);}
      else if(component===5125){if(values[i]<0||values[i]>=4294967295||!Number.isInteger(values[i]))throw Error('Invalid roof index');view.setUint32(i*size,values[i],true);}
      else if(component===5121){if(values[i]<0||values[i]>(target===34963?254:255)||!Number.isInteger(values[i]))throw Error('Invalid roof byte');view.setUint8(i,values[i]);}
      else if(normal){if(Math.abs(values[i])>1.00001)throw Error('Invalid roof normal');view.setInt16(Math.floor(i/3)*8+(i%3)*2,Math.round(Math.max(-1,Math.min(1,values[i]))*32767),true);}
      else view.setFloat32(i*size,values[i],true);
    }
    const pad=(4-bytes.length%4)%4,idx=j.bufferViews.length;
    j.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length,target,...(normal?{byteStride:8}:{})});
    chunks.push(bytes,new Uint8Array(pad));offset+=bytes.length+pad;
    const count=type==='VEC4'?values.length/4:type==='VEC3'?values.length/3:values.length,acc={bufferView:idx,componentType:component,count,type};
    if(normal||(component===5121&&target===34962))acc.normalized=true;
    if(type==='VEC3'&&component===5126&&target===34962){
      acc.min=[Infinity,Infinity,Infinity];acc.max=[-Infinity,-Infinity,-Infinity];
      for(let i=0;i<values.length;i++){const k=i%3;acc.min[k]=Math.min(acc.min[k],values[i]);acc.max[k]=Math.max(acc.max[k],values[i]);}
    }
    j.accessors.push(acc);return j.accessors.length-1;
  };
  for(const mesh of root.children){
    const g=mesh.geometry,m=mesh.material, positions=Array.from(g.attributes.position.array);
    // Bake the adapter's root translation into local x/z. Y remains above original ground.
    for(let i=0;i<positions.length;i++)positions[i]=Math.fround(positions[i]+[root.position.x,root.position.y,root.position.z][i%3]);
    // Reuse only exactly identical exported vertices within each material.
    // Include normals and packed colors in the key to preserve hard edges
    // and slate color boundaries. Keep triangle order and winding intact.
    const normals=Array.from(g.attributes.normal.array), rgba=[];
    // Runtime contact shading is recomputed after validation, not baked into the
    // canonical untextured geometry. Preserve the original GLB color contract.
    const exportColors=g.attributes.color&&!g.userData?.gothicRuntimeOnlyColor;
    if(exportColors){
      const c=g.attributes.color;
      for(let i=0;i<c.count;i++){
        for(const v of [c.getX(i),c.getY(i),c.getZ(i)]){
          if(!Number.isFinite(v)||v<0||v>1)throw Error('Roof color outside normalized range');
          rgba.push(Math.round(v*255));
        }
        rgba.push(255);
      }
    }
    const rawIndices=g.index?Array.from(g.index.array):Array.from({length:g.attributes.position.count},(_,i)=>i);
    const seen=new Map(),pos=[],nor=[],col=[];
    const packedIndices=rawIndices.map(i=>{
      if(!Number.isInteger(i)||i<0||i>=g.attributes.position.count)throw Error('Invalid roof index');
      const p=positions.slice(i*3,i*3+3),n=normals.slice(i*3,i*3+3),c=rgba.slice(i*4,i*4+4);
      // The GPU reads the normalized SHORT record, not pre-quantization floats.
      // Deduplicate only identical serialized attributes; retain hard-face normals.
      const packedNormal=n.map(v=>{if(!Number.isFinite(v)||Math.abs(v)>1.00001)throw Error('Invalid roof normal');return Math.round(Math.max(-1,Math.min(1,v))*32767);});
      const key=[...p,...packedNormal,...c].map(v=>Object.is(v,-0)?'-0':String(v)).join(',');
      let k=seen.get(key);
      if(k===undefined){k=seen.size;seen.set(key,k);pos.push(...p);nor.push(...n);col.push(...c);}
      return k;
    });
    const attrs={POSITION:append(pos,5126,'VEC3',34962),NORMAL:append(nor,5122,'VEC3',34962)};
    if(exportColors)attrs.COLOR_0=append(col,5121,'VEC4',34962);
    // glTF forbids the maximum value of an index component type (fixed
    // primitive restart in WebGL 2). Color bytes may still use 255.
    const indices=append(packedIndices,seen.size<=255?5121:seen.size<=65535?5123:5125,'SCALAR',34963);
    const material=j.materials.length;
    const baseColor=m.userData.gothicUntexturedColor??[m.color.r,m.color.g,m.color.b];
    j.materials.push({name:mesh.name,pbrMetallicRoughness:{baseColorFactor:[...baseColor,1],metallicFactor:m.metalness,roughnessFactor:m.roughness}});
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
