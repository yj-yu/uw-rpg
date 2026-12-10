import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {walkPolygons,visibleWalkPolygons,toQuad,fromQuad} from './walk-boundary.mjs';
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
