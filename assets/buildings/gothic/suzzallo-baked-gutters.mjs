// Reused original UW geometry and guards from #161 at 5ada609a8d7d0855002a286df1bfcf2ee9d09947.
// OSM contributors, ODbL 1.0. Section dimensions are estimates, no photo pixels.
const outer=[[39.2,-58.17],[7.66,-64.01],[8.08,-66.85],[5.51,-67.3],[5.02,-65.68],[-6.43,-60.21],[-4.91,-56.97],[-7.55,-55.75],[-9.1,-55.03],[-10.47,-54.4],[-11.97,-57.61],[-48.17,-40.57],[-49.83,-41.35],[-53.83,-49.75],[-55.1,-52.4],[-57.06,-55.82],[-57.33,-56.88],[-57.54,-59.41],[-57.78,-62.76],[-51.95,-95.58],[-46.34,-127.68],[-42.46,-127.04],[-42.34,-128.07],[-38.64,-131.63],[-33.65,-130.69],[-31.45,-126.13],[-31.59,-125.23],[-27.38,-124.43],[-27.56,-123.39],[-26.36,-123.2],[-25.85,-123.12],[-25.76,-123.52],[8.47,-117.44],[6.53,-105.58],[46.69,-98.38]];
const inner=[[-19.9,-75.52],[-24.01,-76.1],[-24.73,-72.12],[-32.51,-73.43],[-31.63,-78.58],[-35.12,-81.17],[-35.64,-83.42],[-39.17,-63.71],[-38.26,-63.55],[-38.78,-60.23],[-17.34,-70.24]];
const same=(a,b)=>Array.isArray(a)&&a.length===2&&a.every((v,i)=>Number.isFinite(v)&&Math.abs(v-b[i])<=.006);
// The legacy fixture rounds to centimetres; main projects the original OSM lon/lat.
// Allow only 6 mm per axis, then use the actual incoming points in canonical order.
function alignedRing(p,r){
  const n=r.length;
  if(!Array.isArray(p)||p.length!==n+1||!same(p[0],p[n]))return null;
  const start=r.findIndex(q=>same(p[0],q));
  if(start<0)return null;
  const d=[1,-1].find(d=>p.slice(0,n).every((q,i)=>same(q,r[(start+d*i+n)%n])));
  return d===undefined?null:r.map((_,i)=>p[((i-start)*d+n*2)%n]);
}
function isSuzzalloRelation(b){
  return (b?.id==='relation/2955450'||(Number(b?.id)===2955450&&b.osmType==='relation'))&&
    (b.osmType===undefined||b.osmType==='relation');
}
function matchedRings(b){
  if(!isSuzzalloRelation(b)||b.tags?.name!=='Suzzallo Library'||!Array.isArray(b.holes)||b.holes.length!==1)return null;
  const a=alignedRing(b.points,outer),h=alignedRing(b.holes[0],inner);
  return a&&h?[a,h]:null;
}
function matchesSuzzalloFoundation(b){return !!matchedRings(b);}
function crossesRect(a,b,min,max){
  let lo=0,hi=1;
  for(let axis=0;axis<2;axis++){
    const delta=b[axis]-a[axis];
    if(Math.abs(delta)<1e-12){
      if(a[axis]<min[axis]||a[axis]>max[axis])return false;
      continue;
    }
    const t0=(min[axis]-a[axis])/delta,t1=(max[axis]-a[axis])/delta;
    lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));
    if(lo>hi)return false;
  }
  return true;
}
function inside(point,ring){
  let hit=false;
  for(let i=1;i<ring.length;i++){
    const a=ring[i-1],b=ring[i];
    if((a[1]>point[1])!==(b[1]>point[1])&&point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;
  }
  return hit;
}
function planSuzzalloSouthRoof(b,relief){
  if(!relief)return null;
  const [a,c]=relief.edge,L=relief.L,[nx,nz]=relief.normal;
  const ux=(c[0]-a[0])/L,uz=(c[1]-a[1])/L;
  const at=(t,out)=>[a[0]+ux*t+nx*out,a[1]+uz*t+nz*out];
  // Inset from the exact Grant Lane edge; depth and ridge height are estimates.
  const roof={start:1.5,end:28.5,near:.75,far:10,eave:20.38,ridge:24.7};
  // Include the 18 mm outward-facing gable trim in the footprint guard.
  const min=[roof.start-.025,roof.near],max=[roof.end+.025,roof.far];
  const local=([x,z])=>[(x-a[0])*ux+(z-a[1])*uz,-(x-a[0])*nx-(z-a[1])*nz];
  const rings=[b.points,...b.holes].map(r=>r.map(local));
  const center=min.map((v,i)=>(v+max[i])/2);
  if(!inside(center,rings[0])||rings.slice(1).some(r=>inside(center,r)))return null;
  for(const ring of rings)for(let i=1;i<ring.length;i++)
    if(crossesRect(ring[i-1],ring[i],min,max))return null;
  const vertex=(t,d,y)=>{const [x,z]=at(t,-d);return [x,y,z];};
  const {start,end,near,far,eave,ridge}=roof,mid=(near+far)/2;
  const A=vertex(start,near,eave),B=vertex(end,near,eave),
    C=vertex(end,mid,ridge),D=vertex(start,mid,ridge),
    E=vertex(start,far,eave),F=vertex(end,far,eave);
  return {at,roof,gables:[A,E,D,B,C,F]};
}
const ROOF_NAME='Suzzallo campus Grant Lane roof refinement';
const SOURCE_ROOF='Later wings muted roof';
const CENTER=[-52.057917,-95.220800];
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.012;

export function planCampusSuzzalloRoof(entry){
  if(entry?.id!=='relation/2955450'||entry.name!=='Suzzallo Library'||
     entry.glbFile!=='suzzallo-library.glb'||entry.source!=='landmark')return null;
  const b={id:entry.id,tags:{name:entry.name},points:entry.footprint,holes:entry.holes};
  if(!matchesSuzzalloFoundation(b))return null;
  const ring=b.points.slice(0,-1),i=ring.findIndex(p=>near(p,[-11.97,-57.61]));
  if(i<0)return null;
  const a=ring[i],c=[ring[(i+1)%ring.length],ring[(i+ring.length-1)%ring.length]].find(p=>near(p,[-48.17,-40.57]));
  if(!c)return null;
  const L=Math.hypot(c[0]-a[0],c[1]-a[1]);
  if(L<39.99||L>40.03)return null;
  const relief={edge:[a,c],L,normal:[(c[1]-a[1])/L,-(c[0]-a[0])/L]};
  const plan=planSuzzalloSouthRoof(b,relief);
  return plan?{b,relief,...plan}:null;
}

export function planSuzzalloGutterMesh(p,offset=[0,0]){
  if(!p?.roof||!p?.b||typeof p.at!=='function'||!Array.isArray(offset)||offset.length!==2||!offset.every(Number.isFinite))return null;
  const {start,end,near,far,eave}=p.roof;
  if(![start,end,near,far,eave].every(Number.isFinite)||end<=start||far<=near)return null;
  // Estimated 4 mm folded section; underside clears the native 20.4 m slab by 2 mm.
  const gap=.008,width=.13,base=eave+.022,thickness=.004,innerTop=eave+.045,outerTop=eave+.080;
  const [ax,az]=p.at(0,0),[bx,bz]=p.at(1,0),[cx,cz]=p.at(0,-1);
  const project=([x,z])=>[(x-ax)*(bx-ax)+(z-az)*(bz-az),(x-ax)*(cx-ax)+(z-az)*(cz-az)];
  const rings=[p.b.points,...(p.b.holes??[])].map(r=>r.map(project));
  const inside=(q,r)=>{let hit=false;for(let i=1;i<r.length;i++){const a=r[i-1],b=r[i];if((a[1]>q[1])!==(b[1]>q[1])&&q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
  const crosses=(a,b,min,max)=>{let lo=0,hi=1;for(let k=0;k<2;k++){const d=b[k]-a[k];if(Math.abs(d)<1e-12){if(a[k]<min[k]||a[k]>max[k])return false;continue;}const u=(min[k]-a[k])/d,v=(max[k]-a[k])/d;lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));if(lo>hi)return false;}return true;};
  const positions=[],normals=[],indices=[],probes=[];
  const vertex=(t,d,y)=>{const [x,z]=p.at(t,-d);return [x-offset[0],y,z-offset[1]];};
  const along=[bx-ax,0,bz-az],inward=[cx-ax,0,cz-az];
  const quad=(a,b,c,d,normal)=>{
    const u=b.map((v,k)=>v-a[k]),v=c.map((v,k)=>v-a[k]);
    const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const i=positions.length/3;positions.push(...a,...b,...c,...d);
    // Use the analytic section normal, not a cross product of long, thin rounded faces.
    const unit=normal.map(v=>v/Math.hypot(...normal));
    for(let j=0;j<4;j++)normals.push(...unit);
    if(cross.reduce((sum,n,k)=>sum+n*normal[k],0)>0)indices.push(i,i+1,i+2,i,i+2,i+3);
    else indices.push(i,i+2,i+1,i,i+3,i+2);
  };
  for(const [edge,sign] of [[near,-1],[far,1]]){
    const d0=edge+sign*gap,d1=edge+sign*(gap+width);
    const min=[start,Math.min(d0,d1)],max=[end,Math.max(d0,d1)];
    const center=[(start+end)/2,(d0+d1)/2];
    if(!inside(center,rings[0])||rings.slice(1).some(r=>inside(center,r))||rings.some(r=>r.slice(1).some((v,i)=>crosses(r[i],v,min,max))))return null;
    // Closed solid U-section, with an open water channel and visible rim thickness.
    // No coplanar underside on the existing roof; no fictitious outlets/downpipes.
    const profile=[[d0,base],[d1,base],[d1,outerTop],[d1-sign*thickness,outerTop],
      [d1-sign*thickness,base+thickness],[d0+sign*thickness,base+thickness],
      [d0+sign*thickness,innerTop],[d0,innerTop]];
    const a=profile.map(([d,y])=>vertex(start,d,y)),b=profile.map(([d,y])=>vertex(end,d,y));
    for(let i=0;i<profile.length;i++){
      const j=(i+1)%profile.length,dd=profile[j][0]-profile[i][0],dy=profile[j][1]-profile[i][1];
      quad(a[i],b[i],b[j],a[j],[inward[0]*dy*sign,-dd*sign,inward[2]*dy*sign]);
    }
    // Three nonoverlapping quads cap only the solid section, not the open channel.
    for(const [i,j,k,l] of [[0,1,4,5],[0,5,6,7],[1,2,3,4]]){
      quad(a[i],a[j],a[k],a[l],along.map(v=>-v));
      quad(b[i],b[j],b[k],b[l],along);
    }
    // Probe the full channel width, including both actual footprint edges and the centre.
    // The previous inset-only rays could miss a raised lip or unsupported outside edge.
    for(let i=0;i<=4;i++)for(const f of [0,.5,1]){const [x,z]=p.at(start+(end-start)*i/4,-(d0+(d1-d0)*f));probes.push([x,z]);}
  }
  return {positions:Float32Array.from(positions),normals:Float32Array.from(normals),indices:Uint16Array.from(indices),probes};
}

// Weld only identical position/normal pairs after support fitting. The three
// coplanar end-return quads can share corners, but the folded rim and channel
// remain hard-edged. Preserve the original triangle order and both gutters.
export function compactSuzzalloGutterMesh(data,positions){
  const normals=data?.normals,indices=data?.indices;
  if(!(positions instanceof Float32Array)||positions.length!==336||!positions.every(Number.isFinite)||
     !(normals instanceof Float32Array)||normals.length!==positions.length||!normals.every(Number.isFinite)||
     !(indices instanceof Uint16Array)||indices.length!==168||!indices.every(i=>i<positions.length/3))return null;
  const map=new Map(),p=[],n=[],idx=new Uint16Array(indices.length);
  for(let k=0;k<indices.length;k++){
    const i=indices[k]*3,a=positions.subarray(i,i+3),b=normals.subarray(i,i+3);
    if(Math.abs(Math.hypot(...b)-1)>1e-6)return null;
    const key=[...a,...b].join(',');
    let j=map.get(key);
    if(j===undefined){j=map.size;map.set(key,j);p.push(...a);n.push(...b);}
    idx[k]=j;
  }
  return {positions:Float32Array.from(p),normals:Float32Array.from(n),indices:idx};
}

// Fit the two rigid channels independently to the sampled native slab.
// The old +/-25 mm identity tolerance alone could allow a 23 mm intersection.
// Preserve the nominal 2 mm clearance, reject a nonplanar or nonfinite support,
// and keep the original plan, footprint, winding and shared LOD topology.
export function fitSuzzalloGutterSupport(data,heights){
  const positions=data?.positions;
  if(!(positions instanceof Float32Array)||positions.length!==336||!positions.every(Number.isFinite)||
     !Array.isArray(data.probes)||data.probes.length!==30||
     !Array.isArray(heights)||heights.length!==30||!heights.every(h=>Number.isFinite(h)&&Math.abs(h-20.4)<=.025+1e-8))return null;
  const fitted=positions.slice(),offsets=[];
  for(let side=0;side<2;side++){
    const samples=heights.slice(side*15,(side+1)*15),top=Math.max(...samples);
    if(top-Math.min(...samples)>.004+1e-8)return null;
    const begin=side*168,end=begin+168;
    let bottom=Infinity;
    for(let i=begin+1;i<end;i+=3)bottom=Math.min(bottom,positions[i]);
    const shift=top+.002-bottom;
    offsets.push(shift);
    for(let i=begin+1;i<end;i+=3)fitted[i]=positions[i]+shift;
  }
  return {positions:fitted,offsets};
}

// Approximate recessed-channel contact tone in linear RGB, not a measured finish.
// Each rigid channel owns its own datum; different support shifts cannot change its
// shading. Keep the indexed hard folds and use one normalized RGB8 attribute.
export function gutterChannelColors(mesh){
  const p=mesh?.positions,n=mesh?.normals,idx=mesh?.indices;
  if(!(p instanceof Float32Array)||p.length===0||p.length%3||!p.every(Number.isFinite)||
     !(n instanceof Float32Array)||n.length!==p.length||!n.every(Number.isFinite)||
     !(idx instanceof Uint16Array)||idx.length!==168||!idx.every(i=>i<p.length/3))return null;
  const colors=new Uint8Array(p.length),owners=new Int8Array(p.length/3).fill(-1);
  for(let side=0;side<2;side++){
    const vertices=new Set(idx.subarray(side*84,(side+1)*84));
    let bottom=Infinity,top=-Infinity;
    for(const i of vertices){
      if(owners[i]!==-1)return null;
      owners[i]=side;bottom=Math.min(bottom,p[i*3+1]);top=Math.max(top,p[i*3+1]);
    }
    if(!(top-bottom>.057&&top-bottom<.059))return null;
    for(const i of vertices){
      const y=p[i*3+1];
      if(Math.abs(Math.hypot(...n.subarray(i*3,i*3+3))-1)>1e-6)return null;
      const h=Math.max(0,Math.min(1,(y-bottom)/(top-bottom)));
      // Keep exposed lips brighter and the lower folded channel subdued.
      // Do not fake a specular highlight: the actual face normal drives lighting.
      const shade=Math.round(255*(.84+.16*h));
      colors.fill(shade,i*3,i*3+3);
    }
  }
  return owners.every(v=>v>=0)?colors:null;
}


function readGLB(b){
  const d=new DataView(b.buffer,b.byteOffset,b.byteLength);
  const n=d.getUint32(12,true),end=20+n;
  if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==b.length||d.getUint32(16,true)!==0x4e4f534a||d.getUint32(end+4,true)!==0x004e4942||end+8+d.getUint32(end,true)!==b.length)throw Error("Invalid GLB");
  const j=JSON.parse(String.fromCharCode(...b.subarray(20,end)));
  if(j.buffers.length!==1||j.buffers[0].byteLength!==b.length-end-8)throw Error("Invalid buffer");
  return {j,bin:b.subarray(end+8)};
}
function support(native,probes,center){
  const g=readGLB(native),j=g.j,n=j.nodes[0],q=n.rotation,s=n.scale;
  if(j.nodes.length!==1||j.scenes[j.scene].nodes.length!==1||q[0]||q[2]||n.translation||n.children||!s||n.name!=="Suzzallo Library")throw Error("Unexpected native scene");
  const c=1-2*q[1]*q[1],r=2*q[1]*q[3],d=new DataView(g.bin.buffer,g.bin.byteOffset,g.bin.byteLength);
  function reader(i){
    const a=j.accessors[i],v=j.bufferViews[a.bufferView],dim=a.type==="VEC3"?3:1,ct=a.componentType,bytes=ct===5123?2:ct===5121?1:4;
    if(![5121,5123,5125,5126].includes(ct)||a.sparse||a.normalized||v.buffer!==0)throw Error("Unsupported native accessor");
    const offset=(v.byteOffset||0)+(a.byteOffset||0),stride=v.byteStride||dim*bytes;
    if(offset+(a.count-1)*stride+dim*bytes>(v.byteOffset||0)+v.byteLength)throw Error("Accessor out of range");
    return {count:a.count,get:(i,k=0)=>{const o=offset+i*stride+k*bytes;return ct===5126?d.getFloat32(o,true):ct===5125?d.getUint32(o,true):ct===5123?d.getUint16(o,true):d.getUint8(o)}};
  }
  const hits=probes.map(()=>({y:-Infinity,material:null}));let triangles=0;
  for(const p of j.meshes[n.mesh].primitives){
    if((p.mode??4)!==4)throw Error("Unexpected primitive");
    const pos=reader(p.attributes.POSITION),ix=reader(p.indices);
    const pts=Array.from({length:pos.count},(_,i)=>{const x=pos.get(i,0)*s[0],y=pos.get(i,1)*s[1],z=pos.get(i,2)*s[2];return [c*x+r*z+center[0],y,-r*x+c*z+center[1]]});
    for(let i=0;i<ix.count;i+=3){
      triangles++;
      const [a,b,c]=[0,1,2].map(k=>pts[ix.get(i+k)]);
      const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],det=ux*vz-uz*vx;
      if(det>=-1e-10)continue;
      for(let k=0;k<hits.length;k++){
        const [x,z]=probes[k],dx=x-a[0],dz=z-a[2],u=(dx*vz-dz*vx)/det,v=(ux*dz-uz*dx)/det;
        if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8){
          const y=a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);
          if(y>hits[k].y)hits[k]={y,material:j.materials[p.material].name};
        }
      }
    }
  }
  if(hits.some(h=>h.material!=="Later wings muted roof"||Math.abs(h.y-20.4)>0.0001))throw Error("Gutter not supported by actual retained roof");
  return {heights:hits.map(h=>h.y),triangles};
}
function verifyTopology(mesh){
  const {positions:p,normals:n,indices:ix}=mesh;
  const keys=Array.from({length:p.length/3},(_,i)=>Array.from(p.subarray(i*3,i*3+3)).join(","));
  const edges=new Map();let minArea=Infinity,volumes=[0,0],minDot=1;
  for(let i=0;i<ix.length;i+=3){
    const ids=[ix[i],ix[i+1],ix[i+2]],v=ids.map(k=>Array.from(p.subarray(k*3,k*3+3)));
    const [a,b,c]=v,u=b.map((x,k)=>x-a[k]),w=c.map((x,k)=>x-a[k]),f=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],len=Math.hypot(...f);
    if(len<1e-9)throw Error("Degenerate channel face");minArea=Math.min(minArea,len/2);
    for(const k of ids){const dot=f.reduce((s,x,j)=>s+x*n[k*3+j],0)/len;if(dot<0.999)throw Error("Incorrect channel winding");minDot=Math.min(minDot,dot)}
    volumes[Math.floor(i/84)]+=a.reduce((s,x,k)=>s+x*f[k],0)/6;
    for(let k=0;k<3;k++){
      const a=keys[ids[k]],b=keys[ids[(k+1)%3]],key=[a,b].sort().join("|"),rec=edges.get(key)||[0,0];rec[0]++;rec[1]+=a<b?1:-1;edges.set(key,rec);
    }
  }
  if([...edges.values()].some(([count,dir])=>count!==2||dir!==0)||volumes.some(v=>v<=0))throw Error("Nonmanifold gutter");
  return {weldedEdges:edges.size,minArea,minDot,volumes};
}
function bakeGutters(native,retained,roof,site,entry,origin){
  if(JSON.stringify(origin)!=="[-122.308,47.655]"||entry.osm_id!=="relation/2955450"||JSON.stringify(entry.center)!=="[-52.057917,-95.2208]"||entry.file!=="suzzallo-library.glb")throw Error("Changed site registration");
  const [lon,lat]=origin,rings=site.rings.map(r=>r.map(([x,z])=>[(x-lon)*111320*Math.cos(lat*Math.PI/180),(lat-z)*110574]));
  const plan=planCampusSuzzalloRoof({id:site.id,name:site.tags.name,source:"landmark",glbFile:entry.file,footprint:rings[0],holes:rings.slice(1)});
  const data=planSuzzalloGutterMesh(plan,entry.center);if(!data)throw Error("Mapped gutter plan rejected");
  const a=support(native,data.probes,entry.center),b=support(retained,data.probes,entry.center);
  if(a.heights.some((y,i)=>Math.abs(y-b.heights[i])>1e-5))throw Error("Trim changed gutter support");
  const fit=fitSuzzalloGutterSupport(data,b.heights),mesh=fit&&compactSuzzalloGutterMesh(data,fit.positions),colors=mesh&&gutterChannelColors(mesh);
  if(!mesh||!colors)throw Error("Gutter fitting failed");
  const topo=verifyTopology(mesh),g=readGLB(roof),j=g.j;
  if(j.meshes.length!==5||j.nodes.length!==6||j.meshes[4].name!=="South wing slate eave edging"||j.meshes[4].primitives.length!==1||j.materials.some(m=>m.name==="Estimated south roof gutters"))throw Error("Unexpected or duplicate roof");
  const count=mesh.positions.length/3,rgba=new Uint8Array(count*4);
  for(let i=0;i<count;i++){rgba.set(colors.subarray(i*3,i*3+3),i*4);rgba[i*4+3]=255;}
  const chunks=[{offset:0,bytes:g.bin}];let offset=g.bin.length;
  function append(arr,ct,type,target,normalized=false){
    const bytes=new Uint8Array(arr.length*arr.BYTES_PER_ELEMENT),d=new DataView(bytes.buffer);
    for(let i=0;i<arr.length;i++){if(ct===5126)d.setFloat32(i*4,arr[i],true);else if(ct===5123)d.setUint16(i*2,arr[i],true);else bytes[i]=arr[i];}
    const view=j.bufferViews.length,index=j.accessors.length,dim=type==="VEC3"?3:type==="VEC4"?4:1;
    j.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length,target});
    const acc={bufferView:view,componentType:ct,count:arr.length/dim,type,...(normalized?{normalized:true}:{})};
    if(target===34962&&type==="VEC3"&&arr===mesh.positions){acc.min=[0,1,2].map(k=>Math.min(...Array.from(arr).filter((_,i)=>i%3===k)));acc.max=[0,1,2].map(k=>Math.max(...Array.from(arr).filter((_,i)=>i%3===k)));}
    j.accessors.push(acc);chunks.push({offset,bytes});offset=(offset+bytes.length+3)&~3;return index;
  }
  const attributes={POSITION:append(mesh.positions,5126,"VEC3",34962),NORMAL:append(mesh.normals,5126,"VEC3",34962),COLOR_0:append(rgba,5121,"VEC4",34962,true)};
  const indices=append(mesh.indices,5123,"SCALAR",34963),material=j.materials.length;
  const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};
  j.materials.push({name:"Estimated south roof gutters",pbrMetallicRoughness:{baseColorFactor:[...([86,92,85].map(linear)),1],metallicFactor:.25,roughnessFactor:.82}});
  j.meshes[4].primitives.push({attributes,indices,material,mode:4});
  j.buffers[0].byteLength=offset;
  const s=JSON.stringify(j),n=(s.length+3)&~3,out=new Uint8Array(28+n+offset),d=new DataView(out.buffer);
  if([...s].some(c=>c.charCodeAt(0)>127))throw Error("Non ASCII metadata");
  for(const [i,v] of [[0,0x46546c67],[4,2],[8,out.length],[12,n],[16,0x4e4f534a],[20+n,offset],[24+n,0x004e4942]])d.setUint32(i,v,true);
  out.fill(32,20,20+n);for(let i=0;i<s.length;i++)out[20+i]=s.charCodeAt(i);for(const c of chunks)out.set(c.bytes,28+n+c.offset);
  const result=readGLB(out);
  if(!g.bin.every((v,i)=>result.bin[i]===v)||JSON.stringify(result.j.nodes)!==JSON.stringify(g.j.nodes)||result.j.meshes[4].primitives.length!==2)throw Error("Existing roof data changed");
  return {out,triangles:mesh.indices.length/3,vertices:count,probes:data.probes.length,originalSupportTriangles:a.triangles,retainedSupportTriangles:b.triangles,offsets:fit.offsets,...topo};
}
export {bakeGutters};
