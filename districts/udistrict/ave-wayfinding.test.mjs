import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {streetVisualWidth} from '../../systems/streets.js';
import {planAveWayfinding,addAveWayfinding,indexAveSegments,makeAveFurnitureBlocker,avePoleGeometry} from './ave-wayfinding.mjs';
import {makeTerrain,triangleHeight,verifyWorldTerrainCompatibility} from '../../systems/terrain.js';
import {insideBuilding} from '../../systems/landmark-sites.js';
const read=name=>JSON.parse(readFileSync(new URL('../../data/'+name,import.meta.url),'utf8'));
const world=read('world.json'),dem=read('terrain.json');
verifyWorldTerrainCompatibility(world,dem);
const scene=new T.Scene(),terrain=makeTerrain(T,scene,dem,undefined,world.waterways);
const blocked=(x,z,r)=>world.buildings.some(b=>[[x,z],[x+r,z],[x-r,z],[x,z+r],[x,z-r]].some(([a,c])=>insideBuilding(a,c,b.points,b.holes)));
const sites=planAveWayfinding(world,terrain,dem,blocked);
assert.ok(sites.length>0&&sites.length<=16);
for(const s of sites){
 const matches=id=>world.roads.find(r=>r.id===id)?.points.some(p=>p[0]===s.junction[0]&&p[1]===s.junction[1]);
 assert.ok(matches(s.aveId)&&matches(s.crossId));
 assert.equal(world.roads.find(r=>r.id===s.crossId).tags.name,s.crossName);
 assert.ok(Math.abs(terrain.height(s.x,s.z)-s.y)<1e-6);
 assert.ok(Math.abs(triangleHeight(dem.grid,dem.grid.heights,s.x,s.z)-s.y)<.001);
 assert.equal(terrain.wet(s.x,s.z),false);
 assert.equal(blocked(s.x,s.z,.75),false);
}
assert.equal(planAveWayfinding(world,terrain,{...dem,grid:{...dem.grid,verticalDatum:'unknown'}},blocked).length,0);
assert.equal(planAveWayfinding(world,terrain,dem,()=>true).length,0);
assert.equal(planAveWayfinding(world,{...terrain,wet:()=>true},dem,blocked).length,0);
assert.equal(planAveWayfinding({...world,origin:[127,36]},terrain,dem,blocked).length,0);
const drawn=[];
const ctx={fillRect(){},strokeRect(){},fillText(name){drawn.push(name)}};
const result=addAveWayfinding(T,scene,world,terrain,dem,blocked,()=>({getContext:()=>ctx}));
assert.equal(result.count,sites.length);
assert.equal(result.group.children.length,2);
assert.deepEqual(drawn,sites.flatMap(s=>[s.aveLabel,s.crossLabel]));
const [pole,signs]=result.group.children;
assert.equal(pole.count,sites.length);
const atlas=signs.material.map;
assert.equal(atlas.image.width,1024);
assert.equal(atlas.image.height,2**Math.ceil(Math.log2(128*sites.length)));
assert.equal(atlas.generateMipmaps,true);
assert.equal(atlas.minFilter,T.LinearMipmapLinearFilter);
assert.equal(atlas.anisotropy,4);
assert.equal(signs.geometry.index.count,sites.length*72);
assert.equal(signs.geometry.attributes.position.count,sites.length*48);
// Each blade has six independent flat faces. Check outward normals and
// exact shared corners so the side view cannot expose a gap.
const pos=signs.geometry.attributes.position,norm=signs.geometry.attributes.normal,uv=signs.geometry.attributes.uv;
for(let b=0;b<sites.length*2;b++){
 const start=b*24,center=new T.Vector3();
 for(let j=0;j<8;j++)center.add(new T.Vector3().fromBufferAttribute(pos,start+j));
 center.multiplyScalar(1/8);
 for(let f=0;f<6;f++){
  const k=start+f*4,mid=new T.Vector3();
  for(let j=0;j<4;j++)mid.add(new T.Vector3().fromBufferAttribute(pos,k+j));
  mid.multiplyScalar(.25).sub(center);
  if(f<2)for(let j=0;j<4;j++){
   const x=(b%2)*512+16,y=Math.floor(b/2)*128+32;
   const px=uv.getX(k+j)*atlas.image.width,py=(1-uv.getY(k+j))*atlas.image.height;
   assert.ok(px>=x+.999&&px<=x+479.001&&py>=y+.999&&py<=y+63.001);
  }
  const normal=new T.Vector3().fromBufferAttribute(norm,k);
  assert.ok(normal.dot(mid)>.009);
  if(f>=2){
   for(let j=0;j<4;j++){
    const v=new T.Vector3().fromBufferAttribute(pos,k+j);
    assert.ok(Array.from({length:8},(_,i)=>v.distanceTo(new T.Vector3().fromBufferAttribute(pos,start+i))).some(d=>d===0));
    assert.ok(Math.abs(uv.getX(k+j)-((b%2)*512+17.5)/1024)<1e-7);
    assert.ok(Math.abs(uv.getY(k+j)-(1-(Math.floor(b/2)*128+33.5)/signs.material.map.image.height))<1e-7);
   }
  }
 }
}
const matrix=new T.Matrix4(),position=new T.Vector3();
for(let i=0;i<sites.length;i++){
 pole.getMatrixAt(i,matrix);position.setFromMatrixPosition(matrix);
 assert.ok(Math.abs(position.x-sites[i].x)<.001&&Math.abs(position.z-sites[i].z)<.001);
 const s=sites[i];
 pole.geometry.computeBoundingBox();
 const base=position.y+pole.geometry.boundingBox.min.y;
 const top=position.y+pole.geometry.boundingBox.max.y;
 assert.ok(Math.abs(top-s.y-2.8)<.001);
 assert.ok(Math.abs(base-s.y+.15)<.001);
 // Every sampled perimeter point of the actual 8-sided pole is buried.
 for(let j=0;j<8;j++){
  const angle=j*Math.PI/4;
  const x=s.x+.06*Math.cos(angle),z=s.z+.06*Math.sin(angle);
  assert.equal(terrain.wet(x,z),false);
  assert.ok(base<terrain.height(x,z)-.005);
 }
}
assert.equal(addAveWayfinding(T,scene,world,terrain,dem,blocked,()=>({getContext:()=>null})).group,null);
console.log('Ave wayfinding:',sites.length,'posts,',signs.geometry.index.count/3,'closed blade triangles');

// A neighboring reserved prop can overlap a blade without touching its pole.
// Isolated synthetic Seattle-shaped intersection; not a surveyed location.
{
 const origin=[-122.308,47.655],bounds=[-30,-30,30,30];
 const fixtureDEM={origin,bounds,grid:{x:-30,z:-30,dx:4,dz:4,nx:16,nz:16,verticalDatum:'NAVD88',heights:Array(256).fill(20)}};
 const road=(id,name,points,highway='residential',tags={})=>({id,points,tags:{name,highway,...tags}});
 const fixture={origin,bounds,roads:[
  road(1,'University Way Northeast',[[0,-25],[0,0],[0,25]]),
  road(2,'Northeast Test Street',[[-25,0],[0,0],[25,0]]),
  road(3,'',[[6,4],[6,25]],'footway',{footway:'sidewalk'})
 ],buildings:[]};
 const surface={height:(x,z)=>triangleHeight(fixtureDEM.grid,fixtureDEM.grid.heights,x,z),wet:()=>false};
 const clear=planAveWayfinding(fixture,surface,fixtureDEM,()=>false);
 assert.equal(clear.length,1);
 const first=clear[0],obstacle=[first.x+.60*Math.cos(first.aveYaw),first.z+.60*Math.sin(first.aveYaw)];
 const reserved=(x,z,r)=>Math.hypot(x-obstacle[0],z-obstacle[1])<r;
 assert.equal(reserved(first.x,first.z,.35),false);
 assert.equal(reserved(first.x,first.z,.75),true);
 const alternate=planAveWayfinding(fixture,surface,fixtureDEM,reserved);
 assert.equal(alternate.length,1);
 assert.ok(!alternate.some(s=>s.x===first.x&&s.z===first.z));
 assert.ok(alternate.every(s=>!reserved(s.x,s.z,.75)));
 let checked=0;
 assert.equal(planAveWayfinding(fixture,surface,fixtureDEM,(x,z,r)=>{assert.equal(r,.75);checked++;return true;}).length,0);
 assert.ok(checked>0);
}

 // Conservative local index: negative cells, cell boundaries and oversized
 // envelopes must never hide a ribbon that could affect exact clearance.
{
 let seed=1;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const segments=Array.from({length:350},()=>{
  const p=[rand()*200-100,rand()*200-100];
  return {p,q:[p[0]+rand()*60-30,p[1]+rand()*60-30],radius:rand()*8,walk:rand()<.5};
 });
 const wide={p:[-10000,-10000],q:[10000,10000],radius:3,walk:false};
 segments.push(wide);
 const lookup=indexAveSegments(segments);
 const distance=(x,z,s)=>{
  const dx=s.q[0]-s.p[0],dz=s.q[1]-s.p[1],l=dx*dx+dz*dz;
  const t=l?Math.max(0,Math.min(1,((x-s.p[0])*dx+(z-s.p[1])*dz)/l)):0;
  return Math.hypot(x-s.p[0]-t*dx,z-s.p[1]-t*dz);
 };
 let visits=0;
 for(let i=0;i<500;i++){
  const x=rand()*240-120,z=rand()*240-120,got=lookup(x,z);
  visits+=got.length;
  assert.ok(segments.every(s=>distance(x,z,s)>s.radius+1.6||got.includes(s)));
  assert.equal(new Set(got).size,got.length);
 }
 assert.ok(visits<segments.length*500/4);
 const boundary={p:[-16,-16],q:[0,-16],radius:1,walk:true};
 const edge=indexAveSegments([boundary,wide]);
 assert.ok(edge(-16,-16).includes(boundary));
 assert.ok(edge(0,-16).includes(boundary));
 assert.ok(edge(16,16).includes(wide));
}

// The old cardinal-only clearance could miss a wet or incompatible diagonal
// at an actual cylinder base vertex. This is a synthetic intersection.
{
 const origin=[-122.308,47.655],bounds=[-30,-30,30,30];
 const dem={origin,bounds,grid:{x:-30,z:-30,dx:4,dz:4,nx:16,nz:16,verticalDatum:'NAVD88',heights:Array(256).fill(20)}};
 const road=(id,name,points,highway='residential',tags={})=>({id,points,tags:{name,highway,...tags}});
 const world={origin,bounds,roads:[
  road(1,'University Way Northeast',[[0,-25],[0,0],[0,25]]),
  road(2,'Northeast Test Street',[[-25,0],[0,0],[25,0]]),
  road(3,'',[[6,4],[6,25]],'footway',{footway:'sidewalk'})
 ],buildings:[]};
 const ground=(x,z)=>triangleHeight(dem.grid,dem.grid.heights,x,z);
 const dry={height:ground,wet:()=>false};
 const clear=planAveWayfinding(world,dry,dem,()=>false);
 assert.equal(clear.length,1);
 const first=clear[0],d=.06/Math.sqrt(2),px=first.x+d,pz=first.z+d;
 const patch=(x,z)=>Math.hypot(x-px,z-pz)<.006;
 assert.equal(patch(first.x,first.z),false);
 assert.ok([[.07,0],[-.07,0],[0,.07],[0,-.07]].every(([x,z])=>!patch(first.x+x,first.z+z)));
 for(const surface of [{height:ground,wet:patch},{height:(x,z)=>ground(x,z)+(patch(x,z)?.25:0),wet:()=>false}]){
  const sites=planAveWayfinding(world,surface,dem,()=>false);
  assert.equal(sites.length,1);
  assert.ok(sites.every(s=>s.x!==first.x||s.z!==first.z));
  for(const s of sites)for(let j=0;j<8;j++){
   const a=j*Math.PI/4,x=s.x+.06*Math.cos(a),z=s.z+.06*Math.sin(a);
   assert.equal(surface.wet(x,z),false);
   assert.ok(Math.abs(surface.height(x,z)-ground(x,z))<.001);
  }
 }
}


// A real scene rebuild must release only its own old layer and leave the
// other scene and unrelated props intact. Synthetic intersection, not a survey.
{
 const origin=[-122.308,47.655],bounds=[-30,-30,30,30];
 const dem={origin,bounds,grid:{x:-30,z:-30,dx:4,dz:4,nx:16,nz:16,verticalDatum:'NAVD88',heights:Array(256).fill(20)}};
 const road=(id,name,points,highway='residential',tags={})=>({id,points,tags:{name,highway,...tags}});
 const world={origin,bounds,roads:[
  road(1,'University Way Northeast',[[0,-25],[0,0],[0,25]]),
  road(2,'Northeast Test Street',[[-25,0],[0,0],[25,0]]),
  road(3,'',[[6,4],[6,25]],'footway',{footway:'sidewalk'})
 ],buildings:[]};
 const terrain={height:(x,z)=>triangleHeight(dem.grid,dem.grid.heights,x,z),wet:()=>false};
 const scene=new T.Scene(),other=new T.Scene(),unrelated=new T.Group();
 scene.add(unrelated);
 const canvas=()=>({getContext:()=>({fillRect(){},strokeRect(){},fillText(){}})});
 const mount=(s=scene,t=terrain,c=canvas)=>addAveWayfinding(T,s,world,t,dem,()=>false,c);
 const first=mount(),independent=mount(other);
 assert.equal(first.count,1);
 assert.equal(independent.count,1);
 assert.equal(scene.children.length,2);
 const watched=[first.group.children[0],first.group.children[0].geometry,first.group.children[0].material,
  first.group.children[1].geometry,first.group.children[1].material,first.group.children[1].material.map];
 const disposed=watched.map(()=>0);
 watched.forEach((item,i)=>item.addEventListener('dispose',()=>disposed[i]++));
 const replacement=mount();
 assert.equal(replacement.count,1);
 assert.deepEqual(replacement.sites,first.sites);
 const reservedSite=replacement.sites[0];
 assert.equal(replacement.furnitureBlocked(reservedSite.x,reservedSite.z,1.4),true);
 assert.equal(replacement.furnitureBlocked(reservedSite.x+2.14,reservedSite.z,1.4),true);
 assert.equal(replacement.furnitureBlocked(reservedSite.x+2.16,reservedSite.z,1.4),false);
 assert.equal(first.furnitureBlocked(reservedSite.x,reservedSite.z,1.4),false);
 assert.equal(first.group.parent,null);
 assert.deepEqual(disposed,[1,1,1,1,1,1]);
 assert.equal(scene.children.length,2);
 assert.equal(unrelated.parent,scene);
 assert.equal(replacement.group.parent,scene);
 assert.equal(independent.group.parent,other);
 first.dispose();first.dispose();
 assert.deepEqual(disposed,[1,1,1,1,1,1]);
 assert.equal(replacement.group.parent,scene);
 const empty=mount(scene,{...terrain,wet:()=>true});
 assert.equal(empty.count,0);
 assert.equal(empty.group,null);
 assert.equal(replacement.group.parent,null);
 assert.deepEqual(scene.children,[unrelated]);
 empty.dispose();
 const restored=mount();
 assert.equal(restored.count,1);
 const noCanvas=mount(scene,terrain,()=>({getContext:()=>null}));
 assert.equal(noCanvas.group,null);
 assert.equal(restored.group.parent,null);
 assert.equal(noCanvas.furnitureBlocked(reservedSite.x,reservedSite.z,1.4),false);
 assert.equal(restored.furnitureBlocked(reservedSite.x,reservedSite.z,1.4),false);
 assert.deepEqual(scene.children,[unrelated]);
 const last=mount();last.dispose();last.dispose();
 assert.equal(last.group.parent,null);
 assert.deepEqual(scene.children,[unrelated]);
 assert.equal(independent.group.parent,other);
 independent.dispose();
 assert.equal(other.children.length,0);
}

// The campus-furniture module calls its existing blocker with radius 1.4 m.
// Preserve that radius, the original callback and immutable sign centers.
{
 const calls=[],sites=[{x:-10,z:20}];
 const base=(x,z,r)=>{calls.push([x,z,r]);return x===99;};
 const reserve=makeAveFurnitureBlocker(base,sites);
 sites[0].x=100;
 assert.equal(reserve(-10,20,1.4),true);
 assert.equal(reserve(-7.86,20,1.4),true);
 assert.equal(reserve(-7.84,20,1.4),false);
 assert.equal(reserve(99,20,1.4),true);
 assert.deepEqual(calls.at(-1),[99,20,1.4]);
 assert.equal(reserve(-9,20),true);
 assert.deepEqual(calls.at(-1),[-9,20,.4]);
 assert.equal(reserve(NaN,20,1.4),true);
 assert.equal(reserve(0,20,-1),true);
 assert.equal(makeAveFurnitureBlocker(base,[])(-10,20,1.4),false);
}

 // Optional live sky uniforms use the same cloud projection as the streets.
 // Test actual Three shader source on CPU; this is not a WebGL compile.
{
 const origin=[-122.308,47.655],bounds=[-30,-30,30,30];
 const dem={origin,bounds,grid:{x:-30,z:-30,dx:4,dz:4,nx:16,nz:16,verticalDatum:'NAVD88',heights:Array(256).fill(20)}};
 const road=(id,name,points,highway='residential',tags={})=>({id,points,tags:{name,highway,...tags}});
 const world={origin,bounds,roads:[
  road(1,'University Way Northeast',[[0,-25],[0,0],[0,25]]),
  road(2,'Northeast Test Street',[[-25,0],[0,0],[25,0]]),
  road(3,'',[[6,4],[6,25]],'footway',{footway:'sidewalk'})
 ],buildings:[]};
 const terrain={height:(x,z)=>triangleHeight(dem.grid,dem.grid.heights,x,z),wet:()=>false};
 const canvas=()=>({getContext:()=>({fillRect(){},strokeRect(){},fillText(){}})});
 const sky={uCloud:{value:new T.Vector4(.5,.1,.2,0)},sunDir:{value:new T.Vector3(0,1,0)},uCloudShadowStrength:{value:.5}};
 const plain=addAveWayfinding(T,new T.Scene(),world,terrain,dem,()=>false,canvas);
 const shaded=addAveWayfinding(T,new T.Scene(),world,terrain,dem,()=>false,canvas,sky);
 const incomplete=addAveWayfinding(T,new T.Scene(),world,terrain,dem,()=>false,canvas,{uCloud:sky.uCloud});
 assert.equal(shaded.count,1);
 assert.deepEqual(shaded.sites,plain.sites);
 assert.deepEqual(incomplete.sites,plain.sites);
 assert.equal(shaded.group.children.length,2);
 const chunk=T.ShaderChunk.lights_fragment_begin;
 const shaderFor=mat=>{
  const s={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
  mat.onBeforeCompile(s);return s;
 };
 for(let i=0;i<2;i++){
  const a=plain.group.children[i],b=shaded.group.children[i],c=incomplete.group.children[i];
  assert.deepEqual(b.geometry.attributes.position.array,a.geometry.attributes.position.array);
  assert.deepEqual(b.geometry.index.array,a.geometry.index.array);
  const shader=shaderFor(b.material);
  assert.equal(shader.uniforms.uwCloud,sky.uCloud);
  assert.equal(shader.uniforms.uwCloudSun,sky.sunDir);
  assert.equal(shader.uniforms.uwCloudStrength,sky.uCloudShadowStrength);
  assert.ok(shader.vertexShader.includes('instanceMatrix * uwCloudLocal'));
  assert.ok(shader.fragmentShader.includes('directLight.color *= uwTerrainCloudShade(uwCloudWorld)'));
  assert.ok(b.material.customProgramCacheKey().includes('uw-snu-terrain-cloud-v2'));
  assert.equal(shaderFor(a.material).uniforms.uwCloud,undefined);
  assert.equal(shaderFor(c.material).uniforms.uwCloud,undefined);
 }
 assert.deepEqual(shaded.group.children[0].instanceMatrix.array,plain.group.children[0].instanceMatrix.array);
 assert.equal(T.ShaderChunk.lights_fragment_begin,chunk);
 sky.uCloudShadowStrength.value=.2;
 assert.equal(shaderFor(shaded.group.children[0].material).uniforms.uwCloudStrength.value,.2);
 plain.dispose();shaded.dispose();incomplete.dispose();
}

 // Keep the sign envelope clear of mapped pedestrian and bicycle crossing
 // approaches even outside the narrow travel ribbon. Synthetic fixture.
{
 const origin=[-122.308,47.655],bounds=[-30,-30,30,30];
 const dem={origin,bounds,grid:{x:-30,z:-30,dx:4,dz:4,nx:16,nz:16,verticalDatum:'NAVD88',heights:Array(256).fill(20)}};
 const road=(id,name,points,highway='residential',tags={})=>({id,points,tags:{name,highway,...tags}});
 const world={origin,bounds,roads:[
  road(1,'University Way Northeast',[[0,-25],[0,0],[0,25]]),
  road(2,'Northeast Test Street',[[-25,0],[0,0],[25,0]]),
  road(3,'',[[6,4],[6,25]],'footway',{footway:'sidewalk'})
 ],buildings:[]};
 const surface={height:(x,z)=>triangleHeight(dem.grid,dem.grid.heights,x,z),wet:()=>false};
 const plan=w=>planAveWayfinding(w,surface,dem,()=>false);
 const base=plan(world);
 assert.equal(base.length,1);
 const s=base[0],p=[s.x+1.6,s.z],q=[s.x+2.6,s.z];
 for(const [kind,tags] of [['footway',{footway:'crossing',width:'0.6'}],['cycleway',{cycleway:'crossing',width:'0.6'}]]){
  const crossing=road(4,'',[p,q],kind,tags);
  const alternate=plan({...world,roads:[...world.roads,crossing]});
  assert.equal(alternate.length,1);
  assert.ok(alternate[0].x!==s.x||alternate[0].z!==s.z);
  assert.ok([p,q].every(v=>Math.hypot(alternate[0].x-v[0],alternate[0].z-v[1])>=.3+1.5+.75));
  for(const grade of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'}]){
   assert.deepEqual(plan({...world,roads:[...world.roads,{...crossing,tags:{...crossing.tags,...grade}}]}),base);
  }
 }
}


// Fail closed on malformed georeference or remote DEM samples before placing
// any optional sign. Synthetic fixture only; actual Seattle data is unchanged.
{
 const origin=[-122.308,47.655],bounds=[-30,-30,30,30];
 const grid={x:-30,z:-30,dx:4,dz:4,nx:16,nz:16,verticalDatum:'NAVD88',heights:Array(256).fill(20)};
 const dem={origin,bounds,grid};
 const road=(id,name,points,highway='residential',tags={})=>({id,points,tags:{name,highway,...tags}});
 const world={origin,bounds,roads:[
  road(1,'University Way Northeast',[[0,-25],[0,0],[0,25]]),
  road(2,'Northeast Test Street',[[-25,0],[0,0],[25,0]]),
  road(3,'',[[6,4],[6,25]],'footway',{footway:'sidewalk'})
 ],buildings:[]};
 const surface={height:(x,z)=>triangleHeight(grid,grid.heights,x,z),wet:()=>false};
 const plan=(w,d)=>planAveWayfinding(w,surface,d,()=>false);
 assert.equal(plan(world,dem).length,1);
 for(const bad of [null,NaN,Infinity,301,-101,undefined]){
  const heights=grid.heights.slice();heights[0]=bad;
  assert.equal(plan(world,{...dem,grid:{...grid,heights}}).length,0);
 }
 const sparse=grid.heights.slice();delete sparse[0];
 assert.equal(plan(world,{...dem,grid:{...grid,heights:sparse}}).length,0);
 for(const bad of [null,NaN,Infinity,undefined]){
  assert.equal(plan({...world,bounds:[bad,...bounds.slice(1)]},{...dem,bounds:[null,...bounds.slice(1)]}).length,0);
 }
 assert.equal(plan({...world,bounds:undefined},{...dem,bounds:undefined}).length,0);
 assert.equal(plan({...world,bounds:[-30,-30,30]},{...dem,bounds:[-30,-30,30]}).length,0);
}


// Explicit OSM attached sidewalks already rendered by buildStreets are
// eligible anchors even without a separate footway. Synthetic fixture only.
{
 const origin=[-122.308,47.655],bounds=[-30,-30,30,30];
 const grid={x:-30,z:-30,dx:4,dz:4,nx:16,nz:16,verticalDatum:'NAVD88',heights:Array(256).fill(20)},dem={origin,bounds,grid};
 const road=(id,name,points,highway='residential',tags={})=>({id,points,tags:{name,highway,...tags}});
 const cross=road(2,'Northeast Test Street',[[-25,0],[0,0],[25,0]],'residential',{sidewalk:'no'});
 const surface={height:(x,z)=>triangleHeight(grid,grid.heights,x,z),wet:()=>false};
 const worldFor=(tags,reverse=false)=>({origin,bounds,roads:[
  road(1,'University Way Northeast',reverse?[[0,25],[0,0],[0,-25]]:[[0,-25],[0,0],[0,25]],'residential',tags),cross
 ],buildings:[]});
 const plan=w=>planAveWayfinding(w,surface,dem,()=>false);
 for(const [tags,reverse,sign] of [[{sidewalk:'right'},false,-1],[{sidewalk:'left'},false,1],[{'sidewalk:right':'yes','sidewalk:left':'no'},true,1],[{sidewalk:'left'},true,-1]]){
  const w=worldFor(tags,reverse),sites=plan(w),half=streetVisualWidth(w.roads[0].tags)/2;
  assert.equal(sites.length,1);
  const s=sites[0];
  assert.ok(s.x*sign>0);
  assert.ok(Math.abs(s.x)>=half+1.7+.75-1e-9);
  assert.ok(Math.abs(s.x)<=half+1.7+1.6+1e-9);
  assert.equal(s.y,20);
 }
 for(const tags of [{},{sidewalk:'no'},{sidewalk:'separate'},{'sidewalk:both':'separate'},{'sidewalk:right':'no','sidewalk:left':'no'}])assert.deepEqual(plan(worldFor(tags)),[]);
 const both=worldFor({sidewalk:'both'});
 assert.equal(plan(both).length,1);
 const separate=worldFor({sidewalk:'no'});
 separate.roads.push(road(3,'',[[6,4],[6,25]],'footway',{footway:'sidewalk'}));
 assert.equal(plan(separate).length,1);
 assert.deepEqual(planAveWayfinding(both,surface,dem,()=>true),[]);
}

// Rendered trunk/motorway sidewalks must reserve space but cannot create
// a local Ave wayfinding anchor. Synthetic geometry, not Seattle evidence.
{
 const origin=[-122.308,47.655],bounds=[-30,-30,30,30];
 const grid={x:-30,z:-30,dx:4,dz:4,nx:16,nz:16,verticalDatum:'NAVD88',heights:Array(256).fill(20)},dem={origin,bounds,grid};
 const road=(id,name,points,highway='residential',tags={})=>({id,points,tags:{name,highway,...tags}});
 const world={origin,bounds,roads:[
  road(1,'University Way Northeast',[[0,-25],[0,0],[0,25]]),
  road(2,'Northeast Test Street',[[-25,0],[0,0],[25,0]]),
  road(3,'',[[6,4],[6,25]],'footway',{footway:'sidewalk'})
 ],buildings:[]};
 const surface={height:(x,z)=>triangleHeight(grid,grid.heights,x,z),wet:()=>false};
 const plan=w=>planAveWayfinding(w,surface,dem,()=>false);
 const base=plan(world);assert.equal(base.length,1);
 const s=base[0];
 for(const kind of ['trunk','motorway','trunk_link','motorway_link']){
  const extra=road(4,'',[[s.x+2.5,s.z-2],[s.x+2.5,s.z+2]],kind,{width:'2',sidewalk:'right'});
  const alternate=plan({...world,roads:[...world.roads,extra]});
  assert.equal(alternate.length,1);
  assert.ok(alternate.every(v=>v.x!==s.x||v.z!==s.z));
  const bare={...extra,tags:{...extra.tags,sidewalk:'no'}};
  assert.deepEqual(plan({...world,roads:[...world.roads,bare]}),base);
  assert.deepEqual(plan({...world,roads:[...world.roads.slice(0,2),extra]}),[]);
 }
}

 // Both illustrative mounting collars are part of the same instanced pole.
 // Test the actual geometry, not an extra scene object or collision shape.
{
 const g=avePoleGeometry(T),old=new T.CylinderGeometry(.047,.06,2.95,8);
 g.computeBoundingBox();old.computeBoundingBox();
 const near=(a,b)=>Math.abs(a-b)<1e-6;
 assert.ok(near(g.boundingBox.min.y,old.boundingBox.min.y));
 assert.ok(near(g.boundingBox.max.y,old.boundingBox.max.y));
 const p=g.attributes.position,n=g.attributes.normal;
 const radiusAt=y=>Math.max(...Array.from({length:p.count},(_,i)=>i)
  .filter(i=>near(p.getY(i),y)).map(i=>Math.hypot(p.getX(i),p.getZ(i))));
 for(const y of [2.42,2.68])for(const d of [-.02,.02])assert.ok(near(radiusAt(y+d-1.325),.073));
 assert.ok(near(radiusAt(-1.475),.06));
 assert.ok(near(radiusAt(1.475),.047));
 assert.ok(near(g.boundingBox.max.x,.073)&&near(g.boundingBox.max.z,.073));
 for(let i=0;i<p.count;i++)assert.ok([p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i)].every(Number.isFinite));
 g.dispose();old.dispose();
}

// Lathe axis caps must not submit collapsed triangles. All real triangles
// remain present, including the top and buried bottom fans.
{
 const g=avePoleGeometry(T),p=g.attributes.position,idx=g.index;
 assert.equal(idx.count,160*3);
 let bottom=0,top=0;
 for(let i=0;i<idx.count;i+=3){
  const [a,b,c]=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,idx.getX(i+j)));
  assert.ok(b.clone().sub(a).cross(c.clone().sub(a)).lengthSq()>0);
  if([a,b,c].every(v=>Math.abs(v.y+1.475)<1e-6))bottom++;
  if([a,b,c].every(v=>Math.abs(v.y-1.475)<1e-6))top++;
 }
 assert.equal(bottom,8);assert.equal(top,8);
 g.dispose();
}
