/* Port of POSTECH touch-stick.js at 59d165a52bf3b4d014f13a91122eb7d9b52acca9. Interaction dimensions and response curve follow
   yj-yu/gwanak-rpg index.html. Cardinal buttons retain independent contacts. */
export function mountTouchStick(canvas, isPaused = () => false) {
  const pad = document.getElementById("touch");
  const knob = document.getElementById("knob");
  const radius = 46;
  const axes = {x: 0, z: 0};
  let contact = null;

  function publish(x, z) {
    axes.x = x;
    axes.z = z;
  }

  function move(event) {
    if (!contact || event.pointerId !== contact.id) return;
    if (isPaused()) { end(); return; }
    let dx = event.clientX - contact.x;
    let dz = event.clientY - contact.y;
    const distance = Math.hypot(dx, dz);
    const ux = distance ? dx / distance : 0;
    const uz = distance ? dz / distance : 0;
    const overrun = Math.max(0, distance - radius * 1.18);
    if (overrun) {
      contact.x = Math.max(44, Math.min(innerWidth * .48, contact.x + ux * overrun));
      contact.y = Math.max(innerHeight * .36, Math.min(innerHeight - 84, contact.y + uz * overrun));
      dx = event.clientX - contact.x;
      dz = event.clientY - contact.y;
    }
    const length = Math.hypot(dx, dz);
    const magnitude = Math.pow(Math.max(0, Math.min(1, length / radius) - .06) / .94, 1.12);
    const travel = Math.min(length, radius * .86);
    const nx = length ? dx / length : 0;
    const nz = length ? dz / length : 0;
    pad.style.transform = "translate(" + (contact.x-contact.baseX) + "px," + (contact.y-contact.baseY) + "px)";
    knob.style.transform = "translate(" + (nx*travel) + "px," + (nz*travel) + "px)";
    publish(nx*magnitude, nz*magnitude);
    event.preventDefault();
  }

  function begin(event) {
    if (contact || event.button !== 0 || isPaused() || document.querySelector("dialog[open]")) return;
    if (event.target.closest("[data-key]")) return;
    const fromCanvas = event.currentTarget === canvas;
    const rect = pad.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (fromCanvas && (event.pointerType === "mouse" || event.clientX >= innerWidth * .46 ||
        event.clientY <= innerHeight * .36 || event.clientY >= innerHeight - 62)) return;
    contact = {id:event.pointerId, x:event.clientX, y:event.clientY,
               baseX:rect.left+rect.width/2, baseY:rect.top+rect.height/2};
    event.currentTarget.setPointerCapture(event.pointerId);
    event.stopImmediatePropagation();
    move(event);
  }

  function end(event) {
    if (!contact || (event?.pointerId != null && event.pointerId !== contact.id)) return;
    contact = null;
    pad.style.transform = "";
    knob.style.transform = "";
    publish(0, 0);
  }

  for (const target of [pad, canvas]) {
    target.addEventListener("pointerdown", begin, true);
    target.addEventListener("lostpointercapture", end);
  }
  window.addEventListener("pointermove", move, {passive:false});
  for (const type of ["pointerup", "pointercancel", "blur", "pagehide"]) window.addEventListener(type, end);
  document.addEventListener("visibilitychange", () => { if (document.hidden) end(); });
  document.addEventListener("focusin", () => { if (document.querySelector("dialog[open]")) end(); });
  return {axes, reset: () => end()};
}

// Keyboard and cardinal touch contacts are independent; preserve analog magnitude.
export function readMovement(keys, touchKeys, axes){
 const held=(a,b)=>keys.has(a)||keys.has(b)||touchKeys.has(a);
 const f=Number(held('w','arrowup'))-Number(held('s','arrowdown'))-axes.z;
 const s=Number(held('d','arrowright'))-Number(held('a','arrowleft'))+axes.x;
 const norm=Math.max(1,Math.hypot(f,s));return {f:f/norm,s:s/norm};
}
