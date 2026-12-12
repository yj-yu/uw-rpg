/* SNU Online ui-phone.js mobile chat sheet, adapted to existing UW chat DOM.
 * Upstream blob b49924e649dcdc4987b3600eadb317de8e3a1be2; authorized direct reuse; no network client or endpoint copied.
 * Unsupported channel scope, emotes and unread events are deliberately omitted.
 */
const CSS="body.uw-phone-chat #ph-chatbtn{display:grid;position:fixed;z-index:8;left:calc(var(--ph-sl,env(safe-area-inset-left,0px)) + 10px);bottom:calc(var(--ph-cb,84px) + var(--ph-sb,env(safe-area-inset-bottom,0px)) + 136px);width:40px;height:40px;border-radius:50%;padding:0;place-items:center;font-size:18px;background:#17222ce0;border:1px solid #ffffff38;color:var(--ink,#f3ecd9);box-shadow:0 4px 14px #0006}\nbody.uw-phone-chat #ph-chatbtn.off{opacity:.7}\nbody.uw-phone-chat.ph-chat-open #ph-chat{display:flex;flex-direction:column;position:fixed;z-index:62;left:0;right:0;bottom:var(--ui-kb,0px);max-height:calc(100% - var(--ui-kb,0px) - var(--ph-st,env(safe-area-inset-top,0px)) - 24px);background:#17222cf5;border:1px solid var(--line,#3a4b5c);border-bottom:0;border-radius:18px 18px 0 0;padding:6px 10px calc(8px + var(--ph-sb,env(safe-area-inset-bottom,0px)));box-shadow:0 -10px 40px #000a;color:var(--ink,#f3ecd9);font:14px/1.45 var(--body,system-ui)}\nbody.uw-phone-chat.uw-chat-land.ph-chat-open #ph-chat{left:auto;right:var(--ph-sr,env(safe-area-inset-right,0px));width:min(460px,60vw);border-radius:18px 18px 0 0}\n#ph-chat::before{content:\"\";display:block;width:42px;height:5px;border-radius:3px;background:#ffffff40;margin:0 auto 4px;flex:none}\n#ph-chat .hd{display:flex;align-items:center;gap:8px;flex:none}\n#ph-chat .hd b{font-family:var(--display,system-ui);font-weight:400;font-size:18px;color:var(--amber,#f0b33a);margin-right:auto}\n#ph-chat .hd .x{min-width:48px;min-height:44px;font-size:18px;padding:0}\n#ph-chat .lg{flex:1 1 auto;min-height:72px;max-height:42vh;overflow:auto;display:flex;flex-direction:column;gap:2px;padding:6px 2px;margin:4px 0;border-top:1px solid #ffffff14;border-bottom:1px solid #ffffff14;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}\n#ph-chat .in{display:flex;gap:6px;flex:none}\n#ph-chat .in input{flex:1;min-width:0;font:inherit;font-size:16px;min-height:44px;border-radius:12px;border:1px solid #ffffff33;background:#0f1820;color:var(--ink,#f3ecd9);padding:0 12px}\n#ph-chat .in button{min-width:72px;min-height:44px;font-weight:600;background:var(--amber,#f0b33a);color:#1b2733;border-color:var(--amber,#f0b33a)}\n#ph-chat .off{flex:none;display:flex;flex-direction:column;gap:8px;align-items:stretch;padding:8px 2px;color:#d8d2c2;font-size:13.5px}\n#ph-chat .off button{min-height:46px;font-weight:600}\n#ph-chatbtn,#ph-chat{display:none}\nbody.uw-phone-chat #ph-chatbtn{display:grid}\nbody.uw-phone-chat.ph-chat-open #ph-chat{display:flex}\nbody.uw-phone-chat #net-box{display:none!important}\nbody.uw-phone-chat.ph-chat-open #touch{visibility:hidden}\nbody.uw-phone-chat:has(#gm-title) #ph-chatbtn,body.uw-phone-chat:has(#gm-menu) #ph-chatbtn,body.uw-phone-chat:has(#ui-map:not([hidden])) #ph-chatbtn,body.uw-phone-chat:has(dialog[open]) #ph-chatbtn{visibility:hidden}\n#ph-chat [hidden]{display:none!important}\n#ph-chat #mp-chat-log{max-height:none;min-height:0}\n#ph-chat #mp-chat-form{width:100%}\nbody.uw-chat-land #ph-chat .lg{max-height:none}\n";
export function mountPhoneChat({keys,win=window}={}){
 const doc=win.document,B=()=>doc.body,$=id=>doc.getElementById(id);
 const panel=$("net-box"),log=$("mp-chat-log"),form=$("mp-chat-form"),input=$("mp-chat");
 if(!panel||!log||!form||!input||$("ph-chat"))return null;
 const home=log.parentNode;
 const mq=win.matchMedia("(max-width:760px), (max-height:500px) and (pointer:coarse)");
 const land=win.matchMedia("(orientation:landscape)");
 const style=doc.createElement("style");style.id="uw-ph-chat-css";style.textContent=CSS;doc.head.appendChild(style);
 const btn=doc.createElement("button");btn.type="button";btn.id="ph-chatbtn";btn.setAttribute("aria-label","Open chat");btn.title="Chat";btn.innerHTML='<span aria-hidden="true">💬</span>';
 const chatEl=doc.createElement("section");chatEl.id="ph-chat";chatEl.setAttribute("role","dialog");chatEl.setAttribute("aria-label","Chat");
 chatEl.innerHTML='<div class="hd"><b>💬 Chat</b><button type="button" class="x" aria-label="Close chat">✕</button></div><div class="lg" aria-live="polite"></div><div class="off"><span>Join Play Together to chat with students on your channel. A dedicated UW server is required.</span><button type="button" class="go">🌐 Join Play Together</button></div><div class="in"></div>';
 doc.body.append(btn,chatEl);
 const lg=chatEl.querySelector(".lg"),composer=chatEl.querySelector(".in"),off=chatEl.querySelector(".off"),closeBtn=chatEl.querySelector(".x");
 let opened=false;
 function render(){const online=!input.disabled;off.hidden=online;composer.hidden=!online;btn.classList.toggle("off",!online);lg.scrollTop=lg.scrollHeight;}
 function kb(){const v=win.visualViewport;const h=v?Math.max(0,Math.round(win.innerHeight-v.height-v.offsetTop)):0;chatEl.style.setProperty("--ui-kb",h+"px");}
 function chat(open){if(open===undefined)return opened;
   if(open&&!mq.matches)return false;
   if(opened===!!open)return opened;
   opened=!!open;keys?.clear();
   B().classList.toggle("ph-chat-open",opened);btn.setAttribute("aria-expanded",String(opened));
   if(opened){lg.append(log);composer.append(form);render();kb();closeBtn.focus({preventScroll:true});}
   else{input.blur();home.append(log,form);if(mq.matches&&!doc.hidden)btn.focus({preventScroll:true});}
   return opened;
 }
 function mode(){B().classList.toggle("uw-phone-chat",mq.matches);B().classList.toggle("uw-chat-land",mq.matches&&land.matches);if(!mq.matches)chat(false);render();}
 btn.onclick=()=>chat(!opened);closeBtn.onclick=()=>chat(false);
 chatEl.querySelector(".go").onclick=()=>{chat(false);$("b-multi")?.click();};
 doc.addEventListener("keydown",e=>{if(!opened)return;if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();chat(false);}
   else if(e.key==="Tab"){
     // The upstream GameMenu also binds Tab; keep focus within the mobile sheet.
     e.preventDefault();e.stopImmediatePropagation();
     const focusable=[closeBtn,...(off.hidden?[input,form.querySelector("button")]:[chatEl.querySelector(".go")])].filter(el=>el&&!el.disabled);
     const i=focusable.indexOf(doc.activeElement);
     focusable[(i<0?(e.shiftKey?focusable.length-1:0):(i+(e.shiftKey?-1:1)+focusable.length)%focusable.length)].focus({preventScroll:true});
   }else{
     e.stopImmediatePropagation();
     if(!chatEl.contains(e.target))e.preventDefault();
   }},true);
 if(win.MutationObserver)new win.MutationObserver(render).observe(input,{attributes:true,attributeFilter:["disabled"]});
 mq.addEventListener("change",mode);land.addEventListener("change",mode);
 win.visualViewport?.addEventListener("resize",kb);win.visualViewport?.addEventListener("scroll",kb);
 doc.addEventListener("visibilitychange",()=>{if(doc.hidden)chat(false)});
 mode();btn.setAttribute("aria-expanded","false");
 return {chat,get opened(){return opened}};
}
