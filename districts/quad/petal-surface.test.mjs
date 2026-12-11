import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {quadPetalSurface,QUAD_LAWN_BIAS,QUAD_WALK_BIAS} from './petal-surface.mjs';
import {visibleWalkPolygons} from './walk-boundary.mjs';
import {posePetal} from './petal-pose.mjs';

const square=(x,z,w)=>[[x,z],[x+w,z],[x+w,z+w],[x,z+w],[x,z]];
const height=(x,z)=>3+x*.01-z*.02;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
test('visible Quad contact follows the DEM plus only the actual top overlay',()=>{
  const lawn=square(-8,-8,16),walk=square(-2,-2,4);
  const before=JSON.stringify([lawn,walk]);
  const surface=quadPetalSurface(height,[lawn],[walk]);
  close(surface(0,0),height(0,0)+QUAD_WALK_BIAS);
  close(surface(7,0),height(7,0)+QUAD_LAWN_BIAS);
  close(surface(9,0),height(9,0));
  close(surface(-8,-8),height(-8,-8)+QUAD_LAWN_BIAS);
  close(surface(2,0),height(2,0)+QUAD_WALK_BIAS);
  close(surface(2.00001,0),height(2.00001,0)+QUAD_LAWN_BIAS);
  assert.equal(JSON.stringify([lawn,walk]),before);
});
test('concave lawns, open walk rings, bucket boundaries and missing DEM retain their semantics',()=>{
  const lawn=[[0,0],[16,0],[16,4],[4,4],[4,16],[0,16],[0,0]];
  const walk=[[-8,-4],[0,-4],[0,4],[-8,4]];
  const surface=quadPetalSurface((x,z)=>x===99?NaN:height(x,z),[lawn],[walk]);
  close(surface(8,8),height(8,8));
  close(surface(8,2),height(8,2)+QUAD_LAWN_BIAS);
  close(surface(-8,0),height(-8,0)+QUAD_WALK_BIAS);
  close(surface(0,2),height(0,2)+QUAD_WALK_BIAS);
  assert.ok(Number.isNaN(surface(99,0)));
});
test('a falling petal clears the drawn brick instead of fading under it',()=>{
  const surface=quadPetalSurface(()=>0,[],[square(-8,-8,16)]);
  const row={x:0,z:0,phase:0,size:.04,speed:.1,angle:0,reach:2,anchorY:2};
  const object=()=>{const o={};for(const key of ['position','rotation','scale'])o[key]={set(...v){this.v=v;}};return o;};
  const bare=object(),paved=object();
  posePetal(row,9.8,()=>0,bare);
  posePetal(row,9.8,surface,paved);
  assert.ok(paved.position.v[1]-bare.position.v[1]>.12);
  assert.ok(paved.position.v[1]>=QUAD_WALK_BIAS+.75*row.size);
  assert.ok(paved.scale.v[0]>0);
  // The anchored release remains exactly at the original blossom center.
  posePetal(row,0,surface,paved);
  close(paved.position.v[1],row.anchorY);
});
test('actual Seattle mapped walk polygons select the existing brick offset at their interiors',()=>{
  const world=JSON.parse(readFileSync(new URL('../../data/world.json',import.meta.url),'utf8'));
  const walks=visibleWalkPolygons(world.roads);
  const surface=quadPetalSurface(height,[],walks);
  assert.ok(walks.length>=71);
  for(const ring of walks){
    const x=ring.reduce((s,p)=>s+p[0],0)/ring.length;
    const z=ring.reduce((s,p)=>s+p[1],0)/ring.length;
    close(surface(x,z),height(x,z)+QUAD_WALK_BIAS);
  }
  close(surface(10000,10000),height(10000,10000));
});

test('small petals sample a raised brick edge before the bare-DEM center gate',()=>{
  const row={x:0,z:0,phase:0,size:.022,speed:.1,angle:0,reach:5,anchorY:5};
  const object=()=>{const o={};for(const key of ['position','rotation','scale'])o[key]={set(...v){this.v=v;}};return o;};
  const bare=object(),paved=object(),age=9.8;
  posePetal(row,age,()=>0,bare);
  const [x,y,z]=bare.position.v,radius=.75*row.size;
  // A small patch of the existing paved side of a boundary; the petal center
  // is outside it. The old center-only gate skips this higher edge entirely.
  const walk=square(x+radius-.004,z-.004,.008);
  const surface=quadPetalSurface(()=>0,[],[walk]);
  close(surface(x,z),0);
  close(surface(x+radius,z),QUAD_WALK_BIAS);
  assert.ok(y-radius>4*row.size);
  assert.ok(bare.scale.v[0]>0);
  posePetal(row,age,surface,paved);
  assert.deepEqual(paved.position.v,bare.position.v);
  assert.deepEqual(paved.scale.v,[0,0,0]);
  posePetal(row,4,()=>0,bare);
  posePetal(row,4,surface,paved);
  assert.deepEqual(paved.position.v,bare.position.v);
  assert.deepEqual(paved.scale.v,bare.scale.v);
});
test('edge search allowance matches the highest overlay actually supplied',()=>{
  const ring=square(0,0,1);
  assert.equal(quadPetalSurface(()=>0,[],[]).maxOverlayRise,0);
  assert.equal(quadPetalSurface(()=>0,[ring],[]).maxOverlayRise,QUAD_LAWN_BIAS);
  assert.equal(quadPetalSurface(()=>0,[ring],[ring]).maxOverlayRise,QUAD_WALK_BIAS);
});


test('a mapped corner between perimeter samples clips a small petal without moving it',()=>{
  const row={x:0,z:0,phase:0,size:.022,speed:.1,angle:0,reach:5,anchorY:5};
  const object=()=>{const o={};for(const key of ['position','rotation','scale'])o[key]={set(...v){this.v=v;}};return o;};
  const age=9.8,bare=object(),paved=object();
  posePetal(row,age,()=>0,bare);
  const [x,,z]=bare.position.v,r=.75*row.size;
  for(const distance of [r*.95,r*.45]){
    const px=x+Math.cos(Math.PI/8)*distance,pz=z+Math.sin(Math.PI/8)*distance;
    const walk=square(px-.0007,pz-.0007,.0014);
    const h=quadPetalSurface(()=>0,[],[walk]);
    close(h(x,z),0);
    for(let i=0;i<8;i++)close(h(x+r*Math.cos(i*Math.PI/4),z+r*Math.sin(i*Math.PI/4)),0);
    posePetal(row,age,h,paved);
    assert.deepEqual(paved.position.v,bare.position.v);
    assert.deepEqual(paved.scale.v,[0,0,0]);
  }
});
test('overlay edge lookup respects actual mapped boundaries and the Seattle slope',()=>{
  const h=quadPetalSurface(height,[],[square(8,0,2)]);
  close(h.overlayContact(7.95,1,.06),height(8,1-Math.sqrt(.06**2-.05**2))+QUAD_WALK_BIAS);
  assert.equal(h.overlayContact(7.95,1,.04),-Infinity);
  // Across the spatial bucket boundary, a raised surface must still be found.
  close(h.overlayContact(8.01,1,.02),height(8,1-Math.sqrt(.02**2-.01**2))+QUAD_WALK_BIAS);
});

test('a sloped mapped edge samples the uphill end of its contact interval',()=>{
  const slope=(x,z)=>4+2*z;
  const ring=square(8,0,2),h=quadPetalSurface(slope,[],[ring]);
  const r=.06,dx=.05,dz=Math.sqrt(r*r-dx*dx);
  close(h.overlayContact(7.95,1,r),slope(8,1+dz)+QUAD_WALK_BIAS);
  close(quadPetalSurface(slope,[],[[...ring].reverse()]).overlayContact(7.95,1,r),
    h.overlayContact(7.95,1,r));
  close(h.overlayContact(7.95,1.99,r),slope(8,2)+QUAD_WALK_BIAS);
});


test('malformed petal queries do not enter the static Quad bucket grid',()=>{
  const h=quadPetalSurface((x,z)=>{assert.ok(Number.isFinite(x)&&Number.isFinite(z));return 3;},[],[square(0,0,2)]);
  assert.ok(Number.isNaN(h(NaN,0)));
  for(const args of [[NaN,0,1],[0,Infinity,1],[0,0,Infinity],[0,0,-1]])assert.ok(Number.isNaN(h.overlayContact(...args)));
  assert.equal(h.overlayContact(1e30,1e30,1),-Infinity);
  close(h.overlayContact(0,0,1e30),3+QUAD_WALK_BIAS);
  assert.equal(quadPetalSurface(()=>3,[],[]).overlayContact(0,0,1e30),-Infinity);
});

test('cached ring edges preserve mapped walk and lawn seams',()=>{
  const world=JSON.parse(readFileSync(new URL('../../data/world.json',import.meta.url),'utf8'));
  const walks=visibleWalkPolygons(world.roads);
  const lawnIds=new Set([835345013,835345014,835345015,835345016,835345017,835345018,835345019,835345020,835345021,835345022,835345023,835345024,835345025,835345026,835345030,835345031,835345032,835345033,835345034,835345035,835345036,835345037,835345040,835345041,835345045,835345049,835345050,835345054]);
  const lawns=world.areas.filter(a=>lawnIds.has(Number(a.id))&&a.tags?.landuse==='grass').map(a=>a.points);
  const surface=quadPetalSurface(height,lawns,walks);
  // Independent reference: original inclusive KAIST-derived point-in-ring.
  const contains=(x,z,p)=>{
    let yes=false;
    for(let i=0,j=p.length-1;i<p.length;j=i++){
      const a=p[j],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      if(len>0&&Math.abs(dx*(z-a[1])-dz*(x-a[0]))<=1e-7*len&&
        x>=Math.min(a[0],b[0])-1e-7&&x<=Math.max(a[0],b[0])+1e-7&&
        z>=Math.min(a[1],b[1])-1e-7&&z<=Math.max(a[1],b[1])+1e-7)return true;
      if(a[1]>z!==b[1]>z&&x<((b[0]-a[0])*(z-a[1]))/(b[1]-a[1])+a[0])yes=!yes;
    }
    return yes;
  };
  for(const ring of [...walks,...lawns])for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length];
    for(const [x,z] of [a,[(a[0]+b[0])/2,(a[1]+b[1])/2]]){
      const expected=walks.some(p=>contains(x,z,p))?QUAD_WALK_BIAS:
        lawns.some(p=>contains(x,z,p))?QUAD_LAWN_BIAS:0;
      close(surface(x,z),height(x,z)+expected);
    }
  }
});

test('invalid render rings never contribute phantom surface height or a bucket loop',()=>{
  const invalid=[null,[],[[0,0],[2,0],[4,0]],[[0,0],,[2,2]],[[0,0],[NaN,1],[1,2]],
    [[0,0],[1,Infinity],[1,2]],square(1e20,1e20,1e10),square(0,0,1e8)];
  const h=quadPetalSurface(()=>3,[],invalid);
  assert.equal(h.maxOverlayRise,0);
  assert.equal(h(0,0),3);
  assert.equal(h.overlayContact(0,0,1),-Infinity);
  const lawn=square(-2,-2,4),walk=square(8,0,2);
  const mixed=quadPetalSurface(()=>3,[lawn],[...invalid,walk]);
  close(mixed(0,0),3+QUAD_LAWN_BIAS);
  close(mixed(9,1),3+QUAD_WALK_BIAS);
  assert.equal(mixed.maxOverlayRise,QUAD_WALK_BIAS);
  assert.equal(quadPetalSurface(()=>3,[lawn],invalid).maxOverlayRise,QUAD_LAWN_BIAS);
});
test('large radius skips the empty index between distant valid rings',()=>{
  const h=quadPetalSurface(()=>3,[square(-1e9,0,2)],[square(1e9,0,2)]);
  close(h.overlayContact(0,0,2e9),3+QUAD_WALK_BIAS);
  assert.equal(h.overlayContact(0,0,1),-Infinity);
});

test('an interior DEM ridge along a contacted brick edge is sampled without moving the path',()=>{
  const r=.06,dx=.05,dz=Math.sqrt(r*r-dx*dx),peak=1+dz/2;
  const ridge=(x,z)=>4+Math.max(0,.04-3*Math.abs(z-peak));
  const ring=square(8,0,2),h=quadPetalSurface(ridge,[],[ring]);
  close(h.overlayContact(7.95,1,r),ridge(8,peak)+QUAD_WALK_BIAS);
  close(quadPetalSurface(ridge,[],[[...ring].reverse()]).overlayContact(7.95,1,r),h.overlayContact(7.95,1,r));
  assert.equal(h.overlayContact(7.95,1,.04),-Infinity);
});

test('shared mapped contact coordinates sample the DEM once per query, not once per ring',()=>{
  const ring=square(8,0,2), nextRing=square(10,0,2);
  let base=3, reads=0;
  const seen=new Set();
  const h=quadPetalSurface((x,z)=>{
    const key=x+','+z;
    assert.ok(!seen.has(key),'duplicate terrain read at '+key);
    seen.add(key);reads++;
    return base+x*.01+z*.02;
  },[ring],[ring,nextRing]);
  close(h.overlayContact(10,0,.03),base+10*.01+.03*.02+QUAD_WALK_BIAS);
  assert.ok(reads>1);
  const first=reads;
  seen.clear();base=4;
  close(h.overlayContact(10,0,.03),base+10*.01+.03*.02+QUAD_WALK_BIAS);
  assert.equal(reads,first*2);
});
