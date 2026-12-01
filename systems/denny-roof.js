// Original Denny Hall roof study. The main pitched roof and copper bell cupola
// are documented by UW Facilities and UW Magazine. Dimensions and patina are approximate.
// https://facilities.uw.edu/files/media/denny-hall-hra.pdf
// https://magazine.washington.edu/bronze-bell-tops-denny-hall-for-first-time-in-century/
export function addDennyRoof(T, scene, wallHeight) {
  // Center on the main range of OSM way 30861157, behind the Denny Yard entrance.
  const roof = new T.Group();
  roof.name = 'Denny Hall roof';
  roof.position.set(-64, wallHeight, -374);
  roof.rotation.y = Math.PI / 4;
  const slate = new T.MeshStandardMaterial({color: 0x53585e, flatShading: true});
  const copper = new T.MeshStandardMaterial({color: 0x856e58, flatShading: true});
  const bronze = new T.MeshStandardMaterial({color: 0x514730});
  // Four roof planes meet along a short ridge, leaving the footprint wings exposed.
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([
    -22,0,-8, 22,0,-8, 22,0,8, -22,0,8, -14,6,0, 14,6,0
  ], 3));
  geometry.setIndex([0,4,5, 0,5,1, 1,5,2, 2,5,4, 2,4,3, 3,4,0]);
  geometry.computeVertexNormals();
  roof.add(new T.Mesh(geometry, slate));

  function turned(profile, sides, material) {
    const points = profile.map(([radius, height]) => new T.Vector2(radius, height));
    roof.add(new T.Mesh(new T.LatheGeometry(points, sides), material));
  }
  turned([[3.4,3.9],[3.4,5.8],[2.6,6.5],[2.6,7],[3,7.15],[3,7.4]], 8, copper);
  const posts = new T.InstancedMesh(new T.CylinderGeometry(.19,.24,2.9,6), copper, 8);
  for (let i = 0; i < posts.count; i++) {
    const angle = i * Math.PI / 4;
    posts.setMatrixAt(i, new T.Matrix4().makeTranslation(2.55*Math.sin(angle),8.8,2.55*Math.cos(angle)));
  }
  roof.add(posts);
  turned([[1.25,7.65],[1.1,7.85],[.7,8.15],[.53,8.95],[.3,9.2],[.18,10.2]], 10, bronze);
  turned([[3.1,10.2],[3.2,10.45],[2.6,10.8],[2.25,11.55],[1.35,12.15],
    [.45,12.6],[.18,13],[0,14]], 8, copper);
  scene.add(roof);
}
