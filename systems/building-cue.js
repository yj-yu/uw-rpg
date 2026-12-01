// Identify the first mapped footprint ahead of the player, including unnamed
// footprints so a name cannot show through a nearer unnamed building.
export function buildingCue(THREE, footprints, hud) {
  const range = 100;
  const refreshRadius = 32;
  const ray = new THREE.Raycaster();
  ray.far = range;
  const cue = document.createElement('p');
  cue.hidden = true;
  hud.append(cue);
  let centerX = Infinity, centerZ = Infinity;
  let nearby = [];
  let nextCheck = 0;
  return (position, yaw) => {
    const now = performance.now();
    if (now < nextCheck) return;
    nextCheck = now + 200;
    if (Math.hypot(position.x - centerX, position.z - centerZ) >= refreshRadius) {
      centerX = position.x;
      centerZ = position.z;
      const margin = range + refreshRadius;
      nearby = footprints.filter(b =>
        b.maxX >= centerX - margin && b.minX <= centerX + margin &&
        b.maxZ >= centerZ - margin && b.minZ <= centerZ + margin
      ).map(b => b.mesh);
    }
    ray.ray.origin.set(position.x, position.y + 1, position.z);
    ray.ray.direction.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    const name = ray.intersectObjects(nearby, false)[0]?.object.name;
    const text = name ? 'Ahead · ' + name : '';
    if (cue.textContent !== text) {
      cue.textContent = text;
      cue.hidden = !text;
    }
  };
}
