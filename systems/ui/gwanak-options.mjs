/* SNU Online ui-options.js, blob c5c27a39b7ffa47e6e390e491922d4b3958e2a1d.
 * Directly reused camera multiplier, checkbox/range UI, CSS, sync and binding.
 * UW-only storage and engine/panel adapters. Maintainer-authorized code reuse.
 * No upstream server, save records or endpoints.
 */
export const KEY="uw.uiopt.v1";
export const DEF=Object.freeze({camSens:1,camInvX:false,camInvY:false,camDist:null});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function valid(k,v){
 if(k==="camSens")return typeof v==="number"&&Number.isFinite(v)?clamp(v,.3,2):DEF[k];
 if(k==="camDist")return typeof v==="number"&&Number.isFinite(v)?clamp(v,4,120):null;
 return typeof v==="boolean"?v:DEF[k];
}
export function createOptions(storage,orbit,panel=()=>null){
 const S={...DEF},subs=[];
 try{const o=JSON.parse(storage?.getItem(KEY)||"null");if(o&&typeof o==="object")for(const k in DEF)if(Object.hasOwn(o,k))S[k]=valid(k,o[k]);}catch(_){}
 function get(k){return k==="minimap"?!(panel()?.state.closed):S[k];}
 function fire(k,v){for(const f of subs)try{f(k,v);}catch(_){}}
 function apply(){const [x,y]=api.camK();orbit.sensitivityX=x;orbit.sensitivityY=y;}
 function set(k,v){
  if(k==="minimap"){const p=panel();if(p)v?p.open():p.close();fire(k,get(k));return;}
  if(!Object.hasOwn(DEF,k))return;
  S[k]=valid(k,v);apply();if(k==="camDist"&&S[k]!=null)orbit.distance=S[k];
  try{storage?.setItem(KEY,JSON.stringify(S));}catch(_){}fire(k,S[k]);
 }
 const api={DEF,get,set,on:f=>{if(typeof f==="function")subs.push(f);},camK:()=>{const s=Math.max(0.2,Math.min(3,+get("camSens")||1));return [s*(get("camInvX")?-1:1),s*(get("camInvY")?-1:1)];}};
 apply();if(S.camDist!=null)orbit.distance=S.camDist;return api;
}
const CSS=`
body.uo-cb{--rose:#e69f00;--teal:#56b4e9}
body.uo-cb .lo,body.uo-cb .dn,body.uo-cb .warn b{color:#e69f00!important}body.uo-cb .up{color:#56b4e9!important}
body.uo-noradio #radioTick{display:none!important}
#game-options .uo-nav{display:flex;flex-wrap:wrap;gap:4px;position:sticky;top:-2px;z-index:2;background:#1b2733f2;padding:4px 0 6px;margin:-4px 0 0}
#game-options .uo-nav button{min-height:32px;padding:0 11px;border-radius:999px;font-size:12.5px}
#game-options .uo-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:0 12px}
#game-options .uo-sub{margin:10px 0 2px;font-size:12.5px;color:var(--amber)}
#game-options .uo-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0}
#game-options .uo-row>span:first-child{min-width:110px}
#game-options .ui-seg button{min-height:32px}
#game-options [hidden]{display:none!important}`;

const L=(ko,en)=>en;
const chk=(k,t)=>`<label class="ui-chk"><input type="checkbox" data-uo="${k}"> ${t}</label>`;
const seg=(k,t,opts)=>`<div class="uo-row"><span>${t}</span><span class="ui-seg" role="group" aria-label="${t}" data-uos="${k}">${opts.map(([v,n])=>`<button type="button" data-v="${v}">${n}</button>`).join("")}</span></div>`;
const rng=(k,t,min,max,step,unit,id)=>`<label class="ui-sl"${id?` id="${id}"`:""}><span>${t}</span><input type="range" min="${min}" max="${max}" step="${step}" data-uor="${k}" data-unit="${unit}"><output></output></label>`;

export function mountOptions({orbit,dialog,distance,panel,storage}){
 const opt=createOptions(storage,orbit,panel),get=opt.get,set=opt.set,val=get;
 function sync(root){
  root.querySelectorAll("[data-uo]").forEach(i=>{i.checked=val(i.dataset.uo)!==false;});
  root.querySelectorAll("[data-uos]").forEach(g=>{const v=String(val(g.dataset.uos));g.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===v));});
  root.querySelectorAll("[data-uor]").forEach(i=>{const k=i.dataset.uor;let v=val(k);if(k==="camSens")v=Math.round((+v||1)*100);if(k==="camDist"&&v==null)v=Math.round(14);i.value=v;i.nextElementSibling.textContent=i.value+(i.dataset.unit||"");});
}

 function bind(root){
  root.addEventListener("change",e=>{const i=e.target;if(i.dataset&&i.dataset.uo){set(i.dataset.uo,i.checked);sync(root);}});
  root.addEventListener("input",e=>{const i=e.target;if(!i.dataset||!i.dataset.uor)return;const k=i.dataset.uor;i.nextElementSibling.textContent=i.value+(i.dataset.unit||"");set(k,k==="camSens"?i.value/100:+i.value);});
  root.addEventListener("keydown",e=>{if(e.target.matches&&e.target.matches("input"))e.stopPropagation();});
}
 const d=document.createElement("section");d.id="uo-disp";
 d.innerHTML=`<h3>Display</h3><div class="uo-grid">${chk("minimap",L("미니맵","Minimap"))}</div>`;
 const c=document.createElement("section");c.id="uo-conv";
 c.innerHTML=`<h3>Convenience</h3>
  ${rng("camSens",L("카메라 감도","Camera sensitivity"),30,200,10,"%")}
  <div class="uo-grid">${chk("camInvX",L("카메라 좌우 반전","Invert camera left and right"))}${chk("camInvY",L("카메라 상하 반전","Invert camera up and down"))}</div>`;
 const style=document.createElement("style");style.id="uw-uo-css";style.textContent=CSS;document.head.append(style);
 const footer=dialog.querySelector('form[method="dialog"]');dialog.insertBefore(d,footer);dialog.insertBefore(c,footer);
 bind(d);bind(c);
 // Reuse the existing UW distance slider rather than creating a second control.
 distance.max="120";distance.oninput=e=>set("camDist",Number(e.target.value));
 const refresh=()=>{sync(d);sync(c);distance.value=String(Math.round(orbit.distance));};
 new MutationObserver(()=>{if(dialog.open)refresh();}).observe(dialog,{attributes:true,attributeFilter:["open"]});
 refresh();return opt;
}
