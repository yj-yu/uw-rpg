import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {applyQuadGroundNormals} from './ground-normals.mjs';
import {addQuadLandscape} from '../../systems/quad-landscape.js';
import {triangleHeight} from '../../systems/terrain.js';

test('Quad overlay normals interpolate the shared terrain triangle and retain positions', () => {
  const ground=new T.PlaneGeometry(4,4,1,1).rotateX(-Math.PI/2).translate(2,0,2);
  ground.attributes.position.setY(3,3);
  ground.computeVertexNormals();
  const overlay=new T.BufferGeometry();
  overlay.setAttribute('position',new T.Float32BufferAttribute([0,.1,0,2,.1,2,4,3.1,4],3));
  const before=Array.from(overlay.attributes.position.array);
  assert.equal(applyQuadGroundNormals(T,overlay,ground),true);
  const n=ground.attributes.normal, o=overlay.attributes.normal;
  const at=(attr,i)=>new T.Vector3().fromBufferAttribute(attr,i);
  assert.ok(at(o,0).distanceTo(at(n,0))<1e-6);
  assert.ok(at(o,1).distanceTo(at(n,1).add(at(n,2)).normalize())<1e-6);
  assert.ok(at(o,2).distanceTo(at(n,3))<1e-6);
  assert.deepEqual(Array.from(overlay.attributes.position.array),before);
  assert.equal(applyQuadGroundNormals(T,overlay,null),false);
  assert.equal(overlay.attributes.normal,o);
});

test('Seattle mapped Quad overlays use shared DEM normals without moving terrain vertices', () => {
  const data=JSON.parse(readFileSync(new URL('../../data/world.json',import.meta.url),'utf8'));
  const g=JSON.parse(readFileSync(new URL('../../data/terrain.json',import.meta.url),'utf8')).grid;
  const values=new Float32Array(g.heights);
  const ground=new T.PlaneGeometry(g.dx*(g.nx-1),g.dz*(g.nz-1),g.nx-1,g.nz-1)
    .rotateX(-Math.PI/2).translate(g.x+g.dx*(g.nx-1)/2,0,g.z+g.dz*(g.nz-1)/2);
  for(let i=0;i<values.length;i++) ground.attributes.position.setY(i,values[i]);
  ground.computeVertexNormals();
  const height=(x,z)=>triangleHeight(g,values,x,z);
  const scene=new T.Scene();
  const {stats}=addQuadLandscape(T,scene,data,height,()=>false,ground);
  assert.ok(stats.lawns>0 && stats.walkSegments>0 && stats.trees>0);
  for(const [name,bias] of [['Liberal Arts Quad mapped lawns',.075],['Liberal Arts Quad brick walks',.123]]) {
    const geo=scene.getObjectByName(name).geometry,p=geo.attributes.position,n=geo.attributes.normal;
    assert.ok(p.count>0);
    for(let i=0;i<p.count;i++){
      assert.ok(Math.abs(p.getY(i)-height(p.getX(i),p.getZ(i))-bias)<1e-4);
      assert.ok(n.getY(i)>0 && Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-6);
    }
    const expected=n.clone();
    assert.equal(applyQuadGroundNormals(T,geo,ground),true);
    assert.deepEqual(geo.attributes.normal.array,expected.array);
  }
});
