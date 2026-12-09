import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

// Execute the production module with only its Three.js student factory replaced.
// No WebGL or saved player data needed for these deterministic regressions.
const mock = `const createStudent=()=>({userData:{animate(...args){this.last=args}},position:{set(x,y,z){Object.assign(this,{x,y,z})}},rotation:{},scale:{setScalar(){}},visible:true});
export class Group{constructor(){this.children=[]}add(o){this.children.push(o)}}`;
const source=readFileSync(new URL('../systems/campus-pedestrians.js',import.meta.url),'utf8');
const api=await import('data:text/javascript;base64,'+Buffer.from(source.replace("import {createStudent} from './student.js';",mock)).toString('base64'));

test('each speaker keeps a separate simulation-clock cooldown on reentry',()=>{
  const a={index:0},b={index:1},r=api.createChatterRotation();
  assert.equal(r.index(a,3,0),0);
  assert.equal(r.index(b,3,1),1);
  assert.equal(r.index(a,3,2),0);
  assert.equal(r.index(b,3,5.99),1);
  assert.equal(r.index(a,3,6),1);
  assert.equal(r.index(b,3,6),1);
  assert.equal(r.index(b,3,7),2);
  assert.equal(r.index(b,3,30),0);
});
test('paused walker stays planted when its path was blocked',()=>{
  let obstacle=false;
  const scene=new api.Group(),camera={x:41,z:-264};
  const crowd=api.addCampusPedestrians({Group:api.Group},scene,[{id:1,tags:{highway:'footway'},points:[[20,-264],[60,-264]]}],()=>0,()=>obstacle);
  assert.equal(crowd.count,1);
  const walker=scene.children[0].children[0];
  crowd.update(0,camera);
  crowd.update(.1,camera);
  assert.equal(walker.userData.last[1],.61);
  obstacle=true;
  crowd.update(.1,camera);
  assert.equal(walker.userData.last[1],0);
  const x=walker.position.x;
  crowd.update(0,camera);
  assert.equal(walker.userData.last[1],0);
  assert.equal(walker.position.x,x);
  obstacle=false;
  crowd.update(.1,camera);
  assert.equal(walker.userData.last[1],.61);
});
