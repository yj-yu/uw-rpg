// Original estimated roof for the documented 1935 south wing, not a survey.
// Metric campus X/Z; no extra collision or separate building.
import {createSuzzalloSlate} from './suzzallo-slate.mjs';

// Clip each projected ring segment against the closed rectangle (slab test).
function crossesRect(a,b,min,max){
  let lo=0,hi=1;
  for(let axis=0;axis<2;axis++){
    const delta=b[axis]-a[axis];
    if(Math.abs(delta)<1e-12){
      if(a[axis]<min[axis]||a[axis]>max[axis])return false;
      continue;
    }
    const t0=(min[axis]-a[axis])/delta,t1=(max[axis]-a[axis])/delta;
    lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));
    if(lo>hi)return false;
  }
  return true;
}
function inside(point,ring){
  let hit=false;
  for(let i=1;i<ring.length;i++){
    const a=ring[i-1],b=ring[i];
    if((a[1]>point[1])!==(b[1]>point[1])&&point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;
  }
  return hit;
}
export function planSuzzalloSouthRoof(b,relief){
  if(!relief)return null;
  const [a,c]=relief.edge,L=relief.L,[nx,nz]=relief.normal;
  const ux=(c[0]-a[0])/L,uz=(c[1]-a[1])/L;
  const at=(t,out)=>[a[0]+ux*t+nx*out,a[1]+uz*t+nz*out];
  // Inset from the exact Grant Lane edge; depth and ridge height are estimates.
  const roof={start:1.5,end:L-2.5,near:.75,far:10,eave:20.5,ridge:24.7};
  const min=[roof.start,roof.near],max=[roof.end,roof.far];
  const local=([x,z])=>[(x-a[0])*ux+(z-a[1])*uz,-(x-a[0])*nx-(z-a[1])*nz];
  const rings=[b.points,...b.holes].map(r=>r.map(local));
  const center=min.map((v,i)=>(v+max[i])/2);
  if(!inside(center,rings[0])||rings.slice(1).some(r=>inside(center,r)))return null;
  for(const ring of rings)for(let i=1;i<ring.length;i++)
    if(crossesRect(ring[i-1],ring[i],min,max))return null;
  const vertex=(t,d,y)=>{const [x,z]=at(t,-d);return [x,y,z];};
  const {start,end,near,far,eave,ridge}=roof,mid=(near+far)/2;
  const A=vertex(start,near,eave),B=vertex(end,near,eave),
    C=vertex(end,mid,ridge),D=vertex(start,mid,ridge),
    E=vertex(start,far,eave),F=vertex(end,far,eave);
  return {at,roof,gables:[A,E,D,B,C,F]};
}
export function createSuzzalloSouthRoof(T,b,relief,detail){
  const plan=planSuzzalloSouthRoof(b,relief);if(!plan)return null;
  const root=new T.Group();root.name='Suzzallo Grant Lane inset gabled roof';
  const slate=new T.MeshStandardMaterial({color:0x4b5a60,roughness:.85});
  const slope=createSuzzalloSlate(T,plan,detail,slate);slate.dispose();
  slope.name='South wing slate slopes';
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(plan.gables.flat(),3));
  geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  const gable=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x986c51,roughness:.85}));
  gable.name='South wing brick gables';
  root.add(slope,gable);return root;
}
