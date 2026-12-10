// Keep the live Yoshino branch's horizontal ring design, but preserve its
// authored radius after projecting Three.js TubeGeometry onto the XZ plane.
// The ring's Y must remain at the center: instances scale Y by branch length.
export function taperBranchRings(geometry,path,rings,sides) {
  const p=geometry.attributes.position;
  for(let ring=0;ring<=rings;ring++) {
    const t=ring/rings,c=path.getPointAt(t),r=1.06-.51*t;
    // Projecting an oblique TubeGeometry ring produces an ellipse. Simply
    // normalizing each projected vertex preserves the uneven angular gaps,
    // which exaggerate facets and stretch bark UVs at bends. Keep the phase
    // and winding of the donor ring, then use the equal-angle cross-section
    // convention of KAIST campus-planting.js / Three.js CylinderGeometry.
    // The ring center, radius, vertex count, indices and UVs stay unchanged.
    const first=ring*(sides+1);
    const dx=p.getX(first)-c.x,dz=p.getZ(first)-c.z;
    let winding=0;
    for(let side=0;side<sides;side++){
      const a=first+side,b=a+1;
      winding+=(p.getX(a)-c.x)*(p.getZ(b)-c.z)-(p.getZ(a)-c.z)*(p.getX(b)-c.x);
    }
    const phase=Math.hypot(dx,dz)>1e-8?Math.atan2(dz,dx):0;
    const direction=winding<0?-1:1;
    for(let side=0;side<=sides;side++){
      const a=phase+direction*2*Math.PI*(side%sides)/sides;
      p.setXYZ(first+side,c.x+r*Math.cos(a),c.y,c.z+r*Math.sin(a));
    }
  }
  p.needsUpdate=true;
  // Reuse the seam-normal approach from UW PR #219: the duplicated UV
  // seam must not split lighting after a vertex deformation.
  // Three.js accumulates area-weighted triangle normals before normalizing.
  // Temporarily weld only the duplicated UV seam in the index so both
  // sides contribute their original face areas, not two unit vectors with
  // unequal support. Restore the actual index (and UV split) before upload.
  const originalIndex=geometry.index;
  if(originalIndex?.clone && geometry.setIndex) {
    const welded=originalIndex.clone();
    const stride=sides+1;
    for(let i=0;i<welded.count;i++){
      const vertex=welded.getX(i);
      if(vertex%stride===sides)welded.setX(i,vertex-sides);
    }
    geometry.setIndex(welded);
    try { geometry.computeVertexNormals(); }
    finally { geometry.setIndex(originalIndex); }
    const n=geometry.attributes.normal;
    for(let ring=0;ring<=rings;ring++){
      const a=ring*stride,b=a+sides;
      n.setXYZ(b,n.getX(a),n.getY(a),n.getZ(a));
    }
    n.needsUpdate=true;
    return geometry;
  }
  // Non-indexed or minimal geometry adapters retain the previous behavior.
  geometry.computeVertexNormals();
  const n=geometry.attributes.normal;
  for(let ring=0;ring<=rings;ring++) {
    const a=ring*(sides+1),b=a+sides;
    const x=n.getX(a)+n.getX(b),y=n.getY(a)+n.getY(b),z=n.getZ(a)+n.getZ(b);
    const d=Math.hypot(x,y,z);
    if(d>1e-8){n.setXYZ(a,x/d,y/d,z/d);n.setXYZ(b,x/d,y/d,z/d);}
  }
  n.needsUpdate=true;
  return geometry;
}
