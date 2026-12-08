/* Shared ETAVERSE uploader for engines without campus-shots.js.
   Only publishes after a deliberate click. No account or GPS data is sent. */
(function(){
"use strict";
const ENDPOINT="https://univ-world.youngjae4yu.workers.dev/photos",KEY="univ.myphotos",MAX=600*1024;
const L=(ko,en)=>window.I18N?.L?window.I18N.L(ko,en):document.documentElement.lang==="en"?en:ko;
function clean(v,n){return String(v??"").replace(/[\u0000-\u001f\u007f<>]/g,"").replace(/\u00b7/g,", ").trim().slice(0,n);}
function bytes(url){if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(url||""))return 0;const s=url.split(",")[1];return Math.floor(s.length*3/4)-(s.endsWith("==")?2:s.endsWith("=")?1:0);}
function prepare(src){let scale=Math.min(1,1280/Math.max(src.width,src.height));if(!Number.isFinite(scale)||!src.width||!src.height)throw Error("jpeg");
 for(let i=0;i<4;i++,scale*=.72){const c=document.createElement("canvas");c.width=Math.max(1,Math.round(src.width*scale));c.height=Math.max(1,Math.round(src.height*scale));c.getContext("2d").drawImage(src,0,0,c.width,c.height);
  for(const q of [.85,.72,.58,.45]){const img=c.toDataURL("image/jpeg",q),n=bytes(img);if(n>=200&&n<=MAX)return {img,w:c.width,h:c.height};}}
 throw Error("jpeg");}
function remember(id,del){try{const v=JSON.parse(localStorage.getItem(KEY)||"{}"),m=v&&typeof v==="object"&&!Array.isArray(v)?v:{};m[String(id)]=del;localStorage.setItem(KEY,JSON.stringify(m));return true;}catch(_){return false;}}
async function publish(shot,school,opt={}){if(!/^[a-z0-9-]{2,24}$/.test(school)||bytes(shot.img)<200||bytes(shot.img)>MAX)throw Error("jpeg");
 const body={img:shot.img,w:shot.w,h:shot.h,school,name:clean(opt.name,12)||"Student",caption:clean(opt.caption,80),place:clean(opt.place,40)};
 let r;try{r=await fetch(ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"omit",body:JSON.stringify(body)});}catch(_){throw Error("network");}
 const j=await r.json().catch(()=>({}));if(!r.ok){if(r.status===429)throw Error(["daily","busy"].includes(j.error)?j.error:"slow");if(r.status===413)throw Error("jpeg");throw Error("server");}
 if(!Number.isSafeInteger(j.id)||j.id<1||!/^[a-f0-9]{32}$/i.test(j.del||""))throw Error("server");return {id:j.id,saved:remember(j.id,j.del)};}
function failure(e){switch(e.message){case "slow":return L("30초에 한 장만 올릴 수 있어요.","One photo per 30 seconds.");case "daily":return L("오늘의 사진 업로드 한도에 도달했어요.","Daily upload limit reached.");case "busy":return L("공용 갤러리가 오늘의 업로드 한도에 도달했어요.","Gallery daily limit reached.");case "jpeg":return L("600KB 이하의 JPEG로 변환하지 못했어요.","Could not prepare a JPEG below 600 KB.");default:return L("업로드 결과를 확인하지 못했어요. 갤러리를 먼저 확인해 주세요.","Upload not confirmed. Check the gallery before retrying.");}}
function el(tag,txt){const n=document.createElement(tag);if(txt!=null)n.textContent=txt;return n;}
function button(txt,fn){const b=el("button",txt);b.type="button";b.onclick=fn;return b;}
function gallery(school){return "https://yj-yu.github.io/univ-rpg/gallery.html?school="+encodeURIComponent(school);}
function controls(shot,school,place){const box=el("div");box.className="etav-photo-controls";
 const note=el("p",L("에타버스 공개 갤러리에 올립니다. 실명이나 개인정보가 보이는 사진은 올리지 마세요.","Post publicly to ETAVERSE. Do not include real names or personal information."));
 const name=el("input"),cap=el("input");name.maxLength=12;cap.maxLength=80;name.autocomplete=cap.autocomplete="off";name.placeholder=L("공개 닉네임 (선택)","Public nickname (optional)");cap.placeholder=L("사진 설명 (선택)","Caption (optional)");name.setAttribute("aria-label",name.placeholder);cap.setAttribute("aria-label",cap.placeholder);
 const msg=el("p");msg.setAttribute("role","status");msg.setAttribute("aria-live","polite");
 const a=el("a",L("갤러리 보기 ↗","View gallery ↗"));a.href=gallery(school);a.target="_blank";a.rel="noopener noreferrer";
 const go=button(L("📤 올리기","📤 Upload"),async()=>{if(go.disabled)return;go.disabled=true;msg.textContent=L("올리는 중...","Uploading...");
 try{const out=await publish(shot,school,{name:name.value,caption:cap.value,place});go.textContent=L("올리기 완료","Uploaded");name.disabled=cap.disabled=true;msg.textContent=out.saved?L("공개 갤러리에 올렸어요.","Posted to the public gallery."):L("올렸지만 삭제 정보를 이 브라우저에 저장하지 못했어요.","Posted, but the deletion token could not be saved.");}catch(e){msg.textContent=failure(e);go.disabled=false;}});
 const fields=el("div");fields.className="etav-photo-fields";fields.append(name,cap);
 const row=el("div");row.className="etav-photo-row";row.append(go,a);
 box.append(note,fields,msg,row);return box;}
function mount(panel,canvas,school,place){try{const shot=prepare(canvas);const actions=panel.querySelector(".acts");const box=controls(shot,school,place);if(actions)panel.insertBefore(box,actions);else panel.append(box);}catch(e){const p=el("p",failure(e));panel.append(p);}}
function open(renderer,scene,camera,school,place){if(!renderer||!scene||!camera)return;let shot;try{renderer.render(scene,camera);shot=prepare(renderer.domElement);}catch(e){return;}
 let d=document.getElementById("etav-photo-dialog");if(!d){d=el("dialog");d.id="etav-photo-dialog";document.body.append(d);d.addEventListener("keydown",e=>{if(e.key!=="Escape")e.stopPropagation();});}if(d.open)return;
 const h=el("h2",L("캠퍼스 사진","Campus photo")),im=el("img");im.src=shot.img;im.alt=L("방금 촬영한 게임 화면","Your game capture");
 const dl=el("a",L("내려받기","Download"));dl.href=shot.img;dl.download=school+"-"+Date.now()+".jpg";
 const row=el("div");row.className="etav-photo-row";row.append(dl,button(L("닫기","Close"),()=>d.close()));
 d.replaceChildren(h,im,controls(shot,school,place),row);d.showModal();}
// Modal guards adapted from authorized SNU menus.js (blob 4be7e06b5a5dc3f2bb846bb7adf2b824bd164164), anyOpen().
// UW's Help/More overlays are not native dialogs and do not always pause the engine.
function photoBlocked(){const card=document.getElementById("card");
 return !!(card&&!card.hidden||document.querySelector("dialog[open],.ui-ov:not([hidden]),.gm-ov:not([hidden]),#gm-title"));
}
function install(opt){const trigger=document.getElementById("etav-photo-btn");const snap=()=>{
 if(photoBlocked()||!opt.ready())return false;const w=opt.world();if(!w)return false;
 open(w.renderer,w.scene,w.camera,opt.school,opt.place);return true;};
 if(trigger){trigger.disabled=false;trigger.onclick=snap;}
 window.addEventListener("keydown",e=>{
 if(e.code!=="KeyP"||e.repeat||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||
 e.target?.closest?.('input,textarea,select,button,[contenteditable]:not([contenteditable="false"])'))return;
 if(snap())e.preventDefault();
 });
}
const style=el("style");style.textContent=".etav-photo-controls{display:grid;gap:7px;padding:8px 0}.etav-photo-controls p{font-size:12px;line-height:1.5;margin:0;overflow-wrap:anywhere}.etav-photo-controls p:empty{display:none}.etav-photo-fields{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:6px}.etav-photo-fields input{width:100%;min-width:0;box-sizing:border-box;font:inherit;background:#16232b;color:#eef4ef;border:1px solid #60777b;border-radius:7px;padding:8px}.etav-photo-fields input::placeholder{color:#becbc9}.etav-photo-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.etav-photo-row button,.etav-photo-row a{background:#244b45;color:#fff;border:1px solid #62867a;border-radius:8px;padding:8px 11px;cursor:pointer;font:inherit;font-size:13px;text-decoration:none;white-space:nowrap}.etav-photo-row button:disabled{opacity:.6;cursor:default}#etav-photo-dialog{color:#eef4ef;background:#15262b;border:1px solid #55736e;border-radius:16px;padding:16px;width:min(660px,calc(100vw - 32px));max-height:calc(100dvh - 28px);overflow:auto;box-sizing:border-box}#etav-photo-dialog::backdrop{background:#091419b8}#etav-photo-dialog h2{margin:0 0 10px;font-size:20px}#etav-photo-dialog img{display:block;width:100%;max-height:45dvh;object-fit:contain;border-radius:8px}#tp-res{max-height:calc(100dvh - 24px);overflow:auto}#tp-res[hidden]{display:none!important}#tp-res img{max-height:40dvh;object-fit:contain}@media(max-width:420px){.etav-photo-fields{grid-template-columns:1fr}}";document.head.append(style);
window.EtaversePhoto={prepare,publish,mount,open,install};
})();
