// Integrate UW PRs #222 and #249; culling follows SNU details.js
// (blob 18878be89057a1e58ecc8138b5e87dc9ea537457).
// Use the existing Seattle terrain callback; no new planting locations.
export function petalGroveVisible(trees, view, range=220) {
  return trees.some(({point:[x,z]})=>Math.hypot(view.x-x,view.z-z)<range);
}
// Keep the existing seeded drift; sample the Seattle DEM at release and
// landing rather than attaching the airborne petal to the ground each frame.
function petalXZ(row,fall,age) {
  const flutter=row.angle+fall*8+age*.81;
  return [row.x+fall*1.12+Math.sin(flutter)*.31,
    row.z+Math.cos(flutter*.77)*.35-fall*.74,flutter];
}
export function posePetal(row,age,height,object) {
  const fall=(row.phase+age*row.speed)%1;
  const [x,z,flutter]=petalXZ(row,fall,age);
  const cycleStart=age-fall/row.speed, cycleEnd=cycleStart+1/row.speed;
  const [sx,sz]=petalXZ(row,0,cycleStart), [ex,ez]=petalXZ(row,1,cycleEnd);
  const release=height(sx,sz)+.13+row.reach, landing=height(ex,ez)+.13;
  const airborne=release+(landing-release)*fall;
  const floor=height(x,z)+.13;
  object.position.set(x,Math.max(floor,airborne),z);
  object.rotation.set(flutter,flutter*.7,-flutter*.51,'YXZ');
  // Fade at a terrain intersection as well as at the ordinary cycle ends.
  // This is a visual-only contact guard: no terrain or collision mutation.
  const fade=Math.min(1,fall*13,(1-fall)*15,Math.max(0,(airborne-floor)/.18));
  const size=row.size*fade;
  object.scale.set(size,size,size);
}
