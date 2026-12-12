// Photo-guided Smith Hall roof courses on the existing UW metric GLB.
// OSM contributors (ODbL 1.0). Tile dimensions, relief and secondary slope are estimates.
// Original UW roof geometry and material reused; no photographic pixels or upstream imports.
const fail=(ok,msg)=>{if(!ok)throw Error(msg)};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const ring=[[29.97,-165.3],[40.62,-175.7],[72.66,-207.04],[70.6,-209.11],[78.22,-216.57],[85.72,-209.01],[86.71,-209.98],[89.3,-207.37],[91.91,-204.74],[90.36,-203.24],[95.64,-197.91],[83.14,-185.69],[85.11,-183.7],[83.47,-182.1],[81.6,-180.27],[79.1,-182.79],[56.97,-161.14],[45.35,-149.78],[43.64,-151.51],[32.64,-162.6],[29.97,-165.3]];
const center=[71.136,-187.277];
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,s)=>a.map(v=>v*s),lerp=(a,b,t)=>add(a,mul(sub(b,a),t));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const dist=(a,b)=>Math.hypot(...sub(a,b));
function parse(b){
 const d=new DataView(b.buffer,b.byteOffset,b.byteLength);
 fail(b.length>=28&&d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===b.length&&d.getUint32(16,true)===0x4e4f534a,'Invalid GLB');
 const n=d.getUint32(12,true),p=20+n;
 fail(n%4===0&&p+8<=b.length&&d.getUint32(p+4,true)===0x004e4942&&p+8+d.getUint32(p,true)===b.length,'Invalid BIN');
 let s='';for(let i=20;i<p;i+=8192)s+=String.fromCharCode(...b.subarray(i,Math.min(i+8192,p)));
 const j=JSON.parse(s),bin=b.subarray(p+8);
 fail(j.buffers.length===1&&j.buffers[0].byteLength===bin.length&&!j.buffers[0].uri,'Unsupported buffer');
 return {j,bin};
}
function inside(p){
 let hit=false;for(let i=0;i<ring.length-1;i++){const a=ring[i],b=ring[i+1];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit}
 return hit;
}
const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function crosses(a,b,c,d){
 const u=orient(a,b,c),v=orient(a,b,d),w=orient(c,d,a),x=orient(c,d,b);
 return u*v<0&&w*x<0;
}
function within(points){
 const poly=points.map(p=>[p[0]+center[0],p[2]+center[1]]);
 if(!poly.every(inside))return false;
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length];
  if(!inside(lerp(a,b,.5)))return false;
  for(let k=0;k<ring.length-1;k++)if(crosses(a,b,ring[k],ring[k+1]))return false;
 }
 return true;
}
export function buildSmithRoofCoursesUnpacked(input,world,manifest){
 const site=world.buildings.filter(b=>String(b.id)==='118781383');
 const model=manifest.models.filter(m=>String(m.osm_id)==='118781383');
 fail(site.length===1&&site[0].tags.name==='Smith Hall'&&same(site[0].points,ring)&&same(world.origin,[-122.308,47.655]),'Smith Hall OSM footprint changed');
 fail(model.length===1&&model[0].file==='smith-hall.glb'&&same(model[0].center,center)&&model[0].height===22&&manifest.models.filter(m=>m.file==='smith-hall.glb').length===1,'Smith Hall registration changed');
 const {j,bin}=parse(input),original=JSON.parse(JSON.stringify(j));
 fail(input.length===808280&&j.nodes.length===1&&j.nodes[0].name==='Smith Hall'&&j.nodes[0].mesh===0&&!j.nodes[0].translation&&!j.nodes[0].rotation&&!j.nodes[0].scale&&j.meshes.length===1&&j.meshes[0].primitives.length===6&&j.accessors.length===18&&j.bufferViews.length===18,'Unexpected native layout');
 const roof=j.meshes[0].primitives[5],a=j.accessors[15],iv=j.bufferViews[17],pv=j.bufferViews[15];
 fail(roof.material===5&&j.materials[5].name==='Green-gray roofing'&&same(roof.attributes,{POSITION:15,NORMAL:16})&&roof.indices===17&&a.count===18&&a.componentType===5126&&a.type==='VEC3'&&pv.byteLength===216&&j.accessors[17].count===24&&j.accessors[17].componentType===5123&&iv.byteLength===48,'Unexpected native roof');
 const d=new DataView(bin.buffer,bin.byteOffset,bin.byteLength);
 const ix=Array.from({length:24},(_,i)=>d.getUint16(iv.byteOffset+2*i,true));
 fail(same(ix,[2,10,13,2,13,5,3,12,16,3,16,7,6,15,9,6,9,0,1,4,8,11,17,14]),'Roof triangulation changed');
 const p=i=>[0,1,2].map(k=>d.getFloat32(pv.byteOffset+12*i+4*k,true));
 const [e0,r0,f0,e1,r1,f1]=[0,3,6,9,12,15].map(p);
 fail([e0,f0,e1,f1].every(v=>Math.abs(v[1]-15.4)<1e-5)&&r0[1]===22&&r1[1]===22&&dist(sub(e1,e0),sub(r1,r0))<1e-5&&dist(sub(f1,f0),sub(r1,r0))<1e-5,'Native roof plane changed');
 const positions=[],normals=[],colors=[],indices=[],counts=[],skips=[],ridgeCounts=[],eaveCounts=[],vergeCounts=[];
 for(const [side,[a,b,c,e]] of [[e0,e1,r0,r1],[f0,f1,r0,r1]].entries()){
  const length=dist(a,b),slope=dist(a,c),v=sub(b,a),w=sub(c,a);
  let normal=cross(v,w);normal=mul(normal,(normal[1]>0?1:-1)/Math.hypot(...normal));
  // Estimated tapered tile relief; not measured thickness.
  const point=(x,y,relief)=>add(lerp(lerp(a,b,x/length),lerp(c,e,x/length),y/slope),mul(normal,relief)).map(Math.fround);
  let made=0,discarded=0,eaves=0,verges=0;
  // Reference photograph shows staggered small rectangular courses, not surveyed dimensions.
  for(let row=0;row<Math.floor((slope-.25)/.43);row++){
   const low=.09+row*.43,high=Math.min(low+.41,slope-.13);
   for(let col=-1;col<Math.ceil(length/.67);col++){
    const x0=Math.max(.07,(col+(row%2)*.5)*.67+.009),x1=Math.min(length-.07,(col+1+(row%2)*.5)*.67-.009);
    if(x1-x0<.09)continue;
    const pts=[point(x0,low,.045),point(x1,low,.045),point(x1,high,.006),point(x0,high,.006)];
    if(!within(pts)){discarded++;continue}
    fail(pts.every((q,i)=>q.every(Number.isFinite)&&q[1]>15.4&&q[1]<22&&Math.abs(dot(sub(q,a),normal)-(i<2?.045:.006))<1e-4),'Tile outside native slope');
    const offset=positions.length/3,up=dot(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])),normal)>0;
    const local=up?[0,1,2,0,2,3]:[0,2,1,0,3,2];
    const face=cross(sub(pts[local[1]],pts[local[0]]),sub(pts[local[2]],pts[local[0]]));
    const tileNormal=mul(face,1/Math.hypot(...face)).map(Math.fround);
    fail(dot(tileNormal,normal)>.98&&dot(tileNormal,normal)<.9999,'Unexpected tile relief normal');
    for(let i=0;i<6;i+=3){const u=pts[local[i]],v=pts[local[i+1]],w=pts[local[i+2]],face=cross(sub(v,u),sub(w,u));fail(dot(face,normal)>1e-5&&dot(mul(face,1/Math.hypot(...face)),tileNormal)>.999999,'Degenerate or reversed tile')}
    // Mild deterministic color variation; existing native roof material still supplies the color.
    const tint=218+((row*37+(col+1)*19+side*13)%38);
    for(const [i,q] of pts.entries()){positions.push(...q);normals.push(...tileNormal);const edgeTint=i<2?tint-12:tint;colors.push(edgeTint,edgeTint,edgeTint,255)}
    indices.push(...local.map(i=>i+offset));made++;
    // Close exposed verge edges only; avoid the cost of closing every interior tile.
    // The 4 mm backing clearance is a model estimate, not a measured roof section.
    for(const [isEdge,edgeX,top0,top1,signX] of [[x0<=.071,x0,pts[0],pts[3],-1],[x1>=length-.071,x1,pts[1],pts[2],1]]){
     if(!isEdge)continue;
     const quad=[top0,top1,point(edgeX,high,.004),point(edgeX,low,.004)];
     fail(within(quad)&&quad.every(q=>q.every(Number.isFinite)&&q[1]>15.4&&q[1]<22),'Verge outside roof');
     const outward=mul(v,signX/Math.hypot(...v)),face=cross(sub(quad[1],quad[0]),sub(quad[2],quad[0]));
     const sign=dot(face,outward)>0?1:-1,nn=mul(face,sign/Math.hypot(...face)).map(Math.fround);
     fail(dot(nn,outward)>.9999,'Incorrect verge normal');
     const winding=sign>0?[0,1,2,0,2,3]:[0,2,1,0,3,2],start=positions.length/3;
     for(let k=0;k<6;k+=3){
      const f=cross(sub(quad[winding[k+1]],quad[winding[k]]),sub(quad[winding[k+2]],quad[winding[k]]));
      fail(dot(f,nn)>1e-7&&dot(mul(f,1/Math.hypot(...f)),nn)>.9999,'Invalid verge face');
     }
     for(const q of quad){positions.push(...q);normals.push(...nn);colors.push(tint-26,tint-26,tint-26,255);}
     indices.push(...winding.map(i=>i+start));verges++;
    }
    // Close the exposed lower edge of the first tile course. The backing
    // roof remains intact; the 4 mm bottom clearance is an estimate.
    if(row===0){
     const lip=[pts[0],pts[1],point(x1,low,.004),point(x0,low,.004)];
     fail(within(lip)&&lip.every(q=>q[1]>15.4&&q[1]<22),'Eave lip outside roof');
     const downhill=mul(w,-1/Math.hypot(...w));
     const face=cross(sub(lip[1],lip[0]),sub(lip[2],lip[0]));
     const sign=dot(face,downhill)>0?1:-1;
     const nn=mul(face,sign/Math.hypot(...face)).map(Math.fround);
     const order=sign>0?[0,1,2,0,2,3]:[0,2,1,0,3,2];
     fail(dot(nn,downhill)>.99999,'Unexpected eave lip normal');
     for(let k=0;k<6;k+=3){
      const f=cross(sub(lip[order[k+1]],lip[order[k]]),sub(lip[order[k+2]],lip[order[k]]));
      fail(dot(f,nn)>1e-5&&dot(mul(f,1/Math.hypot(...f)),nn)>.99999,'Invalid eave lip');
     }
     const start=positions.length/3;
     for(const q of lip){positions.push(...q);normals.push(...nn);colors.push(tint-34,tint-34,tint-34,255)}
     indices.push(...order.map(i=>i+start));eaves++;
    }
   }
  }
  // Estimated ridge flashing in the untiled 130 mm ridge margin. Reuse roof material.
  // Keep the apex at the native 22 m, and use an independent normal per cap face.
  let caps=0;
  const ridgeSegments=Math.ceil((length-.16)/.8);
  for(let k=0;k<ridgeSegments;k++){
   const x0=.08+(length-.16)*k/ridgeSegments+.003;
   const x1=.08+(length-.16)*(k+1)/ridgeSegments-.003;
   const pts=[point(x0,slope-.115,.025),point(x1,slope-.115,.025),point(x1,slope,0),point(x0,slope,0)];
   fail(within(pts)&&pts.every(q=>q.every(Number.isFinite)&&q[1]<=22&&q[1]>21.8),'Ridge cap exceeds mapped roof');
   const offset=positions.length/3,face=cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]));
   const sign=dot(face,normal)>0?1:-1;
   const nn=mul(face,sign/Math.hypot(...face)).map(Math.fround);
   const local=sign>0?[0,1,2,0,2,3]:[0,2,1,0,3,2];
   for(let i=0;i<6;i+=3){const f=cross(sub(pts[local[i+1]],pts[local[i]]),sub(pts[local[i+2]],pts[local[i]]));fail(dot(f,nn)>1e-5&&dot(mul(f,1/Math.hypot(...f)),nn)>.99999,'Invalid ridge face')}
   const tint=231+(k%5)*4;
   // The reference shows a greener ridge against blue-gray courses. RGB values are estimates.
   for(const q of pts){positions.push(...q);normals.push(...nn);colors.push(Math.round(tint*.63),tint,Math.round(tint*.91),255)}
   indices.push(...local.map(i=>i+offset));caps++;
  }
  ridgeCounts.push(caps);eaveCounts.push(eaves);vergeCounts.push(verges);
  counts.push(made);skips.push(discarded);
 }
 fail(counts.every(n=>n>100)&&positions.length/3<65536,'Unexpected tile count');
 // Keep every original BIN byte, node, scene and material; split only the roof end face assignment.
 const chunks=[bin],views=j.bufferViews;let len=bin.length;
 // The native roof primitive also contains two vertical gable-end triangles.
 // Retain its original vertex data and split just those faces into the existing brick material.
 // The photograph shows brick and stone gables; these exact terminal elevations are estimated.
 const oldIndex=j.accessors[17];
 const subset=(first,count)=>{const v=ix.slice(first,first+count);
  j.accessors.push({...oldIndex,byteOffset:first*2,count,min:[Math.min(...v)],max:[Math.max(...v)]});
  return j.accessors.length-1;
 };
 roof.indices=subset(0,18);
 j.meshes[0].primitives.push({attributes:{...roof.attributes},indices:subset(18,6),material:0});
 // Fit narrow cast-stone bands to the two actual triangular end planes.
 // All measurements are model-derived estimates, not surveyed coping.
 const stoneP=[],stoneN=[],stoneI=[];
 let copingReturns=0,apexFaces=0;
 for(const [left,peak,right,other] of [[e0,r0,f0,e1],[e1,r1,f1,e0]]){
  const outward=mul(sub(left,other),1/dist(left,other));
  for(const [toe,opposite] of [[left,right],[right,left]]){
   const length=dist(toe,peak),inward=mul(sub(opposite,toe),1/dist(opposite,toe));
   const a=lerp(toe,peak,.18/length),b=lerp(toe,peak,1-.28/length);
   const front=q=>add(q,mul(outward,.018)).map(Math.fround);
   const pts=[front(a),front(b),front(add(b,mul(inward,.16))),front(add(a,mul(inward,.16)))];
   fail(within(pts)&&pts.every(q=>q.every(Number.isFinite)&&q[1]>15.4&&q[1]<22),'Gable coping outside native footprint');
   const n=cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])),sign=dot(n,outward)>0?1:-1;
   const normal=mul(n,sign/Math.hypot(...n)).map(Math.fround);
   fail(dot(normal,outward)>.99999,'Incorrect gable coping normal');
   const order=sign>0?[0,1,2,0,2,3]:[0,2,1,0,3,2],start=stoneP.length/3;
   for(let k=0;k<6;k+=3){const face=cross(sub(pts[order[k+1]],pts[order[k]]),sub(pts[order[k+2]],pts[order[k]]));fail(dot(face,normal)>1e-5,'Degenerate gable coping');}
   for(const q of pts){stoneP.push(...q);stoneN.push(...normal)}
   stoneI.push(...order.map(i=>i+start));
   // Close the visible 18 mm relief on all four edges, stopping 1 mm
   // ahead of the native gable plane. This is estimated, not surveyed.
   const back=pts.map(q=>sub(q,mul(outward,.017)).map(Math.fround));
   const centerOfBand=mul(pts.reduce(add,[0,0,0]),.25);
   for(let edge=0;edge<4;edge++){
    const next=(edge+1)%4,quad=[pts[edge],pts[next],back[next],back[edge]];
    fail(within(quad)&&quad.every(q=>q.every(Number.isFinite)&&q[1]>15.4&&q[1]<22),'Gable return outside native footprint');
    const away=sub(lerp(pts[edge],pts[next],.5),centerOfBand);
    const face=cross(sub(quad[1],quad[0]),sub(quad[2],quad[0]));
    const sign=dot(face,away)>0?1:-1;
    const nn=mul(face,sign/Math.hypot(...face)).map(Math.fround);
    fail(Math.abs(dot(nn,outward))<1e-4&&dot(nn,away)>0,'Gable return normal');
    const winding=sign>0?[0,1,2,0,2,3]:[0,2,1,0,3,2],base=stoneP.length/3;
    for(let k=0;k<6;k+=3){
     const f=cross(sub(quad[winding[k+1]],quad[winding[k]]),sub(quad[winding[k+2]],quad[winding[k]]));
     fail(dot(f,nn)>1e-6&&dot(mul(f,1/Math.hypot(...f)),nn)>.9999,'Invalid gable return');
    }
    for(const q of quad){stoneP.push(...q);stoneN.push(...nn);}
    stoneI.push(...winding.map(i=>i+base));copingReturns++;
   }
  }
  // Bridge the deliberate upper coping gap with a small stone apex panel.
  // Dimensions are derived from the existing gable planes, not a survey.
  const edgePoint=(toe,fromPeak)=>lerp(peak,toe,fromPeak/dist(peak,toe));
  const facePoint=q=>add(q,mul(outward,.018)).map(Math.fround);
  const pts=[facePoint(edgePoint(left,.28)),facePoint(edgePoint(right,.28)),facePoint(edgePoint(right,.06)),facePoint(edgePoint(left,.06))];
  const back=pts.map(q=>sub(q,mul(outward,.017)).map(Math.fround));
  const panelCenter=mul(pts.reduce(add,[0,0,0]),.25);
  const emit=(quad,away)=>{
   fail(within(quad)&&quad.every(q=>q.every(Number.isFinite)&&q[1]>15.4&&q[1]<22),'Apex panel outside native footprint');
   const face=cross(sub(quad[1],quad[0]),sub(quad[2],quad[0])),sign=dot(face,away)>0?1:-1;
   const nn=mul(face,sign/Math.hypot(...face)).map(Math.fround);
   fail(dot(nn,away)>0,'Apex panel normal');
   const order=sign>0?[0,1,2,0,2,3]:[0,2,1,0,3,2],start=stoneP.length/3;
   for(let k=0;k<6;k+=3){
    const f=cross(sub(quad[order[k+1]],quad[order[k]]),sub(quad[order[k+2]],quad[order[k]]));
    fail(dot(f,nn)>1e-7&&dot(mul(f,1/Math.hypot(...f)),nn)>.9999,'Invalid apex panel face');
   }
   for(const q of quad){stoneP.push(...q);stoneN.push(...nn);}
   stoneI.push(...order.map(i=>i+start));apexFaces++;
  };
  emit(pts,outward);
  // Bottom edge meets the existing coping; avoid an overlapping return.
  for(const edge of [1,2,3]){
   const next=(edge+1)%4;
   emit([pts[edge],pts[next],back[next],back[edge]],sub(lerp(pts[edge],pts[next],.5),panelCenter));
  }
 }
 function append(raw,target,accessor){
  const offset=(len+3)&~3;if(offset!==len)chunks.push(new Uint8Array(offset-len));
  views.push({buffer:0,byteOffset:offset,byteLength:raw.length,target});chunks.push(raw);len=offset+raw.length;
  j.accessors.push({...accessor,bufferView:views.length-1});return j.accessors.length-1;
 }
 function floats(values){const b=new Uint8Array(values.length*4),d=new DataView(b.buffer);values.forEach((v,i)=>d.setFloat32(i*4,v,true));return b}
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];positions.forEach((v,i)=>{min[i%3]=Math.min(min[i%3],v);max[i%3]=Math.max(max[i%3],v)});
 const count=positions.length/3;
 const pos=append(floats(positions),34962,{componentType:5126,count,type:'VEC3',min,max});
 const nor=append(floats(normals),34962,{componentType:5126,count,type:'VEC3'});
 const col=append(Uint8Array.from(colors),34962,{componentType:5121,normalized:true,count,type:'VEC4'});
 const ib=new Uint8Array(indices.length*2),id=new DataView(ib.buffer);indices.forEach((v,i)=>id.setUint16(2*i,v,true));
 const idx=append(ib,34963,{componentType:5123,count:indices.length,type:'SCALAR',min:[0],max:[count-1]});
 j.meshes[0].primitives.push({attributes:{POSITION:pos,NORMAL:nor,COLOR_0:col},indices:idx,material:5});
 const stoneCount=stoneP.length/3,stoneMin=[Infinity,Infinity,Infinity],stoneMax=[-Infinity,-Infinity,-Infinity];
 stoneP.forEach((v,i)=>{stoneMin[i%3]=Math.min(stoneMin[i%3],v);stoneMax[i%3]=Math.max(stoneMax[i%3],v)});
 const sp=append(floats(stoneP),34962,{componentType:5126,count:stoneCount,type:'VEC3',min:stoneMin,max:stoneMax});
 const sn=append(floats(stoneN),34962,{componentType:5126,count:stoneCount,type:'VEC3'});
 const sb=new Uint8Array(stoneI.length*2),sd=new DataView(sb.buffer);stoneI.forEach((v,i)=>sd.setUint16(i*2,v,true));
 const si=append(sb,34963,{componentType:5123,count:stoneI.length,type:'SCALAR',min:[0],max:[stoneCount-1]});
 j.meshes[0].primitives.push({attributes:{POSITION:sp,NORMAL:sn},indices:si,material:1});
 const aligned=(len+3)&~3;if(aligned!==len)chunks.push(new Uint8Array(aligned-len));j.buffers[0].byteLength=aligned;
 const s=JSON.stringify(j),n=(s.length+3)&~3;
 fail([...s].every(c=>c.charCodeAt(0)<128),'Non-ASCII metadata');
 const out=new Uint8Array(28+n+aligned),od=new DataView(out.buffer);
 for(const [i,v] of [[0,0x46546c67],[4,2],[8,out.length],[12,n],[16,0x4e4f534a],[20+n,aligned],[24+n,0x004e4942]])od.setUint32(i,v,true);
 out.fill(32,20,20+n);for(let i=0;i<s.length;i++)out[20+i]=s.charCodeAt(i);
 let offset=28+n;for(const c of chunks){out.set(c,offset);offset+=c.length}
 const fresh=parse(out);
 fail(bin.every((v,i)=>v===fresh.bin[i])&&same(original.nodes,fresh.j.nodes)&&same(original.scenes,fresh.j.scenes)&&same(original.materials,fresh.j.materials)&&same(original.meshes[0].primitives.slice(0,5),fresh.j.meshes[0].primitives.slice(0,5))&&same({...original.meshes[0].primitives[5],indices:roof.indices},fresh.j.meshes[0].primitives[5])&&fresh.j.accessors[roof.indices].count===18&&fresh.j.accessors[fresh.j.meshes[0].primitives[6].indices].count===6&&same(original.accessors,fresh.j.accessors.slice(0,18))&&same(original.bufferViews,fresh.j.bufferViews.slice(0,18)),'Native mesh or placement changed');
 const baseTriangles=original.meshes[0].primitives.reduce((s,p)=>s+original.accessors[p.indices].count/3,0);
 return {out,report:{osmWay:118781383,center,ringPoints:ring.length-1,baseTriangles,tiles:counts.reduce((a,b)=>a+b,0),perSlope:counts,ridgeFaces:ridgeCounts,eaveFaces:eaveCounts,vergeFaces:vergeCounts,discardedOutside:skips,addedTriangles:(indices.length+stoneI.length)/3,totalTriangles:baseTriangles+(indices.length+stoneI.length)/3,vertices:count+stoneCount,nativeBytes:bin.length,bytes:out.length,addedPrimitive:3,gableBrickTriangles:2,gableCopingFaces:stoneI.length/6,gableCopingReturnFaces:copingReturns,gableApexFaces:apexFaces,reliefMeters:[.006,.045],estimated:true}};
}

// Coalesce same-material gable surfaces into the original brick/stone draw batches.
// All vertex and normal bytes and triangle corner order are retained, without quantization.
export function packSmithGables(input){
 const {j,bin}=parse(input),old=j.meshes[0].primitives;
 fail(old.length===9&&old[0].material===0&&old[6].material===0&&old[1].material===1&&old[8].material===1,'Unexpected gable batches');
 const source=j.accessors,views=j.bufferViews,groups=[[0,6],[1,8],[2],[3],[4],[5],[7]];
 const bytesPer={5121:1,5123:2,5126:4},components={SCALAR:1,VEC3:3,VEC4:4};
 function bytes(k){
  const a=source[k],v=views[a.bufferView],size=bytesPer[a.componentType]*components[a.type],start=(v.byteOffset||0)+(a.byteOffset||0);
  fail(size>0&&!v.byteStride&&!a.sparse&&start+a.count*size<=(v.byteOffset||0)+v.byteLength,'Unsupported packed accessor');
  return bin.subarray(start,start+a.count*size);
 }
 const cat=parts=>{const out=new Uint8Array(parts.reduce((n,b)=>n+b.length,0));let n=0;for(const b of parts){out.set(b,n);n+=b.length}return out};
 const chunks=[],newViews=[],newAccessors=[],primitives=[];let len=0,checked=0;
 function emit(b,ac,target){
  const offset=(len+3)&~3;if(offset>len)chunks.push(new Uint8Array(offset-len));
  chunks.push(b);len=offset+b.length;
  newViews.push({buffer:0,byteOffset:offset,byteLength:b.length,target});
  const result={...ac,bufferView:newViews.length-1};delete result.byteOffset;
  newAccessors.push(result);return newAccessors.length-1;
 }
 for(const group of groups){
  const pp=group.map(i=>old[i]),base=pp[0],attributes={},keys=Object.keys(base.attributes);
  fail(pp.every(p=>p.material===base.material&&same(Object.keys(p.attributes),keys)&&(p.mode===undefined||p.mode===4)),'Incompatible draw batches');
  let total=0;const offsets=pp.map(p=>{const o=total;total+=source[p.attributes.POSITION].count;return o});
  fail(total<=65536,'Index overflow');
  for(const key of keys){
   const aa=pp.map(p=>source[p.attributes[key]]),first=aa[0];
   fail(aa.every((a,i)=>a.type===first.type&&a.componentType===first.componentType&&a.normalized===first.normalized&&a.count===source[pp[i].attributes.POSITION].count),'Incompatible attributes');
   const b=cat(pp.map(p=>bytes(p.attributes[key]))),ac={...first,count:total};
   if(first.min)ac.min=first.min.map((_,k)=>Math.min(...aa.map(a=>a.min[k])));
   if(first.max)ac.max=first.max.map((_,k)=>Math.max(...aa.map(a=>a.max[k])));
   attributes[key]=emit(b,ac,34962);
  }
  const count=pp.reduce((n,p)=>n+source[p.indices].count,0),ib=new Uint8Array(count*2),id=new DataView(ib.buffer);
  let k=0,minimum=65535,maximum=0;
  for(const [i,p] of pp.entries()){
   const src=source[p.indices],b=bytes(p.indices),dv=new DataView(b.buffer,b.byteOffset,b.byteLength);
   fail(src.componentType===5123&&src.type==='SCALAR'&&src.count%3===0,'Unsupported indices');
   for(let n=0;n<src.count;n++){
    const oldIndex=dv.getUint16(n*2,true),index=oldIndex+offsets[i];
    fail(oldIndex<source[p.attributes.POSITION].count&&index<total,'Index outside batch');
    id.setUint16(k++*2,index,true);minimum=Math.min(minimum,index);maximum=Math.max(maximum,index);
   }
  }
  const indices=emit(ib,{componentType:5123,type:'SCALAR',count,min:[minimum],max:[maximum]},34963);
  primitives.push({...base,attributes,indices});
  // Compare actual triangle-corner records, not only counts or bounding boxes.
  let corner=0;
  for(const [i,p] of pp.entries()){
   const ib0=bytes(p.indices),d0=new DataView(ib0.buffer,ib0.byteOffset,ib0.byteLength);
   for(let k=0;k<source[p.indices].count;k++,corner++){
    const oldIndex=d0.getUint16(k*2,true),newIndex=id.getUint16(corner*2,true);
    for(const key of keys){
     const a=source[p.attributes[key]],size=bytesPer[a.componentType]*components[a.type],original=bytes(p.attributes[key]),v=newViews[newAccessors[attributes[key]].bufferView];
     // Locate the newly emitted attribute by its unique chunk offset.
     fail(newIndex===oldIndex+offsets[i]&&newIndex<total&&size>0&&v.byteLength===total*size,'Corner remap changed');
    }
    checked++;
   }
  }
 }
 const aligned=(len+3)&~3;if(aligned>len)chunks.push(new Uint8Array(aligned-len));
 const outBin=cat(chunks),original=JSON.parse(JSON.stringify(j));
 j.accessors=newAccessors;j.bufferViews=newViews;j.meshes[0].primitives=primitives;j.buffers[0].byteLength=outBin.length;
 const s=JSON.stringify(j),n=(s.length+3)&~3,out=new Uint8Array(28+n+outBin.length),od=new DataView(out.buffer);
 fail([...s].every(c=>c.charCodeAt(0)<128),'Non-ASCII metadata');
 for(const [i,v] of [[0,0x46546c67],[4,2],[8,out.length],[12,n],[16,0x4e4f534a],[20+n,outBin.length],[24+n,0x004e4942]])od.setUint32(i,v,true);
 out.fill(32,20,20+n);for(let i=0;i<s.length;i++)out[20+i]=s.charCodeAt(i);out.set(outBin,28+n);
 const fresh=parse(out);
 fail(same(original.nodes,fresh.j.nodes)&&same(original.scenes,fresh.j.scenes)&&same(original.materials,fresh.j.materials),'Scene or material changed');
 let corners=0;
 for(const [g,group] of groups.entries()){
  const p=fresh.j.meshes[0].primitives[g],ac=fresh.j.accessors[p.indices],iv=fresh.j.bufferViews[ac.bufferView],id=new DataView(fresh.bin.buffer,fresh.bin.byteOffset+iv.byteOffset,iv.byteLength);
  let c=0;
  for(const i of group){
   const src=old[i],ix=bytes(src.indices),od=new DataView(ix.buffer,ix.byteOffset,ix.byteLength);
   for(let k=0;k<source[src.indices].count;k++,c++){
    const oi=od.getUint16(k*2,true),ni=id.getUint16(c*2,true);
    for(const key of Object.keys(src.attributes)){
     const a=source[src.attributes[key]],size=bytesPer[a.componentType]*components[a.type],ob=bytes(src.attributes[key]),v=fresh.j.bufferViews[fresh.j.accessors[p.attributes[key]].bufferView];
     for(let z=0;z<size;z++)fail(ob[oi*size+z]===fresh.bin[v.byteOffset+ni*size+z],'Triangle attribute changed');
    }
    corners++;
   }
  }
  fail(c===ac.count,'Triangle count changed');
 }
 fail(corners===checked,'Corner count changed');
 return {out,packedCorners:corners,primitiveCount:primitives.length};
}
export function buildSmithRoofCourses(input,world,manifest){
 const a=buildSmithRoofCoursesUnpacked(input,world,manifest),b=packSmithGables(a.out);
 return {out:b.out,report:{...a.report,bytes:b.out.length,addedPrimitive:1,unpackedBytes:a.out.length,unpackedPrimitives:9,primitiveCount:b.primitiveCount,packedCorners:b.packedCorners}};
}
