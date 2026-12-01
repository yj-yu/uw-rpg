// Original metric geometry, based on the UW Facilities west facade photograph.
// t increases along the mapped front edge; local mesh +X points toward decreasing t.
export function suzzalloOrnaments(L, at, angle) {
  const rows=[];
  const add=(mat,t,y,w,h,d,out,kind='box',roll=0)=>{
    const [x,z]=at(t,out);
    rows.push({mat,t,x,y,z,w,h,d,angle,kind,roll});
  };
  const bay=L/11;
  // Three visible gabled portal hoods, with sloped stone moldings instead of filled panels.
  for(let i=4;i<=6;i++){
    const t=(i+.5)*bay, half=2.12, rise=1.65, spring=5.95;
    const span=Math.hypot(half,rise), slope=Math.atan2(rise,half);
    for(const side of [-1,1]){
      add('stone',t+side*half/2,spring+rise/2,span,.24,.43,.32,'box',side*slope);
      add('trim',t+side*half/2,spring+rise/2+.18,span,.12,.47,.34,'box',side*slope);
    }
    add('trim',t,spring+rise+.24,.34,.55,.36,.30,'pinnacle');
    // A narrow symbolic stone figure on a pedestal above the split portal.
    // The individual sculpted likeness is deliberately not reconstructed.
    add('stone',t,4.74,.52,.18,.37,.35);
    add('trim',t,5.25,.31,.84,.32,.34,'pinnacle');
    add('stone',t,5.77,.24,.24,.23,.35);
    add('trim',t,2.48,.25,4.08,.30,.29);
  }
  // Repeated buttress crowns and niche-like stone silhouettes on the main front only.
  // Not an inventory of the eighteen historic statues across the full exterior.
  for(let i=0;i<=11;i++){
    const t=Math.max(.45,Math.min(L-.45,i*bay));
    add('stone',t,20.85,.72,.38,.54,.25);
    add('trim',t,21.40,.49,.82,.43,.25);
    add('trim',t,22.27,.61,.96,.48,.25,'pinnacle');
    if(i>0&&i<11){
      add('stone',t,17.82,.48,.19,.34,.42);
      add('trim',t,18.36,.30,.88,.28,.43,'pinnacle');
      add('stone',t,18.92,.22,.22,.23,.44);
      add('trim',t,19.25,.47,.28,.36,.40,'pinnacle');
    }
  }
  return rows;
}
