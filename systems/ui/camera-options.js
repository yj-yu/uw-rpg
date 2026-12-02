// SNU Online ui-options.js (source blob c5c27a39b7ffa47e6e390e491922d4b3958e2a1d).
// Reuses the upstream camera multiplier and checkbox/range markup with English labels.
// Only UW camera preferences are persisted; no upstream storage or network code.
const KEY="uw.camera.options.v1";
const DEF=Object.freeze({camSens:1,camInvX:false,camInvY:false});
export function createCameraOptions(storage){
 const valid=(k,v)=>k==="camSens"?typeof v==="number"&&Number.isFinite(v)?Math.max(.3,Math.min(2,v)):DEF[k]:typeof v==="boolean"?v:DEF[k];
 const S={...DEF};
 try{const o=JSON.parse(storage?.getItem(KEY)||"null");if(o&&typeof o==="object")for(const k of Object.keys(DEF))if(Object.hasOwn(o,k))S[k]=valid(k,o[k]);}catch(_){}
 const get=k=>S[k];
 function set(k,v){if(!Object.hasOwn(DEF,k))return;S[k]=valid(k,v);try{storage?.setItem(KEY,JSON.stringify(S));}catch(_){}}
 return {get,set,camK:()=>{const s=Math.max(0.2,Math.min(3,+get("camSens")||1));return [s*(get("camInvX")?-1:1),s*(get("camInvY")?-1:1)];}};
}
const chk=(k,t)=>`<label class="ui-chk"><input type="checkbox" data-uo="${k}"> ${t}</label>`;
const rng=(k,t,min,max,step,unit,id)=>`<label class="ui-sl"${id?` id="${id}"`:""}><span>${t}</span><input type="range" min="${min}" max="${max}" step="${step}" data-uor="${k}" data-unit="${unit}"><output></output></label>`;
export function mountCameraOptions(dialog,orbit,storage){
 const options=createCameraOptions(storage);
 orbit.camK=options.camK;
 const section=dialog.ownerDocument.createElement("section");
 section.id="uw-camera-options";
 section.innerHTML='<h3>Camera controls</h3>'+rng("camSens","Camera sensitivity",30,200,10,"%")+ '<div class="uo-grid">'+chk("camInvX","Invert camera left and right")+chk("camInvY","Invert camera up and down")+'</div>';
 const range=section.querySelector("[data-uor]");
 range.value=Math.round(options.get("camSens")*100);
 range.nextElementSibling.textContent=range.value+"%";
 range.addEventListener("input",()=>{options.set("camSens",Number(range.value)/100);range.nextElementSibling.textContent=range.value+"%";});
 for(const input of section.querySelectorAll("[data-uo]")){
  const k=input.dataset.uo;input.checked=options.get(k);
  input.addEventListener("change",()=>options.set(k,input.checked));
 }
 dialog.querySelector("#camera-distance").closest("label").after(section);
 return options;
}
