/* Directly adapted from SNU Online ui-phone.js @ b5c8627205c4dc5cd5eaebe5a32b04710c224d82
 * (ensureBrake and #mob-brake rules), and KAIST RPG vehicles.js @ 697b9c30a0db2158a2fb7b5b28842d4f31780979
 * (clamp, towards, drive brake branch). Maintainer-authorized reuse; no upstream network or saves.
 */
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const towards = (a, b, step) => a + clamp(b - a, -step, step);
export function brakeSpeed(speed,dt,brake=15){return towards(speed,0,dt*brake);}
const CSS=`
#mob-brake{display:none}
html body.uw-mobile-driving #mob-brake{display:grid;position:fixed;z-index:8;right:calc(var(--ph-sr,8px) + 104px);bottom:calc(var(--ph-cb,var(--hud-bar-h,62px)) + var(--ph-sb,0px) + 4px);width:66px;height:66px;border-radius:50%;place-items:center;padding:4px;background:#2a181ae8;border:2px solid #e06c65;color:#ffdcd9;font:700 12px/1.15 var(--body,system-ui);text-align:center;box-shadow:0 6px 18px #0008;cursor:pointer}
html body.uw-mobile-driving #mob-brake.on{background:#e06c65;color:#1b2733;transform:scale(.94)}
body.ph-sheet #mob-brake,body.smash #mob-brake,body.ui-clean #mob-brake{display:none!important}
#mob-brake[hidden]{display:none!important}
#mob-brake{touch-action:none;user-select:none;-webkit-user-select:none}
@media(max-width:420px){html body.uw-mobile-driving #mob-brake{right:calc(var(--ph-sr,8px) + 16px);bottom:calc(var(--ph-cb,var(--hud-bar-h,62px)) + var(--ph-sb,0px) + 104px)}}
`;
export function mountMobileBrake({doc=document,host=window,coarse=host.matchMedia("(pointer:coarse)")}={}){
  const style=doc.createElement("style");style.textContent=CSS;doc.head.appendChild(style);
  let brakeBtn=null,pointer=null,enabled=false;
  const off=e=>{if(e&&e.pointerId!==pointer)return;const old=pointer;pointer=null;
    if(brakeBtn){brakeBtn.classList.remove("on");if(old!==null&&brakeBtn.hasPointerCapture?.(old))try{brakeBtn.releasePointerCapture(old)}catch(_){}}
  };
  function ensureBrake(){if(brakeBtn)return;
    brakeBtn=doc.createElement("button");brakeBtn.type="button";brakeBtn.id="mob-brake";
    brakeBtn.innerHTML="<span>🛑<br>Brake</span>";brakeBtn.setAttribute("aria-label","Brake");brakeBtn.hidden=true;
    const on=e=>{if(!enabled||e.button!==0||pointer!==null)return;pointer=e.pointerId;
      try{brakeBtn.setPointerCapture(pointer)}catch(_){off();return;}
      brakeBtn.classList.add("on");e.preventDefault();};
    brakeBtn.addEventListener("pointerdown",on);brakeBtn.addEventListener("pointerup",off);
    brakeBtn.addEventListener("pointercancel",off);brakeBtn.addEventListener("lostpointercapture",off);
    doc.body.appendChild(brakeBtn);
  }
  host.addEventListener("blur",()=>off());
  doc.addEventListener("visibilitychange",()=>{if(doc.hidden)off()});
  return {update(driving,paused){const next=!!driving&&!paused&&!doc.hidden&&coarse.matches;
    if(next&&!brakeBtn)ensureBrake();
    if(next!==enabled){enabled=next;doc.body.classList.toggle("uw-mobile-driving",enabled);if(brakeBtn)brakeBtn.hidden=!enabled;if(!enabled)off();}
  },get held(){return enabled&&pointer!==null}};
}
