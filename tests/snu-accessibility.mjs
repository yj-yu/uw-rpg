import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const source=await readFile(new URL("../systems/ui/snu-accessibility.js",import.meta.url),"utf8");
const {mountAccessibility}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
function runTests(mount,assert){
  function fixture(raw,blocked=false){
    const cl=()=>({values:new Set(),toggle(k,v){v?this.values.add(k):this.values.delete(k)}});
    const buttons=[0,1,2].map(v=>({dataset:{v:String(v)},classList:cl(),attrs:{},setAttribute(k,v){this.attrs[k]=v}}));
    const seg={querySelectorAll:()=>buttons},calm={checked:false},nodes={};
    const dialog={querySelector:()=>null,insertBefore(s){nodes["uw-a11y"]=s;nodes["ui-fs-seg"]=seg;nodes["ui-calm"]=calm;}};
    nodes["game-options"]=dialog;
    let value=raw;
    const storage={getItem(k){assert(k==="uw.ui.a11y.v1");if(blocked)throw Error("denied");return value},setItem(k,v){assert(k==="uw.ui.a11y.v1");if(blocked)throw Error("denied");value=v}};
    const doc={body:{classList:cl()},getElementById:k=>nodes[k],createElement:()=>({})};
    return {doc,host:{},storage,buttons,calm,read:()=>value};
  }
  let n=0;const check=x=>{assert(x);n++};
  const f=fixture(null),a=mount(f.doc,f.host,f.storage,true);
  check(a.state.calm===true);check(f.doc.body.classList.values.has("ui-calm"));check(f.read()===null);
  f.buttons[1].onclick();check(a.state.fs===1);check(f.doc.body.classList.values.has("ui-fs1"));check(f.buttons[1].attrs["aria-pressed"]==="true");
  f.buttons[2].onclick();check(!f.doc.body.classList.values.has("ui-fs1"));check(f.doc.body.classList.values.has("ui-fs2"));
  f.calm.onchange({target:{checked:false}});check(!f.host.__uiPrefs.calm);check(!f.doc.body.classList.values.has("ui-calm"));
  const g=fixture(f.read()),b=mount(g.doc,g.host,g.storage,true);check(b.state.fs===2&&b.state.calm===false);
  b.setA11y({fs:99});check(b.state.fs===2);b.setA11y({fs:-4});check(b.state.fs===0);
  b.setA11y({fs:NaN,calm:"false"});check(b.state.fs===0&&!b.state.calm);
  const h=fixture('{"fs":"2","calm":"false"}');check(mount(h.doc,h.host,h.storage).state.fs===0);
  const i=fixture("{invalid");check(mount(i.doc,i.host,i.storage,true).state.calm);
  const j=fixture(null,true),c=mount(j.doc,j.host,j.storage);c.setA11y({fs:1});check(c.state.fs===1);
  return n;
}
console.log(runTests(mountAccessibility,assert.ok)+" accessibility checks passed");
