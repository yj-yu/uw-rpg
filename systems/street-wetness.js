// Maintainer-authorized SNU roads.js (blob 10b3e55eac56fd62236f246efd866e08157995a1), lines 2196–2202.
// Donor wetTick increments per 400 ms converted to game frame seconds; applyWet color/roughness coefficients retained.
// Preserve UW dry material roughness; no donor environment map, coordinates, physics or live weather.
export function advanceWet(wet,rain,dt){
 const tgt=rain>0.05?Math.min(1,0.4+rain):0;
 const ticks=Math.max(0,dt)/0.4;
 return tgt>wet?Math.min(tgt,wet+0.04*ticks):Math.max(tgt,wet-0.004*ticks);
}
export function createStreetWetness(){
 let wet=0;
 const mats=[],registered=new WeakSet();
 // SNU roads.js applyWet (blob ce5e29e60d7a15d6de77cd424d7c3a20e5c37014)
 // shares its sidewalk material with BRICK. Use the same donor coefficients
 // for UW's separately batched mapped concrete, brick and paver surfaces.
 // UW's concrete expansion joints share the slab's response, preserving contrast.
 // These are artistic weather responses, not measured Seattle materials.
 const pavement=[.3,.45];
 const style={asphalt:[.38,.6],walk:pavement,concrete:pavement,brick:pavement,pavers:pavement,curb:pavement,joint:pavement,yellow:[.15,0],white:[.15,0]};
 function register(kind,material){
  if(!Object.hasOwn(style,kind)||registered.has(material))return;
  registered.add(material);
  const [dark,rough]=style[kind],base=material.color.clone(),dryRoughness=material.roughness;
  mats.push({kind,material,base,dryRoughness,dark,rough});
  apply(mats[mats.length-1]);
 }
 function apply({material,base,dryRoughness,dark,rough}){
  material.color.copy(base).multiplyScalar(1-dark*wet);
  material.roughness=dryRoughness-rough*wet;
 }
 function update(dt,rain){
  if(!Number.isFinite(dt)||dt<=0||!Number.isFinite(rain))return;
  const next=advanceWet(wet,rain,dt);
  if(next===wet)return;
  wet=next;for(const entry of mats)apply(entry);
 }
 function stats(){return {wet,materials:mats.map(({kind,material,base,dryRoughness})=>({kind,roughness:material.roughness,dryRoughness,color:material.color.toArray(),dryColor:base.toArray()}))};}
 return {register,update,stats};
}
