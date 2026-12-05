// Deterministic DOM/timer regression test; no browser or network required.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../systems/ui/gwanak-hud-adapter.js'),'utf8');
test('SNU mobile tooltip: labels, input isolation, cancellation and desktop safety',()=>{
 const listeners={},globalListeners={},elements={},timers=new Map();
 let now=0,seq=0,small=true;
 const add=(o,k,f)=>(o[k]??=[]).push(f);
 const append=e=>{elements[e.id]=e};
 const document={getElementById:id=>elements[id],createElement:()=>({style:{},setAttribute(){},offsetWidth:100,offsetHeight:20}),head:{appendChild:append},body:{appendChild:append},addEventListener:(k,f)=>add(listeners,k,f)};
 const setTimeout=(f,ms)=>{timers.set(++seq,{f,t:now+ms});return seq};
 const clearTimeout=id=>timers.delete(id);
 const advance=ms=>{let end=now+ms;while(true){let a=[...timers].filter(([i,v])=>v.t<=end).sort((a,b)=>a[1].t-b[1].t)[0];if(!a)break;now=a[1].t;timers.delete(a[0]);a[1].f()}now=end};
 const btn=label=>({isConnected:true,closest(){return this},getAttribute:()=>label,querySelector:()=>null,getBoundingClientRect:()=>({left:10,top:50,bottom:90,width:40})});
 const a=btn('Map'),b=btn('Settings');
 const event=(k,target=a,extra={})=>{const e={target,pointerType:'touch',pointerId:1,isPrimary:true,button:0,clientX:10,clientY:10,detail:1,preventDefault(){this.prevented=true},stopImmediatePropagation(){this.stopped=true},...extra};for(const f of listeners[k]||[])f(e);return e};
 const UWRPG={};
 vm.runInNewContext(source,{UWRPG,document,matchMedia:()=>({get matches(){return small}}),addEventListener:(k,f)=>add(globalListeners,k,f),setTimeout,clearTimeout,innerWidth:375,navigator:{}});
 UWRPG.initPhoneTooltips();UWRPG.initPhoneTooltips();assert.equal(listeners.pointerdown.length,1);
 event('pointerdown');advance(449);assert.ok(!elements['ph-tip']);event('pointerup');assert.ok(!event('click').prevented);
 event('pointerdown');advance(450);assert.equal(elements['ph-tip'].textContent,'Map');assert.ok(!elements['ph-tip'].hidden);
 event('pointerup');assert.ok(!event('click',b).prevented);assert.ok(!event('click',a,{detail:0}).prevented);
 assert.ok(event('click').prevented);assert.ok(!event('click').prevented);advance(900);assert.ok(elements['ph-tip'].hidden);
 event('pointerdown');event('pointermove',a,{clientX:40});advance(500);assert.ok(elements['ph-tip'].hidden);
 event('pointerdown');event('pointercancel');advance(500);assert.ok(elements['ph-tip'].hidden);
 event('pointerdown',a,{pointerType:'mouse'});advance(500);assert.ok(elements['ph-tip'].hidden);
 small=false;event('pointerdown');advance(500);assert.ok(elements['ph-tip'].hidden);
 small=true;event('pointerdown');advance(450);globalListeners.blur[0]();assert.ok(elements['ph-tip'].hidden);
});
