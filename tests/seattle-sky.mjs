import assert from 'node:assert/strict';
import * as T from 'three';
import {createSeattleSky,sunAt,clockParts} from '../systems/seattle-sky.js';

const scene=new T.Scene();
scene.fog=new T.Fog(0xffffff,250,1600);
const camera=new T.PerspectiveCamera(),sun=new T.DirectionalLight(),hemi=new T.HemisphereLight();
const now=new Date('2026-03-21T20:00:00Z');
const {uniforms:U,update,setOvercast}=createSeattleSky(T,scene,camera,sun,hemi,{now});
let count=0;
function close(actual,expected,label){
  assert(actual.toArray().every((v,i)=>Math.abs(v-expected.toArray()[i])<1e-8),label);
  count++;
}
function expected(ms,k){
  const {doy,hour}=clockParts(ms),deg=sunAt(doy,hour).el*180/Math.PI;
  const day=Math.max(0,Math.min(1,(deg+6)/12));
  // SNU donor uses the clear-light contribution, then blends storm grey.
  return sun.color.clone().multiplyScalar(.55*day+.04)
    .add(hemi.color.clone().multiplyScalar(.55))
    .lerp(new T.Color('#7f8a93').multiplyScalar(.4+.6*day),k*.7);
}
let ms=Date.UTC(2026,2,21,12);
for(const hours of [0,6,6]){
  update(hours*150);
  ms+=hours*3600000;
  setOvercast(false);
  const dry=U.uCloudLit.value.clone();
  close(dry,expected(ms,0),'clear cloud light');
  setOvercast(true);
  close(U.uCloudLit.value,expected(ms,.65),'overcast donor tint');
  close(U.uCloudDark.value,expected(ms,.65).multiplyScalar(.52),'storm shadow tint');
  assert(U.uCloudLit.value.toArray().every(Number.isFinite));count++;
  setOvercast(false);
  close(U.uCloudLit.value,dry,'clearing restores light without drift');
}
console.log('Seattle SNU weather cloud tint:',count,'checks passed');
