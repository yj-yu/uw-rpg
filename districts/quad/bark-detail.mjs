// Original procedural relief for the mapped Quad Yoshino grove only.
// UW Tree Tour: https://sites.google.com/uw.edu/schoolofenvironmentalandforest/brockman-memorial-tree-tour/yoshino-cherry
// Red Butte Garden: https://redbuttegarden.org/plants/species/76/
// Texture setup and seeded random source reuse the live Quad helpers.
// TubeGeometry U follows the stem; V wraps around it. Lenticels run along V.
export function barkReliefPixels(random, size = 128) {
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    const h = 124 + Math.round(random() * 12);
    pixels.set([h,h,h,255], i);
  }
  for (let n = 0; n < 112; n++) {
    const u = Math.floor(random() * size), v = Math.floor(random() * size);
    const across = 1 + Math.floor(random() * 2), around = 4 + Math.floor(random() * 8);
    for (let du = -across; du <= across; du++) {
      for (let dv = -around; dv <= around; dv++) {
        const d = Math.hypot(du / across, dv / around);
        if (d >= 1) continue;
        const i = 4 * (((v + dv + size) % size) * size + (u + du + size) % size);
        const h = Math.min(pixels[i], Math.round(128 - 52 * (1 - d)));
        pixels.set([h,h,h,255], i);
      }
    }
  }
  return pixels;
}

export function applyQuadBarkDetail(T, group, diffuseTexture, randomSource) {
  const wood = group.children.find(child => child.name === 'Yoshino cherry trunks, roots and branches');
  if (!wood?.material || wood.material.bumpMap || !wood.geometry?.attributes?.uv) return false;
  const size = 128;
  const texture = diffuseTexture(T, size, barkReliefPixels(randomSource(40491), size));
  texture.colorSpace = T.NoColorSpace;
  texture.anisotropy = 4;
  wood.material.bumpMap = texture;
  wood.material.bumpScale = .012;
  wood.material.needsUpdate = true;
  return true;
}
