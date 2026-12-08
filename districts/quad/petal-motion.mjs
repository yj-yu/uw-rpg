// Seattle-only adaptation of the existing flowering-cherry petal motion.
// Sample the same terrain height callback used for world placement, at the
// actual wind-drifted position rather than the original spawn position.
export function posePetal(row,age,height,object) {
  const fall=(row.phase+age*row.speed)%1,flutter=row.angle+fall*8+age*.81;
  const x=row.x+fall*1.12+Math.sin(flutter)*.31;
  const z=row.z+Math.cos(flutter*.77)*.35-fall*.74;
  object.position.set(x,height(x,z)+.13+row.reach*(1-fall),z);
  object.rotation.set(flutter,flutter*.7,-flutter*.51,'YXZ');
  const fade=Math.min(1,fall*13,(1-fall)*15),size=row.size*fade;
  object.scale.set(size,size,1);
}
