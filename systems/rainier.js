// Original clear-day silhouette drawn for UW RPG. Coordinates are angular offsets,
// not surveyed terrain. UW documents the sightline from Drumheller Fountain:
// https://www.washington.edu/maps/seattle/northeast/
// Fountain reference: https://www.openstreetmap.org/way/8097377
// Summit coordinates: https://www.usgs.gov/volcanoes/mount-rainier
export function createRainier(THREE, scene, fountain) {
  const radians = Math.PI / 180;
  const bearing = 154.9 * radians;
  const distance = 2100; // Sky artwork inside the camera's far plane.
  const outline = [
    [-6, 0], [-4.5, .38], [-3.8, .48], [-2.8, .92], [-2.2, 1.03],
    [-1.45, 1.58], [-1.06, 1.68], [-.56, 2.02], [0, 2.06],
    [.28, 2.00], [.58, 2.01], [1.16, 1.62], [1.5, 1.49],
    [2.1, 1.02], [2.7, .92], [3.6, .48], [4.4, .33], [6, 0]
  ];
  const profile = new THREE.Shape();
  profile.moveTo(distance * Math.tan(-6 * radians), -10);
  for (const [azimuth, elevation] of outline) {
    profile.lineTo(distance * Math.tan(azimuth * radians), distance * Math.tan(elevation * radians));
  }
  profile.lineTo(distance * Math.tan(6 * radians), -10);
  profile.closePath();
  const material = new THREE.MeshBasicMaterial({
    color: 0x8c9db5, side: THREE.DoubleSide, fog: false, transparent: true, depthWrite: false
  });
  const mountain = new THREE.Mesh(new THREE.ShapeGeometry(profile), material);
  mountain.rotation.y = -bearing;
  scene.add(mountain);
  const east = distance * Math.sin(bearing);
  const south = -distance * Math.cos(bearing);
  return function updateRainier(camera, player) {
    const radius = Math.hypot(player.x - fountain[0], player.z - fountain[1]);
    mountain.visible = radius < 85;
    if (!mountain.visible) return;
    material.opacity = THREE.MathUtils.clamp((85 - radius) / 25, 0, 1);
    mountain.position.set(camera.x + east, 0, camera.z + south);
  };
}
