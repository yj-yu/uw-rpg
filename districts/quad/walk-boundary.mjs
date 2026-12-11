// Quad-only path geometry. OSM source coordinates and estimated widths are unchanged.
// Polygon clip and face cleanup directly reused from authorized KAIST campus-surface-mesh.js
// (blob 3586ccb62d9d28436bc0ba0078d309ef1946ca07); the same donor is already credited in UW systems/landcover.js.
// No upstream campus coordinates or assets are imported.
// A right-handed local frame follows the historic NE–SW axis of the Quad.
const FRAME_ORIGIN = [-16, -207];
export const toQuad = ([x, z]) => [
  (x - FRAME_ORIGIN[0] - z + FRAME_ORIGIN[1]) * Math.SQRT1_2,
  (x - FRAME_ORIGIN[0] + z - FRAME_ORIGIN[1]) * Math.SQRT1_2,
];
export const fromQuad = ([u, v]) => [
  FRAME_ORIGIN[0] + (u + v) * Math.SQRT1_2,
  FRAME_ORIGIN[1] + (v - u) * Math.SQRT1_2,
];
export const WALK_EXTENT = [-6, -9, 165, 53];
// These four additional OSM footways are confirmed paving_stones in world.json.
// Use the existing UW systems/streets.js default footway width (2.1 m), not a measured width.
// A mapped stair endpoint is detected from the live OSM ways below; do not
// extend a brick ribbon into a stairway.
const PATH_WIDTHS = new Map([
  // Four mapped paving_stones links entering the Quad's lateral edges.
  // Reuse streets.js's 2.1 m default footway width, not a surveyed dimension.
  // The existing KAIST clipper trims the continuation outside the Quad.
  // OSM 343384205: paved southwest approach tagged ramp:wheelchair=yes.
  // Drape the existing at-grade material only; 2.1 m is the UW default,
  // not a surveyed width or a reconstructed ramp gradient.
  [343384205, 2.1],
  [396591843, 2.1],
  [396591846, 2.1],
  [835345048, 2.1],
  [967100812, 2.1],
  [30922562, 2.1],
  [30925028, 2.1],
  [478369103, 2.1],
  [967100813, 2.1],
  [343612258, 4.8], // The central spine.
  [343381955, 6.8], // King Lane cross-axis.
  [30925083, 2.6],
  [293139631, 2.6],
  [293139632, 4.2],
  [30925025, 4.7],
  [30922542, 2.65],
  [30925357, 2.5],
  [30925079, 2.2],
  [30925036, 2.2],
  [30925041, 2.2],
  [30925056, 2.2],
  [30925074, 2.2],
  [30925078, 2.2],
  [30925129, 2.2],
  [445396683, 2.2],
  [835345010, 2.3],
  [835345011, 2.6],
  [835345012, 2.1],
  [835345027, 2.1],
  [835345028, 2.6],
  [835345029, 2.5],
]);

  function clip(p, distance) {
    if (!p.length) return p;
    const out = [];
    let a = p[p.length - 1],
      d = distance(a);
    for (const b of p) {
      const e = distance(b);
      if (d < 0 !== e < 0) {
        const t = d / (d - e);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
      if (e >= 0) out.push(b);
      a = b;
      d = e;
    }
    return out;
  }
  // OSM-derived parking/road boundaries may land exactly on grid edges.
  // Keep only real convex faces; repeated endpoints otherwise create zero-area
  // triangles in the ground-marking fan. No terrain heights or source coordinates
  // are changed. Data attribution: https://www.openstreetmap.org/copyright (ODbL).
  function emitFace(p, emit) {
    const clean = [];
    for (const v of p) {
      const last = clean[clean.length - 1];
      if (!last || Math.hypot(v[0] - last[0], v[1] - last[1]) > 1e-9) clean.push(v);
    }
    if (clean.length > 1 && Math.hypot(clean[0][0] - clean.at(-1)[0], clean[0][1] - clean.at(-1)[1]) <= 1e-9) clean.pop();
    if (clean.length < 3) return;
    // Remove intermediate collinear points before downstream fan triangulation.
    for (let i = clean.length - 1; i >= 0 && clean.length >= 3; i--) {
      const a = clean[(i + clean.length - 1) % clean.length], b = clean[i], c = clean[(i + 1) % clean.length];
      const abx = b[0] - a[0], abz = b[1] - a[1], bcx = c[0] - b[0], bcz = c[1] - b[1];
      if (Math.abs(abx * bcz - abz * bcx) <= 1e-10 && abx * bcx + abz * bcz >= 0) clean.splice(i, 1);
    }
    if (clean.length < 3) return;
    const a = clean[0];
    let twiceArea = 0;
    for (let i = 1; i + 1 < clean.length; i++)
      twiceArea += (clean[i][0] - a[0]) * (clean[i+1][1] - a[1]) - (clean[i][1] - a[1]) * (clean[i+1][0] - a[0]);
    if (Math.abs(twiceArea) > 1e-10) emit(clean);
  }

export function clipQuadWalkRing(ring) {
  const [u0, v0, u1, v1] = WALK_EXTENT;
  let p = clip(ring, v => v[0] - u0);
  p = clip(p, v => u1 - v[0]);
  p = clip(p, v => v[1] - v0);
  p = clip(p, v => v1 - v[1]);
  let result = [];
  emitFace(p, clean => { result = clean; });
  return result;
}

// All mapped Quad walks are at-grade footways in the current Seattle extract.
// Keep the authorized KAIST clipping geometry; never drape stairs, elevated
// bridges, tunnels or indoor segments onto the pedestrian DEM surface.
export function isAtGradeQuadWay(road) {
  if (!Array.isArray(road?.points) || road.points.length < 2) return false;
  for (const p of road.points)
    if (!Array.isArray(p) || p.length !== 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return false;
  const t = road.tags ?? {};
  const atGround = value => value == null || String(value).trim() === '0';
  const absentOrNo = value => value == null || value === 'no';
  return t.surface === 'paving_stones' && t.highway === 'footway' &&
    absentOrNo(t.bridge) && absentOrNo(t.tunnel) && absentOrNo(t.indoor) &&
    atGround(t.layer) && atGround(t.level);
}

// Fill only the exposed outer wedge between two existing square ribbon caps.
// Reuse the donor's half-plane clipper; never move a mapped centerline.
function bevelGap(a, b, c, width, extend1, extend2) {
  const len1 = Math.hypot(b[0]-a[0], b[1]-a[1]), len2 = Math.hypot(c[0]-b[0], c[1]-b[1]);
  if (len1 < .08 || len2 < .08) return [];
  const ux=(b[0]-a[0])/len1, uz=(b[1]-a[1])/len1;
  const vx=(c[0]-b[0])/len2, vz=(c[1]-b[1])/len2;
  const turn=ux*vz-uz*vx;
  const half=width/2;
  if (half*Math.abs(turn) <= extend1+extend2+1e-8) return [];
  const side=-Math.sign(turn);
  const p=[b[0]-uz*half*side,b[1]+ux*half*side];
  const q=[b[0]-vz*half*side,b[1]+vx*half*side];
  let gap=clip([b,p,q], r=>(r[0]-b[0])*ux+(r[1]-b[1])*uz-extend1);
  gap=clip(gap, r=>-(r[0]-b[0])*vx-(r[1]-b[1])*vz-extend2);
  return clipQuadWalkRing(gap);
}

// Nearly straight mapped segments share an exact cross-section rather than
// drawing two overlapping coplanar end caps. Keep sharp bends on the existing
// KAIST-derived clipped bevel path. The 0.005 sine threshold (about 0.29°)
// is a rendering tolerance, not a surveyed alignment.
function straightJoin(a,b,c,width) {
  const l=Math.hypot(b[0]-a[0],b[1]-a[1]), m=Math.hypot(c[0]-b[0],c[1]-b[1]);
  if(l<.08 || m<.08)return null;
  const ux=(b[0]-a[0])/l, uz=(b[1]-a[1])/l;
  const vx=(c[0]-b[0])/m, vz=(c[1]-b[1])/m;
  const dot=ux*vx+uz*vz;
  if(dot<=0 || Math.abs(ux*vz-uz*vx)>.005)return null;
  const k=width/(2*(1+dot));
  return [-(uz+vz)*k,(ux+vx)*k];
}

// Exact shared projected OSM endpoints, not a proximity guess. The existing
// KAIST clipper still determines the actual polygon boundary. Do not infer
// stair heights, widths, connectivity from nearby points, or new geometry.
function mappedStepEnds(roads) {
  const ends = new Set();
  for (const road of roads ?? []) {
    if (road?.tags?.highway !== 'steps' || !Array.isArray(road.points) || road.points.length < 2) continue;
    for (const p of [road.points[0], road.points.at(-1)]) {
      if (Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])) ends.add(p.join(','));
    }
  }
  return ends;
}

export function walkPolygons(roads) {
  const polygons = [], stepEnds = mappedStepEnds(roads);
  for (const road of roads ?? []) {
    if (!isAtGradeQuadWay(road)) continue;
    const width = PATH_WIDTHS.get(Number(road.id));
    if (!width) continue;
    // As in KAIST's emitFace cleanup, ignore consecutive duplicate vertices.
    // Keep the source OSM way untouched; a repeated bend must not hide the
    // previous and next real segments from the existing bevel gap builder.
    const points = road.points.filter((p,i,a) => i === 0 || p[0] !== a[i-1][0] || p[1] !== a[i-1][1]);
    const local=points.map(toQuad);
    const joins=local.map((b,i)=>i>0&&i+1<local.length ? straightJoin(local[i-1],b,local[i+1],width) : null);
    for (let i = 1; i < points.length; i++) {
      // Build the original-width ribbon before clipping. A centerline outside
      // the extent may still have a mapped-width edge inside it. Clipping the
      // centerline first also truncates oblique crossings into wedges.
      const a=local[i-1], b=local[i];
      const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz);
      if (length < .08) continue;
      const ux=dx/length, uz=dz/length, px=-uz*width/2, pz=ux*width/2;
      const extend = Math.min(.55, length*.12);
      const start=joins[i-1], end=joins[i];
      const [sx,sz]=start??[px,pz], [ex,ez]=end??[px,pz];
      // Suppress only the cap that meets a mapped stair. Interior joins and
      // the opposite at-grade end keep their ordinary overlap allowance.
      const stairStart=i===1 && stepEnds.has(points[0].join(','));
      const stairEnd=i===points.length-1 && stepEnds.has(points.at(-1).join(','));
      const e0=start||stairStart?0:extend, e1=end||stairEnd?0:extend;
      const ring = [
        [a[0]-ux*e0+sx,a[1]-uz*e0+sz],
        [a[0]-ux*e0-sx,a[1]-uz*e0-sz],
        [b[0]+ux*e1-ex,b[1]+uz*e1-ez],
        [b[0]+ux*e1+ex,b[1]+uz*e1+ez],
      ];
      // Clip the full-width ribbon, not merely its centerline. End caps and
      // lateral offsets can otherwise paint outside the Quad's authored extent.
      const clipped = clipQuadWalkRing(ring);
      if (clipped.length) polygons.push(clipped.map(fromQuad));
      if (i+1 < points.length && !end) {
        const c=local[i+1];
        const nextLength=Math.hypot(c[0]-b[0],c[1]-b[1]);
        const nextExtend=Math.min(.55,nextLength*.12);
        const gap=bevelGap(a,b,c,width,extend,nextExtend);
        if (gap.length) polygons.push(gap.map(fromQuad));
      }
    }
  }
  return polygons;
}

/* Render the union of the existing convex brick ribbons, not stacked coplanar
 * faces at mapped path crossings. Reuse the KAIST-derived clip/emitFace above;
 * source ways, widths, DEM sampling, and collision remain untouched. */
function signedArea(ring) {
  if (ring.length < 3) return 0;
  const a = ring[0];
  let sum = 0;
  for (let i = 1; i + 1 < ring.length; i++)
    sum += (ring[i][0]-a[0])*(ring[i+1][1]-a[1]) -
      (ring[i][1]-a[1])*(ring[i+1][0]-a[0]);
  return sum / 2;
}
function ringBounds(ring) {
  return [Math.min(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),
    Math.max(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[1]))];
}
function intersectsBounds(a,b) {
  return a[0]<b[2] && a[2]>b[0] && a[1]<b[3] && a[3]>b[1];
}
function convexPlanes(ring) {
  const sign = Math.sign(signedArea(ring));
  return ring.map((a,i) => {
    const b=ring[(i+1)%ring.length], dx=b[0]-a[0], dz=b[1]-a[1];
    return p=>sign*(dx*(p[1]-a[1])-dz*(p[0]-a[0]));
  });
}
function subtractConvex(subject, planes) {
  let inside=subject;
  for (const plane of planes) {
    inside=clip(inside,plane);
    if (inside.length<3) return [subject];
  }
  // Adjacent rings sharing an edge require no new vertices.
  if (Math.abs(signedArea(inside))<=1e-8) return [subject];
  const pieces=[];
  inside=subject;
  for (const plane of planes) {
    const outside=clip(inside,p=>-plane(p));
    emitFace(outside,p=>{if(Math.abs(signedArea(p))>1e-8)pieces.push(p);});
    inside=clip(inside,plane);
    if(inside.length<3) break;
  }
  return pieces;
}
export function visibleWalkPolygons(roads) {
  const rings=walkPolygons(roads), result=[], prior=[];
  for (const ring of rings) {
    // Work in the same Quad-local metric frame as the donor clipper.
    const local=ring.map(toQuad), bounds=ringBounds(local);
    let fragments=[local];
    for(const prev of prior) {
      if (!intersectsBounds(bounds,prev.bounds)) continue;
      fragments=fragments.flatMap(p=>intersectsBounds(ringBounds(p),prev.bounds)
        ? subtractConvex(p,prev.planes) : [p]);
      if(!fragments.length)break;
    }
    result.push(...fragments);
    prior.push({bounds,planes:convexPlanes(local)});
  }
  return coalesceWalkFragments(result).map(r=>r.map(fromQuad));
}

// Recombine adjacent convex fragments only when their hull covers exactly
// their existing area. This reduces triangulation of the live ribbon union
// without simplifying a mapped boundary or changing the shared DEM clipper.
function convexHull(points) {
  const sorted = points.slice().sort((a,b)=>a[0]-b[0] || a[1]-b[1]);
  const turn = (a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const half = list=>{
    const out=[];
    for (const p of list) {
      while(out.length>=2 && turn(out.at(-2),out.at(-1),p)<=0)out.pop();
      out.push(p);
    }
    return out.slice(0,-1);
  };
  return half(sorted).concat(half(sorted.slice().reverse()));
}
export function coalesceWalkFragments(rings) {
  const parts=rings.map(ring=>({ring,bounds:ringBounds(ring),area:Math.abs(signedArea(ring))}));
  // Precondition: disjoint interiors, convex rings in Quad-local meters,
  // as emitted by the authorized KAIST clip/emitFace pipeline above.
  // 1e-9 m² is a floating-point area tolerance, not a map simplification.
  // A later merge can make an earlier fragment eligible again (e.g. the
  // two short sides of a T-junction form a rectangle). Repeat until stable.
  // Every successful merge removes one fragment, so termination is bounded.
  let changed;
  do {
    changed=false;
    for(let i=0;i<parts.length;i++){
      for(let j=i+1;j<parts.length;){
        const a=parts[i],b=parts[j],x=a.bounds,y=b.bounds;
        if(x[0]>y[2]+1e-9 || x[2]<y[0]-1e-9 || x[1]>y[3]+1e-9 || x[3]<y[1]-1e-9){j++;continue;}
        const hull=convexHull([...a.ring,...b.ring]);
        const area=Math.abs(signedArea(hull));
        if(hull.length<3 || hull.length>a.ring.length+b.ring.length-2 ||
          Math.abs(area-a.area-b.area)>1e-9){j++;continue;}
        parts[i]={ring:hull,bounds:ringBounds(hull),area};
        parts.splice(j,1);
        changed=true;
        j=i+1;
      }
    }
  } while(changed);
  return parts.map(p=>p.ring);
}
