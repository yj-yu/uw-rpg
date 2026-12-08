import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {clipQuadWalkRing,walkPolygons,toQuad,fromQuad,WALK_EXTENT} from './walk-boundary.mjs';

const [u0,v0,u1,v1] = WALK_EXTENT;
const inside = ([u,v]) => u >= u0-1e-8 && u <= u1+1e-8 && v >= v0-1e-8 && v <= v1+1e-8;
const area = ring => Math.abs(ring.reduce((s,p,i) => {
  const q = ring[(i+1)%ring.length];
  return s + p[0]*q[1] - p[1]*q[0];
},0))/2;
const road = (a,b) => ({id:343612258,tags:{surface:'paving_stones'},points:[fromQuad(a),fromQuad(b)]});

test('interior brick ribbon remains unchanged', () => {
  const ring = [[10,10],[15,10],[15,15],[10,15]];
  assert.deepEqual(clipQuadWalkRing(ring),ring);
  const result = walkPolygons([road([20,20],[40,20])]);
  assert.equal(result.length,1);
  assert.ok(Math.abs(area(result[0].map(toQuad))-21.1*4.8)<1e-7);
});
test('full path width and end extensions stay inside all four sides', () => {
  const roads = [
    road([u0-10,20],[u0+10,20]),road([u1-10,20],[u1+10,20]),
    road([30,v0-10],[30,v0+10]),road([30,v1-10],[30,v1+10]),
    road([30,v0+.1],[50,v0+.1]),road([30,v1-.1],[50,v1-.1]),
  ];
  const rings = walkPolygons(roads).map(r=>r.map(toQuad));
  assert.equal(rings.length,roads.length);
  assert.ok(rings.every(r=>r.every(inside)&&area(r)>0));
});
test('zero-area border contacts do not produce a mesh', () => {
  assert.deepEqual(clipQuadWalkRing([[u0-2,5],[u0,5],[u0,7],[u0-2,7]]),[]);
  assert.deepEqual(clipQuadWalkRing([[u1+1,5],[u1+2,5],[u1+2,7],[u1+1,7]]),[]);
});
test('live Seattle OSM walk rings retain only positive in-bounds geometry', () => {
  const world=JSON.parse(readFileSync(new URL('../../data/world.json',import.meta.url),'utf8'));
  const rings=walkPolygons(world.roads).map(r=>r.map(toQuad));
  assert.ok(rings.length>0);
  assert.ok(rings.every(r=>r.every(inside)&&area(r)>1e-8));
});
