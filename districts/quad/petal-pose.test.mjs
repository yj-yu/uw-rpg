import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {posePetal,petalGroveVisible} from './petal-pose.mjs';
import {triangleHeight} from '../../systems/terrain.js';

const world=JSON.parse(readFileSync(new URL('../../data/world.json',import.meta.url),'utf8'));
const dem=JSON.parse(readFileSync(new URL('../../data/terrain.json',import.meta.url),'utf8'));
const trees=world.trees.filter(node=>{
  const [x,z]=node.point??[];
  const u=(x+16-z-207)*Math.SQRT1_2,v=(x+16+z+207)*Math.SQRT1_2;
  return u>17&&u<160&&v>-7&&v<50&&/yoshino|yedoensis/i.test([node.tags?.species,node.tags?.['species:en']].filter(Boolean).join(' '));
});
const height=(x,z)=>triangleHeight(dem.grid,dem.grid.heights,x,z);
function pose(row,age,h=height){
  const o={};
  for(const key of ['position','rotation','scale'])o[key]={set:(...v)=>{o[key].value=v;}};
  posePetal(row,age,h,o);
  return Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v.value]));
}
test('mapped grove poses preserve centimeter-scale depth and DEM clearance',()=>{
  assert(trees.length>1);
  assert.equal(dem.grid.verticalDatum,'NAVD88');
  for(const {point:[x,z]} of trees)for(let i=0;i<400;i++){
    const row={x,z,phase:.29,speed:.097,angle:1.2,reach:3.6,size:.062};
    const age=i*.037,p=pose(row,age),fall=(row.phase+age*row.speed)%1;
    const [px,py,pz]=p.position;
    const start=age-fall/row.speed, end=start+1/row.speed;
    const releaseAngle=row.angle+start*.81, landingAngle=row.angle+8+end*.81;
    const release=height(row.x+Math.sin(releaseAngle)*.31,row.z+Math.cos(releaseAngle*.77)*.35)+.75*row.size+row.reach;
    const landing=height(row.x+1.12+Math.sin(landingAngle)*.31,row.z+Math.cos(landingAngle*.77)*.35-.74)+.75*row.size;
    const expected=release+(landing-release)*fall;
    assert(release>landing, 'mapped Quad trajectory must descend');
    assert(Math.abs(py-Math.max(height(px,pz)+.75*row.size,expected))<1e-9);
    assert(py>=height(px,pz)+.75*row.size-1e-9);
    if(expected<=height(px,pz)+.75*row.size)assert.equal(p.scale[0],0);
    assert(p.scale.every(s=>s===p.scale[0]&&s>=0&&s<=row.size));
    assert(.28*p.scale[2]<=.01736+1e-10);
  }
});
test('continuous clock across 600 seconds, and fade collapses all axes',()=>{
  const row={x:10,z:20,phase:.29,speed:.097,angle:1.2,reach:3.6,size:.045};
  const a=pose(row,599.999,()=>5),b=pose(row,600.001,()=>5);
  assert(Math.hypot(...a.position.map((v,i)=>v-b.position[i]))<.01);
  assert.deepEqual(pose({...row,phase:0},0,()=>5).scale,[0,0,0]);
});
test('visibility agrees with the nearest mapped tree in either OSM order',()=>{
  for(let x=-400;x<=400;x+=5)for(let z=-600;z<=100;z+=5){
    const view={x,z},expected=Math.min(...trees.map(t=>Math.hypot(x-t.point[0],z-t.point[1])))<220;
    assert.equal(petalGroveVisible(trees,view),expected);
    assert.equal(petalGroveVisible([...trees].reverse(),view),expected);
  }
  assert.equal(petalGroveVisible([], {x:0,z:0}),false);
});

test('airborne descent follows fixed cycle endpoints on a sloped DEM',()=>{
  const row={x:0,z:0,phase:0,speed:.1,angle:.2,reach:3.6,size:.045};
  const slope=(x,z)=>.42*x-.17*z;
  let previous=Infinity, visible=0;
  for(let i=0;i<1000;i++){
    const p=pose(row,i*.0099,slope),[x,y,z]=p.position;
    assert(y>=slope(x,z)+.75*row.size-1e-9);
    if(p.scale[0]>0){
      assert(y<=previous+1e-9,'visible petal must not rise with the slope');
      previous=y;visible++;
    }
  }
  assert(visible>900);
  const flat=pose(row,4,()=>5);
  assert(Math.abs(flat.position[1]-(5+.75*row.size+3.6*.6))<1e-9);
});
test('a terrain ridge occludes a petal instead of pushing visible geometry upward',()=>{
  const row={x:0,z:0,phase:0,speed:.1,angle:0,reach:3.6,size:.045};
  const age=4,fall=.4,flutter=fall*8+age*.81;
  const x=fall*1.12+Math.sin(flutter)*.31,z=Math.cos(flutter*.77)*.35-fall*.74;
  const ridge=(px,pz)=>Math.hypot(px-x,pz-z)<.03?9:0;
  const p=pose(row,age,ridge);
  assert.deepEqual(p.scale,[0,0,0]);
  assert(Math.abs(p.position[1]-(9+.75*row.size))<1e-9);
});

test('static DEM endpoints are sampled only once per fall and refresh on a new cycle or terrain',()=>{
  const row={x:0,z:0,phase:.29,speed:.097,angle:1.2,reach:3.6,size:.062};
  let calls=0;
  const h=(x,z)=>{calls++;return .14*x-.07*z+Math.sin(x*.8)*.3;};
  for(let i=0;i<120;i++)pose(row,i/60,h);
  assert.equal(calls,122);
  const next=pose(row,10,h);
  assert.equal(calls,125);
  const changed=pose(row,10,(x,z)=>.14*x-.07*z+Math.sin(x*.8)*.3+9);
  assert(Math.abs(changed.position[1]-next.position[1]-9)<1e-9);
  // Culling can jump over many cycles: the current cycle must be recomputed.
  assert.deepEqual(pose(row,600,h),pose({...row},600,h));
  row.reach+=1;
  assert.deepEqual(pose(row,600,h),pose({...row},600,h));
});

test('anchored Quad petals start at the generated blossom center and descend to the DEM',()=>{
  const row={x:10,z:20,anchorY:13.5,phase:.29,speed:.097,angle:1.2,reach:3.6,size:.045};
  const h=(x,z)=>5+.02*x-.03*z;
  for(const cycle of [1,4,60]){
    const start=(cycle-row.phase)/row.speed;
    const a=pose(row,start+1e-8,h);
    assert(Math.hypot(a.position[0]-row.x,a.position[2]-row.z)<1e-7);
    assert(Math.abs(a.position[1]-row.anchorY)<1e-7);
    const mid=pose(row,start+.5/row.speed,h);
    assert(mid.position[1]<row.anchorY && mid.scale[0]>0);
    const last=pose(row,start+(1-1e-8)/row.speed,h);
    assert(Math.abs(last.position[1]-h(last.position[0],last.position[2])-.75*row.size)<1e-6);
  }
  const old=pose(row,10,h); row.anchorY+=2;
  assert.notEqual(pose(row,10,h).position[1],old.position[1]);
});

test('petal contact clearance follows live card size, and cached endpoints refresh when it changes',()=>{
  const h=()=>5;
  const row={x:0,z:0,anchorY:9,phase:0,speed:.1,angle:.2,reach:3.6,size:.022};
  // Sample just before landing, not after wrapping to the next release.
  const age=9.999999;
  const small=pose(row,age,h);
  assert(Math.abs(small.position[1]-5-.75*.022)<1e-6);
  row.size=.062;
  const large=pose(row,age,h);
  assert(Math.abs(large.position[1]-5-.75*.062)<1e-6);
  assert.deepEqual(large,pose({...row},age,h));
  assert(large.position[1]>small.position[1]);
  // A rotated card fits within the local radius on level ground.
  const radius=Math.hypot(.25,.67,.10);
  for(let i=1;i<1000;i++){
    const p=pose(row,i*.01,h);
    assert(p.position[1]-radius*p.scale[0]>=5-1e-9);
  }
});


test('near-contact petals fade at an uphill card edge without lifting the trajectory',()=>{
  const row={x:0,z:0,anchorY:8.6,phase:0,speed:.1,angle:.2,reach:3.6,size:.062};
  const flat=()=>5,age=9.8;
  const baseline=pose(row,age,flat),[x,y,z]=baseline.position;
  assert(baseline.scale[0]>0);
  const radius=.75*row.size;
  const edge=(px,pz)=>Math.hypot(px-x-radius,pz-z)<.005?5.2:5;
  const clipped=pose(row,age,edge);
  assert.deepEqual(clipped.position,baseline.position);
  assert.deepEqual(clipped.scale,[0,0,0]);
  assert.deepEqual(pose(row,4,edge),pose(row,4,flat));
});
test('edge sampling uses the live mapped Seattle DEM without changing airborne centers',()=>{
  let checked=0;
  for(const {point:[x,z]} of trees){
    const row={x,z,phase:0,speed:.1,angle:1.2,reach:3.6,size:.062};
    for(let i=940;i<1000;i++){
      const p=pose(row,i*.01),[px,py,pz]=p.position;
      assert(p.scale[0]>=0&&p.scale[0]<=row.size);
      if(p.scale[0]>0){
        const clearance=.75*row.size;
        for(let j=0;j<8;j++){
          const a=j*Math.PI/4;
          const h=height(px+Math.cos(a)*clearance,pz+Math.sin(a)*clearance);
          assert(py>=h+.75*p.scale[0]-1e-8);
        }
      }
      checked++;
    }
  }
  assert(checked>0);
});

test('invalid DEM endpoint hides the petal with a finite transform and retries after recovery',()=>{
  const row={x:0,z:0,anchorY:9,phase:0,speed:.1,angle:.2,reach:3.6,size:.062};
  let valid=false;
  const h=()=>valid?5:NaN;
  const hidden=pose(row,4,h);
  assert(hidden.position.every(Number.isFinite));
  assert(hidden.rotation.slice(0,3).every(Number.isFinite));
  assert.deepEqual(hidden.scale,[0,0,0]);
  valid=true;
  const recovered=pose(row,4,h);
  assert(recovered.scale[0]>0);
  assert.deepEqual(recovered,pose({...row},4,()=>5));
});

test('invalid current DEM sample does not poison cached endpoints or subsequent poses',()=>{
  const row={x:0,z:0,anchorY:9,phase:0,speed:.1,angle:.2,reach:3.6,size:.062};
  const baseline=pose(row,4,()=>5),[x,,z]=baseline.position;
  let missing=false;
  const h=(px,pz)=>missing&&Math.hypot(px-x,pz-z)<1e-8?Infinity:5;
  pose(row,3,h); // prime the cycle cache with valid release and landing
  missing=true;
  const hidden=pose(row,4,h);
  assert(hidden.position.every(Number.isFinite));
  assert.deepEqual(hidden.scale,[0,0,0]);
  missing=false;
  assert.deepEqual(pose(row,4,h),baseline);
});

test('petal release and landing ease to zero without changing the established phase windows',()=>{
  const row={x:0,z:0,anchorY:30,phase:0,speed:.1,angle:.2,reach:3.6,size:.062};
  const flat=()=>5;
  const scale=fall=>pose(row,fall/row.speed,flat).scale[0]/row.size;
  assert.equal(scale(0),0);
  assert(scale(.001)<.001);
  assert(scale(.999)<.001);
  assert(Math.abs(scale(.5/13)-.5)<1e-9);
  assert(Math.abs(scale(1-.5/15)-.5)<1e-9);
  assert(Math.abs(scale(1/13)-1)<1e-9);
  assert(Math.abs(scale(1-1/15)-1)<1e-9);
  assert.equal(scale(.5),1);
});
test('petal scaling has a continuous slope at the full-size transition',()=>{
  const row={x:0,z:0,anchorY:30,phase:0,speed:.1,angle:.2,reach:3.6,size:.062};
  const flat=()=>5, epsilon=1e-5;
  const scale=fall=>pose(row,fall/row.speed,flat).scale[0]/row.size;
  for(const f of [1/13,1-1/15]){
    assert(Math.abs(scale(f)-scale(f-epsilon))/epsilon<.01);
    assert(Math.abs(scale(f+epsilon)-scale(f))/epsilon<.01);
  }
});

test('terrain contact eases the card scale continuously without changing its center',()=>{
  const row={x:0,z:0,anchorY:9,phase:0,speed:.1,angle:.2,reach:3.6,size:.062};
  const age=4,baseline=pose(row,age,()=>5),[x,y,z]=baseline.position;
  const clearance=.75*row.size,span=2.5*row.size;
  const scale=t=>{
    const surface=y-clearance-span*t;
    const h=(px,pz)=>Math.hypot(px-x,pz-z)<.08?surface:5;
    const p=pose(row,age,h);
    assert.deepEqual(p.position,baseline.position);
    assert(p.position[1]>=surface+.75*p.scale[0]-1e-9);
    return p.scale[0]/row.size;
  };
  for(const t of [.1,.25,.5,.75,.9])assert(Math.abs(scale(t)-t*t*(3-2*t))<1e-9);
  assert(scale(.0001)<1e-6);
  assert(1-scale(.9999)<1e-6);
});
test('uphill card-edge contact uses the same eased fade without raising the petal',()=>{
  const row={x:0,z:0,anchorY:9,phase:0,speed:.1,angle:.2,reach:3.6,size:.062};
  const age=9.8,baseline=pose(row,age,()=>5),[x,y,z]=baseline.position;
  const clearance=.75*row.size,span=2.5*row.size,t=.12;
  const surface=y-clearance-span*t;
  assert(surface>5);
  const h=(px,pz)=>Math.hypot(px-x-clearance,pz-z)<.005?surface:5;
  const p=pose(row,age,h);
  assert.deepEqual(p.position,baseline.position);
  assert(Math.abs(p.scale[0]/row.size-t*t*(3-2*t))<1e-9);
  assert(p.position[1]>=surface+.75*p.scale[0]-1e-9);
});

test('malformed petal rows or clocks never upload non-finite instance transforms',()=>{
  const row={x:0,z:0,anchorY:9,phase:0,speed:.1,angle:.2,reach:3.6,size:.062};
  const invalid=[{x:NaN},{z:Infinity},{x:1e39},{size:0},{size:-1},{size:1e39},
    {speed:0},{speed:-1},{speed:Infinity},{phase:NaN},{angle:Infinity},{anchorY:1e39}];
  for(const patch of invalid){
    const p=pose({...row,...patch},4,()=>5);
    assert(p.position.every(v=>Number.isFinite(Math.fround(v))));
    assert(p.rotation.slice(0,3).every(Number.isFinite));
    assert.deepEqual(p.scale,[0,0,0]);
  }
  for(const age of [NaN,Infinity,Number.MAX_VALUE]){
    const p=pose({...row,speed:2},age,()=>5);
    assert(p.position.every(v=>Number.isFinite(Math.fround(v))));
    assert(p.rotation.slice(0,3).every(Number.isFinite));
    assert.deepEqual(p.scale,[0,0,0]);
  }
});
test('Float32-overflow DEM samples hide only the affected petal and allow recovery',()=>{
  const row={x:0,z:0,anchorY:9,phase:0,speed:.1,angle:.2,reach:3.6,size:.062};
  let valid=false;
  const h=()=>valid?5:1e39;
  const hidden=pose(row,4,h);
  assert(hidden.position.every(v=>Number.isFinite(Math.fround(v))));
  assert.deepEqual(hidden.scale,[0,0,0]);
  valid=true;
  assert.deepEqual(pose(row,4,h),pose({...row},4,()=>5));
});

test('uphill or level landing cannot make a blossom petal visibly rise or hover',()=>{
  const row={x:0,z:0,anchorY:.5,phase:0,speed:.1,angle:0,reach:2,size:.04};
  const a=8+10*.81;
  const ex=1.12+Math.sin(a)*.31,ez=(Math.cos(a*.77)-1)*.35-.74;
  for(const rise of [row.anchorY-.75*row.size,3]){
    const h=(x,z)=>Math.hypot(x-ex,z-ez)<.02?rise:0;
    for(const age of [2,4,6,8]){
      const p=pose(row,age,h);
      assert(p.position.every(Number.isFinite));
      assert.deepEqual(p.scale,[0,0,0]);
    }
    // The next cycle lands elsewhere and must not inherit the hidden state.
    assert(pose(row,14,h).scale[0]>0);
  }
  assert(pose(row,4,()=>0).scale[0]>0);
});

test('interior DEM ridge between center and perimeter hides a near-contact petal without lifting it',()=>{
  const row={x:0,z:0,anchorY:8.6,phase:0,speed:.1,angle:.2,reach:3.6,size:.062};
  const age=9.8,baseline=pose(row,age,()=>5),[x,,z]=baseline.position;
  const half=.75*row.size*.5;
  assert(baseline.scale[0]>0);
  const ridge=(px,pz)=>Math.hypot(px-x-half,pz-z)<.003?5.2:5;
  const clipped=pose(row,age,ridge);
  assert.deepEqual(clipped.position,baseline.position);
  assert.deepEqual(clipped.scale,[0,0,0]);
});

test('grove culling skips malformed anchors and preserves the strict SNU range boundary',()=>{
  const valid={point:[0,0]};
  const broken=[null,{}, {point:null},{point:[NaN,0]},{point:[0,Infinity]},{point:[1]},{point:[0,0,0]}];
  assert.equal(petalGroveVisible([...broken,valid],{x:219.999,z:0}),true);
  assert.equal(petalGroveVisible([...broken,valid],{x:220,z:0}),false);
  assert.equal(petalGroveVisible([...broken,valid],{x:132,z:176}),false);
  assert.equal(petalGroveVisible([...broken,valid],{x:131.999,z:176}),true);
  assert.equal(petalGroveVisible(broken,undefined),false);
  assert.equal(petalGroveVisible([...broken,valid],undefined),true);
  assert.equal(petalGroveVisible(null,{x:0,z:0}),false);
  for(const range of [0,-1,NaN,Infinity])
    assert.equal(petalGroveVisible([valid],{x:0,z:0},range),false);
});

test('fully occluded petals skip the mapped overlay query but visible petals still check it',()=>{
  const row={x:0,z:0,anchorY:8.6,phase:0,speed:.1,angle:.2,reach:3.6,size:.062};
  const age=9.8, baseline=pose(row,age,()=>5),[x,,z]=baseline.position;
  let calls=0;
  const ridge=(px,pz)=>Math.hypot(px-x-.75*row.size,pz-z)<.005?5.2:5;
  ridge.maxOverlayRise=.123;
  ridge.overlayContact=()=>{calls++;return 5.3;};
  assert.deepEqual(pose(row,age,ridge).scale,[0,0,0]);
  assert.equal(calls,0);
  const flat=()=>5;
  flat.maxOverlayRise=.123;
  flat.overlayContact=()=>{calls++;return 5.3;};
  assert.deepEqual(pose(row,age,flat).scale,[0,0,0]);
  assert.equal(calls,1);
});

test('fixed near-contact directions retain the exact ordered DEM probes',()=>{
  const row={x:0,z:0,anchorY:8.6,phase:0,speed:.1,angle:.2,reach:3.6,size:.062};
  const age=9.8,baseline=pose(row,age,()=>5),[x,,z]=baseline.position;
  assert(baseline.scale[0]>0);
  const probes=[];
  const flat=(px,pz)=>{probes.push([px,pz]);return 5;};
  assert.deepEqual(pose(row,age,flat),baseline);
  const expected=[],clearance=.75*row.size;
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,dx=Math.cos(a)*clearance,dz=Math.sin(a)*clearance;
    for(const f of [1,.5])expected.push([x+dx*f,z+dz*f]);
  }
  assert.deepEqual(probes.slice(-16),expected);
});
