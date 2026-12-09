// Integrate UW PRs #222 and #249; culling follows SNU details.js
// (blob 18878be89057a1e58ecc8138b5e87dc9ea537457).
// Use the existing Seattle terrain callback; no new planting locations.
export function petalGroveVisible(trees, view, range=220) {
  return trees.some(({point:[x,z]})=>Math.hypot(view.x-x,view.z-z)<range);
}
export function posePetal(row,age,height,object) {
  const fall=(row.phase+age*row.speed)%1,flutter=row.angle+fall*8+age*.81;
  const x=row.x+fall*1.12+Math.sin(flutter)*.31;
  const z=row.z+Math.cos(flutter*.77)*.35-fall*.74;
  object.position.set(x,height(x,z)+.13+row.reach*(1-fall),z);
  object.rotation.set(flutter,flutter*.7,-flutter*.51,'YXZ');
  const fade=Math.min(1,fall*13,(1-fall)*15),size=row.size*fade;
  // The authored petal has nonzero local depth. Scale all three axes:
  // leaving Z at 1 stretches a centimeter-scale petal to 28 cm deep.
  object.scale.set(size,size,size);
}
