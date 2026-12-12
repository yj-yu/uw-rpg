// Original UW adaptation: keep cutout blossom coverage stable across mip levels.
// Base alpha and all nonzero-alpha RGB are unchanged. RGB is averaged using alpha as a weight so
// transparent texels do not tint the visible edges of the cards.
// DataTexture is sRGB: filter radiance in linear light before encoding each mip.
const SRGB_TO_LINEAR = Float64Array.from({length:256},(_,i)=>{
  const c=i/255;
  return c<=.04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
});
function encodeSRGB(c){
  const s=c<=.0031308 ? c*12.92 : 1.055*c**(1/2.4)-.055;
  return Math.round(Math.max(0,Math.min(1,s))*255);
}
export const BLOSSOM_ALPHA_TEST = .23;

function padClearTexels(pixels, sums, n) {
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y*n+x)*4;
    if (sums[i+3] !== 0) continue;
    let alpha=0, red=0, green=0, blue=0;
    for (let dy=-1; dy<=1; dy++) for (let dx=-1; dx<=1; dx++) {
      const xx=x+dx, yy=y+dy;
      if (xx<0 || xx>=n || yy<0 || yy>=n) continue;
      const j=(yy*n+xx)*4;
      alpha+=sums[j+3]; red+=sums[j];
      green+=sums[j+1]; blue+=sums[j+2];
    }
    // A trilinear sample can mix a coarse covered texel with a fine clear
    // texel two pixels from the nearest source. Keep the immediate-neighbor
    // color when present; otherwise extend the original premultiplied sums
    // by one more ring. This is a bounded local dilation, not a recursive
    // fill, and does not alter any source alpha or visible RGB.
    if (alpha===0) {
      for (let dy=-2; dy<=2; dy++) for (let dx=-2; dx<=2; dx++) {
        if (Math.max(Math.abs(dx),Math.abs(dy))!==2) continue;
        const xx=x+dx, yy=y+dy;
        if (xx<0 || xx>=n || yy<0 || yy>=n) continue;
        const j=(yy*n+xx)*4;
        alpha+=sums[j+3]; red+=sums[j];
        green+=sums[j+1]; blue+=sums[j+2];
      }
    }
    if (alpha>0) {
      pixels[i]=encodeSRGB(red/alpha);
      pixels[i+1]=encodeSRGB(green/alpha);
      pixels[i+2]=encodeSRGB(blue/alpha);
    }
  }
}

export function blossomMipmaps(data, size) {
  if (!Number.isInteger(size) || size < 1 || (size & (size - 1)) ||
      data.length !== size * size * 4) throw new RangeError('Expected square power-of-two RGBA texture');
  const threshold = Math.ceil(BLOSSOM_ALPHA_TEST * 255);
  let covered = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] >= threshold) covered++;
  const coverage = covered / (size * size);
  // Carry unquantized linear RGB × alpha and alpha sums between levels.
  // Only the uploaded bytes are rounded, never the next filter's input.
  let sums = new Float64Array(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i+3];
    for (let c = 0; c < 3; c++) sums[i+c] = SRGB_TO_LINEAR[data[i+c]]*a;
    sums[i+3] = a;
  }
  // Apply the existing linear-light edge extension at the full-resolution
  // uploaded level as well: near-view bilinear sampling otherwise mixes the
  // flower edge with the arbitrary clear background RGB. Three r160 uploads
  // explicit DataTexture mipmaps including level zero (SNU three.min.js,
  // blob 0c2f4ba351000d47f413873d8bb9c1a2f18cb37a, MIT). Keep the caller's
  // source image, alpha, and visible RGB unchanged; never feed this padding
  // into the next filter or modify mapped tree geometry.
  const base = data.slice();
  padClearTexels(base, sums, size);
  const levels = [{data:base, width:size, height:size}];
  let raw = data;
  for (let n = size / 2; n >= 1; n /= 2) {
    const next = new Uint8Array(n * n * 4), stride = n * 2;
    const nextSums = new Float64Array(next.length);
    const samples = (size / n) ** 2;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const j = (y * stride * 2 + x * 2) * 4, i = (y * n + x) * 4;
      const offsets = [j, j+4, j+stride*4, j+stride*4+4];
      for (const k of offsets) for (let c = 0; c < 4; c++) nextSums[i+c] += sums[k+c];
      const alpha = nextSums[i+3];
      for (let c = 0; c < 3; c++) next[i+c] = alpha ? encodeSRGB(nextSums[i+c]/alpha) : raw[j+c];
      next[i+3] = Math.round(alpha/samples);
    }
    // Hardware bilinear/trilinear sampling mixes RGB even when a neighbour
    // has zero alpha. Extend adjacent blossom colour into fully clear mip
    // texels, using their original linear-light alpha weights. Keep alpha
    // mass, all covered RGB and the base texture unchanged. Use a second ring only where the first is empty, for the
    // fine side of trilinear sampling; do not propagate padding
    // into the next filter's premultiplied sums.
    padClearTexels(next, nextSums, n);
    sums = nextSums;
    raw = next; // Coverage correction is for upload only; never feed it into the filter.
    let mip = next;
    // At 4x4 and 2x2 only trim excess coverage, and never remove the last
    // visible texel. The live Yoshino cutout otherwise grows into a solid-
    // looking distant card at the next mip. Keep the 1x1 box-filtered fallback
    // unchanged so the final sample still represents the original alpha mass.
    // Reuse the existing coverage histogram; this is a CPU cutout estimate,
    // not a GPU/MSAA coverage measurement or new source imagery.
    if (n >= 2) {
      const histogram = new Uint32Array(256);
      for (let i = 3; i < next.length; i += 4) histogram[next[i]]++;
      const target = n <= 4 ? Math.max(1, coverage * n * n) : coverage * n * n;
      let count = 0, cutoff = threshold, bestError = Infinity;
      for (let k = 256; k >= 1; k--) {
        if (k < 256) count += histogram[k];
        // Coarse levels may only lower coverage, not boost sparse cards or
        // choose a cutoff that makes the remaining silhouette disappear.
        if (n <= 4 && (k < threshold || count === 0)) continue;
        const error = Math.abs(count-target);
        if (error < bestError || (error === bestError && Math.abs(k-threshold) < Math.abs(cutoff-threshold))) {
          cutoff = k; bestError = error;
        }
      }
      mip = next.slice();
      if (cutoff !== threshold) for (let i = 3; i < mip.length; i += 4) {
        const a = next[i];
        // Keep both endpoints and the selected cutout threshold. A global
        // multiplier crushes dense cores when lowering coverage, and clips
        // distinct high-alpha texels when boosting it. The original box
        // filter and coverage histogram remain unchanged.
        mip[i] = a < cutoff
          ? Math.floor(a * threshold / cutoff)
          : cutoff === 255 ? 255
          : threshold + Math.floor((a - cutoff) * (255 - threshold) / (255 - cutoff));
      }
    }
    levels.push({data:mip, width:n, height:n});
  }
  return levels;
}
