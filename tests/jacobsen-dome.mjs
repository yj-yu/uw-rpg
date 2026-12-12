import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createBuildingBatches} from '../systems/building-batches.js';

const world=JSON.parse(readFileSync(new URL('../data/world.json',import.meta.url)));
const observatory=world.buildings.find(b=>String(b.id)==='54029691');
function render(b) {
 const prev=globalThis.document;
 try {
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){}})})};
  const scene=new T.Scene();
  const batch=createBuildingBatches(T,scene,(x,z)=>55+x*.1-z*.05);
  batch.add(b,6.4);
  batch.finish();
  return scene;
 } finally {
  if(prev===undefined)delete globalThis.document;else globalThis.document=prev;
 }
}
test('OBS dome sits on the same sloped-site roof in both footprint windings',()=>{
 for(const points of [observatory.points,observatory.points.slice().reverse()]){
  const scene=render({...observatory,points});
  const dome=scene.getObjectByName('Jacobsen Observatory dome');
  assert.equal(dome.children.length,3);
  const roof=scene.children.filter(m=>m.isMesh).find(m=>!m.geometry.attributes.uv);
  assert.ok(Math.abs(dome.position.y-roof.geometry.attributes.position.getY(0))<.00001);
  const box=new T.Box3().setFromObject(dome);
  assert.ok(Math.abs(box.min.y-dome.position.y)<.001);
  assert.ok(box.max.y>dome.position.y+3.4);
  assert.ok(dome.children.every(m=>m.geometry.attributes.position.array.every(Number.isFinite)));
 }
});
test('Dome does not follow a stale identity or move into empty space',()=>{
 for(const b of [{...observatory,id:1},{...observatory,tags:{ref:'OTHER'}},
  {...observatory,points:observatory.points.map(([x,z])=>[x+10,z])}]){
  assert.equal(render(b).getObjectByName('Jacobsen Observatory dome'),undefined);
 }
});
