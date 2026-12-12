import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
import {triangleHeight,validateGrid,validateTerrainDataset,osmWaterwayLines,terrainFlowlines} from '../systems/terrain.js';
const g={nx:2,nz:2,x:10,z:-20,dx:4,dz:4,heights:[0,8,12,40]};
validateGrid(g);
for(const [x,z,y] of [[10,-20,0],[14,-20,8],[10,-16,12],[14,-16,40],[11,-19,5],[13,-17,25],[12,-18,10],[100,-20,8],[10,-100,0]])assert.equal(triangleHeight(g,g.heights,x,z),y);
for(const change of [{dx:0},{dz:-4},{x:NaN},{nx:1},{heights:[0,1,2,-9999]}])assert.throws(()=>validateGrid({...g,...change}));
const world=load('data/world.json'),dem=load('data/terrain.json'),grid=dem.grid;
validateGrid(grid);assert.deepEqual(dem.origin,world.origin);assert.deepEqual(dem.bounds,world.bounds);
const [south,west,north,east]=world.bounds,[lon,lat]=world.origin,scale=111320*Math.cos(lat*Math.PI/180);
const near=(a,b)=>assert(Math.abs(a-b)<.3,'Grid extent mismatch: '+a+' vs '+b);
near(grid.x-grid.dx/2,(west-lon)*scale);near(grid.x+(grid.nx-.5)*grid.dx,(east-lon)*scale);
near(grid.z-grid.dz/2,(lat-north)*110574);near(grid.z+(grid.nz-.5)*grid.dz,(lat-south)*110574);
assert.equal(grid.verticalDatum,'NAVD88');
console.log('Terrain triangle orientation, noData rejection and Seattle extent passed:',grid.nx,grid.nz);

// KAIST surface clip regression: a polygon over a non-planar 2x2 Seattle DEM.
// Every emitted triangle remains on one rendered terrain plane.
import {terrainClip,validParcelRing} from '../systems/landcover.js';
// KAIST translated-area guard: reject malformed or collapsed OSM parcels
// before passing them to Three.Shape and the woodland proxy generator.
{
 const ring=[[10,-20],[14,-20],[14,-16],[10,-16],[10,-20]];
 const sparse=ring.slice();delete sparse[1];
 const sparsePoint=ring.slice();sparsePoint[1]=[, -20];
 const bad=[null,[],sparse,sparsePoint,Array(5),
  [[0,0],[1,1],[2,2],[0,0]],[[0,0],[1,0],[1,0],[0,0]],ring.slice(1),
  ring.map((q,i)=>i===1?[NaN,0]:q),ring.map((q,i)=>i===1?[Infinity,0]:q),
  ring.map((q,i)=>i===1?["14",-20]:q)];
 for(const p of bad)assert.equal(validParcelRing(p),false);
 for(let i=0;i<48;i++){
  const x=i*50-1000,z=500-i*17,p=[[x,z],[x+4,z],[x+4,z+2],[x,z+2],[x,z]];
  assert(validParcelRing(p));assert(validParcelRing(p.slice().reverse()));
 }
 console.log('OSM landcover ring guard: 107 synthetic cases passed');
}
const clip=terrainClip([10,-20,14,-16],{parameters:{widthSegments:1,heightSegments:1}});
let pieces=[];clip([[10,-20],[14,-20],[14,-16],[10,-16]],p=>pieces.push(p));
const area=p=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0]},0))/2;
assert.equal(pieces.length,2);assert.equal(pieces.reduce((s,p)=>s+area(p),0),16);
for(const p of pieces){
 const d=p.map(([x,z])=>1-(x-10)/4-(z+20)/4);
 assert(!(d.some(v=>v<-1e-7)&&d.some(v=>v>1e-7)));
 const center=p.reduce((s,q)=>[s[0]+q[0]/p.length,s[1]+q[1]/p.length],[0,0]);
 const expected=p.reduce((s,q)=>s+triangleHeight(g,g.heights,...q)/p.length,0);
 assert(Math.abs(triangleHeight(g,g.heights,...center)-expected)<1e-8);
}
pieces=[];clip([[8,-22],[16,-22],[16,-14],[8,-14]],p=>pieces.push(p));
assert.equal(pieces.reduce((s,p)=>s+area(p),0),16);
console.log('KAIST terrain clipping: diagonal, exact triangle interpolation, and boundary clipping passed');

// Reconciles #99 with current main without replacing newer terrain checks.
for (const ring of [null, [], [[10,-20]], [[10,-20],[14,-16]], [[10,-20],null,[14,-16]], [[10,-20],['14',-20],[14,-16]], [[NaN,-20],[14,-20],[14,-16]], [[Infinity,-20],[14,-20],[14,-16]], Array.from({length:200001},(_,i)=>[20+i%5,20+i%7])]) {
 let faces=0; clip(ring,()=>faces++); assert.equal(faces,0);
}
for (let i=0;i<60;i++) {
 const x=10+(i%10)*.3,z=-20+Math.floor(i/10)*.4,w=.21,h=.22;
 const ring=[[x,z],[x+w,z],[x,z+h]];
 let sum=0;clip(i%2?ring:ring.slice().reverse(),p=>sum+=area(p));
 assert(Math.abs(sum-w*h/2)<1e-8);
}
console.log('Scalar DEM clip bounds: malformed, oversized, winding and area regression passed');

// Runtime rejects wrong datum, shifted grid, malformed hydrography and absent
// lake levels rather than rendering a plausible but geographically wrong scene.
validateTerrainDataset(dem);
const invalidDatasets=[
 {...dem,grid:{...grid,x:grid.x+grid.dx}},
 {...dem,grid:{...grid,z:grid.z-grid.dz}},
 {...dem,grid:{...grid,verticalDatum:'NGVD29'}},
 {...dem,waterLevelDatum:'unknown'},
 {...dem,water:dem.water.map((p,i)=>i?p:{...p,level:null})},
 {...dem,water:dem.water.map((p,i)=>i?p:{...p,outer:p.outer.slice(1)})},
 {...dem,water:dem.water.filter(p=>p.name!=='Lake Union')},
 {...dem,waterways:[{points:[[0,0],[1,NaN]]}]},
 {...dem,waterways:[{points:[[0,0],[1,1]],width:-1}]}
];
for(const invalid of invalidDatasets)assert.throws(()=>validateTerrainDataset(invalid));

// Sparse JS arrays are possible at adapter boundaries even though JSON itself
// cannot encode holes. Reject them and collapsed rings before mesh creation.
const sparse=(arr,i)=>{const copy=arr.slice();delete copy[i];return copy};
const patchWater=fields=>({...dem,water:dem.water.map((w,i)=>i?w:{...w,...fields})});
const firstRing=dem.water[0].outer;
const collapsed=[[0,0],[1,1],[2,2],[0,0]];
const malformed=[
 {...dem,grid:{...grid,heights:sparse(grid.heights,12)}},
 {...dem,origin:sparse(dem.origin,0)},
 {...dem,bounds:sparse(dem.bounds,2)},
 {...dem,water:sparse(dem.water,0)},
 patchWater({outer:sparse(firstRing,1)}),
 patchWater({outer:firstRing.map((p,i)=>i===1?sparse(p,0):p)}),
 patchWater({outer:collapsed}),
 patchWater({holes:Array(1)}),
 patchWater({holes:[collapsed]}),
 {...dem,waterways:Array(1)},
 {...dem,waterways:[{points:[[0,0],,[1,1]]}]},
 {...dem,waterways:[{points:[[0,0],[,1]]}]}
];
for(const invalid of malformed)assert.throws(()=>validateTerrainDataset(invalid));
validateTerrainDataset(patchWater({outer:firstRing.slice().reverse()}));
console.log('Sparse DEM/hydrography rejection and winding-independent ring area: 13 checks passed');

const osmLines=osmWaterwayLines(world.waterways);
// Render only exposed OSM centerlines; preserve source points and inventory.
const tagged=(tunnel,width)=>({tags:{waterway:'stream',tunnel,width},points:[[0,0],[1,1]]});
assert.equal(osmWaterwayLines([tagged('yes'),tagged('culvert'),tagged('building_passage')]).length,0);
assert.equal(osmWaterwayLines([tagged('no','6 ft')])[0].width,1.8288000000000002);
assert.equal(osmWaterwayLines([tagged(undefined,'3 m')])[0].width,3);
assert.equal(osmWaterwayLines([tagged(undefined,'2-3')])[0].width,undefined);
// Optional OSM overlay corruption must not invalidate the independently
// validated DEM/NHD dataset or create imaginary connecting segments.
{
 const good=tagged('no','3 m'),badPoints=[null,[],[[0,0]],[[0,0],,[1,1]],Array(2),[[0,0],[,1]],[[0,0],[1,]],[[0,0],[NaN,1]],[[0,0],[1,Infinity]],[[0,0],['1',1]],[[0,0],[1,2,3]]];
 for(const points of badPoints){
  const lines=osmWaterwayLines([null,{...good,points},good]);
  assert.equal(lines.length,1);
  assert.equal(lines[0].points,good.points);
  const combined=terrainFlowlines(dem,[null,{...good,points},good]);
  assert.equal(combined.length,dem.waterways.length+1);
  assert.equal(combined.at(-1).points,good.points);
 }
 for(const invalid of [null,undefined,{},'bad',42])assert.deepEqual(osmWaterwayLines(invalid),[]);
 const sparse=[good,,good];assert.equal(osmWaterwayLines(sparse).length,2);
 const coincident={...good,points:[[0,0],[0,0]]};
 assert.deepEqual(osmWaterwayLines([coincident]),[]);
 const repeated={...good,points:[[0,0],[0,0],[1,1]]};
 assert.equal(osmWaterwayLines([repeated])[0].points,repeated.points);
 // OSM inventory can cross the map edge; only NHD was clipped at import.
 const outside={...good,points:[[0,0],[(east-lon)*scale+10,0]]};
 assert.equal(terrainFlowlines(dem,[outside]).at(-1).points,outside.points);
 assert.throws(()=>terrainFlowlines({...dem,waterways:[{points:outside.points}]},[good]),/NHD flowline outside/);
 assert.throws(()=>terrainFlowlines({...dem,waterways:undefined},[good]),/Invalid Seattle waterway centerline/);
 console.log('Optional OSM waterway overlay: malformed coordinates isolated from valid DEM/NHD');
}
// Explicit concealed courses are not ground-level ribbons. A negative layer
// or partial cover alone does not establish which parts are underground.
{
 const hidden=[
  {location:'underground'},{location:'underwater'},{waterway:'pressurised'},
  {man_made:'pipeline'},{covered:'yes'},{tunnel:'flooded'},{tunnel:'culvert'},
  {tunnel:'no',location:'underground'},{covered:'no',waterway:'pressurised'}
 ];
 const visible=[
  {},{location:'overground'},{covered:'no'},{covered:'partial'},
  {layer:'-1'},{bridge:'no'},{tunnel:'no'},{layer:'-2',tunnel:'no'},
  {waterway:'ditch',intermittent:'yes'},{waterway:'canal',covered:'partial'}
 ];
 const way=tags=>({tags:{waterway:'stream',...tags},points:[[0,0],[4,1]]});
 const original=JSON.stringify(world.waterways);
 for(const tags of hidden){
  const concealed=way(tags),open=way({});
  const result=osmWaterwayLines([concealed,open]);
  assert.equal(result.length,1);
  assert.equal(result[0].points,open.points);
 }
 for(const tags of visible){
  const open=way(tags),result=osmWaterwayLines([open]);
  assert.equal(result.length,1);
  assert.equal(result[0].points,open.points);
 }
 assert.equal(JSON.stringify(world.waterways),original);
 console.log('Explicit buried, pressurised and fully covered OSM course overlay guards passed');
}
const exposed=world.waterways.filter(w=>{
 if(!Array.isArray(w.points)||w.points.length<2||!w.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||
    !w.points.some(p=>p[0]!==w.points[0][0]||p[1]!==w.points[0][1]))return false;
 const t=w.tags||{};
 return (!t.tunnel||t.tunnel==='no')&&
  !['underground','underwater'].includes(t.location)&&
  t.waterway!=='pressurised'&&t.man_made!=='pipeline'&&t.covered!=='yes';
});
assert.equal(osmLines.length,exposed.length);
for(let i=0;i<exposed.length;i++)assert.equal(osmLines[i].points,exposed[i].points);
assert(!osmLines.some(w=>w.points===world.waterways.find(w=>w.id===328051619)?.points));
assert(!osmLines.some(w=>w.points===world.waterways.find(w=>w.id===410091948)?.points));
console.log('OSM waterway exposure and units: '+osmLines.length+' exposed, '+(world.waterways.length-osmLines.length)+' underground overlays excluded');
const combined=terrainFlowlines(dem,world.waterways);
assert.deepEqual(combined,[...dem.waterways,...osmLines]);
for(let i=0;i<dem.waterways.length;i++)assert.equal(combined[i],dem.waterways[i]);
console.log('Runtime terrain/hydrography validation: 9 negative cases and independent NHD / optional OSM composition passed');


import {appendStreetTriangles} from '../systems/streets.js';
const street={position:[],uv:[],index:[]};
const streetOffset=.055;
const streetHeight=(x,z)=>triangleHeight(g,g.heights,x,z);
appendStreetTriangles(street,[[10,-20],[14,-20],[14,-16],[10,-16]],streetHeight,streetOffset,clip);
assert.equal(street.index.length,6);
assert.equal(street.uv.length,street.position.length/3*2);
for(let i=0;i<street.index.length;i+=3){
 const [a,b,c]=street.index.slice(i,i+3).map(n=>street.position.slice(n*3,n*3+3));
 const cross=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
 assert(cross<0,'Street triangle must face up');
 const center=[(a[0]+b[0]+c[0])/3,(a[2]+b[2]+c[2])/3];
 assert(Math.abs((a[1]+b[1]+c[1])/3-streetHeight(...center)-streetOffset)<1e-8);
}
const reversed={position:[],uv:[],index:[]};
appendStreetTriangles(reversed,[[10,-20],[10,-16],[14,-16],[14,-20]],streetHeight,streetOffset,clip);
assert.equal(reversed.index.length,6);
const outside={position:[],uv:[],index:[]};
appendStreetTriangles(outside,[[0,0],[1,0],[1,1],[0,1]],streetHeight,streetOffset,clip);
assert.equal(outside.index.length,0);
console.log('DEM road ribbon: upward winding, exact triangle heights and out-of-grid clipping passed');


// Actual flowline renderer reuses the same terrain triangles as roads and lawns.
import {appendFlowlineSurface} from '../systems/terrain.js';
const ribbon={position:[],uv:[],index:[]};
const flowHeight=(x,z)=>triangleHeight(g,g.heights,x,z)+.14;
appendFlowlineSurface(ribbon,[[8,-18],[8,-18],[16,-18]],1,flowHeight,clip);
assert(ribbon.index.length>0);
let ribbonArea=0;
for(let i=0;i<ribbon.index.length;i+=3){
 const [a,b,c]=ribbon.index.slice(i,i+3).map(n=>ribbon.position.slice(n*3,n*3+3));
 const cross=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
 assert(cross<0,'Flowline triangle must face up');
 ribbonArea-=cross/2;
 for(const v of [a,b,c])assert(v[0]>=10-1e-7&&v[0]<=14+1e-7&&v[2]>=-20-1e-7&&v[2]<=-16+1e-7);
 const center=[(a[0]+b[0]+c[0])/3,(a[2]+b[2]+c[2])/3];
 assert(Math.abs((a[1]+b[1]+c[1])/3-flowHeight(...center))<1e-8);
}
assert(Math.abs(ribbonArea-4)<1e-7,'Clipped ribbon retains its cartographic width');
const emptyRibbon={position:[],uv:[],index:[]};
appendFlowlineSurface(emptyRibbon,[[10,-18],[10,-18]],1,flowHeight,clip);
assert.equal(emptyRibbon.index.length,0);
appendFlowlineSurface(emptyRibbon,[[0,0],[1,1]],1,flowHeight,clip);
assert.equal(emptyRibbon.index.length,0);
const lakeRibbon={position:[],uv:[],index:[]};
appendFlowlineSurface(lakeRibbon,[[10,-18],[14,-18]],1,()=>5.08,clip);
assert(lakeRibbon.index.length>0);
for(let i=1;i<lakeRibbon.position.length;i+=3)assert.equal(lakeRibbon.position[i],5.08);
console.log('Flowline ribbon: DEM triangles, winding, clipping, duplicate nodes and constant lake level passed');

// Direct donor aggregate/repair algorithm, baked for the existing opaque UW material.
import {roadGrain} from '../systems/streets.js';
const grain=roadGrain(),repeat=roadGrain();
assert.equal(grain.size,256);
assert.equal(grain.bytes.length,256*256*4);
assert.deepEqual(grain.bytes,repeat.bytes);
let minGray=255,maxGray=0,meanGray=0;
for(let i=0;i<grain.bytes.length;i+=4){
 const [r,g,b,a]=grain.bytes.subarray(i,i+4);
 assert(r===g&&g===b&&a===255,'Road grain must be opaque grayscale');
 minGray=Math.min(minGray,r);maxGray=Math.max(maxGray,r);meanGray+=r;
}
assert(minGray<60&&maxGray>200,'Aggregate and repair variation missing');
assert(Math.abs(meanGray/(grain.size**2)-125.65083312988281)<1e-8,'Pinned deterministic donor grain changed');
console.log('KAIST road grain: 256x256, deterministic opaque aggregate and repaired crack variation passed');


// SNU solar algorithm, adapted to Seattle and a fixed Pacific game clock.
import {sunAt,gameDate,clockParts} from '../systems/seattle-sky.js';
for(const day of [1,80,172,266,355,366])for(const hour of [0,6,12,18,23.99]){
 const s=sunAt(day,hour);assert(Math.abs(Math.hypot(s.x,s.y,s.z)-1)<1e-12);
}
assert(sunAt(80,6).x>.9&&sunAt(80,18).x<-.9,'Sun must rise east and set west');
assert(sunAt(172,12).el>sunAt(355,12).el,'Seattle seasonal solar elevation');
assert(sunAt(80,12).z>0&&sunAt(80,0).y<0,'South at noon, below horizon at midnight');
assert.equal(clockParts(gameDate(new Date('2026-12-02T05:00:00Z'))).day,'2026-12-01');
assert.equal(clockParts(Date.UTC(2028,11,31,23,59)).doy,366);
assert.equal(clockParts(Date.UTC(2026,11,31,23,59)+60000).day,'2027-01-01');
console.log('SNU Seattle solar direction, seasonal altitude and Pacific game clock passed');


// Keep GLSL's smoothstep edge order defined on all WebGL implementations.
// SNU's descending star and lunar limb masks are equivalent to complements
// of ascending Hermite curves; the shader must not rely on undefined GLSL.
const skySource=readFileSync(new URL('../systems/seattle-sky.js',import.meta.url),'utf8');
assert(skySource.includes('(1.0-smoothstep(0.0,0.28,dd))'));
assert(skySource.includes('(1.0-smoothstep(0.86,1.0,rr))'));
const constantSteps=[...skySource.matchAll(/smoothstep\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,/g)];
assert(constantSteps.length>=8);
for(const m of constantSteps)assert(Number(m[1])<Number(m[2]),'Undefined GLSL smoothstep edge order: '+m[0]);
console.log('SNU night sky: star and moon masks use defined ascending smoothstep edges');

// SNU lunar approximation uses an absolute epoch and fixed Seattle PST, not the donor calendar.
import {moonAt} from '../systems/seattle-sky.js';
for(const year of [2024,2026,2028])for(const month of [0,3,6,9])for(const hour of [0,6,12,18]){
 const m=moonAt(Date.UTC(year,month,15,hour));
 assert(Math.abs(Math.hypot(m.x,m.y,m.z)-1)<1e-12);
 assert(Math.abs(Math.sin(m.el)-m.y)<1e-12);
}
const lunarDot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
// Broad phase checks, not a precision eclipse or rise/set prediction.
assert(lunarDot(moonAt(Date.UTC(2024,3,8,10,17)),sunAt(99,10+17/60))>.98);
assert(lunarDot(moonAt(Date.UTC(2024,2,24,23)),sunAt(84,23))<-.98);
console.log('SNU lunar ephemeris: unit vectors, altitude and broad phase checks passed');

// Phase uses the same sun/moon direction vectors as the donor disk shader.
import {moonIllumination} from '../systems/seattle-sky.js';
const unitX={x:1,y:0,z:0};
assert.equal(moonIllumination(unitX,unitX),0);
assert.equal(moonIllumination(unitX,{x:-1,y:0,z:0}),1);
assert.equal(moonIllumination(unitX,{x:0,y:1,z:0}),.5);
assert.equal(moonIllumination(unitX,{x:1+1e-12,y:0,z:0}),0);
assert.equal(moonIllumination(unitX,{x:-1-1e-12,y:0,z:0}),1);
assert(moonIllumination(sunAt(99,10+17/60),moonAt(Date.UTC(2024,3,8,10,17)))<.01);
assert(moonIllumination(sunAt(84,23),moonAt(Date.UTC(2024,2,24,23)))>.99);
assert(skySource.includes('uMoonHalo*uMoonPhase'));
console.log('SNU lunar lighting phase: new/full/quarter, clamp and shader uniform checks passed');


// SNU weather profile: stable daily cover, rain-biased cloud thickness/drift
// and compact Seattle visibility, without implying a live weather forecast.
import {weatherProfile} from '../systems/seattle-sky.js';
const clear=weatherProfile(80),overcast=weatherProfile(80,.65),heavy=weatherProfile(80,1);
assert.deepEqual(clear,weatherProfile(80));
assert.notEqual(clear.cover,weatherProfile(81).cover);
assert.equal(clear.fogNear,250);assert.equal(clear.fogFar,1600);
assert.equal(heavy.fogNear,90);assert.equal(heavy.fogFar,650);
assert.equal(heavy.cover,.97);
assert.deepEqual(weatherProfile(80,-1),clear);assert.deepEqual(weatherProfile(80,2),heavy);
for(let day=1;day<=366;day++){
 const a=weatherProfile(day),b=weatherProfile(day,.65);
 assert(a.cover>=.18&&a.cover<.58);
 assert(b.cover>a.cover&&b.thickness>a.thickness);
 assert(b.driftX>a.driftX&&b.driftZ>a.driftZ);
 assert(b.fogNear<a.fogNear&&b.fogFar<a.fogFar&&b.fogFar>b.fogNear);
}
console.log('SNU simulated weather: deterministic daily cover, cloud drift and visibility limits passed');


 // SNU continuous cloud drift: real sky adapter, synthetic renderer objects.
 // This tests shader uniforms, not WebGL pixels.
 import {createSeattleSky} from '../systems/seattle-sky.js';
 function cloudDriftRegression(createSeattleSky,assert){
  let checks=0;
  const check=(ok,label)=>{assert(ok,label);checks++};
  class Color{
   constructor(v=0){this.v=v}
   set(v){this.v=v;return this}
   copy(c){this.v=c.v;return this}
   lerp(){return this} multiplyScalar(){return this} add(){return this}
  }
  class Vector{
   constructor(x=0,y=0,z=0,w=0){this.set(x,y,z,w)}
   set(x,y,z,w=0){Object.assign(this,{x,y,z,w});return this}
   copy(v){return this.set(v.x,v.y,v.z,v.w)}
   // Match Three.js Vector3's chainable API used by the SNU sun/moon light floor.
   multiplyScalar(s){this.x*=s;this.y*=s;this.z*=s;return this}
   normalize(){return this.multiplyScalar(1/(Math.hypot(this.x,this.y,this.z)||1))}
  }
  class Mesh{constructor(g,m){this.geometry=g;this.material=m;this.position=new Vector()}}
  class Material{constructor(o){Object.assign(this,o)}}
  const T={Color,Vector3:Vector,Vector4:Vector,Mesh,ShaderMaterial:Material,SphereGeometry:class{}};
  const scene=()=>({fog:{color:new Color()},add(){}});
  const light=()=>({color:new Color(),groundColor:new Color(),position:new Vector()});
  const cam={position:new Vector(1,2,3)},s=scene(),sun=light();
  const sky=createSeattleSky(T,s,cam,sun,light(),{now:new Date('2026-12-04T00:00:00Z')});
  const u=sky.uniforms.uCloud.value,near=(a,b)=>Math.abs(a-b)<1e-10;
  for(let i=0;i<100;i++)sky.update(.1);
  check(near(u.y,.04)&&near(u.z,.025),'clear wind rate');
  const a=[u.y,u.z];sky.setOvercast(true);
  check(near(u.y,a[0])&&near(u.z,a[1]),'no cloud jump entering rain');
  check(s.fog.near<250&&s.fog.far<1600,'rain fog still updates');
  sky.update(.5);
  check(near(u.y,a[0]+.5*.004*2.3)&&near(u.z,a[1]+.5*.0025*2.3),'rain wind integrated');
  const b=[u.y,u.z];sky.setOvercast(false);
  check(near(u.y,b[0])&&near(u.z,b[1]),'no cloud jump leaving rain');
  sky.update(0);sky.update(NaN);sky.update(-1);
  check(near(u.y,b[0])&&near(u.z,b[1]),'pause and invalid delta preserve cloud phase');
  sky.update(.25);
  check(near(u.y,b[0]+.001)&&near(u.z,b[1]+.000625),'clear wind resumes continuously');
  const review=createSeattleSky(T,scene(),cam,light(),light(),{review:true});
  review.update(10);review.setOvercast(true);review.update(10);
  check(review.uniforms.uCloud.value.y===0&&review.uniforms.uCloud.value.z===0,'deterministic review cloud phase');
  // Exercise the actual adapter over a full winter day, including the lunar branch.
  let lunar=0,solar=0;
  for(let hour=0;hour<24;hour++){
   sky.update(150);
   const S=sky.uniforms.sunDir.value,M=sky.uniforms.uMoonDir.value;
   const useMoon=S.y<Math.sin(-3.5*Math.PI/180)&&M.y>Math.sin(-Math.PI/180);
   const d=useMoon?M:S,y=Math.max(d.y,useMoon?.08:.05),scale=400/Math.hypot(d.x,y,d.z);
   check(near(sun.position.x,d.x*scale)&&near(sun.position.y,y*scale)&&near(sun.position.z,d.z*scale),'SNU normalized light floor');
   const phase=moonIllumination(S,M);
   check(near(sky.uniforms.uMoonPhase.value,phase)&&phase>=0&&phase<=1,'live lunar phase uniform');
   if(useMoon){
    const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
    const mdeg=Math.asin(M.y)*180/Math.PI,deg=Math.asin(S.y)*180/Math.PI;
    check(near(sun.intensity,.35*smooth(-1,8,mdeg)*smooth(-3.5,-9,deg)*phase),'phase-scaled moonlight');
   }

   if(useMoon)lunar++;else solar++;
  }
  check(lunar>0&&solar>0,'winter fixture covers both solar and lunar light');
  return checks;
 }
 console.log('SNU continuous Seattle cloud drift: '+cloudDriftRegression(createSeattleSky,assert)+' checks passed');

// SNU precipitation particle buffers and frame-delta handling.
import {createSeattleRain} from '../systems/seattle-rain.js';
function rainRegression(createSeattleRain,assert){
  class Attr{constructor(array,size){this.array=array;this.count=array.length/size;this.needsUpdate=false;}getY(i){return this.array[i*3+1]}setX(i,v){this.array[i*3]=v}setY(i,v){this.array[i*3+1]=v}setZ(i,v){this.array[i*3+2]=v}}
  class Geometry{constructor(){this.attributes={}}setAttribute(k,v){this.attributes[k]=v}}
  class Material{constructor(options){Object.assign(this,options)}}
  class Lines{constructor(geometry,material){this.geometry=geometry;this.material=material;this.position={set:(x,y,z)=>{this.anchor=[x,y,z]}}}}
  const T={BufferGeometry:Geometry,BufferAttribute:Attr,LineSegments:Lines,LineBasicMaterial:Material};
  const scene={add(m){this.mesh=m}};
  for(const mobile of [false,true]){
    const {mesh,update}=createSeattleRain(T,scene,{mobile,random:()=>.5});
    const a=mesh.geometry.attributes.position,cam={x:12,y:60,z:-4};
    assert(a.count===(mobile?1400:3200),"particle budget");
    assert(scene.mesh===mesh&&!mesh.visible&&!mesh.material.depthWrite,"clear default");
    update(0,.65,cam,()=>20);
    assert(mesh.visible&&Math.abs(mesh.material.opacity-.39)<1e-12,"rain opacity");
    assert(mesh.anchor.join(",")==="12,48,-4","camera-aligned elevated anchor");
    const before=a.getY(0);update(1,.65,cam,()=>20);
    assert(Math.abs(a.getY(0)-(before-1.9))<1e-5,"real delta clamp");
    assert(Math.abs(a.getY(1)-a.getY(0)-1.1)<1e-5&&a.needsUpdate,"donor streak shape and GPU update");
    a.setY(0,-3.9);update(.05,.65,cam,()=>20);
    assert(a.getY(0)===28&&Math.abs(a.getY(1)-29.1)<1e-5,"donor drop recycling");
    const frozen=a.getY(0);update(0,.65,{x:0,y:25,z:0},()=>20);
    assert(a.getY(0)===frozen&&mesh.anchor[1]===20,"paused particles and terrain anchor");
    update(.05,0,cam,()=>20);assert(!mesh.visible&&a.getY(0)===frozen,"clear weather hidden");
  }
}
rainRegression(createSeattleRain,assert);
console.log('SNU Seattle rain: desktop/mobile budgets, motion, recycling, pause and terrain anchor passed');

import {createStreetWetness} from '../systems/street-wetness.js';
function wetRegression(createStreetWetness,assert){
 let n=0;const check=(b)=>{assert(b,"wetness assertion "+(n+1));n++};const near=(a,b)=>Math.abs(a-b)<1e-9;
 class Color{constructor(v){this.v=v}clone(){return new Color(this.v)}copy(c){this.v=c.v;return this}multiplyScalar(s){this.v*=s;return this}toArray(){return [this.v,this.v,this.v]}}
 const c=createStreetWetness(),mat=()=>({color:new Color(.8),roughness:.95});
 const a=mat(),b=mat(),w=mat(),l=mat(),p=mat();
 for(const [k,m] of [['asphalt',a],['asphalt',b],['walk',w],['yellow',l],['path',p]])c.register(k,m);
 check(c.stats().materials.length===4);
 c.update(.4,.65);check(near(c.stats().wet,.04));
 c.update(9.6,.65);check(near(c.stats().wet,1));
 check(near(a.roughness,.35)&&near(b.roughness,.35));check(near(w.roughness,.5));check(near(l.roughness,.95));check(near(p.roughness,.95));
 check(near(a.color.v,.8*.62)&&near(w.color.v,.8*.7)&&near(l.color.v,.8*.85));
 const frozen=c.stats().wet;c.update(0,0);check(c.stats().wet===frozen);
 c.update(.4,0);check(near(c.stats().wet,.996));
 c.update(100,0);check(c.stats().wet===0);check(near(a.roughness,.95)&&near(a.color.v,.8));
 c.update(1,0);check(c.stats().wet===0);
 c.update(NaN,1);check(c.stats().wet===0);
 c.update(20,.2);check(near(c.stats().wet,.6));
 return n;
}
console.log('SNU street wetness assertions passed:',wetRegression(createStreetWetness,assert));

 // UW splits the donor paved surface into several OSM material batches.
 function pavedWetRegression(createStreetWetness,assert){
  let count=0;const check=(v,m)=>{assert(v,m);count++};
  const near=(a,b)=>Math.abs(a-b)<1e-9;
  class Color{constructor(v){this.v=v}clone(){return new Color(this.v)}copy(c){this.v=c.v;return this}multiplyScalar(s){this.v*=s;return this}toArray(){return [this.v,this.v,this.v]}}
  const c=createStreetWetness(),paved=['concrete','brick','pavers','curb'];
  const mats=paved.map((kind,i)=>({kind,material:{color:new Color(.55+i*.1),roughness:.95-i*.02}}));
  for(const {kind,material} of mats)c.register(kind,material);
  check(c.stats().materials.length===paved.length,'all paved batches registered');
  c.update(5,.65);
  check(near(c.stats().wet,.5),'half wet');
  for(const [i,{material:m}] of mats.entries()){
   check(near(m.color.v,(.55+i*.1)*.85),'half wet color');
   check(near(m.roughness,.95-i*.02-.225),'half wet roughness');
  }
  c.update(5,.65);
  for(const [i,{material:m}] of mats.entries()){
   check(near(m.color.v,(.55+i*.1)*.7),'soaked color');
   check(near(m.roughness,.95-i*.02-.45),'soaked roughness');
  }
  c.update(101,0);
  for(const [i,{material:m}] of mats.entries()){
   check(near(m.color.v,.55+i*.1),'restored color');
   check(near(m.roughness,.95-i*.02),'restored roughness');
  }
  return count;
 }
 console.log('SNU paved street rain assertions passed:',pavedWetRegression(createStreetWetness,assert));

function jointWetRegression(createStreetWetness,assert){
 let count=0;const check=(v,m)=>{assert(v,m);count++};
 const near=(a,b)=>Math.abs(a-b)<1e-9;
 class Color{constructor(v){this.v=v}clone(){return new Color(this.v)}copy(c){this.v=c.v;return this}multiplyScalar(s){this.v*=s;return this}toArray(){return [this.v,this.v,this.v]}}
 const c=createStreetWetness(),mat=v=>({color:new Color(v),roughness:.95});
 const slab=mat(.7),joint=mat(.5);c.register('concrete',slab);c.register('joint',joint);
 check(c.stats().materials.length===2,'concrete joints registered');
 for(const [dt,rain,expected] of [[5,.65,.5],[5,.65,1],[50,0,.5],[51,0,0]]){
  c.update(dt,rain);check(near(c.stats().wet,expected),'wet amount');
  check(near(joint.color.v/slab.color.v,.5/.7),'joint/slab contrast preserved');
  check(near(joint.roughness,.95-.45*expected),'joint roughness');
 }
 c.update(5,.65);c.register('joint',joint);check(c.stats().materials.length===2,'shared material only registered once');
 check(near(joint.color.v,.5*.85),'duplicate registration does not darken twice');
 const late=mat(.4);c.register('joint',late);check(near(late.color.v,.4*.85),'late material inherits rain');
 c.update(101,0);check(near(joint.color.v,.5)&&near(late.color.v,.4),'dry baselines restored');
 c.register('constructor',mat(.2));check(c.stats().materials.length===3,'unsupported surface ignored');
 return count;
}
console.log('SNU wet concrete joint assertions passed:',jointWetRegression(createStreetWetness,assert));




import {createSeattleSnow} from '../systems/seattle-snow.js';
function snowRegression(createSeattleSnow,assert){
 let count=0;const check=(v,m)=>{assert(v,m);count++};
 class Geometry{constructor(){this.attributes={}}setAttribute(k,v){this.attributes[k]=v}}
 class Attr{constructor(array,size){this.array=array;this.count=array.length/size;this.needsUpdate=false}}
 class Material{constructor(o){Object.assign(this,o)}}
 class Points{constructor(geometry,material){this.geometry=geometry;this.material=material;this.position={set:(...v)=>{this.anchor=v}}}}
 const T={BufferGeometry:Geometry,BufferAttribute:Attr,Points,PointsMaterial:Material,CanvasTexture:class{}};
 const canvasFactory=()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})});
 for(const mobile of [false,true]){
  const scene={add(m){this.mesh=m}}, {mesh,update}=createSeattleSnow(T,scene,{mobile,random:()=>.5,canvasFactory});
  const a=mesh.geometry.attributes.position,cam={x:12,y:60,z:-4};
  check(a.count===(mobile?700:1500),"snow budget");check(scene.mesh===mesh&&!mesh.visible&&!mesh.material.depthWrite,"hidden default");
  update(0,.65,cam,()=>20);check(mesh.visible&&Math.abs(mesh.material.opacity-.78)<1e-9,"opacity");check(mesh.anchor.join(",")==="12,48,-4","elevated anchor");
  const y=a.array[1];update(1,.65,cam,()=>20,.2,.1);check(Math.abs(a.array[1]-(y-.05*(1.1+.5*Math.sin(Math.fround(3.14)))))<1e-5,"donor fall rate and delta clamp");check(a.needsUpdate,"GPU update");
  a.array[1]=-3.99;update(.05,.65,cam,()=>20);check(a.array[1]===29.5,"recycling");
  a.array[0]=40.01;update(.05,.65,cam,()=>20,1,0);check(a.array[0]<0&&a.array[0]>=-40,"horizontal wrap");
  const frozen=a.array.slice(0,3);update(0,.65,{x:0,y:25,z:0},()=>20);check(frozen.every((v,i)=>v===a.array[i])&&mesh.anchor[1]===20,"pause and floor");
  update(.05,0,cam,()=>20);check(!mesh.visible&&frozen.every((v,i)=>v===a.array[i]),"clear weather");
 }return count;
}
console.log('SNU snow assertions passed:',snowRegression(createSeattleSnow,assert));

import {createBridgeDecks,advanceBridgeWalk} from '../systems/bridge-decks.js';

function bridgeRegression(createBridgeDecks,advanceBridgeWalk,triangleHeight,world,dem,assert){
 let n=0;const check=(v,msg)=>{assert(v,msg);n++};
 const grid=dem.grid,h=(x,z)=>triangleHeight(grid,grid.heights,x,z),decks=createBridgeDecks(world.roads,h);
 check(decks.size===3,'three exact OSM span IDs');
 for(const id of ['4921383','160546651','4704942']){
  const d=decks.get(id);check(!!d,'known OSM span '+id);
  const point=(s,off=0)=>{const a=d.first,b=d.last,dx=(b[0]-a[0])/d.length,dz=(b[1]-a[1])/d.length;return [a[0]+dx*s-dz*off,a[1]+dz*s+dx*off]};
  const near=(a,b)=>Math.abs(a-b)<1e-6,mid=point(d.length/2);
  check(near(d.deck(...d.first),h(...d.first))&&near(d.deck(...d.last),h(...d.last)),'endpoints share DEM');
  check(near(d.deck(...mid),(d.start+d.end)/2)&&near(d.deck(...point(d.length/2,.4)),d.deck(...mid)),'linear deck and common rail elevation');
  check(near(d.deck(...point(-3)),d.start)&&near(d.deck(...point(d.length+3)),d.end),'projection clamped');
  const below=advanceBridgeWalk(decks,null,point(d.length/2,.2),mid,h);
  check(below.id===null&&near(below.y,h(...mid)),'underpass never snaps up');
  const on=advanceBridgeWalk(decks,null,d.first,point(.3),h);
  check(on.id===id&&!on.blocked,'enter at landing');
  const continued=advanceBridgeWalk(decks,id,point(.3),mid,h);
  check(continued.id===id&&near(continued.y,d.deck(...mid)+.062),'shared deck walking surface');
  const side=advanceBridgeWalk(decks,id,mid,point(d.length/2,d.width),h);
  check(side.blocked&&side.id===id,'rail side exit blocked');
  const exit=advanceBridgeWalk(decks,id,point(d.length-.2),point(d.length+.2),h);
  check(exit.id===null&&!exit.blocked&&near(exit.y,h(...point(d.length+.2))),'return to ground at landing');
  const reverse=advanceBridgeWalk(decks,null,d.last,point(d.length-.3),h);
  check(reverse.id===id,'reverse landing entry');
  const r=world.roads.find(r=>String(r.id)===id);
  check(createBridgeDecks([{...r,tags:{...r.tags,access:'private'}}],h).size===0,'private span rejected');
 }
 check(createBridgeDecks([{id:999,tags:{bridge:'yes',highway:'footway',layer:'1'},points:[[0,0],[10,0]]}],()=>0).size===0,'unreviewed bridge unchanged');
 return n;
}

console.log('KAIST endpoint deck and landing assertions passed:',bridgeRegression(createBridgeDecks,advanceBridgeWalk,triangleHeight,world,dem,assert));

import {vehicleGroundPose,placeVehicleOnGround} from '../systems/vehicles.js';
function vehiclePoseRegression(vehicleGroundPose,placeVehicleOnGround,assert){
  let n=0;const check=(v,msg)=>{assert(v,msg);n++};
  const spec={width:1.84,length:4.55},close=(a,b)=>Math.abs(a-b)<1e-9;
  for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2,.63]){
    const flat=vehicleGroundPose(10,-5,yaw,spec,()=>12);
    check(close(flat.y,12.035)&&close(flat.pitch,0)&&close(flat.roll,0),'flat axle pose');
    const slope=(x,z)=>20+.12*x-.18*z;
    const p=vehicleGroundPose(10,-5,yaw,spec,slope);
    check(close(p.y,slope(10,-5)+.035),'axle mean on planar DEM');
    check(close(Math.tan(p.pitch),-.12*Math.sin(yaw)+.18*Math.cos(yaw)),'forward slope for negative-Z model');
    check(close(Math.tan(p.roll),.12*Math.cos(yaw)+.18*Math.sin(yaw)),'cross slope for negative-Z model');
    check(p.x===10&&p.z===-5,'no horizontal movement from grounding');
    const mesh={userData:{spec},position:{set(...a){this.args=a}},rotation:{set(...a){this.args=a}}};
    placeVehicleOnGround(mesh,10,-5,yaw,slope);
    check(mesh.position.args.every((v,i)=>close(v,[10,p.y,-5][i])),'mesh position uses axle pose');
    check(mesh.rotation.args[0]===p.pitch&&mesh.rotation.args[1]===yaw&&mesh.rotation.args[2]===p.roll&&mesh.rotation.args[3]==='YXZ','mesh orientation preserves yaw and rotation order');
  }
  return n;
}
console.log('KAIST four-wheel ground pose assertions passed:',vehiclePoseRegression(vehicleGroundPose,placeVehicleOnGround,assert));

{
 // Exact KAIST emitFace port: no degenerate faces on Seattle DEM grid seams.
 const seamClip=terrainClip([10,-20,18,-12],{parameters:{widthSegments:2,heightSegments:2}});
 const twice=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const cases=[
  {ring:[[10,-20],[12,-20],[14,-20],[14,-20],[14,-16],[10,-16],[10,-20]],area:16},
  {ring:[[10,-20],[14,-20],[18,-20],[18,-12],[10,-12]],area:64},
  {ring:[[14,-20],[14,-16],[14,-12]],area:0},
  {ring:[[10,-20],[12,-18],[14,-16]],area:0},
  {ring:[[8,-22],[14,-22],[14,-16],[8,-16]],area:16},
  {ring:[[10,-20],[10,-16],[14,-16],[14,-20],[10,-20]],area:16}
 ];
 for(const {ring,area} of cases){
  const before=JSON.stringify(ring),faces=[];seamClip(ring,p=>faces.push(p));
  assert.equal(JSON.stringify(ring),before,'Source coordinates must remain unchanged');
  let total=0;
  for(const face of faces){
   assert(face.length>=3);
   for(let i=0;i<face.length;i++)assert(Math.hypot(face[i][0]-face[(i+1)%face.length][0],face[i][1]-face[(i+1)%face.length][1])>1e-9);
   for(let i=1;i+1<face.length;i++){
    const a=twice(face[0],face[i],face[i+1]);assert(Math.abs(a)>1e-10,'Degenerate fan triangle');total+=Math.abs(a)/2;
   }
  }
  assert(Math.abs(total-area)<1e-8,`Expected ${area}, got ${total}`);
  if(area===0)assert.equal(faces.length,0);
 }
 console.log('KAIST surface face cleanup: 6 grid seam, duplicate, winding and area cases passed');
}

 // SNU broad-phase grid must retain the exact previous NHD ring/hole and
 // first-overlapping-polygon behavior, including negative cell boundaries.
 {
  const {makeWaterLookup}=await import('../systems/terrain.js');
  const bounds=p=>({...p,minX:Math.min(...p.outer.map(q=>q[0])),maxX:Math.max(...p.outer.map(q=>q[0])),minZ:Math.min(...p.outer.map(q=>q[1])),maxZ:Math.max(...p.outer.map(q=>q[1]))});
  const ring=(x,z,p)=>{let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!=(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes}return yes};
  const linear=(ps,x,z)=>ps.find(p=>x>=p.minX&&x<=p.maxX&&z>=p.minZ&&z<=p.maxZ&&ring(x,z,p.outer)&&!p.holes.some(h=>ring(x,z,h)));
  const rectangle=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d],[a,b]];
  const synthetic=[{name:'first',level:5.1,outer:rectangle(-256,-128,128,256),holes:[rectangle(-128,0,0,128)]},{name:'second',level:4.9,outer:rectangle(-128,-128,256,256),holes:[]}].map(bounds);
  // Multiple disjoint holes, including a non-rectangular hole. Lookup
  // must keep first-match semantics and the existing ray-crossing boundary convention.
  const multi=bounds({name:'multi-hole',level:5,outer:rectangle(-256,-256,256,256),holes:[rectangle(-200,-200,-50,-50),rectangle(20,-160,160,-20),[[30,30],[200,30],[100,200],[30,30]]]});
  const cases=[synthetic,[multi,...synthetic],[multi,...synthetic,bounds({name:'wide fallback',level:5,outer:rectangle(-100000,-100000,100000,100000),holes:[rectangle(300,300,400,400)]})],dem.water.map(bounds)];
  let checks=0;
  for(const ps of cases){
   const indexed=makeWaterLookup(ps);
   for(let x=-256;x<=256;x+=16)for(let z=-256;z<=256;z+=16){assert.equal(indexed(x,z),linear(ps,x,z));checks++;}
  }
  for(const ps of cases){
   const indexed=makeWaterLookup(ps);
   for(const p of ps)for(const h of p.holes)for(const [x,z] of h){
    for(const [dx,dz] of [[0,0],[-.001,0],[.001,0],[0,-.001],[0,.001]]){
     assert.equal(indexed(x+dx,z+dz),linear(ps,x+dx,z+dz));checks++;
    }
   }
  }
  const actual=cases.at(-1),indexed=makeWaterLookup(actual);
  for(let j=0;j<grid.nz;j+=7)for(let i=0;i<grid.nx;i+=7){
   const x=grid.x+i*grid.dx,z=grid.z+j*grid.dz;assert.equal(indexed(x,z),linear(actual,x,z));checks++;
  }
  for(const p of actual)for(const [x,z] of p.outer){assert.equal(indexed(x,z),linear(actual,x,z));checks++;}
  console.log('SNU water polygon broad phase: '+checks+' exact reference comparisons on synthetic and real Seattle DEM positions passed');
 }

// KAIST single-pass bounds: preserve original geometry and handle large rings.
{
 const {waterBounds}=await import('../systems/terrain.js');
 for(const p of dem.water){
  const b=waterBounds(p);
  assert.deepEqual([b.minX,b.maxX,b.minZ,b.maxZ],[Math.min(...p.outer.map(q=>q[0])),Math.max(...p.outer.map(q=>q[0])),Math.min(...p.outer.map(q=>q[1])),Math.max(...p.outer.map(q=>q[1]))]);
  assert.equal(b.outer,p.outer);assert.equal(b.holes,p.holes);assert.equal(b.level,p.level);
 }
 const outer=Array.from({length:200001},(_,i)=>[i-100000,100000-i]);
 const b=waterBounds({outer,holes:[],level:5.1});
 assert.deepEqual([b.minX,b.maxX,b.minZ,b.maxZ],[-100000,100000,-100000,100000]);
 assert.equal(b.outer,outer);
 console.log('KAIST bounds scan: real NHD rings and 200001-point synthetic stress case passed');
}


// KAIST scalar elevation scan and SNU direct typed-buffer writes preserve the
// previous terrain colors, including wet vertices and flat or negative DEMs.
{
 const {elevationRange,makeTerrain}=await import('../systems/terrain.js');
 const T=await import('three');
 const oldRange=values=>values.reduce((r,v)=>[Math.min(r[0],v),Math.max(r[1],v)],[Infinity,-Infinity]);
 assert.deepEqual(elevationRange(grid.heights),oldRange(grid.heights));
 for(const heights of [[0,8,12,40],[-4,-4,-4,-4],[-8,-2,3,5]]){
  const [lon,lat]=dem.origin,scale=111320*Math.cos(lat*Math.PI/180);
  const bounds=[lat-6/110574,lon-2/scale,lat+2/110574,lon+6/scale];
  const square=(x,z)=>[[x-1,z-1],[x+1,z-1],[x+1,z+1],[x-1,z+1],[x-1,z-1]];
  const sample={origin:dem.origin,bounds,grid:{nx:2,nz:2,x:0,z:0,dx:4,dz:4,heights,verticalDatum:'NAVD88'},waterLevelDatum:'NAVD88',
   water:[{name:'Lake Washington',level:5.1,outer:square(4,4),holes:[]},{name:'Lake Union',level:4.9,outer:square(2,2),holes:[]}],waterways:[]};
  // Both synthetic lake polygons must remain inside the 8 m fixture extent.
   // The second square avoids all four DEM vertices, preserving the original
   // wet/dry color comparison. The old out-of-bounds fixture must be rejected.
   const displaced={...sample,water:[sample.water[0],{...sample.water[1],outer:square(20,20)}]};
   assert.throws(()=>makeTerrain(T,new T.Scene(),displaced),/NHD water polygon outside Seattle bounds/);
   const scene=new T.Scene(),terrain=makeTerrain(T,scene,sample),geo=terrain.ground.geometry;
  const pos=geo.attributes.position,normals=geo.attributes.normal,actual=geo.attributes.color.array;
  const [minH,maxH]=oldRange(heights),span=Math.max(1,maxH-minH);
  const low=new T.Color(0x617b58),mid=new T.Color(0x789568),high=new T.Color(0x98a27b),c=new T.Color();
  const sun=new T.Vector3(-.42,.82,.38).normalize(),expected=new Float32Array(pos.count*3);
  for(let i=0;i<pos.count;i++){
   const px=pos.getX(i),pz=pos.getZ(i),h=pos.getY(i),n=new T.Vector3(normals.getX(i),normals.getY(i),normals.getZ(i));
   const t=Math.max(0,Math.min(1,(h-minH)/span));c.copy(t<.55?low:mid).lerp(t<.55?mid:high,t<.55?t/.55:(t-.55)/.45);
   const shade=.58+.42*Math.max(0,n.dot(sun)),noise=.975+.025*Math.sin(px*.09+Math.cos(pz*.04))*Math.cos(pz*.07);
   if(terrain.wet(px,pz))c.set(0x536b70);
   expected.set([c.r*shade*noise,c.g*shade*noise,c.b*shade*noise],i*3);
   assert.equal(h,Math.fround(terrain.wet(px,pz)?Math.min(heights[i],4.4):heights[i]));
  }
  assert.deepEqual(actual,expected);
  assert(terrain.wet(4,4));assert(!terrain.wet(0,0));
  scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
 }
 console.log('DEM scalar range and actual Three.js vertex colors match the old implementation for real ranges and three synthetic surfaces');
}


// SNU-style direct parcel color buffer writes preserve the prior Float32
// conversion and the height sampling used for draped OSM ground meshes.
import {colorParcelVertices} from '../systems/landcover.js';
for (const base of [{r:.2,g:.7,b:.35},{r:0,g:0,b:0},{r:1,g:1,b:1}]) {
 const points=Array.from({length:257},(_,i)=>[10+Math.sin(i)*2,-20+Math.cos(i)*2]);
 const actualY=[],expectedY=[],actual=new Float32Array(points.length*3),expected=new Float32Array(points.length*3);
 const sample=(x,z)=>triangleHeight(g,g.heights,x,z);
 const pos={count:points.length,getX:i=>points[i][0],getZ:i=>points[i][1],setY:(i,y)=>actualY[i]=y};
 colorParcelVertices(pos,actual,base,sample);
 for(let i=0;i<points.length;i++){
  const [x,z]=points[i];expectedY[i]=sample(x,z)+.045;
  const noise=.965+.035*Math.sin(x*.19+z*.07)*Math.cos(z*.13);
  expected.set([base.r*noise,base.g*noise,base.b*noise],i*3);
 }
 assert.deepEqual(actual,expected);assert.deepEqual(actualY,expectedY);
}
console.log('Parcel direct buffers: 771 height/color vertex comparisons passed');


 // KAIST normalized miter joins preserve nominal ribbon width around ordinary
 // bends even when neighboring OSM/NHD segments have different lengths.
import {flowlineSides} from '../systems/terrain.js';
{
 let count=0;
 const check=(b,m)=>{assert(b,m);count++;};
 const near=(a,b)=>Math.abs(a-b)<1e-8;
 for(const width of [.5,1,2,5])for(const a of [2,7,25])for(const b of [3,9,31])for(const turn of [-1,1]){
  const p=[[0,0],[a,0],[a,turn*b]],s=flowlineSides(p,width);
  check(s.length===3,'three stations');
  for(let i=0;i<3;i++)for(let k=0;k<2;k++)check(near((s[i][0][k]+s[i][1][k])/2,p[i][k]),'centerline preserved');
  check(near(Math.abs(s[1][0][1]-s[1][1][1]),width),'incoming width');
  check(near(Math.abs(s[1][0][0]-s[1][1][0]),width),'outgoing width');
  check(near(Math.abs(s[0][0][1]-s[0][1][1]),width),'start width');
  check(near(Math.abs(s[2][0][0]-s[2][1][0]),width),'end width');
 }
 for(const angle of [0,.01,.5,1,2,2.9,Math.PI-.001,Math.PI]){
  const s=flowlineSides([[0,0],[10,0],[10+10*Math.cos(angle),10*Math.sin(angle)]],2);
  check(s.flat(2).every(Number.isFinite),'finite turn');
  check(Math.hypot(s[1][0][0]-10,s[1][0][1])<=1.85+1e-9,'miter cap');
 }
 check(flowlineSides([[0,0],[0,0]],1).length===0,'identical points');
 check(flowlineSides([[0,0],[.000006,0],[.000012,0]],1).length===2,'dedup against retained point');
 for(const line of [...dem.waterways,...osmLines]){
  const s=flowlineSides(line.points,line.width??1);
  check(s.flat(2).every(Number.isFinite),'finite real Seattle joins');
 }
 console.log('KAIST flowline joins: '+count+' synthetic and real Seattle assertions passed');
}


// Regression for the retained-segment optimization: compare with the prior
// KAIST-derived implementation, including near duplicates and reversals.
{
 const reference=(points,width)=>{
  const pts=[];
  for(const p of points){const last=pts.at(-1);if(!last||Math.hypot(p[0]-last[0],p[1]-last[1])>1e-5)pts.push(p);}
  if(pts.length<2)return [];
  const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
  const axes=pts.slice(1).map((v,i)=>[(v[0]-pts[i][0])/length(v,pts[i]),(v[1]-pts[i][1])/length(v,pts[i])]);
  const joins=pts.map((v,i)=>{
   const a=axes[Math.max(0,i-1)],b=axes[Math.min(axes.length-1,i)],sum=[-a[1]-b[1],a[0]+b[0]],n=Math.hypot(...sum);
   if(n<0.02)return [-b[1],b[0]];
   const unit=[sum[0]/n,sum[1]/n],scale=Math.min(1.85,1/Math.max(0.01,-unit[0]*b[1]+unit[1]*b[0]));
   return [unit[0]*scale,unit[1]*scale];
  });
  const edge=(i,offset)=>[pts[i][0]+joins[i][0]*offset,pts[i][1]+joins[i][1]*offset];
  return pts.map((v,i)=>[edge(i,width/2),edge(i,-width/2)]);
 };
 let count=0;
 const check=(p,w)=>{assert.deepEqual(flowlineSides(p,w),reference(p,w));count++;};
 for(let i=0;i<256;i++){const p=Array.from({length:12},(_,j)=>[Math.sin(i+j*.7)*j,Math.cos(i+j*.4)*j]);p.splice(3,0,p[2].slice());for(const w of [.5,1.85,12])check(p,w);}
 for(const p of [[],[[1,2]],[[1,2],[1,2]],[[0,0],[.000001,0],[1,0],[0,0]],[[0,0],[1,0],[1,3]],[[0,0],[NaN,1],[2,3]]])check(p,2);
 for(const line of [...dem.waterways,...osmLines])check(line.points,line.width??1);
 console.log('Flowline retained segment normalization: '+count+' exact geometry comparisons passed');
}

 // Bridge walking width must use the same OSM unit parser as rendered rails.
 // Synthetic tags supplement the three real Seattle bridge fixtures above.
 {
  const h=(x,z)=>12+.1*x;
  const road={id:4921383,tags:{highway:'footway',bridge:'yes',layer:'1'},points:[[0,0],[10,0]]};
  const cycle={...road,id:4704942,tags:{...road.tags,highway:'cycleway'}};
  for(const r of [road,cycle]){
   const fallback=r===road?2.1:2.8;
   for(const [tag,expected] of [[undefined,fallback],['2.5 m',2.5],['6 ft',1.8288],["6' 6\"",1.9812],['8 feet',2.4384],['3;4',fallback],['2 km',fallback],['0.5 m',.5],['50',fallback],['0',fallback]]){
    const decks=createBridgeDecks([{...r,tags:{...r.tags,width:tag}}],h),id=String(r.id),d=decks.get(id);
    if(expected<=.8){assert(!d);continue;}
    assert(d&&Math.abs(d.width-expected)<1e-9);
    assert.equal(advanceBridgeWalk(decks,null,[0,0],[.3,0],h).id,id);
    assert(advanceBridgeWalk(decks,id,[5,0],[5,expected/2],h).blocked);
    assert.equal(advanceBridgeWalk(decks,id,[5,0],[5,expected/2-.41],h).id,id);
   }
  }
  console.log('Bridge width units: metric, imperial, fallback, narrow spans and rail limits passed');
 }


 // Swept landing transition: a diagonal displacement must not escape through
 // the side rail merely because its destination lies past the end plane.
 {
  const height=(x,z)=>12+.01*x;
  for(const points of [[[0,0],[10,0]],[[0,0],[0,10]],[[0,0],[-6,8]]]){
   const road={id:4921383,tags:{highway:'footway',bridge:'yes',layer:'1',width:'2.4 m'},points};
   const decks=createBridgeDecks([road],height),id=String(road.id),d=decks.get(id);
   const [a,b]=points,ux=(b[0]-a[0])/d.length,uz=(b[1]-a[1])/d.length;
   const p=(s,l=0)=>[a[0]+ux*s-uz*l,a[1]+uz*s+ux*l];
   for(const sign of [-1,1])for(const side of [-1,1]){
    const end=sign<0?0:d.length;
    const from=p(end-sign*.5,side*.6);
    const railFirst=advanceBridgeWalk(decks,id,from,p(end+sign*.5,side*1.2),height);
    assert(railFirst.blocked&&railFirst.id===id);
    assert(Math.abs(railFirst.y-(d.deck(...from)+.062))<1e-9);
    const endFirst=advanceBridgeWalk(decks,id,p(end-sign*.25,side*.2),p(end+sign*.75,side*1.4),height);
    assert(!endFirst.blocked&&endFirst.id===null);
    const straight=advanceBridgeWalk(decks,id,p(end-sign*.5),p(end+sign*.5),height);
    assert(!straight.blocked&&straight.id===null);
   }
  }
  console.log('Swept bridge landing: 48 assertions across both ends, sides and three orientations passed');
 }


 // Sparse adapter arrays must not crash the KAIST clipper or emit partial
 // tree rows. JSON is dense, but runtime feature adapters can be sparse.
 import {walkLine} from '../systems/landcover.js';
 {
  const sparseRings=[[[10,-20],,[14,-16]], [[10,-20],[14,-20],[, -16]], Array(3)];
  for(const ring of sparseRings){let n=0;clip(ring,()=>n++);assert.equal(n,0);}
  const samples=points=>{const out=[];walkLine(points,8,(x,z)=>out.push([x,z]));return out;};
  for(const way of [[[0,0],[24,0],,[32,0]], [[0,0],[24,0],[,0]], Array(3), [[0,0],[24,0],[32,]]])assert.deepEqual(samples(way),[]);
  assert.deepEqual(samples([[0,0],[3,0],[24,0]]),[[4,0],[12,0],[20,0]]);
  let faces=0;clip([[10,-20],[14,-20],[14,-16],[10,-16]],()=>faces++);assert.equal(faces,2);
  console.log('Sparse terrain/planting adapter checks passed');
 }


// A side approach near a landing must not snap onto a raised bridge.
// Reuse the same KAIST projection/interpolation as the swept exit guard.
{
 const h=(x,z)=>12+.01*x;
 let checks=0;
 const check=(v,m)=>{assert(v,m);checks++;};
 for(const points of [[[0,0],[10,0]],[[0,0],[0,10]],[[0,0],[-6,8]]]){
  const decks=createBridgeDecks([{id:4921383,tags:{highway:'footway',bridge:'yes',layer:'1',width:'2.4 m'},points}],h);
  const id='4921383',d=decks.get(id);
  const [a,b]=points,ux=(b[0]-a[0])/d.length,uz=(b[1]-a[1])/d.length;
  const p=(s,l=0)=>[a[0]+ux*s-uz*l,a[1]+uz*s+ux*l];
  for(const sign of [-1,1])for(const side of [-1,1]){
   const end=sign<0?0:d.length,into=p(end-sign*.2,side*.65);
   for(const from of [p(end-sign*.1,side*1.05),p(end+sign*.1,side*1.1)]){
    const step=advanceBridgeWalk(decks,null,from,into,h);
    check(step.id===null&&!step.blocked,'Side approach stays on ground');
    check(step.y===h(...into),'Ground height');
   }
   for(const from of [p(end+sign*.2,side*.5),p(end-sign*.1,side*.4)]){
    const step=advanceBridgeWalk(decks,null,from,into,h);
    check(step.id===id&&!step.blocked,'Open end or restored landing');
    check(Math.abs(step.y-d.deck(...into)-.062)<1e-8,'Deck height');
   }
   check(advanceBridgeWalk(decks,null,p(d.length/2,1),p(d.length/2),h).id===null,'Underpass');
   check(advanceBridgeWalk(decks,null,p(end+sign*.2),into,()=>NaN).id===null,'Non-finite ground cannot attach');
  }
 }
 console.log('Swept bridge landing entry: '+checks+' assertions passed');
}


// SNU hasSide reuse: explicit OSM side tags and the actual Seattle street bins.
import {sidewalkSigns,buildStreets} from '../systems/streets.js';
function sidewalkRegression(sidewalkSigns,buildStreets,assert){
 const cases=[
  [{},[-1,1]],[{sidewalk:'left'},[-1]],[{sidewalk:'right'},[1]],
  [{sidewalk:'both'},[-1,1]],[{sidewalk:'no'},[]],[{sidewalk:'separate'},[]],
  [{'sidewalk:both':'no'},[]],[{'sidewalk:both':'yes'},[-1,1]],
  [{'sidewalk:both':'separate','sidewalk:right':'yes'},[1]],
  [{sidewalk:'both','sidewalk:right':'separate'},[-1]],
  [{sidewalk:'left','sidewalk:left':'no','sidewalk:right':'yes'},[1]],
  [{sidewalk:'no','sidewalk:left':'yes'},[-1]],
  [{sidewalk:'left',oneway:'-1'},[-1]],
  [{'sidewalk:left':'separate','sidewalk:right':'no'},[]]
 ];
 let count=0;
 class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
 class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
 const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
 for(const [tags,expected] of cases){
  assert.deepEqual(sidewalkSigns(tags),expected);count++;
  for(const [a,b] of [[[0,0],[0,-6]],[[0,0],[6,0]],[[0,0],[0,6]],[[0,0],[-6,0]]]){
   const bins=buildStreets(T,{add(){}},[{id:1,points:[a,b],tags:{highway:'residential',width:'6',...tags}}]);
   const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
   for(const [kind,offset] of [['walk',3.85],['curb',3.075]]){
    const sides=bins[kind].map(([x,,z])=>((x-(a[0]+b[0])/2)*-dz+(z-(a[1]+b[1])/2)*dx)/len);
    assert.equal(sides.length,expected.length);count++;
    for(let i=0;i<sides.length;i++){assert(Math.abs(sides[i]-expected[i]*offset)<1e-8);count++}
   }
  }
 }
 assert.deepEqual(sidewalkSigns({},false),[]);count++;
 return count;
}
console.log('SNU sidewalk-side geometry assertions passed:',sidewalkRegression(sidewalkSigns,buildStreets,assert));

// Directional road paint: SNU right normal and laneCentre, using existing Seattle widths.
import {opposingLaneDivider,sharrowDirections,sharrowPose} from '../systems/streets.js';
function directionalPaintRegression(buildStreets,opposingLaneDivider,sharrowDirections,sharrowPose,world,assert){
 let count=0;
 const check=(value,message)=>{assert(value,message);count++;};
 const eq=(a,b)=>{assert.deepEqual(a,b);count++;};
 const close=(a,b)=>check(Math.abs(a-b)<1e-8,'Expected '+b+', got '+a);
 const cases=[
  [{lanes:'3','lanes:forward':'2','lanes:backward':'1'},-1,[1]],
  [{lanes:'3','lanes:forward':'1','lanes:backward':'2'},1,[-1]],
  [{lanes:'3','lanes:forward':'2'},-1,[1]],
  [{lanes:'3','lanes:backward':'2'},1,[-1]]
 ];
 class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
 class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
 const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
 for(const [tags,center,white] of cases){
  close(opposingLaneDivider(tags,3,6),center);
  for(const [ux,uz] of [[1,0],[0,1],[-1,0],[0,-1]]){
   const bins=buildStreets(T,{add(){}},[{id:1,points:[[0,0],[ux*6,uz*6]],tags:{highway:'secondary',width:'6',sidewalk:'no',...tags}}]);
   const offsets=kind=>bins[kind].map(([x,,z])=>x*-uz+z*ux);
   const yellow=offsets('yellow'),dashed=offsets('white');
   eq(yellow.length,2);close(yellow[0],center-.1);close(yellow[1],center+.1);
   eq(dashed.length,white.length);white.forEach((v,i)=>close(dashed[i],v));
   for(const sign of [-1,1]){
    const pose=sharrowPose([0,0],ux,uz,3,sign,6,2);
    close(pose.center[0]*-uz+pose.center[1]*ux,sign*1.5);
    close(pose.center[0]*ux+pose.center[1]*uz,3);
    close(pose.along[0],ux*sign);close(pose.along[1],uz*sign);
   }
  }
 }
 close(opposingLaneDivider({'lanes:forward':'2','lanes:backward':'2'},3,6),0);
 close(opposingLaneDivider({'lanes:forward':'2','lanes:both_ways':'1'},4,8),0);
 close(opposingLaneDivider({'lanes:forward':'1.5'},3,6),0);
 const shared='shared_lane';
 for(const [tags,expected] of [
  [{cycleway:shared},[1,-1]],[{'cycleway:right':shared},[1]],[{'cycleway:left':shared},[-1]],
  [{cycleway:shared,'cycleway:left':'track'},[1]],
  [{cycleway:shared,'cycleway:both':'no','cycleway:left':shared},[-1]],
  [{oneway:'yes','cycleway:left':shared},[]],[{oneway:'yes','cycleway:right':shared},[1]],
  [{oneway:'-1','cycleway:left':shared},[-1]],[{oneway:'-1','cycleway:right':shared},[]],
  [{oneway:'1',cycleway:shared},[1]],[{oneway:'true',cycleway:shared},[1]],[{},[]]
 ])eq(sharrowDirections(tags),expected);
 for(const r of world.roads){
  const tags=r.tags||{},f=Number(tags['lanes:forward']),b=Number(tags['lanes:backward']),n=Number(tags.lanes);
  if(!(f>0&&b>0&&f!==b&&f+b===n&&n<=8&&Number.isInteger(f)&&Number.isInteger(b))||Number(tags['lanes:both_ways'])>0)continue;
  const divider=opposingLaneDivider(tags,n,10);
  close(5-divider,10*f/n);close(divider+5,10*b/n);
 }
 return count;
}
console.log('SNU directional road paint assertions passed:',directionalPaintRegression(buildStreets,opposingLaneDivider,sharrowDirections,sharrowPose,world,assert));


import {sharedTurnBounds} from '../systems/streets.js';
function sharedTurnRegression(buildStreets,sharedTurnBounds,world,assert){
 let count=0;const check=(v,m)=>{assert(v,m);count++};
 const close=(a,b)=>check(Math.abs(a-b)<1e-8,'Expected '+b+', got '+a);
 const tags={highway:'primary',sidewalk:'no','lanes:both_ways':'1','turn:lanes:both_ways':'left'};
 class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
 class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
 const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
 for(const [f,b] of [[1,1],[2,2],[2,1],[1,2]]){
  const lanes=f+b+1,width=lanes*3,t={...tags,lanes:String(lanes),width:String(width),'lanes:forward':String(f),'lanes:backward':String(b)};
  const expected=[b*3-width/2,(b+1)*3-width/2],bounds=sharedTurnBounds(t,lanes,width);
  close(bounds[0],expected[0]);close(bounds[1],expected[1]);
  for(const [ux,uz] of [[1,0],[0,1],[-1,0],[0,-1]]){
   const bins=buildStreets(T,{add(){}},[{id:1,points:[[0,0],[ux*6,uz*6]],tags:t}]);
   const offsets=kind=>bins[kind].map(([x,,z])=>x*-uz+z*ux).sort((a,b)=>a-b);
   const y=offsets('yellow'),white=offsets('white');
   check(y.length===4,'Four shared-turn boundary lines');
   [expected[0]-.1,expected[0]+.1,expected[1]-.1,expected[1]+.1].forEach((v,i)=>close(y[i],v));
   check(white.length===lanes-3,'No white line inside shared turn lane');
   for(const off of white)check(off<expected[0]||off>expected[1],'White line outside shared lane');
   check(bins.yellow.filter(x=>x[5]<4).length===2,'Two broken inner lines');
   const disabled=buildStreets(T,{add(){}},[{id:1,points:[[0,0],[ux*6,uz*6]],tags:{...t,lane_markings:'no'}}]);
   check(disabled.yellow.length===0&&disabled.white.length===0,'Respect no markings');
  }
  for(const extra of [{oneway:'-1'},{'turn:lanes:both_ways':undefined},{'lanes:backward':'0'},{'lanes:both_ways':'2'}])check(sharedTurnBounds({...t,...extra},lanes,width)===null,'Reject ambiguous layout');
 }
 let mapped=0;
 for(const r of world.roads){const t=r.tags||{},lanes=Number(t.lanes);if(t['lanes:both_ways']!=='1'||t['turn:lanes:both_ways']!=='left')continue;
  const bounds=sharedTurnBounds(t,lanes,lanes*3);check(!!bounds,'Mapped shared turn lane '+r.id);close(bounds[1]-bounds[0],3);mapped++;
 }
 check(mapped>0,'Mapped Seattle turn lanes exist');
 return {count,mapped};
}
console.log('Seattle mapped shared turn paint checks:',sharedTurnRegression(buildStreets,sharedTurnBounds,world,assert));


// Reviewed OSM bridge IDs remain valid, but refreshes can add access
// restrictions or malformed coordinates. Do not silently open such spans.
{
 const h=(x,z)=>12+x*.01,ids=[4921383,160546651,4704942];
 let checks=0;
 const check=(v,m)=>{assert.ok(v,m);checks++;};
 const real=world.roads.filter(r=>ids.includes(Number(r.id)));
 check(real.length===3,'Three reviewed OSM bridge ways');
 check(createBridgeDecks(real,h).size===3,'Existing reviewed bridge IDs retained');
 for(const road of real){
  const id=String(road.id);
  for(const tags of [{access:'customers'},{foot:'destination'},{opening_hours:'Mo-Fr 08:00-17:00'},
   {seasonal:'yes'},{construction:'yes'},{status:'closed'},{smoothness:'impassable'},
   {tunnel:'yes'},{indoor:'yes'},{'oneway:foot':'yes'},{'foot:oneway':'-1'},
   {'access:conditional':'no @ (sunset-sunrise)'},{'foot:forward':'no'},{'foot:oneway:conditional':'yes @ (Mo-Fr)'}])
   check(!createBridgeDecks([{...road,tags:{...road.tags,...tags}}],h).has(id),'Restricted bridge '+JSON.stringify(tags));
  for(const points of [[null,[10,0]],[[0,0],null],[[0,0],[10,NaN]],[[0,0],[10]],[[0,0],[10,0,0]],Array(2)])
   check(createBridgeDecks([{...road,points}],h).size===0,'Malformed bridge points');
  for(const tags of [{},{access:'yes',foot:'designated'},{opening_hours:'24/7',seasonal:'no',construction:'no',tunnel:'no',indoor:'no','oneway:foot':'no'}]){
   const decks=createBridgeDecks([{...road,tags:{...road.tags,...tags},points:[[0,0],[10,0]]}],h);
   check(decks.has(id),'Public bridge retained');
   check(advanceBridgeWalk(decks,null,[-.2,0],[.2,0],h).id===id,'Landing preserved');
  }
 }
 check(createBridgeDecks([null,...real],h).size===3,'Null record does not discard valid spans');
 console.log('Reviewed bridge access and coordinate guards: '+checks+' assertions passed');
}

// The OSM intermittent ditch remains a mapped centerline, but the preview
// must not represent uncertain flow as a permanent water surface.
{
 const {waterwayOverlays}=await import('../systems/terrain.js');
 const source=world.waterways.find(w=>Number(w.id)===1149037106);
 assert(source&&source.tags.intermittent==='yes');
 const actual=osmWaterwayLines(world.waterways);
 assert.equal(actual.filter(w=>w.intermittent).length,1);
 assert.equal(actual.find(w=>w.intermittent).points,source.points);
 const pass=poly=>poly; // actual triangle emission; no clipping for this small synthetic case
 const emit=(poly,fn)=>fn(pass(poly));
 const ground=(x,z)=>3+x*.1+z*.2;
 const none=()=>undefined;
 const tags={waterway:'ditch'};
 const cases=[
  [{...tags,intermittent:'yes'},true],
  [{...tags,seasonal:'winter'},true],
  [{...tags,seasonal:'yes'},true],
  [{...tags,intermittent:'no',seasonal:'no'},false],
  [tags,false]
 ];
 for(const [t,expected] of cases){
  const line=osmWaterwayLines([{tags:t,points:[[0,0],[4,0]]}])[0];
  assert.equal(line.intermittent,expected);
  const {stream,channel}=waterwayOverlays([line],ground,none,emit);
  const rendered=expected?channel:stream,empty=expected?stream:channel;
  assert(rendered.index.length>0);assert.equal(empty.index.length,0);
  for(let i=0;i<rendered.position.length;i+=3){
   const [x,y,z]=rendered.position.slice(i,i+3);
   assert(Math.abs(y-ground(x,z)-(expected?.025:.14))<1e-9);
  }
  const flooded=waterwayOverlays([line],ground,()=>({level:5}),emit);
  const wetBin=expected?flooded.channel:flooded.stream;
  for(let i=0;i<wetBin.position.length;i+=3){
   const [x,y,z]=wetBin.position.slice(i,i+3);
   assert(Math.abs(y-(expected?Math.min(ground(x,z)+.025,4.98):4.98))<1e-9);
  }
  // Deep and shallow synthetic ground, plus a shoreline transition.
  // Only the schematic earth ribbon is kept on the terrain; the permanent
  // stream still uses the existing lake-level rendering rule.
  for(const terrain of [()=>-2,()=>6,ground]){
   for(const waterAt of [()=>({level:5}),x=>x>2?{level:5}:undefined]){
    const overlay=waterwayOverlays([line],terrain,waterAt,emit);
    const bin=expected?overlay.channel:overlay.stream;
    assert(bin.index.length>0);
    for(let i=0;i<bin.position.length;i+=3){
     const [x,y,z]=bin.position.slice(i,i+3),lake=waterAt(x,z),h=terrain(x,z);
     const target=expected?(lake?Math.min(h+.025,lake.level-.02):h+.025):(lake?lake.level-.02:h+.14);
     assert(Math.abs(y-target)<1e-9);
    }
   }
  }
 }
 const malformed={points:[[0,0],[4,0]],ftype:460,order:'unknown'};
 assert.deepEqual(waterwayOverlays([malformed],ground,none,emit),waterwayOverlays([{...malformed,order:1}],ground,none,emit));
 const real=waterwayOverlays([...dem.waterways,...actual],ground,none,emit);
 assert(real.stream.index.length>0&&real.channel.index.length>0);
 assert(real.stream.position.every(Number.isFinite)&&real.channel.position.every(Number.isFinite));
 console.log('OSM intermittent channel: mapped ditch preserved, separate terrain ribbon, lake offset and finite geometry verified');
}


 // Upstream campus tu flag parity: do not render exterior streets through
 // building passages. Preserve covered ways, open bridges and source inventory.
import {exteriorStreet} from '../systems/streets.js';
function exteriorStreetRegression(buildStreets,exteriorStreet,world,assert){
 class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
 class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
 const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
 const render=roads=>buildStreets(T,{add(){}},roads);
 let count=0;
 for(const tunnel of [undefined,'no','yes','building_passage','covered']){
  const visible=!['yes','building_passage'].includes(tunnel);
  assert.equal(exteriorStreet({tunnel}),visible);count++;
  for(const highway of ['residential','footway','steps']){
   const bins=render([{id:1,points:[[0,0],[6,0]],tags:{highway,tunnel}}]);
   assert.equal(Object.values(bins).some(b=>b.length>0),visible);count++;
  }
 }
 const road={id:1,points:[[0,0],[6,0]],tags:{highway:'residential',lanes:'2',sidewalk:'no'}};
 const crossing={id:2,points:[[0,0],[0,6]],tags:{highway:'footway',footway:'crossing','crossing:markings':'zebra'}};
 const open=render([road]),hidden=render([road,{...crossing,tags:{...crossing.tags,tunnel:'building_passage'}}]);
 assert.deepEqual(hidden,open);count++;
 assert.notDeepEqual(render([road,crossing]),open);count++;
 // KAIST makeWay excludes indoor paths; raw OSM indoor=no stays visible.
 for(const indoor of [undefined,'no','yes','room','corridor','area']){
  const visible=indoor===undefined||indoor==='no';
  assert.equal(exteriorStreet({indoor}),visible);count++;
  for(const highway of ['residential','footway','steps']){
   const bins=render([{id:1,points:[[0,0],[6,0]],tags:{highway,indoor}}]);
   assert.equal(Object.values(bins).some(b=>b.length>0),visible);count++;
  }
  const withCrossing=render([road,{...crossing,tags:{...crossing.tags,indoor}}]);
  assert.deepEqual(withCrossing,visible?render([road,crossing]):open);count++;
 }
 assert.equal(exteriorStreet({covered:'yes',indoor:'no'}),true);count++;
 const bridge=render([{...road,tags:{...road.tags,bridge:'yes'}}]);
 assert(bridge.rail.length>0);count++;
 const passages=world.roads.filter(r=>r.tags?.tunnel==='building_passage');
 assert(passages.length>0);count++;
 const snapshot=JSON.stringify(passages);
 const mapped=render(passages);
 assert(Object.values(mapped).every(b=>b.length===0));count++;
 assert.equal(JSON.stringify(passages),snapshot);count++;
 return {count,passages:passages.length};
}
console.log('SNU/KAIST exterior road parity:',exteriorStreetRegression(buildStreets,exteriorStreet,world,assert));

// KAIST service-road visual width defaults, with explicit OSM widths taking priority.
import {streetVisualWidth,mappedRoadWidth as parseServiceWidth} from '../systems/streets.js';
function serviceWidthRegression(buildStreets,streetVisualWidth,parseServiceWidth,world,assert){
 class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
 class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
 const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
 const cases=[
  [{highway:'service',service:'driveway'},3.35],
  [{highway:'service',service:'parking_aisle'},4.5],
  [{highway:'service',service:'alley'},4.2],
  [{highway:'service'},4.2],
  [{highway:'service',service:'driveway',width:'5 m'},5],
  [{highway:'service',service:'parking_aisle',width:'10 ft'},3.048],
  [{highway:'service',service:'driveway',width:'unknown'},3.35],
  [{highway:'residential',service:'driveway'},6],
  [{highway:'footway',service:'parking_aisle'},2.1],
  [{highway:'primary_link'},11]
 ];
 let checks=0;
 for(const [tags,expected] of cases){
  assert(Math.abs(streetVisualWidth(tags)-expected)<1e-9);checks++;
  const bins=buildStreets(T,{add(){}},[{id:1,points:[[0,0],[6,0]],tags}],(x,z)=>x*.1);
  const surface=bins.asphalt.length?bins.asphalt:bins.concrete;
  assert(surface.length>0&&surface.every(s=>Math.abs(s[4]-expected)<1e-9&&s.every(Number.isFinite)));checks++;
 }
 const counts={driveway:0,parking_aisle:0,explicit:0};
 for(const road of world.roads){
  const tags=road.tags||{};
  if(tags.highway!=='service'||!['driveway','parking_aisle'].includes(tags.service))continue;
  const width=parseServiceWidth(tags.width);
  assert.equal(streetVisualWidth(tags),width||(tags.service==='driveway'?3.35:4.5));checks++;
  if(width)counts.explicit++;else counts[tags.service]++;
 }
 assert(counts.driveway>0&&counts.parking_aisle>0);checks++;
 return {checks,counts};
}
console.log('KAIST service width parity:',serviceWidthRegression(buildStreets,streetVisualWidth,parseServiceWidth,world,assert));

 // KAIST separately mapped sidewalk widths and SNU explicit sidewalk precedence.
 function sidewalkWidthRegression(buildStreets,streetVisualWidth,parseServiceWidth,exteriorStreet,world,assert){
  let checks=0;
  const eq=(a,b)=>{assert.equal(a,b);checks++;};
  const check=(v,m)=>{assert(v,m);checks++;};
  class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
  class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
  const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
  const render=tags=>buildStreets(T,{add(){}},[{id:1,points:[[0,0],[6,0]],tags}],(x,z)=>x*.1);
  const cases=[
   [{highway:'footway',footway:'sidewalk'},2.35],
   [{highway:'footway',footway:'sidewalk',segregated:'yes'},3.5],
   [{highway:'footway',footway:'sidewalk',segregated:'no'},2.35],
   [{highway:'footway',footway:'sidewalk',width:'1.6 m'},1.6],
   [{highway:'footway',footway:'sidewalk',width:'8 ft'},2.4384],
   [{highway:'footway',footway:'sidewalk',width:'unknown'},2.35],
   [{highway:'footway'},2.1],
   [{highway:'cycleway',footway:'sidewalk'},2.8]
  ];
  for(const [tags,width] of cases){
   check(Math.abs(streetVisualWidth(tags)-width)<1e-9);
   const bins=render(tags),surface=bins.concrete.length?bins.concrete:bins.asphalt;
   check(surface.length>0&&surface.every(x=>Math.abs(x[4]-width)<1e-9&&x.every(Number.isFinite)));
  }
  for(const [tags,sides] of [
   [{highway:'service'},[]],
   [{highway:'service',sidewalk:'left'},[-1]],
   [{highway:'service',sidewalk:'both','sidewalk:left':'separate'},[1]],
   [{highway:'unclassified','sidewalk:both':'yes'},[-1,1]],
   [{highway:'trunk',sidewalk:'no'},[]],
   [{highway:'residential'},[-1,1]],
   [{highway:'residential',sidewalk:'separate'},[]],
   [{highway:'footway',sidewalk:'yes'},[]],
   [{highway:'service',sidewalk:'both',tunnel:'yes'},[]]
  ]){
   const bins=render(tags);
   eq(bins.walk.length,sides.length);eq(bins.curb.length,sides.length);
   for(let i=0;i<sides.length;i++){
    check(Math.abs(bins.walk[i][2]-sides[i]*(streetVisualWidth(tags)/2+.85))<1e-9);
    check(bins.walk[i].every(Number.isFinite));
   }
  }
  const counts={ordinary:0,segregated:0,explicit:0};
  for(const {tags={}} of world.roads){
   if(tags.highway!=='footway'||tags.footway!=='sidewalk'||!exteriorStreet(tags))continue;
   const mapped=parseServiceWidth(tags.width);
   const kind=mapped?'explicit':tags.segregated==='yes'?'segregated':'ordinary';
   eq(streetVisualWidth(tags),mapped||(kind==='segregated'?3.5:2.35));counts[kind]++;
  }
  const thurston=world.roads.find(r=>Number(r.id)===49736332);
  check(thurston?.tags.sidewalk==='left'&&thurston.tags.highway==='service');
  const mapped=buildStreets(T,{add(){}},[thurston],(x,z)=>0);
  check(mapped.walk.length>0&&mapped.curb.length===mapped.walk.length);
  check(counts.ordinary>0);
  return {checks,counts};
 }
 console.log('KAIST mapped sidewalk widths and SNU explicit side parity:',sidewalkWidthRegression(buildStreets,streetVisualWidth,parseServiceWidth,exteriorStreet,world,assert));

 
// KAIST recognizes mapped cycleway crossings as well as footway crossings.
// Verify the existing Seattle white-marking renderer and centerline clearance.
import {markedCycleCrossing} from '../systems/streets.js';
function cycleCrossingRegression(buildStreets,world,assert){
 class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
 class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
 const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
 const run=roads=>buildStreets(T,{add(){}},roads,(x,z)=>x*.1);
 const counts={marked:0,other:0};
 for(const road of world.roads){
  const tags=road.tags||{};
  if(tags.highway!=='cycleway'||tags.cycleway!=='crossing'||!exteriorStreet(tags))continue;
  const bins=run([road]);
  if(markedCycleCrossing(tags)){
   assert(bins.white.length>0,'Missing mapped crossing paint '+road.id);
   assert.equal(bins.asphalt.length+bins.concrete.length,0);
   assert(bins.white.every(x=>x.every(Number.isFinite)));
   counts.marked++;
  }else{
   assert(bins.asphalt.length+bins.concrete.length>0,'Lost crossing surface '+road.id);
   assert.equal(bins.white.length,0);
   counts.other++;
  }
 }
 assert(counts.marked>0&&counts.other>0);
 const road={id:1,points:[[-10,0],[0,0],[10,0]],tags:{highway:'residential',lanes:'2'}};
 const crossing={id:2,points:[[0,-3],[0,0],[0,3]],tags:{highway:'cycleway',cycleway:'crossing','crossing:markings':'zebra',width:'2 m'}};
 const alone=run([road]),combined=run([road,crossing]);
 const length=bins=>bins.yellow.reduce((s,x)=>s+x[5],0);
 assert(combined.white.length>0);
 assert(length(combined)<length(alone),'Through-road center paint must stop at the crossing');
 assert.equal(length(run([road,{...crossing,tags:{...crossing.tags,tunnel:'yes'}}])),length(alone));
 assert.equal(length(run([road,{...crossing,tags:{...crossing.tags,bridge:'yes'}}])),length(alone));
 assert.equal(length(run([road,{...crossing,tags:{...crossing.tags,'crossing:markings':'no'}}])),length(alone));
 return counts;
}
console.log('KAIST mapped bicycle crossing parity:',cycleCrossingRegression(buildStreets,world,assert));


// KAIST makeWay material parity. The fallback for untagged paths is
// illustrative; the mapped stone uses UW's existing paver material.
import {roadSurface} from '../systems/streets.js';
function pathSurfaceRegression(buildStreets,roadSurface,world,assert){
 class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
 class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
 const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
 let checks=0;const eq=(a,b,msg)=>{assert.equal(a,b,msg);checks++};
 const ok=(v,msg)=>{assert(v,msg);checks++};
 const render=road=>buildStreets(T,{add(){}},[road],(x,z)=>x*.1+z*.04);
 const run=(road,expected)=>{
  const bins=render(road);
  ok(bins[expected].length>0,'Missing '+expected+' on '+road.id);
  ok(bins[expected].every(x=>x.every(Number.isFinite)&&x[4]>0&&x[5]>0),'Invalid street geometry '+road.id);
  for(const other of ['asphalt','concrete','pavers','brick','gravel','earth','wood','grass']){
   if(other!==expected)eq(bins[other].length,0,'Unexpected '+other+' on '+road.id);
  }
 };
 const cases=[
  [{highway:'path'},'earth'],[{highway:'track'},'earth'],
  [{highway:'path',surface:'asphalt'},'asphalt'],[{highway:'track',surface:'concrete'},'concrete'],
  [{highway:'path',surface:'grass'},'grass'],[{highway:'path',surface:'gravel'},'gravel'],
  [{highway:'path',surface:'unknown'},'concrete'],[{highway:'footway',surface:'rock'},'pavers'],
  [{highway:'footway',surface:'unhewn_cobblestone'},'pavers'],[{highway:'footway',surface:'stepping_stones'},'pavers'],
  [{highway:'footway'},'concrete'],[{highway:'cycleway'},'asphalt'],
  [{highway:'path',surface:'constructor'},'concrete']
 ];
 for(const [tags,expected] of cases){
  eq(roadSurface(tags,false),expected);
  run({id:'fixture',points:[[0,0],[6,0],[8,2]],tags},expected);
 }
 eq(roadSurface({highway:'residential'},true),'asphalt');
 const counts={fallback:0,stone:0,explicit:0};
 const known={compacted:'gravel',concrete:'concrete',dirt:'earth',ground:'earth',grass:'grass',asphalt:'asphalt',wood:'wood',gravel:'gravel'};
 for(const road of world.roads){
  const tags=road.tags||{};
  if(!exteriorStreet(tags))continue;
  if(['rock','unhewn_cobblestone','stepping_stones'].includes(tags.surface)){
   run(road,'pavers');counts.stone++;
  }else if(['path','track'].includes(tags.highway)){
   if(!tags.surface){run(road,'earth');counts.fallback++;}
   else if(Object.hasOwn(known,tags.surface)){run(road,known[tags.surface]);counts.explicit++;}
  }
 }
 ok(counts.fallback>0&&counts.stone>0&&counts.explicit>0);
 return {checks,counts};
}
console.log('KAIST path and mapped stone surface parity:',pathSurfaceRegression(buildStreets,roadSurface,world,assert));


// KAIST mapped connector lane-width parity: keep explicit widths, bridges,
// reversible/unknown directions and unspecified lane counts unchanged.
function linkWidthRegression(buildStreets,streetVisualWidth,world,assert){
 class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
 class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
 const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
 let checks=0;
 const near=(a,b,msg)=>{assert(Math.abs(a-b)<1e-8,msg);checks++};
 const ok=(a,msg)=>{assert(a,msg);checks++};
 const render=(road,expected)=>{
  const bins=buildStreets(T,{add(){}},[road],(x,z)=>x*.02+z*.03);
  const deck=[...bins.asphalt,...bins.concrete,...bins.pavers,...bins.brick,...bins.gravel,...bins.earth,...bins.wood,...bins.grass];
  ok(deck.length>0,'Missing connector surface '+road.id);
  for(const row of deck){near(row[4],expected,'Connector width '+road.id);ok(row.every(Number.isFinite),'Nonfinite connector geometry '+road.id);}
 };
 const base={highway:'primary_link',oneway:'yes',lanes:'1'};
 const cases=[
  [base,3.45],[{...base,lanes:'2'},6.5],[{...base,oneway:'-1'},3.45],
  [{...base,width:'4.2 m'},4.2],[{...base,width:'12 ft'},3.6576],
  [{...base,bridge:'yes'},11],[{...base,tunnel:'yes'},11],
  [{...base,oneway:'reversible'},11],[{...base,oneway:'no'},11],
  [{...base,lanes:'3'},11],[{...base,lanes:undefined},11],
  [{...base,width:'unknown'},11],[{...base,highway:'motorway_link'},3.45],
  [{...base,highway:'residential'},3.45],
  [{...base,highway:'residential',oneway:'no'},6],
  [{...base,highway:'residential',parking:'lane'},6],
  [{...base,highway:'residential',lanes:'2'},6.5]
 ];
 for(const [tags,expected] of cases)near(streetVisualWidth(tags),expected,JSON.stringify(tags));
 render({id:0,tags:base,points:[[0,0],[5,0],[8,2]]},3.45);
 render({id:1,tags:{...base,highway:'residential'},points:[[0,0],[5,0],[8,2]]},3.45);
 render({id:2,tags:{...base,highway:'residential',lanes:'2'},points:[[0,0],[5,0],[8,2]]},6.5);
 const counts={oneLane:0,twoLanes:0,retained:0};
 const widths={motorway_link:14,trunk_link:12,primary_link:11,secondary_link:9,tertiary_link:7};
 for(const road of world.roads){
  const tags=road.tags||{},fallback=widths[tags.highway];
  if(!fallback)continue;
  const eligible=streetDirection(tags)!==0&&(!tags.bridge||tags.bridge==='no')&&exteriorStreet(tags)&&tags.width==null&&['1','2'].includes(String(tags.lanes));
  if(eligible){
   const expected=tags.lanes==='1'?3.45:6.5;
   near(streetVisualWidth(tags),expected,'Mapped connector '+road.id);
   render(road,expected);
   counts[tags.lanes==='1'?'oneLane':'twoLanes']++;
  }else{
   const unmapped=tags.lanes==null&&tags.width==null&&['yes','1','true','-1'].includes(tags.oneway)&&
     (tags['parking:both']==='no'||tags['parking:lane:both']==='no_parking')&&
     !['bridge','tunnel','indoor','covered','area'].some(key=>tags[key]&&tags[key]!=='no')&&
     (!tags.layer||tags.layer==='0')&&!tags.junction&&
     Object.entries(tags).every(([key,value])=>{
      if(/^(shoulder|width:|lanes:|turn:lanes)/.test(key))return false;
      if(key.startsWith('parking'))return key==='parking:both'&&value==='no'||key==='parking:lane:both'&&value==='no_parking';
      if(key.startsWith('cycleway'))return value==='no'||value==='separate';
      return true;
     });
   near(streetVisualWidth(tags),parseServiceWidth(tags.width)||(unmapped?3.7:fallback),'Preserve connector '+road.id);
   counts.retained++;
  }
 }
 ok(counts.oneLane>0&&counts.twoLanes>0&&counts.retained>0,'Missing Seattle regression coverage');
 return {counts,checks};
}
console.log('KAIST mapped connector lane width parity:',linkWidthRegression(buildStreets,streetVisualWidth,world,assert));


import {streetLaneCount} from '../systems/streets.js';
function oneWayMarkingRegression(buildStreets,streetLaneCount,world,assert){
 class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
 class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
 const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
 let checks=0;const eq=(a,b,msg)=>{assert.equal(a,b,msg);checks++};
 const render=road=>buildStreets(T,{add(){}},[road],(x,z)=>x*.01+z*.02);
 const base={highway:'primary_link',oneway:'yes',sidewalk:'no'};
 for(const direction of ['yes','1','true','-1']){
  for(const lanes of [undefined,'','2;3','2.5','0','-2']){
   const tags={...base,oneway:direction,lanes};
   eq(streetLaneCount(tags),1);
   const bins=render({id:'fixture',tags,points:[[0,0],[20,0]]});
   eq(bins.white.length,0);eq(bins.yellow.length,0);
  }
  for(const lanes of ['1','2','3']){
   const tags={...base,oneway:direction,lanes};
   eq(streetLaneCount(tags),Number(lanes));
   const bins=render({id:'fixture',tags,points:[[0,0],[20,0]]});
   eq(bins.white.length>0,lanes!=='1');eq(bins.yellow.length,0);
  }
 }
 for(const highway of ['primary','secondary','tertiary','residential','primary_link']){
  eq(streetLaneCount({highway}),2);
  eq(streetLaneCount({highway,oneway:'no'}),2);
 }
 eq(streetLaneCount({highway:'service'}),1);
 eq(streetLaneCount({...base,lanes:'12'}),8);
 let mapped=0,formerlyPainted=0;
 for(const road of world.roads){
  const tags=road.tags||{};
  if(!exteriorStreet(tags)||!['yes','1','true','-1'].includes(tags.oneway)||tags.lanes||
      !/^(primary|secondary|tertiary|residential)(?:_link)?$/.test(tags.highway||''))continue;
  const bins=render(road);
  eq(streetLaneCount(tags),1);eq(bins.white.length,0);eq(bins.yellow.length,0);
  if(tags.lane_markings!=='no')formerlyPainted++;
  mapped++;
 }
 return {checks,mapped,formerlyPainted};
}
console.log('KAIST one-way lane marking parity:',oneWayMarkingRegression(buildStreets,streetLaneCount,world,assert));

function unmappedConnectorRegression(buildStreets,streetVisualWidth,world,assert){
 class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
 class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
 const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
 let checks=0;const eq=(a,b,msg)=>{assert.equal(a,b,msg);checks++};
 const render=road=>buildStreets(T,{add(){}},[road],(x,z)=>x*.01+z*.02);
 const base={highway:'primary_link',oneway:'yes','parking:both':'no',sidewalk:'no'};
 for(const oneway of ['yes','1','true','-1']){
  eq(streetVisualWidth({...base,oneway}),3.7);
  const legacy={...base,oneway};delete legacy['parking:both'];legacy['parking:lane:both']='no_parking';
  eq(streetVisualWidth(legacy),3.7);
 }
 for(const patch of [{oneway:'no'},{oneway:'reversible'},{bridge:'yes'},{tunnel:'yes'},{covered:'yes'},{indoor:'yes'},{area:'yes'},{layer:'1'},{junction:'roundabout'},{'parking:both':'lane'},{'parking:right':'lane'},{'shoulder:right':'yes'},{'width:lanes':'3|3'},{'lanes:forward':'1'},{'turn:lanes':'right'},{'cycleway:right':'lane'},{width:'unknown'},{lanes:'2;3'}]){
  eq(streetVisualWidth({...base,...patch}),11,JSON.stringify(patch));
 }
 const unknown={...base};delete unknown['parking:both'];
 eq(streetVisualWidth(unknown),11);
 eq(streetVisualWidth({...base,width:'5 m'}),5);
 eq(Math.round(streetVisualWidth({...base,lanes:'1'})*100),345);
 eq(streetVisualWidth({...base,lanes:'2'}),6.5);
 let mapped=0,segments=0;
 for(const road of world.roads){
  if(![428090408,500504119].includes(Number(road.id)))continue;
  eq(streetVisualWidth(road.tags),3.7);
  const bins=render(road);
  eq(bins.white.length,0);eq(bins.yellow.length,0);
  eq(bins.asphalt.length>0,true);
  for(const row of bins.asphalt){eq(row[4],3.7);eq(row.every(Number.isFinite),true);segments++;}
  mapped++;
 }
 eq(mapped,2);
 return {checks,mapped,segments};
}
console.log('KAIST unmapped connector width parity:',unmappedConnectorRegression(buildStreets,streetVisualWidth,world,assert));


 // Closed OSM roundabouts must not have a missing wedge at their arbitrary
 // first/last vertex. Test actual street triangle output, including DEM clipping.
 function circularJunctionRegression(buildStreets,world,assert){
  class Geometry{attributes={};setAttribute(k,v){this.attributes[k]=v;}setIndex(v){this.index=v;}computeVertexNormals(){}computeBoundingSphere(){}}
  class Attribute{constructor(array){this.array=array;}}
  class Mesh{constructor(geometry){this.geometry=geometry;}}
  const T={BufferGeometry:Geometry,Float32BufferAttribute:Attribute,Mesh,DataTexture:class{},MeshStandardMaterial:class{}};
  let checks=0;
  const ok=(v,msg)=>{assert.ok(v,msg);checks++;};
  const h=(x,z)=>3+x*.013+z*.021;
  function render(road){
   const xs=road.points.map(p=>p[0]),zs=road.points.map(p=>p[1]);
   const lo=[Math.min(...xs)-10,Math.min(...zs)-10],hi=[Math.max(...xs)+10,Math.max(...zs)+10];
   const ground={parameters:{widthSegments:12,heightSegments:12},attributes:{position:{count:2,getX:i=>i?hi[0]:lo[0],getZ:i=>i?hi[1]:lo[1]}}};
   const meshes=[];
   buildStreets(T,{add:m=>meshes.push(m)},[road],h,ground);
   const mesh=meshes.find(m=>m.name==='DEM-draped street '+roadSurface(road.tags,true));
   ok(mesh,'Missing mapped road surface '+road.id);
   const p=mesh.geometry.attributes.position.array,idx=mesh.geometry.index;
   let area=0;
   for(let i=0;i<idx.length;i+=3){
    const [a,b,c]=idx.slice(i,i+3).map(j=>p.slice(j*3,j*3+3));
    area+=Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))/2;
   }
   ok(p.every(Number.isFinite),'Nonfinite junction vertices');
   ok(p.every((v,i)=>i%3!==1||Math.abs(v-h(p[i-1],p[i+1])-.055)<1e-8||
     Math.abs(v-h(p[i-1],p[i+1])-.047)<1e-8),'Terrain offset');
   return {area,p,idx};
  }
  const tags={highway:'residential',junction:'roundabout',oneway:'yes',lanes:'1',sidewalk:'no'};
  const square={id:0,tags,points:[[0,0],[10,0],[10,10],[0,10],[0,0]]};
  const {p,idx}=render(square);
  const cross=(a,b,q)=>(b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]);
  function contains(q){
   for(let i=0;i<idx.length;i+=3){
    const [a,b,c]=idx.slice(i,i+3).map(j=>[p[j*3],p[j*3+2]]);
    const d=[cross(a,b,q),cross(b,c,q),cross(c,a,q)];
    if(d.every(v=>v>=-1e-8)||d.every(v=>v<=1e-8))return true;
   }
   return false;
  }
  ok(contains([-1,-1]),'Closed junction seam outside wedge is missing');
  ok(!contains([5,5]),'Traffic island must remain open');
  const roads=world.roads.filter(r=>['roundabout','circular'].includes(r.tags?.junction)&&
   r.points.length>=4&&String(r.points[0])===String(r.points.at(-1)));
  ok(roads.length>0,'Missing Seattle closed junctions');
  for(const road of roads){
   const original=JSON.stringify(road);
   const first=render(road),ring=road.points.slice(0,-1);
   const shifted=[...ring.slice(1),ring[0],ring[1]];
   const rotated=render({...road,points:shifted});
   ok(Math.abs(first.area-rotated.area)<.001,'Start vertex changed pavement area '+road.id);
   ok(JSON.stringify(road)===original,'OSM coordinates mutated');
  }
  return {checks,junctions:roads.length};
 }
 console.log('KAIST circular junction terminal fan parity:',circularJunctionRegression(buildStreets,world,assert));

import {grassPaverPixels} from '../systems/streets.js';

 // KAIST open-cell paver pattern: keep the mapped footway distinct from turf.
 function grassPaverRegression(roadGrain,grassPaverPixels,roadSurface,buildStreets,world,assert){
  let checks=0;const eq=(a,b)=>{assert.equal(a,b);checks++};
  const ok=v=>{assert(v);checks++};
  const {size,bytes}=roadGrain(),pixels=grassPaverPixels(size,bytes);
  eq(pixels.length,bytes.length);
  const repeat=grassPaverPixels(size,bytes);
  let green=0;
  for(let i=0;i<pixels.length;i+=4){
   eq(pixels[i+3],255);
   if(pixels[i+1]>pixels[i]*1.2&&pixels[i+1]>pixels[i+2]*2)green++;
  }
  ok(green/(size*size)>.30&&green/(size*size)<.35);
  ok(pixels.every((v,i)=>v===repeat[i]));
  eq(roadSurface({highway:'footway',surface:'grass_paver'},false),'grassPaver');
  eq(roadSurface({highway:'footway',surface:'grass'},false),'grass');
  eq(roadSurface({highway:'footway',surface:'paving_stones'},false),'pavers');
  class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
  class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
  const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
  const roads=world.roads.filter(r=>r.tags?.surface==='grass_paver'&&exteriorStreet(r.tags));
  ok(roads.length>0);
  for(const road of roads){
   const original=JSON.stringify(road);
   const bins=buildStreets(T,{add(){}},[road],(x,z)=>x*.01+z*.02);
   ok(bins.grassPaver.length>0);eq(bins.grass.length,0);
   ok(bins.grassPaver.every(row=>row.every(Number.isFinite)&&row[4]>0&&row[5]>0));
   eq(JSON.stringify(road),original);
  }
  return {checks,mapped:roads.length,greenFraction:green/(size*size)};
 }

console.log('KAIST open-cell grass paver material:',grassPaverRegression(roadGrain,grassPaverPixels,roadSurface,buildStreets,world,assert));

 // KAIST makeWay multilane width parity. Use mapped Seattle arterials and
 // fallback street meshes; preserve explicit widths and ambiguous cross sections.
 function multilaneArterialRegression(streetVisualWidth,buildStreets,world,assert){
  const base={highway:'secondary',oneway:'yes',lanes:'3',sidewalk:'no'};
  let checks=0,mapped=0;
  const near=(actual,expected)=>{assert(Math.abs(actual-expected)<1e-9);checks++};
  const ok=v=>{assert(v);checks++};
  near(streetVisualWidth(base),9.76);
  near(streetVisualWidth({...base,lanes:'4'}),12.88);
  near(streetVisualWidth({...base,oneway:'-1'}),9.76);
  near(streetVisualWidth({...base,width:'11 m'}),11);
  for(const patch of [{width:'unknown'},{bridge:'yes'},{tunnel:'yes'},
   {oneway:'no'},{lanes:'3;4'},{'cycleway:right':'lane'},{'parking:right':'lane'},
   {'shoulder:right':'yes'},{'lanes:bus':'1'},{busway:'lane'},
   {junction:'roundabout'},{layer:'1'}])near(streetVisualWidth({...base,...patch}),9);
  class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
  class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
  const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
  for(const road of world.roads){
   const t=road.tags||{};
   if(!/^(primary|secondary|tertiary)$/.test(t.highway)||
      !['yes','1','true','-1'].includes(t.oneway)||t.width!=null||
      !['3','4'].includes(String(t.lanes))||t.service||t.junction||
      ['bridge','tunnel','indoor','area','covered'].some(k=>t[k]&&t[k]!=='no')||
      t.layer&&t.layer!=='0'||
      Object.keys(t).some(k=>/^(parking|shoulder|width:|lanes:|busway)/.test(k)||
       k.startsWith('cycleway')&&!['no','separate'].includes(t[k])))continue;
   const expected=Number(t.lanes)*3.12+.4,original=JSON.stringify(road);
   near(streetVisualWidth(t),expected);
   const bins=buildStreets(T,{add(){}},[road],(x,z)=>x*.01+z*.02);
   const surface=[...bins.asphalt,...bins.concrete];
   ok(surface.length>0);
   ok(surface.every(row=>Math.abs(row[4]-expected)<1e-9&&row.every(Number.isFinite)));
   ok(JSON.stringify(road)===original);
   mapped++;
  }
  ok(mapped>0);
  return {checks,mapped};
 }
 console.log('KAIST multilane Seattle arterial parity:',multilaneArterialRegression(streetVisualWidth,buildStreets,world,assert));

 // KAIST laneLines access-way marking parity: the mapped lane count alone
 // does not establish visible paint on driveways or parking aisles.
 function accessWayMarkingRegression(buildStreets,world,assert){
  class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
  class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
  const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
  let checks=0,mapped=0;
  const eq=(a,b,msg)=>{assert.equal(a,b,msg);checks++};
  const ok=(a,msg)=>{assert.ok(a,msg);checks++};
  const render=road=>buildStreets(T,{add(){}},[road],(x,z)=>x*.01+z*.02);
  const base={highway:'service',service:'driveway',oneway:'yes',lanes:'2',sidewalk:'no'};
  const fixture=tags=>({id:'fixture',tags,points:[[0,0],[20,0]]});
  for(const service of ['driveway','parking_aisle']){
   for(const direction of ['yes','-1','no']){
    const tags={...base,service,oneway:direction,lanes:direction==='no'?'4':'2'};
    const bins=render(fixture(tags));
    eq(bins.white.length,0,'Unconfirmed access paint');
    eq(bins.yellow.length,0);
    ok(bins.asphalt.length>0);
    ok(render(fixture({...tags,lane_markings:'yes'})).white.length>0);
    ok(render(fixture({...tags,'turn:lanes:forward':'left|through'})).white.length>0);
    eq(render(fixture({...tags,lane_markings:'no','turn:lanes':'left|right'})).white.length,0);
   }
  }
  ok(render(fixture({...base,service:'alley'})).white.length>0);
  ok(render(fixture({...base,highway:'residential',service:undefined})).white.length>0);
  for(const road of world.roads){
   const tags=road.tags||{};
   if(tags.highway!=='service'||!['driveway','parking_aisle'].includes(tags.service)||
    tags.lane_markings!=null||Object.keys(tags).some(k=>k.startsWith('turn:lanes'))||
    ['yes','building_passage'].includes(tags.tunnel)||
    !(Number(tags.lanes)>=3||Number(tags.lanes)>=2&&['yes','1','true','-1'].includes(tags.oneway)))continue;
   const before=JSON.stringify(road),bins=render(road),explicit=render({...road,tags:{...tags,lane_markings:'yes'}});
   eq(bins.white.length,0,'Unconfirmed access paint '+road.id);
   eq(bins.yellow.length,0);
   ok(bins.asphalt.length+bins.concrete.length>0,'Missing access pavement '+road.id);
   eq(JSON.stringify(bins.asphalt),JSON.stringify(explicit.asphalt));
   eq(JSON.stringify(bins.concrete),JSON.stringify(explicit.concrete));
   eq(JSON.stringify(road),before);
   mapped++;
  }
  ok(mapped>0,'Missing mapped access ways');
  return {checks,mapped};
 }
 console.log('KAIST unconfirmed driveway paint parity:',accessWayMarkingRegression(buildStreets,world,assert));

// The walking corridor must match the rendered width even when a refreshed
// reviewed OSM bridge acquires a separately mapped sidewalk or width tag.
{
 const h=(x,z)=>12+.1*x,road={id:4921383,tags:{highway:'footway',bridge:'yes',layer:'1'},points:[[0,0],[10,0]]};
 for(const tags of [{},{footway:'sidewalk'},{footway:'sidewalk',segregated:'yes'},{footway:'sidewalk',segregated:'no'},{footway:'sidewalk',segregated:'yes',width:'6 ft'},{footway:'sidewalk',width:'invalid'},{width:'0.5 m'}]){
  const r={...road,tags:{...road.tags,...tags}},expected=streetVisualWidth(r.tags),decks=createBridgeDecks([r],h),d=decks.get(String(r.id));
  if(expected<=.8){assert(!d);continue;}
  assert.equal(d.width,expected);
  assert.equal(advanceBridgeWalk(decks,null,[0,0],[.3,0],h).id,d.id);
  assert.equal(advanceBridgeWalk(decks,d.id,[5,0],[5,expected/2-.41],h).id,d.id);
  assert(advanceBridgeWalk(decks,d.id,[5,0],[5,expected/2],h).blocked);
  assert(Math.abs(d.deck(5,0)-12.5)<1e-9);
 }
 console.log('Bridge renderer and walking corridor width parity passed');
}


// A reviewed bridge remains a solid surface when OSM crossing tags change.
// KAIST makeWay separates its physical ribbon from lane marking overlays.
{
 class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
 class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
 const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
 const height=(x,z)=>12+.1*x;
 for(const [id,kind,extra] of [[4921383,'footway',{footway:'crossing'}],[160546651,'footway',{footway:'crossing'}],[4704942,'cycleway',{cycleway:'crossing'}]]){
  for(const marking of ['zebra','ladder','lines','surface']){
   const road={id,points:[[0,0],[6,0]],tags:{highway:kind,bridge:'yes',layer:'1',...extra,'crossing:markings':marking}};
   const decks=createBridgeDecks([road],height),d=decks.get(String(id));
   assert(d);
   const bins=buildStreets(T,{add(){}},[road],height,null,null,decks);
   const base=bins[kind==='cycleway'?'asphalt':'concrete'];
   assert.equal(base.length,1,'missing physical deck '+id+' '+marking);
   assert.equal(base[0][4],d.width);
   // Compare the nominal box top to the walking plane at its midpoint.
   assert(Math.abs(base[0][1]+.02-(d.deck(3,0)+.062))<1e-9);
   assert.equal(bins.railLower.length,2);
   assert.equal(bins.railUpper.length,2);
   assert.equal(advanceBridgeWalk(decks,null,[0,0],[.3,0],height).id,d.id);
   if(marking!=='surface')assert(bins.white.length>0);
  }
 }
 const ground={id:1,points:[[0,0],[6,0]],tags:{highway:'footway',footway:'crossing','crossing:markings':'zebra'}};
 const bins=buildStreets(T,{add(){}},[ground],height);
 assert.equal(bins.concrete.length,0);
 assert(bins.white.length>0);
 console.log('Reviewed bridge surface and crossing paint parity passed');
}

// Open reviewed-span rails reuse KAIST's generic border profile, not a
// surveyed Seattle railing. Confirm slope, spacing, and unchanged collision.
{
 class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
 class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
 const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
 for(const [id,highway] of [[4921383,'footway'],[160546651,'footway'],[4704942,'cycleway']]){
  for(const [a,b] of [[[0,0],[6,0]],[[6,0],[0,0]],[[0,0],[0,6]],[[0,0],[12,9]]]){
   const h=(x,z)=>12+.12*x-.08*z;
   const road={id,points:[a,b],tags:{highway,bridge:'yes',layer:'1'}};
   const decks=createBridgeDecks([road],h),d=decks.get(String(id));
   const bins=buildStreets(T,{add(){}},[road],h,null,null,decks);
   assert.equal(bins.rail.length,0);
   assert.equal(bins.railLower.length,2*Math.ceil(d.length/8));
   assert.equal(bins.railUpper.length,bins.railLower.length);
   assert(bins.railPost.length>=4);
   for(const [x,y,z,,w,l,pitch] of bins.railPost){
    assert(Math.abs(y-(d.deck(x,z)+.062+1.11/2))<1e-9);
    assert(Math.abs(Math.abs(d.lateral(x,z))-(d.width/2-.08))<1e-9);
    assert.equal(w,.11);assert.equal(l,.11);assert.equal(pitch,0);
   }
   for(const [name,lift] of [['railLower',.062+.48+.055/2],['railUpper',.062+1.08+.085/2]]){
    for(const [x,y,z] of bins[name])assert(Math.abs(y-d.deck(x,z)-lift)<1e-9);
   }
   for(const side of [-1,1]){
    const stations=bins.railPost.filter(p=>Math.sign(d.lateral(p[0],p[2]))===side).map(p=>d.station(p[0],p[2])).sort((a,b)=>a-b);
    assert(Math.abs(stations[0])<1e-9);
    assert(Math.abs(stations.at(-1)-d.length)<1e-9);
    assert(stations.every((v,i)=>!i||v-stations[i-1]<=2.47));
   }
   const m=[(a[0]+b[0])/2,(a[1]+b[1])/2],u=(b[0]-a[0])/d.length,v=(b[1]-a[1])/d.length;
   assert(advanceBridgeWalk(decks,d.id,m,[m[0]-v*d.width/2,m[1]+u*d.width/2],h).blocked);
  }
 }
 const unreviewed={id:999,points:[[0,0],[6,0]],tags:{highway:'footway',bridge:'yes',layer:'1'}};
 const legacy=buildStreets(T,{add(){}},[unreviewed]);
 assert.equal(legacy.rail.length,2);assert.equal(legacy.railPost.length,0);
 console.log('KAIST open bridge railing geometry and walking corridor parity passed');
}


 // SNU layer-aware road matching: shared x/z alone does not make two
 // grade-separated OSM ways a crossing. Synthetic tags exercise the
 // renderer without asserting surveyed Seattle geometry.
 {
  class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
  class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
  const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
  const run=roads=>buildStreets(T,{add(){}},roads,(x,z)=>.03*x+.01*z);
  for(const reverse of [false,true]){
   const points=[[0,0],[12,0]];
   if(reverse)points.reverse();
   const road={id:1,points,tags:{highway:'primary',lanes:'2'}};
   const crossing={id:2,points:[[0,0],[0,5]],tags:{highway:'footway',footway:'crossing','crossing:markings':'zebra'}};
   for(const [roadTags,crossingTags,match] of [
    [{},{},true],[{layer:'0'},{layer:0},true],[{layer:'1'},{layer:1},true],
    [{layer:'-1'},{layer:'-1'},true],[{layer:'1'},{},false],
    [{},{layer:'1'},false],[{layer:'-1'},{layer:'1'},false],
    [{bridge:'yes'},{},false],[{},{bridge:'yes'},false],
    [{bridge:'no'},{layer:'0'},true],[{layer:'1;2'},{layer:'1;2'},false],
    [{},{layer:''},false],[{},{tunnel:'yes'},false]
   ]){
    const r={...road,tags:{...road.tags,...roadTags}};
    const c={...crossing,tags:{...crossing.tags,...crossingTags}};
    const baseline=run([r]).yellow,combined=run([r,c]).yellow;
    assert(baseline.length>0);
    if(match){
     assert.notDeepEqual(combined,baseline);
     assert(Math.min(...combined.map(b=>b[0]))>Math.min(...baseline.map(b=>b[0])));
    }else assert.deepEqual(combined,baseline);
    if(crossingTags.tunnel!=='yes')assert(run([r,c]).white.length>0);
   }
  }
  console.log('SNU layer-aware crossing paint clearance passed');
 }


// KAIST campus-roads.js laneLines (blob 5cb227c85e1e7312c2d4a200917fa165273721f0)
// also excludes default paint on living streets. Seattle's explicit marking
// evidence still wins. Synthetic cases are not observations of local paint.
{
 class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
 class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
 const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
 const render=(tags,points,id=1)=>buildStreets(T,{add(){}},[{id,tags,points}],(x,z)=>.03*x+.01*z);
 let cases=0,mapped=0;
 for(const points of [[[0,0],[20,0]],[[20,0],[0,0]],[[0,0],[7,0],[20,3]]]){
  for(const direction of ['yes','-1','no']){
   const tags={highway:'living_street',oneway:direction,lanes:direction==='no'?'4':'2',sidewalk:'no'};
   const bins=render(tags,points),explicit=render({...tags,lane_markings:'yes'},points);
   assert.equal(bins.white.length,0);
   assert.equal(bins.yellow.length,0);
   assert(bins.asphalt.length>0);
   assert.deepEqual(bins.asphalt,explicit.asphalt);
   assert(explicit.white.length>0);
   assert(render({...tags,'turn:lanes:forward':'left|through'},points).white.length>0);
   assert.equal(render({...tags,lane_markings:'no','turn:lanes':'left|right'},points).white.length,0);
   assert(render({...tags,highway:'service',service:'alley'},points).white.length>0);
   assert(render({...tags,highway:'residential'},points).white.length>0);
   cases++;
  }
 }
 for(const {id,tags={},points} of world.roads){
  if(tags.highway!=='living_street'||tags.lane_markings!=null||
     Object.keys(tags).some(k=>k.startsWith('turn:lanes'))||
     ['yes','building_passage'].includes(tags.tunnel)||points.length<2)continue;
  const before=JSON.stringify({tags,points});
  const bins=render(tags,points,id),explicit=render({...tags,lane_markings:'yes'},points,id);
  assert.equal(bins.white.length,0,'Unconfirmed living-street paint '+id);
  assert.equal(bins.yellow.length,0);
  for(const kind of ['asphalt','concrete','pavers','brick','gravel','earth','wood','grass','grassPaver','walk','curb'])
   assert.deepEqual(bins[kind],explicit[kind]);
  assert.equal(JSON.stringify({tags,points}),before);
  mapped++;
 }
 console.log('KAIST shared-space marking guard:',{cases,mapped});
}


// Extend the existing KAIST-derived streetLaneCount guard to two-way roads.
// These synthetic values test malformed/ambiguous tags, not local paint surveys.
function ambiguousTwoWayLaneRegression(buildStreets,streetLaneCount,assert){
 class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
 class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
 const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
 let checks=0;
 const eq=(a,b,msg)=>{assert.equal(a,b,msg);checks++};
 const render=tags=>buildStreets(T,{add(){}},[{id:1,tags,points:[[0,0],[7,0],[20,3]]}],(x,z)=>.03*x+.01*z);
 for(const highway of ['primary','residential','service','living_street']){
  for(const direction of [undefined,'no']){
   const tags={highway,oneway:direction,sidewalk:'no'};
   const expected=['primary','residential'].includes(highway)?2:1;
   const fallback=render(tags);
   eq(streetLaneCount(tags),expected);
   for(const lanes of ['3;4','3.5','4 lanes','-2','0','1e2','unknown','']){
    const input={...tags,lanes};
    eq(streetLaneCount(input),expected,JSON.stringify(input));
    assert.deepEqual(render(input),fallback);checks++;
   }
   for(const lanes of ['1','2','3','4','12']){
    eq(streetLaneCount({...tags,lanes}),Math.min(8,Number(lanes)));
   }
  }
 }
 return checks;
}
console.log('KAIST integer lane guard for two-way roads:',ambiguousTwoWayLaneRegression(buildStreets,streetLaneCount,assert));


// OSM junction=roundabout implies oneway=yes; circular junctions do not.
// Synthetic geometry checks only: not assertions about surveyed lane paint.
import {streetDirection} from '../systems/streets.js';
function roundaboutPaintRegression(buildStreets,streetDirection,streetLaneCount,sharedTurnBounds,sharrowDirections,assert){
 class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
 class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
 const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
 const points=[[0,0],[6,0],[6,6],[0,6],[0,0]];
 let checks=0;
 const eq=(a,b,msg)=>{assert.deepEqual(a,b,msg);checks++};
 const render=tags=>buildStreets(T,{add(){}},[{id:1,tags,points}],(x,z)=>.03*x+.01*z);
 for(const highway of ['primary','secondary','tertiary','residential','service']){
  const base={highway,junction:'roundabout',width:'6',sidewalk:'no',cycleway:'shared_lane'};
  for(const lanes of [undefined,'1','2','3','3;4']){
   const implicit={...base,lanes};
   const explicit={...implicit,oneway:'yes'};
   eq(streetDirection(implicit),1);
   eq(streetLaneCount(implicit),streetLaneCount(explicit));
   eq(sharrowDirections(implicit),[1]);
   const bins=render(implicit);
   eq(bins,render(explicit));
   eq(bins.yellow.length,0);
   eq(bins.asphalt.length>0,true);
   const no={...implicit,oneway:'no'};
   eq(streetDirection(no),0);
   eq(sharrowDirections(no),[1,-1]);
   eq(render(no),render({...no,junction:'circular'}));
   eq(streetDirection({...implicit,oneway:'-1'}),-1);
   eq(sharrowDirections({...implicit,oneway:'-1'}),[-1]);
   eq(streetDirection({...implicit,junction:'circular'}),0);
   eq(streetDirection({...implicit,oneway:'reversible'}),0);
  }
 }
 const shared={'lanes:forward':'1','lanes:backward':'1','lanes:both_ways':'1','turn:lanes:both_ways':'left'};
 eq(sharedTurnBounds({...shared,junction:'roundabout'},3,9),null);
 eq(sharedTurnBounds({...shared,junction:'circular'},3,9).map(v=>Math.round(v*100)/100),[-1.5,1.5]);
 return checks;
}
console.log('OSM roundabout one-way paint assertions:',roundaboutPaintRegression(buildStreets,streetDirection,streetLaneCount,sharedTurnBounds,sharrowDirections,assert));

 
// Width and paint must consume the same SNU-derived OSM direction adapter.
// The KAIST lane-width formula is an estimate, not a surveyed road width.
function roundaboutWidthRegression(streetVisualWidth,buildStreets,assert){
 class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
 class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
 const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
 const points=[[0,0],[10,0],[10,10],[0,10],[0,0]];
 let checks=0;
 const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
 for(const highway of ['primary','secondary','tertiary','residential','service','primary_link','motorway_link','footway']){
  for(const lanes of [undefined,'1','2','3','4','2;3']){
   for(const extra of [{},{width:'5 m'},{bridge:'yes'},{tunnel:'yes'},{service:'driveway'},{'parking:right':'lane'},{layer:'1'},{width:'unknown'}]){
    const tags={highway,lanes,junction:'roundabout',...extra};
    eq(streetVisualWidth(tags),streetVisualWidth({...tags,oneway:'yes'}));
   }
  }
 }
 const base={highway:'residential',junction:'roundabout',lanes:'1',sidewalk:'no'};
 eq(Math.round(streetVisualWidth(base)*100),345);
 eq(streetVisualWidth({...base,lanes:'2'}),6.5);
 eq(streetVisualWidth({...base,oneway:'no'}),6);
 eq(streetVisualWidth({...base,oneway:'reversible'}),6);
 eq(streetVisualWidth({...base,junction:'circular'}),6);
 eq(streetVisualWidth({...base,width:'5 m'}),5);
 eq(streetVisualWidth({...base,bridge:'yes'}),6);
 eq(streetVisualWidth({...base,'parking:right':'lane'}),6);
 const render=tags=>buildStreets(T,{add(){}},[{id:1,tags,points}],(x,z)=>.03*x+.01*z);
 eq(render(base),render({...base,oneway:'yes'}));
 const bins=render(base);
 eq(bins.asphalt.length>0,true);
 eq(bins.asphalt.every(row=>Math.abs(row[4]-3.45)<1e-8),true);
 return checks;
}
console.log('OSM roundabout width and paint parity:',roundaboutWidthRegression(streetVisualWidth,buildStreets,assert));


 // Motorways imply one-way; motorway_link requires its own direction tag.
 // Reuse the existing SNU direction adapter and KAIST lane paint.
 function motorwayDirectionRegression(streetDirection,streetLaneCount,buildStreets,assert){
  class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
  class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
  const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
  let checks=0;
  const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
  const render=tags=>buildStreets(T,{add(){}},[{id:123,tags,points:[[0,0],[12,0],[24,3]]}],(x,z)=>.02*x-.01*z);
  for(const highway of ['motorway','motorway_link','trunk','trunk_link','primary','residential','cycleway']){
   for(const junction of [undefined,'roundabout','circular']){
    for(const oneway of [undefined,'yes','1','true','-1','no','0','false','reversible','alternating']){
     const tags={highway,junction,oneway};
     const expected=oneway==='-1'?-1:['yes','1','true'].includes(oneway)?1:oneway==null&&(highway==='motorway'||junction==='roundabout')?1:0;
     eq(streetDirection(tags),expected);
    }
   }
  }
  for(const lanes of ['1','2','3','4','8',undefined,'2;3']){
   const tags={highway:'motorway',lanes,sidewalk:'no'};
   eq(streetLaneCount(tags),streetLaneCount({...tags,oneway:'yes'}));
   const bins=render(tags);
   eq(bins,render({...tags,oneway:'yes'}));
   eq(bins.yellow.length,0);
   eq(bins.white.length>0,['2','3','4','8'].includes(lanes));
   eq(render({...tags,oneway:'-1'}),bins);
   eq(render({...tags,oneway:'no'}).yellow.length>0,['2','3','4','8'].includes(lanes));
  }
  const ramp={highway:'motorway_link',lanes:'2',sidewalk:'no'};
  eq(render(ramp),render({...ramp,oneway:'no'}));
  eq(render(ramp).yellow.length>0,true);
  eq(render({...ramp,oneway:'yes'}).yellow.length,0);
  return checks;
 }

console.log('OSM motorway direction and paint:',motorwayDirectionRegression(streetDirection,streetLaneCount,buildStreets,assert));


 // KAIST laneLines uses one of the lane boundaries as the opposing divider.
 // Synthetic odd-lane fixtures, not a survey of Seattle's direction split.
 function oddLaneDividerRegression(buildStreets,opposingLaneDivider,assert){
  class Object3D{constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){}}}updateMatrix(){}}
  class InstancedMesh{setMatrixAt(){}computeBoundingSphere(){}}
  const T={DataTexture:class{},MeshStandardMaterial:class{},BoxGeometry:class{},InstancedMesh,Object3D};
  let checks=0;
  const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
  const close=(a,b)=>eq(Math.abs(a-b)<1e-8,true);
  for(const lanes of [3,5,7]){
   const width=lanes*3,tags={highway:'secondary',lanes:String(lanes),width:String(width),sidewalk:'no'};
   const center=-1.5;
   close(opposingLaneDivider(tags,lanes,width),center);
   for(const [ux,uz] of [[1,0],[0,1],[-1,0],[0,-1]]){
    const render=t=>buildStreets(T,{add(){}},[{id:1,tags:t,points:[[0,0],[ux*6,uz*6]]}]);
    const bins=render(tags),offsets=k=>bins[k].map(([x,,z])=>-uz*x+ux*z);
    const yellow=offsets('yellow'),white=offsets('white');
    eq(yellow.length,2);close(yellow[0],center-.1);close(yellow[1],center+.1);
    eq(white.length,lanes-2);eq(white.every(x=>Math.abs(x-center)>.25),true);
    eq(render({...tags,oneway:'yes'}).yellow.length,0);
    eq(render({...tags,lane_markings:'no'}).white.length,0);
    eq(render({...tags,lane_markings:'no'}).yellow.length,0);
    eq(render({...tags,oneway:'no'}),bins);
   }
   for(const extra of [{'lanes:forward':'invalid'},{'lanes:both_ways':'1'},{'turn:lanes:both_ways':'left'},{oneway:'reversible'},{oneway:'alternating'},{oneway:'yes'},{'oneway:conditional':'yes @ (Mo-Fr)'}])
    close(opposingLaneDivider({...tags,...extra},lanes,width),0);
   close(opposingLaneDivider({...tags,'lanes:forward':String(Math.floor(lanes/2))},lanes,width),1.5);
  }
  for(const lanes of [2,4,6,8])close(opposingLaneDivider({lanes:String(lanes)},lanes,lanes*3),0);
  return checks;
 }
 console.log('KAIST odd lane divider geometry:',oddLaneDividerRegression(buildStreets,opposingLaneDivider,assert));


// SNU wetness should reach the existing separately built N22 geometry.
// Exercise the scene builder with real Three materials and the actual mapped
// crossing; only the DEM height function is synthetic for this regression.
{
 const {n22CrossingProfile}=await import('../systems/streets.js');
 const T=await import('three');
 const mapped=world.roads.find(r=>Number(r.id)===475752925);
 assert(mapped,'mapped N22 crossing');
 let checks=0;
 const check=(value,msg)=>{assert(value,msg);checks++;};
 const near=(a,b)=>Math.abs(a-b)<1e-9;
 for(const road of [mapped,{id:475752925,points:[[-5,0],[0,0],[5,0]],tags:{highway:'footway',footway:'crossing'}}]){
  const profile=n22CrossingProfile([road]);check(profile,'valid N22 profile');
  const h=(x,z)=>.01*x+.004*z;
  const xs=road.points.map(p=>p[0]),zs=road.points.map(p=>p[1]);
  const lo=[Math.min(...xs)-12,Math.min(...zs)-12],hi=[Math.max(...xs)+12,Math.max(...zs)+12];
  const ground={parameters:{widthSegments:8,heightSegments:8},attributes:{position:{count:2,getX:i=>i?hi[0]:lo[0],getZ:i=>i?hi[1]:lo[1]}}};
  const scene=new T.Scene(),wet=createStreetWetness();
  buildStreets(T,scene,[road],h,ground,wet,new Map(),profile);
  const group=scene.getObjectByName('N22 raised crossing and tactile paving');
  check(group?.children.length===5,'five existing crossing meshes');
  const entries=group.children.map(mesh=>({mesh,dry:mesh.material.color.toArray(),rough:mesh.material.roughness,positions:Array.from(mesh.geometry.attributes.position.array)}));
  for(const [dt,rain,amount] of [[5,.65,.5],[5,.65,1],[50,0,.5],[51,0,0]]){
   wet.update(dt,rain);check(near(wet.stats().wet,amount),'wet amount');
   for(const {mesh,dry,rough,positions} of entries){
    const concrete=['Concrete crossing deck','Sloped approaches to crossing'].includes(mesh.name);
    const white=mesh.name==='Paired white crosswalk bars';
    const dark=concrete?.3:white?.15:0;
    check(mesh.material.color.toArray().every((v,i)=>near(v,dry[i]*(1-dark*amount))),mesh.name+' tint');
    check(near(mesh.material.roughness,rough-(concrete?.45:0)*amount),mesh.name+' roughness');
    assert.deepEqual(Array.from(mesh.geometry.attributes.position.array),positions);checks++;
   }
  }
  const dryScene=new T.Scene();
  buildStreets(T,dryScene,[road],h,ground,null,new Map(),profile);
  check(dryScene.getObjectByName(group.name)?.children.length===5,'optional wetness controller');
 }
 console.log('SNU N22 crossing material rain/dry assertions:',checks);
}

 
// KAIST duplicate-station filtering before the UW bend fan: use actual
// Three.js meshes on a sloped DEM. Exact repeats cannot remove outer paving
// wedges or alter paint phase. Keep the raw OSM array and short segments.
{
 const {streetRibbonPoints,buildStreets}=await import('../systems/streets.js');
 const T=await import('three');
 const points=[[-6,-4],[0,-4],[0,4],[6,4]];
 const duplicate=[points[0],points[0],points[1],points[1],points[1],points[2],points[3],points[3]];
 const snapshot=JSON.stringify(duplicate);
 assert.deepEqual(streetRibbonPoints(duplicate),points);
 const short=[[0,0],[.002,0],[.002,0],[.003,0]];
 assert.deepEqual(streetRibbonPoints(short),[short[0],short[1],short[3]]);
 const round=[...points,points[0]];
 assert.deepEqual(streetRibbonPoints(round),round);
 const h=(x,z)=>.03*x+.02*z;
 const ground=new T.PlaneGeometry(40,40,10,10);ground.rotateX(-Math.PI/2);
 const render=(p,sidewalk='no')=>{
  const scene=new T.Scene();
  buildStreets(T,scene,[{id:1,tags:{highway:'residential',lanes:'2',width:'6',sidewalk},points:p}],h,ground);
  const meshes=scene.children.filter(m=>m.name.startsWith('DEM-draped street '));
  assert(meshes.some(m=>m.name==='DEM-draped street asphalt'));
  return meshes.map(m=>({name:m.name,position:Array.from(m.geometry.attributes.position.array),index:Array.from(m.geometry.index.array)}));
 };
 assert.deepEqual(render(duplicate),render(points));
 assert.equal(JSON.stringify(duplicate),snapshot);
 // At-grade strips accept 1 mm segments, so an outer bend must use the
 // same minimum. Check an exposed point in the actual indexed asphalt
 // triangles, rather than relying on the vertex count of overlapping strips.
 const covers=(mesh,x,z)=>{
  const {position,index}=mesh;
  const cross=(a,b)=>(position[b*3]-position[a*3])*(z-position[a*3+2])-
   (position[b*3+2]-position[a*3+2])*(x-position[a*3]);
  for(let i=0;i<index.length;i+=3){
   const [a,b,c]=index.slice(i,i+3);
   const signs=[cross(a,b),cross(b,c),cross(c,a)];
   if(signs.every(v=>v>1e-7)||signs.every(v=>v< -1e-7))return true;
  }
  return false;
 };
 for(const side of [-1,1])for(const length of [.002,.02,.049,1]){
  const p=[[-5,0],[0,0],[0,side*length],[0,side*5]];
  for(const path of [p,[...p].reverse()]){
   const asphalt=render(path).find(m=>m.name==='DEM-draped street asphalt');
   assert(covers(asphalt,1.13,-side*.91),'outer bend coverage at '+length+' m');
  }
 }
 // SNU sidewalkStrip/arcPts adaptation: sample the exposed outside band
 // rather than only counting geometry. OSM side tags follow stored direction.
 for(const side of [-1,1])for(const length of [.002,5]){
  const p=[[-5,0],[0,0],[0,side*length],[0,side*8]];
  for(const reverse of [false,true]){
   const path=reverse?[...p].reverse():p;
   const outer=(reverse?-side:side)===1?'left':'right';
   const inner=outer==='left'?'right':'left';
   const withWalk=render(path,outer),withoutWalk=render(path,inner);
   for(const [kind,radius] of [['walk',4.1],['curb',3.075]]){
    const x=radius*Math.cos(.62),z=-side*radius*Math.sin(.62);
    assert(covers(withWalk.find(m=>m.name==='DEM-draped street '+kind),x,z),kind+' outside bend');
    assert(!covers(withoutWalk.find(m=>m.name==='DEM-draped street '+kind),x,z),kind+' absent on unmapped side');
   }
   assert.deepEqual(withWalk.find(m=>m.name==='DEM-draped street asphalt'),render(path).find(m=>m.name==='DEM-draped street asphalt'));
  }
 }
 console.log('KAIST repeated-station adaptation: exact sloped street mesh and lane paint equality passed');
}


// SNU station-based crossing clearance: a surveyed crossing width is not
// assumed. The existing visual gap must extend across intervening OSM nodes.
{
 const {crossingPaintMargins,buildStreets}=await import('../systems/streets.js');
 const T=await import('three');
 const path=[[0,0],[.25,0],[.5,0],[1,0],[2,0],[4,0],[8,0]];
 const gaps=p=>p[0]===0?1.54:p[0]===4?1.54:0;
 const near=(a,b)=>assert(Math.abs(a-b)<1e-9);
 for(const points of [path,[...path].reverse()]){
  const station=[0];
  for(let i=1;i<points.length;i++)station.push(station[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
  const margins=crossingPaintMargins(points,gaps,.001);
  for(let i=0;i<margins.length;i++){
   const expectedLeft=Math.max(0,...points.slice(0,i+1).map((p,j)=>gaps(p)-station[i]+station[j]));
   const expectedRight=Math.max(0,...points.slice(i+1).map((p,j)=>gaps(p)-station[j+i+1]+station[i+1]));
   near(margins[i][0],expectedLeft);
   near(margins[i][1],station[i+1]-station[i]-expectedRight);
  }
 }
 const ground=new T.PlaneGeometry(40,40,10,10);ground.rotateX(-Math.PI/2);
 const crossing={id:2,points:[[0,0],[0,5]],tags:{highway:'footway',footway:'crossing',width:'2','crossing:markings':'zebra'}};
 const render=(points,layer,drape)=>{
  const road={id:1,points,tags:{highway:'primary',lanes:'2',sidewalk:'no',layer}};
  const scene=new T.Scene();
  const bins=buildStreets(T,scene,[road,crossing],()=>0,drape?ground:null);
  if(!drape)return Math.min(...bins.yellow.map(b=>b[0]-b[5]/2));
  const mesh=scene.children.find(m=>m.name==='DEM-draped street yellow');
  assert(mesh,'Missing centreline mesh');
  const p=mesh.geometry.attributes.position;
  return Math.min(...Array.from({length:p.count},(_,i)=>p.getX(i)));
 };
 for(const points of [path,[...path].reverse()])for(const drape of [false,true]){
  assert(Math.abs(render(points,'0',drape)-1.54)<1e-5,'Crossing gap must reach beyond the nearest short leg');
  assert(Math.abs(render(points,'1',drape))<1e-5,'Other OSM layers must not inherit crossing clearance');
 }
 console.log('SNU station-based multi-segment crossing clearance passed');
}


// A closed OSM roundabout's repeated endpoint is an artificial station seam.
// A crossing near either side must clear paint on both sides of the seam.
{
 const {crossingPaintMargins,buildStreets}=await import('../systems/streets.js');
 const T=await import('three');
 const path=[[0,0],[.25,0],[3,0],[3,2],[0,2],[0,0]];
 const gap=p=>p[0]===.25&&p[1]===0?1.54:0;
 for(const points of [path,[...path].reverse()]){
  const station=[0];
  for(let i=1;i<points.length;i++)station.push(station[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
  const total=station.at(-1),margins=crossingPaintMargins(points,gap,.001);
  const wrap=d=>d<0?d+total:d;
  for(let i=0;i<margins.length;i++){
   const left=Math.max(0,...points.map((p,j)=>gap(p)-wrap(station[i]-station[j])));
   const right=Math.max(0,...points.map((p,j)=>gap(p)-wrap(station[j]-station[i+1])));
   assert(Math.abs(margins[i][0]-left)<1e-9);
   assert(Math.abs(margins[i][1]-(station[i+1]-station[i]-right))<1e-9);
  }
 }
 const ground=new T.PlaneGeometry(20,20,10,10);ground.rotateX(-Math.PI/2);
 const crossing={id:2,points:[[.25,0],[.25,-4]],tags:{highway:'footway',footway:'crossing',width:'2','crossing:markings':'zebra'}};
 const tailPaint=(layer,drape)=>{
  const road={id:1,points:path,tags:{highway:'primary',junction:'roundabout',lanes:'2',width:'6',sidewalk:'no',layer}};
  const scene=new T.Scene();
  const bins=buildStreets(T,scene,[road,crossing],()=>0,drape?ground:null);
  const inTail=(x,z)=>Math.abs(x)<.06&&z>.2&&z<1.1;
  if(!drape)return bins.white.some(b=>inTail(b[0],b[2]));
  const mesh=scene.children.find(m=>m.name==='DEM-draped street white');
  assert(mesh,'Missing crossing paint');
  const p=mesh.geometry.attributes.position;
  return Array.from({length:p.count},(_,i)=>inTail(p.getX(i),p.getZ(i))).some(Boolean);
 };
 for(const drape of [false,true]){
  assert(!tailPaint('0',drape),'Paint must not reach a same-layer crossing through the closed-way seam');
  assert(tailPaint('1',drape),'Other OSM layers retain their lane dash at the seam');
 }
 console.log('Closed OSM station seam crossing paint regression passed');
}

 
// Whole bicycle symbols use the same SNU station clearance as lane paint.
// Keep the mapped road geometry and layer-specific crossing behavior.
{
 const {sharrowFitsPaint,buildStreets}=await import('../systems/streets.js');
 const T=await import('three');
 assert(sharrowFitsPaint(12,0,14));
 assert(!sharrowFitsPaint(12,0,11.16));
 assert(!sharrowFitsPaint(12,11,14));
 assert(!sharrowFitsPaint(12,0,13.3));
 const ground=new T.PlaneGeometry(120,40,60,20);ground.rotateX(-Math.PI/2);
 const crossing={id:2,points:[[14,0],[14,5]],tags:{highway:'footway',footway:'crossing',width:'4','crossing:markings':'zebra'}};
 const count=(shared,layer,includeCrossing)=>{
  const road={id:9,points:[[0,0],[14,0],[50,0]],tags:{name:'Stevens Way',highway:'secondary',lanes:'2',width:'6',sidewalk:'no',layer,...(shared?{cycleway:'shared_lane'}:{})}};
  const scene=new T.Scene();
  buildStreets(T,scene,includeCrossing?[road,crossing]:[road],()=>0,ground);
  return scene.children.find(m=>m.name==='DEM-draped street white')?.geometry.attributes.position.count??0;
 };
 assert(count(true,'0',false)>count(false,'0',false),'Baseline mapped symbol must render');
 assert.equal(count(true,'0',true),count(false,'0',true),'Suppress whole symbol near same-layer crossing');
 // Sharrows are ground-layer only; keep their existing layer-zero restriction.
 assert.equal(count(true,'1',true),count(false,'1',true));
 console.log('SNU station clearance for whole bicycle symbols passed');
}


// Apply the existing SNU/KAIST crossing intervals to the photo-guided
// Burke-Gilman centerline, without altering its dash phase or other layers.
{
 const {trailDashIntervals,buildStreets}=await import('../systems/streets.js');
 const T=await import('three');
 assert.deepEqual(trailDashIntervals(0,8),[[0,1.7],[5.7,7.4]]);
 assert.deepEqual(trailDashIntervals(0,8,1.79,8),[[5.7,7.4]]);
 assert.deepEqual(trailDashIntervals(.5,2,0,.4),[[0,.4]]);
 const ground=new T.PlaneGeometry(20,20,10,10);ground.rotateX(-Math.PI/2);
 const points=[[0,0],[.25,0],[.5,0],[8,0]];
 const crossing={id:2,points:[[.25,0],[.25,4]],tags:{highway:'footway',footway:'crossing',width:'2','crossing:markings':'zebra'}};
 const minPaint=(layer,includeCrossing,drape,bridge='no')=>{
  const road={id:384194395,points,tags:{highway:'cycleway',surface:'asphalt',segregated:'yes',layer,bridge}};
  const scene=new T.Scene();
  const bins=buildStreets(T,scene,includeCrossing?[road,crossing]:[road],()=>0,drape?ground:null);
  if(!drape||bridge==='yes'){
   assert(bins.yellow.length,'Missing trail dash instances');
   return Math.min(...bins.yellow.map(b=>b[0]-(b[5]-(bridge==='yes'?.08:0))/2));
  }
  const mesh=scene.children.find(m=>m.name==='DEM-draped street yellow');
  assert(mesh,'Missing trail dash mesh');
  const p=mesh.geometry.attributes.position;
  return Math.min(...Array.from({length:p.count},(_,i)=>p.getX(i)));
 };
 for(const drape of [false,true]){
  assert(Math.abs(minPaint('0',false,drape))<1e-5,'Baseline trail phase');
  assert(Math.abs(minPaint('0',true,drape)-5.7)<1e-5,'Same-layer crossing clears trail dash across short vertices');
  assert(Math.abs(minPaint('1',true,drape))<1e-5,'Other layer retains trail paint');
  assert(Math.abs(minPaint('0',true,drape,'yes'))<1e-5,'Bridge retains trail paint');
 }
 console.log('Burke-Gilman trail crossing paint clearance passed');
}

 // At-grade fallback joint bands must not grow by the ordinary ribbon overlap
 // or disappear where a source vertex divides a narrow band. Synthetic road,
 // not a survey of the actual Stevens Way concrete panels.
 {
  const {buildStreets}=await import('../systems/streets.js');
  const T=await import('three');
  const tags={highway:'residential',name:'Stevens Way',surface:'concrete'};
  const run=(points,height=()=>0,ground=null,extra={})=>{
   const scene=new T.Scene();
   const bins=buildStreets(T,scene,[{id:123,points,tags:{...tags,...extra}}],height,ground);
   return {scene,bins};
  };
  const near=(a,b)=>assert(Math.abs(a-b)<1e-5,`Joint band: ${a} vs ${b}`);
  const cases=[[[0,0],[7,0]],[[0,0],[4.5,0],[7,0]],[[0,0],[4.4845,0],[4.5355,0],[7,0]],[[0,0],[4.48,0],[4.54,0],[7,0]]];
  for(const points of cases){
   const {bins,scene}=run(points);
   assert(scene.children.find(m=>m.name==='Street joint'),'Missing fallback joint mesh');
   near(Math.min(...bins.joint.map(b=>b[0]-b[5]/2)),4.484);
   near(Math.max(...bins.joint.map(b=>b[0]+b[5]/2)),4.536);
   near(bins.joint.reduce((sum,b)=>sum+b[5],0),.052);
   near(run(points,x=>x*.1).bins.joint.reduce((sum,b)=>sum+b[5],0),.052*Math.hypot(1,.1));
  }
  const ground=new T.PlaneGeometry(20,20,10,10);ground.rotateX(-Math.PI/2);
  const mesh=run(cases[1],()=>0,ground).scene.children.find(m=>m.name==='DEM-draped street joint');
  assert(mesh,'Missing DEM joint mesh');
  const p=mesh.geometry.attributes.position;
  near(Math.min(...Array.from({length:p.count},(_,i)=>p.getX(i))),4.484);
  near(Math.max(...Array.from({length:p.count},(_,i)=>p.getX(i))),4.536);
  near(run(cases[0],()=>0,null,{bridge:'yes'}).bins.joint[0][5],.132);
  console.log('Fallback concrete joint band continuity and DEM parity passed');
 }

// SNU allowed/line clips markings at crossing boundaries. The fallback
// instance extents, not just their compensated station positions, must agree.
// These are synthetic intervals, not measured Seattle markings.
{
 const {buildStreets}=await import('../systems/streets.js');
 const T=await import('three');
 const crossing={id:2,points:[[0,0],[0,5]],tags:{highway:'footway',footway:'crossing',width:'2','crossing:markings':'zebra'}};
 const near=(a,b)=>assert(Math.abs(a-b)<1e-7,`Fallback paint extent: ${a} vs ${b}`);
 const run=(roads,height=()=>0)=>buildStreets(T,new T.Scene(),roads,height);
 const length=b=>b[5]*Math.cos(b[6]);
 const left=b=>b[0]-length(b)/2,right=b=>b[0]+length(b)/2;
 for(const reverse of [false,true])for(const slope of [0,.1,-.2])for(const layer of ['0','1']){
  const points=[[0,0],[.25,0],[.5,0],[1,0],[2,0],[4,0],[20,0]];
  if(reverse)points.reverse();
  const {yellow}=run([{id:1,points,tags:{highway:'primary',lanes:'2',sidewalk:'no',layer}},crossing],x=>x*slope);
  const expected=layer==='0'?1.54:0;
  near(Math.min(...yellow.map(left)),expected);
  near(Math.max(...yellow.map(right)),20);
  near(yellow.reduce((sum,b)=>sum+length(b),0),2*(20-expected));
 }
 for(const split of [.67,.36,.5])for(const slope of [0,.1,-.2]){
  const {white}=run([{...crossing,points:[[0,0],[split,0],[4,0]]}],x=>x*slope);
  const first=white.filter(b=>b[0]<.8);
  assert.equal(first.length,2,'Both clipped zebra fragments must survive');
  near(Math.min(...first.map(left)),.35);
  near(Math.max(...first.map(right)),.69);
  near(first.reduce((sum,b)=>sum+length(b),0),.34);
 }
 for(const bridge of ['yes','no']){
  const {yellow,asphalt}=run([{id:1,points:[[0,0],[7,0]],tags:{highway:'primary',lanes:'2',sidewalk:'no',bridge}}]);
  near(yellow[0][5],bridge==='yes'?7.08:7);
  near(asphalt[0][5],7.08);
 }
 console.log('Exact fallback paint intervals: crossing gaps, clipped zebra bars and slope parity passed');
}


// Fully coincident ways are not renderable streets or crossing anchors.
// Preserve repeated vertices on any real, nonzero OSM path.
{
 const {validStreetPath,buildStreets}=await import('../systems/streets.js');
 const T=await import('three');
 const road={id:1,points:[[0,0],[0,0],[10,0]],tags:{highway:'primary',lanes:'2',sidewalk:'no'}};
 const ghost={id:2,points:[[0,0],[0,0],[0,0]],tags:{highway:'footway',footway:'crossing','crossing:markings':'zebra'}};
 assert.equal(validStreetPath(ghost.points),false);
 assert.equal(validStreetPath([[2,3],[2,3]]),false);
 assert.equal(validStreetPath(road.points),true);
 assert.equal(validStreetPath([[0,0],[1,0],[0,0]]),true);
 assert.equal(validStreetPath([[0,0],[.0001,0]]),true);
 assert.equal(validStreetPath([[0,0],,[1,0]]),false);
 const original=JSON.stringify(road.points);
 const ground=new T.PlaneGeometry(30,30,10,10);ground.rotateX(-Math.PI/2);
 for(const surface of [null,ground]){
  const run=roads=>{
   const scene=new T.Scene();
   const bins=buildStreets(T,scene,roads,()=>0,surface);
   const meshes=scene.children.map(m=>({name:m.name,count:m.count,position:Array.from(m.geometry?.attributes?.position?.array||[])}));
   return {bins,meshes};
  };
  assert.deepEqual(run([ghost]),run([]),'Collapsed crossing must emit no surface');
  assert.deepEqual(run([road,ghost]),run([road]),'Collapsed crossing must not affect valid street paint');
 }
 assert.equal(JSON.stringify(road.points),original,'Source OSM vertices must remain unchanged');
 console.log('Collapsed OSM street and crossing isolation passed');
 // The outdoor mesh and paint gap must both ignore indoor OSM ways,
 // regardless of fallback or DEM rendering. Covered outdoor paths remain.
 const indoor={...ghost,points:[[0,0],[0,6]],tags:{...ghost.tags,indoor:'yes'}};
 const outdoor={...indoor,tags:{...indoor.tags,indoor:'no',covered:'yes'}};
 for(const surface of [null,ground]){
  const run=roads=>{
   const scene=new T.Scene();
   const bins=buildStreets(T,scene,roads,()=>0,surface);
   return {bins,meshes:scene.children.map(m=>({name:m.name,count:m.count,position:Array.from(m.geometry?.attributes?.position?.array||[])}))};
  };
  assert.deepEqual(run([indoor]),run([]));
  assert.deepEqual(run([road,indoor]),run([road]));
  assert.notDeepEqual(run([road,outdoor]),run([road]));
 }
 console.log('Indoor street and crossing isolation passed');

}


 // Failed late shoreline construction must not leave a partial DEM over the
 // existing preview, and each successfully allocated resource is disposed once.
 function terrainRollbackRegression(T,makeTerrain,assert){
  const lon=-122.3,lat=47.65,scale=111320*Math.cos(lat*Math.PI/180);
  const square=(x,z)=>[[x-1,z-1],[x+1,z-1],[x+1,z+1],[x-1,z+1],[x-1,z-1]];
  const sample={origin:[lon,lat],bounds:[lat-6/110574,lon-2/scale,lat+2/110574,lon+6/scale],
   grid:{nx:2,nz:2,x:0,z:0,dx:4,dz:4,heights:[0,8,12,40],verticalDatum:'NAVD88'},waterLevelDatum:'NAVD88',
   water:[{name:'Lake Washington',level:5.1,outer:square(4,4),holes:[]},{name:'Lake Union',level:4.9,outer:square(1,3),holes:[]}],waterways:[]};
  const scene=new T.Scene(),preview=new T.Group();scene.add(preview);
  const disposals=[];let shapes=0;
  const track=resource=>{const record={count:0};disposals.push(record);resource.addEventListener('dispose',()=>record.count++);};
  class Plane extends T.PlaneGeometry{constructor(...args){super(...args);track(this);}}
  class Material extends T.MeshStandardMaterial{constructor(...args){super(...args);track(this);}}
  class Shape extends T.ShapeGeometry{constructor(...args){if(++shapes===2)throw Error('synthetic shoreline failure');super(...args);track(this);}}
  const F={...T,PlaneGeometry:Plane,MeshStandardMaterial:Material,ShapeGeometry:Shape};
  assert.throws(()=>makeTerrain(F,scene,sample),/synthetic shoreline failure/);
  assert.equal(scene.children.length,1);assert.equal(scene.children[0],preview);
  assert.equal(disposals.length,4);
  for(const record of disposals)assert.equal(record.count,1);
  const result=makeTerrain(T,scene,sample);
  assert.equal(scene.children.length,4);assert.equal(scene.children[0],preview);
  assert.equal(result.ground,scene.children[1]);assert.equal(scene.children[2].name,'Lake Washington');
  assert.equal(scene.children[3].name,'Lake Union');
  assert.equal(result.height(0,0),0);assert.equal(result.wet(4,4),true);
  const resources=new Set();for(const mesh of scene.children.slice(1)){resources.add(mesh.geometry);resources.add(mesh.material);}
  for(const resource of resources)resource.dispose();
 }

{
 const T=await import('three');
 const {makeTerrain}=await import('../systems/terrain.js');
 terrainRollbackRegression(T,makeTerrain,assert);
 console.log('Terrain scene rollback: late shoreline failure, one-time disposal and successful retry passed');
}
