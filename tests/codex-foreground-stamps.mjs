import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../systems/campus-codex.js',import.meta.url),'utf8');
const codex=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));

// Regression: foreground stamp sync must not rebuild the SNU-derived codex UI.
export function runForegroundStampSync({mountCodex,LORE,RALLIES},assert){
 class El{
  constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';}
  setAttribute(k,v){this[k]=v}
  append(...els){this.children.push(...els)}
  replaceChildren(...els){this.children=els}
  showModal(){this.open=true}
  close(){this.open=false;this.listeners?.get('close')?.()}
  focus(){document.activeElement=this}
  addEventListener(k,f){(this.listeners??=new Map()).set(k,f)}
 }
 const priorDoc=globalThis.document,priorStorage=globalThis.localStorage;
 const key='uw-campus-codex-v1',active='uw-campus-codex-active-v1';
 const all=e=>[e,...e.children.flatMap(all)];
 try{
  for(const mapped of [true,false]){
   const values=new Map([[key,JSON.stringify({'future-stamp':true})],[active,'welcome']]);
   const winEvents=new Map(),docEvents=new Map();let tick;
   const win={addEventListener:(k,f)=>winEvents.set(k,f),removeEventListener:k=>winEvents.delete(k),setInterval:f=>{tick=f;return 1},clearInterval:()=>{}};
   const doc={body:new El('body'),createElement:t=>new El(t),defaultView:win,visibilityState:'visible',addEventListener:(k,f)=>docEvents.set(k,f),removeEventListener:k=>docEvents.delete(k)};
   globalThis.document=doc;globalThis.localStorage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
   const landmarks=mapped?[{name:'The Quad'},{name:'Odegaard Undergraduate Library'},{name:'Husky Union Building'}]:[];
   const ui=mountCodex({progress:{state:{visited:[]}},landmarks});ui.open();
   const root=doc.body.children[0],find=(tag,t)=>all(root).find(e=>e.tag===tag&&(t===undefined||e.textContent===t));
   const card=LORE.find(c=>c.id==='founding'),row=all(root).find(e=>e.className==='gm-sec'&&e.children[0].textContent===card.title);
   const input=find('input'),filter=find('select');
   input.value=card.title;input.oninput();filter.value='missing';filter.onchange();input.focus();
   assert.equal(row.style.display,'');assert.equal(ui.count,0);
   const sameButton=row.children[0];
   values.set(key,JSON.stringify({'future-stamp':true,founding:true,quad:true}));
   doc.visibilityState='hidden';tick();assert.equal(ui.count,0);
   doc.visibilityState='visible';docEvents.get('visibilitychange')();
   assert.equal(ui.count,2);
   assert.equal(row.children[0],sameButton);
   assert.equal(sameButton.textContent,'✓ '+card.title);
   assert.equal(row.children[1].textContent,'History · Collected');
   assert.equal(row.style.display,'none');
   assert.equal(find('p','0 matching cards')?.textContent,'0 matching cards');
   assert.equal(find('p','2 / '+LORE.length+' history stamps')?.textContent,'2 / '+LORE.length+' history stamps');
   assert.equal(doc.activeElement,input);assert.equal(input.value,card.title);assert.equal(filter.value,'missing');
   if(mapped)assert.equal(ui.nextTarget.name,'Odegaard Undergraduate Library');
   filter.value='collected';filter.onchange();assert.equal(row.style.display,'');
   values.set(key,JSON.stringify({'future-stamp':true,founding:true,quad:true,odegaard:true}));
   winEvents.get('focus')();assert.equal(ui.count,3);
   if(mapped)assert.equal(ui.nextTarget.name,'Husky Union Building');
   assert.equal(values.get(key),JSON.stringify({'future-stamp':true,founding:true,quad:true,odegaard:true}));
   find('button','Close').onclick();assert.equal(winEvents.size,1);assert.ok(winEvents.has('storage'));assert.equal(docEvents.size,0);
  }


 // User input may run before the cross-tab storage event reaches the window.
 {
  const values=new Map([[active,'welcome']]);let writes=0;
  const doc={body:new El('body'),createElement:t=>new El(t)};
  globalThis.document=doc;globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>{writes++;values.set(k,v)}};
  const route=RALLIES.find(r=>r.id==='welcome'),cards=route.stops.map(id=>LORE.find(c=>c.id===id));
  const ui=mountCodex({progress:{state:{visited:[]}},landmarks:cards.map(c=>({name:c.place}))});ui.open();
  const root=doc.body.children[0],find=(tag,t)=>all(root).find(e=>e.tag===tag&&(t===undefined||e.textContent===t));
  const field=label=>all(root).find(e=>e['aria-label']===label);
  const card=cards[0],row=all(root).find(e=>e.className==='gm-sec'&&e.children[0].textContent===card.title),button=row.children[0];
  const search=field('Search campus facts'),filter=field('Filter history stamps');
  search.value=card.title;search.oninput();search.focus();
  values.set(key,JSON.stringify({[card.id]:true,'future-stamp':true}));
  filter.value='collected';filter.onchange();
  assert.equal(ui.count,1);assert.equal(row.style.display,'');assert.equal(row.children[0],button);
  assert.equal(button.textContent,'✓ '+card.title);assert.equal(doc.activeElement,search);
  find('button','Campus quests').onclick();
  const questSearch=field('Search campus quests'),questFilter=field('Filter campus quests');
  questSearch.value=route.name;questSearch.oninput();questSearch.focus();
  const questRow=all(root).find(e=>e.className==='gm-sec'&&e.children[0].textContent===route.name);
  values.set(key,JSON.stringify(Object.assign({'future-stamp':true},Object.fromEntries(cards.map(c=>[c.id,true])))));
  questFilter.value='completed';questFilter.onchange();
  assert.equal(ui.count,cards.length);assert.equal(ui.nextTarget,null);assert.equal(questRow.style.display,'');
  assert.equal(doc.activeElement,questSearch);assert.equal(questSearch.value,route.name);
  assert.ok(all(questRow).some(e=>e.textContent.includes('Quest complete!')));
  assert.equal(writes,0);assert.equal(JSON.parse(values.get(key))['future-stamp'],true);
 }
 }finally{globalThis.document=priorDoc;globalThis.localStorage=priorStorage}
}

runForegroundStampSync(codex,assert);
console.log('Codex foreground stamp reconciliation passed');
