// Local exploration progression; never sends player data to a server.
const KEY='uw-rpg-exploration-v1';
export function createProgress(landmarks){
 let state={visited:[],cash:0,xp:0};
 try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&Array.isArray(s.visited)){state.visited=s.visited.filter(x=>typeof x==='string');state.cash=Number.isFinite(s.cash)?Math.max(0,s.cash):0;state.xp=Number.isFinite(s.xp)?Math.max(0,s.xp):0}}catch{}
 let notice='',ttl=0;
 function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{}}
 function update(dt,pos){
  ttl=Math.max(0,ttl-dt);
  for(const p of landmarks){if(state.visited.includes(p.name)||Math.hypot(pos.x-p.x,pos.z-p.z)>24)continue;state.visited.push(p.name);state.cash+=25;state.xp+=100;notice='Discovered '+p.name+' · +100 XP · +$25';ttl=5;save()}
 }
 function restore(snapshot){
  if(!snapshot||!Array.isArray(snapshot.visited)||snapshot.visited.some(n=>typeof n!=='string')||!Number.isFinite(snapshot.cash)||snapshot.cash<0||!Number.isFinite(snapshot.xp)||snapshot.xp<0)throw Error('Invalid exploration snapshot');
  const next={visited:[...new Set(snapshot.visited)],cash:snapshot.cash,xp:snapshot.xp};
  // Persist first: a failed storage write must leave the current game untouched.
  localStorage.setItem(KEY,JSON.stringify(next));state=next;notice='Exploration progress restored';ttl=5;
 }
 return {update,restore,get state(){return state},get notice(){return ttl>0?notice:''},get rank(){return Math.floor(state.xp/200)+1}};
}
export function createWanted(){
 let level=0,quiet=0,reason='';
 return {report(message){level=Math.min(3,level+1);quiet=30;reason=message},update(dt){if(level){quiet-=dt;if(quiet<=0){level--;quiet=level?20:0;if(!level)reason=''}}},reset(){level=0;quiet=0;reason=''},get level(){return level},get reason(){return reason}};
}
