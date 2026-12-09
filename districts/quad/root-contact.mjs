// Adapt the 16-direction ground-contact sampling in the existing Quad grove
// candidate (PR #163, 776116ec9d9d52cb39fb89ad7ce76b8d5cd9f192,
// quadTrunkBase/quadRootSegments). Use the live legacy branch radius instead.
// No tree coordinate, heightfield, collision or random seed is changed.
export function buriedBranchStart(height,x,z,radius){
 if(![x,z,radius].every(Number.isFinite)||radius<=0)return NaN;
 const center=height(x,z);
 if(!Number.isFinite(center))return NaN;
 // branchShape tapers from 1.06 times its nominal radius. Its rotated
 // endpoint ring can extend vertically as well as horizontally.
 const cap=radius*1.06;
 let low=center;
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8,y=height(x+Math.cos(a)*cap,z+Math.sin(a)*cap);
  if(!Number.isFinite(y))return NaN;
  low=Math.min(low,y);
 }
 return low-cap-.02;
}
