// UW-only local snapshot adapter; no upstream player data or endpoints.
export function createExplorationSlots(progress,storage,now=Date.now){
 const slots=["1","2","3"],key=s=>"uw.exploration.slot.v1."+s;
 function clean(value){
  if(!value||!Array.isArray(value.visited)||value.visited.some(n=>typeof n!=="string")||!Number.isFinite(value.xp)||value.xp<0||!Number.isFinite(value.cash)||value.cash<0)throw Error("Invalid exploration save");
  return {visited:[...new Set(value.visited)],xp:value.xp,cash:value.cash};
 }
 function check(s){if(!slots.includes(s))throw Error("Invalid save slot");}
 function read(s){check(s);const raw=storage.getItem(key(s));if(raw===null)return null;const record=JSON.parse(raw);if(record.version!==1||!Number.isFinite(record.savedAt)||record.savedAt<0)throw Error("Invalid save version");return {slot:s,savedAt:record.savedAt,state:clean(record.state)};}
 return {slots,list(){return slots.map(slot=>{try{return read(slot)||{slot}}catch{return {slot,invalid:true}}})},save(s){check(s);storage.setItem(key(s),JSON.stringify({version:1,savedAt:now(),state:clean(progress.state)}));},load(s){const record=read(s);if(!record)throw Error("Empty save slot");progress.restore(record.state);},del(s){check(s);storage.removeItem(key(s));}};
}

// Adapted directly from SNU Online menus.js save(body), blob 9a00e5c50ea8aba2c02463572f72eb2ef9a530a3; existing gm-slots/gm-save CSS is reused.
// Only local UW exploration snapshots are supported, not whole-character or server saves.
export function renderExplorationSlots(body,{S,sub,btn,rerender,close,E}){
 const list=document.createElement("div");list.className="gm-slots";
 const slots=S.list();
 sub("Exploration progress is stored in this browser.");
 const note=document.createElement("p");note.className="note";note.setAttribute("role","status");
 const run=(fn,message,refresh=true)=>{try{fn();if(refresh)rerender();else close();}catch(e){note.textContent=message;}};
 for(const sl of S.slots){const info=slots.find(x=>x&&String(x.slot)===String(sl))||null;
   const el=document.createElement("div");el.className="gm-save";
   const saved=info&&info.state;
   el.innerHTML=`<div class="no">${sl}</div><div><div class="t">${saved?"Lv "+(Math.floor(saved.xp/200)+1)+" · "+saved.xp+" XP · "+saved.visited.length+" discoveries":info?.invalid?"Unreadable save":"Empty"}</div><div class="m">${saved?E(new Date(info.savedAt).toLocaleString("en-US")):"Save your exploration progress here."}</div></div><div class="acts"></div>`;
   const acts=el.querySelector(".acts");
   const confirm=(label,fn,pri)=>{let armed=false;const button=btn(label,()=>{if(!armed){armed=true;button.textContent="Confirm "+label.toLowerCase();return;}fn();},pri);return button;};
   const save=()=>run(()=>S.save(sl),"Could not save this slot.");
   acts.appendChild(saved||info?.invalid?confirm("Overwrite",save):btn("Save",save,true));
   if(saved)acts.appendChild(confirm("Load",()=>run(()=>S.load(sl),"Could not restore this slot.",false),true));
   if(saved||info?.invalid)acts.appendChild(confirm("Delete",()=>run(()=>S.del(sl),"Could not delete this slot.")));
   list.appendChild(el);}
 body.appendChild(list);body.appendChild(note);
 const details=document.createElement("p");details.className="note";details.textContent="Discoveries, XP and cash only. Current progress is automatically saved when you discover a landmark. Position, role, settings and multiplayer are not included.";body.appendChild(details);
}
