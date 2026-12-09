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
// The short 478369103 link meets mapped steps 478369102; do not extend its caps onto the stairs.
const PATH_WIDTHS = new Map([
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

// Clip the authored material to the Quad when an OSM path continues into another district.
function clipSegment(a, b, [u0, v0, u1, v1]) {
  let from = 0, to = 1;
  for (const [i, low, high] of [[0,u0,u1],[1,v0,v1]]) {
    const span = b[i] - a[i];
    if (Math.abs(span) < 1e-7) {
      if (a[i] < low || a[i] > high) return null;
      continue;
    }
    const p = (low - a[i]) / span, q = (high - a[i]) / span;
    from = Math.max(from, Math.min(p,q));
    to = Math.min(to, Math.max(p,q));
  }
  if (to - from < 1e-6) return null;
  return [from,to].map(t=>[a[0] + (b[0]-a[0])*t,a[1] + (b[1]-a[1])*t]);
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

export function walkPolygons(roads) {
  const polygons = [];
  for (const road of roads ?? []) {
    if (!isAtGradeQuadWay(road)) continue;
    const width = PATH_WIDTHS.get(Number(road.id));
    if (!width) continue;
    for (let i = 1; i < road.points.length; i++) {
      const segment = clipSegment(toQuad(road.points[i-1]), toQuad(road.points[i]), WALK_EXTENT);
      if (!segment) continue;
      const [a,b] = segment, dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz);
      if (length < .08) continue;
      const ux=dx/length, uz=dz/length, px=-uz*width/2, pz=ux*width/2;
      const extend = Number(road.id) === 478369103 ? 0 : Math.min(.55, length*.12);
      const ring = [
        [a[0]-ux*extend+px,a[1]-uz*extend+pz],
        [a[0]-ux*extend-px,a[1]-uz*extend-pz],
        [b[0]+ux*extend-px,b[1]+uz*extend-pz],
        [b[0]+ux*extend+px,b[1]+uz*extend+pz],
      ];
      // Clip the full-width ribbon, not merely its centerline. End caps and
      // lateral offsets can otherwise paint outside the Quad's authored extent.
      const clipped = clipQuadWalkRing(ring);
      if (clipped.length) polygons.push(clipped.map(fromQuad));
    }
  }
  return polygons;
}

