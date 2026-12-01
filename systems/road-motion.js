// Adapted from KAIST RPG player.js (blob e07b1a9a43441627b059b17a7b9cebdbd43bf92d)
// and vehicles.js (blob 99dafefe20460c7aabde114fa58ea81396c28a6f),
// yj-yu/kaist-rpg, maintainer-authorized reuse. UW coordinates in metres,
// +x east, +z south. No upstream geography, saves or endpoints.

// Walk in bounded substeps and slide along an obstruction instead of freezing.
export function walkOnGround(x,z,dx,dz,blocked,radius=.4){
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.25));
 for(let i=0;i<n;i++){
  const nx=x+dx/n,nz=z+dz/n;
  if(!blocked(nx,nz,radius)){x=nx;z=nz;}
  else if(nx!==x&&!blocked(nx,z,radius))x=nx;
  else if(nz!==z&&!blocked(x,nz,radius))z=nz;
 }
 return {x,z};
}

// KAIST's nine-point vehicle footprint, adapted to UW's -Z vehicle nose.
export function vehiclePoseClear(x,z,yaw,spec,blocked,height=()=>0,previousHeight=height(x,z)){
 const w=spec.width*.49,l=spec.length*.49,c=Math.cos(yaw),s=Math.sin(yaw);
 for(const along of [-l,0,l])for(const side of [-w,0,w]){
  if(blocked(x+side*c+along*s,z-side*s+along*c,.12))return false;
 }
 return Math.abs(height(x,z)-previousHeight)<.67;
}

// Preserve requested orbit distance, but lift the actual camera above terrain.
// This deliberately does not claim wall occlusion; building raycasts are separate.
export function cameraGroundY(x,z,desiredY,height){
 return Math.max(desiredY,height(x,z)+1.2);
}
