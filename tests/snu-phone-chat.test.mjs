import assert from 'node:assert/strict';
import {mountPhoneChat} from '../systems/ui/snu-phone-chat.mjs';
class El{
 constructor(){this.children=[];this.attrs={};this.classes=new Set();this.classList={toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k)};this.style={setProperty:(k,v)=>this[k]=v};this.parts={};}
 append(...nodes){for(const n of nodes){if(n.parentNode)n.parentNode.children=n.parentNode.children.filter(x=>x!==n);this.children.push(n);n.parentNode=this;}}
 appendChild(n){this.append(n);return n;}
 setAttribute(k,v){this.attrs[k]=v;}
 querySelector(k){return this.parts[k]??=new El();}
 contains(n){return n===this||this.children.some(c=>c.contains(n))||Object.values(this.parts).some(c=>c.contains(n));}
 focus(){this.focused=true;}
 blur(){this.blurred=true;}
 click(){this.clicked=true;this.onclick?.();}
}
function fixture(){
 const nodes={},body=new El(),head=new El(),events={};
 const make=id=>nodes[id]=new El(),panel=make("net-box"),home=new El(),log=make("mp-chat-log"),form=make("mp-chat-form"),input=make("mp-chat"),lobby=make("b-multi");
 body.append(panel);panel.append(home);home.append(log,form);form.append(input);input.disabled=true;
 const lookup=(el,id)=>el.id===id?el:el.children.map(c=>lookup(c,id)).find(Boolean);
 const doc={body,head,hidden:false,getElementById:id=>nodes[id]||lookup(body,id)||lookup(head,id),createElement:()=>new El(),addEventListener:(k,f)=>events[k]=f};
 const media=matches=>({matches,addEventListener(k,f){this.change=f;}});
 const mq=media(true),land=media(false),viewport={height:500,offsetTop:10,addEventListener(){}};
 let observer;const win={document:doc,innerHeight:800,visualViewport:viewport,matchMedia:s=>s.includes("orientation")?land:mq,MutationObserver:class{constructor(f){observer=f;}observe(){}}};
 const keys=new Set(["w"]),api=mountPhoneChat({keys,win}),btn=doc.getElementById("ph-chatbtn"),sheet=doc.getElementById("ph-chat");
 return {api,btn,sheet,body,doc,events,keys,home,log,form,input,lobby,mq,land,notify:()=>observer()};
}
const f=fixture(),a=f.api,s=f.sheet;
assert.equal(a.opened,false);
assert.equal(f.btn.attrs["aria-expanded"],"false");
assert.equal(f.body.classes.has("uw-phone-chat"),true);
assert.equal(s.querySelector(".off").hidden,false);
assert.equal(s.querySelector(".in").hidden,true);
f.btn.click();
assert.equal(a.opened,true);
assert.equal(f.keys.size,0);
assert.equal(f.log.parentNode,s.querySelector(".lg"));
assert.equal(f.form.parentNode,s.querySelector(".in"));
assert.equal(s["--ui-kb"],"290px");
assert.equal(f.btn.attrs["aria-expanded"],"true");
f.input.disabled=false;f.notify();
assert.equal(s.querySelector(".off").hidden,true);
assert.equal(s.querySelector(".in").hidden,false);
let prevented=false,stopped=false;
f.events.keydown({key:"Escape",preventDefault(){prevented=true},stopImmediatePropagation(){stopped=true}});
assert.equal(prevented&&stopped,true);
assert.equal(a.opened,false);
assert.equal(f.log.parentNode,f.home);
assert.equal(f.form.parentNode,f.home);
a.chat(true);f.mq.matches=false;f.mq.change();
assert.equal(a.opened,false);
assert.equal(a.chat(true),false);
assert.equal(f.body.classes.has("uw-phone-chat"),false);
f.mq.matches=true;f.mq.change();a.chat(true);s.querySelector(".go").click();
assert.equal(a.opened,false);
assert.equal(f.lobby.clicked,true);
a.chat(true);f.doc.hidden=true;f.events.visibilitychange();
assert.equal(a.opened,false);
f.doc.hidden=false;a.chat(true);
let tabStopped=false,tabPrevented=false;
f.doc.activeElement=s.querySelector(".x");
f.events.keydown({key:"Tab",shiftKey:false,preventDefault(){tabPrevented=true},stopImmediatePropagation(){tabStopped=true}});
assert.equal(tabStopped&&tabPrevented,true);
assert.equal(f.input.focused,true);
let keyStopped=false,keyPrevented=false;
f.events.keydown({key:"q",target:s.querySelector(".x"),preventDefault(){keyPrevented=true},stopImmediatePropagation(){keyStopped=true}});
assert.equal(keyStopped,true);
assert.equal(keyPrevented,false);
a.chat(false);
console.log("27 mobile chat assertions passed");
