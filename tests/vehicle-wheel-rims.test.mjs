// Geometry and rig contract using a deliberately small Three.js test double.
// Run: node tests/vehicle-wheel-rims.test.mjs
import {createVehicle,VEHICLES,vehicleGroundPose} from '../systems/vehicles.js';
const assert = (ok, msg) => { if (!ok) throw new Error(msg); };
class Node {
 constructor(){this.children=[];this.userData={};this.position={set:(x,y,z)=>Object.assign(this.position,{x,y,z})};this.rotation={x:0,y:0,z:0,set:(x,y,z,order)=>Object.assign(this.rotation,{x,y,z,order})};}
 add(o){this.children.push(o);}
}
class Mesh extends Node { constructor(geometry,material){super();this.geometry=geometry;this.material=material;this.isMesh=true;} }
class Geometry { constructor(){this.attributes={};} setAttribute(k,v){this.attributes[k]=v;} computeVertexNormals(){this.normals=true;} computeBoundingSphere(){this.bounds=true;} }
class Attribute { constructor(v,size){this.array=new Float32Array(v);this.itemSize=size;} }
class Color { constructor(v){this.r=((v>>16)&255)/255;this.g=((v>>8)&255)/255;this.b=(v&255)/255;} }
class Material { constructor(o){Object.assign(this,o);} }
const T={Group:Node,Mesh,BufferGeometry:Geometry,Float32BufferAttribute:Attribute,Color,MeshStandardMaterial:Material,BoxGeometry:Geometry,CylinderGeometry:Geometry,DoubleSide:2};
const wheels = car => car.children.filter(o=>!o.isMesh);
const mesh = pivot => pivot.children[0].children[0];
const near=(a,b)=>Math.abs(a-b)<1e-6;
let passed=0;
function check(name,fn){fn();passed++;console.log('PASS '+name);}
const cars=Object.keys(VEHICLES).map(t=>createVehicle(T,t));
check('all four classes have four single-mesh moving assemblies',()=>{for(const car of cars){assert(wheels(car).length===4,'four wheels');for(const p of wheels(car))assert(p.children[0].children.length===1,'one mesh per wheel');}});
check('shared side-specific geometry and material across classes',()=>{const a=wheels(cars[0]);for(const car of cars){const b=wheels(car);for(let i=0;i<4;i++){assert(mesh(a[i]).geometry===mesh(b[i]).geometry,'shared geometry');assert(mesh(a[i]).material===mesh(b[i]).material,'shared material');}}assert(mesh(a[0]).geometry!==mesh(a[2]).geometry,'mirrored geometry');});
check('valid finite vertex positions and colour data',()=>{for(const p of wheels(cars[0])){const g=mesh(p).geometry,{position,color}=g.attributes;assert(position.array.length===color.array.length&&position.array.length%9===0,'triangle attributes');assert(position.array.length/9===176,'triangle count');assert([...position.array,...color.array].every(Number.isFinite),'finite');assert(g.normals&&g.bounds,'normals and bounds');}});
check('original radius and tread width retained, rim faces point outwards',()=>{for(const p of wheels(cars[0])){const v=mesh(p).geometry.attributes.position.array,side=Math.sign(p.position.x);let radius=0,outer=-Infinity,inner=Infinity;for(let i=0;i<v.length;i+=3){radius=Math.max(radius,Math.hypot(v[i+1],v[i+2]));outer=Math.max(outer,v[i]*side);inner=Math.min(inner,v[i]*side);}assert(near(radius,.34)&&near(inner,-.115)&&near(outer,.12),'dimensions');}});
check('all wheel pivots preserve the original contact locations',()=>{for(const car of cars){const s=car.userData.spec;for(const p of wheels(car)){assert(near(Math.abs(p.position.x),s.width*.49)&&near(Math.abs(p.position.z),s.length*.32)&&near(p.position.y,.35),'pivot');}}});
check('steering, forward/reverse spin and zero-speed rest remain intact',()=>{const car=cars[1];car.userData.animate(.2,5,.5);for(const p of wheels(car)){assert(near(p.children[0].rotation.x,-1/.34),'spin');assert(near(p.rotation.y,p.position.z<0?-.21:0),'steer');}car.userData.animate(.2,-5,0);car.userData.animate(.2,0,0);for(const p of wheels(car))assert(near(p.children[0].rotation.x,0)&&p.rotation.y===0,'rest');});
check('four ground samples preserve flat-ground placement',()=>{let count=0;const pose=vehicleGroundPose(3,5,.4,VEHICLES.sedan,()=>{count++;return 10});assert(count===4&&near(pose.y,10.035)&&pose.pitch===0&&pose.roll===0,'ground pose');});
console.log(passed+' checks passed');
