// Run: node tests/uw-panel-layout-recovery.cjs
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"../systems/ui/gwanak-panels.js"),"utf8");
let count=0;
function check(fn){fn();count++}
function boot(raw){
  let importLayout,write;
  const classList={toggle(){}};
  const env={document:{body:{classList},addEventListener(){}},matchMedia:()=>({matches:false}),
    localStorage:{getItem:key=>{assert.equal(key,"uw.panels.v1");return raw},setItem:(key,value)=>{assert.equal(key,"uw.panels.v1");write=value}},
    addEventListener(){},setTimeout:fn=>{if(!write){/* timers controlled by caller */}return 1},clearTimeout(){},
    setInterval:fn=>{env.register=fn;return 1},clearInterval(){},
    RPGSave:{register:(key,api)=>{assert.equal(key,"uipanels");importLayout=api.apply}}
  };
  // Keep the registration timer separate from the later window-scan timer.
  env.setInterval=fn=>{if(!env.register)env.register=fn;return 1};
  env.window=env;
  vm.runInNewContext(source,env);
  env.register();
  return {read:()=>JSON.parse(JSON.stringify(env.Panels._data())),apply:o=>importLayout(o),reset:()=>env.Panels.resetAll()};
}
check(()=>assert.deepEqual(boot("{bad").read(),{lock:false,desk:{},phone:{}}));
check(()=>assert.deepEqual(boot('{"desk":"broken","phone":7,"lock":"false"}').read(),{lock:false,desk:{},phone:{}}));
check(()=>assert.deepEqual(boot('{"desk":{"hud":{"fx":0.4,"fy":0.9,"min":true,"closed":false}},"phone":{"mini":{"min":false}},"lock":true}').read(),{lock:true,desk:{hud:{fx:.4,fy:.9,min:true,closed:false}},phone:{mini:{min:false}}}));
check(()=>assert.deepEqual(boot('{"desk":{"bad":null,"bad2":[],"hud":{"fx":-3,"fy":8,"min":"false","closed":1}}}').read().desk,{hud:{fx:0,fy:1}}));
check(()=>assert.deepEqual(boot('{"desk":{"hud":{"fx":0.4,"fy":"0.2","min":false}}}').read().desk,{hud:{min:false}}));
check(()=>assert.deepEqual(boot('{"desk":{"__proto__":{"min":true},"constructor":{"min":true},"hud":{"closed":true}}}').read().desk,{hud:{closed:true}}));
check(()=>{const b=boot(null);b.apply({desk:{hud:{fx:Infinity,fy:0,min:true}},phone:"bad"});assert.deepEqual(b.read(),{lock:false,desk:{hud:{min:true}},phone:{}})});
check(()=>{const b=boot('{"desk":{"hud":{"min":true}},"phone":{"hud":{"min":false}}}');b.reset();assert.deepEqual(b.read(),{lock:false,desk:{},phone:{hud:{min:false}}})});
console.log(count+" panel layout recovery checks passed");
