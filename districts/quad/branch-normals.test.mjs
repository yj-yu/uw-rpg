import assert from 'node:assert/strict';
import {test} from 'node:test';
import {finishBranchNormals} from '../../systems/flowering-cherry.js';

test('rebuilds deformed normals and joins the duplicated UV seam on every ring',()=>{
  const values=[[1,0,0],[0,1,0],[0,0,1],[0,0,1],[-1,0,0],[0,1,0]];
  const attribute={getX:i=>values[i][0],getY:i=>values[i][1],getZ:i=>values[i][2],setXYZ:(i,...v)=>{values[i]=v;}};
  let rebuilt=0;
  const geometry={attributes:{normal:attribute},computeVertexNormals(){rebuilt++;}};
  assert.equal(finishBranchNormals(geometry,1,2),geometry);
  assert.equal(rebuilt,1);
  assert.equal(attribute.needsUpdate,true);
  for(const [a,b] of [[0,2],[3,5]]) {
    assert.deepEqual(values[a],values[b]);
    assert(Math.abs(Math.hypot(...values[a])-1)<1e-12);
  }
  assert.deepEqual(values[1],[0,1,0]);
  assert.deepEqual(values[4],[-1,0,0]);
});

test('opposing seam normals do not create non-finite shading',()=>{
  const values=[[1,0,0],[-1,0,0]];
  const attribute={getX:i=>values[i][0],getY:i=>values[i][1],getZ:i=>values[i][2],setXYZ:(i,...v)=>{values[i]=v;}};
  finishBranchNormals({attributes:{normal:attribute},computeVertexNormals(){}},0,1);
  assert(values.flat().every(Number.isFinite));
});

let T;
try { T=await import('three'); } catch(error) { if(error.code!=='ERR_MODULE_NOT_FOUND')throw error; }
test('real Three.js tube retains UVs and vertices while its deformed normals become continuous',{skip:!T},()=>{
  const rings=6,sides=10;
  const path=new T.CatmullRomCurve3([new T.Vector3(0,-.5,0),new T.Vector3(.25,0,0),new T.Vector3(0,.5,0)]);
  const g=new T.TubeGeometry(path,rings,1,sides),p=g.attributes.position;
  for(let ring=0;ring<=rings;ring++) {
    const t=ring/rings,c=path.getPointAt(t),r=1.06-.51*t;
    for(let side=0;side<=sides;side++) {
      const i=ring*(sides+1)+side;
      p.setXYZ(i,c.x+(p.getX(i)-c.x)*r,c.y,c.z+(p.getZ(i)-c.z)*r);
    }
  }
  const positions=p.array.slice(),uvs=g.attributes.uv.array.slice(),old=g.attributes.normal.array.slice();
  finishBranchNormals(g,rings,sides);
  const n=g.attributes.normal;
  assert.deepEqual(p.array,positions);assert.deepEqual(g.attributes.uv.array,uvs);
  assert.notDeepEqual(n.array,old);
  for(let ring=0;ring<=rings;ring++) {
    const a=ring*(sides+1),b=a+sides;
    assert.deepEqual([n.getX(a),n.getY(a),n.getZ(a)],[n.getX(b),n.getY(b),n.getZ(b)]);
  }
  assert(n.array.every(Number.isFinite));g.dispose();
});
