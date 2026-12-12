import assert from 'node:assert/strict';
import {test} from 'node:test';
import {taperBranchRings} from './branch-ring.mjs';

test('projected rings preserve authored radius, center height and seam normals',()=>{
  const rings=2,sides=10,points=[],normals=[];
  const path={getPointAt:t=>({x:t*.25,y:t-.5,z:0})};
  for(let ring=0;ring<=rings;ring++){
    const c=path.getPointAt(ring/rings);
    for(let side=0;side<=sides;side++){
      const a=(side%sides)*2*Math.PI/sides;
      points.push([c.x+.85*Math.cos(a),c.y+.3*Math.cos(a),Math.sin(a)]);
      normals.push(side===sides?[.9,.1,0]:[1,0,0]);
    }
  }
  const attribute=values=>({getX:i=>values[i][0],getY:i=>values[i][1],getZ:i=>values[i][2],setXYZ:(i,...v)=>{values[i]=v;}});
  let rebuilt=0;
  const g={attributes:{position:attribute(points),normal:attribute(normals)},computeVertexNormals(){rebuilt++;}};
  assert.equal(taperBranchRings(g,path,rings,sides),g);
  assert.equal(rebuilt,1);
  assert(g.attributes.position.needsUpdate);
  for(let i=0;i<=rings;i++){
    const c=path.getPointAt(i/rings),r=1.06-.51*i/rings;
    for(let j=0;j<=sides;j++){
      const [x,y,z]=points[i*(sides+1)+j];
      assert(Math.abs(Math.hypot(x-c.x,z-c.z)-r)<1e-10);
      assert.equal(y,c.y);
    }
    assert.deepEqual(normals[i*(sides+1)],normals[i*(sides+1)+sides]);
  }
});

let T;
try { T=await import('three'); } catch(error) { if(error.code!=='ERR_MODULE_NOT_FOUND')throw error; }
test('real Three.js tube keeps topology and UVs while recovering the nominal radius',{skip:!T},()=>{
  const path=new T.CatmullRomCurve3([
    new T.Vector3(0,-.5,0),new T.Vector3(.13,-.23,0),
    new T.Vector3(.25,.06,0),new T.Vector3(.12,.32,0),new T.Vector3(0,.5,0),
  ]);
  const rings=6,sides=10,g=new T.TubeGeometry(path,rings,1,sides);
  const idx=g.index.array.slice(),uv=g.attributes.uv.array.slice();
  taperBranchRings(g,path,rings,sides);
  assert.deepEqual(g.index.array,idx);assert.deepEqual(g.attributes.uv.array,uv);
  const p=g.attributes.position,n=g.attributes.normal;
  assert.equal(p.count,77);assert.equal(g.index.count/3,120);
  assert(n.array.every(Number.isFinite));
  for(let i=0;i<=rings;i++){
    const c=path.getPointAt(i/rings),r=1.06-.51*i/rings;
    for(let j=0;j<=sides;j++){
      const k=i*(sides+1)+j;
      assert(Math.abs(Math.hypot(p.getX(k)-c.x,p.getZ(k)-c.z)-r)<1e-6);
      assert(Math.abs(p.getY(k)-c.y)<1e-6);
    }
    const a=i*(sides+1),b=a+sides;
    assert.deepEqual([n.getX(a),n.getY(a),n.getZ(a)],[n.getX(b),n.getY(b),n.getZ(b)]);
  }
  g.dispose();
});

test('real Three.js seam normals use the area of every adjacent face, without changing indices or UVs',{skip:!T},()=>{
  const path=new T.CatmullRomCurve3([
    new T.Vector3(0,-.5,0),new T.Vector3(.13,-.23,0),
    new T.Vector3(.25,.06,0),new T.Vector3(.12,.32,0),new T.Vector3(0,.5,0),
  ]);
  const rings=6,sides=10,stride=sides+1,g=new T.TubeGeometry(path,rings,1,sides);
  const index=g.index,uv=g.attributes.uv.array.slice(),before=index.array.slice();
  taperBranchRings(g,path,rings,sides);
  assert.equal(g.index,index);
  assert.deepEqual(g.index.array,before);
  assert.deepEqual(g.attributes.uv.array,uv);
  const p=g.attributes.position,n=g.attributes.normal;
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),face=new T.Vector3();
  const sums=Array.from({length:rings+1},()=>new T.Vector3());
  for(let i=0;i<index.count;i+=3){
    const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)];
    a.fromBufferAttribute(p,ids[0]);b.fromBufferAttribute(p,ids[1]);c.fromBufferAttribute(p,ids[2]);
    face.crossVectors(b.sub(a),c.sub(a));
    for(const id of ids)if(id%stride===0||id%stride===sides)sums[Math.floor(id/stride)].add(face);
  }
  for(let ring=0;ring<=rings;ring++){
    const want=sums[ring].normalize();
    for(const id of [ring*stride,ring*stride+sides]){
      assert(new T.Vector3().fromBufferAttribute(n,id).distanceTo(want)<1e-6);
    }
  }
  g.dispose();
});

test('actual Yoshino bends keep equal facet widths and an exactly closed position seam',{skip:!T},()=>{
  const path=new T.CatmullRomCurve3([
    new T.Vector3(0,-.5,0),new T.Vector3(.13,-.23,0),
    new T.Vector3(.25,.06,0),new T.Vector3(.12,.32,0),new T.Vector3(0,.5,0),
  ]);
  const rings=6,sides=10,stride=sides+1,g=new T.TubeGeometry(path,rings,1,sides);
  const p=g.attributes.position;
  // Preserve the winding of every original projected donor ring.
  const winding=ring=>{
    const c=path.getPointAt(ring/rings);let area=0;
    for(let j=0;j<sides;j++){
      const a=ring*stride+j,b=a+1;
      area+=(p.getX(a)-c.x)*(p.getZ(b)-c.z)-(p.getZ(a)-c.z)*(p.getX(b)-c.x);
    }
    return Math.sign(area);
  };
  const signs=Array.from({length:rings+1},(_,i)=>winding(i));
  taperBranchRings(g,path,rings,sides);
  for(let ring=0;ring<=rings;ring++){
    const c=path.getPointAt(ring/rings),r=1.06-.51*ring/rings;
    const chord=2*r*Math.sin(Math.PI/sides);
    assert.equal(winding(ring),signs[ring]);
    for(let j=0;j<sides;j++){
      const a=ring*stride+j,b=a+1;
      assert(Math.abs(Math.hypot(p.getX(a)-p.getX(b),p.getZ(a)-p.getZ(b))-chord)<2e-6,
        'equal chord at ring '+ring+', side '+j);
    }
    const a=ring*stride,b=a+sides;
    assert.deepEqual([p.getX(a),p.getY(a),p.getZ(a)],[p.getX(b),p.getY(b),p.getZ(b)]);
    assert(Math.abs(Math.hypot(p.getX(a)-c.x,p.getZ(a)-c.z)-r)<1e-6);
  }
  g.dispose();
});
