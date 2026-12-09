import {test} from 'node:test';
import assert from 'node:assert/strict';
import {taperBranchRings} from './branch-ring.mjs';
import {closeBranchEnds} from './branch-caps.mjs';
export function verifyClosedBranch(T, taperBranchRings, closeBranchEnds, assert) {
  const path=new T.CatmullRomCurve3([new T.Vector3(0,-.5,0),new T.Vector3(.13,-.23,0),new T.Vector3(.25,.06,0),new T.Vector3(.12,.32,0),new T.Vector3(0,.5,0)]);
  const rings=6,sides=10,g=taperBranchRings(new T.TubeGeometry(path,rings,1,sides),path,rings,sides);
  const old={position:Array.from(g.attributes.position.array),normal:Array.from(g.attributes.normal.array),uv:Array.from(g.attributes.uv.array),index:Array.from(g.index.array)};
  const original=g.attributes.position.count, indexCount=g.index.count;
  closeBranchEnds(T,g,path,rings,sides);
  assert(g.attributes.position.count===99 && g.index.count/3===140,'cap counts');
  for(const key of ['position','normal','uv']) {
    assert(old[key].every((v,i)=>v===g.attributes[key].array[i]),'original '+key+' unchanged');
  }
  assert(old.index.every((v,i)=>v===g.index.array[i]),'original triangle stream unchanged');
  const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,idx=g.index.array;
  for(let end=0;end<2;end++) {
    const start=original+end*(sides+1), ring=end*rings, sign=end?1:-1;
    const c=path.getPointAt(end);
    assert(Math.abs(p.getY(start)-c.y)<1e-6,'cap center');
    for(let s=0;s<sides;s++) {
      const i=start+1+s,j=ring*(sides+1)+s;
      assert(p.getX(i)===p.getX(j)&&p.getY(i)===p.getY(j)&&p.getZ(i)===p.getZ(j),'watertight ring');
      assert(n.getX(i)===0&&n.getY(i)===sign&&n.getZ(i)===0,'flat normal');
      assert(uv.getX(i)>=-1e-6&&uv.getX(i)<=1+1e-6&&uv.getY(i)>=-1e-6&&uv.getY(i)<=1+1e-6,'valid UV');
      const offset=indexCount+3*(end*sides+s);
      const a=new T.Vector3().fromBufferAttribute(p,idx[offset]),b=new T.Vector3().fromBufferAttribute(p,idx[offset+1]),d=new T.Vector3().fromBufferAttribute(p,idx[offset+2]);
      assert(b.sub(a).cross(d.sub(a)).y*sign>0,'outward winding');
    }
  }
  assert(Number.isFinite(g.boundingSphere.radius)&&g.boundingSphere.radius>0,'finite bounds');
  g.dispose();
  return {vertices:99,triangles:140,capTriangles:20};
}

let T;
try { T=await import('three'); } catch(error) { if(error.code!=='ERR_MODULE_NOT_FOUND')throw error; }
test('actual Three.js Yoshino tube ends are closed without changing side geometry',{skip:!T},()=>verifyClosedBranch(T,taperBranchRings,closeBranchEnds,assert));
