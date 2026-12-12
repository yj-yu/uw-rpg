// Raitt Hall, OSM way 26447626. Reference-only photographs; no copied pixels.
// Reuses the existing UW building shell, material palette and Quad-edge algorithm
// from tools/buildings/build_smith_hall.py (blob 0b8e30fc60e7ba3a4debba7946b78fd985dfaa9f).
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
export function refineRaitt(bytes,building,placement,variant='dormers'){
  if(!['portal','dormers'].includes(variant))throw Error('Unknown Raitt variant');
  const fail=(ok,msg)=>{if(!ok)throw Error(msg)};
  fail(building?.id===26447626&&building.tags?.name==='Raitt Hall'&&placement?.osm_id===26447626&&placement.file==='raitt-hall.glb','Raitt identity changed');
  const ring=building.points,center=placement.center;
  fail(ring.length===18&&ring[0].every((x,i)=>x===ring.at(-1)[i])&&center[0]===49.359&&center[1]===-325.875,'Raitt ring/anchor changed');
  const local=ring.slice(0,-1).map(([x,z])=>[x-center[0],center[1]-z]);
  const edges=local.map((p,i)=>[p,local[(i+1)%local.length]]);
  if(edges.reduce((sum,[a,b])=>sum+a[0]*b[1]-a[1]*b[0],0)<0)edges.forEach(e=>e.reverse());
  const lawn=[38-center[0],center[1]+225];
  const front=edges.map(([a,b])=>{
    const delta=b.map((x,i)=>x-a[i]),len=Math.hypot(...delta),t=delta.map(x=>x/len),mid=a.map((x,i)=>(x+b[i])/2),v=lawn.map((x,i)=>x-mid[i]);
    return {len,t,mid,score:Math.max(0,(t[1]*v[0]-t[0]*v[1])/Math.hypot(...v))*len};
  }).sort((a,b)=>b.score-a.score)[0];
  const bays=Math.round(front.len/3.4),bay=front.len/bays,entry=(Math.floor(bays/2)+.5)*bay-front.len/2;
  const portal=front.mid.map((x,i)=>x+front.t[i]*entry),t=front.t,inward=[-t[1],t[0]];
  // Preserve the existing authored entry alignment rather than claim a surveyed facade.
  const world=(u,y,d)=>[portal[0]+u*t[0]+d*inward[0],y,-(portal[1]+u*t[1]+d*inward[1])];
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  fail(dv.getUint32(0,true)===0x46546c67&&dv.getUint32(4,true)===2&&dv.getUint32(8,true)===bytes.length,'Bad source GLB');
  const n=dv.getUint32(12,true),binStart=28+n;
  fail(dv.getUint32(16,true)===0x4e4f534a&&dv.getUint32(24+n,true)===0x004e4942&&binStart+dv.getUint32(20+n,true)===bytes.length,'Bad source GLB chunks');
  let s='';for(let i=20;i<20+n;i+=4096)s+=String.fromCharCode(...bytes.slice(i,Math.min(i+4096,20+n)));
  const j=JSON.parse(s),mesh=j.meshes[0],original=bytes.slice(binStart);
  fail(j.scenes[j.scene].nodes.length===1&&j.nodes.length===1&&j.nodes[0].mesh===0&&!j.nodes[0].matrix&&!j.nodes[0].translation&&!j.nodes[0].rotation&&!j.nodes[0].scale&&mesh.primitives.length===6,'Unexpected native scene');
  fail(j.materials.map(x=>x.name).join('|')==='Red brick|Buff cast stone|Recessed brick spandrels|Dark leaded glazing|Door panels|Green-gray roofing','Native materials changed');
  const door=j.accessors[mesh.primitives[4].attributes.POSITION];
  const p=world(0,2,-.49);
  fail([0,2].every(k=>p[k]>=door.min[k]&&p[k]<=door.max[k]),'Authored portal no longer aligns');
  const groups=new Map(),cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  function tri(mat,a,b,c){
    const q=[a,b,c].map(v=>world(...v)),u=q[1].map((x,i)=>x-q[0][i]),v=q[2].map((x,i)=>x-q[0][i]),normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...normal);
    fail(l>1e-8&&q.flat().every(Number.isFinite),'Degenerate gable triangle');
    const g=groups.get(mat)??{pos:[],nor:[]};groups.set(mat,g);
    for(const x of q){g.pos.push(...x);g.nor.push(...normal.map(n=>n/l))}
  }
  function prism(mat,poly,frontD,backD){
    fail(backD>frontD,'Invalid depth');
    // Counterclockwise profile; ear clipping keeps the stepped shoulders watertight.
    if(poly.reduce((s,a,i)=>s+a[0]*poly[(i+1)%poly.length][1]-a[1]*poly[(i+1)%poly.length][0],0)<0)poly=[...poly].reverse();
    const ids=poly.map((_,i)=>i),tris=[];
    while(ids.length>3){
      let ear=false;
      for(let k=0;k<ids.length;k++){
        const ia=ids[(k+ids.length-1)%ids.length],ib=ids[k],ic=ids[(k+1)%ids.length],a=poly[ia],b=poly[ib],c=poly[ic];
        if(cross(a,b,c)<=1e-9)continue;
        if(ids.some(i=>i!==ia&&i!==ib&&i!==ic&&cross(a,b,poly[i])>=-1e-9&&cross(b,c,poly[i])>=-1e-9&&cross(c,a,poly[i])>=-1e-9))continue;
        tris.push([ia,ib,ic]);ids.splice(k,1);ear=true;break;
      }
      fail(ear,'Cannot triangulate gable profile');
    }
    tris.push(ids);
    for(const [a,b,c] of tris){tri(mat,[...poly[a],frontD],[...poly[b],frontD],[...poly[c],frontD]);tri(mat,[...poly[c],backD],[...poly[b],backD],[...poly[a],backD])}
    for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];tri(mat,[...a,frontD],[...a,backD],[...b,backD]);tri(mat,[...a,frontD],[...b,backD],[...b,frontD])}
  }
  const rect=(mat,x,y,w,h,f,b)=>prism(mat,[[x-w/2,y],[x+w/2,y],[x+w/2,y+h],[x-w/2,y+h]],f,b);
  if(variant==='dormers'){
    // UW Facilities historical research, p. 20: four small gabled projections
    // visible along the long elevation. Spacing and dimensions are estimates.
    // The entrance gable in the historic view is on the short end; do not add
    // the previous portal-gable variant to the placeholder long-side doorway.
    fail(front.len>46&&front.len<47&&front.t[0]>.7&&front.t[1]>.69,'Long roof edge changed');
    const inside=(x,z)=>{let c=false;for(let i=0,k=local.length-1;i<local.length;k=i++){const [a,b]=[local[i],local[k]];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
    const roof=j.accessors[mesh.primitives[5].attributes.POSITION];
    // The roof junction is an inferred construction detail, not a surveyed feature.
    // Sample the actual native roof triangles instead of assuming a pitch.
    const rp=mesh.primitives[5],ri=j.accessors[rp.indices],rv=j.bufferViews[roof.bufferView],iv=j.bufferViews[ri.bufferView];
    fail(roof.componentType===5126&&roof.type==='VEC3'&&ri.componentType===5123&&ri.count%3===0&&!rv.byteStride&&!iv.byteStride,'Unsupported native roof layout');
    const roofPoint=i=>[0,1,2].map(k=>dv.getFloat32(binStart+(rv.byteOffset??0)+(roof.byteOffset??0)+i*12+k*4,true));
    const rt=Array.from({length:ri.count/3},(_,i)=>[0,1,2].map(k=>roofPoint(dv.getUint16(binStart+(iv.byteOffset??0)+(ri.byteOffset??0)+(i*3+k)*2,true))));
    function roofY(u,d){
      const [x,,z]=world(u,0,d),ys=[];
      for(const [a,b,c] of rt){
        const det=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);
        if(Math.abs(det)<1e-8)continue;
        const s=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/det,t=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/det;
        if(s>=-1e-6&&t>=-1e-6&&s+t<=1+1e-6)ys.push(s*a[1]+t*b[1]+(1-s-t)*c[1]);
      }
      fail(ys.length>0,'Dormer flashing has no native roof support');
      return Math.max(...ys);
    }
    function flashing(u0,u1,d0,d1){
      // Follow the actual roof at a maximum 0.45 m spacing. Sink the lower
      // face 15 mm into the roof rather than leave a visibly floating strip.
      // Dimensions are inferred; the underlying native mesh stays unchanged.
      const nu=Math.ceil((u1-u0)/.45),nd=Math.ceil((d1-d0)/.45);
      const grid=Array.from({length:nu+1},(_,i)=>Array.from({length:nd+1},(_,k)=>{
        const u=u0+(u1-u0)*i/nu,d=d0+(d1-d0)*k/nd,y=roofY(u,d);
        return {u,d,y,top:[u,y+.045,d],bottom:[u,y-.015,d]};
      }));
      const wall=(a,b)=>{tri(5,b.top,a.top,a.bottom);tri(5,b.top,a.bottom,b.bottom);};
      for(let i=0;i<nu;i++)for(let k=0;k<nd;k++){
        const a=grid[i][k],b=grid[i+1][k],c=grid[i+1][k+1],d=grid[i][k+1];
        // A crease through a tile would invalidate a linear roof fit. Reject
        // a source change rather than silently bridge across the roof.
        for(const [v,w,x] of [[a,b,c],[a,c,d]]){
          const u=(v.u+w.u+x.u)/3,depth=(v.d+w.d+x.d)/3;
          fail(Math.abs(roofY(u,depth)-(v.y+w.y+x.y)/3)<.012,'Flashing crosses a native roof crease');
          tri(5,v.top,w.top,x.top);tri(5,x.bottom,w.bottom,v.bottom);
        }
        if(k===0)wall(a,b);
        if(i===nu-1)wall(b,c);
        if(k===nd-1)wall(c,d);
        if(i===0)wall(d,a);
      }
    }
    const shifts=[-15,-5,5,15].map(v=>v-entry);
    for(const x of shifts){
      const poly=[[x-1.03,15.05],[x+1.03,15.05],[x+1.03,17.35],[x,18.8],[x-1.03,17.35]];
      prism(0,poly,.50,4.35);
      // Narrow stone verge, pitched roofing and recessed glazing panels.
      prism(5,[[x-1.16,17.30],[x,18.99],[x+1.16,17.30],[x+1.03,17.30],[x,18.78],[x-1.03,17.30]],.58,4.45);
      for(const sign of [-1,1]){
        const a=[x+sign*1.03,17.35],b=[x,18.8],q=[sign*.12,.12];
        prism(1,[a,b,[b[0]+q[0],b[1]+q[1]],[a[0]+q[0],a[1]+q[1]]],.37,.58);
      }
      rect(1,x,15.78,1.28,1.55,.35,.51);
      rect(3,x,15.96,.98,1.18,.29,.36);
      rect(1,x,15.91,.07,1.26,.22,.31);
      // Historic south view p. 20: small crest ornament and divided glazing.
      // Sizes are estimates; reuse native stone, with a recessed split transom.
      prism(1,[[x-.105,18.91],[x+.105,18.91],[x+.105,19.02],[x,19.28],[x-.105,19.02]],.40,.78);
      for(const sign of [-1,1])rect(1,x+sign*.2625,16.49,.455,.07,.235,.31);
      rect(1,x,15.63,1.40,.15,.25,.50);
      // Historic south photograph (1958, p. 20) shows pale raised window
      // surrounds. These shallow terracotta jambs and drip hood approximate
      // that relief; sizes are estimates and the native palette is retained.
      for(const sign of [-1,1])rect(1,x+sign*.615,15.78,.10,1.39,.25,.39);
      rect(1,x,17.17,1.42,.105,.19,.39);
      // Apron plus two side strips end where the native roof meets the dormer eaves.
      flashing(x-1.23,x+1.23,.20,.50);
      flashing(x-1.23,x-1.04,.50,2.48);
      flashing(x+1.04,x+1.23,.50,2.48);
    }
    // Check every appended position against the mapped building and original
    // roof bounding box. No new ground collision or out-of-footprint geometry.
    for(const g of groups.values())for(let i=0;i<g.pos.length;i+=3){
      const p=g.pos.slice(i,i+3);
      fail(inside(p[0],-p[2]),'Dormer outside OSM footprint');
      fail(p[0]>=roof.min[0]-.01&&p[0]<=roof.max[0]+.01&&p[2]>=roof.min[2]-.01&&p[2]<=roof.max[2]+.01,'Dormer outside native roof extent');
    }
  }else{
  // Observed stepped shoulders, pale stone edging, and small rectangular openings.
  // All dimensions and the roof tie-in are modeled estimates in metres.
  const profile=[[-2.5,14.68],[2.5,14.68],[2.5,15.45],[1.9,15.45],[1.9,16.12],[1.32,16.12],[0,18.55],[-1.32,16.12],[-1.9,16.12],[-1.9,15.45],[-2.5,15.45]];
  prism(0,profile,-.23,.42);
  // Closed green-gray cross-gable volume, recessed behind the front stonework.
  prism(5,[[-1.32,16.12],[1.32,16.12],[0,18.55]],.38,4.4);
  for(let i=2;i<profile.length-1;i++){
    const a=profile[i],b=profile[i+1],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),q=[dy/l*.16,-dx/l*.16];
    prism(1,[a,b,[b[0]+q[0],b[1]+q[1]],[a[0]+q[0],a[1]+q[1]]],-.36,.5);
  }
  rect(1,0,18.49,.22,.32,-.37,.28);
  rect(1,0,14.78,5.06,.18,-.38,-.18);
  for(const x of [-.76,0,.76]){
    rect(1,x,15.05,.64,.71,-.31,-.20);
    rect(3,x,15.14,.43,.52,-.345,-.30);
  }
  }
  const added=[...groups.values()].reduce((s,g)=>s+g.pos.length/9,0);
  const oldTriangles=mesh.primitives.reduce((s,p)=>s+j.accessors[p.indices].count/3,0);
  let offset=original.length;const chunks=[original],all=[];
  function floatAccessor(values,isPosition){
    const data=new Uint8Array(values.length*4),dv=new DataView(data.buffer);values.forEach((v,i)=>dv.setFloat32(i*4,v,true));
    const view=j.bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length,target:34962})-1;
    chunks.push(data);offset+=data.length;
    const a={bufferView:view,componentType:5126,count:values.length/3,type:'VEC3'};
    if(isPosition){a.min=[0,1,2].map(k=>Math.min(...values.filter((_,i)=>i%3===k)));a.max=[0,1,2].map(k=>Math.max(...values.filter((_,i)=>i%3===k)));all.push(...values)}
    return j.accessors.push(a)-1;
  }
  // Index only the preferred dormer overlay. Key exact float32 bit patterns,
  // including normals, to preserve hard edges and all triangle corners.
  // The archival portal stays byte-identical; material boundaries stay separate.
  function indexed(g){
    const map=new Map(),pos=[],nor=[],ids=[],bits=new DataView(new ArrayBuffer(24));
    for(let i=0;i<g.pos.length;i+=3){
      for(let k=0;k<3;k++){bits.setFloat32(k*4,g.pos[i+k],true);bits.setFloat32((k+3)*4,g.nor[i+k],true);}
      const key=Array.from({length:6},(_,k)=>bits.getUint32(k*4,true)).join(',');
      let id=map.get(key);
      if(id===undefined){id=pos.length/3;map.set(key,id);pos.push(...g.pos.slice(i,i+3));nor.push(...g.nor.slice(i,i+3));}
      ids.push(id);
    }
    fail(pos.length/3<=65535,'Dormer vertex index overflow');
    return {pos,nor,ids};
  }
  function indexAccessor(ids){
    const size=ids.length*2,padded=(size+3)&~3,data=new Uint8Array(padded),dv=new DataView(data.buffer);
    ids.forEach((v,i)=>dv.setUint16(i*2,v,true));
    const view=j.bufferViews.push({buffer:0,byteOffset:offset,byteLength:size,target:34963})-1;
    chunks.push(data);offset+=padded;
    return j.accessors.push({bufferView:view,componentType:5123,count:ids.length,type:'SCALAR'})-1;
  }
  for(const [material,g] of groups){
    const v=variant==='dormers'?indexed(g):g;
    const primitive={attributes:{POSITION:floatAccessor(v.pos,true),NORMAL:floatAccessor(v.nor,false)},material,mode:4};
    if(v.ids)primitive.indices=indexAccessor(v.ids);
    mesh.primitives.push(primitive);
  }
  j.buffers[0].byteLength=offset;
  const js=JSON.stringify(j),jsonLength=(js.length+3)&~3;
  fail([...js].every(c=>c.charCodeAt(0)<128),'Non-ASCII source JSON');
  const out=new Uint8Array(28+jsonLength+offset),view=new DataView(out.buffer);
  for(const [i,v] of [[0,0x46546c67],[4,2],[8,out.length],[12,jsonLength],[16,0x4e4f534a],[20+jsonLength,offset],[24+jsonLength,0x004e4942]])view.setUint32(i,v,true);
  out.fill(32,20,20+jsonLength);for(let i=0;i<js.length;i++)out[20+i]=js.charCodeAt(i);
  let p0=28+jsonLength;for(const chunk of chunks){out.set(chunk,p0);p0+=chunk.length}
  fail(original.every((v,i)=>out[28+jsonLength+i]===v),'Native BIN changed');
  const minY=Math.min(...all.filter((_,i)=>i%3===1)),maxY=Math.max(...all.filter((_,i)=>i%3===1));
  fail(minY>=14.6&&maxY<22.8&&added>0,'Gable height exceeds existing silhouette');
  return {out,report:{osmId:26447626,variant,center,portal:world(0,0,0),originalBytes:bytes.length,retainedBinBytes:original.length,bytes:out.length,oldTriangles,addedTriangles:added,totalTriangles:oldTriangles+added,addedPrimitives:groups.size,minY,maxY}};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  const root=new URL('../../../',import.meta.url),read=p=>readFileSync(new URL(p,root));
  const source=read('assets/buildings/campus/raitt-hall.glb');
  const hash=createHash('sha1').update('blob '+source.length+'\0').update(source).digest('hex');
  if(hash!=='632e0834395152bf6dd4e30b77199233522ca5c3')throw Error('Native Raitt GLB changed; review before rebuilding');
  const world=JSON.parse(read('data/world.json')),manifest=JSON.parse(read('assets/buildings/campus/landmarks.json'));
  const args=process.argv.slice(2);if(new Set(args).size!==args.length||args.some(a=>!['--write','--dormers','--portal'].includes(a))||(args.includes('--portal')&&args.includes('--dormers')))throw Error('Usage: build-raitt-portal-gable.mjs [--dormers|--portal] [--write]');
  // The long-side portal is archival only; default to the reviewed dormers.
  const variant=args.includes('--portal')?'portal':'dormers';
  const result=refineRaitt(source,world.buildings.find(b=>b.id===26447626),manifest.models.find(b=>b.osm_id===26447626),variant);
  if(args.includes('--write'))writeFileSync(new URL(variant==='dormers'?'assets/buildings/gothic/raitt-roof-dormers-review.glb':'assets/buildings/gothic/raitt-portal-gable-review.glb',root),result.out);
  console.log(JSON.stringify(result.report));
}
