// Local exploration progression; never sends player data to a server.
// District dispatch: ordered target and timed-run pattern from Gwanak tour.js
// (blob f1f9ae881551dce21410b9e34aba93e9acadbcb1, nextStop/segStep).
// Original English fictional missions; only existing mapped exterior stops.
export const DISTRICT_JOBS=[
 {id:'trail-mixup',district:'Seattle outdoors',title:'Trail Mix-Up',stops:['Burke-Gilman Trail','The Quad','Burke-Gilman Trail'],seconds:360,cash:55,xp:90,banter:'A fictional walking club has confused trail mix with a trail map. Check in at the Quad and return to the trail before snack time. Share the path and yield to others.',source:'https://kingcounty.gov/en/dept/dnrp/nature-recreation/parks-recreation/king-county-parks/trails/leafline-trails/burke-gilman'},
 {id:'ave-loop',district:'U District',title:'The Foam Identity',stops:['The Ave','The Quad','Burke-Gilman Trail','The Ave'],seconds:420,cash:70,xp:100,banter:'A fictional coffee courier has lost the receipt, the plot and possibly the lid. Collect three checkpoints and return to the Ave. Mind the pedestrians.',source:'https://www.washington.edu/visit/exploring-seattle/'},
 {id:'street-fair',district:'U District',title:'Street Fair Soundcheck',stops:['The Ave','Husky Union Building','The Quad'],seconds:240,cash:55,xp:90,banter:'The imaginary indie band has a soundcheck, a poster and absolutely no spare cables. Get the festival supplies across campus.',source:'https://udistrictseattle.com/streetfair/about/history'},
 {id:'burke-run',district:'Seattle outdoors',title:'Burke-Gilman Coffee Run',stops:['Burke-Gilman Trail','Paul G. Allen Center','Husky Union Building'],seconds:210,cash:50,xp:85,banter:'A fictional trail runner ordered coffee for a lab meeting. The espresso is on a deadline. Stay on public paths.',source:'https://www.washington.edu/visit/exploring-seattle/'},
 {id:'purple-friday',district:'UW Campus',title:'Purple Friday Express',stops:['The Quad','Husky Union Building','Odegaard Undergraduate Library'],seconds:150,cash:40,xp:75,banter:'A fictional student club forgot its purple decorations. Get the supplies there before the group photo.',source:'https://nstp.uw.edu/connect-through-academics/shared-content-programs/traditions/'},
 {id:'quad-coffee',district:'UW Campus',title:'Coffee Before Citations',stops:['The Quad','Odegaard Undergraduate Library','Husky Union Building'],seconds:180,cash:35,xp:60,banter:'Three meetings. One coffee. Zero peer reviews. Deliver the imaginary coffee order before it becomes an iced drink.',source:'https://lib.uw.edu/location/odegaard-undergraduate-library/'},
 {id:'poster-panic',district:'UW Research',title:'Poster Panic',stops:['Husky Union Building','Paul G. Allen Center','Bill & Melinda Gates Center'],seconds:150,cash:45,xp:80,banter:'The poster is final_final_v7. Please deliver the imaginary proof before someone changes the font again.',source:'https://www.cs.washington.edu/who-we-are/'},
 {id:'village-receipts',district:'University Village',title:'Return of the Receipts',stops:['University Village Promenade','Burke-Gilman Trail','University Village Promenade'],seconds:600,cash:80,xp:110,banter:'A fictional shopper has lost a receipt long enough to qualify as a dissertation. Collect the trail checkpoint and return to the promenade. Keep it on public paths.',source:'https://uvillage.com/about/'},
 {"id":"ai2-field-notes","district":"Ai2 Northlake","title":"Peer Review, Peer Pressure","stops":["Ai2 Research Walk — Burke-Gilman Trail","Ai2 Research Walk — Northlake Sidewalk","Ai2 Research Walk — Waterway 15","Ai2 Research Walk — Burke-Gilman Trail"],"seconds":600,"cash":65,"xp":100,"banter":"A fictional researcher has three field notes, two reviewers and one missing clipboard. Collect the public-path checkpoints and return to the trail. Yield to others; no building access is required.","source":"https://allenai.org/about"},
 {id:'citation-needed',district:'UW Campus',title:'Citation Needed',stops:['Odegaard Undergraduate Library','The Quad','Husky Union Building','Odegaard Undergraduate Library'],seconds:300,cash:60,xp:95,banter:'A fictional study group has a bibliography with three authors, zero page numbers and one suspiciously confident footnote. Collect exterior checkpoint notes and return to the library. No building entry is required.',source:'https://lib.uw.edu/location/odegaard-undergraduate-library/'},
 {"id":"bag-to-the-future","district":"University Village","title":"Bag to the Future","stops":["University Village Promenade","Husky Union Building","The Ave","University Village Promenade"],"seconds":720,"cash":90,"xp":120,"banter":"A fictional shopper bought a reusable bag to carry the other reusable bags. Take the imaginary campus order to the HUB, collect the receipt on the Ave, and return to the promenade. Keep to public paths; no shop entry required.","source":"https://www.washington.edu/visit/exploring-seattle/"},
 // Original UW fiction; real service locations verified in the UW Student Guide.
 {id:'orientation-overload',district:'UW Campus',title:'Orientation Overload',stops:['Mary Gates Hall','Odegaard Undergraduate Library','Husky Union Building'],seconds:240,cash:50,xp:85,banter:'A fictional orientation volunteer has three checklists and only two hands. Collect the imaginary advising note at Mary Gates Hall, the visitor map at Odegaard, and deliver the welcome packet at the HUB. The real UW Student Guide lists undergraduate advising at Mary Gates Hall, the Visitor Center at Odegaard and the Student Activities Office at the HUB. Exterior checkpoints only; no real appointment or campus event is implied.',source:'https://www.washington.edu/students/servicesforstudents/'}
];
// Best times already persist in v1 saves. Derive medals and reputation rather than
// maintaining a second counter that can be duplicated by replay or save migration.
// One point per completed job, plus one for silver and one for gold.
export function dispatchMedal(job,best){
 if(!Number.isFinite(best)||best<0||best>job.seconds)return null;
 return best<=job.seconds*.5?'Gold':best<=job.seconds*.75?'Silver':'Bronze';
}
export function districtReputation(records,district){
 return DISTRICT_JOBS.filter(j=>j.district===district).reduce((sum,j)=>{
  const medal=dispatchMedal(j,records?.[j.id]);
  return sum+(medal==='Gold'?3:medal==='Silver'?2:medal==='Bronze'?1:0);
 },0);
}
const KEY='uw-rpg-exploration-v1';
// SNU rpg-deep.js save/read/load/del slot pattern, adapted to UW exploration only.
function validateExploration(s){
 if(!s||!Array.isArray(s.visited)||s.visited.some(x=>typeof x!=='string'||!x.trim()))return null;
 if(!Number.isSafeInteger(s.xp)||s.xp<0||!Number.isSafeInteger(s.cash)||s.cash<0)return null;
 const dispatch={};
 if(s.dispatch!==undefined){
  if(!s.dispatch||typeof s.dispatch!=='object'||Array.isArray(s.dispatch))return null;
  for(const j of DISTRICT_JOBS){
   if(!Object.hasOwn(s.dispatch,j.id))continue;
   const t=s.dispatch[j.id];if(!Number.isFinite(t)||t<0||t>j.seconds)return null;
   dispatch[j.id]=t;
  }
 }
 const result={visited:[...new Set(s.visited)],xp:s.xp,cash:s.cash,dispatch};
 if(s.bloomNote==='sampled'||s.bloomNote==='filed')result.bloomNote=s.bloomNote;
 return result;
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
 let state={visited:[],cash:0,xp:0,dispatch:{}};
 // Recover fields independently, following KAIST rpg.js (blob f38de051d61dbac604c752e4193b2b70d366bca4).
 // A damaged discovery list must not erase the one-time dispatch reward ledger.
 try{
  const s=JSON.parse(localStorage.getItem(KEY)||'null');
  if(s&&typeof s==='object'&&!Array.isArray(s)){
   if(s.bloomNote==='sampled'||s.bloomNote==='filed')state.bloomNote=s.bloomNote;
   if(Array.isArray(s.visited))state.visited=[...new Set(s.visited.filter(x=>typeof x==='string'))];
   state.cash=Number.isFinite(s.cash)?Math.max(0,s.cash):0;
   state.xp=Number.isFinite(s.xp)?Math.max(0,s.xp):0;
   if(s.dispatch&&typeof s.dispatch==='object'&&!Array.isArray(s.dispatch)){
    for(const j of DISTRICT_JOBS){const t=s.dispatch[j.id];if(Number.isFinite(t)&&t>=0&&t<=j.seconds)state.dispatch[j.id]=t}
   }
  }
 }catch{}
 let notice='',ttl=0,job=null,lastPosition=null;
 function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{}}
 function say(message){notice=message;ttl=5;}
 function point(name){return landmarks.find(p=>p.name===name&&Number.isFinite(p.x)&&Number.isFinite(p.z));}
 // Closely spaced real map anchors must not share a pickup/checkpoint circle.
 // Keep ordinary 24 m arrival tolerance, but shrink adjacent circles to one
 // third of their separation. Coincident or effectively identical stops fail closed.
 function checkpointRadius(j,index){
  const p=point(j.stops[index]);if(!p)return 0;
  let radius=24;
  for(const n of [index-1,index+1])if(n>=0&&n<j.stops.length){
   const q=point(j.stops[n]);if(!q)return 0;
   radius=Math.min(radius,Math.hypot(p.x-q.x,p.z-q.z)/3);
  }
  return radius;
 }
 function available(j){return j.stops.length>1&&j.stops.every((n,i)=>!!point(n)&&checkpointRadius(j,i)>=1);}
 function startJob(id){const j=DISTRICT_JOBS.find(x=>x.id===id);if(job||!j||!available(j))return false;job={def:j,index:0,elapsed:0};say('Dispatch accepted. Pick up at '+j.stops[0]);return true;}
 function cancelJob(){if(!job)return false;job=null;say('Dispatch cancelled. No reward.');return true;}
 function updateJob(dt,pos){
  if(!job)return;
  const {def,index}=job,target=point(def.stops[index]);
  if(!target){cancelJob();return;}
  if(index>0){if(job.last&&Math.hypot(pos.x-job.last.x,pos.z-job.last.z)>40){job=null;say('Dispatch interrupted by a position reset. Try again.');return;}job.elapsed+=dt;if(job.elapsed>def.seconds){job=null;say('Delivery expired. Even the coffee has given up. Try again.');return;}}
  job.last={x:pos.x,z:pos.z};
  if(Math.hypot(pos.x-target.x,pos.z-target.z)>checkpointRadius(def,index))return;
  job.index++;
  if(job.index<def.stops.length){job.split={index:index+1,elapsed:job.elapsed,until:job.elapsed+3};say((index===0?'Package collected':'Checkpoint cleared')+' · Next: '+def.stops[job.index]);return;}
  const first=!Object.hasOwn(state.dispatch,def.id),elapsed=Math.round(job.elapsed*10)/10;
  const before=districtReputation(state.dispatch,def.district),previous=state.dispatch[def.id];
  if(first||elapsed<state.dispatch[def.id])state.dispatch[def.id]=elapsed;
  if(first){state.cash+=def.cash;state.xp+=def.xp;}
  const medal=dispatchMedal(def,state.dispatch[def.id]),gain=districtReputation(state.dispatch,def.district)-before;
  const result=first?'+'+def.xp+' XP · +$'+def.cash:elapsed<previous?'New personal best! '+elapsed.toFixed(1)+'s · '+(previous-elapsed).toFixed(1)+'s faster':elapsed===previous?'Personal best matched · '+elapsed.toFixed(1)+'s':elapsed.toFixed(1)+'s · Best '+previous.toFixed(1)+'s';
  job=null;save();say('Dispatch complete! '+medal+' · '+result+(gain?' · '+def.district+' reputation +'+gain:''));
 }
 function update(dt,pos){
  if(!Number.isFinite(dt)||dt<=0||!Number.isFinite(pos?.x)||!Number.isFinite(pos?.z))return;
  lastPosition={x:pos.x,z:pos.z};ttl=Math.max(0,ttl-dt);
  for(const p of landmarks){if(!Number.isFinite(p.x)||!Number.isFinite(p.z)||state.visited.includes(p.name)||Math.hypot(pos.x-p.x,pos.z-p.z)>24)continue;state.visited.push(p.name);state.cash+=25;state.xp+=100;say('Discovered '+p.name+' · +100 XP · +$25');save()}
  updateJob(dt,pos);
 }
 // Restore exploration and the corresponding best times together so that
 // first-dispatch rewards cannot be granted twice on a loaded save.
 function restore(snapshot){
  const next=validateExploration(snapshot);if(!next||job)return false;
  if(snapshot.dispatch===undefined)next.dispatch={...state.dispatch};
  try{localStorage.setItem(KEY,JSON.stringify(next))}catch{return false}
  state=next;notice='';ttl=0;return true;
 }
 // Branch sampling and filing use the same location and reward ledger as discoveries.
 const near=name=>{const p=point(name);return !!p&&!!lastPosition&&Math.hypot(lastPosition.x-p.x,lastPosition.z-p.z)<=24;};
 function recordBloomSample(){
  if(state.bloomNote||!near('The Quad'))return false;
  state.bloomNote='sampled';save();return true;
 }
 function fileBloomNote(){
  if(state.bloomNote!=='sampled'||!near('Red Square'))return false;
  state.bloomNote='filed';state.xp+=50;save();say('Quad field note filed · +50 XP');return true;
 }
 const progress={recordBloomSample,fileBloomNote,restore,update,startJob,cancelJob,available,get state(){return state},get position(){return lastPosition},get job(){return job?{id:job.def.id,title:job.def.title,next:job.def.stops[job.index],pickedUp:job.index>0,remaining:Math.max(0,job.def.seconds-job.elapsed)}:null},get jobTarget(){return job?point(job.def.stops[job.index]):null},get notice(){if(job){const count=(job.index+1)+'/'+job.def.stops.length;const split=job.split&&job.elapsed<job.split.until?(job.split.index===1?' · Package collected':' · Split '+job.split.elapsed.toFixed(1)+'s'):'';const best=state.dispatch[job.def.id],pb=Number.isFinite(best)?' · PB '+best.toFixed(1)+'s':'';return (job.index?'Dispatch · '+Math.ceil(Math.max(0,job.def.seconds-job.elapsed))+'s · ':'Dispatch pickup · ')+count+' · '+job.def.stops[job.index]+split+pb;}return ttl>0?notice:''},get rank(){return Math.floor(state.xp/200)+1}};
 progress.slots=createExplorationSlots(progress);
 return progress;
}
// Fictional campus-security heat. KAIST wanted.js (blob 84938a7dd05625a994eef93e5a49f20666cb691b)
// resets its search clock on a report and clears all state at zero heat. UW has
// no patrol sight/dispatch adapter yet, so this is only a local cooldown.
export function createWanted(){
 let level=0,quiet=0,reason='';
 function reset(){level=0;quiet=0;reason='';}
 return {
  report(message){level=Math.min(3,level+1);quiet=30;reason=message},
  update(dt){
   if(!level||!Number.isFinite(dt)||dt<=0)return;
   quiet-=dt;
   while(level&&quiet<=0){
    level--;
    if(level)quiet+=20;
    else reset();
   }
  },
  reset,
  get level(){return level},
  get reason(){return reason},
  get remaining(){return Math.max(0,quiet)},
  get notice(){return level?'Fictional security: '+reason+' · Heat drops in '+Math.ceil(quiet)+'s':''}
 };
}
