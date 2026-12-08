// Existing codex UI regression; no browser, network, or coordinate claims.
const fs=require('node:fs');
const path=require('node:path');

function run(source,URL) {
 let count=0;
 const check=(value,label)=>{if(!value)throw new Error(label);count++};
 class El {
  constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.hidden=false;this.open=false;}
  setAttribute(k,v){this[k]=v}
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(...nodes){this.children=nodes}
  showModal(){this.open=true}
  close(){this.open=false}
  focus(){}
 }
 const document={createElement:tag=>new El(tag),body:new El('body')};
 const data=new Map([['uw-campus-codex-v1',JSON.stringify({founding:true,'other-build-stamp':true})]]);
 const localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const api=new Function('document','localStorage','URL',source.replace(/\bexport\s+(?=const |function )/g,'')+'\nreturn {LORE,RALLIES,mountCodex,routeProg,nextRallyCard};')(document,localStorage,URL);
 const ids=['suzzallo-carved-plants','allen-special-collections','gates-campus-art'];
 const cards=ids.map(id=>api.LORE.find(c=>c.id===id));
 const rally=api.RALLIES.find(r=>r.id==='art-archive-trail');
 check(cards.every(Boolean),'new cards exist');
 check(rally&&rally.stops.join('|')===ids.join('|'),'rally references cards');
 check(new Set(api.LORE.map(c=>c.id)).size===api.LORE.length,'unique IDs');
 check(api.RALLIES.every(r=>r.stops.every(id=>api.LORE.some(c=>c.id===id))),'all rally references valid');
 check(rally.story.startsWith('Fictional activity:'),'fiction disclaimer');
 const landmarks=cards.map((c,i)=>({name:c.place,x:i,z:i})); // test fixture, not geographic evidence
 const progress={state:{visited:[]}};
 const flatten=n=>[n,...n.children.flatMap(flatten)];
 let view=api.mountCodex({progress,landmarks});
 let dialog=document.body.children.at(-1);
 const find=(label,tag)=>flatten(dialog).find(n=>n.textContent===label&&(!tag||n.tag===tag));
 const click=label=>{const el=find(label,'button');if(!el||el.disabled)throw Error('Unavailable button: '+label);el.onclick()};
 view.open();check(view.count===1,'existing stamp preserved');
 click('Campus quests');click('Follow '+rally.name);
 check(view.nextTarget===landmarks[0],'first guidance target');
 click('Next quest step');click(cards[0].options[(cards[0].answer+1)%3]);
 check(view.count===1,'wrong answer no stamp');
 click(cards[0].options[cards[0].answer]);check(view.count===1,'unvisited correct answer no stamp');
 progress.state.visited.push(cards[0].place);
 click(cards[0].options[cards[0].answer]);check(view.count===2,'visited correct answer stamps');
 click(cards[0].options[cards[0].answer]);check(view.count===2,'no repeat stamp');
 check(view.nextTarget===landmarks[1],'advance next target');
 for(let i=1;i<cards.length;i++){
  progress.state.visited.push(cards[i].place);
  click('Next quest step');click(cards[i].options[cards[i].answer]);
  check(view.count===i+2,'earn stamp '+i);
 }
 check(view.nextTarget===null,'completed route clears target');
 click('Campus quests');check(!!find('3 / 3 stamps · Quest complete!'),'completion shown');
 const stored=JSON.parse(data.get('uw-campus-codex-v1'));
 check(stored.founding&&stored['other-build-stamp']&&ids.every(id=>stored[id]),'save preserves known and unknown stamps');
 view=api.mountCodex({progress,landmarks});dialog=document.body.children.at(-1);view.open();
 check(view.count===4,'reload keeps stamps');
 check(view.nextTarget===null,'completed route stays complete');
 const unavailable=api.nextRallyCard(rally,{},landmarks.slice(1));
 check(unavailable.id===ids[1],'unavailable stop skipped');
 check(api.nextRallyCard(rally,{},[])===null,'no fabricated target');
 return count;
}

console.log('Art and archive rally: '+run(fs.readFileSync(path.join(__dirname,'../systems/campus-codex.js'),'utf8'),URL)+' checks passed');
