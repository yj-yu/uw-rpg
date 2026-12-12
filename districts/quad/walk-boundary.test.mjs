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
const road = (a,b) => ({id:343612258,tags:{surface:'paving_stones',highway:'footway'},points:[fromQuad(a),fromQuad(b)]});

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

test('four mapped paved links get six clipped Quad ribbons without modifying source ways', () => {
  const world=JSON.parse(readFileSync(new URL('../../data/world.json',import.meta.url),'utf8'));
  const ids=[30922562,30925028,478369103,967100813];
  const roads=world.roads.filter(r=>ids.includes(Number(r.id)));
  assert.equal(roads.length,4);
  const before=JSON.stringify(roads);
  const rings=walkPolygons(roads);
  assert.equal(rings.length,6);
  assert.ok(rings.every(r=>r.map(toQuad).every(inside)&&area(r)>1e-8));
  assert.equal(JSON.stringify(roads),before);
  const stair=roads.find(r=>Number(r.id)===478369103);
  const steps=world.roads.find(r=>Number(r.id)===478369102);
  const [a,b]=stair.points;
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  assert.deepEqual(b,steps.points[0]);
  assert.ok(Math.abs(area(walkPolygons([stair,steps])[0])-2.1*(length+.55))<1e-7);
});
test('additional links never paint mapped stairs, bridges or tunnels', () => {
  const r={id:478369103,tags:{surface:'paving_stones',highway:'footway'},points:[fromQuad([10,10]),fromQuad([20,10])]};
  for(const tags of [{highway:'steps'},{bridge:'yes'},{tunnel:'yes'},{indoor:'yes'}])
    assert.equal(walkPolygons([{...r,tags:{...r.tags,...tags}}]).length,0);
});

test('every authored Quad path must be at grade, not just the four added links', () => {
  const base=road([20,20],[40,20]);
  for (const id of [343612258,478369103])
    for (const tags of [{highway:'steps'},{bridge:'yes'},{tunnel:'yes'},{indoor:'corridor'},{layer:'1'},{layer:'-1'},{level:'2'},{level:'0;1'}])
      assert.equal(walkPolygons([{...base,id,tags:{...base.tags,...tags}}]).length,0);
  assert.equal(walkPolygons([{...base,tags:{...base.tags,bridge:'no',tunnel:'no',indoor:'no',layer:'0',level:'0'}}]).length,1);
});
test('malformed or sparse OSM ways are rejected before any ribbon is emitted', () => {
  const base=road([20,20],[40,20]);
  for (const points of [null,[],[base.points[0],,base.points[1]],[[NaN,1],base.points[1]],[[,0],base.points[1]]])
    assert.equal(walkPolygons([{...base,points}]).length,0);
});

test('a mapped ribbon can enter the Quad even when its centerline stays outside', () => {
  const rings=walkPolygons([road([20,v0-1],[40,v0-1])]).map(r=>r.map(toQuad));
  assert.equal(rings.length,1);
  assert.ok(rings[0].every(inside));
  assert.ok(Math.abs(area(rings[0])-21.1*1.4)<1e-7);
  assert.equal(walkPolygons([road([20,v0-3],[40,v0-3])]).length,0);
});
test('an oblique crossing retains the full projected width at the Quad boundary', () => {
  const [ring]=walkPolygons([road([10,v0-6],[30,v0+14])]).map(r=>r.map(toQuad));
  assert.ok(ring.every(inside));
  const edge=ring.filter(p=>Math.abs(p[1]-v0)<1e-8).map(p=>p[0]).sort((a,b)=>a-b);
  assert.equal(edge.length,2);
  assert.ok(Math.abs(edge[1]-edge[0]-4.8*Math.SQRT2)<1e-7);
});

test('left and right bends fill only the uncovered outer corner between caps', () => {
  for (const sign of [-1,1]) {
    const r=road([20,20],[40,20]);
    r.points.push(fromQuad([40,20+sign*15]));
    const rings=walkPolygons([r]).map(r=>r.map(toQuad));
    assert.equal(rings.length,3);
    const gap=rings[1];
    assert.ok(gap.every(inside));
    assert.ok(gap.every(([u,v])=>u>=40+.55-1e-8 && sign*(v-20)<=-.55+1e-8));
    assert.ok(Math.abs(area(gap)-.5*(2.4-1.1)**2)<1e-7);
  }
});
test('straight or repeated points do not add corner geometry', () => {
  const r=road([20,20],[40,20]);
  r.points.push(fromQuad([40,20]),fromQuad([60,20]));
  assert.equal(walkPolygons([r]).length,2);
});
test('mapped OSM way 30925036 fills the actual exposed bend without moving its points', () => {
  const world=JSON.parse(readFileSync(new URL('../../data/world.json',import.meta.url),'utf8'));
  const r=world.roads.find(r=>Number(r.id)===30925036);
  const before=JSON.stringify(r);
  const rings=walkPolygons([r]).map(r=>r.map(toQuad));
  assert.equal(rings.length,7);
  assert.ok(rings.every(r=>r.every(inside)&&area(r)>1e-8));
  assert.ok(rings.some(r=>Math.abs(area(r)-.06415513754)<1e-7));
  assert.equal(JSON.stringify(r),before);
});

test('repeated OSM bend vertices retain the same bevel and do not mutate the source', () => {
  for (const sign of [-1,1]) {
    const base=road([20,20],[40,20]);
    base.points.push(fromQuad([40,20+sign*15]));
    const repeated={...base,points:[base.points[0],base.points[1],base.points[1].slice(),base.points[1].slice(),base.points[2]]};
    const snapshot=JSON.stringify(repeated);
    assert.deepEqual(walkPolygons([repeated]),walkPolygons([base]));
    assert.equal(walkPolygons([repeated]).length,3);
    assert.equal(JSON.stringify(repeated),snapshot);
  }
});

test('four additional mapped edge links keep their clipped paving and original OSM points', () => {
  const world=JSON.parse(readFileSync(new URL('../../data/world.json',import.meta.url),'utf8'));
  const ids=[396591843,396591846,835345048,967100812];
  const roads=world.roads.filter(r=>ids.includes(Number(r.id)));
  assert.equal(roads.length,4);
  const snapshot=JSON.stringify(roads);
  for (const r of roads) {
    const rings=walkPolygons([r]).map(ring=>ring.map(toQuad));
    assert.equal(rings.length,1);
    assert.ok(rings[0].every(inside));
    assert.ok(area(rings[0])>1);
    assert.ok(rings[0].some(p=>Math.abs(p[1]-v0)<1e-8||Math.abs(p[1]-v1)<1e-8));
    assert.equal(walkPolygons([{...r,tags:{...r.tags,bridge:'yes'}}]).length,0);
    assert.equal(walkPolygons([{...r,tags:{...r.tags,highway:'steps'}}]).length,0);
  }
  assert.equal(JSON.stringify(roads),snapshot);
});


test('mapped southwest wheelchair approach retains its in-bounds paving without inventing ramp elevations', () => {
  const world=JSON.parse(readFileSync(new URL('../../data/world.json',import.meta.url),'utf8'));
  const r=world.roads.find(r=>Number(r.id)===343384205);
  assert.equal(r.tags['ramp:wheelchair'],'yes');
  const snapshot=JSON.stringify(r);
  const rings=walkPolygons([r]).map(ring=>ring.map(toQuad));
  assert.equal(rings.length,1);
  assert.ok(rings[0].every(inside));
  assert.ok(Math.abs(area(rings[0])-13.32668449334)<1e-7);
  assert.ok(rings[0].some(p=>Math.abs(p[0]-u0)<1e-8));
  assert.equal(walkPolygons([{...r,tags:{...r.tags,highway:'steps'}}]).length,0);
  assert.equal(walkPolygons([{...r,tags:{...r.tags,layer:'1'}}]).length,0);
  assert.equal(JSON.stringify(r),snapshot);
});

test('nearly straight ribbons share both cross-section vertices instead of overlapping caps',()=>{
  for(const bend of [-.06,0,.06]){
    const r=road([20,20],[40,20]);
    r.points.push(fromQuad([60,20+bend]));
    const rings=walkPolygons([r]).map(r=>r.map(toQuad));
    assert.equal(rings.length,2);
    const shared=rings[0].filter(p=>rings[1].some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<1e-8));
    assert.equal(shared.length,2);
    assert.ok(Math.abs(area(rings[0])+area(rings[1])-4.8*(20+Math.hypot(20,bend)+1.1))<1e-7);
    assert.ok(rings.every(r=>r.every(inside)));
  }
});

test('mapped Pierce Lane and King Lane share continuous paving at interior OSM nodes',()=>{
  const world=JSON.parse(readFileSync(new URL('../../data/world.json',import.meta.url),'utf8'));
  for(const id of [343612258,343381955]){
    const r=world.roads.find(r=>Number(r.id)===id);
    const snapshot=JSON.stringify(r);
    const rings=walkPolygons([r]);
    assert.ok(rings.length>=3);
    let shared=0;
    for(let i=1;i<rings.length;i++){
      const n=rings[i-1].filter(p=>rings[i].some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<1e-8)).length;
      if(n===2)shared++;
    }
    assert.ok(shared>=2);
    assert.ok(rings.every(r=>r.map(toQuad).every(inside)&&area(r)>1e-8));
    assert.equal(JSON.stringify(r),snapshot);
  }
});

test('only exact mapped stair endpoints suppress brick caps, independent of way order',()=>{
  const r=road([20,20],[40,20]);
  const steps={id:101,tags:{highway:'steps'},points:[fromQuad([40,20]),fromQuad([45,20])]};
  const near={...steps,points:[fromQuad([19.99,20]),fromQuad([15,20])]};
  const ring=walkPolygons([near,steps,r])[0].map(toQuad);
  assert.ok(Math.abs(Math.min(...ring.map(p=>p[0]))-19.45)<1e-8);
  assert.ok(Math.abs(Math.max(...ring.map(p=>p[0]))-40)<1e-8);
  assert.deepEqual(walkPolygons([r,steps,near]),walkPolygons([near,steps,r]));
  const reversed={...r,points:r.points.slice().reverse()};
  const reverseRing=walkPolygons([reversed,steps])[0].map(toQuad);
  assert.ok(Math.abs(Math.max(...reverseRing.map(p=>p[0]))-40)<1e-8);
  const both={...near,points:[r.points[0],fromQuad([15,20])]};
  assert.ok(Math.abs(area(walkPolygons([r,steps,both])[0])-20*4.8)<1e-7);
});

test('the live Quad stair approach retains its other footway join without painting the stair',()=>{
  const world=JSON.parse(readFileSync(new URL('../../data/world.json',import.meta.url),'utf8'));
  const foot=world.roads.find(r=>Number(r.id)===478369103);
  const step=world.roads.find(r=>Number(r.id)===478369102);
  const join=world.roads.find(r=>Number(r.id)===30925036);
  const before=JSON.stringify([foot,step,join]);
  assert.equal(step.tags.highway,'steps');
  assert.ok(join.points.some(p=>p[0]===foot.points[0][0]&&p[1]===foot.points[0][1]));
  assert.deepEqual(foot.points.at(-1),step.points[0]);
  const [a,b]=foot.points, length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const along=p=>((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/length;
  const [ring]=walkPolygons([foot,step]);
  assert.ok(Math.abs(Math.min(...ring.map(along))+.55)<1e-7);
  assert.ok(Math.abs(Math.max(...ring.map(along))-length)<1e-7);
  assert.equal(JSON.stringify([foot,step,join]),before);
});
