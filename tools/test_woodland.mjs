import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {woodlandProxyPoints} from '../systems/woodland.js';
import {stemGeometry,crownGeometry} from '../systems/tree-geometry.js';

const a={id:7,tags:{natural:'wood',leaf_type:'broadleaved'},points:[[-48,-48],[48,-48],[48,48],[-48,48],[-48,-48]]};
const road={tags:{highway:'residential'},points:[[-50,0],[50,0]]};
const occupied=[[12,24]],blocked=(x,z)=>x<0;
const points=woodlandProxyPoints([a],[road],blocked,occupied);
assert(points.length>0);
assert(points.every(p=>p.point[0]>=0&&Math.abs(p.point[1])>=7));
assert(points.every(p=>Math.hypot(p.point[0]-12,p.point[1]-24)>=8));
assert(points.every(p=>p.areaId===7&&p.kind==='deciduous'));
assert.deepEqual(points,woodlandProxyPoints([a],[road],blocked,occupied));
assert.equal(woodlandProxyPoints([{...a,tags:{leisure:'park'}}],[],()=>false,[]).length,0);
assert.equal(woodlandProxyPoints([{...a,points:a.points.slice(0,4)}],[],()=>false,[]).length,0);
for(const make of [stemGeometry,crownGeometry]){
 const g=make(T,false);
 assert(g.attributes.position.count>0);
 assert.equal(g.attributes.position.count,g.attributes.normal.count);
 assert(g.attributes.position.array.every(Number.isFinite));
 g.computeBoundingBox();assert(!g.boundingBox.isEmpty());g.dispose();
}
const w=JSON.parse(fs.readFileSync('data/world.json','utf8'));
const source=w.areas.filter(a=>a.tags?.natural==='wood'||a.tags?.landuse==='forest');
const actual=woodlandProxyPoints(w.areas,w.roads,()=>false,(w.trees||[]).map(t=>t.point));
assert(source.length>0&&actual.length>0);
assert(actual.every(p=>source.some(a=>a.id===p.areaId)));
console.log('OSM woodland polygon placement and KAIST geometry checks passed:',source.length,'source polygons,',actual.length,'candidate proxies before collision rejection (not surveyed trees)');

// Segment subdivision must not change the visible row spacing.
const {walkLine}=await import('../systems/landcover.js');
const samples=(p,s=8)=>{const out=[];walkLine(p,s,(x,z)=>out.push([x,z]));return out};
assert.deepEqual(samples([[0,0],[24,0]]),[[4,0],[12,0],[20,0]]);
assert.deepEqual(samples([[0,0],[3,0],[7,0],[24,0]]),[[4,0],[12,0],[20,0]]);
assert.deepEqual(samples([[0,0],[4,0],[4,12]]),[[4,0],[4,8]]);
assert.deepEqual(samples([[0,0],[0,0],[16,0]]),[[4,0],[12,0]]);
assert.deepEqual(samples([[0,0],[3,0]]),[]);
assert.deepEqual(samples([[0,0],[NaN,0],[20,0]]),[]);
assert.deepEqual(samples([[0,0]]),[]);
assert.throws(()=>samples([[0,0],[10,0]],0),RangeError);
console.log('Eight continuous tree-row sampling checks passed');

const {selectTreeLocations,treeKind}=await import('../systems/tree-placement.js');
assert.equal(treeKind({leaf_type:'needleleaved'}),'evergreen');
assert.equal(treeKind({genus:'Pseudotsuga'}),'evergreen');
assert.equal(treeKind({species:'Prunus serrulata'}),'cherry');
assert.equal(treeKind({leaf_type:'broadleaved',leaf_cycle:'evergreen'}),'deciduous');
assert.equal(treeKind({}),'deciduous');
const exact=[{id:1,point:[0,0]},{id:2,point:[1,0]},{id:1,point:[20,0]},{id:3,point:[NaN,0]},{id:4,point:[9,0]}];
const selected=selectTreeLocations(exact,[{id:8,points:[[0,0],[24,0]]}],x=>x===9,walkLine);
assert.deepEqual(selected.filter(t=>!t.rowSample).map(t=>t.id),[1,2]);
assert.deepEqual(selected.filter(t=>t.rowSample).map(t=>t.point),[[12,0],[20,0]]);
assert(selected.some(t=>t.point[0]===1));
assert(selected.every(t=>Number.isFinite(t.point[0])));
console.log('Mapped node priority and tree tag classification passed');

// Exercise the exact imported shader hook and texture adapter without requiring a DOM.
const {leafMaterial}=await import('../systems/tree-geometry.js');
let ellipses=0;
const fakeCanvas={getContext:()=>({fillRect(){},beginPath(){},ellipse(){ellipses++},fill(){}})};
const material=leafMaterial(T,0x315d45,fakeCanvas);
assert.equal(fakeCanvas.width,256);assert.equal(fakeCanvas.height,256);
assert(ellipses>=6370);assert.equal(material.color.getHex(),0x315d45);
assert(material.vertexColors&&material.userData.uwLeafDetail);
const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
material.onBeforeCompile(shader);
assert(shader.vertexShader.includes('#ifdef USE_INSTANCING')&&shader.vertexShader.includes('instanceMatrix'));
assert(shader.fragmentShader.includes('texture2D(leafDetail,tile)'));
assert.equal(shader.uniforms.leafDetail.value.wrapS,T.RepeatWrapping);
assert.equal(shader.uniforms.leafDetail.value.wrapT,T.RepeatWrapping);
shader.uniforms.leafDetail.value.dispose();material.dispose();
console.log('KAIST procedural foliage texture and shader adapter checks passed');
