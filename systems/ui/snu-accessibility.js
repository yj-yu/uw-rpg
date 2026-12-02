// SNU Online ui.js, blob 9e5b727313b6cbdf8ea8595f9687a6be95fd031b:
// accessibility settings markup, setA11y body classes, syncA and __uiPrefs.
// Reuses the identical upstream gwanak-ui.css (blob e10586b5bbb9d9b91b194204af3fa15c083a802d).
// UW-only persistence, native settings dialog, English labels; no upstream camera patch.
export function mountAccessibility(doc, host, storage, reducedMotion=false) {
  const KEY="uw.ui.a11y.v1";
  const st={fs:0,calm:!!reducedMotion};
  try {
    const saved=JSON.parse(storage?.getItem(KEY)||"null");
    if(saved && typeof saved==="object"){
      if(Number.isInteger(saved.fs))st.fs=Math.max(0,Math.min(2,saved.fs));
      if(typeof saved.calm==="boolean")st.calm=saved.calm;
    }
  }catch(_){}
  const $=id=>doc.getElementById(id);
  const save=()=>{try{storage?.setItem(KEY,JSON.stringify(st));}catch(_){}};
  // SNU ui.js setA11y and syncA; CSS classes already exist in gwanak-ui.css.
  function setA11y(o){
    if(o&&"fs" in o&&Number.isFinite(o.fs))st.fs=Math.max(0,Math.min(2,o.fs|0));
    if(o&&"calm" in o&&typeof o.calm==="boolean")st.calm=!!o.calm;
    if(o&&("fs" in o||"calm" in o))save();
    const B=doc.body;
    if(B){B.classList.toggle("ui-fs1",st.fs===1);B.classList.toggle("ui-fs2",st.fs===2);B.classList.toggle("ui-calm",!!st.calm);}
    syncA();
  }
  const syncA=()=>{
    const seg=$("ui-fs-seg"),calm=$("ui-calm");
    if(seg)seg.querySelectorAll("button").forEach(b=>{const active=+b.dataset.v===st.fs;b.classList.toggle("on",active);b.setAttribute("aria-pressed",String(active));});
    if(calm)calm.checked=!!st.calm;
  };
  const dialog=$("game-options");
  if(dialog&&!$("uw-a11y")){
    const section=doc.createElement("section");section.id="uw-a11y";
    section.innerHTML=`<h3>Accessibility</h3><div class="ui-row"><span>UI size</span><span class="ui-seg" id="ui-fs-seg" role="group" aria-label="UI size"><button type="button" data-v="0">Default</button><button type="button" data-v="1">Large</button><button type="button" data-v="2">Extra large</button></span></div>
        <label class="ui-chk"><input type="checkbox" id="ui-calm"> Reduce motion (UI transitions and animations)</label>
        <p class="note">Enlarge status, chat, menu and card controls together. This option does not change walking, driving or camera physics.</p>`;
    dialog.insertBefore(section,dialog.querySelector("form")||null);
    $("ui-fs-seg").querySelectorAll("button").forEach(b=>b.onclick=()=>setA11y({fs:+b.dataset.v}));
    $("ui-calm").onchange=e=>setA11y({calm:e.target.checked});
  }
  setA11y({});
  host.__uiPrefs={get calm(){return !!st.calm},get fs(){return st.fs||0}};
  return {setA11y,get state(){return {...st}}};
}
