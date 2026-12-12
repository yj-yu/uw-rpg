// Procedural Quad brick relief, not measured joint depths or source photo pixels.
// Repeat wrapping and anisotropy directly follow authorized KAIST world.js
// (blob 2b63a75dbffd15c2d2af0101f857a861bf1af4d7), also used by SNU
// textures.js (blob 92d0a248717248a8267ed92c13c4f032dbdd2d0a).
// Share the existing UW brick lattice with the color map; keep relief linear.
import {quadGroundNoise} from './lawn-tint.mjs';

// The previous Mapillary review identified herringbone at a Quad entrance
// (https://www.mapillary.com/app/?pKey=1079987714301524; review in PR #276).
// Use a representative 2:1 orthogonal herringbone tile on the existing Quad
// overlay. Exact site-wide pattern, scale and bearing are not surveyed.
// No photo pixels, geometry, coordinates or collision changes.
const mod=(v,n)=>((v%n)+n)%n;
function brickCell(x,y){
  const i=Math.floor(x/8),j=Math.floor(y/8),d=mod(i-j,4);
  const horizontal=d<2;
  const a=i-(d===1?1:0),b=j-(d===2?1:0);
  return {a,b,w:horizontal?16:8,h:horizontal?8:16};
}
export function brickJointDistance(x,y){
  const {a,b,w,h}=brickCell(x,y);
  const u=x-a*8,v=y-b*8;
  return Math.min(u,w-u,v,h-v);
}
export function brickMortarAt(x,y) {
  return brickJointDistance(x,y)===0;
}

export function brickReliefPixels(size=128) {
  if (!Number.isInteger(size) || size < 32 || size % 32) throw new RangeError('Brick tile must repeat in 32-pixel periods');
  const pixels = new Uint8Array(size * size * 4);
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const distance=brickJointDistance(x,y);
    // Reuse the SNU-derived lawn noise field for two scales of subtle
    // fired-clay grain. Wrap its lattice at the tile edge; retain the exact
    // existing joint and bevel levels. This is an artistic estimate, not
    // measured brick roughness or a new displacement surface.
    const grain=distance>1 ? Math.round(10*(quadGroundNoise(x/2,y/2,size/2)-.5)
      +6*(quadGroundNoise(x/8,y/8,size/8)-.5)) : 0;
    const level=brickMortarAt(x,y)?48:distance===1?156:210+grain;
    pixels.set([level,level,level,255],4*(y*size+x));
  }
  return pixels;
}

// Use the same Three.js r160 packed red bump / green roughness convention
// as bark-detail.mjs. Mortar is matte; the exposed clay has subtle variation.
// These are artistic roughness values, not measured Seattle material data.
export function brickSurfacePixels(size=128) {
  const pixels=brickReliefPixels(size);
  for(let i=0;i<pixels.length;i+=4) {
    const h=pixels[i];
    if(h===48) {
      // Reuse the SNU-derived periodic noise for fine aggregate in the
      // recessed mortar. The joint mask and its nominal depth stay intact;
      // only the live bump/roughness texture gets this restrained variation.
      // Clay, bevels, albedo, UVs, DEM and collision are not changed.
      const x=(i/4)%size,y=Math.floor(i/(4*size));
      const grain=quadGroundNoise(x/2+3.7,y/2+8.1,size/2);
      pixels[i]=pixels[i+2]=48+Math.round(8*(grain-.5));
      pixels[i+1]=255-Math.round(6*grain);
    } else pixels[i+1]=h===156?244:Math.round(226-(h-210)*.75);
  }
  return pixels;
}

export function brickReliefTexture(T) {
  const size=128;
  const texture=new T.DataTexture(brickSurfacePixels(size),size,size);
  texture.colorSpace=T.NoColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.anisotropy=4;
  texture.needsUpdate=true;
  return texture;
}

// Dense stable slots for the existing color-map table: one per domino,
// including horizontal and vertical bricks that cross either tile seam.
export function brickTintIndex(x,y,size=128) {
  const {a,b}=brickCell(x,y),n=size/8;
  const row=mod(b,n),relative=mod(a-b,n);
  return row*(n/2)+Math.floor(relative/4)*2+(relative%4===3?1:0);
}

// Mortar is a continuous material, not part of an individual fired brick.
// Reuse the authorized SNU noise already adapted in lawn-tint.mjs.
// Preserve the existing seeded per-pixel jitter and every clay-face tint.
// The joint color variation is an artistic estimate, not surveyed imagery.
export function brickColorTint(x,y,size,bricks,jitter) {
  if (brickMortarAt(x,y)) {
    const grain=quadGroundNoise(x/4,y/4,size/4);
    return (grain-.5)*8+jitter*.5;
  }
  return bricks[brickTintIndex(x,y,size)]+jitter;
}
