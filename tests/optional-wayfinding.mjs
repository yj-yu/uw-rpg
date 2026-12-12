import test from 'node:test';
import assert from 'node:assert/strict';
import {mountOptionalWayfinding} from '../systems/optional-wayfinding.js';
const blocked=()=>false;
const context={T:{},scene:{},world:{},terrain:{},dem:{},blocked,skyUniforms:{}};
test('fallback never loads district without verified terrain and DEM',async()=>{
  for(const missing of ['terrain','dem']){
    let calls=0;
    const m=await mountOptionalWayfinding({...context,[missing]:null,load:()=>{calls++;}});
    assert.equal(calls,0);assert.equal(m.count,0);assert.equal(m.furnitureBlocked,blocked);
  }
});
test('passes the real input objects and shared sky through, reserves furniture only',async()=>{
  const reservation=()=>true;
  const mount={count:11,furnitureBlocked:reservation};
  const m=await mountOptionalWayfinding({...context,load:async()=>({addAveWayfinding(...args){
    assert.deepEqual(args,[context.T,context.scene,context.world,context.terrain,context.dem,blocked,undefined,context.skyUniforms]);
    return mount;
  }})});
  assert.equal(m,mount);assert.equal(m.furnitureBlocked(),true);assert.equal(blocked(),false);
});
test('import or mount failure preserves the original furniture blocker',async()=>{
  for(const load of [async()=>{throw Error('import');},async()=>({addAveWayfinding(){throw Error('mount');}})]){
    const warnings=[];
    const m=await mountOptionalWayfinding({...context,load,warn:(...args)=>warnings.push(args)});
    assert.equal(m.count,0);assert.equal(m.furnitureBlocked,blocked);assert.equal(warnings.length,1);
  }
});
