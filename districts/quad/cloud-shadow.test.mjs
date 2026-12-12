import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {addFloweringCherryGrove} from '../../systems/flowering-cherry.js';
import {addQuadLandscape} from '../../systems/quad-landscape.js';
import {readFileSync} from 'node:fs';
import {triangleHeight} from '../../systems/terrain.js';

const sky=()=>({uCloud:{value:new T.Vector4(.5,0,0,.5)},sunDir:{value:new T.Vector3(0,1,0)},uCloudShadowStrength:{value:.5}});
function checkShadow(material,U){
  const shader={uniforms:{},vertexShader:'#include <worldpos_vertex>',fragmentShader:'#include <lights_fragment_begin>'};
  material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uwCloud,U.uCloud);
  assert.equal(shader.uniforms.uwCloudSun,U.sunDir);
  assert.equal(shader.uniforms.uwCloudStrength,U.uCloudShadowStrength);
  assert.ok(shader.vertexShader.includes('instanceMatrix * uwCloudLocal'));
  assert.ok(shader.fragmentShader.includes('directLight.color *= uwTerrainCloudShade(uwCloudWorld)'));
  assert.ok(material.customProgramCacheKey().includes('uw-snu-terrain-cloud-v2'));
}
test('main landcover sixth-argument sky uniforms remain compatible with Yoshino detail',()=>{
  const group=new T.Group(),U=sky(),node={id:1,point:[0,0]};
  const anchors=addFloweringCherryGrove(T,group,[node],()=>12,()=>.58,U);
  assert.equal(anchors.get(node).length,11);
  for(const name of ['Yoshino cherry trunks, roots and branches','Yoshino cherry bloom clusters'])
    checkShadow(group.getObjectByName(name).material,U);
  const plain=new T.Group();
  addFloweringCherryGrove(T,plain,[node],()=>12,()=>.58);
  for(const name of ['Yoshino cherry trunks, roots and branches','Yoshino cherry bloom clusters']){
    const a=group.getObjectByName(name),b=plain.getObjectByName(name);
    assert.deepEqual(a.instanceMatrix.array,b.instanceMatrix.array);
    assert.deepEqual(a.instanceColor.array,b.instanceColor.array);
  }
});
test('mapped Quad ground, bloom LOD and terminal twigs share cloud lighting when supplied',()=>{
  const world=JSON.parse(readFileSync(new URL('../../data/world.json',import.meta.url)));
  const {grid:g}=JSON.parse(readFileSync(new URL('../../data/terrain.json',import.meta.url)));
  const height=(x,z)=>triangleHeight(g,g.heights,x,z);
  const scene=new T.Scene(),U=sky();
  const result=addQuadLandscape(T,scene,world,height,()=>false,null,U);
  assert.equal(result.stats.trees,28);
  assert.equal(result.stats.lawns,28);
  assert.equal(result.stats.petals,308);
  for(const name of ['Yoshino cherry trunks, roots and branches','Yoshino cherry bloom clusters','Yoshino terminal twigs','Liberal Arts Quad brick walks','Liberal Arts Quad mapped lawns'])
    checkShadow(scene.getObjectByName(name).material,U);
  const near=scene.getObjectByName('Yoshino cherry bloom clusters'),far=scene.getObjectByName('Yoshino cherry bloom clusters-distant');
  assert.equal(near.material,far.material);
  assert.equal(near.instanceMatrix,far.instanceMatrix);
  assert.equal(scene.getObjectByName('Yoshino terminal twigs').material,scene.getObjectByName('Yoshino cherry trunks, roots and branches').material);
});
