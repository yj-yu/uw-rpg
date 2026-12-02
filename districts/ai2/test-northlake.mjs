import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createNorthlake,isNorthlake} from './northlake.mjs';
// API stand-ins: exercise the actual model module without a Three.js install.
class Group {children=[];add(x){this.children.push(x)}}
class Shape {p=[];holes=[];moveTo(...a){this.p.push(a)}lineTo(...a){this.p.push(a)}closePath(){}}
class ExtrudeGeometry {constructor(shape,o){this.shape=shape;this.o=o}rotateX(a){this.rx=a}translate(...a){this.translation=a}}
class MeshStandardMaterial {constructor(o){Object.assign(this,o)}}
class Mesh {constructor(g,m){this.geometry=g;this.material=m}}
class InstancedMesh extends Mesh {constructor(g,m,n){super(g,m);this.count=n;this.rows=[]}setMatrixAt(i,m){this.rows[i]=structuredClone(m)}computeBoundingBox(){this.box=true}computeBoundingSphere(){this.sphere=true}}
class Object3D {position={set:(...a)=>this.p=a};rotation={set:(...a)=>this.r=a};scale={set:(...a)=>this.s=a};updateMatrix(){this.matrix=[...this.p,...this.r,...this.s]}}
const T={Group,Shape,Path:Shape,ExtrudeGeometry,MeshStandardMaterial,Mesh,InstancedMesh,Object3D,BoxGeometry:class{}};
const building={tags:{name:'Northlake Commons',height:'24'},points:[[100,200],[112,200],[112,210],[100,210],[100,200]]};
test('exact name or address, unrelated rejected',()=>{assert(isNorthlake({name:'Northlake Commons'}));assert(isNorthlake({'addr:housenumber':3800,'addr:street':'Latona Ave NE'}));assert(!isNorthlake({'addr:housenumber':3801,'addr:street':'Latona Ave NE'}));assert.equal(createNorthlake(T,{tags:{name:'Ai2'},points:building.points}),null)});
test('malformed and degenerate geometry rejected',()=>{for(const points of [null,[],[null],[[0,0],[1,1],[2,2]],[[0,0],[4,0],[NaN,4]]])assert.equal(createNorthlake(T,{...building,points}),null)});
test('geometry preserves core footprint and input',()=>{const original=structuredClone(building);const g=createNorthlake(T,building);assert.equal(g.userData.height,24);assert.equal(g.userData.heightEstimate,false);assert.deepEqual(g.children[0].geometry.shape.p,[[100,-200],[112,-200],[112,-210],[100,-210]]);assert.deepEqual(building,original)});
test('instancing matrices finite and bounds recomputed',()=>{const g=createNorthlake(T,building);const batches=g.children.slice(1);assert(batches.length<=8);for(const b of batches){assert.equal(b.rows.length,b.count);assert(b.box&&b.sphere);for(const row of b.rows){assert(row.every(Number.isFinite));assert(row.slice(6).every(x=>x>0));assert(row[0]>=99.5&&row[0]<=112.5&&row[2]>=199.5&&row[2]<=210.5)}}});
test('new grille, glazing frames, glulam fascia emitted',()=>{const g=createNorthlake(T,building);const rows=g.children.slice(1).flatMap(b=>b.rows);assert(rows.some(r=>r[6]===.035&&r[8]===.10));assert(rows.some(r=>r[6]===.034&&r[8]===.065));assert(rows.some(r=>r[7]===.16&&r[8]===.17));});
test('reverse and cyclic rings keep identical facade matrices',()=>{const expected=createNorthlake(T,building);const ring=building.points.slice(0,-1);const cyclic=[...ring.slice(2),...ring.slice(0,2),ring[2]];for(const points of [building.points.slice().reverse(),cyclic]){const b={...building,points};const before=structuredClone(b);const g=createNorthlake(T,b);assert.deepEqual(g.children[0].geometry.shape.p,expected.children[0].geometry.shape.p);assert.deepEqual(g.children.slice(1).map(x=>x.rows),expected.children.slice(1).map(x=>x.rows));assert.deepEqual(b,before)}});

test('light roof, trail-side punched windows and street podium rails',()=>{const g=createNorthlake(T,building);assert.equal(g.children[0].material[0].color,0xc7cac6);const rows=g.children.slice(1).flatMap(b=>b.rows);assert(rows.some(r=>r[7]===.045&&r[8]===.065&&r[1]>4.8));assert(rows.some(r=>r[6]===.045&&r[7]===.49));assert(rows.some(r=>r[8]===.045&&r[7]>2));assert(rows.every(r=>r.every(Number.isFinite)))});

test('DEM footing extends down without moving roof or footprint',()=>{const a=createNorthlake(T,building,0),b=createNorthlake(T,building,4);assert.deepEqual(a.children[0].geometry.shape.p,b.children[0].geometry.shape.p);assert.equal(b.children[0].geometry.o.depth,28);assert.deepEqual(b.children[0].geometry.translation,[0,-4,0]);assert.equal(b.userData.height,24);assert.equal(b.userData.foundationDepth,4);assert.equal(createNorthlake(T,building,NaN).userData.foundationDepth,0);assert.equal(createNorthlake(T,building,-2).userData.foundationDepth,0);assert.equal(createNorthlake(T,{...building,id:238213605}),null);});
test('photo-inspired corner panes stay in existing facade batches',()=>{const g=createNorthlake(T,building);const rows=g.children.slice(1).flatMap(b=>b.rows);assert(rows.some(r=>r[6]===.075&&r[8]===.17&&r[7]>3));assert(rows.some(r=>r[7]===.045&&r[8]===.095));assert(g.children.length<=9);});

test('street podium precast joints use existing instance batches',()=>{const g=createNorthlake(T,building);const rows=g.children.slice(1).flatMap(b=>b.rows);assert(rows.some(r=>r[6]===.022&&r[8]===.023));assert(rows.some(r=>r[7]===.22&&r[8]===.18));assert(g.children.length<=9);});

test('mapped courtyard cuts core and footing, with inward timber and glazing relief',()=>{
 const hole=[[104,203],[108,203],[108,207],[104,207],[104,203]];
 const b={...building,id:-16056550,holes:[hole]},before=structuredClone(b);
 const g=createNorthlake(T,b,3),core=g.children[0].geometry;
 assert.equal(g.userData.courtyardCount,1);
 assert.deepEqual(core.shape.holes[0].p,[[104,-203],[104,-207],[108,-207],[108,-203]]);
 assert.equal(core.o.depth,27);assert.deepEqual(core.translation,[0,-3,0]);
 const rows=g.children.slice(1).flatMap(x=>x.rows);
 assert(rows.some(r=>r[0]>104&&r[0]<108&&r[2]>203&&r[2]<207&&r[6]===.24));
 assert(rows.some(r=>r[0]>104&&r[0]<108&&r[2]>203&&r[2]<207&&r[8]===.12));
 assert.deepEqual(b,before);
 const rev=createNorthlake(T,{...b,holes:[hole.slice().reverse()]},3);
 assert.deepEqual(rev.children.slice(1).map(x=>x.rows),g.children.slice(1).map(x=>x.rows));
 assert.equal(createNorthlake(T,{...b,holes:[[[1,1],[2,1],[2,2],[1,2]]]}),null);
});

test('courtyard timber lighting is thin relief, not extra floors',()=>{
 const hole=[[104,203],[108,203],[108,207],[104,207],[104,203]];
 const g=createNorthlake(T,{...building,holes:[hole]});
 const lights=g.children.find(m=>m.material?.color===0xe8bb73);
 assert(lights&&lights.rows.length>0);
 assert(lights.rows.every(r=>r[7]===.028&&r[8]===.045&&r[0]>104&&r[0]<108&&r[2]>203&&r[2]<207));
 assert.equal(g.userData.height,24);assert.equal(g.userData.courtyardCount,1);
});

test('trail cladding is not crossed by continuous timber stripes',()=>{
 const g=createNorthlake(T,building),north=g.children.slice(1).filter(m=>[0xb88855,0xd0a16c].includes(m.material.color)).flatMap(m=>m.rows).filter(r=>r[2]<200&&r[1]>4.8);
 assert(north.length>0);
 assert(north.every(r=>r[6]<3));
 assert(g.children.slice(1).some(m=>m.material.color===0x4a5157));
 assert(g.children.slice(1).some(m=>m.material.color===0x527f9b));
 assert.equal(g.userData.height,24);
});
