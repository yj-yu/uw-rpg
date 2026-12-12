// Close the existing tapered tube's open ends, using the same separate cap
// vertices and flat end normals as Three.js CylinderGeometry (already used
// in SNU streetscape.js and KAIST campus-planting.js). Keep the original
// branch silhouette, side normals, UVs and shared instance transforms.
export function closeBranchEnds(T, geometry, path, rings, sides) {
  const p = geometry.attributes.position, n = geometry.attributes.normal, uv = geometry.attributes.uv;
  const positions=Array.from(p.array), normals=Array.from(n.array), uvs=Array.from(uv.array);
  const indices=Array.from(geometry.index.array);
  for(const ring of [0,rings]) {
    const c=path.getPointAt(ring/rings), radius=1.06-.51*ring/rings;
    const sign=ring===0?-1:1, center=positions.length/3;
    positions.push(c.x,c.y,c.z); normals.push(0,sign,0); uvs.push(.5,.5);
    for(let s=0;s<sides;s++) {
      const i=ring*(sides+1)+s,x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      positions.push(x,y,z); normals.push(0,sign,0);
      uvs.push(.5+(x-c.x)/(2*radius),.5+(z-c.z)/(2*radius));
    }
    for(let s=0;s<sides;s++) {
      const a=center+1+s,b=center+1+(s+1)%sides;
      const ax=positions[3*a]-c.x,az=positions[3*a+2]-c.z;
      const bx=positions[3*b]-c.x,bz=positions[3*b+2]-c.z;
      // XZ ring order determines the cross product's Y component.
      if((az*bx-ax*bz)*sign>0) indices.push(center,a,b);
      else indices.push(center,b,a);
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
