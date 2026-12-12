// Integrate UW PRs #222 and #249; culling follows SNU details.js
// (blob 18878be89057a1e58ecc8138b5e87dc9ea537457).
// Use the existing Seattle terrain callback; no new planting locations.
export function petalGroveVisible(trees, view, range=220) {
  if(!Array.isArray(trees)||!trees.length||!Number.isFinite(range)||range<=0)return false;
  // SNU details.js (18878be89057a1e58ecc8138b5e87dc9ea537457)
  // uses !cam || distance < range. Retain the strict distance boundary.
  // KAIST campus-planting.js (5d69dc1e42a431b5d8ba34b53b29396334097ca5)
  // rejects distant bounds before geometric predicates. Apply that same
  // cheap check to mapped trees; an invalid OSM node must not stop petals
  // for the rest of the grove or activate effects without a valid anchor.
  const hasView=view&&Number.isFinite(view.x)&&Number.isFinite(view.z);
  for(const tree of trees){
    const point=tree?.point;
    if(!Array.isArray(point)||point.length!==2||!Number.isFinite(point[0])||!Number.isFinite(point[1]))continue;
    if(!hasView)return true;
    const dx=view.x-point[0],dz=view.z-point[1];
    if(Math.abs(dx)>=range||Math.abs(dz)>=range)continue;
    if(Math.hypot(dx,dz)<range)return true;
  }
  return false;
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
// The live petal card's maximum local radius is below 0.73 units.
// Scale its center clearance with its actual rendered size instead of
// floating centimeter-scale petals 13 cm above the Seattle DEM.
const contactClearance = size => .75 * size;
// The root-contact module uses fixed radial directions. Precompute the
// same eight angles once, not for every rotating petal near the ground.
// Preserve multiplication order and exact Seattle DEM sample coordinates.
const contactDirections=Array.from({length:8},(_,i)=>{
  const a=i*Math.PI/4;
  return [Math.cos(a),Math.sin(a)];
});
const contactRadii=[1,.5];
const cycleEnds=new WeakMap();
// The shared Three.js instance matrix stores Float32 values. Keep a bad
// row or clock from poisoning it (the valid seeded Quad trajectories stay
// exactly as before). This extends the existing finite DEM guard.
const finiteFloat=value=>Number.isFinite(value)&&Number.isFinite(Math.fround(value));
// Match stageQuadGroundHeights: validate raw DEM values before arithmetic.
// null, false and numeric strings are not measured elevations.
const sampleHeight=(height,x,z)=>{
  const value=height(x,z);
  return Number.isFinite(value)?value:NaN;
};
function hideInvalidPetal(object) {
  object.position.set(0,0,0);
  object.rotation.set(0,0,0,'YXZ');
  object.scale.set(0,0,0);
}
export function posePetal(row,age,height,object) {
  if(!row || !finiteFloat(row.x) || !finiteFloat(row.z) ||
      !finiteFloat(row.size) || Math.fround(row.size)<=0 ||
      !Number.isFinite(row.angle) || !Number.isFinite(row.phase) ||
      !Number.isFinite(row.speed) || row.speed<=0 || !Number.isFinite(age) ||
      (Number.isFinite(row.anchorY) ? !finiteFloat(row.anchorY) : !finiteFloat(row.reach))) {
    hideInvalidPetal(object);
    return;
  }
  const phase=row.phase+age*row.speed, cycle=Math.floor(phase), fall=phase-cycle;
  const [x,z,flutter]=petalXZ(row,fall,age);
  if(!finiteFloat(x)||!finiteFloat(z)||!Number.isFinite(flutter)) {
    hideInvalidPetal(object);
    return;
  }
  const clearance=contactClearance(row.size);
  // Seattle terrain.height is static for a loaded scene. Release and landing
  // are constant within each fall, so do not resample the DEM twice per frame.
  // Scope the cache to the row and height callback (a new scene gets a new one).
  let ends=cycleEnds.get(row);
  if(!ends || ends.cycle!==cycle || ends.height!==height ||
      ends.x!==row.x || ends.z!==row.z || ends.angle!==row.angle ||
      ends.phase!==row.phase || ends.speed!==row.speed || ends.reach!==row.reach || ends.size!==row.size || ends.anchorY!==row.anchorY) {
    const cycleStart=(cycle-row.phase)/row.speed, cycleEnd=cycleStart+1/row.speed;
    const [sx,sz]=petalXZ(row,0,cycleStart), [ex,ez]=petalXZ(row,1,cycleEnd);
    ends={cycle,height,x:row.x,z:row.z,angle:row.angle,phase:row.phase,speed:row.speed,reach:row.reach,size:row.size,
      anchorY:row.anchorY,release:Number.isFinite(row.anchorY)?row.anchorY:sampleHeight(height,sx,sz)+clearance+row.reach, landing:sampleHeight(height,ex,ez)+clearance};
    if(finiteFloat(ends.release)&&finiteFloat(ends.landing))cycleEnds.set(row,ends);
  }
  const {release,landing}=ends;
  const airborne=release+(landing-release)*fall;
  const floor=sampleHeight(height,x,z)+clearance;
  object.rotation.set(flutter,flutter*.7,-flutter*.51,'YXZ');
  // A missing DEM sample must never publish a NaN instance matrix. Hide
  // only this card for the frame; invalid endpoints are not cached, and a
  // later valid sample can restore the same deterministic fall.
  if(!finiteFloat(airborne)||!finiteFloat(floor)){
    object.position.set(x,finiteFloat(floor)?floor:finiteFloat(airborne)?airborne:0,z);
    object.scale.set(0,0,0);
    return;
  }
  object.position.set(x,Math.max(floor,airborne),z);
  // A low blossom anchor or an uphill landing can invert the existing
  // release-to-DEM interpolation. Never display a petal climbing uphill
  // or hovering through a zero-height fall. Retain the same clock, center,
  // seed and terrain callback; a subsequent valid cycle becomes visible.
  if(landing>=release){
    object.scale.set(0,0,0);
    return;
  }
  // Fade at a terrain intersection as well as at the ordinary cycle ends.
  // This is a visual-only contact guard: no terrain or collision mutation.
  // Ease the existing release and landing windows (SNU textures.js uses
  // smoothstep for visual transitions). Keep the same phase, center and
  // terrain-contact limit; only remove the abrupt change in scaling speed.
  const ease=t=>{ t=Math.max(0,Math.min(1,t)); return t*t*(3-2*t); };
  // Apply the same SNU smoothstep transition to DEM contact. The full
  // card clearance remains in floor/edgeFloor, so easing cannot expose a
  // card below those surfaces. Only scale changes, never the flight path.
  const contactFade=surface=>ease((airborne-surface)/(2.5*row.size));
  let fade=Math.min(ease(fall*13),ease((1-fall)*15),contactFade(floor));
  // A tilted terrain triangle may rise under the edge of a rotating petal
  // even when its center is above the DEM. Near contact, sample a ring at
  // the full card's bounding radius; shrink the visible card against the
  // highest sampled surface. Do not lift its center or alter the trajectory.
  // Limit the extra DEM reads to the last four card widths above ground.
  // A mapped brick/lawn edge can rise above the center sample by more than
  // four widths of the smallest live card. Include that visual offset in
  // the cheap center gate; still use the existing SNU-eased edge contact.
  const overlayRise=height.maxOverlayRise??0;
  if(fade>0 && airborne-floor<4*row.size+overlayRise){
    let edgeFloor=floor;
    // Reuse the two-radius sampling already used for Yoshino root contact
    // (root-contact.mjs). A DEM triangle seam may cross the card interior
    // without touching the center or any of the eight perimeter probes.
    // Only the existing near-contact gate performs these extra reads.
    // This is a bounded visual estimate, not exact triangle traversal.
    for(let i=0;i<8&&fade>0;i++){
      const [cx,cz]=contactDirections[i],dx=cx*clearance,dz=cz*clearance;
      for(const f of contactRadii){
        const y=height(x+dx*f,z+dz*f);
        if(!Number.isFinite(y)){fade=0;break;}
        edgeFloor=Math.max(edgeFloor,y+clearance);
        if(edgeFloor>=airborne){fade=0;break;}
      }
    }
    // Include mapped overlay edges between the fixed DEM samples.
    // SNU details.js skips hidden instances before further scene work.
    // Once the DEM already fully occludes this card, querying mapped brick
    // and lawn edges cannot make it visible again. Preserve its exact pose.
    const overlay=fade>0?height.overlayContact?.(x,z,clearance):undefined;
    if(overlay!==undefined && overlay!==-Infinity){
      if(!Number.isFinite(overlay))fade=0;
      else edgeFloor=Math.max(edgeFloor,overlay+clearance);
    }
    fade=Math.min(fade,contactFade(edgeFloor));
  }
  const size=row.size*fade;
  object.scale.set(size,size,size);
}
