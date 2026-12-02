import {createExplorationSlots} from "../systems/ui/gwanak-save-slots.js";
function test(createExplorationSlots){
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const progress={state:{visited:["Quad"],xp:100,cash:25},restore(s){this.state=s}};
 const c=createExplorationSlots(progress,storage,()=>1234);let passed=0;
 const ok=(condition)=>{if(!condition)throw Error("Assertion "+(passed+1));passed++};
 const throws=f=>{let failed=false;try{f()}catch{failed=true}ok(failed)};
 ok(c.list().length===3);ok(c.list().every(x=>!x.state));c.save("1");ok(c.list()[0].savedAt===1234);ok(data.has("uw.exploration.slot.v1.1"));
 progress.state.visited.push("HUB");progress.state.xp=200;ok(c.list()[0].state.visited.length===1);c.save("2");c.load("1");ok(progress.state.xp===100);ok(progress.state.visited.join()==="Quad");c.load("2");ok(progress.state.xp===200);c.del("2");ok(!c.list()[1].state);throws(()=>c.load("2"));throws(()=>c.save("auto"));throws(()=>c.del("__proto__"));data.set("uw.exploration.slot.v1.3","broken");ok(c.list()[2].invalid);throws(()=>c.load("3"));ok(progress.state.xp===200);data.set("uw.exploration.slot.v1.3",JSON.stringify({version:1,savedAt:12,state:{visited:[],cash:-1,xp:0}}));ok(c.list()[2].invalid);throws(()=>c.load("3"));return passed;
}
console.log(test(createExplorationSlots)+" assertions passed");
