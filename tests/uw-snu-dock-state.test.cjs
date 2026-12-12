// Actual menu initialization and HUD callback registrations, with DOM doubles.
// Real focus, pointer delivery and stacking require separate browser tests.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const menu=read('systems/ui/gwanak-menu-adapter.js'),hud=read('systems/ui/gwanak-hud-adapter.js');
function setup(){
 const nodes=new Map();
 function el(){return {hidden:false,dataset:{},style:{setProperty(){}},children:[],setAttribute(){},addEventListener(){},focus(){},append(...a){this.children.push(...a)},appendChild(a){this.append(a);return a},remove(){},replaceChildren(){this.children=[]},querySelector(){return el()},querySelectorAll(){return []},getBoundingClientRect(){return {width:0,height:0,left:0,top:0}}};}
 const document={body:el(),createElement:el,getElementById(id){if(!nodes.has(id))nodes.set(id,el());return nodes.get(id)},querySelector(){return null}};
 const window={},UWRPG={keys:new Set(),getVisited:()=>new Set(),questProgress:()=>[],buildingName:()=>''};
 const w={progress:{state:{xp:0},rank:1},uiPaused:false,D:{b:[],poi:[]},avatar:{position:{x:0,z:0}}};
 new Function('window','document','UWRPG','addEventListener','location','setTimeout','innerWidth','URLSearchParams','devicePixelRatio',menu)(window,document,UWRPG,()=>{},{search:'?review=1'},f=>f(),1000,URLSearchParams,1);
 UWRPG.initGwanakUI(w);
 const helpers=hud.slice(hud.indexOf('function openQuests()'),hud.indexOf('function buildBar()'));
 const items=hud.match(/const items=\[([\s\S]*?)\];/);
 assert.ok(helpers.includes('function openCharacter()')&&items);
 const buttons=new Function('window','click','more','help',helpers+'return ['+items[1]+'];')(window,()=>{},()=>{},()=>{});
 return {window,w,press:id=>buttons.find(b=>b[0]===id)[4](),keys:UWRPG.keys};
}
test('menu remembers last tab and closes',()=>{
 const {window,w,press}=setup();press('hx-menu');assert.equal(window.GameMenu.isOpen,true);assert.equal(w.uiPaused,true);
 press('hx-quest');assert.equal(window.GameMenu.tab,'quests');press('hx-menu');assert.equal(window.GameMenu.isOpen,false);assert.equal(w.uiPaused,false);
 press('hx-menu');assert.equal(window.GameMenu.tab,'quests');press('hx-menu');assert.equal(w.uiPaused,false);
});
test('quest and character toggle active tabs',()=>{
 const {window,w,press}=setup();press('hx-quest');assert.equal(window.GameMenu.tab,'quests');press('hx-char');assert.equal(window.GameMenu.tab,'char');
 assert.equal(window.GameMenu.isOpen,true);press('hx-char');assert.equal(window.GameMenu.isOpen,false);press('hx-quest');press('hx-quest');assert.equal(w.uiPaused,false);
});
test('map toggles and clears held keys',()=>{
 const {window,w,press,keys}=setup();keys.add('w');press('hx-map');assert.equal(window.__ui.mapOpen,true);assert.equal(keys.size,0);assert.equal(w.uiPaused,true);
 press('hx-map');assert.equal(window.__ui.mapOpen,false);assert.equal(w.uiPaused,false);
});
test('map and menu are mutually exclusive',()=>{
 const {window,w,press}=setup();press('hx-map');press('hx-quest');assert.equal(window.__ui.mapOpen,false);assert.equal(window.GameMenu.isOpen,true);assert.equal(w.uiPaused,true);
 press('hx-map');assert.equal(window.GameMenu.isOpen,false);assert.equal(window.__ui.mapOpen,true);assert.equal(w.uiPaused,true);
 press('hx-map');assert.equal(w.uiPaused,false);
});
test('hidden map close does not resume open menu',()=>{
 const {window,w,press}=setup();press('hx-map');press('hx-map');press('hx-menu');window.__ui.closeMap();assert.equal(w.uiPaused,true);assert.equal(window.GameMenu.isOpen,true);
});
test('direct menu API closes open map',()=>{
 const {window,w}=setup();window.__ui.openMap();window.GameMenu.open('char');assert.equal(window.__ui.mapOpen,false);assert.equal(w.uiPaused,true);
 window.GameMenu.close();assert.equal(w.uiPaused,false);
});
test('dock tolerates missing APIs',()=>{
 const {window,press}=setup();delete window.GameMenu;delete window.__ui;
 for(const id of ['hx-menu','hx-map','hx-quest','hx-char'])press(id);
});
