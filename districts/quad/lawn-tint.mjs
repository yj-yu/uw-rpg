// SNU textures.js (yj-yu/gwanak-rpg, blob 92d0a248717248a8267ed92c13c4f032dbdd2d0a).
// Maintainer-authorized port of gdH/gdN and the ground macro-noise brightness terms.
// The JS adapter samples the same field in Seattle world metres at existing DEM vertices.
// Base brightness, clamping and reduced dry-grass strength are visual estimates, not measured color.
function fract(x){return x-Math.floor(x);}

function mix(a,b,t){return a+(b-a)*t;}

function hash(x,z){
  x=fract(x*123.34);z=fract(z*456.21);
  const d=x*(x+45.32)+z*(z+45.32);
  return fract((x+d)*(z+d));
}

// Optional wrapping adapts the existing SNU noise lattice to a repeating texture.
// No period is supplied by the existing world-space lawn tint calls.
export function quadGroundNoise(x,z,period){
  const i=Math.floor(x),j=Math.floor(z);
  let u=fract(x),v=fract(z);
  u=u*u*(3-2*u);v=v*v*(3-2*v);
  const wrap=k=>period===undefined?k:((k%period)+period)%period;
  return mix(mix(hash(wrap(i),wrap(j)),hash(wrap(i+1),wrap(j)),u),
    mix(hash(wrap(i),wrap(j+1)),hash(wrap(i+1),wrap(j+1)),u),v);
}

function smoothstep(a,b,x){
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
}

export function quadLawnTint(x,z){
  const n1=quadGroundNoise(x/23,z/23);
  const n2=quadGroundNoise(x/61+7.3,z/61+7.3);
  const n3=quadGroundNoise(x/4.2+1.9,z/4.2+1.9);
  const brightness=.92*(.88+.24*n2)*(.94+.12*n3);
  const dry=.18*smoothstep(.55,.85,n1*.6+n2*.4);
  return [Math.min(1,brightness*(1+.10*dry)),Math.min(1,brightness),Math.min(1,brightness*(1-.28*dry))];
}
