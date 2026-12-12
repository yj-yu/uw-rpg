import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {walkPolygons,visibleWalkPolygons,toQuad,fromQuad,coalesceWalkFragments} from './walk-boundary.mjs';
const area=ring=>Math.abs(ring.reduce((s,a,i)=>{const b=ring[(i+1)%ring.length];return s+a[0]*b[1]-a[1]*b[0];},0))/2;
const total=rings=>rings.reduce((s,r)=>s+area(r.map(toQuad)),0);
const road=(id,points)=>({id,tags:{surface:'paving_stones',highway:'footway'},points:points.map(fromQuad)});
test('crossing paths render one surface while retaining the mapped union',()=>{
  const roads=[road(343612258,[[20,20],[40,20]]),road(343381955,[[30,10],[30,30]])];
  const before=JSON.stringify(roads);
  const raw=walkPolygons(roads), visible=visibleWalkPolygons(roads);
  assert.ok(Math.abs(total(raw)-total(visible)-4.8*6.8)<1e-7);
  assert.equal(JSON.stringify(roads),before);
});
test('identical ribbons render once and adjacent ribbons retain both footprints',()=>{
  const a=road(343612258,[[20,20],[40,20]]);
  assert.deepEqual(visibleWalkPolygons([a,a]),visibleWalkPolygons([a]));
  const b=road(343612258,[[20,30],[40,30]]);
  assert.ok(Math.abs(total(visibleWalkPolygons([a,b]))-total(walkPolygons([a,b])))<1e-7);
});
test('live Seattle OSM Quad paths remove stacked area without leaving the authored extent',()=>{
  const world=JSON.parse(readFileSync(new URL('../../data/world.json',import.meta.url),'utf8'));
  const raw=walkPolygons(world.roads), visible=visibleWalkPolygons(world.roads);
  assert.ok(total(visible)<total(raw));
  assert.ok(visible.every(r=>area(r.map(toQuad))>1e-8 && r.map(toQuad).every(([u,v])=>u>=-6-1e-7&&u<=165+1e-7&&v>=-9-1e-7&&v<=53+1e-7)));
});

test('adjacent convex fragments coalesce without changing their boundary or inputs',()=>{
  const parts=[[[0,0],[1,0],[1,2],[0,2]],[[1,0],[3,0],[3,2],[1,2]]];
  const before=JSON.stringify(parts), merged=coalesceWalkFragments(parts);
  assert.equal(merged.length,1);
  assert.equal(merged[0].length,4);
  assert.equal(area(merged[0]),6);
  assert.equal(JSON.stringify(parts),before);
});
test('a concave corner or gap must never be filled by a convex hull',()=>{
  const a=[[0,0],[2,0],[2,1],[0,1]];
  for(const b of [[[0,1],[1,1],[1,3],[0,3]],[[2.0001,0],[3,0],[3,1],[2.0001,1]]]){
    assert.deepEqual(coalesceWalkFragments([a,b]),[a,b]);
  }
});
test('coalescing the live crossing preserves exact union area with fewer faces',()=>{
  const roads=[road(343612258,[[20,20],[40,20]]),road(343381955,[[30,10],[30,30]])];
  const rings=visibleWalkPolygons(roads);
  assert.ok(Math.abs(total(rings)-total(walkPolygons(roads))+4.8*6.8)<1e-7);
  // The cross is concave overall: keep multiple convex pieces, not its hull.
  assert.ok(rings.length>1);
  assert.ok(rings.every(r=>r.length>=3));
});

test('later merges revisit earlier fragments until the convex partition is stable',()=>{
  const parts=[[[0,0],[1,0],[1,2],[0,2]],[[1,0],[2,0],[2,1],[1,1]],[[1,1],[2,1],[2,2],[1,2]]];
  const before=JSON.stringify(parts);
  for(const order of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]){
    const merged=coalesceWalkFragments(order.map(i=>parts[i]));
    assert.equal(merged.length,1);
    assert.equal(merged[0].length,4);
    assert.equal(area(merged[0]),4);
    assert.deepEqual(coalesceWalkFragments(merged),merged);
  }
  assert.equal(JSON.stringify(parts),before);
});
