// Local exploration progression; never sends player data to a server.
const KEY='uw-rpg-exploration-v1';
// SNU rpg-deep.js save/read/load/del slot pattern, adapted to UW exploration only.
function validateExploration(s){
 if(!s||!Array.isArray(s.visited)||s.visited.some(x=>typeof x!=='string'||!x.trim()))return null;
 if(!Number.isSafeInteger(s.xp)||s.xp<0||!Number.isSafeInteger(s.cash)||s.cash<0)return null;
 return {visited:[...new Set(s.visited)],xp:s.xp,cash:s.cash};
}
function createExplorationSlots(progress,storage=()=>globalThis.localStorage,now=()=>new Date()){
 const FORMAT='uw-rpg-exploration-slot',VERSION=1,SLOTS=['1','2','3'];
 const KEY=slot=>'uw.exploration.slot.v1.'+slot;
 function validate(o){return !!o&&o.format===FORMAT&&o.version===VERSION&&typeof o.savedAt==='string'&&Number.isFinite(Date.parse(o.savedAt))&&!!validateExploration(o.progress);}
 function read(slot){
  if(!SLOTS.includes(slot))return {slot,status:'invalid'};
  try{const raw=storage().getItem(KEY(slot));if(raw===null)return {slot,status:'empty'};
   let j;try{j=JSON.parse(raw)}catch{return {slot,status:'invalid'}}
   return validate(j)?{slot,status:'ready',savedAt:j.savedAt,progress:validateExploration(j.progress)}:{slot,status:'invalid'};
  }catch{return {slot,status:'unavailable'}}
 }
 function save(slot){if(!SLOTS.includes(slot))return false;try{
  const snapshot=validateExploration(progress.state);if(!snapshot)return false;
  storage().setItem(KEY(slot),JSON.stringify({format:FORMAT,version:VERSION,savedAt:now().toISOString(),progress:snapshot}));return true;
 }catch{return false}}
 function load(slot){const j=read(slot);return j.status==='ready'&&progress.restore(j.progress);}
 function del(slot){if(!SLOTS.includes(slot))return false;try{storage().removeItem(KEY(slot));return true}catch{return false}}
 return {slots:['auto',...SLOTS],read,save,load,del,list(){return [{slot:'auto',status:'live',progress:validateExploration(progress.state)},...SLOTS.map(read)]}};
}
export function createProgress(landmarks){
 let state={visited:[],cash:0,xp:0};
 try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&Array.isArray(s.visited)){state.visited=s.visited.filter(x=>typeof x==='string');state.cash=Number.isFinite(s.cash)?Math.max(0,s.cash):0;state.xp=Number.isFinite(s.xp)?Math.max(0,s.xp):0}}catch{}
 let notice='',ttl=0;
 function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{}}
 function update(dt,pos){
  ttl=Math.max(0,ttl-dt);
  for(const p of landmarks){if(state.visited.includes(p.name)||Math.hypot(pos.x-p.x,pos.z-p.z)>24)continue;state.visited.push(p.name);state.cash+=25;state.xp+=100;notice='Discovered '+p.name+' · +100 XP · +$25';ttl=5;save()}
 }
 // Persist first, then replace live state. A denied write must not erase progress.
 function restore(snapshot){const next=validateExploration(snapshot);if(!next)return false;
  try{localStorage.setItem(KEY,JSON.stringify(next))}catch{return false}
  state=next;notice='';ttl=0;return true;
 }
 const progress={update,restore,get state(){return state},get notice(){return ttl>0?notice:''},get rank(){return Math.floor(state.xp/200)+1}};
 progress.slots=createExplorationSlots(progress);return progress;
}
export function createWanted(){
 let level=0,quiet=0,reason='';
 return {report(message){level=Math.min(3,level+1);quiet=30;reason=message},update(dt){if(level){quiet-=dt;if(quiet<=0){level--;quiet=level?20:0;if(!level)reason=''}}},reset(){level=0;quiet=0;reason=''},get level(){return level},get reason(){return reason}};
}
