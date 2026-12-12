// Original procedural relief for the mapped Quad Yoshino grove only.
// UW Tree Tour: https://sites.google.com/uw.edu/schoolofenvironmentalandforest/brockman-memorial-tree-tour/yoshino-cherry
// Red Butte Garden: https://redbuttegarden.org/plants/species/76/
// Texture setup and seeded random source reuse the live Quad helpers.
// TubeGeometry U follows the stem; V wraps around it. Lenticels run along V.
export function barkReliefPixels(random, size = 128) {
  const pixels = new Uint8Array(size * size * 4);
  // Correlate only the fine bark background along the circumferential V
  // axis, following Yoshino's horizontal striation. The existing lenticel
  // pits are applied afterwards, so their dark cores stay sharp. Wrap the
  // filter at both ends of V, just like the existing SNU repeating sampler.
  // Preserve one seeded random draw per texel and the original value range.
  const grain = new Uint8Array(size * size);
  for (let i = 0; i < grain.length; i++) grain[i] = 124 + Math.round(random() * 12);
  for (let v = 0; v < size; v++) for (let u = 0; u < size; u++) {
    const i = v * size + u;
    const h = Math.round((grain[((v + size - 1) % size) * size + u] +
      2 * grain[i] + grain[((v + 1) % size) * size + u]) / 4);
    pixels.set([h,h,h,255], 4*i);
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

// The UW tree tour describes old Quad Yoshinos as dark and gnarled, in
// contrast with the smooth bark of younger specimens. Add restrained
// longitudinal furrows beneath the existing horizontal lenticels. This is
// an original procedural visual estimate, not a measured bark scan.
// Integer harmonics use the same periodic convention as turf-detail.mjs:
// the bark tile repeats in both directions without a discontinuity.
export function barkFurrow(u,v,size=128) {
  const a=2*Math.PI*u/size, b=2*Math.PI*v/size;
  const ridge=(1+Math.cos(7*b+.75*Math.sin(2*a)+.55*Math.sin(a+3*b)))/2;
  const broad=(1+Math.cos(3*b-2*a+.4*Math.sin(2*b)))/2;
  return 10*ridge*ridge*ridge+4*broad;
}
export function barkMacroRelief(relief,size=128) {
  const out=relief.slice();
  for(let v=0;v<size;v++)for(let u=0;u<size;u++){
    const i=4*(v*size+u),h=relief[i];
    // Protect deep lenticel cores and gradually blend into surrounding bark.
    const strength=Math.max(0,Math.min(1,(h-100)/28));
    const level=h-Math.round(strength*barkFurrow(u,v,size));
    out[i]=out[i+1]=out[i+2]=level;
  }
  return out;
}

// Reuse the exact relief field as the albedo mask so the dark lenticels
// remain visible when bump lighting is weak. This is an original procedural
// tint, not sampled photograph color. Neutral sRGB multipliers preserve the
// authored bark hue and existing per-instance colors.
export function barkColorPixels(relief) {
  const pixels = new Uint8Array(relief.length);
  for (let i = 0; i < relief.length; i += 4) {
    const value = Math.round(255 - Math.max(0, 136 - relief[i]) * .82);
    pixels.set([value,value,value,255], i);
  }
  return pixels;
}

// Three.js r160 reads bump height from red and roughness from green.
// Keep the existing relief in red; pack a restrained, original roughness
// estimate into green rather than allocating another texture. Exposed bark
// ridges are slightly less matte than deep cracks. The range is artistic,
// not a measured Yoshino reflectance or wetness scan. KAIST campus-planting
// uses the same standard material (roughness 1); keep that as the base.
export function barkSurfacePixels(relief) {
  const pixels = relief.slice();
  for (let i = 0; i < pixels.length; i += 4) {
    const exposed = Math.max(0, Math.min(1, (relief[i] - 100) / 36));
    pixels[i + 1] = 255 - Math.round(23 * exposed);
  }
  return pixels;
}

export function applyQuadBarkDetail(T, group, diffuseTexture, randomSource) {
  const wood = group.children.find(child => child.name === 'Yoshino cherry trunks, roots and branches');
  if (!wood?.material || wood.material.bumpMap || !wood.geometry?.attributes?.uv) return false;
  const size = 128;
  const relief = barkMacroRelief(barkReliefPixels(randomSource(40491), size), size);
  const texture = diffuseTexture(T, size, barkSurfacePixels(relief));
  texture.colorSpace = T.NoColorSpace;
  texture.anisotropy = 4;
  wood.material.bumpMap = texture;
  wood.material.bumpScale = .012;
  // Keep any authored roughness map. Otherwise the two samplers share one
  // linear data texture, with unchanged bump heights and no extra upload.
  if (!wood.material.roughnessMap) wood.material.roughnessMap = texture;
  // Do not replace an authored albedo map if one is added later.
  if (!wood.material.map) {
    const albedo = diffuseTexture(T, size, barkColorPixels(relief));
    albedo.colorSpace = T.SRGBColorSpace;
    albedo.anisotropy = 4;
    wood.material.map = albedo;
  }
  wood.material.needsUpdate = true;
  return true;
}
