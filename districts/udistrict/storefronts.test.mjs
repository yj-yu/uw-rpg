import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planStorefronts,storefrontVertices,addStorefronts,mountSurveyedStorefronts,releaseSurveyedStorefronts,groupedStorefrontIndices,supportsSolidTerrainMaterial} from './storefronts.mjs';
// Use Node 22's ESM syntax detection and the real relative module path;
// terrain.js now imports landcover.js and streets.js, so data URLs cannot resolve it.
import {triangleHeight,validateGrid} from '../../systems/terrain.js';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const world=read('../../data/world.json'),dem=read('../../data/terrain.json');
validateGrid(dem.grid);
assert.deepEqual(dem.origin,world.origin);
const h=(x,z)=>triangleHeight(dem.grid,dem.grid.heights,x,z);
const plans=planStorefronts(world),v=storefrontVertices(plans,h);
assert.ok(plans.length>0);assert.ok(v.ids.length>0);
assert.equal(v.positions.length,v.colors.length);assert.equal(v.positions.length%9,0);
assert.ok(v.positions.every(Number.isFinite));
assert.equal(new Set(plans.map(p=>p.id)).size,plans.length);
assert.ok(plans.every(p=>p.dist>=6&&p.dist<=32));
assert.deepEqual(planStorefronts({...world,origin:[127,36]}),[]);
assert.deepEqual(planStorefronts({...world,roads:[]}),[]);
assert.deepEqual(storefrontVertices(plans,()=>NaN).ids,[]);
assert.ok(v.ids.every(id=>plans.some(p=>p.id===id)));
assert.ok(plans.every(p=>Math.abs(Math.hypot(...p.n)-1)<1e-9));
// Real Three.js geometry smoke test when installed for review.
if(process.argv.includes('--three')){
 const T=await import('three'),scene=new T.Scene();
 const r=addStorefronts(T,scene,world,h);
 assert.equal(r.count,v.ids.length);assert.ok(r.mesh.geometry.boundingSphere.radius>0);
 assert.equal(scene.children.length,1);
 const g=r.mesh.geometry;
 assert.equal(r.mesh.material.length,3);
 assert.equal(g.groups.length,3);
 assert.equal(g.index.count,v.positions.length/3);
 // Verify the indexed render stream exactly reconstructs the original
 // triangle positions, colors and hard-edge normals after Float32 conversion.
 const raw=new T.BufferGeometry();
 raw.setAttribute('position',new T.Float32BufferAttribute(v.positions,3));
 raw.setAttribute('color',new T.Float32BufferAttribute(v.colors,3));
 raw.computeVertexNormals();
 const original=v.materialIndices.flat();
 for(const name of ['position','normal','color']){
  const expected=raw.getAttribute(name).array,actual=g.getAttribute(name).array;
  for(let j=0;j<original.length;j++){
   const a=original[j]*3,b=g.index.array[j]*3;
   assert.ok(expected[a]===actual[b]&&expected[a+1]===actual[b+1]&&expected[a+2]===actual[b+2]);
  }
 }
 assert.ok(g.getAttribute('position').count<raw.getAttribute('position').count);
 // The welded tuple must occur only once in the final attribute buffers.
 // Include color and normal so hard edges and material colors stay split.
 const welded=['position','normal','color'].map(n=>g.getAttribute(n).array);
 const tuples=new Set();
 for(let i=0;i<welded[0].length;i+=3){
  const key=welded.flatMap(a=>Array.from(a.subarray(i,i+3))).join(',');
  assert.ok(!tuples.has(key));tuples.add(key);
 }
 assert.equal(tuples.size,g.getAttribute('position').count);
 assert.ok(g.index.array instanceof Uint16Array || g.index.array instanceof Uint32Array);
 raw.dispose();
 assert.equal(g.groups.reduce((sum,group)=>sum+group.count,0),g.index.count);
 assert.ok(r.mesh.material[2].roughness<r.mesh.material[0].roughness);
}
console.log(JSON.stringify({planned:plans.length,rendered:v.ids.length,triangles:v.positions.length/9}));

// A DEM ridge inside a storefront bay must raise its level sill.
const fixture={id:1,a:[0,0],q:[2.9,0],n:[0,-1],len:2.9,center:[0,5],h:8};
const ridge=(x,z)=>z===5?0:Math.max(0,1.1-Math.abs(x-1.21)*2);
const rv=storefrontVertices([fixture],ridge);
assert.equal(rv.ids.length,1);
let glassMin=Infinity;
for(let i=0;i<rv.positions.length;i+=3)if(rv.colors[i]===.16)glassMin=Math.min(glassMin,rv.positions[i+1]);
assert.ok(glassMin>=1.59);
assert.deepEqual(storefrontVertices([fixture],(x,z)=>z===5?0:5).ids,[]);
const reverse={...fixture,a:fixture.q,q:fixture.a};
assert.equal(storefrontVertices([reverse],ridge).positions.length,rv.positions.length);
for(const p of [...plans,fixture,reverse]){
 const a=storefrontVertices([p],p===fixture||p===reverse?ridge:h);
 for(let i=0;i<a.positions.length;i+=9){
  // Test the actual flush plane, not a list of palette colors. Returns and
  // projecting hardware have their own winding checks below.
  const [x,y,z,X,Y,Z,U,V,W]=a.positions.slice(i,i+9);
  const offset=(x,z)=>(x-p.a[0])*p.n[0]+(z-p.a[1])*p.n[1];
  if(![[x,z],[X,Z],[U,W]].every(([u,v])=>Math.abs(offset(u,v)-.035)<1e-8))continue;
  const nx=(Y-y)*(W-z)-(Z-z)*(V-y),nz=(X-x)*(V-y)-(Y-y)*(U-x);
  assert.ok((nx*p.n[0]+nz*p.n[1])/Math.hypot(nx,nz)>.999999);
 }
}


// A clear midpoint does not prove the entire frontage is visible.
// Non-closed neighboring footprint rings must retain their last vertex.
const partialWorld={origin:[-122.308,47.655],roads:[{id:10,tags:{name:'University Way NE',highway:'secondary'},points:[[-20,-12],[32,-12]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
const blocker={id:2,tags:{building:'yes'},points:[[0,-6],[3,-6],[3,-3],[0,-3]]};
const clear=planStorefronts(partialWorld);
const withBlocker=points=>planStorefronts({...partialWorld,buildings:[...partialWorld.buildings,{...blocker,points}]});
const partial=withBlocker(blocker.points);
assert.deepEqual(clear[0].visibleBays,[0,1,2,3]);
assert.deepEqual(partial[0].visibleBays,[1,2,3]);
assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(clear,()=>0).positions.length);
assert.deepEqual(withBlocker([[-1,-6],[13,-6],[13,-3],[-1,-3],[-1,-6]]),[]);
assert.deepEqual(withBlocker([[-1,-1],[13,-1],[13,1],[-1,1],[-1,-1]]),[]);


// A hollow in the terrain must not leave a storefront hanging beneath the
// straight lower edge of its existing batched wall.
const hollow={id:3,a:[0,0],q:[4.9,0],n:[0,-1],len:4.9,center:[2.45,5],h:8};
const hollowHeight=(x,z)=>z===0?1.1:0;
const hv=storefrontVertices([hollow],hollowHeight);
assert.deepEqual(hv.ids,[3]);
assert.ok(hv.positions.filter((_,i)=>i%3===1).every(y=>y>=.81-1e-9));
assert.deepEqual(storefrontVertices([hollow],(x,z)=>z===0?NaN:0).ids,[]);
const tiltHeight=(x,z)=>z===0?.2+x*.2:0;
const tv=storefrontVertices([hollow],tiltHeight);
assert.deepEqual(tv.ids,[3]);
for(let i=0;i<tv.positions.length;i+=3){
 const [x,y]=tv.positions.slice(i,i+2);
 assert.ok(y>=.2+x*.2-.29-1e-9);
}

// A single flat bay has two separate panes and a continuous center stile.
// Neither pane spans the centerline. The coplanar frame replaces glass area.
const twin=storefrontVertices([fixture],()=>0);
const paneTriangles=[];
for(let i=0;i<twin.positions.length;i+=9){
 if(twin.colors[i]===.16)paneTriangles.push([twin.positions[i],twin.positions[i+3],twin.positions[i+6]]);
}
assert.equal(paneTriangles.length,8);
assert.equal(paneTriangles.filter(xs=>Math.max(...xs)<fixture.len/2).length,4);
assert.equal(paneTriangles.filter(xs=>Math.min(...xs)>fixture.len/2).length,4);
// Three distinct, continuous lower-pane tint levels, two transom levels.
// Each colored vertex belongs to the original glazing material batch.
for(const p of [fixture,reverse]){
 const data=storefrontVertices([p],()=>0),levels=new Map(),transoms=new Map();
 for(let i=0;i<data.colors.length;i+=3){
  const red=data.colors[i];if(red!==.16&&red!==.24)continue;
  const y=data.positions[i+1],key=data.colors.slice(i,i+3).join(',');
  const map=red===.16?levels:transoms;
  if(!map.has(y))map.set(y,new Set());map.get(y).add(key);
  assert.ok(data.materialIndices[2].includes(i/3));
  assert.ok(Math.abs(data.positions[i+2]+.035)<1e-9);
 }
 const colorsAt=map=>[...map].sort((a,b)=>a[0]-b[0]).map(([,set])=>[...set]);
 assert.deepEqual(colorsAt(levels),[['0.16,0.19,0.22'],['0.16,0.25,0.29'],['0.16,0.31,0.35']]);
 assert.deepEqual(colorsAt(transoms),[['0.24,0.3,0.33'],['0.24,0.42,0.45']]);
}
const stile=twin.positions.filter((_,i)=>i%3===0&&Math.abs(Math.abs(twin.positions[i]-fixture.len/2)-.0275)<1e-8&&twin.colors[i]===.13);
assert.ok(stile.length>=6);

// Material batches partition every vertex exactly once and preserve triangle order.
const all=twin.materialIndices.flat();
assert.equal(all.length,twin.positions.length/3);
assert.equal(new Set(all).size,all.length);
assert.ok(twin.materialIndices.every(group=>group.length%3===0&&group.length>0));
for(let i=0;i<all.length;i++)assert.ok(all[i]>=0&&all[i]<all.length);
for(const group of twin.materialIndices)for(let i=0;i<group.length;i+=3){
 assert.equal(group[i+1],group[i]+1);assert.equal(group[i+2],group[i]+2);
}
const sillYs=twin.positions.filter((_,i)=>i%3===1&&twin.colors[i-1]===.23);
assert.equal(sillYs.length,6);
assert.ok(Math.abs(Math.max(...sillYs)-Math.min(...sillYs)-.10)<1e-9);

// Institutional workshops and residential shells can carry a shop tag;
// preserve their mapped building class even when a frontage faces The Ave.
const tagFixture=tags=>({...partialWorld,buildings:[{...partialWorld.buildings[0],tags}]});
for(const tags of [
 {building:'university',shop:'clothes'},
 {building:'yes',shop:'clothes','operator:abbr':'UW'},
 {building:'retail',operator:'University of Washington'},
 {building:'apartments',shop:'convenience'},
 {building:'yes','building:use':'residential',shop:'convenience'},
 {building:'hospital',amenity:'cafe'},
])assert.deepEqual(planStorefronts(tagFixture(tags)),[]);
assert.equal(planStorefronts(tagFixture({building:'commercial',shop:'convenience'})).length,1);
assert.equal(planStorefronts(tagFixture({building:'retail',shop:'vacant'})).length,1);
// Real mapped UW Drama Scene Shop is an institutional workshop, not retail.
assert.ok(!plans.some(p=>p.id===1099920520));


// OSM road splits must not hide a continuous frontage. A real unmapped
// gap, however, must not be bridged by extrapolating a centerline.
const splitRoad=(id,x0,x1)=>({...partialWorld.roads[0],id,points:[[x0,-12],[x1,-12]]});
const split=planStorefronts({...partialWorld,roads:[splitRoad(10,-20,5),splitRoad(11,5,32)]});
assert.deepEqual(split[0].visibleBays,clear[0].visibleBays);
assert.deepEqual(storefrontVertices(split,()=>0).positions,storefrontVertices(clear,()=>0).positions);
const gap=planStorefronts({...partialWorld,roads:[splitRoad(10,-20,5),splitRoad(11,7,32)]});
assert.deepEqual(gap[0].visibleBays,[0,3]);
assert.ok(storefrontVertices(gap,()=>0).positions.length<storefrontVertices(clear,()=>0).positions.length);
const ending=planStorefronts({...partialWorld,roads:[splitRoad(10,-20,5)]});
assert.deepEqual(ending[0].visibleBays,[0]);

 // A narrow gap between original sample rays still excludes its bay.
 const narrowGap=planStorefronts({...partialWorld,roads:[splitRoad(10,-20,3.6),splitRoad(11,3.8,32)]});
 assert.deepEqual(narrowGap[0].visibleBays,[0,2,3]);
 const reversedRoad=planStorefronts({...partialWorld,roads:[splitRoad(10,5,-20),splitRoad(11,32,5)]});
 assert.deepEqual(reversedRoad[0].visibleBays,clear[0].visibleBays);
 // A parallel road outside the permitted setback cannot fill the gap.
 const far={...splitRoad(12,2,5),points:[[2,-45],[5,-45]]};
 const farGap=planStorefronts({...partialWorld,roads:[splitRoad(10,-20,3.6),splitRoad(11,3.8,32),far]});
 assert.deepEqual(farGap[0].visibleBays,narrowGap[0].visibleBays);


// A thin obstruction entirely between the old sample rays must remove only
// its bay. Check both a closed footprint and an unclosed mapped neighbor.
const thin=[[.8,-6],[1.1,-6],[1.1,-4],[.8,-4]];
for(const points of [thin,[...thin,thin[0]]]){
 const result=withBlocker(points);
 assert.deepEqual(result[0].visibleBays,[1,2,3]);
 assert.ok(storefrontVertices(result,()=>0).positions.length<storefrontVertices(clear,()=>0).positions.length);
}
// A building outside the wall-to-road corridor must not suppress glazing.
const behind=withBlocker([[.8,-16],[1.1,-16],[1.1,-14],[.8,-14]]);
assert.deepEqual(behind[0].visibleBays,clear[0].visibleBays);
// Splitting the OSM centerline inside the bay must not hide an obstruction.
const splitThin=planStorefronts({...partialWorld,roads:[splitRoad(10,-20,1),splitRoad(11,1,32)],buildings:[...partialWorld.buildings,{...blocker,points:thin}]});
assert.deepEqual(splitThin[0].visibleBays,[1,2,3]);

// The generic drip edge has a chamfered exposed lip and is seated on the flat sill.
for(const p of [fixture,reverse]){
 const mesh=storefrontVertices([p],()=>0),verts=[];
 const normals=new Set();
 for(let i=0;i<mesh.positions.length;i+=9){
  if(mesh.colors[i]!==.21)continue;
  const [x,y,z,X,Y,Z,U,V,W]=mesh.positions.slice(i,i+9);
  const n=[(Y-y)*(W-z)-(Z-z)*(V-y),(Z-z)*(U-x)-(X-x)*(W-z),(X-x)*(V-y)-(Y-y)*(U-x)];
  const len=Math.hypot(...n);assert.ok(len>0);
  normals.add(n.map(v=>Math.round(v/len)).join(','));
  for(let j=i;j<i+9;j+=3)verts.push(mesh.positions.slice(j,j+3));
  assert.ok(mesh.materialIndices[1].includes(i/3));
 }
 assert.equal(verts.length,42);
 assert.deepEqual([...normals].sort(),['-1,0,0','0,-1,0','0,0,-1','0,1,-1','0,1,0','1,0,0']);
 assert.ok(verts.every(([x,y,z])=>x>=.275-1e-9&&x<=2.625+1e-9&&y>=.418-1e-9&&y<=.482+1e-9&&z>=-.075-1e-9&&z<=-.035+1e-9));
 assert.ok(verts.some(v=>Math.abs(v[2]+.075)<1e-9));
 const upperAt=z=>Math.max(...verts.filter(v=>Math.abs(v[2]-z)<1e-9).map(v=>v[1]));
 // The rear edge remains seated on the sill; the outer edge drains away.
 assert.ok(Math.abs(upperAt(-.035)-.482)<1e-9);
 assert.ok(Math.abs(upperAt(-.071)-.476)<1e-9);
 assert.ok(Math.abs(upperAt(-.075)-.472)<1e-9);
 assert.ok(Math.abs(Math.min(...verts.map(v=>v[1]))-.418)<1e-9);
}

// The center stile reuses the metal extrusion with two full-height chamfers.
// No rear face, and the original flat frame envelope is unchanged.
for(const p of [fixture,reverse]){
 const mesh=storefrontVertices([p],()=>0),verts=[],normals=new Set();
 for(let i=0;i<mesh.positions.length;i+=9){
  if(mesh.colors[i]!==.18)continue;
  const [x,y,z,X,Y,Z,U,V,W]=mesh.positions.slice(i,i+9);
  const n=[(Y-y)*(W-z)-(Z-z)*(V-y),(Z-z)*(U-x)-(X-x)*(W-z),(X-x)*(V-y)-(Y-y)*(U-x)];
  const len=Math.hypot(...n);assert.ok(len>0);
  normals.add(n.map(v=>Math.round(v/len)).join(','));
  for(let j=i;j<i+9;j+=3)verts.push(mesh.positions.slice(j,j+3));
  assert.ok(mesh.materialIndices[1].includes(i/3));
 }
 assert.equal(verts.length,54);
 assert.deepEqual([...normals].sort(),['-1,0,-1','-1,0,0','0,-1,0','0,0,-1','0,1,0','1,0,-1','1,0,0']);
 assert.ok(verts.every(([x,y,z])=>Math.abs(x-p.len/2)<=.0245+1e-9&&y>=.515-1e-9&&y<=2.815+1e-9&&z>=-.060-1e-9&&z<=-.035+1e-9));
 const front=verts.filter(v=>Math.abs(v[2]+.060)<1e-9);
 const shoulder=verts.filter(v=>Math.abs(v[2]+.056)<1e-9);
 assert.ok(front.length>0&&shoulder.length>0);
 assert.ok(front.every(v=>Math.abs(Math.abs(v[0]-p.len/2)-.0205)<1e-9));
 assert.ok(shoulder.every(v=>Math.abs(Math.abs(v[0]-p.len/2)-.0245)<1e-9));
}


// With a surveyed grid, split at every actual grid/diagonal edge rather
// than missing a peak between regular half-metre samples.
const peakGrid={nx:4,nz:2,x:.13,z:-1,dx:1,dz:2,heights:[0,1.3,0,0,0,1.3,0,0]};
const peakHeight=(x,z)=>triangleHeight(peakGrid,peakGrid.heights,x,z);
const exactPeak=storefrontVertices([fixture],peakHeight,peakGrid);
const approximatePeak=storefrontVertices([fixture],peakHeight);
const glassFloor=mesh=>Math.min(...mesh.positions.filter((_,i)=>i%3===1&&mesh.colors[i-1]===.16));
assert.ok(Math.abs(glassFloor(exactPeak)-1.8)<1e-9);
assert.ok(glassFloor(approximatePeak)<glassFloor(exactPeak));
assert.ok(exactPeak.positions.some((x,i)=>i%3===0&&Math.abs(x-1.13)<1e-9&&Math.abs(exactPeak.positions[i+1]-1.42)<1e-9));
// The diagonal, not just the axis-aligned cell edge, can contain a ridge.
const diagonalGrid={nx:2,nz:2,x:0,z:-1,dx:4,dz:2,heights:[0,1,1,0]};
const diagonalHeight=(x,z)=>triangleHeight(diagonalGrid,diagonalGrid.heights,x,z);
const diag=storefrontVertices([fixture],diagonalHeight,diagonalGrid);
assert.ok(Math.abs(glassFloor(diag)-1.5)<1e-9);
assert.ok(diag.positions.some((x,i)=>i%3===0&&Math.abs(x-2.07)<1e-9&&Math.abs(diag.positions[i+1]-1.12)<1e-9));
const reversedExact=storefrontVertices([reverse],diagonalHeight,diagonalGrid);
assert.ok(Math.abs(glassFloor(reversedExact)-glassFloor(diag))<1e-9);
assert.equal(reversedExact.positions.length,diag.positions.length);
assert.deepEqual(storefrontVertices([fixture],diagonalHeight,{...diagonalGrid,dx:0}),storefrontVertices([fixture],diagonalHeight));
assert.deepEqual(storefrontVertices([fixture],()=>NaN,diagonalGrid).ids,[]);
// The actual OSM world and shared NAVD88 grid drive the exact mesh path.
const exact=storefrontVertices(plans,h,dem.grid);
assert.deepEqual(exact.ids,v.ids);
assert.ok(exact.positions.every(Number.isFinite));
assert.ok(exact.positions.length<v.positions.length);
assert.equal(exact.materialIndices.flat().length,exact.positions.length/3);
if(process.argv.includes('--three')){
 const T=await import('three'),scene=new T.Scene();
 const r=addStorefronts(T,scene,world,h,dem.grid);
 assert.equal(r.count,exact.ids.length);
 assert.equal(r.mesh.geometry.index.count,exact.positions.length/3);
 assert.equal(r.mesh.geometry.groups.length,3);
 assert.ok(r.mesh.geometry.boundingSphere.radius>0);
}
console.log(JSON.stringify({exactBuildings:exact.ids.length,exactTriangles:exact.positions.length/9}));

// Both horizontal transom rails are solid chamfered projections, sharing the
// metal material and leaving the vertical stile and side frames untouched.
for(const p of [fixture,reverse]){
 const mesh=storefrontVertices([p],()=>0),verts=[],normals=new Set();
 for(let i=0;i<mesh.positions.length;i+=9){
  if(mesh.colors[i]!==.19)continue;
  const [x,y,z,X,Y,Z,U,V,W]=mesh.positions.slice(i,i+9);
  const n=[(Y-y)*(W-z)-(Z-z)*(V-y),(Z-z)*(U-x)-(X-x)*(W-z),(X-x)*(V-y)-(Y-y)*(U-x)];
  const len=Math.hypot(...n);assert.ok(len>0);
  normals.add(n.map(v=>Math.round(v/len)).join(','));
  for(let j=i;j<i+9;j+=3)verts.push(mesh.positions.slice(j,j+3));
  assert.ok(mesh.materialIndices[1].includes(i/3));
  const xs=[x,X,U];assert.ok(xs.every(v=>v<p.len/2)||xs.every(v=>v>p.len/2));
 }
 assert.equal(verts.length,84);
 assert.deepEqual([...normals].sort(),['-1,0,0','0,-1,0','0,0,-1','0,1,-1','0,1,0','1,0,0']);
 assert.ok(verts.every(([x,y,z])=>x>=.326-1e-9&&x<=2.574+1e-9&&Math.abs(x-p.len/2)>=.0335-1e-9&&y>=2.361-1e-9&&y<=2.404+1e-9&&z>=-.055-1e-9&&z<=-.035+1e-9));
 assert.ok(verts.some(v=>Math.abs(v[2]+.055)<1e-9));
 assert.ok(verts.some(([x,y,z])=>Math.abs(z+.051)<1e-9&&Math.abs(y-2.404)<1e-9));
 assert.ok(verts.filter(v=>Math.abs(v[2]+.055)<1e-9).every(v=>v[1]<=2.400+1e-9));
}


// Paired side jambs share the metal batch and remain within their edge frames.
for(const p of [fixture,reverse]){
 const mesh=storefrontVertices([p],()=>0),verts=[],normals=new Set();
 for(let i=0;i<mesh.positions.length;i+=9){
  if(mesh.colors[i]!==.17)continue;
  const [x,y,z,X,Y,Z,U,V,W]=mesh.positions.slice(i,i+9);
  const n=[(Y-y)*(W-z)-(Z-z)*(V-y),(Z-z)*(U-x)-(X-x)*(W-z),(X-x)*(V-y)-(Y-y)*(U-x)];
  const len=Math.hypot(...n);assert.ok(len>0);
  normals.add(n.map(v=>Math.round(v/len)).join(','));
  for(let j=i;j<i+9;j+=3)verts.push(mesh.positions.slice(j,j+3));
  assert.ok(mesh.materialIndices[1].includes(i/3));
 }
 assert.equal(verts.length,108);
 assert.deepEqual([...normals].sort(),['-1,0,-1','-1,0,0','0,-1,0','0,0,-1','0,1,0','1,0,-1','1,0,0']);
 assert.ok(verts.every(([x,y,z])=>(x>=.256-1e-9&&x<=.314+1e-9||x>=2.586-1e-9&&x<=2.644+1e-9)&&y>=.515-1e-9&&y<=2.815+1e-9&&z>=-.055-1e-9&&z<=-.035+1e-9));
 const front=verts.filter(v=>Math.abs(v[2]+.055)<1e-9);
 const shoulder=verts.filter(v=>Math.abs(v[2]+.051)<1e-9);
 assert.ok(front.length>0&&shoulder.length>0);
 assert.ok(front.every(([x])=>[.260,.310,2.590,2.640].some(v=>Math.abs(x-v)<1e-9)));
 assert.ok(shoulder.every(([x])=>[.256,.314,2.586,2.644].some(v=>Math.abs(x-v)<1e-9)));
}

// Broad-phase buckets must preserve exact occlusion across negative cell
// boundaries and for buildings covering many cells, without moving any wall.
const shifted=(w,x,z)=>({...w,roads:w.roads.map(r=>({...r,points:r.points.map(p=>[p[0]+x,p[1]+z])})),buildings:w.buildings.map(b=>({...b,points:b.points.map(p=>[p[0]+x,p[1]+z])}))});
const obstructed={...partialWorld,buildings:[...partialWorld.buildings,{...blocker,points:thin}]};
for(const [x,z] of [[-21,-19],[19,20],[-1,39],[40,-40]]){
 const mapped=planStorefronts(shifted(obstructed,x,z));
 assert.equal(mapped.length,1);
 assert.deepEqual(mapped[0].visibleBays,[1,2,3]);
}
const wideBlocker={...blocker,points:[[-5000,-6],[5000,-6],[5000,-4],[-5000,-4]]};
assert.deepEqual(planStorefronts({...partialWorld,buildings:[...partialWorld.buildings,wideBlocker]}),[]);
const hugeBlocker={...blocker,points:[[-5000,-6000],[5000,-6000],[5000,-4],[-5000,-4]]};
assert.deepEqual(planStorefronts({...partialWorld,buildings:[...partialWorld.buildings,hugeBlocker]}),[]);


// The road rays start beyond the raised metal geometry. A very narrow
// mapped neighboring footprint inside that blind strip must suppress the
// obstructed bay, including its sill, without removing the other bays.
const closeBlocker=[[.8,-.067],[2.2,-.067],[2.2,-.039],[.8,-.039]];
for(const points of [closeBlocker,[...closeBlocker].reverse(),[...closeBlocker,closeBlocker[0]]]){
 const close=withBlocker(points);
 assert.equal(close.length,1);
 assert.deepEqual(close[0].visibleBays,[1,2,3]);
 const mesh=storefrontVertices(close,()=>0);
 assert.ok(mesh.positions.filter((_,i)=>i%3===0).every(x=>x>=3.125-1e-9));
 assert.ok(mesh.positions.length<storefrontVertices(clear,()=>0).positions.length);
}
const adjoining=withBlocker([[.8,0],[2.2,0],[2.2,-.06],[.8,-.06]]);
assert.deepEqual(adjoining[0].visibleBays,[1,2,3]);

// The upper fascia flashing reuses the chamfered metal projection, within
// the existing sill envelope, clear of glass, jambs, and adjacent bay caps.
for(const p of [fixture,reverse]){
 const mesh=storefrontVertices([p],()=>0),verts=[],normals=new Set();
 for(let i=0;i<mesh.positions.length;i+=9){
  if(mesh.colors[i]!==.22&&mesh.colors[i]!==.22*.78)continue;
  const [x,y,z,X,Y,Z,U,V,W]=mesh.positions.slice(i,i+9);
  const n=[(Y-y)*(W-z)-(Z-z)*(V-y),(Z-z)*(U-x)-(X-x)*(W-z),(X-x)*(V-y)-(Y-y)*(U-x)];
  const len=Math.hypot(...n);assert.ok(len>0);
  const expected=n[1]<0?[.22,.24,.25].map(v=>v*.78):[.22,.24,.25];
  for(let j=i;j<i+9;j+=3)assert.deepEqual(mesh.colors.slice(j,j+3),expected);
  normals.add(n.map(v=>Math.round(v/len)).join(','));
  for(let j=i;j<i+9;j+=3)verts.push(mesh.positions.slice(j,j+3));
  assert.ok(mesh.materialIndices[1].includes(i/3));
 }
 assert.equal(verts.length,42);
 assert.deepEqual([...normals].sort(),['-1,0,0','0,-1,0','0,0,-1','0,1,-1','0,1,0','1,0,0']);
 assert.ok(verts.every(([x,y,z])=>x>=.275-1e-9&&x<=2.625+1e-9&&y>=2.93-1e-9&&y<=3.01+1e-9&&z>=-.065-1e-9&&z<=-.035+1e-9));
 assert.ok(verts.some(v=>Math.abs(v[2]+.065)<1e-9));
 // The generic head flashing sheds rain outwards: its rear upper edge
 // stays at the fascia height while the shoulder drops 6 mm and the exposed bevel another 4 mm.
 for(const [offset,expected] of [[.035,3.01],[.061,3.004],[.065,3.000]]){
  const edge=verts.filter(v=>Math.abs(v[2]+offset)<1e-9);
  assert.ok(edge.length>0);
  assert.ok(Math.abs(Math.max(...edge.map(v=>v[1]))-expected)<1e-9);
 }

}
// Count the actual mapped flashing panels; each contains exactly fourteen triangles.
const flashingTriangles=exact.colors.filter((v,i)=>i%9===0&&(v===.22||v===.22*.78)).length;
const shelteredTriangles=exact.colors.filter((v,i)=>i%9===0&&v===.22*.78).length;
assert.equal(shelteredTriangles,flashingTriangles/7);
const sillTriangles=exact.colors.filter((v,i)=>i%9===0&&v===.21).length;
assert.equal(flashingTriangles,sillTriangles);
assert.ok(flashingTriangles>0&&flashingTriangles%14===0);

// Close the fascia-to-wall gap with an upward-facing surface, not a
// cantilever or a second roof. Both footprint windings must agree.
for(const p of [fixture,reverse]){
 const mesh=storefrontVertices([p],()=>0),verts=[];
 for(let i=0;i<mesh.positions.length;i+=9){
  if(mesh.colors[i]!==.26)continue;
  const [x,y,z,X,Y,Z,U,V,W]=mesh.positions.slice(i,i+9);
  assert.ok((Z-z)*(U-x)-(X-x)*(W-z)>0);
  for(let j=i;j<i+9;j+=3){verts.push(mesh.positions.slice(j,j+3));assert.ok(mesh.materialIndices[0].includes(j/3));}
 }
 assert.equal(verts.length,6);
 assert.ok(verts.every(([x,y,z])=>x>=.25-1e-9&&x<=2.65+1e-9&&Math.abs(y-3.15)<1e-9&&z>=-.035-1e-9&&z<=1e-9));
 assert.ok(verts.some(v=>Math.abs(v[2])<1e-9));
 assert.ok(verts.some(v=>Math.abs(v[2]+.035)<1e-9));
}
const returnTriangles=plans.reduce((count,p)=>{
 const m=storefrontVertices([p],h,dem.grid),top=h(...p.center)+Math.min(3.15,p.h-.15);
 for(let i=0;i<m.positions.length;i+=9){
  const [x,y,z,X,Y,Z,U,V,W]=m.positions.slice(i,i+9);
  if(y===top&&Y===top&&V===top&&(Z-z)*(U-x)-(X-x)*(W-z)>0)count++;
 }
 return count;
},0);
assert.equal(returnTriangles,flashingTriangles/7);

// Side returns close the existing 35 mm offset only at exposed run ends.
const sideFaces=mesh=>{
 const out=[];
 for(let i=0;i<mesh.positions.length;i+=9)if(mesh.colors[i]===.25){
  const [x,y,z,X,Y,Z,U,V,W]=mesh.positions.slice(i,i+9);
  const nx=(Y-y)*(W-z)-(Z-z)*(V-y),nz=(X-x)*(V-y)-(Y-y)*(U-x);
  assert.ok(Math.hypot(nx,nz)>0);
  assert.ok(mesh.materialIndices[0].includes(i/3));
  out.push({x,nx,nz,points:[[x,y,z],[X,Y,Z],[U,V,W]]});
 }
 return out;
};
for(const p of [fixture,reverse]){
 const faces=sideFaces(storefrontVertices([p],()=>0));
 assert.equal(faces.length,4);
 for(const f of faces){
  assert.ok(Math.abs(f.x-.25)<1e-8?f.nx<0:f.nx>0);
  assert.ok(Math.abs(f.nz)<1e-8);
  assert.ok(f.points.every(([x,y,z])=>Math.abs(x-f.x)<1e-8&&y>=.12-1e-8&&y<=3.15+1e-8&&z>=-.035-1e-8&&z<=1e-8));
 }
}
assert.equal(sideFaces(storefrontVertices(clear,()=>0)).length,4);
assert.equal(sideFaces(storefrontVertices(gap,()=>0)).length,8);
const stepped={...fixture,a:[0,0],q:[8,0],len:8,center:[4,5],visibleBays:[0,1,2]};
const steppedHeight=(x,z)=>z!==5&&x>3&&x<5?5:0;
assert.equal(sideFaces(storefrontVertices([stepped],steppedHeight)).length,8);
const mappedSideFaces=sideFaces(exact).length;
console.log(JSON.stringify({sideReturnTriangles:mappedSideFaces,sideReturns:mappedSideFaces/2}));

 
// The underside of every base segment meets its supporting wall and follows
// the same sampled grade. Both footprint windings must face downwards.
const residentialBaseReturn=p=>{
 const palette=[0xb89c85,0xd1c4b1,0x9d8273,0xb7b9b3,0xc7ac8d];
 const hex=p.shellMaterial==='brick'?0xa77864:p.shellMaterial==='concrete'?0xc5c1ba:palette[p.shellTint];
 const linear=v=>{const s=v/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;};
 return (hex===undefined?[.37,.31,.27]:[hex>>16&255,hex>>8&255,hex&255].map(linear)).map(v=>v*.70*.85);
};
const baseReturns=(mesh,swatches=[[.28,.24,.21]])=>{
 const out=[];
 for(let i=0;i<mesh.positions.length;i+=9){
  if(!swatches.some(c=>mesh.colors.slice(i,i+9).every((v,j)=>v===c[j%3])))continue;
  const [x,y,z,X,Y,Z,U,V,W]=mesh.positions.slice(i,i+9);
  assert.ok((Z-z)*(U-x)-(X-x)*(W-z)<0);
  assert.ok(mesh.materialIndices[0].includes(i/3));
  out.push([[x,y,z],[X,Y,Z],[U,V,W]]);
 }
 return out;
};
for(const p of [fixture,reverse]){
 const mesh=storefrontVertices([p],diagonalHeight,diagonalGrid),faces=baseReturns(mesh);
 assert.ok(faces.length>=4);
 // Every lower return vertex is at the height of the matching forward
 // base edge, even at a DEM diagonal or wall/ground intersection.
 const front=new Map();
 for(let i=0;i<mesh.positions.length;i+=9)if(mesh.colors[i]===.29){
  for(let j=i;j<i+9;j+=3){
   const [x,y,z]=mesh.positions.slice(j,j+3);
   front.set(x,Math.min(front.get(x)??Infinity,y));
  }
 }
 for(const face of faces){
  assert.ok(face.some(v=>Math.abs(v[2])<1e-9));
  assert.ok(face.some(v=>Math.abs(v[2]+.035)<1e-9));
  for(const [x,y,z] of face){
   assert.ok(z>=-.035-1e-9&&z<=1e-9);
   assert.ok(Math.abs(y-front.get(x))<1e-9);
  }
 }
}
assert.equal(baseReturns(storefrontVertices([fixture],()=>NaN)).length,0);
const mappedBottomFaces=baseReturns(exact,[[.28,.24,.21],...plans.filter(p=>p.residential).map(residentialBaseReturn)]).length;
// Retail uses a fixed plinth color; apartments use a shaded shell swatch.
// Match each residential underside vertex to its actual front plinth edge.
const retailExact=storefrontVertices(plans.filter(p=>!p.residential),h,dem.grid);
assert.equal(baseReturns(retailExact).length,retailExact.colors.filter((v,i)=>i%9===0&&v===.29).length);
let residentialReturns=0;
for(const p of plans.filter(p=>p.residential)){
 const mesh=storefrontVertices([p],h,dem.grid),returns=baseReturns(mesh,[residentialBaseReturn(p)]);
 assert.ok(returns.length>0);
 const palette=[0xb89c85,0xd1c4b1,0x9d8273,0xb7b9b3,0xc7ac8d];
 const hex=p.shellMaterial==='brick'?0xa77864:p.shellMaterial==='concrete'?0xc5c1ba:palette[p.shellTint];
 const linear=v=>{const s=v/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;};
 const low=(hex===undefined?[.37,.31,.27]:[hex>>16&255,hex>>8&255,hex&255].map(linear)).map(v=>v*.70);
 const front=[];let triangles=0;
 const offset=v=>(v[0]-p.a[0])*p.n[0]+(v[2]-p.a[1])*p.n[1];
 for(let i=0;i<mesh.positions.length;i+=9){
  if(!low.every((v,j)=>v===mesh.colors[i+j]))continue;
  const verts=[0,3,6].map(j=>mesh.positions.slice(i+j,i+j+3));
  if(!verts.every(v=>Math.abs(offset(v)-.035)<1e-8))continue;
  triangles++;
  for(let j=0;j<3;j++)if(low.every((v,k)=>v===mesh.colors[i+j*3+k]))front.push(verts[j]);
 }
 assert.equal(returns.length,triangles);
 for(const face of returns)for(const v of face){
  const shift=.035-offset(v);
  const target=[v[0]+p.n[0]*shift,v[1],v[2]+p.n[1]*shift];
  assert.ok(front.some(a=>a.every((x,i)=>Math.abs(x-target[i])<1e-8)));
 }
 residentialReturns+=returns.length;
}
assert.equal(mappedBottomFaces,baseReturns(retailExact).length+residentialReturns);
console.log(JSON.stringify({baseReturnTriangles:mappedBottomFaces,baseReturnSegments:mappedBottomFaces/2}));

 
// Verify the integration contract against the actual shared terrain geometry
// layout, using the original full DEM grid and runtime height callback.
if(process.argv.includes('--three')){
 const T=await import('three'),g=dem.grid,scene=new T.Scene();
 const ground=new T.Mesh(new T.PlaneGeometry(g.dx*(g.nx-1),g.dz*(g.nz-1),g.nx-1,g.nz-1));
 ground.geometry.rotateX(-Math.PI/2);
 ground.geometry.translate(g.x+g.dx*(g.nx-1)/2,0,g.z+g.dz*(g.nz-1)/2);
 scene.add(ground);
 const groundPos=ground.geometry.getAttribute('position');
 for(let k=0;k<groundPos.count;k++)groundPos.setY(k,g.heights[k]);
 const terrain={height:h,wet:()=>false,ground,grid:{nx:g.nx,nz:g.nz,dx:g.dx,dz:g.dz}};
 const allBatches=new Set(plans.map(p=>p.id));
 const fail=[
  [null,dem,world],
  [terrain,{...dem,grid:{...g,verticalDatum:'EGM96'}},world],
  [terrain,{...dem,grid:{...g,x:g.x+.2}},world],
  [terrain,{...dem,grid:{...g,nx:g.nx+1}},world],
  [terrain,{...dem,bounds:dem.bounds.map(v=>v+.01)},world],
  [terrain,dem,{...world,origin:[127,36]}],
  [{...terrain,ground:null},dem,world],
  [{...terrain,grid:{...terrain.grid,dx:g.dx+1}},dem,world],
  [{...terrain,height:()=>0},dem,world],
  [{...terrain,height:(x,z)=>h(x,z)+.5},dem,world],
  [{...terrain,wet:()=>true},dem,world]
 ];
 for(const [runtime,source,map] of fail){
  assert.equal(mountSurveyedStorefronts(T,scene,map,runtime,source,allBatches).count,0);
  assert.equal(scene.children.length,1);
 }
 // A same-size mesh with an incorrect local vertical coordinate must fail.
 const [px,pz]=plans[0].a;
 const node=Math.floor((pz-g.z)/g.dz)*g.nx+Math.floor((px-g.x)/g.dx);
 const originalY=groundPos.getY(node);
 groundPos.setY(node,originalY+1);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 assert.equal(scene.children.length,1);
 groundPos.setY(node,originalY);
 // Find a real intermediate wall node outside the old endpoint/center
 // checks. Corrupt only that node; the mount must reject the entire overlay.
 const nodesAt=([x,z])=>{
  const i=Math.min(g.nx-2,Math.floor((x-g.x)/g.dx)),j=Math.min(g.nz-2,Math.floor((z-g.z)/g.dz));
  return [j*g.nx+i,j*g.nx+i+1,(j+1)*g.nx+i,(j+1)*g.nx+i+1];
 };
 const oldNodes=new Set(plans.flatMap(p=>[p.a,p.q,p.center].flatMap(nodesAt)));
 const interior=plans.flatMap(p=>Array.from({length:19},(_,i)=>{
  const f=(i+1)/20;
  return nodesAt([p.a[0]+(p.q[0]-p.a[0])*f,p.a[1]+(p.q[1]-p.a[1])*f]);
 }).flat()).find(k=>!oldNodes.has(k));
 assert.ok(Number.isInteger(interior));
 const interiorY=groundPos.getY(interior);
 groundPos.setY(interior,interiorY+1);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 assert.equal(scene.children.length,1);
 groundPos.setY(interior,interiorY);
 const ix=interior%g.nx,iz=Math.floor(interior/g.nx);
 const badRuntime={...terrain,wet:(x,z)=>Math.abs(x-(g.x+ix*g.dx))<1e-8&&Math.abs(z-(g.z+iz*g.dz))<1e-8};
 assert.equal(mountSurveyedStorefronts(T,scene,world,badRuntime,dem,allBatches).count,0);
 assert.equal(scene.children.length,1);
 // A sampler can agree at every DEM node while using bilinear interpolation
 // between them. Reject that mismatch on a real touched cell.
 const bilinear=(x,z)=>{
  const u=Math.max(0,Math.min(g.nx-1,(x-g.x)/g.dx)),v=Math.max(0,Math.min(g.nz-1,(z-g.z)/g.dz));
  const i=Math.min(g.nx-2,Math.floor(u)),j=Math.min(g.nz-2,Math.floor(v)),a=u-i,b=v-j,k=j*g.nx+i;
  return (1-a)*(1-b)*g.heights[k]+a*(1-b)*g.heights[k+1]+(1-a)*b*g.heights[k+g.nx]+a*b*g.heights[k+g.nx+1];
 };
 const [cx,cz]=plans[0].center;
 const col=Math.floor((cx-g.x)/g.dx),row=Math.floor((cz-g.z)/g.dz);
 const sampleX=g.x+(col+1/3)*g.dx,sampleZ=g.z+(row+1/3)*g.dz;
 const wrongInterior={...terrain,height:(x,z)=>Math.abs(x-sampleX)<1e-8&&Math.abs(z-sampleZ)<1e-8?h(x,z)+.05:h(x,z)};
 assert.equal(mountSurveyedStorefronts(T,scene,world,wrongInterior,dem,allBatches).count,0);
 assert.equal(mountSurveyedStorefronts(T,scene,world,{...terrain,height:bilinear},dem,allBatches).count,0);
 assert.equal(mountSurveyedStorefronts(T,scene,world,{...terrain,wet:(x,z)=>Math.abs(x-sampleX)<1e-8&&Math.abs(z-sampleZ)<1e-8},dem,allBatches).count,0);
 assert.equal(scene.children.length,1);
 // Same vertex buffer and CPU sampler, but the visible terrain has the
 // opposite diagonal in a touched cell. Reject both first and repeat mounts.
 const groundIndex=ground.geometry.getIndex(),cellOffset=(row*(g.nx-1)+col)*6;
 const savedIndices=Array.from(groundIndex.array.slice(cellOffset,cellOffset+6));
 const nw=row*g.nx+col,ne=nw+1,sw=nw+g.nx,se=sw+1;
 const flipped=[nw,sw,se,nw,se,ne];
 groundIndex.array.set(flipped,cellOffset);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 assert.equal(scene.children.length,1);
 groundIndex.array.set(savedIndices,cellOffset);
 ground.geometry.setIndex(null);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 ground.geometry.setIndex(groundIndex);
 // Buffers are valid but the actual scene-space terrain is not.
 ground.position.y=1;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 ground.position.y=0;
 ground.scale.x=2;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 ground.scale.x=1;
 ground.rotation.y=.1;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 ground.rotation.y=0;
 ground.matrixAutoUpdate=false;ground.matrix.makeTranslation(0,1,0);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 ground.matrix.identity();ground.matrixAutoUpdate=true;
 const otherGroundScene=new T.Scene();otherGroundScene.add(ground);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 otherGroundScene.remove(ground);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 scene.add(ground);
 // Valid terrain alone cannot establish common-shell ownership.
 for(const ids of [undefined,null,[],new Set()]){
  assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,ids).count,0);
  assert.equal(scene.children.length,1);
 }
 // Same DEM and buffers, but no rendered supporting terrain.
 ground.geometry.setDrawRange(0,0);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 assert.equal(scene.children.length,1);
 ground.geometry.setDrawRange(0,Infinity);
 const mounted=mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches);
 for(const [start,count] of [[0,cellOffset+3],[cellOffset+3,Infinity],[1,Infinity],[0,NaN],[0,-1],[0,0]]){
  ground.geometry.setDrawRange(start,count);
  assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
  assert.equal(mounted.mesh.visible,false);
  assert.equal(scene.children.length,2);
  ground.geometry.setDrawRange(0,Infinity);
  assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),mounted);
  assert.equal(mounted.mesh.visible,true);
 }
 ground.geometry.setDrawRange(0,groundIndex.count);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),mounted);
 // A remote clipped triangle outside the touched cells does not invalidate the overlay.
 ground.geometry.setDrawRange(3,groundIndex.count-3);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),mounted);
 ground.geometry.setDrawRange(0,Infinity);
 for(const ids of [undefined,null,[],new Set()]){
  assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,ids).count,0);
  assert.equal(mounted.mesh.visible,false);
  assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),mounted);
  assert.equal(mounted.mesh.visible,true);
  assert.equal(scene.children.length,2);
 }
 assert.deepEqual(mounted.ids,exact.ids);
 assert.equal(mounted.mesh.geometry.index.count,exact.positions.length/3);
 assert.equal(scene.children.length,2);
 assert.equal(mounted.mesh.geometry.groups.length,3);
 // Both ground and overlay have baked Seattle coordinates. Reject an
 // independently transformed overlay, including manual matrix-world mode.
 const overlay=mounted.mesh;
 const transformCases=[
  [()=>{overlay.position.x=1;},()=>{overlay.position.x=0;}],
  [()=>{overlay.rotation.y=.1;},()=>{overlay.rotation.y=0;}],
  [()=>{overlay.scale.z=2;},()=>{overlay.scale.z=1;}],
  [()=>{overlay.matrixAutoUpdate=false;overlay.matrix.makeTranslation(0,1,0);},
   ()=>{overlay.matrix.identity();overlay.matrixAutoUpdate=true;}],
  [()=>{overlay.matrixWorldAutoUpdate=false;},()=>{overlay.matrixWorldAutoUpdate=true;}],
  [()=>{ground.matrixWorldAutoUpdate=false;},()=>{ground.matrixWorldAutoUpdate=true;}]
 ];
 for(const [move,restore] of transformCases){
  move();
  assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
  assert.equal(overlay.visible,false);
  assert.equal(scene.children.length,2);
  restore();
  assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),mounted);
  assert.equal(overlay.visible,true);
 }
 overlay.visible=false;
 overlay.position.y=1;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 overlay.position.y=0;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),mounted);
 assert.equal(overlay.visible,false);
 overlay.visible=true;
 ground.position.y=1;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 assert.equal(mounted.mesh.visible,false);
 ground.position.y=0;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),mounted);
 assert.equal(mounted.mesh.visible,true);
 otherGroundScene.add(ground);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 assert.equal(mounted.mesh.visible,false);
 scene.add(ground);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),mounted);
 assert.equal(mounted.mesh.visible,true);
 const direct=addStorefronts(T,new T.Scene(),world,h,g);
 for(const name of ['position','normal','color']){
  assert.deepEqual(Array.from(mounted.mesh.geometry.getAttribute(name).array),Array.from(direct.mesh.geometry.getAttribute(name).array));
 }
 assert.deepEqual(Array.from(mounted.mesh.geometry.index.array),Array.from(direct.mesh.geometry.index.array));
 // In-place index edits do not change BufferAttribute identity.
 groundIndex.array.set(flipped,cellOffset);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 assert.equal(mounted.mesh.visible,false);
 assert.equal(scene.children.length,2);
 groundIndex.array.set(savedIndices,cellOffset);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),mounted);
 assert.equal(mounted.mesh.visible,true);
 // Retrying the surveyed integration hook must not stack coplanar meshes.
 for(let i=0;i<3;i++){
  assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),mounted);
  assert.equal(scene.children.length,2);
 }
 assert.equal(mountSurveyedStorefronts(T,scene,{...world},terrain,dem,allBatches).count,0);
 assert.equal(mountSurveyedStorefronts(T,scene,world,{...terrain},dem,allBatches).count,0);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,{...dem},allBatches).count,0);
 assert.equal(scene.children.length,2);
 assert.equal(mounted.mesh.visible,false);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),mounted);
 assert.equal(mounted.mesh.visible,true);
 // A caller-hidden overlay must stay hidden after a rejected retry.
 mounted.mesh.visible=false;
 assert.equal(mountSurveyedStorefronts(T,scene,{...world},terrain,dem,allBatches).count,0);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),mounted);
 assert.equal(mounted.mesh.visible,false);
 mounted.mesh.visible=true;
 // Same-object OSM updates must not reuse obsolete frontage, even if
 // the matching building IDs and surveyed terrain remain unchanged.
 const edited=world.buildings.find(b=>b.id===plans[0].id),savedTags=edited.tags;
 try{
  edited.tags={...savedTags,'building:material':savedTags['building:material']==='brick'?'concrete':'brick'};
  assert.deepEqual(planStorefronts(world).map(p=>p.id),plans.map(p=>p.id));
  assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
  assert.equal(mounted.mesh.visible,false);
  assert.equal(scene.children.length,2);
  edited.tags={...savedTags,window:'no'};
  assert.ok(!planStorefronts(world).some(p=>p.id===edited.id));
  assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
  assert.equal(mounted.mesh.visible,false);
 }finally{edited.tags=savedTags;}
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),mounted);
 assert.equal(mounted.mesh.visible,true);
 assert.equal(scene.children.length,2);
 // A coherent same-object DEM edit must also reject the stale geometry:
 // matching revised node values and triangle heights do not make the
 // already-built storefront elevations current. Restore the exact source.
 const savedHeight=g.heights[node];
 try{
  g.heights[node]=savedHeight+1;
  groundPos.setY(node,savedHeight+1);
  assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
  assert.equal(mounted.mesh.visible,false);
  assert.equal(scene.children.length,2);
 }finally{
  g.heights[node]=savedHeight;
  groundPos.setY(node,originalY);
 }
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),mounted);
 assert.equal(mounted.mesh.visible,true);
 // An unrelated DEM node must not invalidate the district overlay.
 const outside=g.heights[0],outsideY=groundPos.getY(0);
 try{
  g.heights[0]=outside+1;groundPos.setY(0,outside+1);
  assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),mounted);
 }finally{g.heights[0]=outside;groundPos.setY(0,outsideY);}
 // Mutating the same terrain object must not bypass the survey gate.
 const originalWet=terrain.wet;
 terrain.wet=()=>true;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 terrain.wet=originalWet;
 groundPos.setY(interior,interiorY+1);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 assert.equal(mounted.mesh.visible,false);
 groundPos.setY(interior,interiorY);
 const replacementPosition=groundPos.clone();
 ground.geometry.setAttribute('position',replacementPosition);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 ground.geometry.setAttribute('position',groundPos);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),mounted);
 assert.equal(mounted.mesh.visible,true);
 // An index-buffer replacement can change the rendered terrain topology
 // independently of the position buffer. Match the existing position lease.
 const replacementIndex=groundIndex.clone();
 ground.geometry.setIndex(replacementIndex);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 assert.equal(mounted.mesh.visible,false);
 ground.geometry.setIndex(groundIndex);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),mounted);
 assert.equal(mounted.mesh.visible,true);
 groundPos.needsUpdate=true;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 assert.equal(scene.children.length,2);
 assert.equal(mounted.mesh.visible,false);
 // Explicit release permits a fresh mount and disposes only the district
 // resources, even if the previous overlay is hidden after a stale retry.
 const sentinel=new T.Object3D();scene.add(sentinel);
 let disposed=0;
 mounted.mesh.geometry.addEventListener('dispose',()=>disposed++);
 for(const m of mounted.mesh.material)m.addEventListener('dispose',()=>disposed++);
 assert.equal(releaseSurveyedStorefronts(scene),true);
 assert.equal(disposed,4);
 assert.equal(mounted.mesh.parent,null);
 assert.deepEqual(scene.children,[ground,sentinel]);
 assert.equal(releaseSurveyedStorefronts(scene),false);
 assert.equal(disposed,4);
 let fresh=mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches);
 assert.ok(fresh.mesh!==mounted.mesh);
 assert.deepEqual(fresh.ids,mounted.ids);
 assert.equal(scene.children.length,3);
 // A terrain index re-upload must require an explicit rebuild, even if the
 // sampled CPU indices still agree. Do not silently retain a stale mount.
 groundIndex.needsUpdate=true;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 assert.equal(fresh.mesh.visible,false);
 assert.equal(scene.children.length,3);
 assert.equal(releaseSurveyedStorefronts(scene),true);
 fresh=mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches);
 assert.deepEqual(fresh.ids,mounted.ids);
 assert.equal(fresh.mesh.visible,true);
 // A renderer may modify the existing geometry rather than replace it.
 // A clipped range or changed material group must not be certified as the
 // complete overlay. Restoring exact state should reuse the original mesh.
 const leased=fresh.mesh.geometry;
 const retry=()=>mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches);
 const reject=()=>{
  assert.equal(retry().count,0);
  assert.equal(fresh.mesh.visible,false);
  assert.equal(scene.children.length,3);
 };
 leased.setDrawRange(0,3);
 reject();
 leased.setDrawRange(0,Infinity);
 assert.equal(retry(),fresh);
 assert.equal(fresh.mesh.visible,true);
 const firstGroup=leased.groups[0],originalCount=firstGroup.count;
 firstGroup.count-=3;
 reject();
 firstGroup.count=originalCount;
 assert.equal(retry(),fresh);
 assert.equal(fresh.mesh.visible,true);
 for(const name of ['position','normal','color']){
  const original=leased.getAttribute(name);
  leased.setAttribute(name,original.clone());
  reject();
  leased.setAttribute(name,original);
  assert.equal(retry(),fresh);
  assert.equal(fresh.mesh.visible,true);
 }
 const leasedIndex=leased.getIndex();
 leased.setIndex(leasedIndex.clone());
 reject();
 leased.setIndex(leasedIndex);
 assert.equal(retry(),fresh);
 assert.equal(fresh.mesh.visible,true);
 leased.getAttribute('position').needsUpdate=true;
 reject();
 assert.equal(releaseSurveyedStorefronts(scene),true);
 fresh=retry();
 assert.deepEqual(fresh.ids,mounted.ids);
 assert.equal(fresh.mesh.visible,true);
 // A caller replacing geometry or a material must not reuse the cached
 // surveyed overlay, or have its foreign resources disposed by release.
 const ownedGeometry=fresh.mesh.geometry,ownedMaterials=fresh.mesh.material.slice();
 const foreignGeometry=new T.BufferGeometry(),foreignMaterial=new T.MeshStandardMaterial();
 let ownedDisposals=0,foreignDisposals=0;
 ownedGeometry.addEventListener('dispose',()=>ownedDisposals++);
 for(const m of ownedMaterials)m.addEventListener('dispose',()=>ownedDisposals++);
 foreignGeometry.addEventListener('dispose',()=>foreignDisposals++);
 foreignMaterial.addEventListener('dispose',()=>foreignDisposals++);
 fresh.mesh.geometry=foreignGeometry;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 assert.equal(fresh.mesh.visible,false);
 fresh.mesh.geometry=ownedGeometry;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),fresh);
 assert.equal(fresh.mesh.visible,true);
 fresh.mesh.material[0]=foreignMaterial;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches).count,0);
 assert.equal(fresh.mesh.visible,false);
 fresh.mesh.geometry=foreignGeometry;
 assert.equal(releaseSurveyedStorefronts(scene),true);
 assert.equal(ownedDisposals,4);
 assert.equal(foreignDisposals,0);
 foreignGeometry.dispose();foreignMaterial.dispose();
 fresh=mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches);
 assert.deepEqual(fresh.ids,mounted.ids);
 // A grouped or nested overlay is still rendered in this scene, even
 // though it is no longer a direct child. Retrying must not duplicate it.
 const group=new T.Group(),nested=new T.Group();scene.add(group);group.add(nested);
 for(const parent of [group,nested]){
  parent.add(fresh.mesh);
  let groupedDisposals=0;
  const trackDispose=()=>groupedDisposals++;
  fresh.mesh.geometry.addEventListener('dispose',trackDispose);
  for(const material of fresh.mesh.material)material.addEventListener('dispose',trackDispose);
  assert.equal(releaseSurveyedStorefronts(scene),false);
  assert.equal(groupedDisposals,0);
  fresh.mesh.geometry.removeEventListener('dispose',trackDispose);
  for(const material of fresh.mesh.material)material.removeEventListener('dispose',trackDispose);
  assert.deepEqual(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),{count:0,mesh:null,ids:[]});
  assert.equal(fresh.mesh.parent,parent);
  assert.equal(fresh.mesh.visible,true);
  let overlays=0;scene.traverse(o=>{if(o.name===fresh.mesh.name)overlays++;});
  assert.equal(overlays,1);
 }
 scene.add(fresh.mesh);scene.remove(group);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches),fresh);
 // A caller-reparented mesh is no longer owned by the old scene.
 const other=new T.Scene();other.add(fresh.mesh);
 let externalDisposals=0;fresh.mesh.geometry.addEventListener('dispose',()=>externalDisposals++);
 assert.equal(releaseSurveyedStorefronts(scene),false);
 assert.equal(externalDisposals,0);
 assert.equal(fresh.mesh.parent,other);
 assert.deepEqual(scene.children,[ground,sentinel]);
 other.remove(fresh.mesh);fresh.mesh.geometry.dispose();fresh.mesh.material.forEach(m=>m.dispose());
 assert.equal(externalDisposals,1);
 const rebuilt=mountSurveyedStorefronts(T,scene,world,terrain,dem,allBatches);
 assert.deepEqual(rebuilt.ids,mounted.ids);
 assert.equal(releaseSurveyedStorefronts(scene),true);
 assert.deepEqual(scene.children,[ground,sentinel]);
 scene.remove(sentinel);scene.remove(ground);
 ground.geometry.dispose();ground.material.dispose();
 console.log(JSON.stringify({surveyedMount:mounted.count,triangles:mounted.mesh.geometry.index.count/3,rejectedMismatches:fail.length}));
}

 
// Match the existing common-shell material palette on explicitly mapped
// brick/concrete. A brick-only mortar course partitions the existing fascia.
const tagWorld=tags=>({...partialWorld,buildings:partialWorld.buildings.map(b=>({...b,tags:{...b.tags,...tags}}))});
for(const tags of [{window:'no'},{building:'garage',shop:'hardware'},{building:'industrial',shop:'hardware'},{building:'roof',shop:'hardware'},{building:'shed',shop:'hardware'}]){
 assert.deepEqual(planStorefronts(tagWorld(tags)),[]);
}
assert.equal(planStorefronts(tagWorld({'building:material':'wood'}))[0].shellMaterial,undefined);
const neutral=storefrontVertices([fixture],()=>0);
const concrete=storefrontVertices([{...fixture,shellMaterial:'concrete'}],()=>0);
assert.equal(planStorefronts(tagWorld({'building:material':'concrete'}))[0].shellMaterial,'concrete');
assert.deepEqual(concrete.positions,neutral.positions);
assert.deepEqual(concrete.materialIndices,neutral.materialIndices);
const expectedConcrete=[197,193,186].map(v=>{const s=v/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;});
let changedConcrete=0;
for(let i=0;i<neutral.colors.length;i+=3){
 const before=neutral.colors.slice(i,i+3),after=concrete.colors.slice(i,i+3);
 if(before.join(',')===after.join(','))continue;
 const cap=before.join(',')==='0.26,0.23,0.21';
 const shaded=before.every((v,j)=>v===[.37,.31,.27][j]*.88);
 if(!cap&&!shaded)assert.deepEqual(before,[.37,.31,.27]);
 assert.deepEqual(after,cap?expectedConcrete.map(v=>v*.70):shaded?expectedConcrete.map(v=>v*.88):expectedConcrete);
 assert.ok(concrete.materialIndices[0].includes(i/3));changedConcrete++;
}
assert.equal(changedConcrete,18);
assert.equal(planStorefronts(tagWorld({'building:material':'brick'}))[0].shellMaterial,'brick');
const mortarColor=[.291,.245,.205];
const mortarVertices=mesh=>mesh.materialIndices[0].filter(i=>mortarColor.every((c,j)=>mesh.colors[i*3+j]===c));
for(const plan of [fixture,reverse]){
 const plain=storefrontVertices([plan],()=>0);
 const brick=storefrontVertices([{...plan,shellMaterial:'brick'}],()=>0);
 assert.deepEqual(brick.ids,plain.ids);
 // Fixture's 2.4 m exposed bay has 36 head joints plus two bed joints.
 assert.equal(brick.positions.length,plain.positions.length+36*38);
 assert.equal(brick.materialIndices[0].length,plain.materialIndices[0].length+12*38);
 for(const group of [1,2]){
  const stream=(mesh,g)=>mesh.materialIndices[g].flatMap(i=>mesh.positions.slice(i*3,i*3+3));
  assert.deepEqual(stream(brick,group),stream(plain,group));
 }
 const joint=mortarVertices(brick);
 assert.equal(joint.length,228);
 for(const i of joint){
  const y=brick.positions[i*3+1];
  assert.ok([2.83,2.94,2.952,3.06,3.072,3.15].some(h=>Math.abs(y-h)<1e-9));
  assert.ok(Math.abs(Math.abs(brick.positions[i*3+2])-.035)<1e-9);
 }
}
let mappedBrickJoints=0;
for(const plan of plans){
 const mesh=storefrontVertices([plan],h,dem.grid);
 const {shellMaterial,...untagged}=plan;
 const plain=storefrontVertices([untagged],h,dem.grid);
 assert.deepEqual(mesh.ids,plain.ids);
 if(shellMaterial==='brick'){
  const joints=mortarVertices(mesh);
  assert.equal(joints.length%6,0);
  // A clipped head joint at a bay edge adds only one partition, while an
  // interior joint adds two. Both retain the same planar envelope.
  const added=mesh.positions.length-plain.positions.length;
  assert.ok(added>=joints.length*3&&added<=joints.length*6);
  mappedBrickJoints+=joints.length/6;
 }else{
  assert.deepEqual(mesh.positions,plain.positions);
  assert.deepEqual(mesh.materialIndices,plain.materialIndices);
 }
}
assert.ok(mappedBrickJoints>0);
console.log(JSON.stringify({mappedBrickJoints,brickJointTriangles:mappedBrickJoints*2}));

 // Preserve group order, empty groups, and the WebGL primitive-restart boundary.
for(const count of [65535,65536,70000]){
 const remap=Uint32Array.of(count-1,0,1);
 const groups=[[2,0],[],[1,0]];
 const indices=groupedStorefrontIndices(groups,remap,count);
 assert.ok(indices instanceof (count<=65535?Uint16Array:Uint32Array));
 assert.deepEqual(Array.from(indices),[1,count-1,0,count-1]);
}
assert.equal(groupedStorefrontIndices([[],[],[]],new Uint32Array(0),0).length,0);


 // Explicit negative bridge/tunnel tags still describe at-grade streets.
const retagAve=(tags,points=partialWorld.roads[0].points)=>({...partialWorld,roads:[{...partialWorld.roads[0],tags:{...partialWorld.roads[0].tags,...tags},points}]});
for(const tags of [{bridge:'no'},{tunnel:'no'},{bridge:'no',tunnel:'no'}])
 assert.deepEqual(planStorefronts(retagAve(tags)),clear);
for(const tags of [{bridge:'yes'},{bridge:'viaduct'},{tunnel:'yes'},{tunnel:'building_passage'},{tunnel:'culvert'}])
 assert.deepEqual(planStorefronts(retagAve(tags)),[]);
assert.deepEqual(planStorefronts(retagAve({},[[-20,-12],null,[32,-12]])),[]);
assert.deepEqual(planStorefronts(retagAve({},null)),[]);
assert.deepEqual(planStorefronts(retagAve({},[[-20,-12],[32,-12],null,[NaN,0]])),[]);
for(const origin of [[NaN,47.655],[-122.308,Infinity],['-122.308',47.655],[-122.308,47.655,0]])
 assert.deepEqual(planStorefronts({...partialWorld,origin}),[]);

 // An unclosed triangle is still a valid neighboring footprint. Do not
 // fabricate a visible frontage through it, or crash on malformed stations.
 const triangleBlocker=[[.8,-6],[1.1,-6],[.95,-4]];
 for(const points of [triangleBlocker,[...triangleBlocker,triangleBlocker[0]]])
  assert.deepEqual(withBlocker(points)[0].visibleBays,[1,2,3]);
 for(const b of [null,{}, {...blocker,points:[null,[1,2],[3,4]]},{...blocker,points:[[0,1],[0,1],[1,2]]}])
  assert.deepEqual(planStorefronts({...partialWorld,buildings:[...partialWorld.buildings,b]}),clear);

// Subdue the existing glass gradient only for explicit OSM vacancy; never
// invent shutters, signs, tenants or business hours. Keep the shell and batches.
for(const tags of [{shop:'vacant'},{amenity:'vacant'}]){
 assert.equal(planStorefronts(tagWorld(tags))[0].vacant,true);
}
for(const tags of [{shop:'no'},{shop:'hardware'},{amenity:'restaurant'},{}]){
 assert.equal(planStorefronts(tagWorld(tags))[0].vacant,undefined);
}
const dim=storefrontVertices([{...fixture,vacant:true}],()=>0);
assert.deepEqual(dim.positions,neutral.positions);
assert.deepEqual(dim.ids,neutral.ids);
assert.deepEqual(dim.materialIndices,neutral.materialIndices);
const fixtureGlass=new Set(neutral.materialIndices[2]);
for(let i=0;i<neutral.colors.length;i++){
 assert.equal(dim.colors[i],neutral.colors[i]*(fixtureGlass.has(Math.floor(i/3))?.65:1));
}
const vacancyPlans=plans.filter(p=>p.vacant);
assert.ok(vacancyPlans.length>0);
assert.ok(vacancyPlans.every(p=>world.buildings.some(b=>b.id===p.id&&(b.tags.shop==='vacant'||b.tags.amenity==='vacant'))));
const withoutVacancy=storefrontVertices(plans.map(({vacant,...p})=>p),h,dem.grid);
assert.deepEqual(exact.positions,withoutVacancy.positions);
assert.deepEqual(exact.materialIndices,withoutVacancy.materialIndices);
assert.deepEqual(exact.ids,withoutVacancy.ids);
let vacancyVertices=0;
const realGlass=new Set(exact.materialIndices[2]);
for(let i=0;i<exact.colors.length;i+=3){
 if(exact.colors[i]===withoutVacancy.colors[i]&&exact.colors[i+1]===withoutVacancy.colors[i+1]&&exact.colors[i+2]===withoutVacancy.colors[i+2])continue;
 assert.ok(realGlass.has(i/3));
 for(let j=0;j<3;j++)assert.equal(exact.colors[i+j],withoutVacancy.colors[i+j]*.65);
 vacancyVertices++;
}
assert.ok(vacancyVertices>0);
console.log(JSON.stringify({vacantBuildings:vacancyPlans.length,changedGlazingTriangles:vacancyVertices/3}));

// Road descriptors are precomputed once; invalid records must not prevent the
// valid mapped Ave from matching or create a segment with infinite length.
assert.deepEqual(planStorefronts({...partialWorld,roads:[null,{},...partialWorld.roads]}),clear);
assert.deepEqual(planStorefronts({...partialWorld,roads:{}}),[]);
assert.deepEqual(planStorefronts({...partialWorld,roads:[{...partialWorld.roads[0],points:[[-1e308,-12],[1e308,-12]]},...partialWorld.roads]}),clear);
assert.deepEqual(planStorefronts({...partialWorld,roads:[{...partialWorld.roads[0],points:[[-20,-12],[-20,-12],[32,-12]]}]}),clear);


// Overlapping OSM ways can establish clear coverage at different setbacks.
// Do not reject the already-proven prefix merely because the more distant
// way has an obstruction behind the nearer road. Keep checking its suffix.
const overlapRoads=[
 {...partialWorld.roads[0],id:10,points:[[-20,-10],[1.5,-10]]},
 {...partialWorld.roads[0],id:11,points:[[0,-20],[32,-20]]}
];
const overlapBlocker={...blocker,points:[[.7,-17],[.9,-17],[.9,-15],[.7,-15]]};
const overlapWorld={...partialWorld,roads:overlapRoads,buildings:[...partialWorld.buildings,overlapBlocker]};
assert.deepEqual(planStorefronts(overlapWorld)[0].visibleBays,clear[0].visibleBays);
assert.deepEqual(planStorefronts({...overlapWorld,roads:[...overlapRoads].reverse()})[0].visibleBays,clear[0].visibleBays);
const suffixBlocker={...overlapBlocker,points:[[2,-17],[2.2,-17],[2.2,-15],[2,-15]]};
assert.deepEqual(planStorefronts({...overlapWorld,buildings:[...partialWorld.buildings,suffixBlocker]})[0].visibleBays,[1,2,3]);
const overlapGap=[overlapRoads[0],{...overlapRoads[1],points:[[1.6,-20],[32,-20]]}];
assert.deepEqual(planStorefronts({...overlapWorld,roads:overlapGap})[0].visibleBays,[1,2,3]);

// Match the shared UW shell's rendered tint, not a guessed physical material.
const shellPalette=[0xb89c85,0xd1c4b1,0x9d8273,0xb7b9b3,0xc7ac8d];
const linearByte=v=>{const s=v/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;};
for(let shellTint=0;shellTint<shellPalette.length;shellTint++){
 const tinted=storefrontVertices([{...fixture,shellTint}],()=>0);
 assert.deepEqual(tinted.positions,neutral.positions);
 assert.deepEqual(tinted.materialIndices,neutral.materialIndices);
 const hex=shellPalette[shellTint];
 const expected=[hex>>16&255,hex>>8&255,hex&255].map(linearByte);
 let changed=0;
 for(let i=0;i<tinted.colors.length;i+=3){
  if(tinted.colors.slice(i,i+3).every((c,j)=>c===neutral.colors[i+j]))continue;
  const cap=neutral.colors.slice(i,i+3).join(',')==='0.26,0.23,0.21';
  const shaded=neutral.colors.slice(i,i+3).every((v,j)=>v===[.37,.31,.27][j]*.88);
  if(!cap&&!shaded)assert.deepEqual(neutral.colors.slice(i,i+3),[.37,.31,.27]);
  assert.deepEqual(tinted.colors.slice(i,i+3),cap?expected.map(v=>v*.70):shaded?expected.map(v=>v*.88):expected);
  assert.ok(tinted.materialIndices[0].includes(i/3));changed++;
 }
 assert.equal(changed,18);
}
const tintPlans=plans.filter(p=>p.shellTint!==undefined);
assert.ok(tintPlans.length>0);
assert.ok(tintPlans.every(p=>!p.shellMaterial&&p.shellTint===Math.abs(Number(p.id)||0)%5));
const untinted=storefrontVertices(plans.map(({shellTint,...p})=>p),h,dem.grid);
assert.deepEqual(exact.positions,untinted.positions);
assert.deepEqual(exact.materialIndices,untinted.materialIndices);
assert.deepEqual(exact.ids,untinted.ids);
let tintVertices=0;
const masonryTint=new Set(exact.materialIndices[0]);
for(let i=0;i<exact.colors.length;i+=3){
 if(exact.colors.slice(i,i+3).every((c,j)=>c===untinted.colors[i+j]))continue;
 assert.ok([[.37,.31,.27],[.37,.31,.27].map(v=>v*.88),[.37,.31,.27].map(v=>v*.70),[.37,.31,.27].map(v=>v*.70*.85),[.26,.23,.21]].some(c=>c.every((v,j)=>v===untinted.colors[i+j])));
 assert.ok(masonryTint.has(i/3));tintVertices++;
}
assert.ok(tintVertices>0);
console.log(JSON.stringify({tintedShells:tintPlans.length,tintedFasciaTriangles:tintVertices/3}));

// OSM area outlines and unconfirmed vertical layers are not at-grade
// centerlines. Explicit negative tags must not exclude a full retail shell.
for(const tags of [{area:'yes'},{layer:'1'},{layer:'-1'},{layer:'invalid'}]){
 const road={...partialWorld.roads[0],tags:{...partialWorld.roads[0].tags,...tags}};
 assert.deepEqual(planStorefronts({...partialWorld,roads:[road]}),[]);
}
for(const tags of [{area:'no'},{layer:'0'},{layer:0},{bridge:'no',tunnel:'no',area:'no',layer:'0'}]){
 const road={...partialWorld.roads[0],tags:{...partialWorld.roads[0].tags,...tags}};
 assert.deepEqual(planStorefronts({...partialWorld,roads:[road]}),clear);
}
for(const part of ['no','yes','roof','verticalpassage']){
 const building={...partialWorld.buildings[0],tags:{...partialWorld.buildings[0].tags,'building:part':part}};
 assert.deepEqual(planStorefronts({...partialWorld,buildings:[building]}),part==='no'?clear:[]);
}


// A real short OSM centerline segment is not a gap. Match the shared
// street renderer's surveyed cutoff instead of dropping sub-metre links.
const shortLink={...partialWorld,roads:[{...partialWorld.roads[0],
 points:[[-20,-12],[3.6,-12],[3.8,-12],[32,-12]]}]};
assert.deepEqual(planStorefronts(shortLink),clear);
assert.deepEqual(storefrontVertices(planStorefronts(shortLink),()=>0),storefrontVertices(clear,()=>0));
const shortLinkReversed={...shortLink,roads:shortLink.roads.map(r=>({...r,points:[...r.points].reverse()}))};
assert.deepEqual(planStorefronts(shortLinkReversed),clear);
const missingShortLink={...partialWorld,roads:[splitRoad(10,-20,3.6),splitRoad(11,3.8,32)]};
assert.deepEqual(planStorefronts(missingShortLink)[0].visibleBays,[0,2,3]);


// Dense OSM input validation follows the common terrain adapter. Sparse JS
// arrays must not bypass station validation or fabricate edges across holes.
const sparseStation=[-122.308,,];
assert.deepEqual(planStorefronts({...partialWorld,origin:sparseStation}),[]);
assert.deepEqual(planStorefronts(retagAve({},[[-20,-12],[,-12],[32,-12]])),[]);
const sparseRing=partialWorld.buildings[0].points.slice();delete sparseRing[2];
assert.deepEqual(planStorefronts({...partialWorld,buildings:[{...partialWorld.buildings[0],points:sparseRing}]}),[]);
assert.deepEqual(planStorefronts({...partialWorld,buildings:[...partialWorld.buildings,{...blocker,points:sparseRing}]}),clear);
assert.deepEqual(planStorefronts({...partialWorld,buildings:[...partialWorld.buildings,{...blocker,points:[[0,-4],[,-5],[2,-4]]}]}),clear);


// The plinth follows the existing terrain edge and uses a subtle upper
// masonry tint. Both winding directions must keep the dark lower edge.
for(const p of [fixture,reverse]){
 const mesh=storefrontVertices([p],diagonalHeight,diagonalGrid);
 let count=0;
 for(let i=0;i<mesh.positions.length;i+=9){
  if(mesh.colors[i]!==.29)continue;
  const upper=Math.max(mesh.positions[i+1],mesh.positions[i+4],mesh.positions[i+7]);
  const lower=Math.min(mesh.positions[i+1],mesh.positions[i+4],mesh.positions[i+7]);
  assert.ok(upper>lower);
  for(let j=i;j<i+9;j+=3){
   const expected=Math.abs(mesh.positions[j+1]-upper)<1e-9?[.34,.30,.26]:[.29,.25,.22];
   assert.deepEqual(mesh.colors.slice(j,j+3),expected);
   assert.ok(mesh.materialIndices[0].includes(j/3));
  }
  count++;
 }
 assert.ok(count>0);
}


// Chamfered plinth trim is generic visual geometry, not a surveyed detail.
// Both wall windings retain outward, upper, lower, side and bevel normals.
for(const p of [fixture,reverse]){
 const mesh=storefrontVertices([p],()=>0),normals=new Set();let vertices=0;
 for(let i=0;i<mesh.positions.length;i+=9){
  if(mesh.colors[i]!==.205)continue;
  const [x,y,z,X,Y,Z,U,V,W]=mesh.positions.slice(i,i+9);
  const n=[(Y-y)*(W-z)-(Z-z)*(V-y),(Z-z)*(U-x)-(X-x)*(W-z),(X-x)*(V-y)-(Y-y)*(U-x)];
  const len=Math.hypot(...n);assert.ok(len>0);
  normals.add(n.map(v=>Math.round(v/len)).join(','));
  for(let j=i;j<i+9;j+=3){
   const [x,y,z]=mesh.positions.slice(j,j+3);
   assert.ok(x>=.275-1e-9&&x<=2.625+1e-9&&y>=.19-1e-9&&y<=.28+1e-9&&z>=-.055-1e-9&&z<=-.035+1e-9);
   assert.ok(mesh.materialIndices[1].includes(j/3));vertices++;
  }
 }
 assert.equal(vertices,42);
 assert.deepEqual([...normals].sort(),['-1,0,0','0,-1,0','0,0,-1','0,1,-1','0,1,0','1,0,0']);
 const edgeY=z=>Math.max(...mesh.positions.filter((v,i)=>i%3===1&&mesh.colors[i-1]===.205&&Math.abs(mesh.positions[i+1]-z)<1e-9));
 assert.ok(Math.abs(edgeY(-.047)-.28)<1e-9);
 assert.ok(Math.abs(edgeY(-.055)-.272)<1e-9);
}
// A steep or uneven bay must still put the trim entirely above its highest
// sampled grade, and below the sill. The existing projection is unchanged.
const raisedTrim=storefrontVertices([fixture],ridge);
const trimY=raisedTrim.positions.filter((_,i)=>i%3===1&&raisedTrim.colors[i-1]===.205);
const raisedSill=raisedTrim.positions.filter((_,i)=>i%3===1&&raisedTrim.colors[i-1]===.23);
assert.equal(trimY.length,42);
assert.ok(Math.min(...trimY)>1.2);
assert.ok(Math.max(...trimY)<Math.min(...raisedSill));
const trimTriangles=exact.colors.filter((v,i)=>i%9===0&&v===.205).length;
assert.equal(trimTriangles,retailExact.colors.filter((v,i)=>i%9===0&&v===.21).length);
console.log(JSON.stringify({plinthTrimTriangles:trimTriangles,trimBays:trimTriangles/14}));


// The outer sill edge must not use only the backing face's grade.
// Both directions retain a horizontal sill while the wall-side base stays put.
const crossGrade=(x,z)=>Math.max(0,-z*10);
for(const p of [fixture,reverse]){
 const mesh=storefrontVertices([p],crossGrade);
 assert.ok(Math.abs(glassFloor(mesh)-1.25)<1e-9);
 const trim=mesh.positions.filter((_,i)=>i%3===1&&mesh.colors[i-1]===.205);
 assert.ok(Math.min(...trim)>.75);
 assert.ok(mesh.positions.some((v,i)=>i%3===1&&Math.abs(v-.47)<1e-9&&mesh.colors[i-1]===.29));
}
const badOuter=(x,z)=>z<-.07?NaN:0;
assert.deepEqual(storefrontVertices([fixture],badOuter).ids,[]);

// A DEM grid node inside the shallow projection can be higher than both
// long edges, even with exact edge cuts. Keep the sill above the clipped
// terrain maximum, with identical behavior for reversed wall winding.
const interiorGrid={nx:4,nz:3,x:0,z:-1.055,dx:1,dz:1,heights:[0,0,0,0,0,1,0,0,0,0,0,0]};
const interiorHeight=(x,z)=>triangleHeight(interiorGrid,interiorGrid.heights,x,z);
for(const p of [fixture,reverse]){
 const mesh=storefrontVertices([p],interiorHeight,interiorGrid);
 assert.ok(Math.abs(glassFloor(mesh)-1.5)<1e-9);
 assert.ok(mesh.positions.every(Number.isFinite));
}

// A non-finite node strictly inside the sill strip must reject the bay
// even if the four boundary profiles are finite.
for(const p of [fixture,reverse])for(const missing of [NaN,Infinity,-Infinity]){
 const badInterior=(x,z)=>Math.abs(x-1)<1e-9&&Math.abs(z+.055)<1e-9?missing:interiorHeight(x,z);
 assert.deepEqual(storefrontVertices([p],badInterior,interiorGrid).ids,[]);
}


// Retain all footprint occluders while decorating only actual batched shells.
const batchIds=new Set(plans.map(p=>p.id));
assert.deepEqual(planStorefronts(world,batchIds),plans);
const batchSubset=new Set(plans.slice(0,Math.max(1,plans.length-1)).map(p=>p.id));
const subsetPlans=planStorefronts(world,batchSubset);
assert.deepEqual(subsetPlans,plans.filter(p=>batchSubset.has(p.id)));
assert.deepEqual(planStorefronts(world,new Set()),[]);
assert.deepEqual(planStorefronts(world,[]),[]);
assert.deepEqual(planStorefronts(world,null),[]);
assert.deepEqual(planStorefronts(obstructed,new Set([1])),planStorefronts(obstructed));
assert.deepEqual(planStorefronts(obstructed,new Set([2])),[]);
const subsetVertices=storefrontVertices(subsetPlans,h,dem.grid);
assert.deepEqual(subsetVertices.ids,exact.ids.filter(id=>batchSubset.has(id)));
if(process.argv.includes('--three')){
 const T=await import('three'),g=dem.grid,scene=new T.Scene();
 const ground=new T.Mesh(new T.PlaneGeometry(g.dx*(g.nx-1),g.dz*(g.nz-1),g.nx-1,g.nz-1));
 ground.geometry.rotateX(-Math.PI/2);
 ground.geometry.translate(g.x+g.dx*(g.nx-1)/2,0,g.z+g.dz*(g.nz-1)/2);
 scene.add(ground);
 const groundPos=ground.geometry.getAttribute('position');
 for(let k=0;k<groundPos.count;k++)groundPos.setY(k,g.heights[k]);
 const runtime={height:h,wet:()=>false,ground,grid:{nx:g.nx,nz:g.nz,dx:g.dx,dz:g.dz}};
 const mounted=mountSurveyedStorefronts(T,scene,world,runtime,dem,batchSubset);
 assert.deepEqual(mounted.ids,subsetVertices.ids);
 assert.equal(mounted.mesh.geometry.index.count,subsetVertices.positions.length/3);
 assert.equal(scene.children.length,2);
 assert.equal(mountSurveyedStorefronts(T,scene,world,runtime,dem,new Set(batchSubset)).mesh,mounted.mesh);
 assert.equal(mountSurveyedStorefronts(T,scene,world,runtime,dem,new Set()).count,0);
 assert.equal(mounted.mesh.visible,false);
 assert.equal(mountSurveyedStorefronts(T,scene,world,runtime,dem,batchSubset).mesh,mounted.mesh);
 assert.equal(mounted.mesh.visible,true);
 // The actual ground mesh or its material can be hidden without changing
 // the surveyed CPU buffers. Suspend the overlay and restore it in place.
 for(const object of [ground,ground.material]){
  object.visible=false;
  assert.equal(mountSurveyedStorefronts(T,scene,world,runtime,dem,batchSubset).count,0);
  assert.equal(mounted.mesh.visible,false);
  assert.equal(scene.children.length,2);
  object.visible=true;
  assert.equal(mountSurveyedStorefronts(T,scene,world,runtime,dem,batchSubset).mesh,mounted.mesh);
  assert.equal(mounted.mesh.visible,true);
 }
 mounted.mesh.visible=false;
 ground.visible=false;
 assert.equal(mountSurveyedStorefronts(T,scene,world,runtime,dem,batchSubset).count,0);
 ground.visible=true;
 assert.equal(mountSurveyedStorefronts(T,scene,world,runtime,dem,batchSubset).mesh,mounted.mesh);
 assert.equal(mounted.mesh.visible,false);
 assert.equal(releaseSurveyedStorefronts(scene),true);
 for(const object of [ground,ground.material]){
  object.visible=false;
  assert.equal(mountSurveyedStorefronts(T,scene,world,runtime,dem,batchSubset).count,0);
  assert.equal(scene.children.length,1);
  object.visible=true;
 }
 assert.equal(scene.children.length,1);
 assert.equal(mountSurveyedStorefronts(T,scene,world,runtime,dem,new Set()).count,0);
 assert.equal(scene.children.length,1);
 ground.geometry.dispose();ground.material.dispose();
}
console.log(JSON.stringify({eligibleBatchBuildings:subsetVertices.ids.length,eligibleBatchTriangles:subsetVertices.positions.length/9}));


// A blocked nearer projection must not veto a completely clear alternate
// mapped corridor. Removing the alternate still excludes the obstructed bay.
const alternateRoads=[
 {...partialWorld.roads[0],points:[[-20,-10],[32,-10]]},
 {...partialWorld.roads[0],id:11,points:[[-20,-19],[32,-11.2]]}
];
const alternateBlocker={...blocker,points:[[.25,-9.5],[.4,-9.5],[.4,-9.35],[.25,-9.35],[.25,-9.5]]};
const alternateWorld={...partialWorld,roads:alternateRoads,buildings:[...partialWorld.buildings,alternateBlocker]};
const alternatePlans=planStorefronts(alternateWorld);
assert.deepEqual(alternatePlans[0].visibleBays,[0,1,2,3]);
assert.deepEqual(planStorefronts({...alternateWorld,roads:[...alternateRoads].reverse()}),alternatePlans);
assert.deepEqual(planStorefronts({...alternateWorld,roads:[alternateRoads[0]]})[0].visibleBays,[1,2,3]);
const alternateGeometry=storefrontVertices(alternatePlans,()=>0);
const blockedGeometry=storefrontVertices(planStorefronts({...alternateWorld,roads:[alternateRoads[0]]}),()=>0);
assert.ok(alternateGeometry.positions.length>blockedGeometry.positions.length);
assert.deepEqual(alternateGeometry.ids,blockedGeometry.ids);


// Coincident mapped ways must not invalidate an otherwise unchanged mount
// merely because the OSM input order changed. Keep the same geometry.
const coincidentWorld={...partialWorld,roads:[partialWorld.roads[0],{...partialWorld.roads[0],id:11}]};
const coincidentPlans=planStorefronts(coincidentWorld);
const coincidentReordered=planStorefronts({...coincidentWorld,roads:[...coincidentWorld.roads].reverse()});
assert.equal(coincidentPlans[0].roadId,10);
assert.deepEqual(coincidentReordered,coincidentPlans);
assert.deepEqual(storefrontVertices(coincidentReordered,()=>0),storefrontVertices(clear,()=>0));
assert.deepEqual(planStorefronts({...world,roads:[...world.roads].reverse()}),plans);

 // Reordering the building collection must not invalidate the surveyed plan
 // or change the actual mesh stream for an identical Seattle map.
const reorderedBuildings={...world,buildings:[...world.buildings].reverse()};
const reorderedPlans=planStorefronts(reorderedBuildings);
assert.deepEqual(reorderedPlans,plans);
assert.deepEqual(storefrontVertices(reorderedPlans,h,dem.grid),exact);


// Duplicate identifiers cannot safely select a common batch owner. Keep
// their footprints as occluders but do not stack storefront meshes.
const duplicateIdWorld={...partialWorld,buildings:[...partialWorld.buildings,
 {...partialWorld.buildings[0],points:[[20,0],[30,0],[30,8],[20,8],[20,0]]}]};
assert.deepEqual(planStorefronts(duplicateIdWorld),[]);
assert.deepEqual(planStorefronts(duplicateIdWorld,new Set([1])),[]);
assert.deepEqual(planStorefronts({...duplicateIdWorld,buildings:[...duplicateIdWorld.buildings].reverse()}),[]);
assert.deepEqual(planStorefronts({...partialWorld,buildings:[{...partialWorld.buildings[0],id:null}]}),[]);
const duplicatedBlockers={...obstructed,buildings:[...obstructed.buildings,
 {...obstructed.buildings[1],points:[[25,-8],[26,-8],[26,-7],[25,-7],[25,-8]]}]};
assert.deepEqual(planStorefronts(duplicatedBlockers),planStorefronts(obstructed));

 
// Lower glazing shoes are generic metal hardware, not surveyed entrances.
// They remain inside the existing sill projection envelope in either winding.
for(const p of [fixture,reverse]){
 const mesh=storefrontVertices([p],()=>0),verts=[],normals=new Set();
 for(let i=0;i<mesh.positions.length;i+=9){
  if(mesh.colors[i]!==.215)continue;
  const [x,y,z,X,Y,Z,U,V,W]=mesh.positions.slice(i,i+9);
  const n=[(Y-y)*(W-z)-(Z-z)*(V-y),(Z-z)*(U-x)-(X-x)*(W-z),(X-x)*(V-y)-(Y-y)*(U-x)];
  const len=Math.hypot(...n);assert.ok(len>0);
  normals.add(n.map(v=>Math.round(v/len)).join(','));
  for(let j=i;j<i+9;j+=3){verts.push(mesh.positions.slice(j,j+3));assert.ok(mesh.materialIndices[1].includes(j/3));}
  assert.ok([x,X,U].every(v=>v<p.len/2)||[x,X,U].every(v=>v>p.len/2));
 }
 assert.equal(verts.length,84);
 assert.deepEqual([...normals].sort(),['-1,0,0','0,-1,0','0,0,-1','0,1,-1','0,1,0','1,0,0']);
 // The outer top is 8 mm below the backing top; the intermediate
 // bevel shoulder is 4 mm lower and 4 mm behind the front.
 assert.ok(verts.some(([,y,z])=>Math.abs(y-.555)<1e-9&&Math.abs(z+.035)<1e-9));
 assert.ok(verts.some(([,y,z])=>Math.abs(y-.551)<1e-9&&Math.abs(z+.051)<1e-9));
 assert.ok(verts.some(([,y,z])=>Math.abs(y-.547)<1e-9&&Math.abs(z+.055)<1e-9));
 assert.ok(verts.every(([x,y,z])=>x>=.326-1e-9&&x<=2.574+1e-9&&Math.abs(x-p.len/2)>=.0335-1e-9&&y>=.506-1e-9&&y<=.555+1e-9&&z>=-.055-1e-9&&z<=-.035+1e-9));
}
const shoeTriangles=exact.colors.filter((v,i)=>i%9===0&&v===.215).length;
assert.ok(shoeTriangles>0&&shoeTriangles%28===0);
console.log(JSON.stringify({lowerGlazingShoes:shoeTriangles/14,shoeTriangles}));

// Closed OSM ways may change the starting node or direction on a map refresh.
// Preserve the same plan and mesh, including obstruction-selected bays.
const permuteRing=(b,i)=>{
 const p=b.points;
 if(!Array.isArray(p)||p.length<4||p[0][0]!==p.at(-1)[0]||p[0][1]!==p.at(-1)[1])return b;
 let a=p.slice(0,-1);
 if(i%2)a.reverse();
 const k=i%a.length;a=a.slice(k).concat(a.slice(0,k));
 return {...b,points:[...a,a[0]]};
};
for(let i=0;i<8;i++){
 const changedWorld={...obstructed,buildings:obstructed.buildings.map((b,j)=>permuteRing(b,i+j))};
 const changedPlan=planStorefronts(changedWorld);
 assert.deepEqual(changedPlan,planStorefronts(obstructed));
 assert.deepEqual(storefrontVertices(changedPlan,()=>0),storefrontVertices(planStorefronts(obstructed),()=>0));
}
const ringReorderedWorld={...world,buildings:world.buildings.map(permuteRing)};
assert.deepEqual(planStorefronts(ringReorderedWorld),plans);
assert.deepEqual(storefrontVertices(planStorefronts(ringReorderedWorld),h,dem.grid),exact);

// Reversing OSM way direction must not alter an unoriented storefront plan.
// Before endpoint normalization one actual Seattle plan changed its exact score.
const reversedRoadWorld={...world,roads:world.roads.map(r=>({...r,points:[...r.points].reverse()}))};
const reversedRoadPlans=planStorefronts(reversedRoadWorld);
assert.deepEqual(reversedRoadPlans,plans);
assert.deepEqual(storefrontVertices(reversedRoadPlans,h,dem.grid),exact);

 
// Upper transom glazing stops are distinct from the lower glazing shoes.
// They stay inside the existing projection envelope and pane opening.
for(const p of [fixture,reverse]){
 const mesh=storefrontVertices([p],()=>0),verts=[],normals=new Set();
 for(let i=0;i<mesh.positions.length;i+=9){
  if(mesh.colors[i]!==.225)continue;
  const [x,y,z,X,Y,Z,U,V,W]=mesh.positions.slice(i,i+9);
  const n=[(Y-y)*(W-z)-(Z-z)*(V-y),(Z-z)*(U-x)-(X-x)*(W-z),(X-x)*(V-y)-(Y-y)*(U-x)];
  const len=Math.hypot(...n);assert.ok(len>0);
  normals.add(n.map(v=>Math.round(v/len)).join(','));
  for(let j=i;j<i+9;j+=3){verts.push(mesh.positions.slice(j,j+3));assert.ok(mesh.materialIndices[1].includes(j/3));}
  assert.ok([x,X,U].every(v=>v<p.len/2)||[x,X,U].every(v=>v>p.len/2));
 }
 assert.equal(verts.length,84);
 assert.deepEqual([...normals].sort(),['-1,0,0','0,-1,0','0,0,-1','0,1,-1','0,1,0','1,0,0']);
 assert.ok(verts.some(([,y,z])=>Math.abs(z+.051)<1e-9&&Math.abs(y-2.820)<1e-9));
 assert.ok(verts.some(([,y,z])=>Math.abs(z+.055)<1e-9&&Math.abs(y-2.816)<1e-9));
 assert.ok(verts.every(([x,y,z])=>x>=.326-1e-9&&x<=2.574+1e-9&&Math.abs(x-p.len/2)>=.0335-1e-9&&y>=2.782-1e-9&&y<=2.824+1e-9&&z>=-.055-1e-9&&z<=-.035+1e-9));
}
const upperStopTriangles=exact.colors.filter((v,i)=>i%9===0&&v===.225).length;
assert.equal(upperStopTriangles/14,shoeTriangles/14);
console.log(JSON.stringify({upperGlazingStops:upperStopTriangles/14,upperStopTriangles}));

// The exposed 35 mm side returns blend from the darker base to the existing
// fascia cap tint without adding faces or a new material group.
for(const p of [fixture,reverse]){
 for(const shellTint of [undefined,0,4]){
  const mesh=storefrontVertices([{...p,shellTint}],()=>0);
  const expected=shellTint===undefined?[.26,.23,.21]:[shellPalette[shellTint]>>16&255,shellPalette[shellTint]>>8&255,shellPalette[shellTint]&255].map(v=>linearByte(v)*.70);
  let sideVertices=0,topVertices=0;
  for(let i=0;i<mesh.positions.length;i+=9){
   if(mesh.colors[i]!==.25)continue;
   for(let j=i;j<i+9;j+=3){
    const top=Math.abs(mesh.positions[j+1]-3.15)<1e-9;
    assert.deepEqual(mesh.colors.slice(j,j+3),top?expected:[.25,.22,.20]);
    assert.ok(mesh.materialIndices[0].includes(j/3));
    sideVertices++;if(top)topVertices++;
   }
  }
  assert.equal(sideVertices,12);assert.equal(topVertices,6);
 }
}

// A malformed duplicate cannot establish exclusive ownership of a shell.
// Numeric and string forms of an OSM ID must not create two overlays.
{
 const id=plans[0].id, shell=world.buildings.find(b=>b.id===id);
 const duplicates=[{id,points:[]},{id,points:[[0,0],[1,0],[NaN,1]]},
  {id:String(id),points:[]},{...shell,id:String(id)}];
 for(const b of duplicates)for(const first of [true,false]){
  const input={...world,buildings:first?[b,...world.buildings]:[...world.buildings,b]};
  const actual=planStorefronts(input);
  assert.ok(!actual.some(p=>p.id===id));
  assert.deepEqual(actual,plans.filter(p=>p.id!==id));
 }
}


// Broad-phase road culling must retain long crossing segments, both street
// directions, and the complete 32 m frontage envelope without extending
// unmapped ways. Distant roads must not affect the existing plan or mesh.
{
 const road=partialWorld.roads[0];
 const longRoad={...road,points:[[-10000,-12],[10000,-12]]};
 const distant=Array.from({length:100},(_,i)=>({...road,id:1000+i,points:[[1000+i*40,-12],[1020+i*40,-12]]}));
 const nearLimit={...road,points:[[-10000,-31.9],[10000,-31.9]]};
 const beyondLimit={...road,points:[[-10000,-32.2],[10000,-32.2]]};
 for(const points of [longRoad.points,[...longRoad.points].reverse()]){
  const result=planStorefronts({...partialWorld,roads:[...distant,{...road,points}]});
  assert.deepEqual(result,clear);
  assert.deepEqual(storefrontVertices(result,()=>0),storefrontVertices(clear,()=>0));
 }
 assert.equal(planStorefronts({...partialWorld,roads:[nearLimit,...distant]}).length,1);
 assert.deepEqual(planStorefronts({...partialWorld,roads:[beyondLimit,...distant]}),[]);
 assert.deepEqual(planStorefronts({...partialWorld,roads:distant}),[]);
}


// Reuse the road mesh's explicit width parser. A shop must not receive a
// facade facing a carriageway that already occupies its frontage envelope.
// Default and invalid widths preserve the existing conservative setback.
{
 const road=partialWorld.roads[0];
 const widthWorld=width=>({...partialWorld,roads:[{...road,tags:{...road.tags,width}}]});
 for(const width of ['30','24 m','90 ft','80\' 0"']){
  assert.deepEqual(planStorefronts(widthWorld(width)),[]);
 }
 for(const width of ['10 m','30 ft','30\' 6"','invalid',undefined]){
  assert.deepEqual(planStorefronts(widthWorld(width)),clear);
 }
 // A width transition can suppress only the bays exposed to a wide
 // segment; no continuation across that segment is manufactured.
 const narrow={...road,points:[[-20,-12],[6,-12]]};
 const wide={...road,tags:{...road.tags,width:'30 m'},points:[[6,-12],[32,-12]]};
 const result=planStorefronts({...partialWorld,roads:[narrow,wide]});
 assert.deepEqual(result[0].visibleBays,[0,1]);
 assert.deepEqual(planStorefronts({...partialWorld,roads:[wide,narrow]}),result);
 assert.ok(storefrontVertices(result,()=>0).positions.length<storefrontVertices(clear,()=>0).positions.length);
}


// Indoor or explicitly concealed roads cannot provide ground-level facade
// frontage. Covered outdoor ways and explicit indoor=no remain eligible.
{
 const road=partialWorld.roads[0];
 const input=tags=>({...partialWorld,roads:[{...road,tags:{...road.tags,...tags}}]});
 for(const tags of [{indoor:'yes'},{indoor:'corridor'},{location:'underground'},
                    {location:'underwater'},{indoor:'no',location:'underground'}]){
  const plans=planStorefronts(input(tags));
  assert.deepEqual(plans,[]);
  assert.deepEqual(storefrontVertices(plans,()=>0).ids,[]);
 }
 for(const tags of [{indoor:'no'},{location:'surface'},{covered:'yes'},{indoor:'no',layer:'0'}]){
  assert.deepEqual(planStorefronts(input(tags)),clear);
 }
 const mixed={...partialWorld,roads:[{...road,points:[[-20,-12],[6,-12]]},
  {...road,id:11,tags:{...road.tags,indoor:'yes'},points:[[6,-12],[32,-12]]}]};
 const result=planStorefronts(mixed);
 assert.deepEqual(result[0].visibleBays,[0,1]);
 assert.deepEqual(planStorefronts({...mixed,roads:[...mixed.roads].reverse()}),result);
}


// The common shell uses its parsed OSM height without a 2 m minimum.
// An overlay must not float above a short roof or decorate a broken shell.
{
 const input=height=>({...partialWorld,buildings:[{...partialWorld.buildings[0],
  tags:{building:'retail',height}}]});
 for(const height of ['-2','Infinity','-Infinity']){
  assert.deepEqual(planStorefronts(input(height)),[]);
 }
 const low=planStorefronts(input('1.1'));
 assert.equal(low[0].h,1.1);
 assert.deepEqual(storefrontVertices(low,()=>0).ids,[]);
 const short=planStorefronts(input('1.7'));
 assert.equal(short[0].h,1.7);
 const mesh=storefrontVertices(short,()=>0);
 assert.equal(mesh.ids.length,1);
 assert.ok(mesh.positions.filter((_,i)=>i%3===1).every(y=>y<=1.55+1e-9));
 assert.deepEqual(planStorefronts(input(undefined)),clear);
 const negativeLevels={...partialWorld,buildings:[{...partialWorld.buildings[0],
  tags:{building:'retail','building:levels':'-1'}}]};
 assert.deepEqual(planStorefronts(negativeLevels),[]);
}


// The fascia uses the existing vertex-color gradient; keep its upper edge
// flush with the common shell color and its lower edge subtly shadowed.
for(const p of [fixture,reverse])for(const shellTint of [undefined,0,4]){
 const mesh=storefrontVertices([{...p,shellTint}],()=>0);
 const hex=shellPalette[shellTint];
 const color=hex===undefined?[.37,.31,.27]:[hex>>16&255,hex>>8&255,hex&255].map(linearByte);
 let lower=0,upper=0;
 for(let i=0;i<mesh.positions.length;i+=9){
  const tri=[0,3,6].map(j=>mesh.positions.slice(i+j,i+j+3));
  if(!tri.every(v=>Math.abs(v[2]+.035)<1e-8&&(Math.abs(v[1]-2.83)<1e-8||Math.abs(v[1]-3.15)<1e-8)))continue;
  if(!tri.some(v=>Math.abs(v[1]-2.83)<1e-8)||!tri.some(v=>Math.abs(v[1]-3.15)<1e-8))continue;
  for(let j=i;j<i+9;j+=3){
   const bottom=Math.abs(mesh.positions[j+1]-2.83)<1e-8;
   assert.deepEqual(mesh.colors.slice(j,j+3),bottom?color.map(v=>v*.88):color);
   assert.ok(mesh.materialIndices[0].includes(j/3));
   if(bottom)lower++;else upper++;
  }
 }
 assert.equal(lower,3);assert.equal(upper,3);
}


// Explicitly mapped bank frontages reuse the generic commercial bays.
// Untagged commercial shells and protected campus/residential uses stay intact.
{
 const input=tags=>({...partialWorld,buildings:[{...partialWorld.buildings[0],tags}]});
 const bank=input({building:'yes',amenity:'bank'});
 assert.deepEqual(planStorefronts(bank),clear);
 assert.deepEqual(storefrontVertices(planStorefronts(bank),()=>0),storefrontVertices(clear,()=>0));
 assert.deepEqual(planStorefronts(bank,new Set()),[]);
 assert.deepEqual(planStorefronts(bank,new Set([1])),clear);
 for(const tags of [{building:'commercial'},{building:'university',amenity:'bank'},
  {building:'apartments',amenity:'bank'},{building:'yes',amenity:'bank',window:'no'},
  {building:'yes',amenity:'bank','operator:abbr':'UW'}]){
  assert.deepEqual(planStorefronts(input(tags)),[]);
 }
}


// The mapped post office can reuse the same service frontage without
// inventing a business, signage, or a separate mesh. Protected shells remain.
{
 const input=tags=>({...partialWorld,buildings:[{...partialWorld.buildings[0],tags}]});
 const postal=input({building:'yes',amenity:'post_office'});
 assert.deepEqual(planStorefronts(postal),clear);
 assert.deepEqual(storefrontVertices(planStorefronts(postal),()=>0),storefrontVertices(clear,()=>0));
 assert.deepEqual(planStorefronts(postal,new Set()),[]);
 assert.deepEqual(planStorefronts(postal,new Set([1])),clear);
 for(const tags of [
  {building:'public',amenity:'post_office'},
  {building:'apartments',amenity:'post_office'},
  {building:'yes','building:use':'university',amenity:'post_office'},
  {building:'yes',amenity:'post_office',window:'no'},
  {building:'yes',amenity:'post_office','building:part':'yes'},
  {building:'yes',amenity:'post_office',operator:'University of Washington'}
 ])assert.deepEqual(planStorefronts(input(tags)),[]);
 assert.deepEqual(planStorefronts({...postal,roads:[]}),[]);
}

// Indoor and subterranean mapped shops cannot support an outdoor facade.
// Explicit indoor=no and surface location preserve the same mapped shell.
{
 for(const tags of [{indoor:'yes'},{indoor:'room'},{location:'underground'},
  {location:'underwater'},{indoor:'no',location:'underground'}]){
  const input=tagFixture({building:'retail',...tags});
  assert.deepEqual(planStorefronts(input),[]);
  assert.deepEqual(storefrontVertices(planStorefronts(input),()=>0).ids,[]);
 }
 for(const tags of [{indoor:'no'},{location:'overground'}, {indoor:'no',location:'surface'}]){
  assert.deepEqual(planStorefronts(tagFixture({building:'retail',...tags})),clear);
 }
 // A mapped indoor footprint remains a conservative obstruction, even
 // though it cannot itself receive an outdoor storefront overlay.
 const blocker={id:97,tags:{building:'retail',indoor:'yes'},points:[[0,-5],[12,-5],[12,-2],[0,-2],[0,-5]]};
 assert.deepEqual(planStorefronts({...partialWorld,buildings:[...partialWorld.buildings,blocker]}),[]);
}

// Only an explicitly mapped single-storey commercial address on The Ave
// may reuse generic bays. This does not assert a particular business.
{
 const tags={building:'commercial','building:levels':'1','addr:street':'University Way Northeast'};
 const input=extra=>({...partialWorld,buildings:[{...partialWorld.buildings[0],tags:{...tags,...extra}}]});
 const expected=clear.map(p=>({...p,h:3.2}));
 assert.deepEqual(planStorefronts(input({})),expected);
 assert.deepEqual(planStorefronts(input({'addr:street':'University Way NE'})),expected);
 assert.deepEqual(planStorefronts(input({}),new Set()),[]);
 assert.deepEqual(planStorefronts(input({}),new Set([1])),expected);
 for(const extra of [{'addr:street':'Roosevelt Way Northeast'},{'addr:street':undefined},
  {'building:levels':'2'},{'building:levels':undefined},{office:'yes'},
  {amenity:'place_of_worship'},{craft:'yes'},{shop:'no'},
  {window:'no'},{'operator:abbr':'UW'},{'building:use':'apartments'},{indoor:'yes'}]){
  assert.deepEqual(planStorefronts(input(extra)),[]);
 }
 const mapped=planStorefronts(world).find(p=>p.id===223485679);
 assert.ok(mapped);
 assert.equal(mapped.visibleBays.length,3);
 assert.ok(storefrontVertices([mapped],h,dem.grid).ids.includes(mapped.id));
}

// Retail mapped exclusively above/below grade cannot be projected onto
// the ground-floor shell. Mixed level lists that contain 0 remain eligible.
{
 const input=tags=>({...partialWorld,buildings:[{...partialWorld.buildings[0],tags:{building:'retail',...tags}}]});
 for(const tags of [{location:'roof'},{location:'rooftop'},{level:'1'},{level:'-1'},
  {level:'1;2'},{level:'-2;-1'},{'building:min_level':'1'},{min_height:'2.5 m'}]){
  assert.deepEqual(planStorefronts(input(tags)),[]);
  assert.deepEqual(storefrontVertices(planStorefronts(input(tags)),()=>0).ids,[]);
 }
 for(const tags of [{level:'0'},{level:'-1;0;1'},{level:'0;2'},{level:'unknown'},
  {'building:min_level':'0'},{min_height:'0'}]){
  assert.deepEqual(planStorefronts(input(tags)),clear);
 }
 // An elevated mapped shell is still an obstruction in the existing conservative planner.
 const overhead={id:98,tags:{building:'retail',level:'1'},points:[[0,-5],[12,-5],[12,-2],[0,-2],[0,-5]]};
 assert.deepEqual(planStorefronts({...partialWorld,buildings:[...partialWorld.buildings,overhead]}),[]);
}

// Explicit bridge and tunnel shells must not receive ground-level glazing.
// OSM bridge=no/tunnel=no and ordinary ground-level shops remain eligible.
{
 const input=tags=>({...partialWorld,buildings:[{...partialWorld.buildings[0],tags:{building:'retail',...tags}}]});
 for(const tags of [{bridge:'yes'},{bridge:'covered'},{tunnel:'yes'},{tunnel:'building_passage'},
  {building:'bridge',shop:'convenience'}]){
  assert.deepEqual(planStorefronts(input(tags)),[]);
  assert.deepEqual(storefrontVertices(planStorefronts(input(tags)),()=>0).ids,[]);
 }
 for(const tags of [{bridge:'no'},{tunnel:'no'},{bridge:'no',tunnel:'no'}]){
  assert.deepEqual(planStorefronts(input(tags)),clear);
 }
 const bridge={id:99,tags:{building:'bridge',shop:'convenience'},points:[[0,-5],[12,-5],[12,-2],[0,-2],[0,-5]]};
 assert.deepEqual(planStorefronts({...partialWorld,buildings:[...partialWorld.buildings,bridge]}),[]);
}


// The existing street renderer adds a 1.7 m sidewalk on selected sides.
// Never add an overlay inside that strip; a separately mapped sidewalk
// must not create another inferred strip. Reversal preserves physical sides
// only when directional OSM tags are swapped along with way direction.
{
 const input=(tags,reverse=false,z=-6.1)=>{
  const road={...partialWorld.roads[0],tags:{...partialWorld.roads[0].tags,...tags},points:[[-20,z],[32,z]]};
  if(reverse)road.points.reverse();
  return {...partialWorld,roads:[road]};
 };
 const bare=input({sidewalk:'separate'});
 const p=planStorefronts(bare);
 assert.equal(p.length,1);
 assert.ok(storefrontVertices(p,()=>0).positions.length>0);
 for(const tags of [{sidewalk:'both'},{'sidewalk:right':'yes','sidewalk:left':'no'},{}]){
  const rejected=planStorefronts(input(tags));
  assert.deepEqual(rejected,[]);
  assert.deepEqual(storefrontVertices(rejected,()=>0).ids,[]);
 }
 for(const tags of [{sidewalk:'left'},{sidewalk:'no'},{'sidewalk:both':'separate'}]){
  assert.deepEqual(planStorefronts(input(tags)),p);
 }
 assert.deepEqual(planStorefronts(input({sidewalk:'right'},true)),p);
 assert.deepEqual(planStorefronts(input({sidewalk:'left'},true)),[]);
 assert.deepEqual(planStorefronts(input({sidewalk:'right'},false,-6.4)).map(p=>p.id),[1]);
 // An explicitly wide carriageway may leave room only without its sidewalk.
 assert.deepEqual(planStorefronts(input({width:'30 ft',sidewalk:'both'})),[]);
 assert.deepEqual(planStorefronts(input({width:'30 ft',sidewalk:'no'})),p);
}

// Nonzero OSM layers do not prove a street-level retail shell.
for(const layer of ['1','-1',1,-1]){
 const input=tagFixture({building:'retail',layer});
 assert.deepEqual(planStorefronts(input),[]);
 assert.deepEqual(storefrontVertices(planStorefronts(input),()=>0).ids,[]);
}
for(const layer of ['0',0,undefined])assert.deepEqual(planStorefronts(tagFixture({building:'retail',layer})),clear);

// A valid exterior must not repeat a nonclosing station or cross itself.
// Keep the normal concave OSM shell eligible and never change its coordinates.
{
 const source={"origin":[-122.308,47.655],"roads":[{"id":1,"tags":{"name":"University Way NE","highway":"residential","sidewalk":"no"},"points":[[-20,-10],[40,-10]]}],"buildings":[{"id":1,"tags":{"building":"retail"},"points":[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const input=points=>({...source,buildings:[{...source.buildings[0],points}]});
 for(const points of [[[0,0],[12,0],[12,8],[6,8],[6,12],[6,8],[0,8],[0,0]],[[0,0],[12,0],[12,8],[3,8],[9,3],[3,3],[9,8],[0,8],[0,0]]]){
  assert.deepEqual(planStorefronts(input(points)),[]);
  assert.deepEqual(storefrontVertices(planStorefronts(input(points)),()=>0).ids,[]);
 }
 assert.equal(planStorefronts(input([[0,0],[12,0],[12,8],[8,8],[8,4],[4,4],[4,8],[0,8],[0,0]])).length,1);
 assert.deepEqual(planStorefronts(input([...source.buildings[0].points].reverse())),planStorefronts(source));
}

 
// Do not project glazing onto a mapped perpendicular service road or a
// separately mapped sidewalk; reuse the real shared street width policy.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const road={id:2,tags:{highway:'service',width:'1.2',sidewalk:'no'},points:[[4.5,-6],[4.5,1]]};
 const input=extra=>({...source,roads:[...source.roads,extra]});
 const full=planStorefronts(source),partial=planStorefronts(input(road));
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 assert.deepEqual(partial[0].visibleBays,[0,2,3]);
 assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
 assert.deepEqual(planStorefronts(input({...road,points:[...road.points].reverse()})),partial);
 assert.deepEqual(planStorefronts(input({...road,tags:{highway:'footway',footway:'sidewalk',width:'1.2'}})),partial);
 for(const tags of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{indoor:'yes'}])
  assert.deepEqual(planStorefronts(input({...road,tags:{...road.tags,...tags}})),full);
}

// Parallel mapped sidewalk against the facade does not remove the shallow trim.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const sidewalk={id:2,tags:{highway:'footway',footway:'sidewalk',width:'1.5'},points:[[-1,-.5],[13,-.5]]};
 assert.deepEqual(planStorefronts({...source,roads:[...source.roads,sidewalk]}),planStorefronts(source));
}


// Parallel motor lanes are not sidewalks. Keep the street width envelope
// even when the mapped service lane runs along the facade.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const road={id:2,tags:{highway:'service',width:'1.2',sidewalk:'no'},points:[[.3,-.5],[5.7,-.5]]};
 const input=r=>({...source,roads:[...source.roads,r]});
 const full=planStorefronts(source),partial=planStorefronts(input(road));
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 assert.deepEqual(partial[0].visibleBays,[2,3]);
 assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
 assert.deepEqual(planStorefronts(input({...road,points:[...road.points].reverse()})),partial);
 assert.deepEqual(planStorefronts(input({...road,points:[[.3,-2],[5.7,-2]]})),full);
 assert.deepEqual(planStorefronts(input({...road,tags:{...road.tags,sidewalk:'both'},points:[[.3,-2],[5.7,-2]]})),full);
 assert.deepEqual(planStorefronts(input({...road,tags:{highway:'footway',footway:'sidewalk',width:'1.2'}})),full);
 for(const tags of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{indoor:'yes'}])
  assert.deepEqual(planStorefronts(input({...road,tags:{...road.tags,...tags}})),full);
}


// Mapped at-grade crossings also reserve pedestrian/cycle clearance.
// Do not let roof-level Ave ways anchor ground-floor shop geometry.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const full=planStorefronts(source);
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 for(const tags of [{highway:'footway',footway:'crossing'},{highway:'cycleway',cycleway:'crossing'}]){
  const road={id:2,tags:{...tags,width:'1.2'},points:[[4.5,-6],[4.5,1]]};
  const input=r=>({...source,roads:[...source.roads,r]});
  const partial=planStorefronts(input(road));
  assert.deepEqual(partial[0].visibleBays,[0,2,3]);
  assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
  assert.deepEqual(planStorefronts(input({...road,points:[...road.points].reverse()})),partial);
  for(const tag of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{location:'rooftop'}])
   assert.deepEqual(planStorefronts(input({...road,tags:{...road.tags,...tag}})),full);
 }
 for(const location of ['roof','rooftop']){
  const input={...source,roads:[{...source.roads[0],tags:{...source.roads[0].tags,location}}]};
  assert.deepEqual(planStorefronts(input),[]);
  assert.deepEqual(storefrontVertices(planStorefronts(input),()=>0).ids,[]);
 }
}


// A mapped crossing is not ordinary parallel sidewalk adjacency. Even
// a crossing running along the wall must keep its full mapped ribbon clear.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const full=planStorefronts(source);
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 for(const tags of [{highway:'footway',footway:'crossing'},{highway:'cycleway',cycleway:'crossing'}]){
  const road={id:2,tags:{...tags,width:'1.2'},points:[[.3,-.5],[5.7,-.5]]};
  const input=r=>({...source,roads:[...source.roads,r]});
  const partial=planStorefronts(input(road));
  assert.deepEqual(partial[0].visibleBays,[2,3]);
  assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
  assert.deepEqual(planStorefronts(input({...road,points:[...road.points].reverse()})),partial);
  assert.deepEqual(planStorefronts(input({...road,points:[[.3,-2],[5.7,-2]]})),full);
  for(const tag of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{location:'rooftop'}])
   assert.deepEqual(planStorefronts(input({...road,tags:{...road.tags,...tag}})),full);
 }
 const sidewalk={id:2,tags:{highway:'footway',footway:'sidewalk',width:'1.2'},points:[[.3,-.5],[5.7,-.5]]};
 assert.deepEqual(planStorefronts({...source,roads:[...source.roads,sidewalk]}),full);
}

// The shared road renderer fills the outside of a bend with a polygon fan.
// Its straight rectangles alone do not cover that wedge. Suppress only the
// intersecting bay, and preserve direction, grade and ordinary sidewalk rules.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const road={id:2,tags:{highway:'service',width:'2',sidewalk:'no'},points:[[3,-2.35],[4.5,-.85],[6,-2.35]]};
 const input=r=>({...source,roads:[...source.roads,r]});
 const full=planStorefronts(source),partial=planStorefronts(input(road));
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 assert.deepEqual(partial[0].visibleBays,[0,2,3]);
 assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
 assert.deepEqual(planStorefronts(input({...road,points:[...road.points].reverse()})),partial);
 assert.deepEqual(planStorefronts(input({...road,points:road.points.map(([x,z])=>[x,z-1])})),full);
 for(const tag of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{location:'rooftop'}])
  assert.deepEqual(planStorefronts(input({...road,tags:{...road.tags,...tag}})),full);
 assert.deepEqual(planStorefronts(input({...road,points:[road.points[0],road.points[1],null,road.points[2]]})),full);
}


// Curved mapped sidewalks and crossings can intersect a frontage only
// through their outer fan. Match the shared bend envelope while preserving
// ordinary parallel sidewalk adjacency, independent of OSM way direction.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const full=planStorefronts(source);
 for(const tags of [{highway:'footway',footway:'sidewalk'},{highway:'footway',footway:'crossing'},{highway:'cycleway',cycleway:'crossing'}]){
  const road={id:2,tags:{...tags,width:'2'},points:[[3,-2.35],[4.5,-.85],[6,-2.35]]};
  const input=r=>({...source,roads:[...source.roads,r]});
  const partial=planStorefronts(input(road));
  assert.deepEqual(partial[0].visibleBays,[0,2,3]);
  assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
  assert.deepEqual(planStorefronts(input({...road,points:[...road.points].reverse()})),partial);
  assert.deepEqual(planStorefronts(input({...road,points:road.points.map(([x,z])=>[x,z-1])})),full);
  assert.deepEqual(planStorefronts(input({...road,points:[road.points[0],road.points[1],null,road.points[2]]})),full);
  for(const tag of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{location:'rooftop'}])
   assert.deepEqual(planStorefronts(input({...road,tags:{...road.tags,...tag}})),full);
 }
 const gentle={id:3,tags:{highway:'footway',footway:'sidewalk',width:'2'},points:[[1,-1],[4.5,-.5],[8,-1]]};
 const input=r=>({...source,roads:[...source.roads,r]});
 assert.deepEqual(planStorefronts(input(gentle)),full);
 assert.deepEqual(planStorefronts(input({...gentle,points:[...gentle.points].reverse()})),full);
}

// Broad-phase cells must not change clearance at negative coordinates,
// on grid seams, or for a strip too large to index (full-scan fallback).
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const road={id:2,tags:{highway:'service',width:'1.2',sidewalk:'no'},points:[[.3,-.5],[5.7,-.5]]};
 const input=(r,others=[])=>({...source,roads:[...source.roads,r,...others]});
 const full=planStorefronts(source),partial=planStorefronts(input(road));
 assert.deepEqual(partial[0].visibleBays,[2,3]);
 const far=Array.from({length:64},(_,i)=>({id:100+i,tags:road.tags,points:[[1000+i*20,1000],[1005+i*20,1005]]}));
 assert.deepEqual(planStorefronts(input(road,far)),partial);
 const huge={...road,points:[[-100000,-.5],[5.7,-.5]]};
 assert.deepEqual(planStorefronts(input(huge)),partial);
 assert.deepEqual(planStorefronts(input({...huge,points:[...huge.points].reverse()})),partial);
 assert.deepEqual(planStorefronts(input({...huge,points:[[-100000,-2],[5.7,-2]]})),full);
 const shifted=(w,x,z)=>({...w,roads:w.roads.map(r=>({...r,points:r.points.map(p=>[p[0]+x,p[1]+z])})),buildings:w.buildings.map(b=>({...b,points:b.points.map(p=>[p[0]+x,p[1]+z])}))});
 for(const [x,z] of [[-20,0],[20,-20],[-40,-40]])
  assert.deepEqual(planStorefronts(shifted(input(road),x,z))[0].visibleBays,partial[0].visibleBays);
}

// A perpendicular mapped Ave segment must reserve its road envelope even
// when the shop frontage matches a different, clear University Way segment.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const lane={id:2,tags:{name:'University Way NE',highway:'residential',width:'1.2',sidewalk:'no'},points:[[4.5,-6],[4.5,1]]};
 const input=r=>({...source,roads:[...source.roads,r]});
 const full=planStorefronts(source),partial=planStorefronts(input(lane));
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 assert.deepEqual(partial[0].visibleBays,[0,2,3]);
 assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
 assert.deepEqual(planStorefronts(input({...lane,points:[...lane.points].reverse()})),partial);
 assert.deepEqual(planStorefronts(input({...lane,points:[[4.5,-6],[4.5,-2]]})),full);
 for(const tag of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{location:'rooftop'}])
  assert.deepEqual(planStorefronts(input({...lane,tags:{...lane.tags,...tag}})),full);
}


// A second aligned Ave carriageway cannot be exempted just because a
// farther same-name centerline provides the eligible frontage setback.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const full=planStorefronts(source);
 const lane={id:2,tags:{name:'University Way NE',highway:'residential',width:'1.2',sidewalk:'no'},points:[[.3,-.5],[5.7,-.5]]};
 const input=r=>({...source,roads:[...source.roads,r]});
 const partial=planStorefronts(input(lane));
 assert.deepEqual(partial[0].visibleBays,[2,3]);
 assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
 assert.deepEqual(planStorefronts(input({...lane,points:[...lane.points].reverse()})),partial);
 assert.deepEqual(planStorefronts(input({...lane,tags:{...lane.tags,sidewalk:'both'}})),partial);
 assert.deepEqual(planStorefronts(input({...lane,points:[[.3,-2],[5.7,-2]]})),full);
 for(const tags of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{location:'roof'}])
  assert.deepEqual(planStorefronts(input({...lane,tags:{...lane.tags,...tags}})),full);
}


// Mapped pedestrian access aisles are filled surfaces, not perimeter ribbons.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const aisle={id:2,tags:{highway:'footway',footway:'access_aisle',area:'yes'},points:[[3.4,-1],[5.3,-1],[5.3,.1],[3.4,.1],[3.4,-1]]};
 const input=r=>({...source,roads:[...source.roads,r]});
 const full=planStorefronts(source),partial=planStorefronts(input(aisle));
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 assert.deepEqual(partial[0].visibleBays,[0,2,3]);
 assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
 assert.deepEqual(planStorefronts(input({...aisle,points:[...aisle.points].reverse()})),partial);
 assert.deepEqual(planStorefronts(input({...aisle,points:aisle.points.map(([x,z])=>[x,z-1])})),full);
 assert.deepEqual(planStorefronts(input({...aisle,points:aisle.points.slice(0,-1)})),full);
 for(const tags of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{location:'roof'},{footway:'sidewalk'}])
  assert.deepEqual(planStorefronts(input({...aisle,tags:{...aisle.tags,...tags}})),full);
}

// Linear access aisles and filled mapped pedestrian crossings reserve
// their entire shared visual surface, including parallel frontage.
{
 const source={"origin":[-122.308,47.655],"roads":[{"id":1,"tags":{"name":"University Way NE","highway":"residential","sidewalk":"no"},"points":[[-20,-10],[40,-10]]}],"buildings":[{"id":1,"tags":{"building":"retail"},"points":[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const fixtures=[{"id":2,"tags":{"highway":"footway","footway":"access_aisle","width":"1.2"},"points":[[3.4,-0.5],[5.3,-0.5]]},{"id":3,"tags":{"highway":"footway","footway":"crossing","area":"yes"},"points":[[3.4,-1],[5.3,-1],[5.3,0.1],[3.4,0.1],[3.4,-1]]}];
 const input=r=>({...source,roads:[...source.roads,r]});
 const full=planStorefronts(source);
 for(const r of fixtures){
  const partial=planStorefronts(input(r));
  assert.deepEqual(partial[0].visibleBays,[0,2,3]);
  assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
  assert.deepEqual(planStorefronts(input({...r,points:[...r.points].reverse()})),partial);
  assert.deepEqual(planStorefronts(input({...r,points:r.points.map(([x,z])=>[x,z-2])})),full);
  for(const tags of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{location:'roof'}])
   assert.deepEqual(planStorefronts(input({...r,tags:{...r.tags,...tags}})),full);
 }
}


// Dedicated cycleways must remain clear, including lanes parallel to storefronts.
// The mapped ground-level ribbon uses the shared street width, not a guessed lane.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const lane={id:2,tags:{highway:'cycleway',width:'1.2'},points:[[3.4,-.5],[5.3,-.5]]};
 const input=r=>({...source,roads:[...source.roads,r]});
 const full=planStorefronts(source),partial=planStorefronts(input(lane));
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 assert.deepEqual(partial[0].visibleBays,[0,2,3]);
 assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
 assert.deepEqual(planStorefronts(input({...lane,points:[...lane.points].reverse()})),partial);
 assert.deepEqual(planStorefronts(input({...lane,points:lane.points.map(([x,z])=>[x,z-2])})),full);
 assert.deepEqual(planStorefronts(input({...lane,tags:{highway:'footway',footway:'sidewalk',width:'1.2'}})),full);
 for(const tags of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{location:'roof'},{indoor:'yes'}])
  assert.deepEqual(planStorefronts(input({...lane,tags:{...lane.tags,...tags}})),full);
 // The wider default cycleway envelope also protects parallel travel.
 assert.deepEqual(planStorefronts(input({...lane,tags:{highway:'cycleway'}}))[0].visibleBays,[0,2,3]);
}

// Explicit access and crossing tags can also appear on pedestrian/path ways.
// Protect these alternative classes and mapped bicycle crossing areas, not
// ordinary plazas. Preserve elevation-separated geometry and way reversal.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const full=planStorefronts(source),flat=storefrontVertices(full,()=>0);
 const line=[[4.5,-6],[4.5,1]],area=[[3.5,-1],[5.5,-1],[5.5,1],[3.5,1],[3.5,-1]];
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 for(const tags of [
  {highway:'path',footway:'crossing'},
  {highway:'pedestrian',footway:'crossing'},
  {highway:'path',footway:'access_aisle'},
  {highway:'pedestrian',footway:'access_aisle'},
  {highway:'cycleway',cycleway:'crossing',area:'yes'},
  {highway:'pedestrian',footway:'access_aisle',area:'yes'}
 ]){
  const road={id:2,tags:{...tags,width:'1.2'},points:tags.area?area:line};
  const input=r=>({...source,roads:[...source.roads,r]});
  const partial=planStorefronts(input(road));
  assert.deepEqual(partial[0].visibleBays,[0,2,3]);
  assert.ok(storefrontVertices(partial,()=>0).positions.length<flat.positions.length);
  assert.deepEqual(planStorefronts(input({...road,points:[...road.points].reverse()})),partial);
  for(const tag of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{indoor:'yes'}])
   assert.deepEqual(planStorefronts(input({...road,tags:{...road.tags,...tag}})),full);
 }
 assert.deepEqual(planStorefronts({...source,roads:[...source.roads,{id:2,tags:{highway:'pedestrian',area:'yes'},points:area}]}),full);
}

 // Mapped outdoor stairs must remain clear even parallel to storefronts.
 {
  const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
  const stair={id:2,tags:{highway:'steps',width:'1.2'},points:[[3.4,-.5],[5.3,-.5]]};
  const input=r=>({...source,roads:[...source.roads,r]});
  const full=planStorefronts(source),partial=planStorefronts(input(stair));
  assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
  assert.deepEqual(partial[0].visibleBays,[0,2,3]);
  assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
  assert.deepEqual(planStorefronts(input({...stair,points:[...stair.points].reverse()})),partial);
  assert.deepEqual(planStorefronts(input({...stair,points:stair.points.map(([x,z])=>[x,z-2])})),full);
  for(const tags of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{indoor:'yes'},{location:'roof'}])
   assert.deepEqual(planStorefronts(input({...stair,tags:{...stair.tags,...tags}})),full);
  assert.deepEqual(planStorefronts(input({...stair,tags:{highway:'footway',footway:'sidewalk',width:'1.2'}})),full);
 }

// The surveyed street renderer keeps straight segments down to 1 mm.
// Bend fans retain their separate 5 cm minimum; do not lose a short
// centerline link or a mapped access ribbon just because it has no bend.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const full=planStorefronts(source);
 const split={...source,roads:[{...source.roads[0],points:[[-20,-10],[4.49,-10],[4.51,-10],[40,-10]]}]};
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 assert.deepEqual(planStorefronts(split),full);
 assert.deepEqual(planStorefronts({...split,roads:split.roads.map(r=>({...r,points:[...r.points].reverse()}))}),full);
 const stair={id:2,tags:{highway:'steps',width:'1.2'},points:[[4.49,-.5],[4.51,-.5]]};
 const input=r=>({...source,roads:[...source.roads,r]});
 const partial=planStorefronts(input(stair));
 assert.deepEqual(partial[0].visibleBays,[0,2,3]);
 assert.deepEqual(planStorefronts(input({...stair,points:[...stair.points].reverse()})),partial);
 assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
 assert.deepEqual(planStorefronts(input({...stair,points:[[4.4999,-.5],[4.5001,-.5]]})),full);
 assert.deepEqual(planStorefronts(input({...stair,tags:{...stair.tags,bridge:'yes'}})),full);
}


// Explicit mapped tracks and bicycle-designated paths are travel corridors.
// Reserve their shared ribbon width, not ordinary path or plaza adjacency.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const full=planStorefronts(source);
 for(const tags of [{highway:'track'},{highway:'path',bicycle:'designated'}]){
  const road={id:2,tags:{...tags,width:'1.2'},points:[[3.4,-.5],[5.3,-.5]]};
  const input=r=>({...source,roads:[...source.roads,r]});
  const partial=planStorefronts(input(road));
  assert.deepEqual(partial[0].visibleBays,[0,2,3]);
  assert.deepEqual(planStorefronts(input({...road,points:[...road.points].reverse()})),partial);
  assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
  assert.deepEqual(planStorefronts(input({...road,points:road.points.map(([x,z])=>[x,z-3])})),full);
  for(const extra of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{indoor:'yes'},{location:'roof'}])
   assert.deepEqual(planStorefronts(input({...road,tags:{...road.tags,...extra}})),full);
  assert.deepEqual(planStorefronts(input({...road,tags:{highway:'path',bicycle:'yes',width:'1.2'}})),full);
 }
}


 // Shared-use routes can be mapped as footway or pedestrian, not just path.
 {
  const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
  const full=planStorefronts(source);
  for(const tags of [{highway:'footway',bicycle:'designated'},{highway:'footway',footway:'sidewalk',bicycle:'designated'},{highway:'pedestrian',bicycle:'designated'}]){
   const road={id:2,tags:{...tags,width:'1.2'},points:[[3.4,-.5],[5.3,-.5]]};
   const input=r=>({...source,roads:[...source.roads,r]});
   const partial=planStorefronts(input(road));
   assert.deepEqual(partial[0].visibleBays,[0,2,3]);
   assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
   assert.deepEqual(planStorefronts(input({...road,points:[...road.points].reverse()})),partial);
   assert.deepEqual(planStorefronts(input({...road,tags:{...road.tags,bicycle:'yes'}})),full);
   assert.deepEqual(planStorefronts(input({...road,points:road.points.map(([x,z])=>[x,z-3])})),full);
   for(const extra of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{indoor:'yes'},{location:'roof'}])
    assert.deepEqual(planStorefronts(input({...road,tags:{...road.tags,...extra}})),full);
  }
 }


// Explicit bicycle-designated pedestrian areas use the same filled OSM
// surface contract as the shared street renderer. Ordinary plazas remain
// eligible for normal frontage adjacency; no inferred route is added.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const full=planStorefronts(source);
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 for(const highway of ['footway','pedestrian']){
  const area={id:2,tags:{highway,area:'yes',bicycle:'designated'},points:[[3.4,-1],[5.3,-1],[5.3,.1],[3.4,.1],[3.4,-1]]};
  const input=r=>({...source,roads:[...source.roads,r]});
  const partial=planStorefronts(input(area));
  assert.deepEqual(partial[0].visibleBays,[0,2,3]);
  assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
  assert.deepEqual(planStorefronts(input({...area,points:[...area.points].reverse()})),partial);
  assert.deepEqual(planStorefronts(input({...area,points:area.points.slice(0,-1)})),full);
  assert.deepEqual(planStorefronts(input({...area,points:area.points.map(([x,z])=>[x,z-2])})),full);
  for(const tags of [{bicycle:'yes'},{bicycle:'no'},{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{location:'roof'},{indoor:'yes'}])
   assert.deepEqual(planStorefronts(input({...area,tags:{...area.tags,...tags}})),full);
 }
}

// The Seattle OSM importer stores area:highway polygons in world.areas.
// Protect explicit travel surfaces regardless of the source collection.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const full=planStorefronts(source);
 const points=[[3.4,-1],[5.3,-1],[5.3,.1],[3.4,.1],[3.4,-1]];
 for(const tags of [{'area:highway':'cycleway'},{'area:highway':'footway',footway:'crossing'},{'area:highway':'pedestrian',footway:'access_aisle'},{'area:highway':'footway',bicycle:'designated'}]){
  const area={id:2,tags,points};
  const input=a=>({...source,areas:[a]});
  const partial=planStorefronts(input(area));
  assert.deepEqual(partial[0].visibleBays,[0,2,3]);
  assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
  assert.deepEqual(planStorefronts(input({...area,points:[...points].reverse()})),partial);
  assert.deepEqual(planStorefronts(input({...area,points:points.slice(0,-1)})),full);
  assert.deepEqual(planStorefronts(input({...area,points:points.map(([x,z])=>[x,z-3])})),full);
  for(const extra of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{indoor:'yes'},{location:'roof'}])
   assert.deepEqual(planStorefronts(input({...area,tags:{...tags,...extra}})),full);
 }
 assert.deepEqual(planStorefronts({...source,areas:[{id:2,tags:{'area:highway':'footway'},points}]}),full);
 assert.deepEqual(planStorefronts({...source,roads:[...source.roads,{id:2,tags:{highway:'cycleway',area:'yes'},points} ]})[0].visibleBays,[0,2,3]);
}


// Explicit pedestrian junction polygons are reserved in either OSM collection.
// Ordinary plazas and separated or invalid rings retain existing adjacency.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const points=[[3.4,-1],[5.3,-1],[5.3,.1],[3.4,.1],[3.4,-1]];
 const full=planStorefronts(source);
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 for(const [key,kind] of [['areas','footway'],['areas','pedestrian'],['roads','footway'],['roads','pedestrian']]){
  const tags=key==='areas'?{'area:highway':kind,junction:'yes'}:{highway:kind,area:'yes',junction:'yes'};
  const input=(p=points,t=tags)=>({...source,[key]:[...(source[key]||[]),{id:2,tags:t,points:p}]});
  const partial=planStorefronts(input());
  assert.deepEqual(partial[0].visibleBays,[0,2,3]);
  assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
  assert.deepEqual(planStorefronts(input([...points].reverse())),partial);
  assert.deepEqual(planStorefronts(input(points.slice(0,-1))),full);
  assert.deepEqual(planStorefronts(input(points.map(([x,z])=>[x,z-3]))),full);
  for(const extra of [{junction:'no'},{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{indoor:'yes'},{location:'roof'}])
   assert.deepEqual(planStorefronts(input(points,{...tags,...extra})),full);
 }
}


// Mapped carriageway areas can cover a bay without any centerline.
// Reserve their actual closed OSM polygon in either source collection;
// do not infer a road from a parking parcel.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const points=[[3.4,-1],[5.3,-1],[5.3,.1],[3.4,.1],[3.4,-1]];
 const full=planStorefronts(source);
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 for(const key of ['areas','roads'])for(const kind of ['service','residential','secondary_link','living_street']){
  const tags=key==='areas'?{'area:highway':kind}:{highway:kind,area:'yes'};
  const input=(p=points,t=tags)=>({...source,[key]:[...(source[key]||[]),{id:2,tags:t,points:p}]});
  const partial=planStorefronts(input());
  assert.deepEqual(partial[0].visibleBays,[0,2,3]);
  assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
  assert.deepEqual(planStorefronts(input([...points].reverse())),partial);
  assert.deepEqual(planStorefronts(input(points.slice(0,-1))),full);
  assert.deepEqual(planStorefronts(input(points.map(([x,z])=>[x,z-3]))),full);
  for(const extra of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{indoor:'yes'},{location:'roof'}])
   assert.deepEqual(planStorefronts(input(points,{...tags,...extra})),full);
 }
 assert.deepEqual(planStorefronts({...source,areas:[{id:2,tags:{amenity:'parking'},points}]}),full);
}


// A valid local segment of a corrupt OSM way is not rendered by buildStreets.
// Preserve actual frontage geometry when a corrupt side road would hide a bay.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const service={id:2,tags:{highway:'service',width:'1.2',sidewalk:'no'},points:[[4.5,-6],[4.5,1]]};
 const full=planStorefronts(source),mesh=storefrontVertices(full,()=>0);
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 assert.deepEqual(planStorefronts({...source,roads:[...source.roads,service]})[0].visibleBays,[0,2,3]);
 for(const bad of [null,[NaN,0],[0,Infinity],[0],[0,0,0],Array(2)]){
  const malformed=r=>({...r,points:[...r.points,bad]});
  const noAnchor={...source,roads:[malformed(source.roads[0])]};
  const noPhantom={...source,roads:[...source.roads,malformed(service)]};
  assert.deepEqual(planStorefronts(noAnchor),[]);
  assert.deepEqual(storefrontVertices(planStorefronts(noAnchor),()=>0).positions,[]);
  assert.deepEqual(planStorefronts(noPhantom),full);
  assert.deepEqual(storefrontVertices(planStorefronts(noPhantom),()=>0).positions,mesh.positions);
  assert.deepEqual(planStorefronts({...source,roads:[malformed(source.roads[0]),...source.roads]}),full);
  assert.deepEqual(planStorefronts({...source,roads:[...source.roads,malformed(service),service]})[0].visibleBays,[0,2,3]);
 }
}


 
// The production plan must use the shared level shell foundation, not a
// sloping wall between only the frontage endpoints. Standalone hollow
// fixtures above intentionally preserve their old linear-wall contract.
{
 const supported=planStorefronts(partialWorld);
 assert.equal(supported.length,1);
 assert.equal(supported[0].footprint.length,4);
 const slope=(x,z)=>z===0?1.1:0;
 const fitted=storefrontVertices(supported,slope);
 const withoutRing=storefrontVertices(supported.map(({footprint,...p})=>p),slope);
 assert.deepEqual(fitted.ids,[1]);
 assert.deepEqual(withoutRing.ids,[1]);
 const minY=data=>Math.min(...data.positions.filter((_,i)=>i%3===1));
 assert.ok(Math.abs(minY(fitted)-.12)<1e-9);
 assert.ok(Math.abs(minY(withoutRing)-.81)<1e-9);
 assert.deepEqual(storefrontVertices(supported,(x,z)=>z===8?NaN:slope(x,z)).ids,[]);
 const reversed={...partialWorld,buildings:partialWorld.buildings.map(b=>({...b,points:[...b.points].reverse()}))};
 assert.deepEqual(planStorefronts(reversed),supported);
 assert.deepEqual(storefrontVertices(planStorefronts(reversed),slope),fitted);
}

// The shared street renderer draws track/steps ways as ribbons even with
// area=yes (only pedestrian/footway areas receive the filled-area path).
// Preserve these mapped strips, without inventing a filled travel surface.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const full=planStorefronts(source);
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 for(const highway of ['track','steps']){
  const points=[[4.5,-6],[4.5,1],[5,-6],[4.5,-6]];
  const tags={highway,area:'yes',width:'1.2'};
  const input=(p=points,t=tags)=>({...source,roads:[...source.roads,{id:2,tags:t,points:p}]});
  const partial=planStorefronts(input());
  assert.deepEqual(partial[0].visibleBays,[0,2,3]);
  assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
  assert.deepEqual(planStorefronts(input([...points].reverse())),partial);
  assert.deepEqual(planStorefronts(input(points,{...tags,area:'no'})),partial);
  assert.deepEqual(planStorefronts(input(points.map(([x,z])=>[x,z-5]))),full);
  assert.deepEqual(planStorefronts(input([...points,null])),full);
  for(const extra of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{indoor:'yes'},{location:'roof'}])
   assert.deepEqual(planStorefronts(input(points,{...tags,...extra})),full);
 }
}


// Multi-bay glass varies gently without changing geometry or material groups.
// Keep the original full-facade bay index when adjacent bays are obstructed.
const variedFixture={...fixture,q:[7.7,0],len:7.7,center:[3.85,5]};
const variedGlass=storefrontVertices([variedFixture],()=>0);
const bayGreen=(mesh,i)=>{
 const left=.25+i*2.4,right=left+2.4;
 return new Set(mesh.materialIndices[2].filter(j=>mesh.positions[j*3]>left&&mesh.positions[j*3]<right).map(j=>mesh.colors[j*3+1]));
};
for(const [i,shade] of [[0,1],[1,.88],[2,1.10]]){
 assert.deepEqual([...bayGreen(variedGlass,i)].sort(),[.19,.25,.31,.30,.42].map(v=>v*shade).sort());
 const partialGlass=storefrontVertices([{...variedFixture,visibleBays:[i]}],()=>0);
 assert.deepEqual([...bayGreen(partialGlass,i)].sort(),[...bayGreen(variedGlass,i)].sort());
}
const vacantVaried=storefrontVertices([{...variedFixture,vacant:true}],()=>0);
assert.deepEqual(vacantVaried.positions,variedGlass.positions);
assert.deepEqual(vacantVaried.materialIndices,variedGlass.materialIndices);
for(const j of variedGlass.materialIndices[2])for(let k=0;k<3;k++)
 assert.equal(vacantVaried.colors[j*3+k],variedGlass.colors[j*3+k]*.65);

 
// Match main's DEM pavement outer fan at sub-5 cm legs and repeated stations.
// These are synthetic clearance fixtures, not new surveyed Seattle geometry.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const full=planStorefronts(source);
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 for(const h of [0,.002,.02,.03]){
  const points=[[3,-2.35],[4.5,-.85],[4.5+h,-.85-h],[6,-2.35]];
  const road={id:2,tags:{highway:'service',width:'2',sidewalk:'no'},points};
  const input=r=>({...source,roads:[...source.roads,r]});
  const snapshot=JSON.stringify(road);
  const partial=planStorefronts(input(road));
  assert.deepEqual(partial[0].visibleBays,[0,2,3]);
  assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
  assert.deepEqual(planStorefronts(input({...road,points:[...points].reverse()})),partial);
  assert.deepEqual(planStorefronts(input({...road,points:points.map(([x,z])=>[x,z-1])})),full);
  assert.deepEqual(planStorefronts(input({...road,points:[...points,null]})),full);
  assert.equal(JSON.stringify(road),snapshot);
  for(const tags of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'}])
   assert.deepEqual(planStorefronts(input({...road,tags:{...road.tags,...tags}})),full);
 }
}


// The shared DEM renderer fills the outside sidewalk annulus between strips.
// A synthetic side-street bend intersects only that annulus, not the
// carriageway or the two straight sidewalk strips.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const road={id:2,tags:{highway:'service',width:'2',sidewalk:'both'},points:[[1,-4.7],[2,-2.7],[3,-4.7]]};
 const input=r=>({...source,roads:[...source.roads,r]});
 const full=planStorefronts(source);
 const partial=planStorefronts(input(road));
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 assert.deepEqual(partial[0].visibleBays,[1,2,3]);
 assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
 assert.deepEqual(planStorefronts(input({...road,points:[...road.points].reverse()})),partial);
 assert.deepEqual(planStorefronts(input({...road,tags:{...road.tags,sidewalk:'no'}})),full);
 assert.deepEqual(planStorefronts(input({...road,points:road.points.map(([x,z])=>[x,z-1])})),full);
 for(const tags of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'}])
  assert.deepEqual(planStorefronts(input({...road,tags:{...road.tags,...tags}})),full);
}


// Exact collinear OSM footprint stations do not split one continuous facade.
// Retain the actual support ring and refuse to straighten even a small bend.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const withRing=points=>({...source,buildings:[{...source.buildings[0],points}]});
 const split=[[0,0],[3,0],[6,0],[9,0],[12,0],[12,8],[0,8],[0,0]];
 const bent=[[0,0],[3,.01],[6,0],[9,.01],[12,0],[12,8],[0,8],[0,0]];
 const full=planStorefronts(source),continuous=planStorefronts(withRing(split));
 assert.equal(continuous.length,1);
 assert.deepEqual(continuous[0].a,full[0].a);
 assert.deepEqual(continuous[0].q,full[0].q);
 assert.deepEqual(continuous[0].visibleBays,[0,1,2,3]);
 assert.deepEqual(continuous[0].footprint,split.slice(0,-1));
 assert.deepEqual(planStorefronts(withRing([...split].reverse())),continuous);
 assert.deepEqual(planStorefronts(withRing(bent)),[]);
 assert.deepEqual(storefrontVertices(continuous,()=>0),storefrontVertices(full,()=>0));
 assert.deepEqual(source.buildings[0].points,[[0,0],[12,0],[12,8],[0,8],[0,0]]);
}

 
// An explicitly vacant generic/commercial shop can retain a street frontage.
// The source does not establish an active tenant, exact windows or signage.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const input=tags=>({...source,buildings:[{...source.buildings[0],tags}]});
 for(const building of ['commercial','yes']){
  const w=input({building,shop:'vacant'}),plans=planStorefronts(w);
  assert.equal(plans.length,1);
  assert.equal(plans[0].vacant,true);
  assert.deepEqual(planStorefronts(w,new Set()),[]);
  assert.deepEqual(planStorefronts(w,new Set([1])),plans);
  const active=storefrontVertices(planStorefronts(input({building,shop:'convenience'})),()=>0);
  const vacant=storefrontVertices(plans,()=>0);
  assert.deepEqual(vacant.positions,active.positions);
  assert.deepEqual(vacant.materialIndices,active.materialIndices);
  const glass=new Set(active.materialIndices[2]);
  assert.ok(vacant.colors.every((v,i)=>v===active.colors[i]*(glass.has(Math.floor(i/3))?.65:1)));
 }
 for(const tags of [{building:'university',shop:'vacant'},{building:'apartments',shop:'vacant'},
  {building:'commercial',shop:'no'},{building:'commercial',shop:'vacant',window:'no'},
  {building:'commercial',shop:'vacant',level:'1'},{building:'yes',shop:'vacant','operator:abbr':'UW'},
  {building:'yes',shop:'vacant',indoor:'yes'}])assert.deepEqual(planStorefronts(input(tags)),[]);
}

// Ordinary mapped pedestrian ribbons meeting a storefront need the same
// clearance as explicitly tagged sidewalks; parallel adjacency stays valid.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const input=r=>({...source,roads:[...source.roads,r]});
 const full=planStorefronts(source);
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 for(const highway of ['path','footway','pedestrian']){
  const road={id:2,tags:{highway,width:'1.2'},points:[[2,-4],[2,.02]]};
  const partial=planStorefronts(input(road));
  assert.deepEqual(partial[0].visibleBays,[1,2,3]);
  assert.deepEqual(planStorefronts(input({...road,points:[...road.points].reverse()})),partial);
  assert.deepEqual(planStorefronts(input({...road,points:[[.3,-.5],[2.7,-.5]]})),full);
  for(const extra of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{indoor:'yes'},{location:'roof'}])
   assert.deepEqual(planStorefronts(input({...road,tags:{...road.tags,...extra}})),full);
  assert.deepEqual(planStorefronts(input({...road,points:[[0,-1],[3,-1],[3,.1],[0,.1],[0,-1]],tags:{...road.tags,area:'yes'}})),full);
  assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
 }
}

 
// Match the common SNU-derived crossing layer parser for signed integer
// zero. A real at-grade ribbon must not disappear just because OSM spells
// layer=0 differently. Reject nonzero and noninteger layer values.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const layerWorld=(layer,where)=>({...source,
  roads:source.roads.map(r=>({...r,tags:{...r.tags,...(where==='anchor'?{layer}:{})}})).concat(where==='access'?[{id:2,tags:{highway:'footway',width:'1.2',layer},points:[[2,-4],[2,.02]]}]:[]),
  buildings:source.buildings.map(b=>({...b,tags:{...b.tags,...(where==='shell'?{layer}:{})}}))});
 const full=planStorefronts(source),partial=planStorefronts(layerWorld('0','access'));
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 assert.deepEqual(partial[0].visibleBays,[1,2,3]);
 for(const layer of ['+0','-0','00','+00','-00'])for(const where of ['anchor','shell','access']){
  const plans=planStorefronts(layerWorld(layer,where)),expected=where==='access'?partial:full;
  assert.deepEqual(plans,expected);
  assert.deepEqual(storefrontVertices(plans,()=>0),storefrontVertices(expected,()=>0));
 }
 for(const layer of ['1','-1','0.0','0;1',' 0 ','foo'])for(const where of ['anchor','shell','access'])
  assert.deepEqual(planStorefronts(layerWorld(layer,where)),where==='access'?full:[]);
}


// Mapped transit platforms are rendered by the common road system as
// boarding pavement ribbons, including closed outlines. Keep them clear.
{
 const fixture={origin:[-122.308,47.655],roads:[{id:1,tags:{name:"University Way NE",highway:"residential",sidewalk:"no"},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:"retail"},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const road={id:2,tags:{highway:"platform",public_transport:"platform",width:"1.2"},points:[[2,-4],[2,.02]]};
 const input=r=>({...fixture,roads:[...fixture.roads,r]});
 const full=planStorefronts(fixture),partial=planStorefronts(input(road));
 assert.deepEqual(full[0].visibleBays,[0,1,2,3]);
 assert.deepEqual(partial[0].visibleBays,[1,2,3]);
 assert.deepEqual(planStorefronts(input({...road,points:[...road.points].reverse()})),partial);
 for(const tags of [{bridge:"yes"},{tunnel:"yes"},{layer:"1"},{indoor:"yes"},{public_transport:"stop_position"}])
  assert.deepEqual(planStorefronts(input({...road,tags:{...road.tags,...tags}})),full);
 const closed={...road,tags:{...road.tags,area:"yes"},points:[[1,-4],[3,-4],[3,.02],[1,.02],[1,-4]]};
 assert.deepEqual(planStorefronts(input(closed))[0].visibleBays,[2,3]);
 assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(full,()=>0).positions.length);
}


// A continuous head joint straddling a bay boundary must be clipped on
// both sides rather than omitted, with no zero-width masonry rectangles.
{
 const plan={id:1,a:[0,0],q:[10.7,0],n:[0,-1],len:10.7,center:[5,5],h:8,shellMaterial:'brick'};
 const mesh=storefrontVertices([plan],()=>0),joint=mortarVertices(mesh),heads=[];
 for(let k=0;k<joint.length;k+=6){
  const ids=joint.slice(k,k+6);
  const ys=ids.map(i=>mesh.positions[i*3+1]);
  if(Math.max(...ys)<=3.1)continue;
  const xs=ids.map(i=>mesh.positions[i*3]);
  heads.push([Math.min(...xs),Math.max(...xs)]);
 }
 const near=(a,b)=>Math.abs(a-b)<1e-8;
 const seam=heads.filter(([l,r])=>near(l,2.8)||near(r,2.8));
 assert.equal(seam.length,2);
 assert.ok(near(seam[0][0],2.794)&&near(seam[0][1],2.8));
 assert.ok(near(seam[1][0],2.8)&&near(seam[1][1],2.806));
 assert.ok(heads.every(([l,r])=>r-l>1e-9&&r-l<=.012+1e-9));
 // All emitted triangles remain nondegenerate, including both seam halves.
 for(let i=0;i<mesh.positions.length;i+=9){
  const p=mesh.positions.slice(i,i+3),q=mesh.positions.slice(i+3,i+6),r=mesh.positions.slice(i+6,i+9);
  const a=q.map((v,j)=>v-p[j]),b=r.map((v,j)=>v-p[j]);
  assert.ok(Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])>0);
 }
}

// Alternate fascia courses are staggered, with continuous global stations.
{
 const mesh=storefrontVertices([{...fixture,shellMaterial:'brick'}],()=>0);
 const joint=mortarVertices(mesh),rows=[[],[],[]],beds=[];
 const near=(a,b)=>Math.abs(a-b)<1e-8;
 for(let k=0;k<joint.length;k+=6){
  const vertices=joint.slice(k,k+6),xs=vertices.map(i=>mesh.positions[i*3]),ys=vertices.map(i=>mesh.positions[i*3+1]);
  const left=Math.min(...xs),right=Math.max(...xs),low=Math.min(...ys),high=Math.max(...ys);
  if(near(high-low,.012)){beds.push([left,right]);continue;}
  const row=[2.83,2.952,3.072].findIndex(v=>near(v,low));
  assert.ok(row>=0);
  assert.ok(near(right-left,.012));
  rows[row].push((left+right)/2);
 }
 assert.deepEqual(rows.map(r=>r.length),[12,12,12]);
 assert.equal(beds.length,2);
 assert.ok(beds.every(([l,r])=>near(l,.25)&&near(r,2.65)));
 assert.deepEqual(rows[0],rows[2]);
 assert.ok(rows[1].every((x,i)=>near(x+.1,rows[0][i])));
}


// Explicit University Way apartment addresses may receive generic raised-sill
// residential windows, never a claimed shop, entrance or surveyed facade.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
 const residential={building:'apartments','addr:street':'University Way Northeast','building:use':'residential'};
 const input=tags=>({...source,buildings:[{...source.buildings[0],tags}]});
 const retail=planStorefronts(source),apartments=planStorefronts(input(residential));
 assert.equal(apartments.length,1);
 assert.equal(apartments[0].residential,true);
 assert.deepEqual(apartments[0].footprint,retail[0].footprint);
 assert.deepEqual(apartments[0].visibleBays,retail[0].visibleBays);
 const glassMin=mesh=>Math.min(...mesh.materialIndices[2].map(i=>mesh.positions[i*3+1]));
 const a=storefrontVertices(apartments,()=>0),b=storefrontVertices(retail,()=>0);
 assert.deepEqual(a.ids,[1]);
 assert.ok(Math.abs(glassMin(a)-glassMin(b)-.72)<1e-8);
 assert.equal(Math.max(...a.positions.filter((_,i)=>i%3===1)),Math.max(...b.positions.filter((_,i)=>i%3===1)));
 assert.deepEqual(planStorefronts(input(residential),new Set()),[]);
 for(const extra of [{'addr:street':'15th Avenue Northeast'},{'addr:street':undefined},{building:'house'},{'building:use':'university'},{shop:'convenience'},{amenity:'cafe'},{window:'no'},{'operator:abbr':'UW'},{level:'1'},{indoor:'yes'}]){
  const candidate=planStorefronts(input({...residential,...extra}));
  assert.deepEqual(candidate,[]);
 }
 assert.deepEqual(input(residential).buildings[0].points,source.buildings[0].points);
}


// Residential windows reuse the existing metal frame and two-pane glazing,
// but do not carry a commercial transom or its intermediate metal rail.
{
 const plan={id:1,a:[0,0],q:[2.9,0],n:[0,-1],len:2.9,center:[1.45,5],h:8,residential:true};
 const mesh=storefrontVertices([plan],()=>0),retail=storefrontVertices([{...plan,residential:false}],()=>0);
 const red=(m,r)=>m.materialIndices[2].some(i=>m.colors[i*3]===r);
 assert.deepEqual(mesh.ids,[1]);
 assert.ok(!red(mesh,.24)&&red(retail,.24));
 assert.ok(!mesh.colors.some((v,i)=>i%9===0&&v===.19));
 assert.ok(mesh.colors.some((v,i)=>i%9===0&&v===.225));
 // The opaque head has separate metal geometry; compare glazing, not total triangles.
 assert.ok(mesh.materialIndices[2].length<retail.materialIndices[2].length);
 for(const index of mesh.materialIndices[2]){
  assert.ok(mesh.positions[index*3+1]>=1.22-1e-8&&mesh.positions[index*3+1]<=2.76+1e-8);
 }
 const steep=(x,z)=>z===5?0:1.1;
 assert.deepEqual(storefrontVertices([plan],steep).ids,[1]);
 assert.deepEqual(storefrontVertices([plan],()=>NaN).ids,[]);
 const tooSteep=(x,z)=>z===5?0:1.6;
 assert.deepEqual(storefrontVertices([plan],tooSteep).ids,[]);
}


// Residential openings have opaque shell-colored piers rather than full-bay
// shop glazing. The existing metal profiles stay within the narrower opening.
{
 const plan={id:1,a:[0,0],q:[2.9,0],n:[0,-1],len:2.9,center:[1.45,5],h:8,residential:true};
 const close=(a,b)=>Math.abs(a-b)<1e-8;
 for(const p of [plan,{...plan,a:plan.q,q:plan.a}]){
  const mesh=storefrontVertices([p],()=>0);
  const xs=mesh.materialIndices[2].map(i=>mesh.positions[3*i]);
  assert.ok(close(Math.min(...xs),.62)&&close(Math.max(...xs),2.28));
  const piers=[];
  for(let i=0;i<mesh.positions.length;i+=9){
   const y=[mesh.positions[i+1],mesh.positions[i+4],mesh.positions[i+7]];
   if(mesh.colors[i]===.37&&close(Math.min(...y),1.22)&&close(Math.max(...y),2.83)){
    assert.ok(mesh.materialIndices[0].includes(i/3));
    piers.push(...[mesh.positions[i],mesh.positions[i+3],mesh.positions[i+6]]);
   }
  }
  assert.equal(piers.length,12);
  assert.ok(close(Math.min(...piers),.25)&&close(Math.max(...piers),2.65));
  assert.ok(piers.every(x=>x<=.55+1e-8||x>=2.35-1e-8));
  for(let i=0;i<mesh.positions.length;i+=9){
   const v=mesh.positions.slice(i,i+9);
   const a=v.slice(3,6).map((x,j)=>x-v[j]),b=v.slice(6).map((x,j)=>x-v[j]);
   assert.ok(Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])>0);
  }
 }
 const retail=storefrontVertices([{...plan,residential:false}],()=>0);
 const xs=retail.materialIndices[2].map(i=>retail.positions[3*i]);
 assert.ok(close(Math.min(...xs),.32)&&close(Math.max(...xs),2.58));
}


// Each residential window has its own projecting sill, not a shop-wide ledge.
// Preserve the backing trim and the existing outward drip edge on both windings.
{
 const p={id:1,a:[0,0],q:[2.9,0],n:[0,-1],len:2.9,center:[1.45,5],h:8,residential:true};
 const close=(a,b)=>Math.abs(a-b)<1e-8;
 const ledge=m=>m.materialIndices[1].filter(i=>m.colors[i*3]===.21&&m.colors[i*3+1]===.23&&m.colors[i*3+2]===.24);
 for(const plan of [p,{...p,a:p.q,q:p.a}]){
  const mesh=storefrontVertices([plan],()=>0);
  const vertices=ledge(mesh),xs=vertices.map(i=>mesh.positions[i*3]);
  assert.ok(vertices.length>0);
  assert.ok(close(Math.min(...xs),.575)&&close(Math.max(...xs),2.325));
  assert.ok(close(Math.min(...vertices.map(i=>mesh.positions[i*3+2])),-.075));
  assert.ok(close(Math.max(...vertices.map(i=>mesh.positions[i*3+2])),-.035));
 }
 const retail=storefrontVertices([{...p,residential:false}],()=>0);
 const xs=ledge(retail).map(i=>retail.positions[i*3]);
 assert.ok(close(Math.min(...xs),.275)&&close(Math.max(...xs),2.625));
}


// Individual residential window heads use the same span as their drip sills.
// The retail flashing, projection depth and both wall windings stay intact.
{
 const fixture={id:1,a:[0,0],q:[2.9,0],n:[0,-1],len:2.9,center:[1.45,5],h:8,residential:true};
 const close=(a,b)=>Math.abs(a-b)<1e-8;
 const head=m=>m.materialIndices[1].filter(i=>m.colors[i*3]===.22&&m.colors[i*3+1]===.24&&m.colors[i*3+2]===.25);
 for(const p of [fixture,{...fixture,a:fixture.q,q:fixture.a},{...fixture,residential:false}]){
  const mesh=storefrontVertices([p],()=>0),vertices=head(mesh),xs=vertices.map(i=>mesh.positions[3*i]);
  assert.ok(vertices.length>0);
  assert.ok(close(Math.min(...xs),p.residential?.575:.275)&&close(Math.max(...xs),p.residential?2.325:2.625));
  assert.ok(close(Math.min(...vertices.map(i=>mesh.positions[3*i+2])),-.065));
 }
}


// A residential backing sill is a separate strip at each opening. Its opaque
// side returns continue the shell color; retail retains the full-width strip.
{
 const p={id:1,a:[0,0],q:[2.9,0],n:[0,-1],len:2.9,center:[1.45,5],h:8,residential:true};
 const close=(a,b)=>Math.abs(a-b)<1e-8;
 for(const plan of [p,{...p,a:p.q,q:p.a},{...p,residential:false}]){
  const mesh=storefrontVertices([plan],()=>0);
  const sill=mesh.materialIndices[1].filter(i=>mesh.colors[i*3]===.23&&mesh.colors[i*3+1]===.25&&mesh.colors[i*3+2]===.26);
  const xs=sill.map(i=>mesh.positions[i*3]);
  assert.equal(sill.length,6);
  assert.ok(close(Math.min(...xs),plan.residential?.55:.25));
  assert.ok(close(Math.max(...xs),plan.residential?2.35:2.65));
  if(plan.residential){
   const side=mesh.materialIndices[0].filter(i=>mesh.colors[i*3]===.37*.88&&mesh.colors[i*3+1]===.31*.88&&mesh.colors[i*3+2]===.27*.88&&
    (close(mesh.positions[i*3+1],1.12)||close(mesh.positions[i*3+1],1.22)));
   assert.ok(side.some(i=>close(mesh.positions[i*3],.25)&&close(mesh.positions[i*3+1],1.12)));
   assert.ok(side.some(i=>close(mesh.positions[i*3],2.65)&&close(mesh.positions[i*3+1],1.12)));
  }
 }
}

// Residential masonry runs to the individual window sill without a retail
// kickplate stripe. Keep the sampled base, opaque backing and retail profile.
{
 const p={id:1,a:[0,0],q:[2.9,0],n:[0,-1],len:2.9,center:[1.45,5],h:8,residential:true};
 const trim=m=>m.materialIndices[1].filter(i=>m.colors[i*3]===.205&&m.colors[i*3+1]===.22&&m.colors[i*3+2]===.23);
 for(const plan of [p,{...p,a:p.q,q:p.a}]){
  const mesh=storefrontVertices([plan],()=>0);
  assert.deepEqual(mesh.ids,[1]);
  assert.equal(trim(mesh).length,0);
  const masonry=mesh.materialIndices[0].filter(i=>mesh.colors[i*3]===.37*.70&&mesh.colors[i*3+1]===.31*.70&&mesh.colors[i*3+2]===.27*.70);
  assert.ok(masonry.some(i=>Math.abs(mesh.positions[i*3+1]-.12)<1e-8));
  assert.ok(mesh.materialIndices[0].some(i=>mesh.colors[i*3]===.37*.88&&Math.abs(mesh.positions[i*3+1]-1.12)<1e-8));
 }
 const retail=storefrontVertices([{...p,residential:false}],()=>0);
 assert.ok(trim(retail).length>0);
 assert.ok(retail.materialIndices[0].some(i=>retail.colors[i*3]===.29));
}

// Residential sash rails are solid metal and partition the glazing.
{
 const p={id:1,a:[0,0],q:[2.9,0],n:[0,-1],len:2.9,center:[1.45,5],h:8,residential:true};
 for(const plan of [p,{...p,a:p.q,q:p.a}]){
  const m=storefrontVertices([plan],()=>0),rail=m.materialIndices[1].filter(i=>m.colors[i*3]===.195);
  assert.equal(rail.length,84);
  const ys=rail.map(i=>m.positions[i*3+1]);
  assert.ok(Math.abs(Math.max(...ys)-Math.min(...ys)-.038)<1e-8);
  const glass=m.materialIndices[2].map(i=>m.positions[i*3+1]);
  assert.ok(glass.every(y=>y<Math.min(...ys)||y>Math.max(...ys)));
  assert.ok(rail.every(i=>m.positions[i*3+2]>=-.055-1e-8&&m.positions[i*3+2]<=-.035+1e-8));
 }
 assert.ok(!storefrontVertices([{...p,residential:false}],()=>0).colors.some((v,i)=>i%9===0&&v===.195));
}


// Raised apartment jambs and the central stile stop below the opaque head.
// The backing frame, mapped footprint and full-height retail transom remain.
{
 const p={id:1,a:[0,0],q:[2.9,0],n:[0,-1],len:2.9,center:[1.45,5],h:8,residential:true};
 for(const plan of [p,{...p,a:p.q,q:p.a},{...p,residential:false}]){
  const mesh=storefrontVertices([plan],()=>0);
  for(const [color,depth] of [[.17,.055],[.18,.060]]){
   const vertices=mesh.materialIndices[1].filter(i=>mesh.colors[i*3]===color);
   assert.ok(vertices.length>0);
   assert.ok(Math.abs(Math.max(...vertices.map(i=>mesh.positions[i*3+1]))-(plan.residential?2.745:2.815))<1e-8);
   assert.ok(Math.abs(Math.min(...vertices.map(i=>mesh.positions[i*3+2]))+depth)<1e-8);
  }
 }
}


// The raised residential head partitions the hardware from the opaque
// fascia. Both wall windings keep it inside the existing 55 mm envelope.
{
 const p={id:1,a:[0,0],q:[2.9,0],n:[0,-1],len:2.9,center:[1.45,5],h:8,residential:true};
 const head=m=>m.materialIndices[1].filter(i=>m.colors[i*3]===.194&&m.colors[i*3+1]===.214&&m.colors[i*3+2]===.224);
 const close=(a,b)=>Math.abs(a-b)<1e-8;
 for(const plan of [p,{...p,a:p.q,q:p.a}]){
  const m=storefrontVertices([plan],()=>0),indices=head(m);
  assert.equal(indices.length,42);
  const xs=indices.map(i=>m.positions[i*3]),ys=indices.map(i=>m.positions[i*3+1]),zs=indices.map(i=>m.positions[i*3+2]);
  assert.ok(close(Math.min(...xs),.556)&&close(Math.max(...xs),2.344));
  assert.ok(close(Math.min(...ys),2.766)&&close(Math.max(...ys),2.824));
  assert.ok(close(Math.min(...zs),-.055)&&close(Math.max(...zs),-.035));
  for(let j=0;j<indices.length;j+=3){
   const [a,b,c]=indices.slice(j,j+3).map(i=>m.positions.slice(i*3,i*3+3));
   const u=b.map((v,i)=>v-a[i]),v=c.map((q,i)=>q-a[i]);
   const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   const center=a.map((q,i)=>(q+b[i]+c[i])/3);
   assert.ok(n[0]*(center[0]-1.45)+n[1]*(center[1]-2.795)+n[2]*(center[2]+.035)>0);
  }
 }
 assert.equal(head(storefrontVertices([{...p,residential:false}],()=>0)).length,0);
 for(const p of plans.filter(p=>p.residential)){
  const m=storefrontVertices([p],h,dem.grid);
  assert.ok(head(m).length>0);
  assert.equal(head(m).length%42,0);
 }
}


// Actual shared Seattle terrain (including NHD wetness), not a synthetic
// PlaneGeometry fixture. Camera layers must not show a floating overlay.
if(process.argv.includes('--three')){
 const T=await import('three'),{makeTerrain,verifyWorldTerrainCompatibility}=await import('../../systems/terrain.js');
 verifyWorldTerrainCompatibility(world,dem);
 const scene=new T.Scene(),terrain=makeTerrain(T,scene,dem,undefined,world.waterways);
 const ids=new Set(planStorefronts(world).map(p=>p.id));
 terrain.ground.layers.set(4);
 const overlay=mountSurveyedStorefronts(T,scene,world,terrain,dem,ids);
 assert.deepEqual(overlay.ids,storefrontVertices(planStorefronts(world,ids),terrain.height,dem.grid).ids);
 assert.ok(overlay.count>0);
 assert.equal(overlay.mesh.layers.mask,terrain.ground.layers.mask);
 const camera=new T.PerspectiveCamera();
 camera.layers.set(0);
 assert.equal(camera.layers.test(overlay.mesh.layers),false);
 assert.equal(camera.layers.test(terrain.ground.layers),false);
 camera.layers.set(4);
 assert.equal(camera.layers.test(overlay.mesh.layers),true);
 assert.equal(camera.layers.test(terrain.ground.layers),true);
 terrain.ground.layers.set(6);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,ids).count,0);
 assert.equal(overlay.mesh.visible,false);
 terrain.ground.layers.set(4);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,ids).mesh,overlay.mesh);
 assert.equal(overlay.mesh.visible,true);
 overlay.mesh.layers.set(2);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,ids).count,0);
 overlay.mesh.layers.set(4);
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,ids).mesh,overlay.mesh);
 assert.equal(releaseSurveyedStorefronts(scene),true);
 terrain.ground.layers.disableAll();
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,ids).count,0);
 terrain.ground.layers.set(31);
 const high=mountSurveyedStorefronts(T,scene,world,terrain,dem,ids);
 assert.equal(high.count,overlay.count);
 assert.equal(high.mesh.layers.mask,terrain.ground.layers.mask);
 assert.equal(releaseSurveyedStorefronts(scene),true);
}


// Shared DEM uses one visible color-writing material and no material groups.
// Three.js skips an ungrouped mesh when a material array is assigned.
if(process.argv.includes('--three')){
 const T=await import('three'),{makeTerrain,verifyWorldTerrainCompatibility}=await import('../../systems/terrain.js');
 verifyWorldTerrainCompatibility(world,dem);
 const scene=new T.Scene(),terrain=makeTerrain(T,scene,dem,undefined,world.waterways);
 const ids=new Set(planStorefronts(world).map(p=>p.id));
 const ground=terrain.ground,material=ground.material;
 assert.equal(ground.geometry.groups.length,0);
 const overlay=mountSurveyedStorefronts(T,scene,world,terrain,dem,ids);
 assert.ok(overlay.count>0);
 for(const invalid of [[material],[],null]){
  ground.material=invalid;
  assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,ids).count,0);
  assert.equal(overlay.mesh.visible,false);
  ground.material=material;
  assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,ids).mesh,overlay.mesh);
  assert.equal(overlay.mesh.visible,true);
 }
 material.colorWrite=false;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,ids).count,0);
 assert.equal(overlay.mesh.visible,false);
 material.colorWrite=true;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,ids).mesh,overlay.mesh);
 assert.equal(overlay.mesh.visible,true);
 assert.equal(releaseSurveyedStorefronts(scene),true);
 ground.material=[material];
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,ids).count,0);
 ground.material=material;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,ids).count,overlay.count);
 assert.equal(releaseSurveyedStorefronts(scene),true);
}


// A wireframe or fully transparent blended ground no longer supports a
// filled frontage visually. Preserve ordinary opaque and translucent ground.
{
 const cases=[
  [{},true],[{visible:true,colorWrite:true,wireframe:false,transparent:false,opacity:1},true],
  [null,false],[[],false],[{visible:false},false],[{colorWrite:false},false],
  [{wireframe:true},false],[{transparent:true,opacity:0},false],
  [{transparent:true,opacity:.5},true],[{transparent:false,opacity:0},true],
  [{transparent:true,opacity:-.1},false],[{transparent:true,opacity:1},true]
 ];
 for(const [material,expected] of cases)assert.equal(supportsSolidTerrainMaterial(material),expected);
}
if(process.argv.includes('--three')){
 const T=await import('three'),{makeTerrain,verifyWorldTerrainCompatibility}=await import('../../systems/terrain.js');
 verifyWorldTerrainCompatibility(world,dem);
 const scene=new T.Scene(),terrain=makeTerrain(T,scene,dem,undefined,world.waterways);
 const ids=new Set(planStorefronts(world).map(p=>p.id)),material=terrain.ground.material;
 const overlay=mountSurveyedStorefronts(T,scene,world,terrain,dem,ids);
 assert.ok(overlay.count>0);
 const children=scene.children.length;
 material.wireframe=true;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,ids).count,0);
 assert.equal(overlay.mesh.visible,false);
 material.wireframe=false;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,ids).mesh,overlay.mesh);
 assert.equal(overlay.mesh.visible,true);
 material.transparent=true;material.opacity=0;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,ids).count,0);
 assert.equal(overlay.mesh.visible,false);
 material.opacity=.5;
 assert.equal(mountSurveyedStorefronts(T,scene,world,terrain,dem,ids).mesh,overlay.mesh);
 assert.equal(overlay.mesh.visible,true);
 material.opacity=1;material.transparent=false;
 assert.equal(scene.children.length,children);
 assert.equal(releaseSurveyedStorefronts(scene),true);
}

 
// Existing SNU-derived Seattle cloud projection must shade the opaque
// frontage and its supporting building batches from the same live field.
// The older candidate's sky module predates the adapter; keep its fallback.
if(process.argv.includes('--three')){
 const T=await import('three'),sky=await import('../../systems/seattle-sky.js');
 const scene=new T.Scene(),ids=new Set(plans.map(p=>p.id));
 const uniforms={uCloud:{value:new T.Vector4(.5,0,0,.5)},sunDir:{value:new T.Vector3(0,1,0)},uCloudShadowStrength:{value:.4}};
 const plain=addStorefronts(T,new T.Scene(),world,h,dem.grid,ids);
 const lit=addStorefronts(T,scene,world,h,dem.grid,ids,uniforms);
 assert.deepEqual(lit.ids,plain.ids);
 for(const name of ['position','normal','color'])assert.deepEqual(lit.mesh.geometry.getAttribute(name).array,plain.mesh.geometry.getAttribute(name).array);
 assert.deepEqual(lit.mesh.geometry.index.array,plain.mesh.geometry.index.array);
 const compile=mat=>{
  const shader={uniforms:{},vertexShader:'#include <worldpos_vertex>',fragmentShader:'#include <lights_fragment_begin>'};
  mat.onBeforeCompile(shader);
  return shader;
 };
 const supported=typeof sky.bindTerrainCloudShadow==='function';
 for(let i=0;i<3;i++){
  const shader=compile(lit.mesh.material[i]);
  assert.equal(compile(plain.mesh.material[i]).uniforms.uwCloud,undefined);
  if(supported){
   assert.equal(shader.uniforms.uwCloud,uniforms.uCloud);
   assert.equal(shader.uniforms.uwCloudSun,uniforms.sunDir);
   assert.equal(shader.uniforms.uwCloudStrength,uniforms.uCloudShadowStrength);
   assert.ok(shader.vertexShader.includes('uwCloudWorld'));
   assert.ok(shader.fragmentShader.includes('directLight.color *= uwTerrainCloudShade'));
   assert.ok(lit.mesh.material[i].customProgramCacheKey().includes('uw-snu-terrain-cloud-v2'));
  }else assert.equal(shader.uniforms.uwCloud,undefined);
 }
 uniforms.uCloudShadowStrength.value=.1;
 if(supported)assert.equal(compile(lit.mesh.material[0]).uniforms.uwCloudStrength.value,.1);
 const {makeTerrain}=await import('../../systems/terrain.js'),surveyScene=new T.Scene();
 const terrain=makeTerrain(T,surveyScene,dem,undefined,world.waterways);
 const mounted=mountSurveyedStorefronts(T,surveyScene,world,terrain,dem,ids,uniforms);
 assert.ok(mounted.count>0);
 assert.equal(mountSurveyedStorefronts(T,surveyScene,world,terrain,dem,ids,uniforms).mesh,mounted.mesh);
 assert.equal(mountSurveyedStorefronts(T,surveyScene,world,terrain,dem,ids,{...uniforms}).count,0);
 assert.equal(mounted.mesh.visible,false);
 assert.equal(mountSurveyedStorefronts(T,surveyScene,world,terrain,dem,ids,uniforms).mesh,mounted.mesh);
 assert.equal(mounted.mesh.visible,true);
 assert.equal(releaseSurveyedStorefronts(surveyScene),true);
 for(const result of [plain,lit]){result.mesh.geometry.dispose();for(const mat of result.mesh.material)mat.dispose();}
}

// Residential return colors reuse the masonry plinth, including exposed
// ends beside a blocked middle bay. Identify faces geometrically rather
// than by their old retail-only color.
{
 const fixture={id:1,a:[0,0],q:[8,0],n:[0,-1],len:8,center:[4,5],h:8,visibleBays:[0,2]};
 const linear=v=>{const s=v/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;};
 const close=(a,b)=>Math.abs(a-b)<1e-9;
 for(const [shellMaterial,shellTint,rgb] of [
  ['brick',undefined,[0xa7,0x78,0x64]],
  ['concrete',undefined,[0xc5,0xc1,0xba]],
  [undefined,0,[0xb8,0x9c,0x85]]
 ])for(const reversed of [false,true])for(const residential of [false,true]){
  const p={...fixture,shellMaterial,shellTint,residential};
  if(reversed)[p.a,p.q]=[p.q,p.a];
  const mesh=storefrontVertices([p],()=>0);
  const lower=residential?rgb.map(v=>linear(v)*.70):[.25,.22,.20];
  const upper=rgb.map(v=>linear(v)*.70);
  let faces=0,low=0,high=0;
  for(let i=0;i<mesh.positions.length;i+=9){
   const [x,y,z,X,Y,Z,U,V,W]=mesh.positions.slice(i,i+9);
   if(!close(x,X)||!close(x,U)||![z,Z,W].some(v=>close(v,0))||
      ![z,Z,W].some(v=>close(v,-.035))||![y,Y,V].some(v=>close(v,3.15))||
      ![y,Y,V].some(v=>close(v,.12)))continue;
   faces++;
   for(let j=i;j<i+9;j+=3){
    const isTop=close(mesh.positions[j+1],3.15);
    assert.deepEqual(mesh.colors.slice(j,j+3),isTop?upper:lower);
    assert.ok(mesh.materialIndices[0].includes(j/3));
    if(isTop)high++;else low++;
   }
  }
  assert.equal(faces,8);assert.equal(low,12);assert.equal(high,12);
 }
}


// Explicit negative use tags confirm a residential shell, rather than
// mixed-use occupancy. Preserve the separate conservative commercial rule.
{
 const source={origin:[-122.308,47.655],roads:[{id:1,tags:{name:'University Way NE',highway:'residential',sidewalk:'no'},points:[[-20,-10],[40,-10]]}],buildings:[{id:1,points:[[0,0],[12,0],[12,8],[0,8],[0,0]],tags:{}}]};
 const input=tags=>({...source,buildings:[{...source.buildings[0],tags}]});
 const tags={building:'apartments','addr:street':'University Way NE','building:use':'residential'};
 const base=planStorefronts(input(tags));
 assert.equal(base.length,1);
 for(const key of ['shop','amenity','office','craft']){
  const negative=planStorefronts(input({...tags,[key]:'no'}));
  assert.deepEqual(negative,base);
  assert.deepEqual(storefrontVertices(negative,()=>0),storefrontVertices(base,()=>0));
 }
 assert.deepEqual(planStorefronts(input({...tags,shop:'no',amenity:'no',office:'no',craft:'no'})),base);
 for(const extra of [{shop:'convenience'},{amenity:'cafe'},{office:'company'},{craft:'tailor'}])
  assert.deepEqual(planStorefronts(input({...tags,...extra})),[]);
 assert.deepEqual(planStorefronts(input({building:'commercial','addr:street':'University Way NE','building:levels':'1',shop:'no'})),[]);
}

// All residential shell swatches continue onto the sheltered base return.
for(const meta of [{},{shellMaterial:'brick'},{shellMaterial:'concrete'},...Array.from({length:5},(_,shellTint)=>({shellTint}))]){
 for(const orientation of [fixture,reverse]){
  const p={...orientation,...meta,residential:true};
  const mesh=storefrontVertices([p],()=>0);
  const expected=residentialBaseReturn(p);
  assert.ok(baseReturns(mesh,[expected]).length>0);
  assert.equal(baseReturns(mesh).length,0);
 }
}

// Apartment sill sides and piers share the adjacent plinth/fascia tint at
// their boundaries. Keep each generic opaque opening and material group.
{
 const linear=v=>{const s=v/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;};
 const close=(a,b)=>Math.abs(a-b)<1e-8;
 for(const [meta,rgb] of [
  [{},[.37,.31,.27]],
  [{shellMaterial:'brick'},[0xa7,0x78,0x64].map(linear)],
  [{shellMaterial:'concrete'},[0xc5,0xc1,0xba].map(linear)],
  ...[0xb89c85,0xd1c4b1,0x9d8273,0xb7b9b3,0xc7ac8d].map((hex,shellTint)=>[{shellTint},[hex>>16&255,hex>>8&255,hex&255].map(linear)])
 ])for(const flip of [false,true]){
  const p={id:1,a:flip?[2.9,0]:[0,0],q:flip?[0,0]:[2.9,0],n:[0,-1],len:2.9,center:[1.45,5],h:8,residential:true,...meta};
  const mesh=storefrontVertices([p],()=>0);
  let faces=0;
  for(let i=0;i<mesh.positions.length;i+=9){
   const v=[0,3,6].map(j=>mesh.positions.slice(i+j,i+j+3));
   if(!v.every(([,y,z])=>close(z,-.035))||!(v.every(([x])=>x<=.55+1e-8)||v.every(([x])=>x>=2.35-1e-8)))continue;
   const lo=Math.min(...v.map(a=>a[1])),hi=Math.max(...v.map(a=>a[1]));
   const sill=close(lo,1.12)&&close(hi,1.22),pier=close(lo,1.22)&&close(hi,2.83);
   if(!sill&&!pier)continue;
   faces++;
   for(let j=0;j<3;j++){
    const y=v[j][1],shaded=sill?close(y,lo):close(y,hi);
    assert.deepEqual(mesh.colors.slice(i+j*3,i+j*3+3),shaded?rgb.map(v=>v*.88):rgb);
    assert.ok(mesh.materialIndices[0].includes(i/3+j));
   }
  }
  assert.equal(faces,8);
 }
}


// Both panes must have room for side frames, the center mullion and
// glazing-stop insets. Reject narrow synthetic shells without emitting
// inverted glass triangles. Test residential and retail in both windings.
{
 for(const residential of [true,false])for(const reverse of [true,false])for(const width of [.15,.19,.2,.218,.22,.3,2.4]){
  const len=width+.5;
  const plan={id:1,a:reverse?[len,0]:[0,0],q:reverse?[0,0]:[len,0],n:[0,-1],len,center:[len/2,5],h:8,residential};
  const mesh=storefrontVertices([plan],()=>0);
  if(width<.219){
   assert.equal(mesh.positions.length,0);
   assert.equal(mesh.ids.length,0);
  }else{
   assert.ok(mesh.positions.length>0);
   for(let i=0;i<mesh.positions.length;i+=9){
    const [x,y,z,X,Y,Z,U,V,W]=mesh.positions.slice(i,i+9);
    const a=[X-x,Y-y,Z-z],b=[U-x,V-y,W-z];
    assert.ok(Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])>1e-12);
   }
  }
 }
}


 // Residential metal heads and sash rails drain toward the street.
 // Reuse the existing projection profile; preserve attachment and depth.
 {
  const p={id:1,a:[0,0],q:[2.9,0],n:[0,-1],len:2.9,center:[1.45,5],h:8,residential:true};
  for(const plan of [p,{...p,a:p.q,q:p.a}]){
   const m=storefrontVertices([plan],()=>0);
   for(const tint of [.194,.195]){
    const vertices=m.materialIndices[1].filter(i=>m.colors[i*3]===tint).map(i=>m.positions.slice(i*3,i*3+3));
    const top=z=>Math.max(...vertices.filter(v=>Math.abs(v[2]-z)<1e-8).map(v=>v[1]));
    assert.ok(vertices.length>0);
    assert.ok(Math.abs(top(-.035)-top(-.051)-.004)<1e-8);
    assert.ok(Math.abs(top(-.051)-top(-.055)-.004)<1e-8);
    assert.ok(vertices.every(v=>v[2]>=-.055-1e-8&&v[2]<=-.035+1e-8));
   }
  }
 }
