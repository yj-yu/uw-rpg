import assert from 'node:assert/strict';
import * as T from 'three';
import {createSeattleSky,sunAt,clockParts,moonAt} from '../systems/seattle-sky.js';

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
    .lerp(new T.Color('#2b3346'),1-Math.max(0,Math.min(1,(deg+10)/8)))
    .lerp(new T.Color('#7f8a93').multiplyScalar(.4+.6*day),k*.7);
}
let ms=Date.UTC(2026,2,21,12);
for(const hours of [0,6,6]){
  update(hours*150);
  ms+=hours*3600000;
  setOvercast(false);
  const dry=U.uCloudLit.value.clone();
  close(dry,expected(ms,0),'clear cloud light');
  close(U.uCloudDark.value,dry.clone().multiplyScalar(.55).lerp(U.top.value,.2),'clear shadow blends toward zenith');
  if(clockParts(ms).hour===0)close(dry,new T.Color('#2b3346'),'midnight cloud palette');
  setOvercast(true);
  close(U.uCloudLit.value,expected(ms,.65),'overcast donor tint');
  close(U.uCloudDark.value,expected(ms,.65).multiplyScalar(.55).lerp(U.top.value,.2),'storm shadow tint');
  assert(U.uCloudLit.value.toArray().every(Number.isFinite));count++;
  setOvercast(false);
  close(U.uCloudLit.value,dry,'clearing restores light without drift');
}
console.log('Seattle SNU cloud night and weather tint:',count,'checks passed');

// The SNU octave tiers must survive weather updates; high reaches the cirrus branch.
for(const [quality,octaves] of [['ultralow',1],['low',2],['mid',3],['high',4],['invalid',3]]){
  const s=createSeattleSky(T,new T.Scene(),new T.PerspectiveCamera(),new T.DirectionalLight(),new T.HemisphereLight(),{review:true,quality});
  assert.equal(s.uniforms.uOct.value,octaves,quality+' cloud quality');
  s.setOvercast(true);s.update(5);
  assert.equal(s.uniforms.uOct.value,octaves,quality+' survives weather and review updates');
}
console.log('SNU sky quality:',10,'checks passed');

 // SNU bounced daylight and directional moonlight use Seattle solar/lunar positions.
{
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(),light=new T.DirectionalLight(),ambient=new T.HemisphereLight();
 const sky=createSeattleSky(T,scene,cam,light,ambient,{now});
 const start=Date.UTC(2026,2,21,12);
 const noon=sunAt(clockParts(start).doy,12),degrees=noon.el*180/Math.PI;
 assert(degrees>32&&degrees<70,'noon fixture falls between known color keys');
 const ground=new T.Color('#828968').lerp(new T.Color('#848b6a'),(degrees-32)/38);
 for(const wet of [false,true]){
   sky.setOvercast(wet);
   const bounce=light.color.clone().multiplyScalar(light.intensity*noon.y*.14/Math.max(.3,ambient.intensity));
   bounce.r*=.95;bounce.b*=.85;
   close(ambient.groundColor,ground.clone().add(bounce),'sunlight reflected from ground');
 }
 sky.setOvercast(false);
 let visible=0,hidden=0,checked=0;
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
 for(let hour=1;hour<=72;hour++){
   sky.update(150);
   const ms=start+hour*3600000,{doy,hour:h}=clockParts(ms),s=sunAt(doy,h),m=moonAt(ms);
   const deg=s.el*180/Math.PI,md=m.el*180/Math.PI;
   if(deg>=-9)continue;
   const phase=Math.max(0,Math.min(1,(1-(s.x*m.x+s.y*m.y+s.z*m.z))/2));
   const intensity=.35*smooth(-1,8,md)*phase;
   for(const wet of [false,true]){
     sky.setOvercast(wet);
     assert(Math.abs(light.intensity-intensity*(1-(wet?.65:0)*.8))<1e-9,'moon intensity, phase and weather attenuation');checked++;
     assert(Math.abs(sky.uniforms.uMoonPhase.value-phase)<1e-9,'live lunar phase');checked++;
     assert(Math.abs(sky.uniforms.uMoonHalo.value-(1-(wet?.65:0))*smooth(-1,8,md))<1e-9,'halo fades with altitude and weather independently of stars');checked++;
     if(md>-1){
       close(light.color,new T.Color('#a9bdf5'),'moon tint');
       close(light.position,new T.Vector3(m.x,Math.max(m.y,.08),m.z).normalize().multiplyScalar(400),'Seattle moon direction');
       visible++;
     }else{hidden++;}
   }
   sky.setOvercast(false);
 }
 assert(visible>0&&hidden>0,'fixture covers risen and set moon');
 console.log('SNU directional moonlight: '+checked+' intensity checks, '+visible+' visible and '+hidden+' hidden cases');
}

 // SNU separates the sun disk fade and star/moon night factor from ambient daylight.
{
 const cam=new T.PerspectiveCamera(),light=new T.DirectionalLight(),ambient=new T.HemisphereLight();
 const sky=createSeattleSky(T,new T.Scene(),cam,light,ambient,{now});
 const start=Date.UTC(2026,2,21,12);
 let twilight=0,daylight=0,night=0,checks=0;
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
 for(let min=0;min<1440;min++){
   if(min)sky.update(2.5);
   const ms=start+min*60000,{doy,hour}=clockParts(ms),s=sunAt(doy,hour),deg=s.el*180/Math.PI;
   if(deg>5||deg<-12)continue;
   const m=moonAt(ms),n=1-Math.max(0,Math.min(1,(deg+10)/8));
   const phase=Math.max(0,Math.min(1,(1-(s.x*m.x+s.y*m.y+s.z*m.z))/2));
   for(const wet of [false,true]){
     const k=wet?.65:0;sky.setOvercast(wet);
     const u=sky.uniforms;
     assert(Math.abs(u.uNight.value-n*(1-k)*(1-.6*Math.max(0,m.y)*phase))<1e-9,'phase-aware star twilight factor');checks++;
     assert.equal(u.uTwilightNight.value,n,'solar twilight independent of stars, moon and weather');checks++;
     assert(Math.abs(u.uMoonHalo.value-n*(1-k)*smooth(-1,8,m.el*180/Math.PI))<1e-9,'independent horizon-faded lunar halo');checks++;
     close(u.uMoonCol.value,new T.Color('#dfe6ff').multiplyScalar(.9*(1-k)*(.25+.75*n)),'moon twilight tint');checks++;
     if(deg>=-3.5){
       close(u.sunCol.value,light.color.clone().multiplyScalar(smooth(-2,1,deg)*(1-k*.95)*1.2),'solar disk fade');checks++;
       if(deg>-2&&deg<1)twilight++;
       if(deg>=1)daylight++;
     }else{
       close(u.sunCol.value,new T.Color(0),'hidden solar disk at night');checks++;night++;
     }
   }
 }
 assert(twilight>0&&daylight>0&&night>0,'covers visible, fading, and hidden sun');
 console.log('SNU twilight:',checks,'checks passed');
}

 // SNU's directional-light floor is separate from the physical sky direction.
 // Color backgrounds track the horizon even when a scene has no fog.
{
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(),light=new T.DirectionalLight(),ambient=new T.HemisphereLight();
 const bg=new T.Color(0xff00ff);scene.background=bg;scene.fog=new T.Fog(0xffffff,250,1600);
 const sky=createSeattleSky(T,scene,cam,light,ambient,{now});
 const start=Date.UTC(2026,2,21,12);
 let checked=0,low=0,high=0;
 for(let min=0;min<1440;min+=5){
   if(min)sky.update(12.5);
   const ms=start+min*60000,{doy,hour}=clockParts(ms),s=sunAt(doy,hour),m=moonAt(ms);
   for(const wet of [false,true]){
     sky.setOvercast(wet);
     assert.equal(scene.background,bg,'preserve background object');
     close(bg,sky.uniforms.hor.value,'background tracks horizon');
     close(scene.fog.color,bg,'fog and background agree');checked+=3;
     close(sky.uniforms.sunDir.value,new T.Vector3(s.x,s.y,s.z),'physical solar direction unchanged');checked++;
     if(s.el*180/Math.PI>=-3.5||m.el*180/Math.PI<=-1){
       close(light.position,new T.Vector3(s.x,Math.max(s.y,.05),s.z).normalize().multiplyScalar(400),'donor directional floor');checked++;
       if(s.y<.05)low++;else high++;
     }
   }
 }
 assert(low>0&&high>0,'covers clamped and unclamped sun');
 scene.fog=null;sky.setOvercast(false);close(bg,sky.uniforms.hor.value,'background without fog');
 const texture=new T.Texture();scene.background=texture;sky.setOvercast(true);assert.equal(scene.background,texture,'texture preserved');
 scene.background=null;sky.setOvercast(false);assert.equal(scene.background,null,'null background preserved');
 console.log('SNU horizon and directional floor:',checked+4,'checks passed');
}

 // SNU artistic urban horizon glow: clear and rainy nights, twilight, and daylight.
{
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(),light=new T.DirectionalLight(),ambient=new T.HemisphereLight();
 scene.background=new T.Color();scene.fog=new T.Fog(0xffffff,250,1600);
 const sky=createSeattleSky(T,scene,cam,light,ambient,{now});
 const start=Date.UTC(2026,2,21,12);
 const keys=[[-18,'#15203b','#18233e'],[-9,'#24325c','#3b3356'],[-3.5,'#596090','#de7e5c'],[.5,'#b598a8','#ff9452'],[5,'#cbbec0','#ffb87a'],[14,'#b4cce6','#f4dec2'],[32,'#a4c4e6','#e2ebf2'],[70,'#a0c2e6','#e4ecf4']];
 const clamp=x=>Math.max(0,Math.min(1,x));
 let checked=0,night=0,twilight=0,day=0;
 for(let min=0;min<1440;min+=5){
   if(min)sky.update(12.5);
   const {doy,hour}=clockParts(start+min*60000),deg=sunAt(doy,hour).el*180/Math.PI;
   let hi=keys.findIndex(row=>row[0]>=deg);if(hi<0)hi=keys.length-1;
   const lo=Math.max(0,hi-1),a=keys[lo],b=keys[hi],f=lo===hi?0:clamp((deg-a[0])/(b[0]-a[0]));
   const n=1-clamp((deg+10)/8);
   if(n===1)night++;else if(n===0)day++;else twilight++;
   for(const wet of [false,true]){
     sky.setOvercast(wet);
     const grey=new T.Color('#1e2329').lerp(new T.Color('#7f8a93'),clamp((deg+6)/12));
     const glow=new T.Color('#2a2530');
     const hor=new T.Color(a[1]).lerp(new T.Color(b[1]),f).lerp(glow,n*.35).lerp(grey,wet?.65*.85:0);
     const haze=new T.Color(a[2]).lerp(new T.Color(b[2]),f).lerp(glow,n*.35).lerp(grey,wet?.65*.9:0);
     close(sky.uniforms.hor.value,hor,'SNU urban night horizon');
     close(sky.uniforms.uSunHaze.value,haze,'SNU urban night haze');
     close(scene.background,hor,'night background continuity');
     close(scene.fog.color,hor,'night fog continuity');checked+=4;
   }
 }
 assert(night>0&&twilight>0&&day>0,'fixture includes night, twilight and day');
 console.log('SNU artistic urban glow:',checked,'checks passed');
}

import {bindWaterSky} from '../systems/terrain.js';

 // Water reflection is a visual-only adaptation of SNU patchWater.
{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),sun=new T.DirectionalLight(),hemi=new T.HemisphereLight();
 const sky=createSeattleSky(T,scene,camera,sun,hemi,{now});
 const material=new T.MeshStandardMaterial({color:0x396c80,roughness:.32,metalness:.08});
 const original=material.customProgramCacheKey();let called=0;
 material.onBeforeCompile=()=>{called++};
 const priorKey=material.customProgramCacheKey();
 assert.equal(bindWaterSky(material,sky.uniforms),true);
 assert.notEqual(material.customProgramCacheKey(),priorKey);
 assert.notEqual(material.customProgramCacheKey(),original);
 const shader={uniforms:{},fragmentShader:T.ShaderLib.standard.fragmentShader};
 material.onBeforeCompile(shader);
 assert.equal(called,1);
 assert(shader.fragmentShader.includes('isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition)'));
 assert(shader.fragmentShader.includes('inverseTransformDirection(reflect(-uwView, normal), viewMatrix)'));
 assert(shader.fragmentShader.includes('dot(uwView, normal)'));
 assert(shader.fragmentShader.includes('clamp(uwR.y, 0.0, 1.0)'));
 assert(shader.fragmentShader.includes('clamp(dot(uwR, uwWaterSun), 0.0, 1.0)'));
 assert(shader.fragmentShader.includes('outgoingLight = mix(outgoingLight, uwSkyR, 0.08 + 0.52 * uwF)'));
 assert.equal(shader.fragmentShader.split('#include <opaque_fragment>').length,2);
 assert.equal(shader.uniforms.uwWaterTop,sky.uniforms.top);
 assert.equal(shader.uniforms.uwWaterHor,sky.uniforms.hor);
 assert.equal(shader.uniforms.uwWaterSun,sky.uniforms.sunDir);
 assert.equal(shader.uniforms.uwWaterHaze,sky.uniforms.uSunHaze);
 assert.equal(shader.uniforms.uwWaterScat,sky.uniforms.uScat);
 assert.equal(shader.uniforms.uwWaterTwilight,sky.uniforms.uTwilightNight);
 // Reflection shares the existing SNU sky gradient, including its solar
 // twilight horizon band; cloud/star attenuation must not drive this band.
 for(const expression of ['pow(uwS, 4.5)','pow(uwRy, 0.46)','1.0 - uwWaterTwilight * 0.75','pow(uwS, 14.0)','if (uwR.y < 0.0)'])
   assert(shader.fragmentShader.includes(expression),expression);
 assert(material.customProgramCacheKey().endsWith('|uw-snu-water-sky-v3'));
 sky.update(12*150);
 assert.equal(shader.uniforms.uwWaterTwilight.value,1);
 sky.setOvercast(true);
 assert.equal(shader.uniforms.uwWaterTwilight.value,1);
 assert(sky.uniforms.uNight.value<.55);
 sky.setOvercast(false);
 assert.equal(shader.uniforms.uwWaterTwilight.value,1);
 sky.update(12*150);
 assert.equal(shader.uniforms.uwWaterTwilight.value,0);
 assert.equal(bindWaterSky(material,{...sky.uniforms,uTwilightNight:{value:0}}),false);
 assert.equal(bindWaterSky(new T.MeshStandardMaterial(),{...sky.uniforms,uTwilightNight:null}),false);
 const before=shader.uniforms.uwWaterHor.value.clone();
 sky.setOvercast(true);
 assert(!shader.uniforms.uwWaterHor.value.equals(before),'shared uniforms update without recompilation');
 // Replacing a property on the caller's map must not silently retarget an
 // already bound material when Three recompiles it.
 const mutable={...sky.uniforms},pinned=new T.MeshStandardMaterial();
 const twilight=mutable.uTwilightNight;
 assert.equal(bindWaterSky(pinned,mutable),true);
 mutable.uTwilightNight={value:0};
 assert.equal(bindWaterSky(pinned,mutable),false);
 const recompiled={uniforms:{},fragmentShader:T.ShaderLib.standard.fragmentShader};
 pinned.onBeforeCompile(recompiled);
 assert.equal(recompiled.uniforms.uwWaterTwilight,twilight);
 assert.equal(bindWaterSky(pinned,sky.uniforms),true);
 pinned.dispose();
 const plain=new T.MeshStandardMaterial(),key=plain.customProgramCacheKey();
 assert.equal(bindWaterSky(plain,null),false);
 assert.equal(plain.customProgramCacheKey(),key);
 const unsupported={uniforms:{},fragmentShader:'void main() {}'};
 material.onBeforeCompile(unsupported);
 assert.equal(unsupported.fragmentShader,'void main() {}');
 assert.deepEqual(unsupported.uniforms,{});
 // The shared material must not receive nested copies of the same GLSL hook.
 const hook=material.onBeforeCompile,cacheKey=material.customProgramCacheKey(),version=material.version;
 assert.equal(bindWaterSky(material,sky.uniforms),true);
 assert.equal(bindWaterSky(material,{...sky.uniforms}),true);
 assert.equal(material.onBeforeCompile,hook);
 assert.equal(material.customProgramCacheKey(),cacheKey);
 assert.equal(material.version,version);
 assert.equal(bindWaterSky(material,{...sky.uniforms,top:{value:new T.Color()}}),false);
 const repeated={uniforms:{},fragmentShader:T.ShaderLib.standard.fragmentShader};
 material.onBeforeCompile(repeated);
 assert.equal(repeated.fragmentShader.match(/uniform vec3 uwWaterTop/g).length,1);
 assert.equal(repeated.uniforms.uwWaterTop,sky.uniforms.top);
 assert.equal(bindWaterSky(new T.MeshStandardMaterial(),{...sky.uniforms,top:{}}),false);
 console.log('SNU water sky reflection: material, shader-contract and repeated binding checks passed');
}

// Rain and moonlight can dim stars, but must not activate daylight cirrus at night.
{
 const sky=createSeattleSky(T,new T.Scene(),new T.PerspectiveCamera(),new T.DirectionalLight(),new T.HemisphereLight(),{now,quality:'high'});
 const shader=sky.sky.material.fragmentShader;
 assert(shader.includes('1.0-uTwilightNight*0.75'));
 assert(shader.includes('d.y>0.02&&uTwilightNight<0.55'));
 assert(shader.includes('1.0-uTwilightNight*1.8'));
 assert(shader.includes('if(uNight>0.01)'));
 sky.update(12*150);
 sky.setOvercast(true);
 assert.equal(sky.uniforms.uTwilightNight.value,1,'midnight remains night');
 assert(sky.uniforms.uNight.value<.55,'rain dims stars below the old cirrus threshold');
 sky.setOvercast(false);
 assert.equal(sky.uniforms.uTwilightNight.value,1,'clearing does not change solar twilight');
 sky.update(12*150);
 assert.equal(sky.uniforms.uTwilightNight.value,0,'daylight cirrus remains available');
 console.log('SNU solar twilight mask: 8 checks passed');
}


// Preserve SNU patchWater's delegation to an existing shader variant key.
// The default Three r160 key must still distinguish the original callbacks.
{
 const sky=createSeattleSky(T,new T.Scene(),new T.PerspectiveCamera(),new T.DirectionalLight(),new T.HemisphereLight(),{now});
 const material=new T.MeshStandardMaterial();
 material.userData.variant='clear';
 material.onBeforeCompile=function(shader){shader.fragmentShader='// '+this.userData.variant+'\n'+shader.fragmentShader;};
 material.customProgramCacheKey=function(){return this.userData.variant;};
 assert(bindWaterSky(material,sky.uniforms));
 const clearKey=material.customProgramCacheKey();
 for(const variant of ['rain','snow','fog','clear']){
  material.userData.variant=variant;
  const key=material.customProgramCacheKey();
  assert.equal(key===clearKey,variant==='clear');
  const shader={uniforms:{},fragmentShader:T.ShaderLib.standard.fragmentShader};
  material.onBeforeCompile(shader);
  assert(shader.fragmentShader.includes('// '+variant+'\n'));
  assert.equal(shader.uniforms.uwWaterTop,sky.uniforms.top);
 }
 assert(bindWaterSky(material,sky.uniforms));
 assert.equal(material.customProgramCacheKey(),clearKey);
 const a=new T.MeshStandardMaterial(),b=new T.MeshStandardMaterial(),c=new T.MeshStandardMaterial();
 a.onBeforeCompile=function(s){s.a=1};
 b.onBeforeCompile=function(s){s.b=2};
 c.onBeforeCompile=function(s){s.a=1};
 const original=a.customProgramCacheKey();
 for(const m of [a,b,c])assert(bindWaterSky(m,sky.uniforms));
 assert.equal(a.customProgramCacheKey(),original+'|uw-snu-water-sky-v3');
 assert.notEqual(a.customProgramCacheKey(),b.customProgramCacheKey());
 assert.equal(a.customProgramCacheKey(),c.customProgramCacheKey());
 for(const m of [material,a,b,c])m.dispose();
 console.log('SNU water shader cache: dynamic variants and original Three callback keys retained');
}

import {cloudShadowStrength,bindTerrainCloudShadow} from '../systems/seattle-sky.js';

// SNU projected cloud shade uses live Seattle sky uniforms on explicit DEM
// ground/street materials. The donor's global shader chunks remain untouched.
{
 assert.equal(cloudShadowStrength('high',45,0,.5),.55);
 assert.equal(cloudShadowStrength('mid',45,0,.5),.5);
 assert.equal(cloudShadowStrength('low',45,0,.5),0);
 assert.equal(cloudShadowStrength('ultralow',45,0,.5),0);
 assert.equal(cloudShadowStrength('high',0,0,.5),0);
 assert.equal(cloudShadowStrength('high',45,1,.5),0);
 assert.equal(cloudShadowStrength('high',45,0,0),0);
 const scene=new T.Scene(),cam=new T.PerspectiveCamera();
 const sky=createSeattleSky(T,scene,cam,new T.DirectionalLight(),new T.HemisphereLight(),{now,quality:'high'});
 const u=sky.uniforms,chunk=T.ShaderChunk.lights_fragment_begin;
 const material=new T.MeshStandardMaterial(),plain=new T.MeshStandardMaterial();
 const plainKey=plain.customProgramCacheKey();
 assert(bindTerrainCloudShadow(T,material,u));
 assert(!bindTerrainCloudShadow(T,material,u));
 assert(!bindTerrainCloudShadow(T,plain,{}));
 assert.equal(plain.customProgramCacheKey(),plainKey);
 assert(material.customProgramCacheKey().endsWith('|uw-snu-terrain-cloud-v2'));
 const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
 material.onBeforeCompile(shader);
 assert.equal(T.ShaderChunk.lights_fragment_begin,chunk);
 assert(shader.vertexShader.includes('modelMatrix * uwCloudLocal'));
 assert(shader.vertexShader.includes('#ifdef USE_INSTANCING\nuwCloudLocal = instanceMatrix * uwCloudLocal;\n#endif'));
 assert(shader.vertexShader.includes('varying vec3 uwCloudWorld;\n'));
 assert(!shader.vertexShader.includes('\\n'));
 assert(!shader.fragmentShader.includes('\\n'));
 assert(shader.fragmentShader.includes('directLight.color *= uwTerrainCloudShade(uwCloudWorld)'));
 assert(shader.fragmentShader.includes('uwCloudSun.xz / uwCloudSun.y'));
 assert.equal(shader.uniforms.uwCloud,u.uCloud);
 assert.equal(shader.uniforms.uwCloudSun,u.sunDir);
 assert.equal(shader.uniforms.uwCloudStrength,u.uCloudShadowStrength);
 const dry=u.uCloudShadowStrength.value,offset=u.uCloud.value.y;
 assert(dry>0);sky.update(1);
 assert(u.uCloud.value.y>offset);
 sky.setOvercast(true);
 assert(u.uCloudShadowStrength.value<dry);
 sky.setOvercast(false);
 assert.equal(u.uCloudShadowStrength.value,dry);
 sky.update(12*150);
 assert.equal(u.uCloudShadowStrength.value,0,'no projected sunlight shadow at midnight');
 console.log('SNU terrain cloud shade: live uniforms, weather, night, quality and isolated shader contract passed');
}

// Regression: wet/dry material variants retain their original program keys.
{
 const sky=createSeattleSky(T,new T.Scene(),new T.PerspectiveCamera(),new T.DirectionalLight(),new T.HemisphereLight(),{now});
 const material=new T.MeshStandardMaterial();
 material.userData.variant='dry';
 material.customProgramCacheKey=function(){return this.userData.variant;};
 material.onBeforeCompile=function(shader){shader.fragmentShader='// '+this.userData.variant+'\n'+shader.fragmentShader;};
 assert(bindTerrainCloudShadow(T,material,sky.uniforms));
 const dry=material.customProgramCacheKey();
 material.userData.variant='wet';
 assert.notEqual(material.customProgramCacheKey(),dry);
 const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
 material.onBeforeCompile(shader);
 assert(shader.fragmentShader.includes('// wet\n'));
 assert.equal(shader.uniforms.uwCloud,sky.uniforms.uCloud);
 material.userData.variant='dry';
 assert.equal(material.customProgramCacheKey(),dry);
 material.dispose();
 console.log('SNU cloud shade: instance placement and dynamic street material cache verified');
}

import {createBuildingBatches} from '../systems/building-batches.js';

// Batched OSM facades and roofs share the existing SNU projection without
// changing their DEM foundations, geometry, or material batching.
{
 const originalDocument=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>({fillRect(){}})})};
 try{
  const scene=new T.Scene(),plainScene=new T.Scene();
  const sky=createSeattleSky(T,new T.Scene(),new T.PerspectiveCamera(),new T.DirectionalLight(),new T.HemisphereLight(),{now});
  const height=(x,z)=>x*.03+z*.02;
  const building={id:7,points:[[0,0],[10,0],[10,10],[0,10],[0,0]],tags:{}};
  const other={...building,id:8,points:building.points.map(([x,z])=>[x+250,z])};
  const plain=createBuildingBatches(T,plainScene,height),lit=createBuildingBatches(T,scene,height,sky.uniforms);
  for(const b of [building,other]){plain.add(b,12);lit.add(b,12);}
  assert.equal(lit.finish(),2);assert.equal(plain.finish(),2);
  assert.equal(scene.children.length,4);
  assert.equal(new Set(scene.children.map(m=>m.material)).size,2);
  for(let i=0;i<scene.children.length;i++){
   const m=scene.children[i],p=plainScene.children[i];
   assert.deepEqual(m.geometry.attributes.position.array,p.geometry.attributes.position.array);
   assert.deepEqual(m.geometry.attributes.color.array,p.geometry.attributes.color.array);
   assert(m.material.customProgramCacheKey().endsWith('|uw-snu-terrain-cloud-v2'));
   assert(!p.material.customProgramCacheKey().includes('uw-snu-terrain-cloud'));
   const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
   m.material.onBeforeCompile(shader);
   assert.equal(shader.uniforms.uwCloud,sky.uniforms.uCloud);
   assert.equal(shader.uniforms.uwCloudStrength,sky.uniforms.uCloudShadowStrength);
  }
  console.log('SNU batched building shade: shared wall/roof materials, live uniforms and unchanged DEM geometry passed');
 }finally{if(originalDocument===undefined)delete globalThis.document;else globalThis.document=originalDocument;}
}

import {bindLandmarkCloudShadow} from '../systems/seattle-sky.js';

// GLTF-style nested groups and multi-material meshes must share the same cloud
// field, without altering the authored model, its texture, or its glazing.
{
 const sky=createSeattleSky(T,new T.Scene(),new T.PerspectiveCamera(),new T.DirectionalLight(),new T.HemisphereLight(),{now});
 const root=new T.Group(),nested=new T.Group(),geometry=new T.BoxGeometry(3,4,5);
 root.position.set(123,17,-456);root.add(nested);
 const tex=new T.Texture(),wall=new T.MeshStandardMaterial({map:tex}),roof=new T.MeshStandardMaterial();
 const unlit=new T.MeshBasicMaterial(),glass=new T.MeshPhysicalMaterial({transmission:1}),blend=new T.MeshStandardMaterial({transparent:true,opacity:.4});
 const facade=new T.Mesh(geometry,[wall,roof,unlit,glass,blend,wall]),repeat=new T.Mesh(geometry,wall);
 nested.add(facade,repeat);
 const before=root.position.toArray(),original=geometry.attributes.position.array.slice(),materials=facade.material.slice();
 assert.equal(bindLandmarkCloudShadow(T,root,null),0);
 assert.equal(bindLandmarkCloudShadow(T,root,sky.uniforms),2);
 assert.equal(bindLandmarkCloudShadow(T,root,sky.uniforms),0);
 assert.deepEqual(root.position.toArray(),before);
 assert.deepEqual(geometry.attributes.position.array,original);
 assert.deepEqual(facade.material,materials);
 assert.equal(wall.map,tex);
 for(const mat of [wall,roof]){
  const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
  mat.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uwCloud,sky.uniforms.uCloud);
  assert.equal(shader.uniforms.uwCloudStrength,sky.uniforms.uCloudShadowStrength);
  assert(mat.customProgramCacheKey().endsWith('|uw-snu-terrain-cloud-v2'));
 }
 for(const mat of [unlit,glass,blend])assert(!mat.customProgramCacheKey().includes('uw-snu-terrain-cloud'));
 console.log('SNU landmark GLB shade: nested/shared opaque materials, unlit/glass exclusions and unchanged model geometry passed');
}

// The CC0 loader uses InstancedMesh with shared donor materials. The same
// SNU projection must preserve individual transforms and skip transparent props.
{
 const sky=createSeattleSky(T,new T.Scene(),new T.PerspectiveCamera(),new T.DirectionalLight(),new T.HemisphereLight(),{now});
 const root=new T.Group(),geo=new T.BoxGeometry(),mat=new T.MeshStandardMaterial(),glass=new T.MeshStandardMaterial({transparent:true});
 const props=new T.InstancedMesh(geo,mat,2),other=new T.InstancedMesh(geo,glass,2);
 props.setMatrixAt(0,new T.Matrix4().makeTranslation(10,12,20));
 props.setMatrixAt(1,new T.Matrix4().makeTranslation(30,15,40));
 root.add(props,other);const before=props.instanceMatrix.array.slice();
 assert.equal(bindLandmarkCloudShadow(T,root,sky.uniforms),1);
 assert.equal(bindLandmarkCloudShadow(T,root,sky.uniforms),0);
 assert.deepEqual(props.instanceMatrix.array,before);
 assert(!glass.customProgramCacheKey().includes('uw-snu-terrain-cloud'));
 const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
 mat.onBeforeCompile(shader);
 assert.equal(shader.uniforms.uwCloud,sky.uniforms.uCloud);
 assert(shader.vertexShader.includes('instanceMatrix * uwCloudLocal'));
 geo.dispose();mat.dispose();glass.dispose();
 console.log('SNU CC0 furniture: shared projection, instance transforms and transparent exclusions passed');
}
