// A roof-only refinement for the authoritative campus GLB, not the alternate Gothic building.
// OSM contributors, ODbL 1.0. Original estimated roof geometry; no photographs embedded.
// Reuses the exact-ring guard and aligned slate/gable construction from scoped PR #31.
// Keep independent of #31 so the integration owner can review against current main.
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
function suzzalloRoofLattice(p,detail){
  const {start,end,near,far,eave,ridge}=p.roof;
  // Finer estimated slate courses, not measured tile dimensions.
  const mid=(near+far)/2, courses=detail==='high'?16:1;
  const columns=detail==='high'?Math.ceil((end-start)/.75):1;
  const ts=Array.from({length:columns+1},(_,i)=>i===columns?end:start+(end-start)*i/columns);
  const ds=Array.from({length:2*courses+1},(_,i)=>i===courses?mid:i===2*courses?far:
    i<courses?near+(mid-near)*i/courses:mid+(far-mid)*(i-courses)/courses);
  const vertex=(t,d)=>{
    const [x,z]=p.at(t,-d);
    return [x,eave+(ridge-eave)*(1-Math.abs(d-mid)/((far-near)/2)),z];
  };
  return {ts,ds,courses,columns,vertex};
}
// The distant slate material uses the surface-area weighted mean of the
// near tiles in linear RGB, not the brightest tile's untinted base color.
// Every course spans equal slope distance; end tiles cover half a column.
const slateShade=(side,row,col)=>.88+.12*(((col+(row%2))*37+row*17+side*13)%19)/18;
function meanSlateShade(p){
  const {columns,courses}=suzzalloRoofLattice(p,'high');
  let sum=0,area=0;
  for(let side=0;side<2;side++)for(let row=0;row<courses;row++){
    const stagger=(side*courses+row)%2===1;
    const count=columns+(stagger?1:0);
    for(let col=0;col<count;col++){
      const weight=stagger&&(col===0||col===count-1)?.5:1;
      sum+=weight*slateShade(side,row,col);area+=weight;
    }
  }
  return sum/area;
}
// Both roof planes are analytically flat. Use one exact unit normal per
// side instead of recomputing normals from rounded, tiny slate triangles.
// Keep the hard ridge and identical near/far lighting.
function slatePlaneNormal(p,side){
  const [ax,az]=p.at(0,0),[bx,bz]=p.at(0,-1);
  const slope=(p.roof.ridge-p.roof.eave)/((p.roof.far-p.roof.near)/2);
  const sign=side===0?-1:1;
  const x=sign*(bx-ax)*slope,z=sign*(bz-az)*slope,len=Math.hypot(x,1,z);
  return [x/len,1/len,z/len];
}
function createSuzzalloAlignedSlate(T,p,detail,baseMaterial){
  const {ts,ds,courses,columns,vertex}=suzzalloRoofLattice(p,detail);
  const positions=[],normals=[],colors=[],indices=[],high=detail==='high';
  // Conform every shared course edge to both staggered tile grids. This
  // removes T-junctions without changing the color boundaries or roof profile.
  const cuts=row=>high&&row%2===1?[ts[0],...ts.slice(0,-1).map((t,i)=>(t+ts[i+1])/2),ts[ts.length-1]]:ts;
  for(let side=0;side<2;side++){
    for(let row=0;row<courses;row++){
      const d0=ds[side*courses+row],d1=ds[side*courses+row+1];
      // Alternate half-width end tiles: stagger joints between successive courses.
      // The slope stays coplanar; color changes, not overlapping surface strips.
      const course=side*courses+row,rowTs=cuts(course);
      for(let col=0;col<rowTs.length-1;col++){
        const t0=rowTs[col],t1=rowTs[col+1];
        const a=vertex(t0,d0),b=vertex(t1,d0),c=vertex(t1,d1),d=vertex(t0,d1);
        // Four vertices per tile: preserve color boundaries and the hard ridge.
        const index=positions.length/3;
        positions.push(...a,...b,...c,...d);
        const split=(neighbor,depth)=>{
          if(!high||neighbor<0||neighbor>=2*courses)return [];
          return cuts(neighbor).filter(t=>t>t0+1e-8&&t<t1-1e-8).map(t=>{
            const i=positions.length/3;positions.push(...vertex(t,depth));return i;
          });
        };
        const nearEdge=[index,...split(course-1,d0),index+1];
        const farEdge=[index+3,...split(course+1,d1),index+2];
        for(let i=0;i<nearEdge.length-1;i++)indices.push(nearEdge[i],index+2,nearEdge[i+1]);
        for(let i=0;i<farEdge.length-1;i++)indices.push(index,farEdge[i],farEdge[i+1]);
        const normal=slatePlaneNormal(p,side);
        for(let i=index;i<positions.length/3;i++)normals.push(...normal);
        if(high){
          // Coplanar groups, no invented raised seams or extra draw calls.
          const shade=slateShade(side,row,col);
          for(let i=index;i<positions.length/3;i++)colors.push(shade,shade,shade);
        }
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  if(high)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.computeBoundingBox();g.computeBoundingSphere();
  const material=baseMaterial.clone();
  material.color.setHex(0x59665f);material.vertexColors=high;material.side=T.FrontSide;
  if(!high)material.color.multiplyScalar(meanSlateShade(p));
  const mesh=new T.Mesh(g,material);mesh.name='Inset slate reading-room roof';
  return mesh;
}
// Clip each projected ring segment against the closed rectangle (slab test).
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
function createSuzzalloSouthRoof(T,b,relief,detail){
  const plan=planSuzzalloSouthRoof(b,relief);if(!plan)return null;
  const root=new T.Group();root.name='Suzzallo campus Grant Lane roof refinement';
  const slate=new T.MeshStandardMaterial({color:0x4b5a60,roughness:.85});
  const slope=createSuzzalloAlignedSlate(T,plan,detail,slate);slate.dispose();
  slope.name='South wing slate slopes';
  const geo=new T.BufferGeometry();
  // Match the slope lattice at both gable ends, including the ridge.
  // The bottom remains open to the existing building envelope.
  let gablePositions=plan.gables.flat(),gableIndices=null;
  if(detail==='high'){
    const {ts,ds,vertex}=suzzalloRoofLattice(plan,detail);
    gablePositions=[];gableIndices=[];
    for(const [t,reverse] of [[ts[0],false],[ts[ts.length-1],true]]){
      const profile=ds.map(d=>vertex(t,d));
      const ring=[profile[0],...profile.slice(1).reverse()];
      if(reverse)ring.reverse();
      const center=profile[0].map((v,i)=>(v+profile[profile.length-1][i]+profile[(profile.length-1)/2][i])/3);
      // One indexed fan per end; never weld across the two distinct planes.
      const base=gablePositions.length/3;
      gablePositions.push(...center,...ring.flat());
      for(let i=0;i<ring.length;i++)gableIndices.push(base,base+1+i,base+1+(i+1)%ring.length);
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(gablePositions,3));
  if(gableIndices)geo.setIndex(gableIndices);
  geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  const gable=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x986c51,roughness:.85}));
  gable.name='South wing brick gables';
  root.add(slope,gable);
  // Estimated folded slate ridge flashing: a narrow raised crown hides the
  // meeting line of the two slopes. Its outer edges sit on the existing
  // slope, and the end profile closes against the original gable.
  {
    // Keep the same ridge silhouette across LODs; eight triangles, with end faces above the gable.
    const {start,end,near,far,eave,ridge}=plan.roof,mid=(near+far)/2;
    const halfWidth=.14,rise=.065;
    const y=ridge-(ridge-eave)*halfWidth/((far-near)/2);
    const v=(t,d,h)=>{const [x,z]=plan.at(t,-d);return [x,h,z];};
    const a=v(start,mid-halfWidth,y),b=v(end,mid-halfWidth,y),
      c=v(end,mid,ridge+rise),d=v(start,mid,ridge+rise),
      e=v(start,mid+halfWidth,y),f=v(end,mid+halfWidth,y);
    // The old triangular closure filled the wedge already occupied by
    // the coplanar brick gable. Follow both roof planes to the base ridge,
    // leaving only the exposed flashing and avoiding competing faces.
    const r0=v(start,mid,ridge),r1=v(end,mid,ridge);
    const pos=[...a,...d,...b,...b,...d,...c,...d,...e,...c,...c,...e,...f,
      ...a,...r0,...d,...r0,...e,...d,...b,...c,...r1,...r1,...c,...f];
    const capGeo=new T.BufferGeometry();
    capGeo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    capGeo.computeVertexNormals();capGeo.computeBoundingBox();capGeo.computeBoundingSphere();
    const cap=new T.Mesh(capGeo,new T.MeshStandardMaterial({color:0x515b56,roughness:.85}));
    cap.name='South wing folded ridge cap';root.add(cap);
    // Keep the stone rake silhouette at both distances.
    // Estimated stone rake band on the two gable ends. End before the
    // eaves so the trim stays above the original flat supporting slab.
    // Keep this thin visual detail within the guarded mapped rectangle.
    const trim=[];
    for(const [t,reverse] of [[start-.018,false],[end+.018,true]]){
      const depth=[near+.25,mid,far-.25];
      const edgeY=d=>eave+(ridge-eave)*(1-Math.abs(d-mid)/((far-near)/2));
      for(let i=0;i<2;i++){
        const d0=depth[i],d1=depth[i+1];
        const a=v(t,d0,edgeY(d0)),b=v(t,d0,edgeY(d0)-.16),
          c=v(t,d1,edgeY(d1)),d=v(t,d1,edgeY(d1)-.16);
        const faces=reverse?[a,c,b,b,c,d]:[a,b,c,b,d,c];
        trim.push(...faces.flat());
        // Close the 18 mm projection back to the gable plane rather than
        // leaving the stone band as a floating single-sided decal. All
        // returns stay inside the existing 25 mm footprint clearance.
        const innerT=reverse?end:start;
        const ia=v(innerT,d0,edgeY(d0)),ib=v(innerT,d0,edgeY(d0)-.16),
          ic=v(innerT,d1,edgeY(d1)),id=v(innerT,d1,edgeY(d1)-.16);
        const quad=(a,b,c,d,normal)=>{
          const u=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a));
          const w=new T.Vector3().fromArray(c).sub(new T.Vector3().fromArray(a));
          const corners=u.cross(w).dot(normal)>0?[a,b,c,a,c,d]:[a,c,b,a,d,c];
          trim.push(...corners.flat());
        };
        quad(a,ia,ic,c,new T.Vector3(0,1,0));
        quad(b,d,id,ib,new T.Vector3(0,-1,0));
        // Close only the two terminal ends, not the shared ridge seam.
        const [dx,dz]=plan.at(t,-(d0+1)),[ox,oz]=plan.at(t,-d0);
        const inward=new T.Vector3(dx-ox,0,dz-oz);
        if(i===0)quad(a,b,ib,ia,inward.clone().negate());
        if(i===1)quad(c,ic,id,d,inward);
      }
    }
    const trimGeo=new T.BufferGeometry();
    trimGeo.setAttribute('position',new T.Float32BufferAttribute(trim,3));
    trimGeo.computeVertexNormals();trimGeo.computeBoundingBox();trimGeo.computeBoundingSphere();
    const trimMesh=new T.Mesh(trimGeo,new T.MeshStandardMaterial({color:0xb6a68d,roughness:.9}));
    trimMesh.name='South wing stone rake bands';root.add(trimMesh);
    // Preserve the eave silhouette at both distances.
    // Estimated inset slate eave edging; never extend beyond the mapped roof.
    const edging=[];
    for(const [edge,innerDepth] of [[near,near+.16],[far,far-.16]]){
      const y=d=>eave+(ridge-eave)*(1-Math.abs(d-mid)/((far-near)/2));
      const a=v(start,edge,y(edge)+.025),b=v(end,edge,y(edge)+.025);
      // Taper the raised slate lip toward the ridge instead of leaving a 25 mm step.
      // Both offsets are estimates; the supported underside and plan stay unchanged.
      const c=v(end,innerDepth,y(innerDepth)+.008),d=v(start,innerDepth,y(innerDepth)+.008);
      const e=v(start,edge,y(edge)),f=v(end,edge,y(edge));
      const quad=(a,b,c,d,normal)=>{
        const ab=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a));
        const ac=new T.Vector3().fromArray(c).sub(new T.Vector3().fromArray(a));
        edging.push(...(ab.cross(ac).dot(normal)>0?[a,b,c,a,c,d]:[a,c,b,a,d,c]).flat());
      };
      quad(a,b,c,d,new T.Vector3(0,1,0));
      const [ox,oz]=plan.at(start,-edge),[ix,iz]=plan.at(start,-innerDepth);
      quad(a,e,f,b,new T.Vector3(ox-ix,0,oz-iz));
      // Close the ridge-facing return and both gable ends of the raised strip.
      // The existing slate slope supports its underside.
      const g=v(start,innerDepth,y(innerDepth)),h=v(end,innerDepth,y(innerDepth));
      quad(d,c,h,g,new T.Vector3(ix-ox,0,iz-oz));
      const [sx,sz]=plan.at(start,0),[ex,ez]=plan.at(end,0);
      quad(a,d,g,e,new T.Vector3(sx-ex,0,sz-ez));
      quad(b,f,h,c,new T.Vector3(ex-sx,0,ez-sz));
    }
    const edgeGeo=new T.BufferGeometry();
    edgeGeo.setAttribute('position',new T.Float32BufferAttribute(edging,3));
    edgeGeo.computeVertexNormals();edgeGeo.computeBoundingBox();edgeGeo.computeBoundingSphere();
    const edgeMesh=new T.Mesh(edgeGeo,new T.MeshStandardMaterial({color:0x4f5b55,roughness:.85}));
    edgeMesh.name='South wing slate eave edging';root.add(edgeMesh);
  }
  return root;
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

// Only attach to an already loaded, unmodified campus GLB at its verified
// translation. Probe the *actual* roof before building any geometry. A future
// upgraded GLB, a missing slab, a wrong datum or a second invocation is a no-op.
// The existing flat deck becomes the concealed underside of the new roof;
// do not add the fallback library or alter any collision, label or registration.
// Ray intersections do not guarantee a filled, depth-tested surface.
// Reject invisible depth-only, clipped or wireframe replacements.
function isOpaqueFilledSurface(m){
  return !!m&&m.visible===true&&m.colorWrite===true&&m.depthTest===true&&
    m.depthWrite===true&&!m.wireframe&&!m.transparent&&!m.alphaHash&&
    m.opacity===1&&m.alphaTest===0&&!m.clippingPlanes?.length;
}

function supportedCampusSuzzalloRoof(T,entry){
  const p=planCampusSuzzalloRoof(entry),model=entry?.mesh;
  if(!p||!model?.isObject3D||model.getObjectByName(ROOF_NAME))return null;
  if(Math.abs(model.position.x-CENTER[0])>.001||Math.abs(model.position.z-CENTER[1])>.001||
     !Number.isFinite(model.position.y))return null;
  model.updateWorldMatrix(true,true);
  const matrix=model.matrixWorld.elements;
  if(matrix.some((n,i)=>!Number.isFinite(n)||Math.abs(n-(i===12?model.position.x:i===13?model.position.y:i===14?model.position.z:i%5===0?1:0))>1e-6))return null;
  const {start,end,near,far}=p.roof;
  let probes=0;
  const shadowPolicy={castShadow:false,receiveShadow:false};
  for(let i=0;i<=10;i++)for(let j=0;j<=4;j++){
    const t=start+(end-start)*i/10,d=near+(far-near)*j/4;
    const [x,z]=p.at(t,-d);
    const ray=new T.Raycaster(new T.Vector3(x,model.position.y+50,z),new T.Vector3(0,-1,0));
    const hit=ray.intersectObject(model,true)[0];
    const material=hit&&(Array.isArray(hit.object.material)?hit.object.material[hit.face.materialIndex]:hit.object.material);
    if(!hit||material?.name!==SOURCE_ROOF||!isOpaqueFilledSurface(material)||
       Math.abs(hit.point.y-model.position.y-20.4)>.025)return null;
    // Raycaster ignores render visibility; never authorize a floating roof.
    if(!hit.object.layers.isEnabled(0))return null;
    for(let object=hit.object;object;object=object.parent)if(!object.visible)return null;
    shadowPolicy.castShadow ||= hit.object.castShadow===true;
    shadowPolicy.receiveShadow ||= hit.object.receiveShadow===true;
    probes++;
  }
  return {p,model,probes,shadowPolicy};
}

// Original procedural running-bond masonry, not a photograph or a measured
// historic bond. One small repeat texture for both gable ends and both LODs.
// Bake the existing brick palette and an estimated warm mortar into linear RGB.
// A separate compact linear height field keeps shade independent of relief.
export function gableBrickShade(x,y){
  const row=Math.floor(y/16),shift=row*16;
  const along=(x+shift)%128,column=Math.floor(along/32);
  const u=along%32,v=y%16;
  if(u===0||v===0)return 1;
  const shades=[226,238,230,232,235,229,237,225,231,236,227,234,233,224,239,228];
  const phase=(row*4+column)*2.399963229728653;
  // Low-amplitude clay variation inside each brick, not a sampled historic
  // texture. The mortar centerline and metric bond remain unchanged.
  const grain=4*Math.sin(u*.49+v*.37+phase)+3*Math.cos(u*.17-v*.61+phase*.7);
  const arris=Math.min(u,32-u,v,16-v)===1?3:0;
  return (shades[row*4+column]+grain-arris)/255;
}

// Original low-amplitude fired-clay relief, independent of the diffuse color.
// Wrap the compact atlas exactly; keep recessed mortar and arris levels fixed.
// Smoothly taper the face variation to zero within two texels of the arris.
// This is estimated microrelief, not measured masonry depth or photo texture.
export function gableBrickHeight(x,y){
  const px=((x%64)+64)%64,py=((y%32)+32)%32;
  const row=Math.floor(py/16),along=(px+row*16)%64;
  const u=along%32,v=py%16,column=Math.floor(along/32);
  const distance=Math.min(u,32-u,v,16-v);
  if(distance===0)return 96;
  if(distance===1)return 192;
  const w=Math.max(0,Math.min(1,(distance-2)/3));
  const phase=(row*2+column)*2.399963229728653;
  const grain=5*Math.sin(2*Math.PI*(u/32+2*v/16)+phase)
    +2*Math.cos(2*Math.PI*(3*u/32-v/16)-phase);
  return Math.round(224+w*w*(3-2*w)*grain);
}

// Ease the roughness across the same estimated brick arris as the height field.
// Keep the matte mortar and brick interiors unchanged; no additional atlas.
export function gableBrickRoughness(x,y){
  const u=(x+Math.floor(y/16)*16)%32,v=y%16;
  const distance=Math.min(u,32-u,v,16-v);
  return distance===0?255:distance===1?244:232;
}

// The compact 64x32 relief atlas repeats twice in each axis, so its
// effective texel density matches the 128x64 diffuse atlas. Use the same
// joint and eased arris distances: a subtle mortar tint on the beveled
// neighboring texel softens the formerly binary color transition.
export function gableMortarCoverage(x,y){
  const px=((x%64)+64)%64,py=((y%32)+32)%32;
  const u=(px+Math.floor(py/16)*16)%32,v=py%16;
  const distance=Math.min(u,32-u,v,16-v);
  return distance===0?1:distance===1?.25:0;
}

// Offset one whole brick on the opposite end. The four-brick diffuse
// palette changes while the running bond, compact relief and roughness
// atlases retain identical joint phase at both LODs. Estimated variation.
export function gableBrickU(depth,near,sign){
  return (depth-near)/.88+(sign>0?.25:0);
}

export function gableContactTone(y,roof){
  const t=Math.max(0,Math.min(1,(y-roof.eave)/(roof.ridge-roof.eave)));
  // A low-contrast linear tone keeps the near fan and far triangle visually
  // identical under barycentric interpolation. Illustrative, not a stain survey.
  return [.89+.11*t,.88+.12*t,.87+.13*t];
}
// Mix masonry in linear light, then encode only the diffuse atlas as sRGB.
// Dark clay has substantially finer quantization than in linear RGBA8.
// Height and roughness must remain linear data textures.
export function gableDiffuseByte(value){
  const v=Math.max(0,Math.min(1,value));
  return Math.round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055));
}
function addGableMasonry(T,p,scenes,baked){
  const meshes=[];
  for(const scene of scenes)scene.traverse(o=>{
    if(o.isMesh&&(o.name==='South wing brick gables'||o.material?.name==='South wing brick gables'))meshes.push(o);
  });
  if(meshes.length!==scenes.length)return;
  // Four courses and four bricks per repeat suppress the conspicuous two-brick
  // color tiling without changing the existing estimated brick dimensions.
  const width=128,height=64,pixels=new Uint8Array(width*height*4);
  const brick=new T.Color(0x986c51),mortar=new T.Color(0xb7a58e);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const coverage=gableMortarCoverage(x,y),s=gableBrickShade(x,y);
    // The original shade helper returns 1 on a joint. Only the underlying
    // clay contribution needs a neutral brick shade there.
    const shade=s===1?.91:s;
    const mix=k=>gableDiffuseByte(brick[k]*shade*(1-coverage)+mortar[k]*coverage);
    const i=(y*width+x)*4;
    pixels.set([mix('r'),mix('g'),mix('b'),255],i);
  }
  const map=new T.DataTexture(pixels,width,height,T.RGBAFormat,T.UnsignedByteType);
  map.name='Suzzallo estimated running bond';
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  // Independent compact height field: brick color must not change relief.
  // Repeat two staggered courses twice per axis to match the color atlas.
  const bw=64,bh=32,heights=new Uint8Array(bw*bh*4);
  for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){
    // Keep the recessed mortar centerline at its existing metric phase.
    // Preserve the eased arris and vary only the interior fired-clay relief.
    const value=gableBrickHeight(x,y);
    heights.set([value,value,value,255],4*(y*bw+x));
  }
  const bump=new T.DataTexture(heights,bw,bh,T.RGBAFormat,T.UnsignedByteType);
  bump.name='Suzzallo estimated mortar recess';
  bump.wrapS=bump.wrapT=T.RepeatWrapping;bump.repeat.set(2,2);
  bump.magFilter=T.LinearFilter;bump.minFilter=T.LinearMipmapLinearFilter;
  bump.generateMipmaps=true;bump.needsUpdate=true;
  // Mortar is more matte than the brick faces. Keep the original .85
  // material multiplier (and untextured export), with a separate linear
  // roughness field aligned to the same estimated running bond.
  const roughPixels=new Uint8Array(bw*bh*4);
  for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){
    const value=gableBrickRoughness(x,y);
    roughPixels.set([value,value,value,255],4*(y*bw+x));
  }
  const rough=new T.DataTexture(roughPixels,bw,bh,T.RGBAFormat,T.UnsignedByteType);
  rough.name='Suzzallo estimated brick and mortar roughness';
  rough.wrapS=rough.wrapT=T.RepeatWrapping;rough.repeat.copy(bump.repeat);
  rough.magFilter=T.LinearFilter;rough.minFilter=T.LinearMipmapLinearFilter;
  rough.generateMipmaps=true;rough.needsUpdate=true;
  const [ax,az]=p.at(0,0),[dx,dz]=p.at(0,-1);
  for(const mesh of meshes){
    // A detached clone avoids changing cached geometry/material instances.
    const g=mesh.geometry.clone(),a=g.attributes.position,uv=new Float32Array(a.count*2);
    const normals=new Float32Array(a.count*3),colors=new Float32Array(a.count*3);
    const [bx,bz]=p.at(1,0),ux=bx-ax,uz=bz-az;
    const mid=(p.roof.start+p.roof.end)/2;
    for(let i=0;i<a.count;i++){
      const x=a.getX(i)+(baked?CENTER[0]:0),z=a.getZ(i)+(baked?CENTER[1]:0);
      const depth=(x-ax)*(dx-ax)+(z-az)*(dz-az);
      // The high fan and low triangle represent the same vertical planes.
      // Use one analytic unit normal per end; rounded fan triangles must
      // not produce a slightly different lighting normal at the LOD switch.
      const sign=(x-ax)*ux+(z-az)*uz<mid?-1:1;
      normals.set([sign*ux,0,sign*uz],i*3);
      colors.set(gableContactTone(a.getY(i),p.roof),i*3);
      uv[2*i]=gableBrickU(depth,p.roof.near,sign);
      uv[2*i+1]=(a.getY(i)-p.roof.eave)/.30;
    }
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.userData.gothicRuntimeOnlyColor=true;
    mesh.geometry=g;mesh.material=mesh.material.clone();
    // Keep the original brick tint in the untextured standalone GLB.
    mesh.material.userData.gothicUntexturedColor=mesh.material.color.toArray();
    mesh.material.color.setHex(0xffffff);mesh.material.map=map;
    mesh.material.vertexColors=true;
    // Scale is visual estimation, not surveyed masonry depth.
    mesh.material.bumpMap=bump;mesh.material.bumpScale=.025;mesh.material.roughnessMap=rough;
    mesh.material.needsUpdate=true;
  }
}

// Estimated slate lap and joint relief, aligned to the existing tile lattice.
// A single linear height texture, not a photograph or measured tile profile.
// Keep the color average and triangle budget unchanged at both distances.
// One metric UV phase for diffuse seams and the lower-resolution roughness atlas.
function slateJointCoverage(x,y){
  const along=(x+Math.floor(y/32)*32)%64,course=y%32;
  const edge=Math.min(along,64-along);
  return 1-Math.min(1,edge/2,course/2);
}
// Estimated fine mineral variation inside the existing slate courses. The
// same periodic diffuse field is shared by the roof slopes and eave returns
// at both LODs. Preserve the exact seam tint and the independent relief map.
export function slateTileTint(x,y){
  const u=((x%64)+64)%64,v=((y%64)+64)%64;
  const coverage=slateJointCoverage(u,v);
  const along=(u+Math.floor(v/32)*32)%64,course=v%32;
  const wave=.55*Math.sin(2*Math.PI*(3*along/64+2*course/32))+
    .30*Math.cos(2*Math.PI*(5*along/64-course/32))+
    .15*Math.sin(2*Math.PI*(7*along/64+3*course/32));
  const grain=Math.round(3*(1-coverage)*(1+wave));
  return Math.round(255-24*coverage)-grain;
}

// Estimated shallow slate-face cleft, independent of seam tint. Preserve
// the existing lap profile within two texels of every tile edge and lip.
// The 64-square atlas is periodic in both directions; no photo pixels.
export function slateLapHeight(x,y){
  const u=((x%64)+64)%64,v=((y%64)+64)%64;
  const along=(u+Math.floor(v/32)*32)%64,course=v%32;
  const edge=Math.min(along,64-along);
  const lap=Math.min(1,course/2)*(1-.35*Math.max(0,course-2)/29);
  const base=120+110*Math.min(1,edge/2)*lap;
  const distance=Math.min(edge,course,32-course);
  const w=Math.max(0,Math.min(1,(distance-2)/4));
  const grain=4*Math.sin(2*Math.PI*(3*along/64+course/32))
    +2*Math.cos(2*Math.PI*(along/64-3*course/32));
  return Math.round(base+w*w*(3-2*w)*grain);
}

export function slateRoughnessJoint(x,y){
  // Area-filter the same 64px footprint into the 32px roughness atlas.
  return (slateJointCoverage(2*x,2*y)+slateJointCoverage(2*x+1,2*y)+
    slateJointCoverage(2*x,2*y+1)+slateJointCoverage(2*x+1,2*y+1))/4;
}

// Metric UVs for the closed slate eave returns.
export function eaveReturnUV(t,d,y,nt,nd,roof){
  const {start,end,near,far,eave,ridge}=roof;
  const tile=(end-start)/Math.ceil((end-start)/.75),course=(far-near)/32;
  const depth=Math.min(d-near,far-d),phase=d>(near+far)/2?.5:0;
  const pitch=2*(ridge-eave)/(far-near),topPitch=pitch+(.008-.025)/.16;
  const topLength=Math.hypot(1,topPitch);
  const lip=.025+(.008-.025)*Math.max(0,Math.min(1,depth/.16));
  const top=eave+pitch*depth+lip,drop=top-y;
  if(nt>nd){
    // Orthogonally unfold the gable return in its own plane. Project the
    // vertical drop both across and along the inclined top edge.
    const sign=t<(end-start)/2?-1:1;
    const projectedDepth=depth-drop*topPitch/(topLength*topLength);
    return [t/tile+phase+sign*drop/(tile*topLength),projectedDepth/(2*course)];
  }
  // Unfold outward from either long top edge, rather than folding the
  // inner return back over the top face's UV island. Use the tapered pitch.
  const direction=depth<.08?-1:1;
  return [t/tile+phase,depth/(2*course)+direction*drop/(2*course*topLength)];
}
// The thin eave strip is particularly sensitive to Float32 cancellation.
// Its top is tapered, so use the actual lip pitch rather than the main roof
// pitch. Restore exact planar normals on the five exposed faces of each strip.
export function eaveFaceNormal(n,along,inward,roof){
  const t=n[0]*along[0]+n[2]*along[1],d=n[0]*inward[0]+n[2]*inward[1];
  if(Math.abs(n[1])>.5){
    const pitch=2*(roof.ridge-roof.eave)/(roof.far-roof.near)+(.008-.025)/.16;
    const sign=d<0?-1:1,len=Math.hypot(1,pitch);
    return [sign*inward[0]*pitch/len,1/len,sign*inward[1]*pitch/len];
  }
  const axis=Math.abs(t)>Math.abs(d)?along:inward;
  const sign=(Math.abs(t)>Math.abs(d)?t:d)<0?-1:1;
  return [sign*axis[0],0,sign*axis[1]];
}
// Estimated contact shading where the raised slate lip meets its supporting
// plane. Use the actual taper, not world height: the two mirrored eaves and
// their end returns share the same neutral linear vertex tint. Quantize to
// stable bytes so duplicate hard-face corners and both LODs agree.
export function eaveContactShade(d,y,roof){
  const depth=Math.max(0,Math.min(d-roof.near,roof.far-d));
  const pitch=2*(roof.ridge-roof.eave)/(roof.far-roof.near);
  const lip=.025-.017*Math.min(1,depth/.16);
  const above=y-roof.eave-pitch*depth;
  const t=Math.max(0,Math.min(1,(above-.0001)/(lip-.0002)));
  return Math.round(255*(.82+.18*t))/255;
}

// The procedural fallback emits closed, non-indexed stone and slate trim.
// Weld only bit-equivalent complete runtime corners after UV/normal/tint
// reconstruction. Preserve hard edges, face-specific UVs and contact shades.
// The validated baked GLBs retain their existing indexed streams.
export function compactRuntimeTrimCorners(positions,normals,uv,colors){
  const count=positions.length/3;
  if(!Number.isInteger(count)||count===0||count%3||count>65535||
     normals.length!==count*3||uv.length!==count*2||colors.length!==count*3||
     ![positions,normals,uv,colors].every(a=>a instanceof Float32Array&&a.every(Number.isFinite)))
    throw new Error('Invalid runtime trim streams');
  const p=[],n=[],u=[],c=[],indices=new Uint16Array(count),seen=new Map();
  for(let i=0;i<count;i++){
    const a=positions.subarray(i*3,i*3+3),b=normals.subarray(i*3,i*3+3),
      d=uv.subarray(i*2,i*2+2),e=colors.subarray(i*3,i*3+3);
    const key=[...a,...b,...d,...e].map(v=>Object.is(v,-0)?'-0':String(v)).join(',');
    let index=seen.get(key);
    if(index===undefined){index=seen.size;seen.set(key,index);p.push(...a);n.push(...b);u.push(...d);c.push(...e);}
    indices[i]=index;
  }
  return {positions:Float32Array.from(p),normals:Float32Array.from(n),uv:Float32Array.from(u),
    colors:Float32Array.from(c),indices};
}

function indexRuntimeRoofTrim(T,g){
  if(g.index||Object.keys(g.attributes).length!==4||g.groups.length||
     Object.keys(g.morphAttributes).length||g.drawRange.start!==0||g.drawRange.count!==Infinity)return;
  const {position,normal,uv,color}=g.attributes;
  if(![position,normal,uv,color].every(a=>a&&!a.isInterleavedBufferAttribute&&!a.normalized&&a.array instanceof Float32Array)||
     position.itemSize!==3||normal.itemSize!==3||uv.itemSize!==2||color.itemSize!==3)return;
  const compact=compactRuntimeTrimCorners(position.array,normal.array,uv.array,color.array);
  if(compact.positions.length===position.array.length)return;
  g.setAttribute('position',new T.Float32BufferAttribute(compact.positions,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(compact.normals,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(compact.uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(compact.colors,3));
  g.setIndex(new T.BufferAttribute(compact.indices,1));
}

function addSlateRelief(T,p,scenes,baked){
  const meshes=[];
  for(const scene of scenes)scene.traverse(o=>{
    if(o.isMesh&&(o.name==='South wing slate slopes'||o.material?.name==='South wing slate slopes'))meshes.push(o);
  });
  if(meshes.length!==scenes.length)return;
  const size=64,pixels=new Uint8Array(size*size*4),tints=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const height=slateLapHeight(x,y);
    const i=(y*size+x)*4;pixels.set([height,height,height,255],i);
    // Subtle independent diffuse seam shading remains visible in overcast light.
    // Neutral linear RGB multiplies the existing high/low slate palette.
    const tint=slateTileTint(x,y);
    tints.set([tint,tint,tint,255],i);
  }
  const map=new T.DataTexture(pixels,size,size,T.RGBAFormat,T.UnsignedByteType);
  map.name='Suzzallo estimated slate lap relief';
  map.anisotropy=4; // Renderer clamps to device support.
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  const tint=new T.DataTexture(tints,size,size,T.RGBAFormat,T.UnsignedByteType);
  tint.name='Suzzallo estimated slate seam tint';
  tint.anisotropy=4; // Renderer clamps to device support.
  tint.wrapS=tint.wrapT=T.RepeatWrapping;
  tint.magFilter=T.LinearFilter;tint.minFilter=T.LinearMipmapLinearFilter;
  tint.generateMipmaps=true;tint.needsUpdate=true;
  // Slate joints are rougher than the tile faces. Keep specular response
  // independent of diffuse color and height, using a compact linear texture
  // with the same staggered repeat. Values are illustrative dry slate,
  // not measured reflectance or a dynamic wet-weather simulation.
  const roughSize=32,roughPixels=new Uint8Array(roughSize*roughSize*4);
  for(let y=0;y<roughSize;y++)for(let x=0;x<roughSize;x++){
    const course=y%16,along=(x+Math.floor(y/16)*16)%roughSize;
    const joint=slateRoughnessJoint(x,y);
    const face=230+Math.round(6*Math.cos(2*Math.PI*along/roughSize)*Math.cos(2*Math.PI*course/16));
    const value=Math.round(face+(255-face)*joint);
    roughPixels.set([value,value,value,255],4*(y*roughSize+x));
  }
  const rough=new T.DataTexture(roughPixels,roughSize,roughSize,T.RGBAFormat,T.UnsignedByteType);
  rough.name='Suzzallo estimated slate micro-roughness';
  rough.anisotropy=4; // Renderer clamps to device support.
  rough.wrapS=rough.wrapT=T.RepeatWrapping;
  rough.magFilter=T.LinearFilter;rough.minFilter=T.LinearMipmapLinearFilter;
  rough.generateMipmaps=true;rough.needsUpdate=true;
  const [ax,az]=p.at(0,0),[bx,bz]=p.at(1,0),[cx,cz]=p.at(0,-1);
  const {start,end,near,far}=p.roof;
  const tile=(end-start)/Math.ceil((end-start)/.75),course=(far-near)/32;
  for(const mesh of meshes){
    const g=mesh.geometry.clone(),a=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(a.count*2);
    // Decode the validated hard-ridge plane identity before replacing the packed
    // normals. The runtime uses exact metric plane normals in a plain float
    // attribute, independent of normalized/interleaved GPU buffer support.
    const normals=new Float32Array(a.count*3),planeNormals=[slatePlaneNormal(p,0),slatePlaneNormal(p,1)];
    for(let i=0;i<a.count;i++){
      const x=a.getX(i)+(baked?CENTER[0]:0),z=a.getZ(i)+(baked?CENTER[1]:0);
      const d=(x-ax)*(cx-ax)+(z-az)*(cz-az);
      // The two hard ridge normals identify the slope even at the ridge
      // itself. Reverse V on the far slope so both laps face downhill.
      // Mirroring 16 courses reverses stagger parity: shift U by half a tile.
      const farSide=n.getX(i)*(cx-ax)+n.getZ(i)*(cz-az)>0;
      normals.set(planeNormals[farSide?1:0],i*3);
      uv[2*i]=((x-ax)*(bx-ax)+(z-az)*(bz-az)-start)/tile+(farSide?.5:0);
      uv[2*i+1]=(farSide?far-d:d-near)/(2*course);
    }
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    mesh.geometry=g;mesh.material=mesh.material.clone();
    mesh.material.map=tint;mesh.material.bumpMap=map;mesh.material.roughnessMap=rough;mesh.material.bumpScale=.018;
    mesh.material.needsUpdate=true;
  }
  // Continue the same slate lap field across the raised eave strips.
  // The top faces align with the adjacent roof courses; the narrow solid
  // returns use their own non-degenerate metric projections. Share the
  // existing bump texture rather than allocating another one per LOD.
  for(const scene of scenes)scene.traverse(mesh=>{
    const name='South wing slate eave edging';
    if(!mesh.isMesh||(mesh.name!==name&&mesh.material?.name!==name))return;
    const g=mesh.geometry.clone(),a=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(a.count*2),normals=new Float32Array(a.count*3),colors=new Float32Array(a.count*3);
    for(let i=0;i<a.count;i++){
      const x=a.getX(i)+(baked?CENTER[0]:0)-ax,z=a.getZ(i)+(baked?CENTER[1]:0)-az;
      const t=x*(bx-ax)+z*(bz-az)-start,d=x*(cx-ax)+z*(cz-az);
      const farSide=d>(near+far)/2,phase=farSide?.5:0;
      colors.fill(eaveContactShade(d,a.getY(i),p.roof),i*3,i*3+3);
      const nt=Math.abs(n.getX(i)*(bx-ax)+n.getZ(i)*(bz-az));
      const nd=Math.abs(n.getX(i)*(cx-ax)+n.getZ(i)*(cz-az));
      normals.set(eaveFaceNormal([n.getX(i),n.getY(i),n.getZ(i)],[bx-ax,bz-az],[cx-ax,cz-az],p.roof),i*3);
      if(Math.abs(n.getY(i))>.5){
        uv[2*i]=t/tile+phase;
        uv[2*i+1]=(farSide?far-d:d-near)/(2*course);
      }else{
        const pair=eaveReturnUV(t,d,a.getY(i),nt,nd,p.roof);
        uv[2*i]=pair[0];uv[2*i+1]=pair[1];
      }
    }
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.userData.gothicRuntimeOnlyColor=true;
    if(!baked)indexRuntimeRoofTrim(T,g);
    mesh.geometry=g;mesh.material=mesh.material.clone();
    mesh.material.vertexColors=true;
    mesh.material.map=tint;mesh.material.bumpMap=map;mesh.material.roughnessMap=rough;mesh.material.bumpScale=.006;
    mesh.material.needsUpdate=true;
  });

}

// Original subtle mineral variation on the existing estimated stone rake bands.
// Use metric, face-aligned UVs on the exposed bands and their solid returns.
// The texture is procedural, not a surveyed stone finish or copied photograph.
// The narrow stone returns need exact hard-face normals at both LODs.
// Classify the existing oriented face, then reconstruct its analytic normal
// in the mapped along/inward basis; no dimension or silhouette changes.
export function rakeBandFaceNormal(n,along,inward,roof){
  const t=n[0]*along[0]+n[2]*along[1];
  const d=n[0]*inward[0]+n[2]*inward[1];
  if(Math.abs(t)>.5)return [Math.sign(t)*along[0],0,Math.sign(t)*along[1]];
  if(Math.abs(n[1])<.5)return [Math.sign(d)*inward[0],0,Math.sign(d)*inward[1]];
  const pitch=2*(roof.ridge-roof.eave)/(roof.far-roof.near),len=Math.hypot(1,pitch);
  return [Math.sign(d)*inward[0]*pitch/len,Math.sign(n[1])/len,Math.sign(d)*inward[1]*pitch/len];
}

// Keep all grain frequencies below half the 16px sampling rate. The
// height and roughness are independent of mineral color; no photo pixels.
export function stoneMicroreliefSample(x,y){
  const u=2*Math.PI*(((x%16)+16)%16)/16,v=2*Math.PI*(((y%16)+16)%16)/16;
  const a=3*u+2*v,b=2*u-3*v,c=4*u-v;
  const h=Math.round(128+24*(.5*Math.sin(a)+.3*Math.cos(b)+.2*Math.sin(c)));
  // An estimated dry-stone finish: steeper microfacets are slightly more matte.
  const du=1.5*Math.cos(a)-.6*Math.sin(b)+.8*Math.cos(c);
  const dv=Math.cos(a)+.9*Math.sin(b)-.2*Math.cos(c);
  return [h,Math.round(230+25*Math.min(1,Math.hypot(du,dv)/3.5))];
}
export function rakeBandUV(t,d,y,nt,nd,ny,roof){
  // Use the vertical gable face as the metric atlas. The former skewed
  // projection changed the apparent grain scale along the inclined bands.
  const span=roof.end-roof.start,outerT=t<span/2?-.018:span+.018;
  const dist=Math.abs(t-outerT),pitch=2*(roof.ridge-roof.eave)/(roof.far-roof.near);
  const scale=Math.hypot(1,pitch),repeat=.48;
  if(Math.abs(nt)>.5)return [d/repeat,y/repeat];
  if(Math.abs(ny)<.5)return [(d+Math.sign(nd)*dist)/repeat,y/repeat];
  // Unfold each sloping top/underside from its common front edge, using
  // the perpendicular to that slope. The hard ridge has separate islands;
  // do not stretch either slope to force continuity at the inner corner.
  return [(d+Math.sign(nd)*pitch*dist/scale)/repeat,(y+Math.sign(ny)*dist/scale)/repeat];
}
// Estimated contact occlusion on the solid 18 mm stone returns. Keep the
// outward face unchanged and fade continuously toward the brick contact.
// Both ends and all hard-edge duplicates use the same metric position.
export function rakeBandContactShade(t,roof){
  const span=roof.end-roof.start;
  const projection=t<span/2?-t:t-span;
  const fraction=Math.max(0,Math.min(1,projection/.018));
  return .84+.16*fraction;
}
function addRakeStone(T,p,scenes,baked){
  const name='South wing stone rake bands';
  const meshes=[];
  for(const scene of scenes)scene.traverse(o=>{
    if(o.isMesh&&(o.name===name||o.material?.name===name))meshes.push(o);
  });
  if(meshes.length!==scenes.length)return;
  const size=32,pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=2*Math.PI*x/size,v=2*Math.PI*y/size;
    // Integer-frequency waves wrap seamlessly; no random state or image input.
    const noise=.45*Math.sin(3*u+2*v)+.3*Math.cos(5*u-4*v)+.25*Math.sin(7*u+9*v);
    const shade=Math.round(245+10*noise);
    pixels.set([shade,shade,shade,255],4*(y*size+x));
  }
  const map=new T.DataTexture(pixels,size,size,T.RGBAFormat,T.UnsignedByteType);
  map.name='Suzzallo estimated stone mineral variation';
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  // Mineral color is not surface height. A separate shallow, seamless
  // micro-relief field avoids embossed dark mineral streaks under raking light.
  // The 16 x 16 field repeats at the existing metric UV scale.
  const grainSize=16,grainPixels=new Uint8Array(grainSize*grainSize*4),roughPixels=new Uint8Array(grainSize*grainSize*4);
  for(let y=0;y<grainSize;y++)for(let x=0;x<grainSize;x++){
    const [h,r]=stoneMicroreliefSample(x,y);
    grainPixels.set([h,h,h,255],4*(y*grainSize+x));
    roughPixels.set([r,r,r,255],4*(y*grainSize+x));
  }
  const grain=new T.DataTexture(grainPixels,grainSize,grainSize,T.RGBAFormat,T.UnsignedByteType);
  grain.name='Suzzallo estimated stone microrelief';
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;
  grain.generateMipmaps=true;grain.needsUpdate=true;
  const rough=new T.DataTexture(roughPixels,grainSize,grainSize,T.RGBAFormat,T.UnsignedByteType);
  rough.name='Suzzallo estimated stone micro-roughness';
  rough.wrapS=rough.wrapT=T.RepeatWrapping;
  rough.magFilter=T.LinearFilter;rough.minFilter=T.LinearMipmapLinearFilter;
  rough.generateMipmaps=true;rough.needsUpdate=true;
  const [ax,az]=p.at(0,0),[bx,bz]=p.at(1,0),[cx,cz]=p.at(0,-1);
  const ux=bx-ax,uz=bz-az,dx=cx-ax,dz=cz-az;
  for(const mesh of meshes){
    const g=mesh.geometry.clone(),a=g.attributes.position,n=g.attributes.normal;
    const uv=new Float32Array(a.count*2),normals=new Float32Array(a.count*3),colors=new Float32Array(a.count*3);
    for(let i=0;i<a.count;i++){
      const x=a.getX(i)+(baked?CENTER[0]:0)-ax,z=a.getZ(i)+(baked?CENTER[1]:0)-az;
      const t=x*ux+z*uz-p.roof.start,d=x*dx+z*dz-p.roof.near,y=a.getY(i)-p.roof.eave;
      colors.fill(rakeBandContactShade(t,p.roof),i*3,i*3+3);
      const normal=rakeBandFaceNormal([n.getX(i),n.getY(i),n.getZ(i)],[ux,uz],[dx,dz],p.roof);
      normals.set(normal,i*3);
      const nt=normal[0]*ux+normal[2]*uz,nd=normal[0]*dx+normal[2]*dz;
      const pair=rakeBandUV(t,d,y,nt,nd,normal[1],p.roof);
      uv[2*i]=pair[0];uv[2*i+1]=pair[1];
    }
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.userData.gothicRuntimeOnlyColor=true;
    if(!baked)indexRuntimeRoofTrim(T,g);
    mesh.geometry=g;mesh.material=mesh.material.clone();
    mesh.material.vertexColors=true;
    mesh.material.map=map;mesh.material.bumpMap=grain;mesh.material.bumpScale=.004;mesh.material.roughnessMap=rough;
    mesh.material.needsUpdate=true;
  }
}

// Exact hard-face normals for the folded cap. The millimetre-scale end
// triangles are vulnerable to Float32 coordinate cancellation, particularly
// after baking the model-local datum. Classify their original winding and
// use the measured plan bearing and estimated fold pitch for both LODs.
export function ridgeCapFaceNormal(n,along,inward,roof){
  const nt=n[0]*along[0]+n[2]*along[1];
  if(Math.abs(nt)>.5)return [Math.sign(nt)*along[0],0,Math.sign(nt)*along[1]];
  const nd=n[0]*inward[0]+n[2]*inward[1];
  const pitch=2*(roof.ridge-roof.eave)/(roof.far-roof.near)+.065/.14;
  const sign=Math.sign(nd),len=Math.hypot(1,pitch);
  return [sign*inward[0]*pitch/len,1/len,sign*inward[1]*pitch/len];
}

// Estimated overlapping ridge flashing sections. A small shared linear height
// field gives the existing eight-triangle cap a legible longitudinal joint
// rhythm without adding geometry or changing the silhouette. No photo pixels.
// Continue the longitudinal seam phase down each folded end closure.
// Unfold each inclined end triangle onto its neighboring top plane.
// A hard UV seam at the lower ridge corner avoids stretching the atlas.
// Both axes are metric; shift V to center the cap in the diffuse texture.
export function ridgeCapUV(t,d,y,endFace,roof,side=Math.sign(d)){
  const {start,end,near,far,eave,ridge}=roof;
  const period=(end-start)/Math.ceil((end-start)/.75);
  const pitch=2*(ridge-eave)/(far-near)+.065/.14;
  const slope=Math.hypot(1,pitch);
  const sign=t<(end-start)/2?-1:1;
  const drop=endFace?Math.max(0,ridge+.065-y-pitch*Math.abs(d)):0;
  return [(t+sign*drop/slope)/period,.5+(d*slope+side*pitch*drop/slope)/period];
}

// One periodic seam profile drives all three linear ridge material fields.
// The dry slate finish is estimated; the seam location is not surveyed.
export function ridgeJointSample(x){
  const phase=((x%32)+32)%32;
  const coverage=1-Math.min(1,Math.min(phase,32-phase)/3);
  return [Math.round(240-90*coverage),Math.round(255-18*coverage),Math.round(235+20*coverage)];
}
// Subtle cross-fold slate variation; retain the original longitudinal joint
// field and its separate bump/roughness maps. No reference pixels sampled.
export function ridgeCapTint(x,y){
  const shade=ridgeJointSample(x)[1];
  return shade-Math.round(3*(1-Math.cos(2*Math.PI*(y+.5)/16)));
}
// The folded cap has a shallow transverse cleavage field as well as the
// existing longitudinal joints. Keep the joint core and adjacent texels
// unchanged; clamp V like the cap UV atlas rather than wrapping its edges.
// These are illustrative slate material values, not measured roof damage.
export function ridgeCapSurfaceSample(x,y){
  const phase=((x%32)+32)%32;
  const row=Math.max(0,Math.min(15,y));
  const [height,,roughness]=ridgeJointSample(phase);
  const distance=Math.min(phase,32-phase);
  const w=Math.max(0,Math.min(1,(distance-3)/4));
  const taper=Math.sin(Math.PI*row/15)**2;
  const u=2*Math.PI*phase/32,v=2*Math.PI*row/15;
  const grain=w*w*(3-2*w)*taper*(5*Math.sin(3*u+2*v)+3*Math.cos(5*u-v));
  return [Math.round(height+grain),Math.round(roughness+Math.abs(grain)*.5)];
}
// Re-index the unfolded cap only after its analytic normals and metric UVs
// have been assigned. Weld exact Float32 position/normal/UV tuples, never
// position alone: the folded ends and hard ridge need distinct corners.
export function compactRidgeCapCorners(positions,normals,uv){
  const count=positions.length/3;
  if(!Number.isInteger(count)||count>65535||normals.length!==count*3||uv.length!==count*2)
    throw new Error('Invalid unfolded ridge streams');
  const p=[],n=[],u=[],indices=new Uint16Array(count),seen=new Map();
  const key=values=>values.map(v=>Object.is(v,-0)?'-0':String(v)).join(',');
  for(let i=0;i<count;i++){
    const a=Array.from(positions.subarray(i*3,i*3+3));
    const b=Array.from(normals.subarray(i*3,i*3+3));
    const c=Array.from(uv.subarray(i*2,i*2+2));
    const id=key([...a,...b,...c]);
    let index=seen.get(id);
    if(index===undefined){
      index=p.length/3;seen.set(id,index);p.push(...a);n.push(...b);u.push(...c);
    }
    indices[i]=index;
  }
  return {positions:Float32Array.from(p),normals:Float32Array.from(n),uv:Float32Array.from(u),indices};
}

// Estimated contact tint on the folded cap, using its existing metric height.
// The two cap slopes and both end islands share the same linear field.
// Keep the canonical untextured GLBs and their silhouette unchanged.
export function ridgeCapContactShade(y,roof){
  const pitch=2*(roof.ridge-roof.eave)/(roof.far-roof.near);
  const base=roof.ridge-.14*pitch,crest=roof.ridge+.065;
  const t=Math.max(0,Math.min(1,(y-base)/(crest-base)));
  return Math.round(255*(.86+.14*t))/255;
}
function addRidgeFlashing(T,p,scenes,baked){
  const name='South wing folded ridge cap';
  const meshes=[];
  for(const scene of scenes)scene.traverse(o=>{
    if(o.isMesh&&(o.name===name||o.material?.name===name))meshes.push(o);
  });
  if(meshes.length!==scenes.length)return;
  const size=32,height=16,pixels=new Uint8Array(size*height*4),tints=new Uint8Array(size*height*4),roughPixels=new Uint8Array(size*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<size;x++){
    const [value,roughness]=ridgeCapSurfaceSample(x,y),i=4*(y*size+x);
    const shade=ridgeCapTint(x,y);
    pixels.set([value,value,value,255],i);
    roughPixels.set([roughness,roughness,roughness,255],i);
    tints.set([shade,shade,shade,255],i);
  }
  const map=new T.DataTexture(pixels,size,height,T.RGBAFormat,T.UnsignedByteType);
  map.name='Suzzallo estimated ridge flashing joints';
  map.wrapS=T.RepeatWrapping;map.wrapT=T.ClampToEdgeWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  const tint=new T.DataTexture(tints,size,height,T.RGBAFormat,T.UnsignedByteType);
  tint.name='Suzzallo estimated ridge flashing seam tint';
  tint.wrapS=T.RepeatWrapping;tint.wrapT=T.ClampToEdgeWrapping;
  tint.magFilter=T.LinearFilter;tint.minFilter=T.LinearMipmapLinearFilter;
  tint.generateMipmaps=true;tint.needsUpdate=true;
  const rough=new T.DataTexture(roughPixels,size,height,T.RGBAFormat,T.UnsignedByteType);
  rough.name='Suzzallo estimated ridge joint roughness';
  rough.wrapS=T.RepeatWrapping;rough.wrapT=T.ClampToEdgeWrapping;
  rough.magFilter=T.LinearFilter;rough.minFilter=T.LinearMipmapLinearFilter;
  rough.generateMipmaps=true;rough.needsUpdate=true;
  const [ax,az]=p.at(0,0),[bx,bz]=p.at(1,0),[cx,cz]=p.at(0,-1);
  const {start,end,near,far,eave,ridge}=p.roof;
  const mid=(near+far)/2;
  const along=[bx-ax,bz-az],inward=[cx-ax,cz-az];
  for(const mesh of meshes){
    // The packed GLB shares the lower ridge corner between two end faces.
    // Expand just this eight-triangle primitive to give each slope its own
    // UV island. Preserve the expanded position/winding stream and index
    // contract; near/far cap buffers can still be shared after refinement.
    const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
    const a=g.attributes.position,n=g.attributes.normal;
    if(mesh.geometry.index)g.setIndex(Array.from({length:a.count},(_,i)=>i));
    const uv=new Float32Array(a.count*2),normals=new Float32Array(a.count*3);
    const local=Array.from({length:a.count},(_,i)=>{
      const x=a.getX(i)+(baked?CENTER[0]:0)-ax,z=a.getZ(i)+(baked?CENTER[1]:0)-az;
      return [x*along[0]+z*along[1]-start,x*inward[0]+z*inward[1]-mid];
    });
    for(let i=0;i<a.count;i+=3){
      const side=Math.sign(local[i][1]+local[i+1][1]+local[i+2][1]);
      for(let j=i;j<i+3;j++){
        const [t,d]=local[j];
        const endFace=Math.abs(n.getX(j)*along[0]+n.getZ(j)*along[1])>.5;
        normals.set(ridgeCapFaceNormal([n.getX(j),n.getY(j),n.getZ(j)],along,inward,p.roof),j*3);
        const pair=ridgeCapUV(t,d,a.getY(j),endFace,p.roof,side);
        uv[2*j]=pair[0];uv[2*j+1]=pair[1];
      }
    }
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    // Avoid changing a future export carrying additional per-corner data.
    // Both current GLBs and the procedural cap have just these attributes.
    if(Object.keys(g.attributes).length===3&&g.attributes.position.array instanceof Float32Array&&
       !g.attributes.position.isInterleavedBufferAttribute){
      const compact=compactRidgeCapCorners(g.attributes.position.array,normals,uv);
      g.setAttribute('position',new T.Float32BufferAttribute(compact.positions,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(compact.normals,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(compact.uv,2));
      g.setIndex(new T.BufferAttribute(compact.indices,1));
    }
    // Assign after corner compaction: equal positions always share the same
    // shade, including the end-face UV islands and the two LODs.
    const pos=g.attributes.position,colors=new Float32Array(pos.count*3);
    for(let i=0;i<pos.count;i++)colors.fill(ridgeCapContactShade(pos.getY(i),p.roof),3*i,3*i+3);
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.userData.gothicRuntimeOnlyColor=true;
    mesh.geometry=g;mesh.material=mesh.material.clone();
    mesh.material.vertexColors=true;
    mesh.material.map=tint;mesh.material.bumpMap=map;mesh.material.roughnessMap=rough;mesh.material.bumpScale=.004;
    mesh.material.needsUpdate=true;
  }
}

// Near/far trim has the same surface, normal and UV streams. Share only
// byte-equivalent buffers within this one roof instance; never share with
// another building or with a caller's cached GLB. Keep independent materials
// and object transforms. A future LOD with different trim stays independent.
// Quantized glTF normals can be interleaved. Equal backing bytes alone
// do not establish equal GPU attribute layout: stride and offset change
// which components are actually read by the shader. Refuse to alias
// differently laid-out trim buffers, even if their raw bytes match.
export function equalRoofBufferAttribute(x,y){
  if(!x||!y||x.itemSize!==y.itemSize||x.count!==y.count||
     x.normalized!==y.normalized||x.gpuType!==y.gpuType||
     !!x.isInterleavedBufferAttribute!==!!y.isInterleavedBufferAttribute)return false;
  if(x.isInterleavedBufferAttribute&&
     (x.offset!==y.offset||x.data.stride!==y.data.stride||x.data.count!==y.data.count||
      x.data.usage!==y.data.usage))return false;
  if(!x.isInterleavedBufferAttribute&&x.usage!==y.usage)return false;
  return !!x.array&&!!y.array&&x.array.constructor===y.array.constructor&&
    x.array.length===y.array.length&&x.array.every((v,i)=>Object.is(v,y.array[i]));
}

function shareRoofLODTrimGeometry(high,low){
  const names=['South wing folded ridge cap','South wing stone rake bands','South wing slate eave edging'];
  const collect=root=>{
    const result=new Map();
    root.traverse(o=>{if(o.isMesh)result.set(o.material?.name||o.name,o);});
    return result;
  };
  const a=collect(high),b=collect(low);
  const equal=equalRoofBufferAttribute;
  for(const name of names){
    const h=a.get(name),l=b.get(name);
    if(!h||!l)continue;
    const g=h.geometry,k=l.geometry,attrs=Object.keys(g.attributes);
    if(attrs.length!==Object.keys(k.attributes).length||
       !attrs.every(n=>equal(g.attributes[n],k.attributes[n]))||
       (!!g.index!==!!k.index)||(g.index&&!equal(g.index,k.index))||
       g.drawRange.start!==k.drawRange.start||g.drawRange.count!==k.drawRange.count||
       g.groups.length||k.groups.length||
       Object.keys(g.morphAttributes).length||Object.keys(k.morphAttributes).length)continue;
    // Both are detached at this point. The roof owns both levels, so the
    // shared geometry has the same lifetime and only one GPU buffer set.
    l.geometry=g;
  }
}

// Keep the correlated diffuse, relief and roughness fields on the same
// anisotropic sampling policy. At grazing angles, filtering only the color
// field can leave the matching mortar/slate highlights visibly shimmering.
// Three.js clamps this modest request to the device limit. Only the
// roof-owned, mipmapped procedural textures are touched; each shared texture
// is updated once, regardless of the number of meshes or LOD levels.
function improveRoofTextureSampling(scenes){
  const maps=new Set();
  for(const scene of scenes)scene.traverse(o=>{
    if(!o.isMesh)return;
    for(const key of ['map','bumpMap','roughnessMap']){
      const map=o.material?.[key];
      if(map?.isDataTexture&&map.generateMipmaps)maps.add(map);
    }
  });
  for(const map of maps){map.anisotropy=4;map.needsUpdate=true;}
}

// Match the verified native supporting roof's existing shadow settings.
// Do not enable extra shadow passes if the host building does not use them.
export function applyCampusRoofShadowPolicy(root,policy){
  root.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=policy?.castShadow===true;
    o.receiveShadow=policy?.receiveShadow===true;
  });
}

function addRoofSurfaceDetails(T,p,scenes,baked){
  addGableMasonry(T,p,scenes,baked);
  addSlateRelief(T,p,scenes,baked);
  addRakeStone(T,p,scenes,baked);
  addRidgeFlashing(T,p,scenes,baked);
  improveRoofTextureSampling(scenes);
  if(scenes.length===2)shareRoofLODTrimGeometry(scenes[0],scenes[1]);
}

export function attachCampusSuzzalloRoof(T,entry,{detail='high'}={}){
  if(detail!=='high'&&detail!=='low'&&detail!=='auto')return null;
  const supported=supportedCampusSuzzalloRoof(T,entry);if(!supported)return null;
  const {p,model,probes}=supported;
  const {start,end,near,far}=p.roof;
  let root;
  if(detail==='auto'){
    // One visual patch, two mutually exclusive render levels. Anchor distance
    // at the roof center, not the remote model origin or world origin.
    const high=createSuzzalloSouthRoof(T,p.b,p.relief,'high');
    const low=createSuzzalloSouthRoof(T,p.b,p.relief,'low');
    if(!high||!low)return null;
    root=new T.Group();root.name=ROOF_NAME;
    const lod=new T.LOD();lod.name='South roof distance detail';
    const [x,z]=p.at((start+end)/2,-(near+far)/2);
    lod.position.set(x,p.roof.eave,z);
    for(const [level,name] of [[high,'high'],[low,'low']]){
      level.name='South roof '+name;
      level.position.copy(lod.position).negate();
    }
    addRoofSurfaceDetails(T,p,[high,low],false);
    lod.addLevel(high,0);
    lod.addLevel(low,85,.12); // metres, with hysteresis to avoid flicker
    low.visible=false;
    root.add(lod);
  }else{
    root=createSuzzalloSouthRoof(T,p.b,p.relief,detail);
    if(!root)return null;
    addRoofSurfaceDetails(T,p,[root],false);
  }
  root.position.set(-model.position.x,0,-model.position.z);
  root.userData={osmId:'relation/2955450',visualOnly:true,sourceRoof:SOURCE_ROOF,probes,estimated:true,detail};
  applyCampusRoofShadowPolicy(root,supported.shadowPolicy);
  model.add(root);model.updateMatrixWorld(true);
  return root;
}

// The checked-in GLBs contain model-local metric positions. Decode a fresh,
// detached scene with the existing engine GLTFLoader; never apply the
// procedural adapter's inverse center a second time.
export function attachCampusSuzzalloBakedRoof(T,entry,scene,{detail='high'}={}){
  if((detail!=='high'&&detail!=='low')||!scene?.isObject3D||scene.parent||scene===entry?.mesh)return null;
  const supported=supportedCampusSuzzalloRoof(T,entry);if(!supported)return null;
  if(!validateBakedRoof(T,supported.p,scene,detail))return null;
  const {model,probes}=supported;
  const root=new T.Group();root.name=ROOF_NAME;
  root.userData={osmId:'relation/2955450',visualOnly:true,sourceRoof:SOURCE_ROOF,probes,estimated:true,detail,baked:true};
  addRoofSurfaceDetails(T,supported.p,[scene],true);
  root.add(scene);applyCampusRoofShadowPolicy(root,supported.shadowPolicy);
  model.add(root);model.updateMatrixWorld(true);return root;
}

// Baked near slate uses opaque, neutral linear-RGB tile variation. A
// geometrically valid GLB with lost or corrupt colors must not silently
// replace it with a flat, tinted, or partly transparent roof.
function validBakedRoofColors(g,m,name,detail){
  const color=g.attributes.color;
  const required=detail==='high'&&name==='South wing slate slopes';
  if(!required)return !color&&!m.vertexColors;
  if(!m.vertexColors||!color||color.itemSize!==4||color.count!==g.attributes.position.count)return false;
  for(let i=0;i<color.count;i++){
    const r=color.getX(i),g=color.getY(i),b=color.getZ(i),a=color.getW(i);
    if(![r,g,b,a].every(Number.isFinite)||r<.88-.5/255-1e-6||r>1||
       Math.abs(r-g)>1e-6||Math.abs(r-b)>1e-6||Math.abs(a-1)>1e-6)return false;
  }
  return true;
}

// The five exported primitives are flat-faced and have fixed topology.
// Sparse support rays cannot detect a missing, duplicated or back-facing
// triangle between probe locations. Validate the actual indexed surfaces.
function validBakedRoofFaces(g,name,detail,roof){
  const counts={
    'South wing slate slopes':detail==='high'?4537:4,
    'South wing brick gables':detail==='high'?66:2,
    'South wing folded ridge cap':8,
    'South wing stone rake bands':32,
    'South wing slate eave edging':20
  };
  const a=g.attributes.position,n=g.attributes.normal,idx=g.index;
  if(idx.count!==3*counts[name])return false;
  const keys=new Set();let area=0;
  const point=i=>[a.getX(i),a.getY(i),a.getZ(i)];
  for(let i=0;i<idx.count;i+=3){
    const ids=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)];
    if(ids.some(k=>!Number.isInteger(k)||k<0||k>=a.count))return false;
    const [p,q,r]=ids.map(point);
    const u=q.map((v,k)=>v-p[k]),v=r.map((v,k)=>v-p[k]);
    const x=u[1]*v[2]-u[2]*v[1],y=u[2]*v[0]-u[0]*v[2],z=u[0]*v[1]-u[1]*v[0];
    const length=Math.hypot(x,y,z);
    if(!Number.isFinite(length)||length<1e-6)return false;
    const key=[p,q,r].map(p=>p.join(',')).sort().join('|');
    if(keys.has(key))return false;
    keys.add(key);area+=length/2;
    for(const k of ids){
      const dot=(x*n.getX(k)+y*n.getY(k)+z*n.getZ(k))/length;
      if(!Number.isFinite(dot)||dot<.9999)return false;
    }
  }
  if(name==='South wing slate slopes'){
    const expected=2*(roof.end-roof.start)*Math.hypot((roof.far-roof.near)/2,roof.ridge-roof.eave);
    if(Math.abs(area-expected)>expected*1e-5)return false;
  }
  return true;
}

// Gable coverage is independent of the slope probes. Reject an end wall
// moved inward, shortened, tilted or missing part of its triangular face.
// Coordinates are in the actual OSM-aligned local roof frame.
// The two slate planes must cover the complete mapped rectangle with a
// hard ridge. Sparse rays and a combined area test cannot establish this:
// a shifted internal triangle can leave a crack between probe locations.
// Weld only for validation by exact exported position, not by vertex color.
function validBakedSlateEnvelope(g,p,local){
  const {start,end,near,far,eave,ridge}=p.roof,mid=(near+far)/2,eps=.0002;
  const a=g.attributes.position,idx=g.index,points=[],keys=[],edges=new Map();
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i),[t,d]=local(x,z);
    const top=eave+(ridge-eave)*(1-Math.abs(d-mid)/((far-near)/2));
    if(![t,d,y].every(Number.isFinite)||t<start-eps||t>end+eps||
       d<near-eps||d>far+eps||Math.abs(y-top)>eps)return false;
    points.push([t,d]);keys.push([x,y,z].join(','));
  }
  for(let i=0;i<idx.count;i+=3){
    const ids=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)];
    if(ids.some(k=>!points[k]))return false;
    const depths=ids.map(k=>points[k][1]);
    if(Math.min(...depths)<mid-eps&&Math.max(...depths)>mid+eps)return false;
    for(let j=0;j<3;j++){
      const u=ids[j],v=ids[(j+1)%3],ku=keys[u],kv=keys[v];
      if(ku===kv)return false;
      const forward=ku<kv,key=forward?ku+'|'+kv:kv+'|'+ku;
      const edge=edges.get(key)||{u,v,count:0,balance:0};
      edge.count++;edge.balance+=forward?1:-1;edges.set(key,edge);
    }
  }
  for(const {u,v,count,balance} of edges.values()){
    const a=points[u],b=points[v];
    const boundary=[[0,start],[0,end],[1,near],[1,far]].some(([axis,value])=>
      Math.abs(a[axis]-value)<eps&&Math.abs(b[axis]-value)<eps);
    if(boundary?count!==1:count!==2||balance!==0)return false;
  }
  return true;
}

// Validate the exact exported gable fans. Equal summed area cannot rule
// out overlapping triangles paired with uncovered holes. Require each planned
// triangle once, and the outward face winding, independently at each LOD.
function validBakedGableEnvelope(g,p,local,detail){
  const {start,end,near,far,eave,ridge}=p.roof,mid=(near+far)/2,eps=.0002;
  const corners=[],expected=new Map();
  const key=ids=>ids.slice().sort((a,b)=>a-b).join(',');
  for(const [side,t] of [start,end].entries()){
    const base=corners.length;
    const face=(a,b,c)=>expected.set(key([a,b,c]),side);
    if(detail==='high'){
      const {ds}=suzzalloRoofLattice(p,detail);
      const profile=ds.map(d=>[t,d,eave+(ridge-eave)*(1-Math.abs(d-mid)/((far-near)/2))]);
      corners.push([t,mid,(2*eave+ridge)/3],...profile);
      for(let i=0;i<profile.length;i++)
        face(base,base+1+i,base+1+(i+1)%profile.length);
    }else{
      corners.push([t,near,eave],[t,mid,ridge],[t,far,eave]);
      face(base,base+1,base+2);
    }
  }
  const a=g.attributes.position,idx=g.index,ids=[],points=[];
  for(let i=0;i<a.count;i++){
    const [t,d]=local(a.getX(i),a.getZ(i)),y=a.getY(i);
    const k=corners.findIndex(([ct,cd,cy])=>Math.abs(t-ct)<eps&&Math.abs(d-cd)<eps&&Math.abs(y-cy)<eps);
    if(k<0)return false;
    ids.push(k);points.push([d,y]);
  }
  if(idx.count!==3*expected.size)return false;
  for(let i=0;i<idx.count;i+=3){
    const j=idx.getX(i),k=idx.getX(i+1),l=idx.getX(i+2);
    if(!points[j]||!points[k]||!points[l])return false;
    const id=key([ids[j],ids[k],ids[l]]),side=expected.get(id);
    if(side===undefined)return false;
    const [u,v,w]=[points[j],points[k],points[l]];
    const signed=(v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0]);
    if(!Number.isFinite(signed)||(side===0?signed<=1e-6:signed>=-1e-6))return false;
    expected.delete(id);
  }
  return expected.size===0;
}

// Reject stale constant-height eaves and shifted corners in baked assets.
function validBakedEaveEnvelope(g,p,local){
  const {start,end,near,far,eave,ridge}=p.roof;
  const a=g.attributes.position,idx=g.index,eps=.0002,ids=[],corners=new Set();
  for(let i=0;i<a.count;i++){
    const [t,d]=local(a.getX(i),a.getZ(i)),y=a.getY(i);
    const endIndex=Math.abs(t-start)<eps?0:Math.abs(t-end)<eps?1:-1;
    const k=[near,near+.16,far-.16,far].findIndex(v=>Math.abs(v-d)<eps);
    if(endIndex<0||k<0)return false;
    const base=eave+(ridge-eave)*(1-Math.abs(d-(near+far)/2)/((far-near)/2));
    const lip=(k===0||k===3)?.025:.008;
    const layer=Math.abs(y-base)<eps?0:Math.abs(y-base-lip)<eps?1:-1;
    if(layer<0)return false;
    const id=endIndex*8+k*2+layer;
    corners.add(id);ids.push(id);
  }
  if(corners.size!==16||idx.count!==60)return false;
  // Each supported strip exposes its top, two long returns and two end
  // returns. Corner presence alone accepts a missing face with replacement
  // triangles on another face. Match both legal diagonals and outward winding.
  const [ax,az]=p.at(0,0),[bx,bz]=p.at(1,0),[cx,cz]=p.at(0,-1);
  const along=[bx-ax,0,bz-az],inward=[cx-ax,0,cz-az],up=[0,1,0];
  const opposite=v=>v.map(n=>-n),key=face=>face.slice().sort((a,b)=>a-b).join(',');
  const faces=new Map();
  for(let i=0;i<idx.count;i+=3){
    const vertices=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)];
    const f=vertices.map(k=>ids[k]);
    if(f.some(k=>k===undefined)||new Set(f).size!==3||faces.has(key(f)))return false;
    const [u,v,w]=vertices.map(k=>[a.getX(k),a.getY(k),a.getZ(k)]);
    const q=v.map((n,j)=>n-u[j]),s=w.map((n,j)=>n-u[j]);
    faces.set(key(f),[q[1]*s[2]-q[2]*s[1],q[2]*s[0]-q[0]*s[2],q[0]*s[1]-q[1]*s[0]]);
  }
  const quad=(a,b,c,d,normal)=>{
    const pairs=[[[a,b,c],[a,c,d]],[[a,b,d],[b,c,d]]];
    const pair=pairs.find(pair=>pair.every(f=>faces.has(key(f))));
    if(!pair)return false;
    for(const f of pair){
      const k=key(f),n=faces.get(k);
      if(!(n.reduce((sum,v,j)=>sum+v*normal[j],0)>1e-6))return false;
      faces.delete(k);
    }
    return true;
  };
  for(const [outer,inner] of [[0,1],[3,2]]){
    const a=2*outer+1,b=a+8,c=2*inner+9,d=c-8;
    const e=a-1,f=b-1,g=d-1,h=c-1;
    const outside=outer===0?opposite(inward):inward;
    if(!quad(a,b,c,d,up)||!quad(a,e,f,b,outside)||
       !quad(d,c,h,g,opposite(outside))||
       !quad(a,d,g,e,opposite(along))||!quad(b,f,h,c,along))return false;
  }
  return faces.size===0;
}

// Match the folded ridge cap to the eight planned corner positions and
// eight exposed triangles, not just the aggregate roof bounding box.
// A sideways-shifted cap can pass slope probes and pairwise LOD comparison.
function validBakedRidgeEnvelope(g,p,local){
  const {start,end,near,far,eave,ridge}=p.roof,mid=(near+far)/2;
  const halfWidth=.14,rise=.065;
  const edgeY=ridge-(ridge-eave)*halfWidth/((far-near)/2);
  const corners=[
    [start,mid-halfWidth,edgeY],[end,mid-halfWidth,edgeY],
    [end,mid,ridge+rise],[start,mid,ridge+rise],
    [start,mid+halfWidth,edgeY],[end,mid+halfWidth,edgeY],
    [start,mid,ridge],[end,mid,ridge]
  ];
  const key=ids=>ids.slice().sort((a,b)=>a-b).join(',');
  const expected=new Set([[0,3,1],[1,3,2],[3,4,2],[2,4,5],
    [0,6,3],[6,4,3],[1,2,7],[7,2,5]].map(key));
  const a=g.attributes.position,idx=g.index,eps=.0002,ids=[];
  for(let i=0;i<a.count;i++){
    const [t,d]=local(a.getX(i),a.getZ(i)),y=a.getY(i);
    const k=corners.findIndex(([ct,cd,cy])=>Math.abs(t-ct)<eps&&Math.abs(d-cd)<eps&&Math.abs(y-cy)<eps);
    if(k<0)return false;
    ids.push(k);
  }
  if(idx.count!==24)return false;
  for(let i=0;i<idx.count;i+=3){
    const face=[ids[idx.getX(i)],ids[idx.getX(i+1)],ids[idx.getX(i+2)]];
    if(face.some(k=>k===undefined)||!expected.delete(key(face)))return false;
  }
  return expected.size===0;
}

// The two rake bands must follow the planned gable slopes, including the
// narrow returns. Equal LODs and aggregate bounds alone allow displaced stone.
function validBakedRakeEnvelope(g,p,local){
  const {start,end,near,far,eave,ridge}=p.roof,mid=(near+far)/2;
  const depth=[near+.25,mid,far-.25],eps=.0002;
  const corners=[],quads=[];
  for(const [outer,inner] of [[start-.018,start],[end+.018,end]]){
    const base=corners.length;
    for(const t of [outer,inner])for(const d of depth){
      const top=eave+(ridge-eave)*(1-Math.abs(d-mid)/((far-near)/2));
      corners.push([t,d,top],[t,d,top-.16]);
    }
    for(let i=0;i<2;i++){
      const a=base+2*i,b=a+1,c=a+2,d=a+3;
      quads.push([a,b,d,c],[a,a+6,c+6,c],[b,d,d+6,b+6]);
    }
    quads.push([base,base+1,base+7,base+6],[base+4,base+10,base+11,base+5]);
  }
  const a=g.attributes.position,idx=g.index,ids=[];
  for(let i=0;i<a.count;i++){
    const [t,d]=local(a.getX(i),a.getZ(i)),y=a.getY(i);
    const k=corners.findIndex(([ct,cd,cy])=>Math.abs(t-ct)<eps&&Math.abs(d-cd)<eps&&Math.abs(y-cy)<eps);
    if(k<0)return false;
    ids.push(k);
  }
  const key=f=>f.slice().sort((a,b)=>a-b).join(',');
  const faces=new Set();
  if(idx.count!==96)return false;
  for(let i=0;i<idx.count;i+=3){
    const f=[ids[idx.getX(i)],ids[idx.getX(i+1)],ids[idx.getX(i+2)]];
    if(f.some(k=>k===undefined)||new Set(f).size!==3||faces.has(key(f)))return false;
    faces.add(key(f));
  }
  for(const [a,b,c,d] of quads){
    const pairs=[[[a,b,c],[a,c,d]],[[a,b,d],[b,c,d]]];
    const pair=pairs.find(pair=>pair.every(f=>faces.has(key(f))));
    if(!pair)return false;
    for(const f of pair)faces.delete(key(f));
  }
  return faces.size===0;
}

// The two roof GLBs intentionally contain only untextured dielectric PBR
// materials. Reject an incompatible cached export before generating the
// metric procedural maps: a hidden normal/displacement/alpha map or a
// changed metallic/emissive finish could invalidate the visual replacement
// even though every position and support ray still passes.
function validBakedRoofFinish(m,name){
  const expectedRoughness=name==='South wing stone rake bands'?.9:.85;
  if(!Number.isFinite(m.roughness)||Math.abs(m.roughness-expectedRoughness)>1e-6||
     m.metalness!==0||!m.emissive||![m.emissive.r,m.emissive.g,m.emissive.b].every(v=>v===0)||
     !Number.isFinite(m.emissiveIntensity))return false;
  return ['map','alphaMap','aoMap','lightMap','emissiveMap','bumpMap','normalMap',
    'displacementMap','roughnessMap','metalnessMap','envMap'].every(k=>m[k]==null);
}

function validateBakedRoof(T,p,scene,detail){
  const {start,end,near,far,eave,ridge}=p.roof;
  const expected=new Set(['South wing slate slopes','South wing brick gables','South wing folded ridge cap','South wing stone rake bands','South wing slate eave edging']);
  const names=new Set();let valid=true,triangles=0;
  scene.updateMatrixWorld(true);
  const [ax,az]=p.at(0,0),[bx,bz]=p.at(1,0),[cx,cz]=p.at(0,-1);
  const local=(x,z)=>[(x+CENTER[0]-ax)*(bx-ax)+(z+CENTER[1]-az)*(bz-az),
    (x+CENTER[0]-ax)*(cx-ax)+(z+CENTER[1]-az)*(cz-az)];
  scene.traverse(o=>{
    // Raycaster ignores visibility and material opacity. Reject assets that
    // pass a geometric probe but would disappear in the actual renderer.
    if(!o.visible||!o.layers.isEnabled(0)||o.matrixWorld.elements.some((v,i)=>!Number.isFinite(v)||Math.abs(v-(i%5===0?1:0))>1e-6))valid=false;
    if(!o.isMesh){if(!o.isGroup&&!o.isScene&&o.type!=='Object3D')valid=false;return;}
    // GLTFLoader sanitizes node names; material labels survive unchanged.
    const g=o.geometry,m=o.material,name=m?.name,a=g?.attributes?.position,n=g?.attributes?.normal;
    if(!expected.has(name)||names.has(name)||!a||!n||a.itemSize!==3||n.itemSize!==3||a.count!==n.count||
      !g.index||g.index.count%3||g.drawRange.start!==0||g.drawRange.count<g.index.count||
      !isOpaqueFilledSurface(m)||m.side!==T.FrontSide||!m.isMeshStandardMaterial||
      !validBakedRoofFinish(m,name)||
      ![m.color.r,m.color.g,m.color.b].every(v=>Number.isFinite(v)&&v>=0&&v<=1)){valid=false;return;}
    if(!validBakedRoofColors(g,m,name,detail)||!validBakedRoofFaces(g,name,detail,p.roof)||
       (name==='South wing slate slopes'&&!validBakedSlateEnvelope(g,p,local))||
       (name==='South wing brick gables'&&!validBakedGableEnvelope(g,p,local,detail))||
       (name==='South wing slate eave edging'&&!validBakedEaveEnvelope(g,p,local))||
       (name==='South wing folded ridge cap'&&!validBakedRidgeEnvelope(g,p,local))||
       (name==='South wing stone rake bands'&&!validBakedRakeEnvelope(g,p,local))){valid=false;return;}
    names.add(name);triangles+=g.index.count/3;
    for(let i=0;i<g.index.count;i++)if(!Number.isInteger(g.index.getX(i))||g.index.getX(i)<0||g.index.getX(i)>=a.count)valid=false;
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),y=a.getY(i),z=a.getZ(i),[t,d]=local(x,z);
      if(![x,y,z].every(Number.isFinite)||t<start-.025||t>end+.025||d<near-.001||d>far+.001||
        y<eave-.001||y>ridge+.066||
        Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)>1e-4||
        ![n.getX(i),n.getY(i),n.getZ(i)].every(Number.isFinite))valid=false;
    }
  });
  if(!valid||names.size!==expected.size||triangles!==(detail==='high'?4663:66))return null;
  const box=new T.Box3().setFromObject(scene);
  if(Math.abs(box.min.y-eave)>1e-4||Math.abs(box.max.y-ridge-.065)>1e-4)return null;
  // Confirm the baked bearing and datum against the mapped roof plan.
  for(let i=1;i<=9;i++)for(const d of [2,4,6,8]){
    const [x,z]=p.at(start+(end-start)*i/10,-d);
    const hit=new T.Raycaster(new T.Vector3(x-CENTER[0],50,z-CENTER[1]),new T.Vector3(0,-1,0)).intersectObject(scene,true)[0];
    const y=eave+(ridge-eave)*(1-Math.abs(d-(near+far)/2)/((far-near)/2));
    if(!hit||hit.object.material?.name!=='South wing slate slopes'||Math.abs(hit.point.y-y)>1e-4)return null;
  }
  return true;
}

// The three trim primitives deliberately share the exact expanded surface
// at both distances. Validate the pair, not just each standalone roof, so
// a mismatched cached or regenerated GLB cannot pop at the LOD boundary.
function sameBakedRoofSilhouette(high,low){
  const names=['South wing folded ridge cap','South wing stone rake bands','South wing slate eave edging'];
  const collect=scene=>{const meshes=new Map();scene.traverse(o=>{if(o.isMesh)meshes.set(o.material.name,o);});return meshes;};
  const a=collect(high),b=collect(low);
  for(const name of names){
    const x=a.get(name),y=b.get(name);
    if(!x||!y||!x.material.color.equals(y.material.color)||
       x.material.roughness!==y.material.roughness||x.material.metalness!==y.material.metalness)return false;
    const g=x.geometry,k=y.geometry;
    if(g.index.count!==k.index.count)return false;
    for(let i=0;i<g.index.count;i++){
      const j=g.index.getX(i),l=k.index.getX(i);
      for(const attr of ['position','normal']){
        const p=g.attributes[attr],q=k.attributes[attr];
        if(p.getX(j)!==q.getX(l)||p.getY(j)!==q.getY(l)||p.getZ(j)!==q.getZ(l))return false;
      }
    }
  }
  return true;
}

// Compare the visible linear-RGB slate tint using the actual packed high
// vertex colors and indexed triangle areas. A valid but stale low material
// must not brighten or darken the entire roof at the distance threshold.
// Half a quantization step in the 8-bit neutral shade is the export budget.
function sameBakedSlateTint(high,low){
  const find=scene=>{let mesh;scene.traverse(o=>{if(o.isMesh&&o.material.name==='South wing slate slopes')mesh=o;});return mesh;};
  const h=find(high),l=find(low);
  if(!h||!l||h.material.roughness!==l.material.roughness||h.material.metalness!==l.material.metalness)return false;
  const g=h.geometry,a=g.attributes.position,c=g.attributes.color,idx=g.index;
  let area=0,weighted=0;
  for(let i=0;i<idx.count;i+=3){
    const j=idx.getX(i),k=idx.getX(i+1),n=idx.getX(i+2);
    const ux=a.getX(k)-a.getX(j),uy=a.getY(k)-a.getY(j),uz=a.getZ(k)-a.getZ(j);
    const vx=a.getX(n)-a.getX(j),vy=a.getY(n)-a.getY(j),vz=a.getZ(n)-a.getZ(j);
    const w=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx);
    area+=w;weighted+=w*(c.getX(j)+c.getX(k)+c.getX(n))/3;
  }
  if(!Number.isFinite(weighted)||!Number.isFinite(area)||area<=0)return false;
  const mean=weighted/area;
  return ['r','g','b'].every(k=>Math.abs(l.material.color[k]-h.material.color[k]*mean)<=h.material.color[k]*(.5/255+1e-6)+1e-7);
}

// Both detached decoded GLBs must pass before either is parented.
export function attachCampusSuzzalloBakedRoofLOD(T,entry,highScene,lowScene){
  if(!highScene?.isObject3D||!lowScene?.isObject3D||
     highScene===lowScene||highScene.parent||lowScene.parent||
     highScene===entry?.mesh||lowScene===entry?.mesh)return null;
  const supported=supportedCampusSuzzalloRoof(T,entry);if(!supported)return null;
  const {p,model,probes}=supported;
  if(!validateBakedRoof(T,p,highScene,'high')||!validateBakedRoof(T,p,lowScene,'low')||
     !sameBakedRoofSilhouette(highScene,lowScene)||!sameBakedSlateTint(highScene,lowScene))return null;
  addRoofSurfaceDetails(T,p,[highScene,lowScene],true);
  const {start,end,near,far,eave}=p.roof;
  const [x,z]=p.at((start+end)/2,-(near+far)/2);
  const root=new T.Group();root.name=ROOF_NAME;
  const lod=new T.LOD();lod.name='Baked south roof distance detail';
  lod.position.set(x-CENTER[0],eave,z-CENTER[1]);
  for(const [scene,detail,distance,hysteresis] of [[highScene,'high',0,0],[lowScene,'low',85,.12]]){
    const level=new T.Group();level.name='Baked south roof '+detail;
    level.position.copy(lod.position).negate();
    level.add(scene);lod.addLevel(level,distance,hysteresis);
  }
  lod.levels[1].object.visible=false;
  root.userData={osmId:'relation/2955450',visualOnly:true,sourceRoof:SOURCE_ROOF,probes,estimated:true,detail:'auto',baked:true};
  root.add(lod);applyCampusRoofShadowPolicy(root,supported.shadowPolicy);
  model.add(root);model.updateMatrixWorld(true);return root;
}


// Use the existing engine GLTFLoader; this helper owns only the two roof
// requests. Coalesce repeated requests for the same authoritative model,
// and never attach to an entry replaced during asynchronous loading.
// Match the authoritative post-load registry, not a name-only search. An
// alias or a duplicate registered visual must fail closed even if its OSM
// ring happens to be valid. Allen's separate mapped building is unaffected.
export function selectRegisteredCampusSuzzallo(entries){
  if(!Array.isArray(entries))return null;
  // Treat legacy/case/path variants as duplicate evidence, never as valid
  // replacements. Only the exact authoritative registry shape may attach.
  // An unrelated OSM way with the same numeric ID is a different namespace.
  const normalized=value=>typeof value==='string'?value.trim().toLowerCase():'';
  const candidates=entries.filter(e=>e&&(
    normalized(e.id)==='relation/2955450'||
    (e.osmType==='relation'&&(e.id===2955450||normalized(e.id)==='2955450'))||
    normalized(e.name)==='suzzallo library'||
    normalized(e.glbFile).split('/').pop()==='suzzallo-library.glb'));
  if(candidates.length!==1)return null;
  const entry=candidates[0];
  if(!planCampusSuzzalloRoof(entry)||!entry.mesh?.isObject3D||
     entries.some(e=>e!==entry&&e?.mesh===entry.mesh))return null;
  return entry;
}


// Estimated open sheet gutters for the 1935 south wing. The contractor confirms
// gutter roofing replacement, not the exact location, material or dimensions.
// Guard both expanded strips against the mapped outer ring and courtyard.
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

function attachEstimatedSuzzalloGutters(T,entry,root){
  if(!root||root.parent!==entry?.mesh||root.getObjectByName('Estimated south roof gutters'))return root;
  const model=entry.mesh,p=planCampusSuzzalloRoof(entry);
  if(!p)return root;
  const data=planSuzzalloGutterMesh(p,[model.position.x+root.position.x,model.position.z+root.position.z]);
  if(!data)return root;
  // Outside the candidate's slate footprint: authorize only the existing flat supporting roof.
  const heights=[],shadowPolicy={castShadow:false,receiveShadow:false};
  for(const [x,z] of data.probes){
    const hit=new T.Raycaster(new T.Vector3(x,model.position.y+50,z),new T.Vector3(0,-1,0)).intersectObject(model,true)[0];
    const mat=hit&&(Array.isArray(hit.object.material)?hit.object.material[hit.face.materialIndex]:hit.object.material);
    if(!hit||mat?.name!==SOURCE_ROOF||!isOpaqueFilledSurface(mat)||!hit.object.layers.isEnabled(0))return root;
    for(let o=hit.object;o;o=o.parent)if(!o.visible)return root;
    shadowPolicy.castShadow ||= hit.object.castShadow===true;
    shadowPolicy.receiveShadow ||= hit.object.receiveShadow===true;
    heights.push(hit.point.y-model.position.y);
  }
  const fitted=fitSuzzalloGutterSupport(data,heights);if(!fitted)return root;
  const compact=compactSuzzalloGutterMesh(data,fitted.positions);if(!compact)return root;
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(compact.positions,3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute(compact.normals,3));
  const colors=gutterChannelColors(compact);if(!colors){geometry.dispose();return root;}
  geometry.setAttribute('color',new T.BufferAttribute(colors,3,true));
  geometry.setIndex(new T.BufferAttribute(compact.indices,1));geometry.computeBoundingBox();geometry.computeBoundingSphere();
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color:0x565c55,roughness:.82,metalness:.25,side:T.FrontSide,vertexColors:true}));
  mesh.name='Estimated south roof gutters';mesh.userData={visualOnly:true,estimated:true,supportProbes:data.probes.length,supportOffsets:fitted.offsets};
  applyCampusRoofShadowPolicy(mesh,shadowPolicy);
  root.add(mesh);root.updateMatrixWorld(true);return root;
}

// Shared engine owner calls this after the existing landmark asset queue.
// No new registration, scene root, obstacle, label or terrain change.
export function loadRegisteredCampusSuzzalloRoofLOD(T,entries,loader,options={}){
  const entry=selectRegisteredCampusSuzzallo(entries);
  if(!entry)return Promise.resolve(null);
  return loadCampusSuzzalloBakedRoofLOD(T,entry,loader,{...options,registeredEntries:entries,includeGutters:options.includeGutters??true});
}

const pendingBakedRoofs=new WeakMap();
export function loadCampusSuzzalloBakedRoofLOD(T,entry,loader,{
  highURL='assets/buildings/gothic/suzzallo-south-roof-high.glb',
  lowURL='assets/buildings/gothic/suzzallo-south-roof-low.glb',
  timeoutMs=15000,fallbackOnLoadError=false,registeredEntries=null,fetcher=null,includeGutters=false
}={}){
  const model=entry?.mesh;
  if((registeredEntries!==null&&selectRegisteredCampusSuzzallo(registeredEntries)!==entry)||
     !planCampusSuzzalloRoof(entry)||!model?.isObject3D||
     model.getObjectByName(ROOF_NAME)||
     (fetcher===null?typeof loader?.loadAsync!=='function':
      typeof fetcher!=='function'||typeof loader?.parseAsync!=='function')||
     typeof highURL!=='string'||typeof lowURL!=='string'||!highURL||!lowURL||highURL===lowURL||
     !Number.isFinite(timeoutMs)||timeoutMs<=0||timeoutMs>60000||typeof fallbackOnLoadError!=='boolean'||typeof includeGutters!=='boolean')
    return Promise.resolve(null);
  const pending=pendingBakedRoofs.get(model);
  // A request with a different source or failure policy must not inherit
  // another caller's success, timeout, or procedural fallback. Keep the
  // existing in-flight pair atomic; the conflicting caller can retry.
  if(pending)return pending.entry===entry&&pending.loader===loader&&
    pending.highURL===highURL&&pending.lowURL===lowURL&&
    pending.timeoutMs===timeoutMs&&pending.fallbackOnLoadError===fallbackOnLoadError&&
    pending.registeredEntries===registeredEntries&&pending.fetcher===fetcher&&pending.includeGutters===includeGutters
    ?pending.promise:Promise.resolve(null);
  const parent=model.parent;
  // Optional assets must not hold the public startup hostage. The existing
  // loader may not expose cancellation; late completions never attach.
  let timer;
  // Match the engine's bounded fetch + parseAsync transport when requested.
  // Unlike loadAsync, the download of an abandoned pair can be cancelled.
  // Parsing may already be in progress; the race still prevents late mounts.
  const controller=fetcher===null?null:new AbortController();
  const deadline=new Promise(resolve=>{timer=setTimeout(()=>{controller?.abort();resolve(null);},timeoutMs);});
  const load=url=>Promise.resolve().then(async()=>{
    if(!controller)return loader.loadAsync(url);
    const response=await fetcher(url,{signal:controller.signal});
    if(!response?.ok)throw Error('Roof asset HTTP '+response?.status);
    const bytes=await response.arrayBuffer();
    if(controller.signal.aborted)throw Error('Roof asset download cancelled');
    // Both checked-in GLBs are self-contained. Preserve the original URL
    // directory as the loader resource base, as the shared queue does.
    return loader.parseAsync(bytes,url.slice(0,url.lastIndexOf('/')+1));
  });
  // A single transport failure is enough to rule out an atomic baked pair.
  // Do not wait for the sibling request to hang until the deadline.
  const requests=Promise.all([load(highURL),load(lowURL)]).catch(()=>null);
  const finish=root=>{if(root&&includeGutters){try{attachEstimatedSuzzalloGutters(T,entry,root);}catch{/* Optional estimated trim must not break the validated roof. */}}return root;};
  const promise=Promise.race([requests,deadline]).then(result=>{
    if(entry.mesh!==model||model.parent!==parent||
       (registeredEntries!==null&&selectRegisteredCampusSuzzallo(registeredEntries)!==entry))return null;
    if(!result){
      // Explicit integration opt-in: regenerate the very same guarded
      // near/far visual geometry on transport failure, not on invalid GLBs.
      if(!fallbackOnLoadError)return null;
      const root=attachCampusSuzzalloRoof(T,entry,{detail:'auto'});
      if(root)root.userData.transportFallback=true;
      return finish(root);
    }
    const [high,low]=result;
    return finish(attachCampusSuzzalloBakedRoofLOD(T,entry,high?.scene,low?.scene));
  }).catch(()=>null).finally(()=>{
    clearTimeout(timer);controller?.abort();pendingBakedRoofs.delete(model);
  });
  pendingBakedRoofs.set(model,{entry,loader,highURL,lowURL,timeoutMs,fallbackOnLoadError,registeredEntries,fetcher,includeGutters,promise});
  return promise;
}
