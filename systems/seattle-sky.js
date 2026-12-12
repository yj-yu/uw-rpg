// Maintainer-authorized SNU render.js port (yj-yu/gwanak-rpg, blob 42a3da0e77727df1e62d1993ad7aacd905754a99).
// Reuse solar approximation, sky shader, color keys and interpolation.
// Seattle coordinates and fixed Pacific standard game time; no live weather claim.
// The upstream renderer's global hooks, postprocessing, save keys are not imported.
export function sunAt(doy,h){const dec=23.44*Math.sin(2*Math.PI*(284+doy)/365)*Math.PI/180,B=2*Math.PI*(doy-81)/364,eot=9.87*Math.sin(2*B)-7.53*Math.cos(B)-1.5*Math.sin(B);
  const st=h+(4*(-122.308-(-120))+eot)/60,H=(st-12)*15*Math.PI/180,lat=47.655*Math.PI/180;
  const el=Math.asin(Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(H));
  const az=Math.atan2(Math.sin(H),Math.cos(H)*Math.sin(lat)-Math.tan(dec)*Math.cos(lat))+Math.PI;
  return {el,az,x:Math.sin(az)*Math.cos(el),y:Math.sin(el),z:-Math.cos(az)*Math.cos(el)};}
// SNU low-precision lunar ephemeris; ms encodes fixed PST game wall time, converted to UTC.
export function moonAt(ms){const R=Math.PI/180,n=ms/86400000+2440587.5+8/24-2451545.0;
  const L=218.316+13.176396*n,M=134.963+13.064993*n,F=93.272+13.22935*n;
  const lam=(L+6.289*Math.sin(M*R))*R,bet=5.128*Math.sin(F*R)*R,eps=23.439*R;
  const dec=Math.asin(Math.sin(bet)*Math.cos(eps)+Math.cos(bet)*Math.sin(eps)*Math.sin(lam));
  const ra=Math.atan2(Math.sin(lam)*Math.cos(eps)-Math.tan(bet)*Math.sin(eps),Math.cos(lam));
  const H=(280.46061837+360.98564736629*n+(-122.308))*R-ra,lat=47.655*R;
  const el=Math.asin(Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(H));
  const az=Math.atan2(Math.sin(H),Math.cos(H)*Math.sin(lat)-Math.tan(dec)*Math.cos(lat))+Math.PI;
  return {el,x:Math.sin(az)*Math.cos(el),y:Math.sin(el),z:-Math.cos(az)*Math.cos(el)};}
// The donor lunar disk already uses the sun/moon angle for its terminator.
// Apply the same geometry to the existing halo, star washout and light
// intensity. This is an artistic phase proxy, not a photometric ephemeris.
export function moonIllumination(sun,moon){
 const dot=sun.x*moon.x+sun.y*moon.y+sun.z*moon.z;
 return Math.max(0,Math.min(1,(1-dot)/2));
}
const SKY_VS="varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position=p;}";
// GLSL smoothstep is undefined when edge0 >= edge1. Keep SNU's intended
// falling star/limb masks with ascending edges and an explicit complement.
const SKY_FS=`uniform vec3 top,hor,sunDir,sunCol,uSunHaze,uMoonDir,uCloudLit,uCloudDark,uMoonCol;
uniform vec4 uCloud;uniform float uScat,uNight,uTime,uOct,uSunSize,uMoonPhase,uMoonHalo,uTwilightNight;
varying vec3 vD;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float h31(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=0.5,s=0.0;mat2 rot=mat2(0.8,-0.6,0.6,0.8);for(int i=0;i<5;i++){if(float(i)>=uOct)break;s+=a*vn(p);p=rot*p*2.04+vec2(1.7,9.2);a*=0.5;}return s;}
void main(){
  vec3 d=normalize(vD);float h=max(d.y,0.0);
  float s=max(dot(d,sunDir),0.0);
  vec3 hz=mix(hor,uSunHaze,uScat*pow(s,4.5));
  vec3 c=mix(hz,top,pow(h,0.46));
  c=mix(c,hz*1.06+vec3(0.028),pow(1.0-h,8.0)*(1.0-uTwilightNight*0.75)*0.55);
  c+=uSunHaze*uScat*(pow(s,3.0)*0.22+pow(s,14.0)*0.18)*(1.0-h*0.85);
  if(uNight>0.01){vec3 q=d*165.0;vec3 cell=floor(q);float r=h31(cell);
    if(r>0.974){vec3 sp=cell+0.5+(vec3(h31(cell+7.1),h31(cell+3.3),h31(cell+1.7))-0.5)*0.62;float dd=length(q-sp);
      float tw=0.7+0.3*sin(uTime*(1.8+r*2.8)+r*60.0);float mag=pow((r-0.974)/0.026,1.6);
      vec3 scol=mix(vec3(1.0,0.88,0.76),vec3(0.76,0.86,1.0),h31(cell+11.3));
      c+=scol*(1.0-smoothstep(0.0,0.28,dd))*uNight*tw*(0.35+1.35*mag)*smoothstep(0.04,0.32,d.y);}}
  float md=dot(d,uMoonDir);float mR=0.0105;
  if(md>0.999&&uMoonDir.y>-0.05){vec3 up=abs(uMoonDir.y)<0.99?vec3(0,1,0):vec3(1,0,0);vec3 rt=normalize(cross(up,uMoonDir));vec3 u2=cross(uMoonDir,rt);
    vec3 o=d-uMoonDir;vec2 l=vec2(dot(o,rt),dot(o,u2))/mR;float rr=dot(l,l);
    if(rr<1.0){vec3 n=normalize(l.x*rt+l.y*u2-sqrt(1.0-rr)*uMoonDir);float lit=smoothstep(-0.05,0.12,dot(n,sunDir));
      float mare=0.82+0.18*vn(l*3.0+4.0);c=mix(c,c*0.6+uMoonCol*(0.04+lit*mare*1.6),(1.0-smoothstep(0.86,1.0,rr)));}
    c+=uMoonCol*0.12*pow(max(md,0.0),1800.0)*uMoonHalo*uMoonPhase;}
  c+=uMoonCol*0.06*pow(max(md,0.0),55.0)*uMoonHalo*uMoonPhase;
  if(uCloud.x>0.01&&d.y>0.0){vec2 uv=d.xz/(d.y+0.15)*2.1+uCloud.yz;
    vec2 warp=vec2(vn(uv*0.8+vec2(2.3,5.1)),vn(uv*0.8+vec2(8.7,1.4)))-0.5;
    float n=fbm(uv+warp*0.65);float cov=uCloud.x;
    float den=smoothstep(1.0-cov-0.14,1.0-cov+0.26,n)*smoothstep(0.0,0.14,d.y);
    float thick=smoothstep(0.38,0.92,n);
    vec3 cc=mix(uCloudLit,uCloudDark,thick*uCloud.w);
    cc+=sunCol*(0.32*pow(s,6.0)+0.45*pow(s,24.0))*(1.0-thick*0.75);
    cc=mix(cc,mix(cc,uSunHaze*1.12,0.45),uScat*(1.0-thick*0.5)*0.55);
    c=mix(c,cc,den*0.88);}
  if(uOct>3.5&&d.y>0.02&&uTwilightNight<0.55){vec2 cu=d.xz/(d.y+0.24)*1.65+uCloud.yz*0.55+vec2(3.1,7.7);
    vec2 cw=vec2(vn(cu*1.2),vn(cu*1.2+vec2(5.2,1.3)))-0.5;
    float ci=fbm(cu*vec2(1.0,1.9)+cw*0.9);
    float cm=smoothstep(0.54,0.82,ci)*smoothstep(0.05,0.34,d.y)*(1.0-uCloud.x*0.65)*(1.0-uTwilightNight*1.8);
    vec3 ciCol=mix(uCloudLit*1.04,uSunHaze*1.15,uScat*0.55);
    c=mix(c,ciCol,cm*0.26);}
  c+=sunCol*(smoothstep(1.0-uSunSize,1.0-uSunSize*0.6,s)*14.0+pow(s,1400.0)*3.0+pow(s,90.0)*0.35);
  if(d.y<0.0)c=mix(hz,hz*0.85,clamp(-d.y*4.0,0.0,1.0));
  gl_FragColor=vec4(c,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const KEYS=[
  [-18,"#070d1d","#15203b","#18233e","#a8beff",0.0,"#586fa6","#252936",0.84,1.62,0.0],
  [-9, "#0d1a3d","#24325c","#3b3356","#a8beff",0.0,"#667bb5","#2b2e3a",0.88,1.54,0.25],
  [-3.5,"#1f3168","#596090","#de7e5c","#ff8248",0.12,"#8090c4","#433b34",0.92,1.44,0.88],
  [0.5,"#305294","#b598a8","#ff9452","#ff8e47",0.72,"#a6b6e0","#64503c",0.98,1.3,1.0],
  [5,  "#4270b8","#cbbec0","#ffb87a","#ffbc78",1.75,"#c0d0ee","#70634c",0.95,1.15,0.9],
  [14, "#3a78c8","#b4cce6","#f4dec2","#ffe6c8",2.6,"#d4e4fa","#7d7e63",0.93,1.04,0.55],
  [32, "#3071cc","#a4c4e6","#e2ebf2","#fff4e6",3.05,"#dceaff","#828968",0.96,1.02,0.3],
  [70, "#2c6ac6","#a0c2e6","#e4ecf4","#fff9f0",3.2,"#dceaff","#848b6a",0.96,1.02,0.25]];
const lerp=(a,b,t)=>a+(b-a)*t;
// SNU render.js blob 7edacae90832876e0f3bc5d11e8c11bf7f62ae1e: clamped twilight interpolation.
const sstep=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
// Maintainer-authorized SNU render.js, blob e0679459056295355aa10351d13bae1f41f12089.
// Reuse its projected cloud noise, solar fade and quality budget. This is
// artistic moving shade, not observed Seattle cloud cover or measured lighting.
export function cloudShadowStrength(quality,deg,k,cover){
 const budget=quality==='high'?.55:quality==='mid'?.5:0;
 return budget*sstep(2,12,deg)*(1-k)*sstep(.05,.25,cover);
}
const cloudShadowMaterials=new WeakSet();
export function bindTerrainCloudShadow(T,material,sky){
 // Scope the donor shader patch to explicitly selected ground/street materials instead of
 // modifying Three's global ShaderChunk (which would affect other workers).
 const chunk=T.ShaderChunk?.lights_fragment_begin;
 const directional='getDirectionalLightInfo( directionalLight, directLight );';
 const keys={uwCloud:'uCloud',uwCloudSun:'sunDir',uwCloudStrength:'uCloudShadowStrength'};
 if(!chunk?.includes(directional)||!sky||!Object.values(keys).every(k=>sky[k]&&Object.hasOwn(sky[k],'value')))return false;
 if(cloudShadowMaterials.has(material))return false;
 const bound=Object.fromEntries(Object.entries(keys).map(([name,key])=>[name,sky[key]]));
 const previous=material.onBeforeCompile,previousKey=material.customProgramCacheKey,oldKey=previousKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  previous?.call(this,shader,renderer);
  const vm='#include <worldpos_vertex>',fm='#include <lights_fragment_begin>';
  if(!shader.vertexShader.includes(vm)||!shader.fragmentShader.includes(fm))return;
  Object.assign(shader.uniforms,bound);
  shader.vertexShader='varying vec3 uwCloudWorld;\n'+shader.vertexShader.replace(vm,vm+'\nvec4 uwCloudLocal = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nuwCloudLocal = instanceMatrix * uwCloudLocal;\n#endif\nuwCloudWorld = (modelMatrix * uwCloudLocal).xyz;');
  shader.fragmentShader=`varying vec3 uwCloudWorld;
uniform vec4 uwCloud;
uniform vec3 uwCloudSun;
uniform float uwCloudStrength;
float uwCloudH21(vec2 p) { p = fract(p * vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float uwCloudVN(vec2 p) { vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(uwCloudH21(i),uwCloudH21(i+vec2(1,0)),f.x),mix(uwCloudH21(i+vec2(0,1)),uwCloudH21(i+vec2(1,1)),f.x),f.y); }
float uwTerrainCloudShade(vec3 wp) {
 if (uwCloudStrength < 0.01 || uwCloudSun.y < 0.05) return 1.0;
 vec2 uv = (wp.xz + uwCloudSun.xz / uwCloudSun.y * (1200.0 - wp.y)) * 0.002 + uwCloud.yz;
 vec2 p1=uv*2.03+vec2(1.7,9.2); vec2 p2=p1*2.03+vec2(1.7,9.2);
 float n=0.5*uwCloudVN(uv)+0.25*uwCloudVN(p1)+0.125*uwCloudVN(p2)+0.03;
 return 1.0-uwCloudStrength*smoothstep(1.0-uwCloud.x-0.12,1.0-uwCloud.x+0.28,n);
}
`+shader.fragmentShader.replace(fm,chunk.replace(directional,directional+'\ndirectLight.color *= uwTerrainCloudShade(uwCloudWorld);'));
 };
 // Preserve dynamic material variants as in the existing SNU water adapter.
 material.customProgramCacheKey=function(){
  const liveKey=previousKey.call(this);
  const key=liveKey===this.onBeforeCompile.toString()?oldKey:JSON.stringify([oldKey,liveKey]);
  return key+'|uw-snu-terrain-cloud-v2';
 };
 cloudShadowMaterials.add(material);
 material.needsUpdate=true;
 return true;
}
// Apply the existing SNU projection to static, opaque landmark GLB surfaces.
// GLTFLoader's unlit, blended and transmissive materials keep their own lighting.
// Reuse material objects (including multi-material meshes); do not touch geometry,
// textures, transforms, collision, or the procedural fallback.
export function bindLandmarkCloudShadow(T,root,sky){
 const seen=new Set();
 let bound=0;
 root.traverse(node=>{
  if(!node.isMesh)return;
  for(const mat of (Array.isArray(node.material)?node.material:[node.material])){
   if(!mat?.isMeshStandardMaterial||mat.transparent||mat.transmission>0||seen.has(mat))continue;
   seen.add(mat);
   if(bindTerrainCloudShadow(T,mat,sky))bound++;
  }
 });
 return bound;
}
// SNU render.js daily cloud cover, wind drift and rain fog interpolation.
// Clear fog range retains UW's compact map; overcast is a simulated preset.
export function weatherProfile(doy,k=0){
 k=Math.max(0,Math.min(1,k));
 const r=Math.sin(doy*12.9898)*43758.5453,dayCover=0.18+0.4*(r-Math.floor(r));
 return {cover:lerp(dayCover,.97,k),thickness:.45+.5*k,
  driftX:.004*(1+k*2),driftZ:.0025*(1+k*2),
  fogNear:lerp(250,90,k),fogFar:lerp(1600,650,k)};
}
function sample(tab,deg,i,out){let a=tab[0],b=tab[tab.length-1];if(deg<=a[0])a=b=tab[0];else if(deg>=b[0])a=b;else for(let j=1;j<tab.length;j++){if(deg<=tab[j][0]){a=tab[j-1];b=tab[j];break;}}
  const t=a===b?0:(deg-a[0])/(b[0]-a[0]);if(out)return out.copy(a[i]).lerp(b[i],t);return lerp(a[i],b[i],t);}
export function gameDate(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(now);
 const get=type=>Number(parts.find(p=>p.type===type).value);
 return Date.UTC(get('year'),get('month')-1,get('day'),12);
}
export function clockParts(ms){
 const d=new Date(ms),year=d.getUTCFullYear();
 const doy=1+Math.floor((Date.UTC(year,d.getUTCMonth(),d.getUTCDate())-Date.UTC(year,0,1))/86400000);
 const hour=d.getUTCHours()+d.getUTCMinutes()/60;
 return {doy,hour,clock:String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0'),day:d.toISOString().slice(0,10)};
}
export function createSeattleSky(T,scene,camera,sun,hemi,{review=false,overcast=false,quality='mid',now=new Date(),onClock=()=>{}}={}){
 const initial=review?Date.UTC(2026,2,21,12):gameDate(now);
 let ms=initial,previousMinute=-1,elapsed=0;
 let k=overcast?.65:0;
 // SNU render.js blob 7edacae90832876e0f3bc5d11e8c11bf7f62ae1e, lines 80–83, 677:
 // reuse its procedural-cloud octave budget; high enables the existing cirrus layer.
 const oct=quality==='high'?4:quality==='low'?2:quality==='ultralow'?1:3;
 const KC=KEYS.map(k=>k.map(v=>typeof v==='string'?new T.Color(v):v));
 const color=()=>({value:new T.Color()});
 const U={top:color(),hor:color(),sunDir:{value:new T.Vector3()},sunCol:color(),uSunHaze:color(),
   uMoonDir:{value:new T.Vector3(0,-1,0)},uCloudLit:color(),uCloudDark:color(),uMoonCol:{value:new T.Color('#dfe6ff')},
   uCloud:{value:new T.Vector4(overcast?.85:.34,0,0,.6)},uScat:{value:.5},uNight:{value:0},
   uTime:{value:0},uMoonPhase:{value:0},uMoonHalo:{value:0},uTwilightNight:{value:0},uOct:{value:oct},uSunSize:{value:.00008},uCloudShadowStrength:{value:0}};
 const sky=new T.Mesh(new T.SphereGeometry(2200,32,16),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,fog:false,uniforms:U,vertexShader:SKY_VS,fragmentShader:SKY_FS}));
 sky.frustumCulled=false;sky.renderOrder=-1000;sky.name='SNU Seattle procedural sky';scene.add(sky);
 const rain=new T.Color('#7f8a93'),rainNight=new T.Color('#1e2329'),temp=new T.Color();
 function update(dt=0){
  // 1 real second = 24 game seconds; paused/review frames do not advance.
  if(!review&&Number.isFinite(dt)&&dt>0){
   ms+=dt*24000;elapsed+=dt;
   // SNU render.js (blob 7edacae90832876e0f3bc5d11e8c11bf7f62ae1e):
   // integrate current wind rather than elapsed time times the new rate.
   // Weather toggles must not teleport the procedural cloud field.
   U.uCloud.value.y+=dt*.004*(1+k*2);U.uCloud.value.z+=dt*.0025*(1+k*2);
  }
  sky.position.copy(camera.position);
  U.uTime.value=elapsed;
  const minute=Math.floor(ms/60000);if(minute===previousMinute)return;previousMinute=minute;
  const {doy,hour,clock,day}=clockParts(ms),S=sunAt(doy,hour),deg=S.el*180/Math.PI;
  const daylight=Math.max(0,Math.min(1,(deg+6)/12)),weather=weatherProfile(doy,k);
  U.uCloud.value.x=weather.cover;U.uCloud.value.w=weather.thickness;
  U.uCloudShadowStrength.value=cloudShadowStrength(oct===4?'high':oct===3?'mid':'low',deg,k,weather.cover);
  sample(KC,deg,1,U.top.value);sample(KC,deg,2,U.hor.value);sample(KC,deg,3,U.uSunHaze.value);
  sample(KC,deg,4,sun.color);sample(KC,deg,6,hemi.color);sample(KC,deg,7,hemi.groundColor);
  let sunI=sample(KC,deg,5),hemiI=sample(KC,deg,8),scat=sample(KC,deg,10);
  // SNU render.js blob 7edacae90832876e0f3bc5d11e8c11bf7f62ae1e, update():
  // Artistic urban night glow, reused for Seattle; not measured light pollution.
  const cloudNight=1-Math.max(0,Math.min(1,(deg+10)/8));
  if(cloudNight>0){temp.set('#2a2530');U.hor.value.lerp(temp,cloudNight*.35);U.uSunHaze.value.lerp(temp,cloudNight*.35);}
  if(k){const g=temp.copy(rainNight).lerp(rain,daylight);U.top.value.lerp(g,k*.85);U.hor.value.lerp(g,k*.85);U.uSunHaze.value.lerp(g,k*.9);sunI*=1-.85*k;hemiI*=1-.12*k;scat*=1-k;hemi.color.lerp(g,k*.5);}
  const M=moonAt(minute*60000);U.uMoonDir.value.set(M.x,M.y,M.z);
  U.sunDir.value.set(S.x,S.y,S.z);// SNU separates the visible solar disk/glow from ambient daylight.
  // Do not keep a bright solar disk below the Seattle horizon at twilight.
  U.sunCol.value.copy(sun.color).multiplyScalar(sstep(-2,1,deg)*(1-k*.95)*1.2);
  U.uCloudLit.value.copy(sun.color).multiplyScalar(.55*daylight+.04).add(temp.copy(hemi.color).multiplyScalar(.55));
  // SNU render.js (blob 7edacae90832876e0f3bc5d11e8c11bf7f62ae1e, line 841):
  // Rain clouds use the donor's grey light tint, not the clear-sky orange/blue
  // light alone. Keep the existing UW cloud geometry and simulated presets.
  // SNU render.js (blob 7edacae90832876e0f3bc5d11e8c11bf7f62ae1e, line 841):
  // At night, use the donor's blue-grey cloud palette; blend the darker
  // cloud layer back toward the local zenith instead of flat multiplication.
  U.uCloudLit.value.lerp(temp.set('#2b3346'),cloudNight);
  U.uCloudLit.value.lerp(temp.copy(rain).multiplyScalar(.4+.6*daylight),k*.7);
  U.uCloudDark.value.copy(U.uCloudLit.value).multiplyScalar(.55).lerp(U.top.value,.2);
  const phase=moonIllumination(S,M);
  U.uMoonPhase.value=phase;
  // SNU's horizon and cirrus are driven by solar twilight, not by the
  // visibility of stars. Rain and a bright moon must not restore daylight
  // cirrus or brighten the horizon band at midnight. Keep uNight for stars.
  U.uTwilightNight.value=cloudNight;
  U.uScat.value=scat;U.uNight.value=cloudNight*(1-k)*(1-.6*Math.max(0,M.y)*phase);
  U.uMoonCol.value.set('#dfe6ff').multiplyScalar(.9*(1-k)*(.25+.75*cloudNight));
  // SNU render.js blob 7edacae90832876e0f3bc5d11e8c11bf7f62ae1e: keep the
  // directional light above the ground while retaining the true sky direction.
  sun.position.set(S.x,Math.max(S.y,.05),S.z).normalize().multiplyScalar(400);sun.intensity=sunI;
  // SNU render.js, blob 7edacae90832876e0f3bc5d11e8c11bf7f62ae1e, update():
  // Approximate sunlight bounced from the ground into shaded facades. This is
  // a lighting heuristic, not measured Seattle surface reflectance.
  if(sunI>0.05&&S.y>0){temp.copy(sun.color).multiplyScalar(sunI*S.y*0.14/Math.max(0.3,hemiI));temp.r*=0.95;temp.b*=0.85;hemi.groundColor.add(temp);}
  // Reuse SNU's moonlight with the existing Seattle lunar approximation.
  // Clamp the interpolation, including the descending twilight interval.
  const mdeg=M.el*180/Math.PI,moonUp=mdeg>-1,moonK=moonUp?sstep(-1,8,mdeg):0;
  // Keep halo visibility separate from star washout, and fade it at moonrise/set.
  U.uMoonHalo.value=cloudNight*(1-k)*moonK;
  if(deg<-3.5&&moonUp){sun.position.set(M.x,Math.max(M.y,.08),M.z).normalize().multiplyScalar(400);sun.color.set('#a9bdf5');sun.intensity=.35*moonK*sstep(-3.5,-9,deg)*(1-k*.8)*phase;}
  // Keep the donor's minimum ambient lighting for UW's incomplete street lights.
  hemi.intensity=hemiI*(1+.15*cloudNight*moonK*phase);
  // SNU render.js keeps the color background and fog at the sky horizon.
  // Do not replace a texture or an intentionally absent background.
  if(scene.background?.isColor)scene.background.copy(U.hor.value);
  if(scene.fog){scene.fog.color.copy(U.hor.value);scene.fog.near=weather.fogNear;scene.fog.far=weather.fogFar;}
  onClock(clock,day+' · Game PST');
 }
 update();
 return {sky,update,uniforms:U,setOvercast(value){k=value?.65:0;previousMinute=-1;update(0);}};
}
