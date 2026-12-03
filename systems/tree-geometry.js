// Authorized KAIST RPG campus-planting.js, blob 6236eff7aced5291577c7d4d029bfebc2f53d5b4.
// Original branching stem and multi-lobed canopy geometry; no KAIST coordinates or canopy data.
// Seattle placement and colors are supplied by landcover.js.
export function crownGeometry(T, low, far = false, conifer = false) {
    const positions = [],
      normals = [],
      colors = [],
      v = new T.Vector3(),
      n = new T.Vector3();
    const lobes = conifer ? coniferBoughs(far) : far
      ? [
          [-0.23, 0.07, 0, 0.85, 0.93, 0.92],
          [0.26, -0.03, 0.05, 0.78, 0.83, 0.84]
        ]
      : [
          [0, 0.17, 0, 0.81, 0.85, 0.78],
          [-0.38, -0.12, 0.11, 0.64, 0.65, 0.72],
          [0.36, -0.16, 0.28, 0.65, 0.67, 0.69]
        ];
    if (!low && !conifer) lobes.push(
      [0.09, -0.17, -0.47, 0.60, 0.60, 0.64], [-0.47, .24, -.24, .53, .59, .52],
      [.48, .31, -.17, .49, .53, .52], [.04, -.29, .48, .52, .43, .56],
    );
    for (const [i, [cx, cy, cz, rx, ry, rz]] of lobes.entries()) {
      const geo = new T.IcosahedronGeometry(1, far ? 0 : low || conifer ? 1 : 2);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const ripple = Math.sin(v.x * 8 + v.y * 6 + cx * 21) * Math.cos(v.z * 7 - v.y * 5 + cz * 13);
        const contour = Math.sin(v.z * 4 + v.y * 4 + i) * Math.cos(v.x * 4 + v.y * 3);
        v.multiplyScalar(1 + 0.085 * ripple + .09 * contour);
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

function coniferBoughs(far) {
  const boughs = [[.03,.78,0,.22,.30,.22],[.04,.28,0,.37,.55,.39],[0,-.33,.02,.42,.50,.43]];
  const tiers = far ? 3 : 6;
  for (let tier = 0; tier < tiers; tier++) {
    const progress = tier / (tiers - 1);
    const radius = .85 - .58 * progress;
    const y = -.67 + 1.39 * progress;
    const arms = far ? 2 : 4;
    for (let arm = 0; arm < arms; arm++) {
      const angle = arm * Math.PI * 2 / arms + tier * 2.39996;
      boughs.push([Math.cos(angle) * radius * .58, y + Math.sin(arm * 4 + tier) * .08,
        Math.sin(angle) * radius * .58, radius * .55, .14 + radius * .13, radius * .55]);
    }
  }
  return boughs;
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
      const geo = new T.CylinderGeometry(top, base, axis.length(), far ? 4 : low ? 7 : 10, 1, true);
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

// Directly adapted from KAIST campus-planting.js leafMaterial, blob 6236eff7aced5291577c7d4d029bfebc2f53d5b4.
// Procedural grayscale leaf detail; no source photo pixels or campus coordinates.
export function leafMaterial(T, color, canvas = document.createElement("canvas")) {
    const size = 256;
    canvas.width = canvas.height = size;
    const pen = canvas.getContext("2d");
    pen.fillStyle = "#a8a8a8";
    pen.fillRect(0, 0, size, size);
    let seed = 19;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    // Layer shaded foliage and bright small leaves into a repeating two-metre pattern.
    for (const [count, radius] of [
      [470, 9],
      [2200, 2.2],
      [3700, 0.85]
    ]) {
      for (let i = 0; i < count; i++) {
        const x = random() * size,
          y = random() * size,
          r = radius * (0.42 + random()),
          angle = random() * Math.PI;
        const light = Math.round(139 + random() * 95);
        pen.fillStyle = "rgb(" + light + "," + light + "," + light + ")";
        // Repeat leaves crossing a texture edge on the opposite side.
        const dx = x < r ? size : x > size - r ? -size : 0,
          dy = y < r ? size : y > size - r ? -size : 0;
        for (const u of dx ? [0, dx] : [0])
          for (const v of dy ? [0, dy] : [0]) {
            pen.beginPath();
            pen.ellipse(x + u, y + v, r, r * 0.48, angle, 0, Math.PI * 2);
            pen.fill();
          }
      }
    }
    const texture = new T.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    const material = new T.MeshStandardMaterial({ color, vertexColors: true, roughness: .95 });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.leafDetail = { value: texture };
      shader.vertexShader =
        "varying vec3 foliagePosition;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nfoliagePosition=position;\n#ifdef USE_INSTANCING\nfoliagePosition=(instanceMatrix*vec4(position,1.)).xyz;\n#endif"
        );
      shader.fragmentShader =
        "varying vec3 foliagePosition; uniform sampler2D leafDetail;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        vec2 tile=(foliagePosition.xz+foliagePosition.y*vec2(.47,.71))*.55;
        float grain=texture2D(leafDetail,tile).r;
        float patchiness=texture2D(leafDetail,tile*.27+vec2(.3,.6)).r;
        diffuseColor.rgb*=clamp(1.+(grain-.72)*1.72+(patchiness-.72)*.52,.48,1.46);`
        );
    };
    material.userData.uwLeafDetail = true;
    return material;
  }
