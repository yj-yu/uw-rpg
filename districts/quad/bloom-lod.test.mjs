import test from 'node:test';
import assert from 'node:assert/strict';
import {createQuadBloomLOD,copyBloomCornerNormals,visibleBloomPlane,visibleBloomDepth} from './bloom-lod.mjs';
import {treeSectorLOD} from '../../systems/landcover.js';

// Headless adapter contract. Real Three.js/WebGL rendering is a separate check.
class Vec {
  constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z});}
  copy(v){Object.assign(this,v);return this;}
  negate(){this.x=-this.x;this.y=-this.y;this.z=-this.z;return this;}
}
class PlaneGeometry {
  constructor(width,height){Object.assign(this,{width,height,depth:0});}
  translate(x,y,z){this.depth+=z;return this;}
}
class InstancedMesh {
  constructor(geometry,material,count){Object.assign(this,{geometry,material,count,position:new Vec(),visible:true});}
  computeBoundingSphere(){this.boundsComputed=true;}
}
class LOD {
  constructor(){this.position=new Vec();this.levels=[];}
  addLevel(object,distance,hysteresis=0){this.levels.push({object,distance,hysteresis});}
}
const T={PlaneGeometry,InstancedMesh,LOD};
test('Quad bloom LOD retains all live near instances and shares far buffers',()=>{
  const near=new InstancedMesh({curved:true},{map:'flower',alphaTest:.23},768);
  Object.assign(near,{name:'Yoshino cherry bloom clusters',instanceMatrix:{},instanceColor:{},
    boundingSphere:{center:new Vec(42,5,-260),radius:67},castShadow:false,receiveShadow:false});
  const lod=createQuadBloomLOD(T,near,treeSectorLOD);
  const far=lod.levels[1].object;
  assert.equal(lod.levels[0].object,near);
  assert.equal(near.geometry.curved,true);
  assert.equal(far.count,768);
  assert.equal(far.instanceMatrix,near.instanceMatrix);
  assert.equal(far.instanceColor,near.instanceColor);
  assert.equal(far.material,near.material);
  assert.equal(far.geometry.width,1);
  assert.equal(far.geometry.height,1);
  assert.equal(far.visible,false);
  assert.equal(far.boundsComputed,true);
  assert.equal(lod.levels[1].distance,287);
  assert.equal(lod.levels[1].hysteresis,.12);
  assert.deepEqual([lod.position.x+near.position.x,lod.position.y+near.position.y,lod.position.z+near.position.z],[0,0,0]);
  assert.deepEqual(far.position,near.position);
});
test('Quad adapter delegates to the shared donor and does not replace the near geometry',()=>{
  const near={geometry:{curved:true}};
  const sentinel={};
  const got=createQuadBloomLOD(T,near,(namespace,mesh,far)=>{
    assert.equal(namespace,T);
    assert.equal(mesh,near);
    assert.equal(far instanceof PlaneGeometry,true);
    assert.equal(near.geometry.curved,true);
    return sentinel;
  });
  assert.equal(got,sentinel);
});

test('flat distant card preserves the curved spray mean local depth',()=>{
  const z=[];
  for(const x of [-.5,0,.5]) for(const y of [-.5,0,.5]) z.push(.14-.58*(x*x+y*y)+.11*x*y);
  const near={geometry:{getAttribute:key=>key==='position'?{count:z.length,getZ:i=>z[i]}:null}};
  const far=createQuadBloomLOD(T,near,(_T,_mesh,geometry)=>geometry);
  assert.ok(Math.abs(far.depth-z.reduce((a,b)=>a+b,0)/z.length)<1e-12);
  assert.deepEqual([far.width,far.height],[1,1]);
  assert.equal(near.geometry.getAttribute('position').count,9);
});
test('invalid source depth keeps the original flat card',()=>{
  const near={geometry:{getAttribute:()=>({count:2,getZ:i=>i?NaN:0})}};
  const far=createQuadBloomLOD(T,near,(_T,_mesh,geometry)=>geometry);
  assert.equal(far.depth,0);
});

function attribute(rows) {
  return {count:rows.length,getX:i=>rows[i][0],getY:i=>rows[i][1],getZ:i=>rows[i][2],
    setXYZ(i,...n){rows[i]=n;},rows};
}
function card(uv,normals) {
  const attrs={uv:attribute(uv),normal:attribute(normals)};
  return {getAttribute:key=>attrs[key],attrs};
}
test('the two-triangle distant card keeps the live curved spray corner normals by UV',()=>{
  const uv=[[1,0],[0,.5],[0,1],[.5,.5],[1,1],[0,0]];
  const normals=uv.map(([u,v])=>{
    const x=u-.5,y=v-.5;
    const n=[1.16*x-.11*y,1.16*y-.11*x,1];
    return n.map(c=>c/Math.hypot(...n));
  });
  const source=card(uv,normals), order=[[0,1],[1,1],[0,0],[1,0]];
  const far=card(order,order.map(()=>[0,0,1]));
  const before=JSON.stringify(source.attrs.normal.rows);
  assert.equal(copyBloomCornerNormals(source,far),true);
  for(let i=0;i<4;i++){
    const n=far.attrs.normal.rows[i], expected=normals[uv.findIndex(p=>p[0]===order[i][0]&&p[1]===order[i][1])];
    assert.ok(Math.hypot(...n.map((v,j)=>v-expected[j]))<1e-12);
    assert.ok(Math.hypot(n[0],n[1])>.4);
  }
  assert.equal(far.attrs.normal.needsUpdate,true);
  assert.equal(JSON.stringify(source.attrs.normal.rows),before);
});
test('missing or malformed spray corners leave the entire far normal field untouched',()=>{
  const uv=[[0,1],[1,1],[0,0],[1,0]];
  for(const bad of [card(uv.slice(0,3),[[0,0,1],[0,0,1],[0,0,1]]),
    card(uv,[[1,0,1],[0,1,1],[0,0,1],[NaN,0,1]])]){
    const far=card(uv,uv.map(()=>[0,0,1])), before=JSON.stringify(far.attrs.normal.rows);
    assert.equal(copyBloomCornerNormals(bad,far),false);
    assert.equal(JSON.stringify(far.attrs.normal.rows),before);
    assert.equal(far.attrs.normal.needsUpdate,undefined);
  }
});
test('the live adapter passes the updated normal field to the existing sector LOD',()=>{
  const uv=[[0,1],[1,1],[0,0],[1,0]], source=card(uv,[[1,0,1],[0,1,1],[-1,0,1],[0,-1,1]]);
  class Far extends PlaneGeometry {
    constructor(...args){super(...args);this.card=card(uv,uv.map(()=>[0,0,1]));}
    getAttribute(key){return this.card.getAttribute(key);}
  }
  const actual=createQuadBloomLOD({...T,PlaneGeometry:Far},{geometry:source},(_T,_mesh,far)=>far);
  assert.ok(actual.getAttribute('normal').getX(0)>.7);
  assert.equal(actual.getAttribute('normal').needsUpdate,true);
});

test('indexed spray depth weights projected triangle area instead of vertex density',()=>{
  // Two triangles with projected double areas 1 and 4; the second is elevated.
  const p=attribute([[0,0,0],[1,0,0],[0,1,0],[0,0,3],[2,0,3],[0,2,3]]);
  const index={count:6,getX:i=>i};
  const source={getAttribute:key=>key==='position'?p:null,getIndex:()=>index};
  const far=createQuadBloomLOD(T,{geometry:source},(_T,_mesh,geometry)=>geometry);
  assert.ok(Math.abs(far.depth-2.4)<1e-12);
  assert.equal(p.getZ(0),0);
  assert.equal(p.getZ(5),3);
});
test('indexed live spray depth is invariant to splitting one triangle',()=>{
  const points=[[0,0,0],[2,0,0],[0,2,3],[1,0,0]];
  const source=indices=>({getAttribute:key=>key==='position'?attribute(points):null,
    getIndex:()=>({count:indices.length,getX:i=>indices[i]})});
  const depth=geometry=>createQuadBloomLOD(T,{geometry},(_T,_mesh,far)=>far).depth;
  assert.equal(depth(source([0,1,2])),1);
  assert.equal(depth(source([0,3,2,3,1,2])),1);
});
test('invalid indexed spray leaves the distant plane at its default depth',()=>{
  const p=attribute([[0,0,0],[1,0,0],[0,1,3]]);
  const source={getAttribute:key=>key==='position'?p:null,getIndex:()=>({count:3,getX:i=>i===2?9:i})};
  const far=createQuadBloomLOD(T,{geometry:source},(_T,_mesh,geometry)=>geometry);
  assert.equal(far.depth,0);
});

test('distant Yoshino depth matches visible cutout texels rather than transparent corners',()=>{
  const p=attribute([[0,0,0],[1,0,1],[0,1,0],[1,1,1]]);
  const uv=attribute([[0,0],[1,0],[0,1],[1,1]]);
  const ids=[0,1,2,1,3,2];
  const geometry={getAttribute:key=>key==='position'?p:key==='uv'?uv:null,
    getIndex:()=>({count:6,getX:i=>ids[i]})};
  const data=new Uint8Array(4*4*4);
  for(const [x,y,alpha] of [[3,0,255],[3,2,128],[0,0,30]])data[4*(4*y+x)+3]=alpha;
  const material={alphaTest:.23,map:{flipY:false,image:{data,width:4,height:4}}};
  const before=data.slice();
  const far=createQuadBloomLOD(T,{geometry,material},(_T,_mesh,far)=>far);
  assert.ok(Math.abs(far.depth-.875)<1e-12);
  assert.deepEqual(data,before);
  assert.equal(p.getZ(0),0);
  assert.equal(p.getZ(3),1);
});
test('empty or unsupported cutout retains the projected geometry mean',()=>{
  const p=attribute([[0,0,0],[1,0,1],[0,1,0],[1,1,1]]);
  const uv=attribute([[0,0],[1,0],[0,1],[1,1]]);
  const ids=[0,1,2,1,3,2];
  const geometry={getAttribute:key=>key==='position'?p:key==='uv'?uv:null,
    getIndex:()=>({count:6,getX:i=>ids[i]})};
  const material={alphaTest:.23,map:{flipY:false,image:{data:new Uint8Array(16),width:2,height:2}}};
  const depth=()=>createQuadBloomLOD(T,{geometry,material},(_T,_mesh,far)=>far).depth;
  assert.equal(depth(),.5);
  material.map.image.data[3]=255;
  material.map.flipY=true;
  assert.equal(depth(),.5);
});

test('visible bloom plane follows asymmetric depth without moving XY or changing triangle count',()=>{
  const points=[[-.5,-.5,-.1],[.5,-.5,.1],[-.5,.5,-.05],[.5,.5,.15]];
  const p=attribute(points), uv=attribute(points.map(([x,y])=>[x+.5,y+.5]));
  const ids=[0,1,2,1,3,2];
  const geometry={getAttribute:key=>key==='position'?p:key==='uv'?uv:null,
    getIndex:()=>({count:6,getX:i=>ids[i]})};
  const data=new Uint8Array(16*4);data.fill(255);
  const material={alphaTest:.23,map:{flipY:false,image:{data,width:4,height:4}}};
  class Far extends PlaneGeometry {
    constructor(...args){super(...args);this.p=attribute(points.map(([x,y])=>[x,y,0]));
      this.p.setZ=(i,z)=>{this.p.rows[i][2]=z;};}
    getAttribute(key){return key==='position'?this.p:null;}
    computeBoundingSphere(){this.bounded=true;}
  }
  const far=createQuadBloomLOD({...T,PlaneGeometry:Far},{geometry,material},(_T,_mesh,far)=>far);
  for(let i=0;i<4;i++) {
    assert.equal(far.p.getX(i),points[i][0]);assert.equal(far.p.getY(i),points[i][1]);
    assert.ok(Math.abs(far.p.getZ(i)-points[i][2])<1e-12);
  }
  assert.equal(far.bounded,true);
});
test('one-row cutout uses the constant-depth fallback rather than an unstable plane',()=>{
  const p=attribute([[-.5,-.5,0],[.5,-.5,.2],[-.5,.5,0],[.5,.5,.2]]);
  const uv=attribute([[0,0],[1,0],[0,1],[1,1]]);
  const ids=[0,1,2,1,3,2];
  const geometry={getAttribute:key=>key==='position'?p:key==='uv'?uv:null,
    getIndex:()=>({count:6,getX:i=>ids[i]})};
  const data=new Uint8Array(16*4);for(let x=0;x<4;x++)data[4*x+3]=255;
  const material={alphaTest:.23,map:{image:{data,width:4,height:4}}};
  const fit=visibleBloomPlane(geometry,material);
  assert.equal(fit.dx,0);assert.equal(fit.dy,0);assert.ok(Math.abs(fit.depth-.1)<1e-12);
});


test('UV scanline broad phase retains shared-edge priority on rectangular cutouts',()=>{
  const points=[[-.5,-.5,0],[.5,-.5,0],[-.5,.5,0],[.5,-.5,.2],[.5,.5,.2],[-.5,.5,.2]];
  const p=attribute(points),uv=attribute(points.map(([x,y])=>[x+.5,y+.5]));
  const geometry={getAttribute:key=>key==='position'?p:key==='uv'?uv:null,
    getIndex:()=>({count:6,getX:i=>i})};
  const data=new Uint8Array(3*5*4);data.fill(255);
  const material={alphaTest:.23,map:{image:{data,width:3,height:5}}};
  // The center pixel lies exactly on the diagonal. Preserve the first
  // triangle's depth; only seven of the fifteen samples use the second.
  assert.ok(Math.abs(visibleBloomDepth(geometry,material)-.2*7/15)<1e-12);
});

test('partial bloom cutouts cannot extrapolate beyond the near spray depth envelope',()=>{
  // Same 3x3 authored curved spray as flowering-cherry.js; expose only
  // a small off-center patch so the unbounded fit extrapolates at corners.
  const points=[];
  for(const y of [-.5,0,.5])for(const x of [-.5,0,.5])
    points.push([x,y,.14-.58*(x*x+y*y)+.11*x*y]);
  const p=attribute(points),uv=attribute(points.map(([x,y])=>[x+.5,y+.5]));
  const ids=[];
  for(let y=0;y<2;y++)for(let x=0;x<2;x++){
    const a=y*3+x;ids.push(a,a+1,a+3,a+1,a+4,a+3);
  }
  const geometry={getAttribute:key=>key==='position'?p:key==='uv'?uv:null,
    getIndex:()=>({count:ids.length,getX:i=>ids[i]})};
  const data=new Uint8Array(8*8*4);
  for(let y=3;y<5;y++)for(let x=6;x<8;x++)data[4*(8*y+x)+3]=255;
  const material={alphaTest:.23,map:{image:{data,width:8,height:8}}};
  const fit=visibleBloomPlane(geometry,material);
  const lo=Math.min(...points.map(p=>p[2])),hi=Math.max(...points.map(p=>p[2]));
  for(const x of [-.5,.5])for(const y of [-.5,.5]){
    const z=fit.depth+fit.dx*x+fit.dy*y;
    assert.ok(z>=lo-1e-12&&z<=hi+1e-12,'far corner outside near depth envelope');
  }
  // Preserve mean visible depth at the exposed patch centroid.
  assert.ok(Math.abs(fit.depth+.375*fit.dx-visibleBloomDepth(geometry,material))<1e-12,'visible mean');
  assert.ok(Math.hypot(fit.dx,fit.dy)>0,'nonzero tilt');
});

test('non-indexed bloom triangle lists retain the same projected depth as indexed geometry',()=>{
  const points=[[0,0,0],[1,0,0],[0,1,0],[0,0,3],[2,0,3],[0,2,3]];
  const make=index=>({getAttribute:key=>key==='position'?attribute(points):null,getIndex:()=>index});
  const depth=geometry=>createQuadBloomLOD(T,{geometry},(_T,_mesh,far)=>far).depth;
  assert.equal(depth(make(null)),depth(make({count:6,getX:i=>i})));
  assert.ok(Math.abs(depth(make(null))-2.4)<1e-12);
});
test('a tilted cutout without source normals recomputes the far plane lighting',()=>{
  const xy=[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]];
  const p=attribute(xy.map(([x,y])=>[x,y,.2*x+.1*y]));
  const uv=attribute(xy.map(([x,y])=>[x+.5,y+.5]));
  const ids=[0,1,2,1,3,2];
  const geometry={getAttribute:k=>k==='position'?p:k==='uv'?uv:null,
    getIndex:()=>({count:6,getX:i=>ids[i]})};
  const material={alphaTest:.23,map:{flipY:false,image:{data:new Uint8Array(4*4*4).fill(255),width:4,height:4}}};
  class Far extends PlaneGeometry {
    constructor(...args){super(...args);this.p=attribute(xy.map(([x,y])=>[x,y,0]));
      this.p.setZ=(i,z)=>{this.p.rows[i][2]=z;};}
    getAttribute(k){return k==='position'?this.p:null;}
    computeVertexNormals(){this.normalUpdates=(this.normalUpdates??0)+1;}
  }
  const far=createQuadBloomLOD({...T,PlaneGeometry:Far},{geometry,material},(_T,_mesh,g)=>g);
  assert.equal(far.normalUpdates,1);
  assert.ok(Math.abs(far.p.getZ(3)-far.p.getZ(0)-.3)<1e-12);
});
