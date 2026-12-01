// Original static spray and basin. Footprint center and radius approximate OSM way 8097377
// (© OpenStreetMap contributors, ODbL), whose kerb:height is 0.4 m.
// Visual reference only: Travis Wise, "Drumheller Fountain, May 2016" (Wikimedia Commons).
// https://commons.wikimedia.org/wiki/File:Drumheller_Fountain,_May_2016.jpg
// Jet height, arc spacing, materials and spray shapes are artistic approximations.
export function addDrumheller(T, scene) {
  const fountain = new T.Group();
  fountain.name = 'Drumheller Fountain';
  fountain.position.set(14.62, 0, 131.47);
  const stone = new T.MeshStandardMaterial({color: 0xa99e8d});
  const water = new T.MeshStandardMaterial({color: 0x508387, roughness: 0.36});
  const foam = new T.MeshStandardMaterial({color: 0xd9ebea, roughness: 0.7});
  const radialMesh = (profile, segments, material) => {
    const points = profile.map(([r, h]) => new T.Vector2(r, h));
    fountain.add(new T.Mesh(new T.LatheGeometry(points, segments), material));
  };
  // A low ring with separate inner and outer faces, surrounding still water.
  radialMesh([[29.62, 0], [29.62, 0.4], [29.08, 0.4], [29.08, 0.12]], 80, stone);
  const pool = new T.Mesh(new T.CircleGeometry(29.1, 80), water);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.18;
  fountain.add(pool);

  radialMesh([[1.8, 0.18], [0.62, 1.2], [0.45, 4.8], [0.7, 6.4],
    [0.48, 7.7], [0.15, 8.6], [0, 8.8]], 12, foam);
  const arc = new T.QuadraticBezierCurve3(new T.Vector3(0.6, 0.25, 0),
    new T.Vector3(2.6, 8.0, 0), new T.Vector3(6.7, 0.2, 0));
  const streams = new T.InstancedMesh(new T.TubeGeometry(arc, 12, 0.12, 5, false), foam, 12);
  for (let i = 0; i < streams.count; i++) {
    streams.setMatrixAt(i, new T.Matrix4().makeRotationY(i * 2 * Math.PI / streams.count));
  }
  fountain.add(streams);
  scene.add(fountain);
}
