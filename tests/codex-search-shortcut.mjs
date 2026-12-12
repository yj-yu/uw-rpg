import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../systems/campus-codex.js',import.meta.url),'utf8');
const codex=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
// Gwanak codex-plus.js F / shortcut, scoped to the visible UW list.
function runSearchShortcut({mountCodex,LORE,RALLIES},assert){
 class El{
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.textContent='';}
  setAttribute(k,v){this[k]=v}
  append(...els){this.children.push(...els)}
  replaceChildren(...els){this.children=els}
  showModal(){this.open=true}
  close(){this.open=false}
  focus(){document.activeElement=this}
  select(){this.selected=true}
  click(){this.onclick?.()}
  addEventListener(k,f){(this.listeners??=new Map()).set(k,f)}
 }
 const priorDoc=globalThis.document,priorStorage=globalThis.localStorage;
 try{
  const doc={body:new El('body'),createElement:t=>new El(t)};
  globalThis.document=doc;globalThis.localStorage={getItem:()=>null,setItem:()=>{throw Error('unexpected save')}};
  const ui=mountCodex({progress:{state:{visited:[]}},landmarks:[]});ui.open();
  const dialog=doc.body.children[0],all=e=>[e,...e.children.flatMap(all)];
  const field=label=>all(dialog).find(e=>e['aria-label']===label);
  const button=text=>all(dialog).find(e=>e.tagName==='BUTTON'&&e.textContent===text);
  const dispatch=(key,target,extras={})=>{
   const e={key,target,preventDefault(){this.defaultPrevented=true},stopPropagation(){this.stopped=true},...extras};
   dialog.listeners?.get('keydown')?.(e);return e;
  };
  const home=field('Search campus facts'),routes=button('Campus quests');
  routes.focus();home.value='history';
  let event=dispatch('/',routes);
  assert.equal(doc.activeElement,home);assert.equal(home.selected,true);
  assert.equal(event.defaultPrevented,true);assert.equal(event.stopped,true);assert.equal(home.value,'history');
  assert.equal(home['aria-keyshortcuts'],'F /');
  for(const extras of [{ctrlKey:true},{metaKey:true},{altKey:true},{isComposing:true},{keyCode:229},{defaultPrevented:true}]){
   routes.focus();event=dispatch('F',routes,extras);assert.equal(doc.activeElement,routes);assert.equal(event.stopped,undefined);
  }
  for(const target of [home,new El('select'),new El('textarea'),Object.assign(new El('div'),{isContentEditable:true})]){
   routes.focus();event=dispatch('f',target);assert.equal(doc.activeElement,routes);assert.equal(event.stopped,undefined);
  }
  routes.onclick();const quest=field('Search campus quests');
  routes.focus();quest.value='welcome';event=dispatch('F',routes);
  assert.equal(doc.activeElement,quest);assert.equal(quest.selected,true);assert.equal(quest.value,'welcome');
  assert.equal(event.defaultPrevented,true);assert.equal(event.stopped,true);assert.equal(quest['aria-keyshortcuts'],'F /');
  const firstCard=LORE.find(c=>c.id===RALLIES[0].stops[0]);button(firstCard.title).onclick();
  const back=button('All cards');back.focus();event=dispatch('/',back);
  assert.equal(doc.activeElement,back);assert.equal(event.stopped,undefined);
  back.onclick();routes.focus();event=dispatch('f',routes);assert.equal(doc.activeElement,home);assert.equal(event.stopped,true);
  // SNU map search Enter behavior, with UW list visibility and route context.
  const enter=(input,extras={})=>{const e={key:'Enter',preventDefault(){this.defaultPrevented=true},stopPropagation(){this.stopped=true},...extras};input.onkeydown(e);return e;};
  const title=LORE[0].title;
  home.value=title;home.oninput();
  for(const extras of [{isComposing:true},{keyCode:229},{repeat:true},{ctrlKey:true},{metaKey:true},{altKey:true},{shiftKey:true}]){
   event=enter(home,extras);assert.equal(event.defaultPrevented,undefined);assert.equal(event.stopped,true);
   assert.ok(field('Search campus facts'));
  }
  home.value='not a real codex result 12345';event=enter(home);assert.equal(event.defaultPrevented,true);assert.equal(button('Back to quest list').hidden,true);
  home.value=title;event=enter(home);assert.equal(event.defaultPrevented,true);assert.equal(doc.activeElement.textContent,title);
  back.onclick();home.value=' ';event=enter(home);assert.equal(event.defaultPrevented,undefined);
  routes.onclick();const q2=field('Search campus quests');
  q2.value=RALLIES[0].name;event=enter(q2);assert.equal(event.defaultPrevented,true);assert.equal(doc.activeElement.textContent,firstCard.title);
  assert.equal(button('Back to quest list').hidden,false);button('Back to quest list').onclick();
  const q3=field('Search campus quests');assert.equal(q3.value,RALLIES[0].name);
  q3.value='not a real quest 12345';event=enter(q3);assert.equal(event.defaultPrevented,true);assert.equal(button('Back to quest list').hidden,true);
  // A route story mentioning "study break" comes before the actual card.
  // Enter should open the direct card hit, not that earlier route's first stop.
  q3.value='The Study Break';event=enter(q3);
  assert.equal(event.defaultPrevented,true);
  assert.equal(doc.activeElement.textContent,'The Study Break');
  button('Back to quest list').onclick();
  const q4=field('Search campus quests'),questFilter=field('Filter campus quests');
  assert.equal(q4.value,'The Study Break');
  // A hidden direct hit must never be opened, and clearing the filter must
  // restore the direct result without keeping a stale button from a prior list.
  questFilter.value='completed';questFilter.onchange();q4.focus();event=enter(q4);
  assert.equal(doc.activeElement,q4);
  assert.equal(button('Back to quest list').hidden,true);
  questFilter.value='all';questFilter.onchange();event=enter(q4);
  assert.equal(doc.activeElement.textContent,'The Study Break');
  back.onclick();
  // The home codex and quest list must accept the same separated search terms.
  // Use a real existing UW card, with place and fact terms in reverse order.
  const target=LORE.find(c=>c.id==='suzzallo-window-watermarks');
  home.value='  WATERMARKS    suzzallo  ';home.oninput();
  assert.equal(field('Filter history stamps').value,'all');
  assert.equal(field('Filter campus fact categories').value,'all');
  const visibleRows=all(dialog).filter(e=>e.className==='gm-sec'&&e.style.display!=='none');
  assert.equal(visibleRows.length,1);
  assert.equal(visibleRows[0].children[0].textContent,target.title);
  event=enter(home);assert.equal(event.defaultPrevented,true);
  assert.equal(doc.activeElement.textContent,target.title);
  back.onclick();assert.equal(home.value,'  WATERMARKS    suzzallo  ');
  const categoryFilter=field('Filter campus fact categories');
  categoryFilter.value='Nature';categoryFilter.onchange();home.focus();event=enter(home);
  assert.equal(doc.activeElement,home);
  assert.equal(all(dialog).filter(e=>e.className==='gm-sec'&&e.style.display!=='none').length,0);
  categoryFilter.value='all';categoryFilter.onchange();
  event=enter(home);assert.equal(doc.activeElement.textContent,target.title);
  back.onclick();home.value='watermarks impossible-token';home.oninput();
  assert.equal(all(dialog).filter(e=>e.className==='gm-sec'&&e.style.display!=='none').length,0);
  // Exact titles outrank earlier broad fact matches in both visible lists.
  for(const id of ['wday','meany-studio','suzzallo-map-collection']){
   const card=LORE.find(c=>c.id===id);
   home.value='  '+card.title.toUpperCase().replaceAll(' ','   ')+'  ';
   event=enter(home);assert.equal(event.defaultPrevented,true);
   assert.equal(doc.activeElement.textContent,card.title);back.onclick();
  }
  const mapCard=LORE.find(c=>c.id==='suzzallo-map-collection');
  categoryFilter.value='Campus life';categoryFilter.onchange();home.value=mapCard.title;
  event=enter(home);assert.equal(doc.activeElement.textContent,'A Map for a New Husky');back.onclick();
  categoryFilter.value='all';categoryFilter.onchange();
  routes.onclick();
  for(const id of ['meany-studio','suzzallo-map-collection']){
   const card=LORE.find(c=>c.id===id),input=field('Search campus quests');
   input.value=' '+card.title.toUpperCase().replaceAll(' ','  ')+' ';
   event=enter(input);assert.equal(event.defaultPrevented,true);
   assert.equal(doc.activeElement.textContent,card.title);
   button('Back to quest list').onclick();
  }
  back.onclick();
  button('Close').onclick();routes.focus();event=dispatch('/',routes);assert.equal(doc.activeElement,routes);assert.equal(event.stopped,undefined);
 }finally{globalThis.document=priorDoc;globalThis.localStorage=priorStorage}
}
runSearchShortcut(codex,assert);
console.log('Codex search shortcuts passed');
