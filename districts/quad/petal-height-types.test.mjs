import {test} from 'node:test';
import assert from 'node:assert/strict';
import {posePetal} from './petal-pose.mjs';
import {quadPetalSurface,QUAD_WALK_BIAS} from './petal-surface.mjs';

const square=[[-2,-2],[2,-2],[2,2],[-2,2]];
const row={x:0,z:0,anchorY:9,phase:0,speed:.1,angle:.2,reach:3.6,size:.062};
function pose(h,age=4,r=row){
  const o={}; for(const k of ['position','rotation','scale'])o[k]={set(...v){this.v=v;}};
  posePetal(r,age,h,o);return Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v.v]));
}
test('non-numeric raw DEM samples never become petal or overlay elevations',()=>{
  for(const bad of [null,false,true,'5','',undefined,NaN,Infinity]){
    const h=()=>bad;
    const surface=quadPetalSurface(h,[],[square]);
    assert(Number.isNaN(surface(0,0)));
    assert(Number.isNaN(surface.overlayContact(0,0,.1)));
    for(const sample of [h,surface]){
      const result=pose(sample);
      assert(result.position.every(Number.isFinite));
      assert(result.scale.every(v=>v===0));
    }
  }
});
test('invalid edge-only DEM sample rejects contact without changing mapped geometry',()=>{
  const h=quadPetalSurface((x,z)=>x===2?null:5,[],[square]);
  assert.equal(h(0,0),5+QUAD_WALK_BIAS);
  assert(Number.isNaN(h.overlayContact(1.95,0,.1)));
  assert.equal(h.overlayContact(3,0,.1),-Infinity);
});
test('valid zero and negative DEM remain usable, including after missing sample recovery',()=>{
  for(const y of [0,-5,5]){
    let valid=false;const h=()=>valid?y:null;
    assert(pose(h).scale.every(v=>v===0));valid=true;
    assert(pose(h).scale[0]>0);
    const s=quadPetalSurface(h,[],[square]);
    assert.equal(s(0,0),y+QUAD_WALK_BIAS);
    assert.equal(s.overlayContact(0,0,.1),y+QUAD_WALK_BIAS);
  }
});
