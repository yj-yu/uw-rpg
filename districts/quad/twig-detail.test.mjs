import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {addFloweringCherryGrove} from '../../systems/flowering-cherry.js';
import {triangleHeight} from '../../systems/terrain.js';
import {toQuad} from './walk-boundary.mjs';
import {addCherryTwigs,createTwigGeometry} from './twig-detail.mjs';

export function verifyTwigDetail(T,addFloweringCherryGrove,addCherryTwigs,trees,height,toQuad,assert){
  const old=new T.Group(),next=new T.Group(),scale=p=>{const [u,v]=toQuad(p);return v>0&&v<41&&u<49?.69:.95;};
  const a=addFloweringCherryGrove(T,old,trees,height,scale);
  const b=addFloweringCherryGrove(T,next,trees,height,scale,null,null,addCherryTwigs);
  for(const name of ['Yoshino cherry trunks, roots and branches','Yoshino cherry bloom clusters']){
    const m=old.getObjectByName(name),n=next.getObjectByName(name);
    assert.deepEqual(n.instanceMatrix.array,m.instanceMatrix.array);
    assert.deepEqual(n.instanceColor.array,m.instanceColor.array);
  }
  assert.deepEqual([...a.values()],[...b.values()]);
  const twigs=next.getObjectByName('Yoshino terminal twigs');
  assert.equal(twigs.material,next.getObjectByName('Yoshino cherry trunks, roots and branches').material);
  assert(twigs.count>trees.length*50&&twigs.count<=trees.length*56);
  assert.equal(twigs.geometry.index.count/3,20);
  assert(twigs.instanceMatrix.array.every(Number.isFinite));
  assert(Number.isFinite(twigs.boundingSphere.radius));
  const matrix=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();
  const endpoint=new T.Vector3();let minClearance=Infinity;
  for(let i=0;i<twigs.count;i++){
    twigs.getMatrixAt(i,matrix);matrix.decompose(p,q,s);
    assert(s.x>0&&s.x<.03&&s.y>.12&&s.y<2.5&&Math.abs(s.x-s.z)<1e-6);
    for(const y of [-.5,.5]){
      endpoint.set(0,y,0).applyMatrix4(matrix);
      const clearance=endpoint.y-height(endpoint.x,endpoint.z);
      assert(clearance>0);minClearance=Math.min(minClearance,clearance);
    }
  }
  assert.equal(addCherryTwigs(T,new T.Group(),twigs.material,[]),null);
  return {trees:trees.length,twigs:twigs.count,triangles:twigs.count*20,anchors:[...b.values()].flat().length,minClearance};
}
test('mapped Quad terminal shoots reuse the existing crown and preserve every old transform',()=>{
  const world=JSON.parse(readFileSync(new URL('../../data/world.json',import.meta.url)));
  const {grid:g}=JSON.parse(readFileSync(new URL('../../data/terrain.json',import.meta.url)));
  assert.equal(g.verticalDatum,'NAVD88');
  const trees=world.trees.filter(node=>{
    const [u,v]=toQuad(node.point);
    return u>17&&u<160&&v>-7&&v<50&&/yoshino|yedoensis/i.test([node.tags?.species,node.tags?.['species:en']].filter(Boolean).join(' '));
  });
  assert.equal(trees.length,28);
  verifyTwigDetail(T,addFloweringCherryGrove,addCherryTwigs,trees,(x,z)=>triangleHeight(g,g.heights,x,z),toQuad,assert);
});

test('terminal shoot bark follows the same longitudinal U and circumferential V as the parent branches',()=>{
  const original=new T.CylinderGeometry(.30,1,1,5,1,false);
  const aligned=createTwigGeometry(T);
  const side=original.groups.find(g=>g.materialIndex===0);
  const sideVertices=new Set(Array.from(original.index.array.slice(side.start,side.start+side.count)));
  assert.equal(sideVertices.size,12);
  assert.deepEqual(aligned.index.array,original.index.array);
  for(const key of ['position','normal'])
    assert.deepEqual(aligned.attributes[key].array,original.attributes[key].array);
  const a=original.attributes.uv,b=aligned.attributes.uv;
  for(let i=0;i<a.count;i++){
    assert.equal(b.getX(i),sideVertices.has(i)?a.getY(i):a.getX(i));
    assert.equal(b.getY(i),sideVertices.has(i)?a.getX(i):a.getY(i));
  }
  assert.equal(b.getX(0),b.getX(5));
  assert.equal(b.getY(0),0);
  assert.equal(b.getY(5),1);
  assert.equal(b.getX(6),0);
  assert.equal(b.getX(0),1);
  original.dispose();aligned.dispose();
});

test('terminal shoots reuse the live sector LOD with shared transforms and closed distant geometry',()=>{
  const group=new T.Group(),material=new T.MeshStandardMaterial();
  const rows=[{a:new T.Vector3(3,4,-2),b:new T.Vector3(4,5,-1),r:.014},
    {a:new T.Vector3(1,5,2),b:new T.Vector3(2,6,3),r:.018}];
  const near=addCherryTwigs(T,group,material,rows);
  const lod=near.parent;
  assert.ok(lod.isLOD);
  const far=lod.levels[1].object;
  assert.equal(far.name,'Yoshino terminal twigs-distant');
  assert.equal(near.geometry.index.count/3,20);
  assert.equal(far.geometry.index.count/3,12);
  assert.equal(near.count,rows.length);
  assert.equal(far.count,near.count);
  assert.equal(far.instanceMatrix,near.instanceMatrix);
  assert.equal(far.instanceColor,near.instanceColor);
  assert.equal(far.material,near.material);
  assert.equal(far.visible,false);
  assert.equal(lod.levels[1].distance,near.boundingSphere.radius+220);
  assert.equal(lod.levels[1].hysteresis,.12);
  assert.ok(far.boundingSphere.radius>0);
  assert.ok(far.geometry.attributes.uv.array.every(Number.isFinite));
  const camera=new T.PerspectiveCamera();
  group.updateMatrixWorld(true);
  camera.position.copy(lod.position);camera.updateMatrixWorld(true);lod.update(camera);
  assert.equal(near.visible,true);assert.equal(far.visible,false);
  camera.position.copy(lod.position).add(new T.Vector3(0,0,lod.levels[1].distance+1));
  camera.updateMatrixWorld(true);lod.update(camera);
  assert.equal(near.visible,false);assert.equal(far.visible,true);
  camera.position.copy(lod.position);camera.updateMatrixWorld(true);lod.update(camera);
  assert.equal(near.visible,true);assert.equal(far.visible,false);
});

test('malformed terminal shoots cannot corrupt the valid mapped geometry or shared LOD bounds',()=>{
  const material=new T.MeshStandardMaterial(), group=new T.Group();
  const good=[{a:new T.Vector3(3,4,-2),b:new T.Vector3(4,5,-1),r:.014},
    {a:new T.Vector3(1,5,2),b:new T.Vector3(2,6,3),r:.018}];
  const invalid=[
    {a:new T.Vector3(Infinity,4,-2),b:good[0].b,r:.014},
    {a:new T.Vector3(NaN,0,0),b:good[0].b,r:.014},
    {a:new T.Vector3(-1e308,0,0),b:new T.Vector3(1e308,0,0),r:.014},
    {a:new T.Vector3(1e40,0,0),b:new T.Vector3(2e40,0,0),r:.014},
    {...good[0],r:1e40},{...good[0],r:1e-100},
    {a:new T.Vector3(),b:new T.Vector3(.01,0,0),r:.01},
    null,{a:null,b:good[0].b,r:.014},
  ];
  const expected=addCherryTwigs(T,new T.Group(),material,good);
  const near=addCherryTwigs(T,group,material,[good[0],...invalid,good[1]]);
  const far=near.parent.levels[1].object;
  assert.equal(near.count,2);
  assert.deepEqual(near.instanceMatrix.array,expected.instanceMatrix.array);
  assert.deepEqual(near.instanceColor.array,expected.instanceColor.array);
  assert.ok(near.instanceMatrix.array.every(Number.isFinite));
  assert.ok(Number.isFinite(near.boundingSphere.radius));
  assert.ok(Number.isFinite(far.boundingSphere.radius));
  assert.equal(far.count,2);
  assert.equal(far.instanceMatrix,near.instanceMatrix);
  const empty=new T.Group();
  assert.equal(addCherryTwigs(T,empty,material,invalid),null);
  assert.equal(empty.children.length,0);
});

export function verifyTwigMeanWidth(T,addCherryTwigs,assert){
  const group=new T.Group(), material=new T.MeshStandardMaterial();
  const rows=[{a:new T.Vector3(3,4,-2),b:new T.Vector3(4,5,-1),r:.014}];
  const near=addCherryTwigs(T,group,material,rows),far=near.parent.levels[1].object;
  // Compare projected cross-section width over a full rotation using the
  // actual cylinder vertices, not the correction formula under test.
  function meanWidth(g){
    const p=g.attributes.position, n=720;
    let sum=0;
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n, x=Math.cos(a),z=Math.sin(a);
      let lo=Infinity,hi=-Infinity;
      for(let j=0;j<p.count;j++)if(p.getY(j)<0){
        const v=p.getX(j)*x+p.getZ(j)*z;
        lo=Math.min(lo,v);hi=Math.max(hi,v);
      }
      sum+=hi-lo;
    }
    return sum/n;
  }
  const nearWidth=meanWidth(near.geometry), farWidth=meanWidth(far.geometry);
  const error=Math.abs(farWidth/nearWidth-1);
  assert(error<1e-4,'mean projected width mismatch: '+error);
  assert(near.geometry.index.count/3===20 && far.geometry.index.count/3===12,'triangle budget');
  assert(near.instanceMatrix===far.instanceMatrix && near.instanceColor===far.instanceColor,'shared instances');
  assert(Number.isFinite(far.boundingSphere.radius),'finite far bounds');
  return {nearWidth,farWidth,error};
}
test('terminal shoot LOD preserves mean projected width without increasing triangle count',()=>verifyTwigMeanWidth(T,addCherryTwigs,assert));
