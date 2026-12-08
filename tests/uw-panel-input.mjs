import {readFileSync} from 'node:fs';
// Execute the real SNU-derived panel module against a minimal DOM and input bridge.
function runTests(source){
 const equal=(got,want,label)=>{if(got!==want)throw Error(label+": expected "+want+", got "+got)};
 function mock(uw,legacy){
  const events=new Map(),docEvents=new Map();
  const on=(map,type,fn)=>{if(!map.has(type))map.set(type,[]);map.get(type).push(fn)};
  const fire=(map,type,ev)=>{for(const f of [...(map.get(type)||[])])f(ev)};
  function el(){const classes=new Set();return {hidden:false,dataset:{},style:{setProperty(){},removeProperty(){}},classList:{contains:c=>classes.has(c),add:(...cs)=>cs.forEach(c=>classes.add(c)),remove:(...cs)=>cs.forEach(c=>classes.delete(c)),toggle(c,b){if(b===undefined)b=!classes.has(c);b?classes.add(c):classes.delete(c);return b}},setAttribute(){},appendChild(){},querySelector(){return el()},addEventListener(){},removeEventListener(){},getBoundingClientRect(){return {left:10,right:210,top:10,bottom:100,width:200,height:90}}}}
  const document={body:el(),head:el(),documentElement:{clientWidth:900,clientHeight:700},getElementById(){return null},createElement:el,addEventListener:(t,f)=>on(docEvents,t,f),querySelectorAll(){return []}};
  const window={UWRPG:uw,__g:legacy};
  const opts={window,document,matchMedia:()=>({matches:false}),localStorage:{getItem:()=>null,setItem(){}},addEventListener:(t,f)=>on(events,t,f),removeEventListener:(t,f)=>events.set(t,(events.get(t)||[]).filter(x=>x!==f)),setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},getComputedStyle:()=>({zoom:"1",display:"block",position:"relative"}),requestAnimationFrame:()=>1,cancelAnimationFrame(){},innerWidth:900,innerHeight:700};
  new Function(...Object.keys(opts),source)(...Object.values(opts));
  const ev=(extra={})=>({button:0,pointerId:7,clientX:20,clientY:20,preventDefault(){this.prevented=true},stopPropagation(){},stopImmediatePropagation(){this.stopped=true},...extra});
  function drag(){const sh=el();const target={closest(sel){return sel.includes(".ui-ov>")||sel.includes(".ui-head")?sh:null}};
   fire(docEvents,"pointerdown",ev({target}));fire(events,"pointermove",ev({clientX:40,clientY:40}));return ()=>fire(events,"pointerup",ev());}
  return {window,document,drag,keydown:key=>{const e=ev({key,target:{tagName:"DIV"}});fire(events,"keydown",e);return e}};
 }
 let keys=new Set(["w","arrowup"]),legacy={keys:{w:true}},m=mock({keys},legacy);
 m.window.Panels.edit(true);equal(keys.size,0,"layout edit releases UW Set");equal(legacy.keys.w,true,"legacy store untouched when UW exists");
 equal(m.window.Panels.editing,true,"edit entered");equal(m.keydown("w").prevented,true,"edit blocks input");m.window.Panels.edit(false);equal(m.window.Panels.editing,false,"edit exited");
 keys.add("a");const end=m.drag();equal(keys.size,0,"ordinary window drag releases UW Set");equal(m.document.body.classList.contains("pn-drag-any"),true,"drag guard active");equal(m.keydown("a").prevented,true,"drag blocks input");end();equal(m.document.body.classList.contains("pn-drag-any"),false,"drag guard released");
 m=mock(undefined,{keys:{w:true}});m.window.Panels.edit(true);equal(m.window.__g.keys.w,false,"legacy dictionary fallback");
 m=mock(undefined,undefined);m.window.Panels.edit(true);equal(m.window.Panels.editing,true,"safe before game bridge mounts");
 return 10;
}
console.log('Panel input assertions passed: '+runTests(readFileSync(new URL('../systems/ui/gwanak-panels.js',import.meta.url),'utf8')));
