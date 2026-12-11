// Procedural Quad brick relief, not measured joint depths or source photo pixels.
// Repeat wrapping and anisotropy directly follow authorized KAIST world.js
// (blob 2b63a75dbffd15c2d2af0101f857a861bf1af4d7), also used by SNU
// textures.js (blob 92d0a248717248a8267ed92c13c4f032dbdd2d0a).
// Share the existing UW brick lattice with the color map; keep relief linear.
import {quadGroundNoise} from './lawn-tint.mjs';

export function brickMortarAt(x,y) {
  return (x + ((y >> 3) % 2) * 8) % 16 === 0 || y % 8 === 0;
}

export function brickReliefPixels(size=128) {
  if (!Number.isInteger(size) || size < 16 || size % 16) throw new RangeError('Brick tile must repeat in 16-pixel periods');
  const pixels = new Uint8Array(size * size * 4);
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const jointX=(x+((y>>3)%2)*8)%16, jointY=y%8;
    const distance=Math.min(jointX,16-jointX,jointY,8-jointY);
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

export function brickReliefTexture(T) {
  const size=128;
  const texture=new T.DataTexture(brickReliefPixels(size),size,size);
  texture.colorSpace=T.NoColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.anisotropy=4;
  texture.needsUpdate=true;
  return texture;
}

// Each brick owns one tint index, including bricks spanning the repeat seam.
// The old 96-element table aliased the last four rows onto the first four.
export function brickTintIndex(x,y,size=128) {
  const row=Math.floor(((y%size)+size)%size/8);
  const column=Math.floor((((x+(row%2)*8)%size)+size)%size/16);
  return row*(size/16)+column;
}
