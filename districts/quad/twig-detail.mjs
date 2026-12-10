// Adapt the maintainer-authorized KAIST campus-planting.js stemGeometry
// (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5) low-sided tapered stem,
// up-axis quaternion and midpoint placement to UW's existing instancing.
// Only the existing Yoshino crown centers supply endpoints. No new planting
// coordinates, surveyed dimensions, random draws, or collision geometry.
// CylinderGeometry uses U around the stem and V along it, the reverse of
// the existing Yoshino TubeGeometry bark convention. Align only the side
// vertices; end-cap UVs are planar and must remain untouched.
import {treeSectorLOD} from '../../systems/landcover.js';

export function createTwigGeometry(T,sides=5) {
  const geometry=new T.CylinderGeometry(.30,1,1,sides,1,false);
  const uv=geometry.getAttribute('uv'),index=geometry.getIndex();
  const side=geometry.groups.find(g=>g.materialIndex===0);
  const vertices=new Set();
  for(let i=side.start;i<side.start+side.count;i++)vertices.add(index.getX(i));
  for(const i of vertices)uv.setXY(i,uv.getY(i),uv.getX(i));
  uv.needsUpdate=true;
  return geometry;
}
export function addCherryTwigs(T,group,material,rows) {
  // Keep KAIST's midpoint/up-axis stem construction, but never upload a
  // non-finite matrix to the shared instanced LOD. A single bad shoot would
  // otherwise poison the bounding sphere for the entire mapped grove.
  const finiteFloat=value=>Number.isFinite(value)&&Number.isFinite(Math.fround(value));
  const finitePoint=p=>p && [p.x,p.y,p.z].every(finiteFloat);
  const valid=rows.filter(row=>{
    if(!row || !finiteFloat(row.r) || Math.fround(row.r)<=0 ||
       !finitePoint(row.a) || !finitePoint(row.b))return false;
    const length=row.a.distanceTo(row.b);
    return finiteFloat(length) && length>.12;
  });
  if(!valid.length)return null;
  const mesh=new T.InstancedMesh(createTwigGeometry(T),material,valid.length);
  const up=new T.Vector3(0,1,0),o=new T.Object3D(),axis=new T.Vector3(),tint=new T.Color();
  valid.forEach(({a,b,r},i)=>{
    axis.subVectors(b,a);
    o.position.copy(a).lerp(b,.5);
    o.scale.set(r,axis.length(),r);
    o.quaternion.setFromUnitVectors(up,axis.normalize());
    o.updateMatrix();
    mesh.setMatrixAt(i,o.matrix);
    mesh.setColorAt(i,tint.setRGB(.91,.91,.91));
  });
  mesh.name='Yoshino terminal twigs';
  mesh.instanceMatrix.needsUpdate=true;
  mesh.instanceColor.needsUpdate=true;
  mesh.computeBoundingSphere();
  // Reuse the KAIST-derived sector LOD already used for Quad blossoms.
  // Preserve closed tapered shoots at distance with three sides instead of five.
  // Near geometry, instance transforms, colors and bark UVs remain unchanged.
  const farGeometry=createTwigGeometry(T,3);
  // A regular triangle at the same circumradius has a smaller mean
  // projected width than the pentagon. Match their perimeter (mean
  // orthographic width = perimeter / pi) without changing the shared
  // matrices, height, UVs or near geometry. This is a visual LOD estimate,
  // not a measured branch diameter; individual viewing angles still differ.
  const widthScale=5*Math.sin(Math.PI/5)/(3*Math.sin(Math.PI/3));
  farGeometry.scale(widthScale,1,widthScale);
  group.add(treeSectorLOD(T,mesh,farGeometry));
  return mesh;
}
