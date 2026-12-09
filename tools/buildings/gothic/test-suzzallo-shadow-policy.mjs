import assert from 'node:assert/strict';
import {applyCampusRoofShadowPolicy} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';
const nodes=[{isMesh:true},{isMesh:true,castShadow:true,receiveShadow:true},{isMesh:false,castShadow:'unchanged'}];
const root={traverse(fn){for(const o of nodes)fn(o);}};
for(const castShadow of [true,false])for(const receiveShadow of [true,false]){
  applyCampusRoofShadowPolicy(root,{castShadow,receiveShadow});
  for(const o of nodes.slice(0,2)){
    assert.equal(o.castShadow,castShadow);
    assert.equal(o.receiveShadow,receiveShadow);
  }
  assert.equal(nodes[2].castShadow,'unchanged');
}
applyCampusRoofShadowPolicy(root,null);
assert(nodes.slice(0,2).every(o=>!o.castShadow&&!o.receiveShadow));
console.log('Roof and gutter shadow policy follows the native supporting mesh.');
