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

export function suzzalloTracery(t,y,w,h,at,angle){
  // Original stylized stone tracery and lead cames, not a surveyed window pattern.
  const rows=[];
  const add=(mat,a,b,thickness,out,depth,role='tracery')=>{
    const dt=b[0]-a[0],dy=b[1]-a[1];
    const [x,z]=at(t+(a[0]+b[0])/2,out);
    rows.push({role,mat,x,y:y+(a[1]+b[1])/2,z,w:Math.hypot(dt,dy),h:thickness,d:depth,angle,roll:Math.atan2(dy,-dt)});
  };
  const line=(a,b,role)=>add('trim',a,b,.105,.28,.075,role);
  const lead=(a,b)=>add('lead',a,b,.034,.254,.025);
  // Three vertical lights with stone mullions, and smaller leaded panes.
  for(const off of [-w/6,w/6])line([off,.12],[off,h*.68],'mullion');
  for(const off of [-w/3,0,w/3])lead([off,.13],[off,h*.62]);
  for(let i=1;i<=8;i++){const v=h*.075*i;lead([-w*.46,v],[w*.46,v]);}
  // Pointed heads follow quadratic arcs, avoiding solid inset panels over glass.
  for(const j of [-1,0,1]){
    const c=j*w/3,half=w*.145,base=h*.62,shoulder=h*.69,tip=h*(j===0?.845:.78);
    for(const s of [-1,1]){
      let prev=[c+s*half,base];
      for(let k=1;k<=4;k++){
        const q=k/4, r=1-q;
        const next=[r*r*(c+s*half)+2*r*q*(c+s*half)+q*q*c,r*r*base+2*r*q*shoulder+q*q*tip];
        line(prev,next);prev=next;
      }
    }
  }
  // Small quatrefoil-like rosette in the central pointed head.
  const center=h*.886,radius=w*.105;
  const point=a=>{const r=radius*(.84+.16*Math.cos(4*a));return [Math.cos(a)*r,center+Math.sin(a)*r];};
  for(let i=0;i<16;i++)line(point(i*Math.PI/8),point((i+1)*Math.PI/8));
  return rows;
}

/**
 * Openwork terrace balustrade and ridge crest. Geometry is original, not measured.
 * The official UW CIP plaza and aerial photographs establish the two silhouettes.
 * All rows use the existing instanced box/material batches.
 */
export function suzzalloRoofline(L,roof,at,angle) {
  const rows=[];
  const add=(role,mat,t,y,w,h,d,out,roll=0)=>{
    const [x,z]=at(t,out);
    rows.push({role,mat,t,x,y,z,w,h,d,angle,roll});
  };
  const railing=(role,mat,start,end,base,height,out,n,depth,bar)=>{
    const pitch=(end-start)/n;
    add(role,mat,(start+end)/2,base+bar/2,end-start,bar,depth,out);
    add(role,mat,(start+end)/2,base+height-bar/2,end-start,bar,depth,out);
    for(let i=0;i<=n;i++){
      const t=start+i*pitch;
      add(role,mat,t,base+height/2,bar,height,depth,out);
    }
    // Crossed slender diagonal bars leave real openings, not opaque panels.
    const dt=pitch-bar,dy=height-2*bar;
    for(let i=0;i<n;i++){
      const t=start+(i+.5)*pitch;
      for(const s of [-1,1])
        add(role,mat,t,base+height/2,Math.hypot(dt,dy),bar*.65,depth*.65,out,Math.atan2(s*dy,-dt));
    }
  };
  // Front parapet sits on the OSM shell, inside the existing narrow facade relief.
  railing('parapet','trim',.45,L-.45,roof.eave,.88,.035,44,.19,.09);
  // Patinated metal silhouette atop the inset reading-room ridge, not a solid wall.
  railing('ridge','copper',roof.start+.18,roof.end-.18,roof.ridge,.48,-(roof.near+roof.far)/2,32,.11,.045);
  return rows;
}
