// Original interpretation of the HUB's glazed west atrium. Novum engineered this wall:
// https://novumstructures.com/novum_projects/uw-husky-union-building/
// The panel grid, color and coverage are illustrative. No source photograph is used.
export function addHubAtrium(THREE, scene, buildings) {
  const hub = buildings.find(b => b.id === 222822705 && b.tags.ref === 'HUB');
  if (!hub) return;

  // Match the registered west wall by its endpoints in either winding order.
  // If the footprint changes, skip the detail until its placement is reviewed.
  const near = (p, x, z) => Math.hypot(p[0] - x, p[1] - z) < 0.5;
  const start = hub.points.find(p => near(p, 180.37, -18.79));
  const end = hub.points.find(p => near(p, 186.72, -54.14));
  if (!start || !end || Math.abs(hub.points.indexOf(start) - hub.points.indexOf(end)) !== 1) return;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const glass = ctx.createLinearGradient(0, 0, 0, 64);
  glass.addColorStop(0, '#a7c2c7');
  glass.addColorStop(1, '#405d68');
  ctx.fillStyle = glass;
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#44515a';
  for (let x = 0; x < 128; x += 16) ctx.fillRect(x, 0, 2, 64);
  for (let y = 0; y < 64; y += 16) ctx.fillRect(0, y, 128, 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const dx = end[0] - start[0], dz = end[1] - start[1];
  const length = Math.hypot(dx, dz);
  const height = (Number(hub.tags['building:levels']) || 3) * 3.2;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(length * 0.84, height * 0.76),
    new THREE.MeshStandardMaterial({map: texture, side: THREE.DoubleSide})
  );
  mesh.rotation.y = Math.atan2(-dz, dx);
  mesh.position.set((start[0] + end[0]) / 2 + 0.06 * dz / length,
    height * 0.47, (start[1] + end[1]) / 2 - 0.06 * dx / length);
  scene.add(mesh);
}
