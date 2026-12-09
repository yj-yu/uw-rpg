import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {makeTerrain,triangleHeight} from '../../systems/terrain.js';
import {crosswalkPlan,paintCrosswalks,markingRectangles,mappedPaintMatch,SDOT_PAINT_OFFSET} from './crosswalks.mjs';
const origin=[-122.308,47.655],scale=111320*Math.cos(origin[1]*Math.PI/180);
const point=(x,z,id,props={})=>({geometry:{type:'Point',coordinates:[origin[0]+x/scale,origin[1]-z/110574]},properties:{OBJECTID:id,CATEGORY:'XWK',CURRENT_STATUS:'INSVC',APPROACH:'N',...props}});
const world={origin,roads:[
{id:1,tags:{highway:'secondary',name:'University Way NE',width:'9'},points:[[0,-30],[0,30]]},
{id:2,tags:{highway:'residential',name:'NE 45th Street'},points:[[-30,0],[30,0]]},
{id:3,tags:{highway:'secondary',bridge:'yes'},points:[[30,-30],[30,30]]}]};
const data={features:[point(1,10,1),point(1,10,1),point(0,20,2,{CURRENT_STATUS:'REMOVED'}),point(30,15,3),point(0,0,4,{APPROACH:''}),point(0,-15,5,{MARKING_TYPE:'LADER'})]};
const plan=crosswalkPlan(world,data);
assert.equal(plan.sites.length,2);assert.equal(plan.rejected,4);
assert.equal(plan.sites[0].roadId,1);assert.equal(plan.sites[0].width,9);
assert.equal(plan.sites[1].style,'ladder');
const ladder=markingRectangles(plan.sites[1]),parallel=markingRectangles({...plan.sites[1],style:'edges'});
assert.equal(parallel.length,2);
assert.equal(ladder.length,7); // two edges and five centered rungs at 1.52 m spacing for a 9 m road
assert.deepEqual(ladder.slice(0,2),parallel);
assert.equal(ladder.filter(r=>r.l===2.7).length,5);
assert(ladder.every(r=>Math.abs(r.across)+r.w/2<=plan.sites[1].width/2));
assert.equal(crosswalkPlan(world,{features:[point(0,-15,6,{MARKING_TYPE:'PARSL'})]}).sites[0].style,'edges');
assert.equal(crosswalkPlan(world,{features:[point(0,-15,7,{MARKING_TYPE:' LADDER '})]}).sites[0].style,'ladder');
assert.equal(crosswalkPlan(world,{features:[point(0,-15,8,{MARKING_TYPE:'ZEBRA'})]}).sites[0].style,'bars');
assert.equal(crosswalkPlan({...world,origin:null},data).sites.length,0);

const roadFor=(tags,points=[[0,-30],[0,30]])=>({id:100,tags:{highway:'secondary',...tags},points});
const sample=(road,p=point(0,10,100))=>crosswalkPlan({origin,roads:[road]},{features:[p]});
assert(Math.abs(sample(roadFor({width:'30 ft'})).sites[0].width-9.144)<1e-9);
assert.equal(sample(roadFor({highway:'service',service:'driveway'})).sites[0].width,3.35);
assert.equal(sample(roadFor({oneway:'yes',lanes:'2'})).sites[0].width,6.5);
assert.equal(sample(roadFor({width:'9;11'})).sites[0].width,9);
for(const tags of [{bridge:'viaduct'},{tunnel:'building_passage'},{indoor:'yes'},{area:'yes'},{layer:'1'},{layer:'bad'},{layer:''},{location:'underground'},{location:'underwater'},{location:'roof'},{location:'rooftop'}])assert.equal(sample(roadFor(tags)).sites.length,0);
assert.equal(sample(roadFor({bridge:'no',tunnel:'no',layer:'0'})).sites.length,1);
assert.equal(sample(roadFor({location:'surface'})).sites.length,1);
// Ground and rooftop ways can share a plan-view alignment; the rooftop must
// neither win the match nor contribute a competing painted road width.
for(const location of ['underground','underwater','roof','rooftop']){
 const offGrade=roadFor({location,width:'18'},[[.1,-30],[.1,30]]);
 const groundRoad={...roadFor({location:'surface',width:'9'}),id:101};
 const mixed=crosswalkPlan({origin,roads:[offGrade,groundRoad]},{features:[point(.1,10,101)]});
 assert.equal(mixed.sites.length,1);assert.equal(mixed.sites[0].roadId,101);assert.equal(mixed.sites[0].width,9);
}
assert.equal(sample(roadFor({},[[0,-30],null,[0,30]])).sites.length,0);
for(const coordinates of [[],[origin[0]],'invalid',[NaN,origin[1]]])assert.equal(sample(roadFor({}),{...point(0,10,100),geometry:{type:'Point',coordinates}}).rejected,1);


// The shared renderer rejects a whole malformed way, not only its bad segment.
// Never snap SDOT markings to an invisible carriageway or hide paint behind it.
const invalidPaths=[
 [[0,-30],[0,30],null], [[0,-30],[0,30],[1,2,3]],
 [[0,-30],[0,30],[NaN,1]], [[0,-30],[0,30],[1,Infinity]],
 [[0,-30],[0,30],[]], [[0,-30],[0,30],,[0,40]],
 [[0,-30,5],[0,30,5]], [[0,-30],[0,30],'bad']
];
for(const points of invalidPaths){
 assert.equal(sample(roadFor({},points)).sites.length,0);
 const good={...roadFor({},[[1,-30],[1,30]]),id:101};
 const p=crosswalkPlan({origin,roads:[roadFor({},points),good]},{features:[point(0,10,102)]});
 assert.equal(p.sites.length,1);assert.equal(p.sites[0].roadId,101);
}
assert.equal(crosswalkPlan({origin,roads:{}},data).sites.length,0);

// UW shared white paint is .071 + .02 m above the draped DEM.
assert.equal(SDOT_PAINT_OFFSET,.095);
const scene=new T.Scene(),height=(x,z)=>10+x*.2+z*.05+Math.sin(z*.4)*.25;
// Same-style OSM paint already emitted by the shared street renderer must
// not be stacked with SDOT paint. The underlying inventory remains intact.
const dupSite={id:'same-paint',x:0,z:0,ux:0,uz:1,width:9,depth:3,style:'ladder'};
const mapped=(points=[[-4.5,0],[0,0],[4.5,0]],tags={})=>({id:909,points,tags:{highway:'footway',footway:'crossing','crossing:markings':'ladder',width:'3',...tags}});
const dupPlan={sites:[dupSite],rejected:0};
const dupPaint=(roads,h=height)=>paintCrosswalks(T,new T.Scene(),dupPlan,h,null,roads);
const existing=mapped(),original=JSON.stringify(existing);
for(const points of [
 [[-4.5,0,1],[4.5,0,1]], [[-4.5,0],[0,0,1],[4.5,0]],
 [[-4.5,0],,[4.5,0]]
]){
 const invalid=mapped(points);
 assert.equal(mappedPaintMatch(dupSite,[invalid]),false);
 assert.equal(dupPaint([invalid]).userData.count,1);
}
assert.equal(mappedPaintMatch(dupSite,[existing]),true);
assert.equal(mappedPaintMatch(dupSite,[mapped([...existing.points].reverse())]),true);
assert.equal(dupPaint([existing]).children.length,0);
assert.deepEqual(dupPaint([existing]).userData.mappedPaintIds,['same-paint']);
assert.deepEqual(dupPaint([existing]).userData.renderedIds,[]);
assert.equal(dupPaint([existing]).userData.count,0);
assert.equal(dupPaint(null).userData.count,1);
assert.equal(dupPaint([existing],()=>NaN).userData.rejectedTerrainOrGeometry,1);
assert.deepEqual(dupPaint([existing],()=>NaN).userData.mappedPaintIds,[]);
assert.equal(JSON.stringify(existing),original);
for(const road of [
 mapped([[-4.5,0],[0,0]]),mapped([[-4.5,0],[0,.7],[4.5,0]]),
 mapped([[-4.5,0],[1,0],[-1,0],[4.5,0]]),mapped([[-4.5,0],null,[4.5,0]]),
 mapped([[-4.5,.6],[4.5,.6]]),mapped([[-4.5,0],[4.5,0]],{width:'1.5'}),
 ...[{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{location:'roof'},{covered:'yes'},
 {area:'yes'},{footway:'sidewalk'},{'crossing:markings':'zebra'},{'crossing:markings':'ladder:paired'}].map(tags=>mapped(undefined,tags))
]){
 assert.equal(mappedPaintMatch(dupSite,[road]),false);
 assert.equal(dupPaint([road]).userData.count,1);
}

const group=paintCrosswalks(T,scene,plan,height);
assert.equal(group.children.length,1);
const pos=group.children[0].geometry.attributes.position;
for(let i=0;i<pos.count;i++)assert(Math.abs(pos.getY(i)-height(pos.getX(i),pos.getZ(i))-SDOT_PAINT_OFFSET)<1e-5);
const index=group.children[0].geometry.index;
for(let i=0;i<index.count;i+=3)for(let j=0;j<3;j++){
 const a=index.getX(i+j),b=index.getX(i+(j+1)%3);
 assert(Math.hypot(pos.getX(a)-pos.getX(b),pos.getZ(a)-pos.getZ(b))<=Math.SQRT2*.65+1e-5);
}

// Reject the whole marking on a bad sample, preserving the other crossing.
const goodCrossing=plan.sites[1],badCrossing={...goodCrossing,id:'bad-crossing',x:goodCrossing.x+40};
const mixedHeight=(x,z)=>x>badCrossing.x+.1?NaN:height(x,z);
const paintFixture=(sites,h=mixedHeight)=>paintCrosswalks(T,new T.Scene(),{sites,rejected:0},h);
const cleanCrossing=paintFixture([goodCrossing]);
const mixedCrossing=paintFixture([badCrossing,goodCrossing]);
assert.equal(mixedCrossing.userData.count,1);
assert.equal(mixedCrossing.userData.planned,2);
assert.equal(mixedCrossing.userData.rejectedTerrainOrGeometry,1);
assert.deepEqual(mixedCrossing.userData.renderedIds,[goodCrossing.id]);
assert.equal(mixedCrossing.children.length,1);
const mixedGeo=mixedCrossing.children[0].geometry,cleanGeo=cleanCrossing.children[0].geometry;
assert.deepEqual(mixedGeo.attributes.position.array,cleanGeo.attributes.position.array);
assert.deepEqual(mixedGeo.index.array,cleanGeo.index.array);
assert(mixedGeo.attributes.normal.array.every(Number.isFinite));
assert(Number.isFinite(mixedGeo.boundingSphere.radius));
for(const bad of [{...goodCrossing,width:Infinity},{...goodCrossing,ux:0,uz:0},{...goodCrossing,style:'unknown'},badCrossing]){
 const empty=paintFixture([bad]);
 assert.equal(empty.children.length,0);
 assert.equal(empty.userData.count,0);
 assert.equal(empty.userData.rejectedTerrainOrGeometry,1);
}
assert.equal(paintFixture([goodCrossing],()=>1e40).children.length,0);
assert.equal(paintFixture([goodCrossing],()=>Infinity).children.length,0);

// An alternating 4 m DEM creates sharp triangle slope changes. A vertex-only
// test misses a stripe triangle bridging two different ground planes.
const grid={x:-24,z:-24,nx:13,nz:13,dx:4,dz:4};
const values=Array.from({length:grid.nx*grid.nz},(_,k)=>((k%grid.nx+Math.floor(k/grid.nx))%2)*2);
const demHeight=(x,z)=>triangleHeight(grid,values,x,z);
const ground=new T.PlaneGeometry(48,48,12,12).rotateX(-Math.PI/2);
for(let i=0;i<values.length;i++)ground.attributes.position.setY(i,values[i]);
const diagonal={id:'diagonal',x:.3,z:.4,ux:Math.SQRT1_2,uz:Math.SQRT1_2,width:9,depth:3,style:'ladder'};
const clipFixture=(s,h=demHeight)=>paintCrosswalks(T,new T.Scene(),{sites:s,rejected:0},h,ground);
const exact=clipFixture([diagonal]);
assert.equal(exact.userData.count,1);
const ep=exact.children[0].geometry.attributes.position,ei=exact.children[0].geometry.index;
let area=0;
for(let i=0;i<ei.count;i+=3){
 const ids=[ei.getX(i),ei.getX(i+1),ei.getX(i+2)];
 const [a,b,c]=ids.map(j=>[ep.getX(j),ep.getY(j),ep.getZ(j)]);
 const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3,z=(a[2]+b[2]+c[2])/3;
 assert(Math.abs(y-demHeight(x,z)-SDOT_PAINT_OFFSET)<2e-5,'Paint triangle centroid must follow its DEM plane');
 area+=Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))/2;
}
assert(Math.abs(area-markingRectangles(diagonal).reduce((n,r)=>n+r.w*r.l,0))<1e-4,'Clipping preserves stripe area');
assert.equal(clipFixture([{...diagonal,x:23}]).userData.count,0,'Reject partially off-grid marking');
const badClipped={...diagonal,id:'bad-clipped',x:12};
const clippedMixed=clipFixture([badClipped,diagonal],(x,z)=>x>7?NaN:demHeight(x,z));
assert.deepEqual(clippedMixed.userData.renderedIds,['diagonal']);
assert.deepEqual(clippedMixed.children[0].geometry.attributes.position.array,ep.array);
console.log('Fixture assertions passed: match, duplicate, retired, bridge, ambiguity, SDOT ladder/parallel codes, rung geometry, subdivided nonlinear DEM height.');
if(process.argv.includes('--real')){
 const world=JSON.parse(fs.readFileSync('data/world.json','utf8'));
 const data=JSON.parse(fs.readFileSync(new URL('./crosswalks.geojson',import.meta.url),'utf8'));
 const plan=crosswalkPlan(world,data);
 assert(plan.sites.length>0,'No SDOT point could be aligned to mapped road');
 assert.equal(plan.sites.length+plan.rejected,data.features.length);
 const ladder=plan.sites.filter(s=>s.mark==='LADER');
 assert(ladder.length>0,'Expected the actual SDOT ladder code');
 assert(ladder.every(s=>s.style==='ladder'&&markingRectangles(s).length>2));
 const parallel=plan.sites.filter(s=>s.mark==='PARSL');
 assert(parallel.every(s=>s.style==='edges'&&markingRectangles(s).length===2));
 console.log('SDOT ladder:',ladder.length,'parallel:',parallel.length);
 const realScene=new T.Scene();
 const terrain=makeTerrain(T,realScene,JSON.parse(fs.readFileSync('data/terrain.json','utf8')));
 const group=paintCrosswalks(T,realScene,plan,terrain.height,terrain.ground.geometry);
 assert.equal(group.userData.count,plan.sites.length,'All matched real crossings must have valid DEM geometry');
 assert.equal(group.userData.rejectedTerrainOrGeometry,0);
 const realPos=group.children[0].geometry.attributes.position;
 assert(realPos.count>0);
 for(let i=0;i<realPos.count;i++)assert(Math.abs(realPos.getY(i)-terrain.height(realPos.getX(i),realPos.getZ(i))-SDOT_PAINT_OFFSET)<.003,'Crosswalk must follow actual DEM');
 const ri=group.children[0].geometry.index;
 for(let i=0;i<ri.count;i+=3){
  const ids=[ri.getX(i),ri.getX(i+1),ri.getX(i+2)];
  const x=ids.reduce((n,j)=>n+realPos.getX(j),0)/3,z=ids.reduce((n,j)=>n+realPos.getZ(j),0)/3,y=ids.reduce((n,j)=>n+realPos.getY(j),0)/3;
  assert(Math.abs(y-terrain.height(x,z)-SDOT_PAINT_OFFSET)<.003,'Crosswalk triangles must follow actual DEM planes');
 }
 fs.writeFileSync('udistrict-crosswalk-review.json',JSON.stringify({source:data.source,records:data.features.length,matched:plan.sites.length,rejected:plan.rejected,sites:plan.sites},null,2));
 console.log('Live inventory:',data.features.length,'matched:',plan.sites.length,'rejected:',plan.rejected);
}

import {warningPlan,warningGeometry,paintWarnings,warningSurfaceOffset,SIDEWALK_WARNING_OFFSET,MAPPED_SIDEWALK_WARNING_OFFSET,LEGACY_WARNING_OFFSET} from './curb-warnings.mjs';
// Check each actual color-batched vertex against its own planned site's offset.
// A global list of allowed offsets could silently accept the wrong sidewalk height.
function verifyWarningBatches(group,sites,sample,tolerance){
 const planned=new Map(sites.map(s=>[s.id,s]));
 const seen={backing:new Set(),domes:new Set()};
 let vertices=0;
 for(const mesh of group.children){
  const kind=mesh.userData.warningKind,ranges=mesh.userData.warningRanges;
  assert(Object.hasOwn(seen,kind));
  const attr=mesh.geometry.attributes.position;
  let next=0;
  for(const range of ranges){
   assert.equal(range.start,next);
   assert(Number.isInteger(range.count)&&range.count>0);
   assert(!seen[kind].has(range.id),'Duplicate warning range');
   const site=planned.get(range.id);
   assert(site,'Rendered warning must have a planned site');
   const expected=site.panelOffset??LEGACY_WARNING_OFFSET;
   assert.equal(range.offset,expected);
   for(let i=range.start;i<range.start+range.count;i++){
    const dy=attr.getY(i)-sample(attr.getX(i),attr.getZ(i));
    const error=kind==='backing'?Math.abs(dy-expected):Math.min(Math.abs(dy-expected),Math.abs(dy-expected-.005));
    assert(error<tolerance,'Warning vertex must follow its own planned DEM offset: '+range.id);
   }
   seen[kind].add(range.id);next+=range.count;
  }
  assert.equal(next,attr.count,'Every batched vertex must belong to one warning');
  vertices+=attr.count;
 }
 for(const ids of Object.values(seen))assert.deepEqual([...ids].sort(),[...group.userData.renderedIds].sort());
 return vertices;
}
const ramp=(x,z,id,props={})=>point(x,z,id,{CATEGORY:'SINGLE',DETWARN_EXISTS:'Y',DETWARN_COLOR:'YELLOW',...props});
const crossing={x:0,z:0,ux:0,uz:1,width:9,depth:3,id:'X1',roadId:1,roadName:'University Way NE'};
const wp=warningPlan(world,{sites:[crossing]},{features:[ramp(5.4,0,1),ramp(5.4,0,1),ramp(-5.4,0,2),ramp(4.1,0,3),ramp(5.4,3,4),ramp(5.4,0,5,{DETWARN_EXISTS:'N'}),ramp(5.4,0,6,{CATEGORY:'SHARED'}),ramp(5.4,.1,7)]});
assert.equal(wp.sites.length,2);
assert.deepEqual(wp.rejected,{invalid:2,unmatched:2,ambiguous:0,duplicate:2});
assert(Math.abs(wp.sites[0].x-5.4)<1e-7);
assert.equal(wp.sites[0].side,-1);
assert.equal(wp.sites[1].side,1);
assert.equal(warningPlan(world,{sites:[crossing,{...crossing,id:'X2',z:.1}]},{features:[ramp(5.4,0,8)]}).rejected.ambiguous,1);
// Positive X is east. A ramp east of a north/south road must face west.
const directionPlan=warningPlan(world,{sites:[crossing]},{features:[
 ramp(5.4,0,10,{DIRECTION:'W',RAMP_WIDTH:60,DETWARN_COLOR:'GRY'}),
 ramp(-5.4,0,11,{DIRECTION:'W',RAMP_WIDTH:48}),
 ramp(-5.4,0,12,{DIRECTION:'E',RAMP_WIDTH:48,DETWARN_COLOR:'FL-YLW'}),
 ramp(5.4,1,13,{DIRECTION:'W',RAMP_WIDTH:144})
]});
assert.equal(directionPlan.sites.length,2);
assert.equal(directionPlan.rejected.unmatched,2);
assert.equal(directionPlan.sites[0].width,60*.0254);
assert.equal(directionPlan.sites[0].color,0x777777);
assert.equal(directionPlan.sites[1].color,0xece53c);
assert.equal(directionPlan.sites[0].widthSource,'SDOT ramp width (inches)');
assert.equal(wp.sites[0].widthSource,'illustrative fallback');
// Only an explicitly mapped, entirely covered sidewalk panel is lowered.
const explicitRoad={...world.roads[0],tags:{...world.roads[0].tags,sidewalk:'both'}};
const explicitWorld={...world,roads:[explicitRoad]};
const fitted=warningPlan(explicitWorld,{sites:[crossing]},{features:[ramp(5.4,0,40),ramp(-5.4,0,41)]});
assert.equal(fitted.sites.length,2);
for(const site of fitted.sites){
 assert.equal(site.panelOffset,SIDEWALK_WARNING_OFFSET);
 const geometry=warningGeometry(site,height);
 for(let i=0;i<geometry.panel.length;i+=3)assert(Math.abs(geometry.panel[i+1]-height(geometry.panel[i],geometry.panel[i+2])-SIDEWALK_WARNING_OFFSET)<1e-8);
 const exact=warningGeometry(site,demHeight,ground);
 assert(exact);
 for(let i=0;i<exact.panelIndex.length;i+=3){
  const [a,b,c]=exact.panelIndex.slice(i,i+3).map(j=>exact.panel.slice(j*3,j*3+3));
  const x=(a[0]+b[0]+c[0])/3,z=(a[2]+b[2]+c[2])/3;
  assert(Math.abs((a[1]+b[1]+c[1])/3-demHeight(x,z)-SIDEWALK_WARNING_OFFSET)<1e-8);
 }
}
const panel=fitted.sites[0];
assert.equal(warningSurfaceOffset(panel,[{...explicitRoad,points:[...explicitRoad.points].reverse()}]),SIDEWALK_WARNING_OFFSET);
assert.equal(warningSurfaceOffset(panel,[{...explicitRoad,tags:{...explicitRoad.tags,sidewalk:'right'}}]),LEGACY_WARNING_OFFSET);
for(const road of [
 {...explicitRoad,tags:{...explicitRoad.tags,sidewalk:'separate'}},
 {...explicitRoad,tags:{...explicitRoad.tags,bridge:'yes'}},
 {...explicitRoad,points:[[0,-30],[0,0],[-8,30]]},
 {...explicitRoad,points:[[0,-30],[0,0],[0,-30]]},
 {...explicitRoad,points:[[0,-30],[0,-.2],null,[0,.2],[0,30]]},
 world.roads[0]
])assert.equal(warningSurfaceOffset(panel,[road]),LEGACY_WARNING_OFFSET);
assert.equal(warningSurfaceOffset({...panel,x:4.9},[explicitRoad]),LEGACY_WARNING_OFFSET);
assert.equal(warningSurfaceOffset({...panel,x:6.1},[explicitRoad]),LEGACY_WARNING_OFFSET);
// A distinct OSM sidewalk must cover the full panel, on the explicitly
// separate side of the matched road, without moving the SDOT anchor.
const separateRoad={...explicitRoad,tags:{...explicitRoad.tags,sidewalk:'separate'}};
const mappedWalk={id:800,tags:{highway:'footway',footway:'sidewalk',width:'2.35'},points:[[5.4,-20],[5.4,20]]};
// Latest shared buildStreets rejects the entire malformed way. Even a valid
// local segment must not lower the panel onto a ribbon that is not drawn.
for(const bad of [null,[NaN,50],[0,50,1],[0],[0,Infinity],Array(2)]){
 const malformed=r=>({...r,points:[...r.points,bad]});
 assert.equal(warningSurfaceOffset(panel,[malformed(explicitRoad)]),LEGACY_WARNING_OFFSET);
 assert.equal(warningSurfaceOffset(panel,[malformed(separateRoad),mappedWalk]),LEGACY_WARNING_OFFSET);
 assert.equal(warningSurfaceOffset(panel,[separateRoad,malformed(mappedWalk)]),LEGACY_WARNING_OFFSET);
 assert.equal(warningSurfaceOffset(panel,[separateRoad,malformed(mappedWalk),mappedWalk]),MAPPED_SIDEWALK_WARNING_OFFSET);
 const geometry=warningGeometry({...panel,panelOffset:warningSurfaceOffset(panel,[malformed(explicitRoad)])},height);
 assert(geometry);
 for(let i=0;i<geometry.panel.length;i+=3)assert(Math.abs(geometry.panel[i+1]-height(geometry.panel[i],geometry.panel[i+2])-LEGACY_WARNING_OFFSET)<1e-8);
}

// A plan-view overlap with a roof or buried path is not a sidewalk surface.
for(const location of ['underground','underwater','roof','rooftop']){
 const aboveOrBelow=road=>({...road,tags:{...road.tags,location}});
 assert.equal(warningSurfaceOffset(panel,[aboveOrBelow(explicitRoad)]),LEGACY_WARNING_OFFSET);
 assert.equal(warningSurfaceOffset(panel,[aboveOrBelow(separateRoad),mappedWalk]),LEGACY_WARNING_OFFSET);
 assert.equal(warningSurfaceOffset(panel,[separateRoad,aboveOrBelow(mappedWalk)]),LEGACY_WARNING_OFFSET);
 assert.equal(warningSurfaceOffset(panel,[separateRoad,aboveOrBelow(mappedWalk),mappedWalk]),MAPPED_SIDEWALK_WARNING_OFFSET);
}
// Collinear contiguous OSM segments cover a panel straddling their common node.
const splitRoad={...explicitRoad,points:[[0,-30],[0,0],[0,30]]};
assert.equal(warningSurfaceOffset(panel,[splitRoad]),SIDEWALK_WARNING_OFFSET);
const splitSeparate={...splitRoad,tags:separateRoad.tags};
const splitWalk={...mappedWalk,points:[[5.4,-20],[5.4,0],[5.4,20]]};
assert.equal(warningSurfaceOffset(panel,[splitSeparate,splitWalk]),MAPPED_SIDEWALK_WARNING_OFFSET);
assert.equal(warningSurfaceOffset(panel,[{...splitSeparate,points:[...splitSeparate.points].reverse()},{...splitWalk,points:[...splitWalk.points].reverse()}]),MAPPED_SIDEWALK_WARNING_OFFSET);
assert.equal(warningSurfaceOffset(panel,[splitSeparate,{...splitWalk,points:[[5.4,-20],[5.4,0],[10,20]]}]),LEGACY_WARNING_OFFSET);
assert.equal(warningSurfaceOffset(panel,[splitSeparate,{...splitWalk,points:[[5.4,-20],[5.4,-.2],null,[5.4,.2],[5.4,20]]}]),LEGACY_WARNING_OFFSET);
const separatePlan=warningPlan({...world,roads:[separateRoad,mappedWalk]},{sites:[crossing]},{features:[ramp(5.4,0,80)]});
assert.equal(separatePlan.sites.length,1);
const mappedPanel=separatePlan.sites[0];
assert.equal(mappedPanel.panelOffset,MAPPED_SIDEWALK_WARNING_OFFSET);
assert.equal(warningSurfaceOffset(panel,[separateRoad,{...mappedWalk,points:[...mappedWalk.points].reverse()}]),MAPPED_SIDEWALK_WARNING_OFFSET);
assert.equal(warningSurfaceOffset(panel,[explicitRoad,mappedWalk]),SIDEWALK_WARNING_OFFSET);
assert.equal(warningSurfaceOffset(panel,[world.roads[0],mappedWalk]),LEGACY_WARNING_OFFSET);
assert.equal(warningSurfaceOffset(panel,[{...separateRoad,tags:{...separateRoad.tags,'sidewalk:left':'no'}},mappedWalk]),LEGACY_WARNING_OFFSET);
for(const tags of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'},{area:'yes'},{covered:'yes'},{footway:'crossing'},{width:'0.3'}])
 assert.equal(warningSurfaceOffset(panel,[separateRoad,{...mappedWalk,tags:{...mappedWalk.tags,...tags}}]),LEGACY_WARNING_OFFSET);
assert.equal(warningSurfaceOffset(panel,[separateRoad,{...mappedWalk,points:[[5.4,0],[5.4,20]]}]),LEGACY_WARNING_OFFSET);
assert.equal(warningSurfaceOffset(panel,[separateRoad,{...mappedWalk,points:[[7,-20],[7,20]]}]),LEGACY_WARNING_OFFSET);
assert.equal(warningSurfaceOffset(panel,[separateRoad,{...mappedWalk,points:[null,[5.4,20]]}]),LEGACY_WARNING_OFFSET);
const mappedExact=warningGeometry(mappedPanel,demHeight,ground);
assert(mappedExact);
for(let i=0;i<mappedExact.panel.length;i+=3)
 assert(Math.abs(mappedExact.panel[i+1]-demHeight(mappedExact.panel[i],mappedExact.panel[i+2])-MAPPED_SIDEWALK_WARNING_OFFSET)<1e-8);
const mappedFallback=warningGeometry(mappedPanel,height);
assert(mappedFallback);
for(let i=0;i<mappedFallback.panel.length;i+=3)
 assert(Math.abs(mappedFallback.panel[i+1]-height(mappedFallback.panel[i],mappedFallback.panel[i+2])-MAPPED_SIDEWALK_WARNING_OFFSET)<1e-8);
// Three same-color panels with distinct offsets must stay in the same two
// draw batches; every vertex span must retain the individual site's height.
const varied=[{...wp.sites[0],id:'legacy'},{...panel,id:'attached'},{...mappedPanel,id:'separate'}];
const variedGroup=paintWarnings(T,new T.Scene(),{sites:varied,rejected:{}},height);
assert.equal(variedGroup.children.length,2);
assert(verifyWarningBatches(variedGroup,varied,height,1e-5)>0);
const variedExact=paintWarnings(T,new T.Scene(),{sites:varied,rejected:{}},demHeight,ground);
assert.equal(variedExact.children.length,2);
assert(verifyWarningBatches(variedExact,varied,demHeight,1e-5)>0);
const wrongPlan=varied.map(s=>s.id==='separate'?{...s,panelOffset:LEGACY_WARNING_OFFSET}:s);
assert.throws(()=>verifyWarningBatches(variedGroup,wrongPlan,height,1e-5));
const wg=warningGeometry(wp.sites[0],height);
for(let i=0;i<wg.panel.length;i+=3)assert(Math.abs(wg.panel[i+1]-height(wg.panel[i],wg.panel[i+2])-.14)<1e-8);
for(let i=0;i<wg.domes.length;i+=3){const y=wg.domes[i+1]-height(wg.domes[i],wg.domes[i+2]);assert(Math.abs(y-.14)<1e-8||Math.abs(y-.145)<1e-8);}
assert(wg.panelIndex.every(i=>i>=0&&i<wg.panel.length/3));
assert(wg.domeIndex.every(i=>i>=0&&i<wg.domes.length/3));
assert.equal(paintWarnings(T,new T.Scene(),wp,height).children.length,2);
// A bad sample inside a panel (not just at its center) must not contaminate
// another panel using the same material, nor publish a false rendered count.
const goodWarning=wp.sites[0],badWarning={...goodWarning,id:'bad-terrain',x:goodWarning.x+20};
const hole=(x,z)=>x>badWarning.x+.1?NaN:height(x,z);
assert.equal(warningGeometry(badWarning,hole),null);
assert.equal(warningGeometry({...goodWarning,width:Infinity},height),null);
assert.equal(warningGeometry({...goodWarning,ux:0,uz:0},height),null);
assert.equal(warningGeometry(goodWarning,()=>Infinity),null);
assert.equal(warningGeometry(goodWarning,()=>1e40),null);
const clean=paintWarnings(T,new T.Scene(),{sites:[goodWarning],rejected:{}},hole);
const mixed=paintWarnings(T,new T.Scene(),{sites:[goodWarning,badWarning],rejected:{}},hole);
assert.equal(mixed.userData.count,1);
assert.equal(mixed.userData.planned,2);
assert.equal(mixed.userData.rejectedTerrainOrGeometry,1);
assert.deepEqual(mixed.userData.renderedIds,[goodWarning.id]);
assert.equal(mixed.children.length,clean.children.length);
for(let i=0;i<mixed.children.length;i++){
 const a=mixed.children[i].geometry,b=clean.children[i].geometry;
 assert.deepEqual(a.attributes.position.array,b.attributes.position.array);
 assert.deepEqual(a.index.array,b.index.array);
 assert(a.attributes.normal.array.every(Number.isFinite));
 assert(Number.isFinite(a.boundingSphere.radius));
}
const emptyWarnings=paintWarnings(T,new T.Scene(),{sites:[badWarning],rejected:{}},hole);
assert.equal(emptyWarnings.children.length,0);
assert.equal(emptyWarnings.userData.count,0);
assert.equal(emptyWarnings.userData.rejectedTerrainOrGeometry,1);
// A warning backing must follow the same DEM planes as the adjacent paint.
const diagonalWarning={...goodWarning,x:.18,z:.13,ux:Math.SQRT1_2,uz:Math.SQRT1_2,width:2.1,depth:.61};
const exactWarning=warningGeometry(diagonalWarning,demHeight,ground);
assert(exactWarning);
let backingArea=0;
for(let i=0;i<exactWarning.panelIndex.length;i+=3){
 const [a,b,c]=exactWarning.panelIndex.slice(i,i+3).map(j=>exactWarning.panel.slice(j*3,j*3+3));
 const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3,z=(a[2]+b[2]+c[2])/3;
 assert(Math.abs(y-demHeight(x,z)-.14)<1e-8,'Warning backing triangle must follow DEM plane');
 backingArea+=Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))/2;
}
assert(Math.abs(backingArea-diagonalWarning.width*diagonalWarning.depth)<1e-8);
assert.deepEqual(exactWarning.domes,warningGeometry(diagonalWarning,demHeight).domes);
assert.equal(warningGeometry({...diagonalWarning,x:23.9},demHeight,ground),null);
assert.equal(warningGeometry(diagonalWarning,()=>NaN,ground),null);
console.log('Detectable warning fixture passed: real point preservation, side, rejection, dome geometry, DEM, atomic invalid-sample rejection and Three.js batching.');
if(process.argv.includes('--real')){
 const w=JSON.parse(fs.readFileSync('data/world.json','utf8'));
 const c=JSON.parse(fs.readFileSync(new URL('./crosswalks.geojson',import.meta.url),'utf8'));
 const ramps=JSON.parse(fs.readFileSync(new URL('./curb-warnings.geojson',import.meta.url),'utf8'));
 const p=warningPlan(w,crosswalkPlan(w,c),ramps);
 assert.equal(p.sites.length+Object.values(p.rejected).reduce((a,b)=>a+b,0),ramps.features.length);
 assert(p.sites.length>0,'No unambiguous in-service warning panel aligned to a mapped marked crossing');
 const realScene=new T.Scene();
 const terrain=makeTerrain(T,realScene,JSON.parse(fs.readFileSync('data/terrain.json','utf8')));
 const group=paintWarnings(T,realScene,p,terrain.height,terrain.ground.geometry);
 assert.equal(group.userData.count,p.sites.length,'All matched warning panels must remain within the valid DEM');
 assert(group.children.length>0);
 const vertices=verifyWarningBatches(group,p.sites,terrain.height,.003);
 console.log('Explicit sidewalk-aligned panels:',p.sites.filter(s=>s.panelOffset===SIDEWALK_WARNING_OFFSET).length);
 console.log('Separately mapped sidewalk-aligned panels:',p.sites.filter(s=>s.panelOffset===MAPPED_SIDEWALK_WARNING_OFFSET).length);
 console.log('Warning geometry vertices:',vertices,'inventory-width sites:',p.sites.filter(s=>s.widthSource.startsWith('SDOT')).length);
 fs.writeFileSync('udistrict-warning-review.json',JSON.stringify({source:ramps.source,records:ramps.features.length,matched:p.sites.length,rejected:p.rejected,sites:p.sites},null,2));
 console.log('SDOT warning panels:',ramps.features.length,'matched:',p.sites.length,'rejections:',JSON.stringify(p.rejected));
}
