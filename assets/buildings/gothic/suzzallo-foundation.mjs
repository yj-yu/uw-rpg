// Original mapped Suzzallo foundation; OSM contributors, ODbL 1.0.
// Exact rings pinned to PR #19; metres, east +X, south +Z.
// DEM split technique reused from scoped Raitt Hall worker, not a new terrain system.
const outer=[[39.2,-58.17],[7.66,-64.01],[8.08,-66.85],[5.51,-67.3],[5.02,-65.68],[-6.43,-60.21],[-4.91,-56.97],[-7.55,-55.75],[-9.1,-55.03],[-10.47,-54.4],[-11.97,-57.61],[-48.17,-40.57],[-49.83,-41.35],[-53.83,-49.75],[-55.1,-52.4],[-57.06,-55.82],[-57.33,-56.88],[-57.54,-59.41],[-57.78,-62.76],[-51.95,-95.58],[-46.34,-127.68],[-42.46,-127.04],[-42.34,-128.07],[-38.64,-131.63],[-33.65,-130.69],[-31.45,-126.13],[-31.59,-125.23],[-27.38,-124.43],[-27.56,-123.39],[-26.36,-123.2],[-25.85,-123.12],[-25.76,-123.52],[8.47,-117.44],[6.53,-105.58],[46.69,-98.38]];
const inner=[[-19.9,-75.52],[-24.01,-76.1],[-24.73,-72.12],[-32.51,-73.43],[-31.63,-78.58],[-35.12,-81.17],[-35.64,-83.42],[-39.17,-63.71],[-38.26,-63.55],[-38.78,-60.23],[-17.34,-70.24]];
export const SUZZALLO_ANCHOR=Object.freeze([-5.545,-86.1]);
const anchor=SUZZALLO_ANCHOR;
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
export function isSuzzalloRelation(b){
  return (b?.id==='relation/2955450'||(Number(b?.id)===2955450&&b.osmType==='relation'))&&
    (b.osmType===undefined||b.osmType==='relation');
}
function matchedRings(b){
  if(!isSuzzalloRelation(b)||b.tags?.name!=='Suzzallo Library'||!Array.isArray(b.holes)||b.holes.length!==1)return null;
  const a=alignedRing(b.points,outer),h=alignedRing(b.holes[0],inner);
  return a&&h?[a,h]:null;
}
export function matchesSuzzalloFoundation(b){return !!matchedRings(b);}
export function suzzalloTerrainSections(a,b,grid){
  const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));
  const cuts=Array.from({length:n+1},(_,i)=>i/n);
  if(grid!==undefined){
    const {x,z,dx,dz,nx,nz}=grid??{};
    if(![x,z,dx,dz].every(Number.isFinite)||dx<=0||dz<=0||
       !Number.isInteger(nx)||!Number.isInteger(nz)||nx<2||nz<2)throw RangeError('Invalid Suzzallo DEM grid');
    const uv=p=>[(p[0]-x)/dx,(p[1]-z)/dz];
    const [u,v]=uv(a),[U,V]=uv(b);
    if([u,U].some(k=>k<0||k>nx-1)||[v,V].some(k=>k<0||k>nz-1))throw RangeError('Suzzallo perimeter outside DEM');
    const cross=(p,q)=>{
      if(Math.abs(q-p)<1e-10)return;
      for(let k=Math.floor(Math.min(p,q))+1;k<Math.max(p,q);k++){
        const t=(k-p)/(q-p);if(t>1e-9&&t<1-1e-9)cuts.push(t);
      }
    };
    cross(u,U);cross(v,V);cross(u+v,U+V);
  }
  return cuts.sort((a,b)=>a-b).filter((t,i,all)=>!i||t-all[i-1]>1e-9);
}

export function planSuzzalloFoundation(b,baseHeight,terrainHeightAt,terrainGrid){
  const rings=matchedRings(b);if(!rings)return null;
  if(!Number.isFinite(baseHeight)||typeof terrainHeightAt!=='function')throw RangeError('Invalid Suzzallo terrain sampler');
  const positions=[],counts=[],edgeCounts=[];
  for(const [ring,hole] of [[rings[0],false],[rings[1],true]]){
    const samples=[];let area=0;
    for(let i=0;i<ring.length;i++){
      const a=ring[i],c=ring[(i+1)%ring.length];
      area+=a[0]*c[1]-c[0]*a[1];
      const sections=suzzalloTerrainSections(a,c,terrainGrid).slice(0,-1);
      edgeCounts.push(sections.length);
      for(const t of sections){
        const x=a[0]+(c[0]-a[0])*t,z=a[1]+(c[1]-a[1])*t,y=terrainHeightAt(x,z);
        if(!Number.isFinite(y))throw RangeError('Missing Suzzallo perimeter terrain height');
        samples.push([x-anchor[0],Math.min(-.02,y-baseHeight-.08),z-anchor[1]]);
      }
    }
    counts.push(samples.length);
    // Outer faces point away from the solid; hole faces point into the courtyard.
    const forward=(area>0)!==hole;
    for(let i=0;i<samples.length;i++){
      const a=samples[i],c=samples[(i+1)%samples.length],ta=[a[0],.08,a[2]],tc=[c[0],.08,c[2]];
      if(forward)positions.push(...ta,...tc,...c,...ta,...c,...a);
      else positions.push(...ta,...c,...tc,...ta,...a,...c);
    }
  }
  return {positions,counts,edgeCounts};
}
// Share vertices along each straight OSM edge only. Separate edges keep hard
// stone corners; the triangle order and the original terrain profile are unchanged.
export function indexSuzzalloFoundation(plan){
  const positions=[],indices=[];
  let offset=0;
  for(const count of plan.edgeCounts){
    const edgeVertices=new Map();
    for(let i=0;i<count*6;i++){
      const p=plan.positions.slice(offset,offset+3);offset+=3;
      const key=p.join(',');
      let index=edgeVertices.get(key);
      if(index===undefined){
        index=positions.length/3;edgeVertices.set(key,index);positions.push(...p);
      }
      indices.push(index);
    }
  }
  if(offset!==plan.positions.length)throw Error('Invalid Suzzallo edge partition');
  return {positions,indices};
}
// Thin original mortar-joint geometry on the exposed foundation. Dimensions
// are visual estimates, not a surveyed masonry course or a photo texture.
// Clip every strip against the very same DEM-linear bottom as the wall.
export function planSuzzalloFoundationJoints(plan,{vertical=true}={}){
  const positions=[],indices=[],normals=[],pitch=.42,width=.024,offset=.004,stonePitch=.9;
  let edge=0,remaining=plan.edgeCounts[0],edgeDistance=0;
  for(let i=0;i<plan.positions.length;i+=18){
    if(remaining===0){remaining=plan.edgeCounts[++edge];edgeDistance=0;}
    remaining--;
    const p=plan.positions.slice(i,i+18),v=[];
    for(let j=0;j<18;j+=3)v.push(p.slice(j,j+3));
    const a=v[0],c=v.find(q=>q[0]!==a[0]||q[2]!==a[2]);
    if(!c)continue;
    const bottom=q=>Math.min(...v.filter(k=>k[0]===q[0]&&k[2]===q[2]).map(k=>k[1]))+.08;
    const ba=bottom(a),bc=bottom(c),dx=c[0]-a[0],dz=c[2]-a[2],len=Math.hypot(dx,dz);
    if(len<1e-8)continue;
    const u=v[1].map((x,k)=>x-a[k]),w=v[2].map((x,k)=>x-a[k]);
    const nx=u[1]*w[2]-u[2]*w[1],nz=u[0]*w[1]-u[1]*w[0];
    const sign=nx*(-dz)+nz*dx>0?1:-1;
    const ox=-dz/len*sign*offset,oz=dx/len*sign*offset;
    const emit=(left,right,lo,hi)=>{
      if(right-left<1e-9||hi<=Math.min(ba,bc))return;
      const corners=[[left,lo],[right,lo],[right,hi],[left,hi]],polygon=[];
      const distance=q=>q[1]-ba-(bc-ba)*q[0];
      for(let j=0;j<4;j++){
        const q=corners[j],s=corners[(j+1)%4],d=distance(q),e=distance(s);
        if(d>=0)polygon.push(q);
        if((d<0&&e>0)||(d>0&&e<0)){
          const t=d/(d-e);polygon.push([q[0]+(s[0]-q[0])*t,q[1]+(s[1]-q[1])*t]);
        }
      }
      if(polygon.length<3)return;
      const start=positions.length/3;
      for(const [t,y] of polygon){
        positions.push(a[0]+dx*t+ox,y,a[2]+dz*t+oz);
        normals.push(-dz/len*sign,0,dx/len*sign);
      }
      for(let j=1;j<polygon.length-1;j++){
        const [t,y]=polygon[0],q=polygon[j],s=polygon[j+1];
        if(Math.abs((q[0]-t)*(s[1]-y)-(q[1]-y)*(s[0]-t))*len<1e-10)continue;
        if(sign>0)indices.push(start,start+j,start+j+1);
        else indices.push(start,start+j+1,start+j);
      }
    };
    for(let n=1;n<=12;n++){
      const center=-n*pitch,lo=center-width/2,hi=center+width/2;
      if(hi<=Math.min(ba,bc))break;
      emit(0,1,lo,hi);
    }
    // Staggered vertical joints are anchored to the original OSM edge,
    // never restarted at a DEM subdivision. Leave a gap at horizontal joints.
    // Stone pitch and upper reveal are visual estimates, not surveyed dimensions.
    if(vertical)for(let n=0;n<12;n++){
      const lo=-(n+1)*pitch+width/2,hi=n===0?-.06:-n*pitch-width/2;
      if(hi<=Math.min(ba,bc))break;
      const phase=n%2?stonePitch/2:stonePitch;
      const first=Math.max(0,Math.ceil((edgeDistance-width/2-phase)/stonePitch));
      for(let k=first;;k++){
        const center=phase+k*stonePitch;
        if(center-width/2>=edgeDistance+len)break;
        const left=Math.max(0,(center-width/2-edgeDistance)/len);
        const right=Math.min(1,(center+width/2-edgeDistance)/len);
        emit(left,right,lo,hi);
      }
    }
    edgeDistance+=len;
  }
  return {positions,indices,normals};
}

// Weld only identical GPU position and normal attributes; preserve hard corners.
export function indexSuzzalloFoundationJoints(plan){
  const positions=[],normals=[],indices=[],seen=new Map();
  for(const old of plan.indices){
    const p=plan.positions.slice(old*3,old*3+3).map(Math.fround);
    const n=plan.normals.slice(old*3,old*3+3).map(Math.fround);
    const key=p.concat(n).map(v=>Object.is(v,-0)?'-0':String(v)).join(',');
    let i=seen.get(key);
    if(i===undefined){i=positions.length/3;seen.set(key,i);positions.push(...p);normals.push(...n);}
    indices.push(i);
  }
  return {positions,normals,indices};
}

export function createSuzzalloFoundation(T,b,baseHeight,terrainHeightAt,terrainGrid,{jointLodDistance,jointLodHysteresis=.15}={}){
  if(jointLodDistance!==undefined&&(!Number.isFinite(jointLodDistance)||jointLodDistance<=0||!Number.isFinite(jointLodHysteresis)||jointLodHysteresis<0||jointLodHysteresis>=1))throw RangeError('Invalid foundation joint LOD');
  const p=planSuzzalloFoundation(b,baseHeight,terrainHeightAt,terrainGrid);
  if(!p)return null;
  const geo=new T.BufferGeometry();
  const indexed=indexSuzzalloFoundation(p);
  geo.setAttribute('position',new T.Float32BufferAttribute(indexed.positions,3));
  geo.setIndex(indexed.indices);
  geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x85837b,roughness:.95}));
  mesh.name='Suzzallo mapped outer and courtyard foundation';
  mesh.userData.perimeterSamples=p.counts;
  const joints=indexSuzzalloFoundationJoints(planSuzzalloFoundationJoints(p));
  if(joints.indices.length){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(joints.positions,3));
    g.setIndex(joints.indices);g.setAttribute('normal',new T.Float32BufferAttribute(joints.normals,3));g.computeBoundingBox();g.computeBoundingSphere();
    const m=new T.Mesh(g,new T.MeshStandardMaterial({color:0x68665f,roughness:.98}));
    m.name='Suzzallo exposed foundation mortar joints';
    // Keep the terrain-conforming wall visible at every distance. Only the
    // millimetre-offset decorative strips disappear with the building's fine LOD.
    if(jointLodDistance===undefined)mesh.add(m);
    else {
      const lod=new T.LOD();lod.name='Suzzallo foundation joint detail';
      const empty=new T.Group();empty.name='Suzzallo distant foundation (no joints)';
      lod.addLevel(m,0);lod.addLevel(empty,jointLodDistance,jointLodHysteresis);
      empty.visible=false;mesh.add(lod);
    }
  }
  return mesh;
}
