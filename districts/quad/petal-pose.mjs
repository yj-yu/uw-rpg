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
  // For Quad crown anchors, cancel flutter displacement at release so
  // each fall starts at the visible modeled blossom center.
  const anchored=Number.isFinite(row.anchorY);
  const startFlutter=anchored?row.angle+(age-fall/row.speed)*.81:0;
  return [row.x+fall*1.12+(Math.sin(flutter)-(anchored?Math.sin(startFlutter):0))*.31,
    row.z+(Math.cos(flutter*.77)-(anchored?Math.cos(startFlutter*.77):0))*.35-fall*.74,flutter];
}
const cycleEnds=new WeakMap();
export function posePetal(row,age,height,object) {
  const phase=row.phase+age*row.speed, cycle=Math.floor(phase), fall=phase-cycle;
  const [x,z,flutter]=petalXZ(row,fall,age);
  // Seattle terrain.height is static for a loaded scene. Release and landing
  // are constant within each fall, so do not resample the DEM twice per frame.
  // Scope the cache to the row and height callback (a new scene gets a new one).
  let ends=cycleEnds.get(row);
  if(!ends || ends.cycle!==cycle || ends.height!==height ||
      ends.x!==row.x || ends.z!==row.z || ends.angle!==row.angle ||
      ends.phase!==row.phase || ends.speed!==row.speed || ends.reach!==row.reach || ends.anchorY!==row.anchorY) {
    const cycleStart=(cycle-row.phase)/row.speed, cycleEnd=cycleStart+1/row.speed;
    const [sx,sz]=petalXZ(row,0,cycleStart), [ex,ez]=petalXZ(row,1,cycleEnd);
    ends={cycle,height,x:row.x,z:row.z,angle:row.angle,phase:row.phase,speed:row.speed,reach:row.reach,
      anchorY:row.anchorY,release:Number.isFinite(row.anchorY)?row.anchorY:height(sx,sz)+.13+row.reach, landing:height(ex,ez)+.13};
    if(Number.isFinite(ends.release)&&Number.isFinite(ends.landing))cycleEnds.set(row,ends);
  }
  const {release,landing}=ends;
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
