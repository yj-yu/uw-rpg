// Authorized KAIST RPG campus-planting.js, blob 6236eff7aced5291577c7d4d029bfebc2f53d5b4.
// Original branching stem and multi-lobed canopy geometry; no KAIST coordinates or canopy data.
// Seattle placement and colors are supplied by landcover.js.
export function crownGeometry(T, low, far = false) {
    const positions = [],
      normals = [],
      colors = [],
      v = new T.Vector3(),
      n = new T.Vector3();
    const lobes = far
      ? [
          [-0.23, 0.07, 0, 0.85, 0.93, 0.92],
          [0.26, -0.03, 0.05, 0.78, 0.83, 0.84]
        ]
      : [
          [0, 0.17, 0, 0.81, 0.85, 0.78],
          [-0.38, -0.12, 0.11, 0.64, 0.65, 0.72],
          [0.36, -0.16, 0.28, 0.65, 0.67, 0.69]
        ];
    if (!low) lobes.push([0.09, -0.17, -0.4, 0.65, 0.61, 0.64]);
    for (const [i, [cx, cy, cz, rx, ry, rz]] of lobes.entries()) {
      const geo =
        low && (i > 0 || far)
          ? new T.OctahedronGeometry(1, 0).rotateY(i * 0.81 + 0.32)
          : new T.IcosahedronGeometry(1, i === 0 && !low ? 1 : 0);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const ripple = Math.sin(v.x * 12 + v.y * 7 + cx * 21) * Math.cos(v.z * 8 - v.y * 6 + cz * 13);
        v.multiplyScalar(1 + 0.085 * ripple);
        const y = v.y * ry + cy,
          shade = 0.8 + 0.18 * y + 0.115 * ripple;
        positions.push(v.x * rx + cx, y, v.z * rz + cz);
        colors.push(shade, shade, shade);
        n.set(v.x / rx, v.y / ry, v.z / rz).normalize();
        normals.push(n.x, n.y, n.z);
      }
      geo.dispose();
    }
    const geometry = new T.BufferGeometry();
    for (const [name, list] of [
      ["position", positions],
      ["normal", normals],
      ["color", colors]
    ])
      geometry.setAttribute(name, new T.Float32BufferAttribute(list, 3));
    return geometry;
  }
export function stemGeometry(T, low, far = false) {
    const positions = [],
      normals = [],
      up = new T.Vector3(0, 1, 0);
    // Reference trunk radius .18 m and clear stem 3 m; branch tips penetrate the lower crown.
    const stems = [
      [[0, 0, 0], [0.055, 4.65, -0.02], 0.075, 0.18],
      [[0.035, 1.98, -0.01], [-0.97, 4.56, 0.32], 0.043, 0.106],
      [[0.04, 2.24, 0], [0.91, 4.78, 0.56], 0.046, 0.098]
    ];
    if (!low) stems.push([[0.04, 2.55, -0.01], [0.25, 4.92, -0.97], 0.039, 0.091]);
    for (const [a, b, top, base] of far ? stems.slice(0, 1) : stems) {
      const start = new T.Vector3(...a),
        end = new T.Vector3(...b),
        axis = end.clone().sub(start);
      const geo = new T.CylinderGeometry(top, base, axis.length(), low ? 4 : 5, 1, true);
      geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, axis.normalize()));
      start.lerp(end, 0.5);
      geo.translate(start.x, start.y, start.z);
      for (const i of geo.index.array) {
        const pos = geo.attributes.position,
          n = geo.attributes.normal;
        positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
        normals.push(n.getX(i), n.getY(i), n.getZ(i));
      }
      geo.dispose();
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
    return geo;
  }
