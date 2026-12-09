// UW-specific spatial culling for the KAIST ui.js minimap drawing pattern.
// Upstream KAIST ui.js blob f335c670fd261ffe4dcca399b08bbed33fe3adc4
// draws the complete road and footprint paths; retain those paths even when
// their vertices or centroid lie beyond the local UW minimap viewport.
export function mapBounds(points){
 if(!points.length)return null;
 let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
 for(const [x,z] of points){
  if(!Number.isFinite(x)||!Number.isFinite(z))return null;
  minX=Math.min(minX,x);minZ=Math.min(minZ,z);
  maxX=Math.max(maxX,x);maxZ=Math.max(maxZ,z);
 }
 return {minX,minZ,maxX,maxZ};
}
export function intersectsMap(bounds,x,z,halfX,halfZ){
 return !!bounds&&bounds.maxX>=x-halfX&&bounds.minX<=x+halfX&&
  bounds.maxZ>=z-halfZ&&bounds.minZ<=z+halfZ;
}
