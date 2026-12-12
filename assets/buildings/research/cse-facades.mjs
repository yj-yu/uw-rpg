// UW-only, metric OSM shells and material-batched facade details.
// Original procedural textures only; no external model dependencies. See docs/RESEARCH_BUILDINGS.md.
const entryGlyphs={L:[16,16,16,16,16,16,31],I:[31,4,4,4,4,4,31],
       F:[31,16,16,30,16,16,16],E:[31,16,16,30,16,16,31],
       S:[15,16,16,14,1,1,30],C:[15,16,16,16,16,16,15],
       N:[17,25,25,21,19,19,17],B:[30,17,17,30,17,17,30],
       U:[17,17,17,17,17,17,14],D:[30,17,17,17,17,17,30],
       G:[14,17,16,23,17,17,15],
 R:[30,17,17,30,20,18,17],T:[31,4,4,4,4,4,4],
 P:[30,17,17,30,16,16,16],Y:[17,17,10,4,4,4,4],
 A:[14,17,17,31,17,17,17]};

export function researchProfile(b) {
 const id=String(b?.id), ref=b?.tags?.ref;
 if(id==="222825541" && ref==="CSE") return {kind:"allen",name:"Paul G. Allen Center",floors:6,estimatedHeight:22.2};
 if(id==="1491155067" && ref==="CSE2") return {kind:"gates",name:"Bill & Melinda Gates Center",floors:5,estimatedHeight:19.5};
 if(id==="1256658649" && ref==="IEB") return {kind:"ieb",name:"Interdisciplinary Engineering Building",floors:5,estimatedHeight:19.5};
 if(id==="522343055" && ref==="LSB") return {kind:"lsb",name:"Life Sciences Building",floors:6,estimatedHeight:23.4};
 return null;
}

export function researchPlan(b) {
 const profile=researchProfile(b);
 if(!profile || !Array.isArray(b.points)) return null;
 const ring=b.points.map(p=>[p[0],p[1]]);
 if(ring.some(p=>!p.every(Number.isFinite))) return null;
 if(ring.length>2&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1])ring.pop();
 if(ring.length<3)return null;
 let area=0;for(let i=0;i<ring.length;i++){const a=ring[i],q=ring[(i+1)%ring.length];area+=a[0]*q[1]-q[0]*a[1];}
 if(Math.abs(area)<2)return null;
 if(area<0)ring.reverse();
 // Canonical first vertex: facade patterns stay stable when OSM reverses or rotates a closed ring.
 const start=ring.reduce((best,p,i)=>p[0]<ring[best][0]||(p[0]===ring[best][0]&&p[1]<ring[best][1])?i:best,0);
 if(start)ring.push(...ring.splice(0,start));
 const tagHeight=Number(b.tags.height);
 const h=Number.isFinite(tagHeight)&&tagHeight>=8&&tagHeight<=70?tagHeight:profile.estimatedHeight;
 const gates=profile.kind==="gates",ieb=profile.kind==="ieb",lsb=profile.kind==="lsb",fh=h/profile.floors,panels=[];
 // Mapillary 1147345062441854 shows the projecting eastern upper floors.
 // Approximate the visible setback without changing the authoritative collision ring.
 const splitY=gates?2*fh:0;
 const maxX=Math.max(...ring.map(p=>p[0])),midZ=(Math.max(...ring.map(p=>p[1]))+Math.min(...ring.map(p=>p[1])))/2;
 const lowerRing=gates?ring.map(([x,z])=>{
  const d=Math.min(1.25,Math.max(0,(x-(maxX-30.83))/15*1.25));
  const dx=maxX-25.83-x,dz=midZ+12-z,l=Math.hypot(dx,dz);
  return d&&l>0?[x+dx*d/l,z+dz*d/l]:[x,z];
 }):ring;
 const edges=ring.map((a,i)=>{const q=ring[(i+1)%ring.length],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz);
  const la=lowerRing[i],lq=lowerRing[(i+1)%ring.length],ldx=lq[0]-la[0],ldz=lq[1]-la[1],ll=Math.hypot(ldx,ldz);
  return {i,a,q,len,ux:len?dx/len:0,uz:len?dz/len:0,nx:len?dz/len:0,nz:len?-dx/len:0,la,ll,lux:ll?ldx/ll:0,luz:ll?ldz/ll:0};});
 // Exact shared vertices with ECE in the pinned Seattle world. No projecting fixtures on party walls.
 const joint=new Set(["140.3,172.41","143.78,166.61","173.94,177.56","175.1,174.75"]);
 const visible=edges.filter(e=>e.len>=1.4&&(profile.kind!=="allen"||!(joint.has(e.a.join(","))&&joint.has(e.q.join(",")))));
 const entry=visible.filter(e=>e.len>=4).sort((a,b)=>(b.len*(profile.kind==="allen"?b.nx:-b.nx))-(a.len*(profile.kind==="allen"?a.nx:-a.nx)))[0];
 // Photo-guided terrace rail on the longest southwest-facing non-entry
 // facade only. No actual setback, balcony floor or walkable roof implied.
 const allenTerraceEdge=profile.kind==="allen"?visible.filter(e=>e!==entry&&e.nx<-.30&&e.nz>.30&&e.len>=8)
  .reduce((best,e)=>!best||e.len>best.len?e:best,null):null;
 // LSB project reports 496 individual fins in 62 eight-segment stacks.
 // Preserve the existing short-edge placements; distribute the small count
 // correction on the longest solar edge, avoiding a cluster of extra fins.
 // The glass supplier documents a point-supported northeast atrium.
 // Only the central six bays of the longest northeast edge are treated:
 // their exact location and width are illustrative, not a surveyed elevation.
 const atriumEdge=lsb?visible.filter(e=>e.nx>.30&&e.nz<-.30&&e.len>=12)
  .reduce((best,e)=>!best||e.len>best.len?e:best,null):null;
 const solarEdges=lsb?visible.filter(e=>e.nx<-.30&&e.nz>.30):[];
 const solarLongest=solarEdges.reduce((best,e)=>!best||e.len>best.len?e:best,null);
 const solarBayCount=e=>Math.max(1,Math.round(e.len));
 const defaultStacks=solarEdges.reduce((sum,e)=>sum+Math.ceil(solarBayCount(e)/2),0);
 const longBays=solarLongest?solarBayCount(solarLongest):0;
 const correctedStacks=Math.ceil(longBays/2)+(62-defaultStacks);
 // If the footprint is substantially revised, retain the ordinary rhythm
 // instead of forcing a historical count onto incompatible geometry.
 const longStackBays=new Set();
 if(longBays&&Math.abs(62-defaultStacks)<=2&&correctedStacks>0&&correctedStacks<=longBays){
  for(let k=0;k<correctedStacks;k++)longStackBays.add(Math.floor((k+.5)*longBays/correctedStacks));
 }
 let column=0;
 for(const e of visible){
  const {a,len,ux,uz,nx,nz}=e,angle=Math.atan2(nx,nz);
  const cap=gates&&(a[0]+e.q[0])/2>maxX-16&&nx>.35;
  const add=(mat,t,y,w,ht,d,offset,rotation=angle,fixedUpper=false,pitch=0)=>{
   if(w<=0||ht<=0||d<=0)return;
   if(gates&&!fixedUpper&&y+ht/2<=splitY+1e-8&&e.ll>0){
    const f=t/len,lnx=e.luz,lnz=-e.lux;
    panels.push({mat,x:e.la[0]+e.lux*e.ll*f+lnx*offset,y,z:e.la[1]+e.luz*e.ll*f+lnz*offset,w:w*e.ll/len,ht,d,angle:rotation+Math.atan2(lnx,lnz)-angle,edge:e.i,t});
   }else panels.push({mat,x:a[0]+ux*t+nx*offset,y,z:a[1]+uz*t+nz*offset,w,ht,d,angle:rotation,...(pitch?{pitch}:{}),...(gates?{edge:e.i,t}:{})});
  };
  const solar=lsb&&nx<-.30&&nz>.30;
  // Align the thin photovoltaic glass fins with the more closely spaced solar curtain-wall bays.
  // Pitch is an estimate, not a surveyed count or exact facade layout.
  const n=Math.max(1,Math.round(len/(solar?1.0:lsb?1.45:ieb?3.25:gates?2.35:3.15))),bay=len/n,margin=Math.min(.12,bay*.07);
  // The IEB east workshop photo shows a brick base instead of a light plinth.
  const workshopBase=ieb&&nx>.65&&len>=8;
  add(workshopBase?"iebBrick":gates?"black":"plinth",len/2,.28,len-margin*2,.56,.12,.06);
  if(workshopBase)panels.at(-1).workshopBase=true;
  add(gates?"black":"metal",len/2,h-.18,len-margin*2,.36,.18,.09);
  // Allen's street elevation has projecting brick piers between the window bays.
  // Estimated relief and spacing, restricted to long visible non-entry edges.
  // Keep the crown, concrete plinth, party walls and collision outline unchanged.
  if(profile.kind==="allen"&&e!==entry&&len>=8){
   const bottom=.56,top=h-1.05,pierWidth=Math.min(.45,bay*.15);
   for(let j=1;j<n;j++){
    add("brick",j*bay,(top+bottom)/2,pierWidth,top-bottom,.34,.16);
    // Ed LaCasse's close-up shows pale coping blocks on the projecting
    // brick piers. Estimated dimensions, no change to shell or crown.
    add("plinth",j*bay,top+.055,pierWidth+.06,.11,.40,.16);
    panels.at(-1).allenPierCoping=true;
   }
   // Ed LaCasse LMN_UW_DSC_13 shows framed glass and a metal skirt
   // between the capped upper brick piers. Use the existing glass and
   // metal batches; dimensions and selected OSM elevation are estimates.
   if(e===allenTerraceEdge){
    const span=bay-pierWidth-.08;
    if(span>.6)for(let j=1;j<n-1;j++){
     const t=(j+.5)*bay;
     const part=(mat,u,y,w,ht,d,offset,kind)=>{
      add(mat,t+u,y,w,ht,d,offset);
      panels.at(-1).allenTerraceRail=kind;
      panels.at(-1).terraceEdge=e.i;
      panels.at(-1).terraceBay=j;
     };
     // The terrace photograph shows intermediate metal uprights between capped brick piers.
     // Split the existing pane without widening the rail envelope; sections are estimated.
     for(const side of [-1,1])
      part("glass",side*(span-.05)/4,h-1.38,(span-.15)/2,.76,.035,.31,"glass");
     part("metal",0,h-1.385,.05,.77,.075,.31,"post");
     part("metal",0,h-.97,span,.06,.075,.31,"top");
     part("metal",0,h-1.80,span,.06,.075,.31,"bottom");
     part("metal",0,h-1.90,span,.14,.055,.31,"skirt");
     // Estimated recessed end cleats bridge the lower rail-to-pier gap.
     for(const side of [-1,1]){
      add("metal",t+side*(span/2+.02),h-1.80,.06,.06,.055,.30);
      Object.assign(panels.at(-1),{allenTerraceCleat:true,terraceEdge:e.i,terraceBay:j});
     }
     for(const side of [-1,1])
      // Fit the post between the rail faces; retain the 10 mm glazing drain gap.
      part("metal",side*(span/2-.025),h-1.385,.05,.77,.075,.31,"post");
    }
   }
  }
  for(let j=0;j<n;j++,column++){
   const t=(j+.5)*bay;
   for(let f=0;f<profile.floors;f++){
    const y=f*fh,door=f===0&&e===entry&&j===Math.floor(n/2);
    if(ieb){
     if(door){
      // UW Engineering's entrance photo shows dark metal-framed glass.
      // Ground-level paired leaves and transom are estimated decorative geometry.
      const dw=Math.min(1.90,bay-.36),dh=Math.min(2.65,fh*.68),sill=.04,top=fh*.90;
      add("iebTrim",t,(top+sill)/2,dw+.16,top-sill,.16,.10);
      for(const side of [-1,1]){
       // Fit each decorative leaf to the clear opening: threshold top,
       // rail underside and 60 mm center/outer posts. Estimated profiles.
       const leafBottom=.07,leafTop=sill+dh-.04;
       add("lobby",t+side*dw/4,(leafBottom+leafTop)/2,dw/2-.06,leafTop-leafBottom,.065,.205);
       panels.at(-1).iebEntryLeaf=true;
       // Estimated pull-bar standoffs join the pane and decorative bar.
       const pullY=sill+dh*.48, pullOffset=.325;
       add("metal",t+side*.12,pullY,.035,.46,.075,pullOffset);
       panels.at(-1).iebEntryHardware="pull";
       const glassFront=.205+.065/2, pullBack=pullOffset-.075/2;
       for(const end of [-1,1]){
        add("metal",t+side*.12,pullY+end*.16,.035,.035,pullBack-glassFront,(glassFront+pullBack)/2);
        panels.at(-1).iebEntryHardware="mount";
       }
       // Seat the outer posts between the threshold and top head.
       // The former profiles crossed both horizontal rail faces.
       add("iebTrim",t+side*dw/2,(leafBottom+top-.07)/2,.06,top-.07-leafBottom,.18,.23);
      }
      // The center post terminates under the transom rail, not inside it.
      const postBottom=.07,postTop=sill+dh-.04;
      add("iebTrim",t,(postBottom+postTop)/2,.06,postTop-postBottom,.18,.23);
      // Fit the upper pane between the modeled rail, head and outer posts.
      // Profile dimensions are estimates, not surveyed.
      const transomBottom=sill+dh+.04,headBottom=top-.07;
      add("lobby",t,(headBottom+transomBottom)/2,dw-.06,headBottom-transomBottom,.065,.205);
      panels.at(-1).iebEntryTransom=true;
      // Fit the intermediate rail between the full-height outer posts.
      // Avoid coplanar trim overlap; retain the head, glass and threshold.
      add("iebTrim",t,sill+dh,dw-.06,.08,.18,.23);
      add("iebTrim",t,top-.035,dw+.16,.07,.18,.23);
      add("metal",t,.035,dw+.10,.07,.20,.19);
      continue;
     }
     // Lara Swimmer/Esto's east elevation shows tall ground-level workshop glazing.
     // Only long east-facing edges; exact bay dimensions and assignment are estimates.
     const workshop=f===0&&nx>.65&&len>=8;
     const broad=workshop||(column+2*f)%5===0, pop=broad&&f>1&&(column+f)%3===0;
     const w=Math.min(bay-.24,workshop?bay*.76:door?bay*.9:broad?bay*.78:bay*(.19+.11*((column+f)%3)));
     const ht=workshop?fh*.84:door?fh*.88:fh*(broad?.78:.70), cy=workshop?fh*.49:y+fh*.52;
     const depth=pop?.48:.12;
     add("iebTrim",t,cy,w+.08,ht+.08,depth,depth/2+.02);
     add("glass",t,cy,w,ht,.055,depth+.025);
     if(workshop){
      panels.at(-1).workshopGlazing="pane";
      // Slim perimeter bars stand proud of glass; maintain solid collision.
      for(const side of [-1,1]){
       add("iebTrim",t+side*(w/2-.025),cy,.05,ht,.075,.185);
       panels.at(-1).workshopGlazing="jamb";
       add("iebTrim",t,cy+side*(ht/2-.03),w-.10,.06,.075,.185);
       panels.at(-1).workshopGlazing="rail";
      }
      add("iebTrim",t,cy,.045,ht-.12,.075,.185);
      panels.at(-1).workshopGlazing="mullion";
      // UW's courtyard exterior shows horizontal dark divisions in the tall
      // workshop glazing. Fit two estimated 50 mm rails to the clear spans
      // between the existing center mullion and perimeter jambs.
      if(w>.145&&ht>.20){
       const span=(w-.145)/2;
       for(const side of [-1,1]){
        add("iebTrim",t+side*(.045/2+span/2),cy+ht*.22,span,.05,.075,.185);
        panels.at(-1).workshopGlazing="transom";
       }
      }
      // East elevation (Lara Swimmer/Esto): the dark workshop glazing reads
      // as recessed behind narrow masonry returns. Add relief outside the
      // existing dark casing, rather than carving the authoritative shell.
      // 80 mm face and 300 mm projection are illustrative, not surveyed.
      for(const side of [-1,1]){
       // Seat the jamb above the sill instead of overlapping its coplanar face.
       // Preserve the original upper reveal edge and the estimated brick section.
       add("iebBrick",t+side*(w/2+.08),cy+.02,.08,ht+.04,.30,.15);
       panels.at(-1).workshopReveal=true;
      }
      // Close the top of the workshop recess between the existing masonry
      // returns. The 40 mm exposed head is an illustrative finish, not a
      // measured lintel; it stops below the continuous facade header.
      if(fh*.91+.04<fh*.93){
       add("iebBrick",t,cy+ht/2+.02,w+.08,.04,.30,.15);
       panels.at(-1).workshopRevealHead=true;
      }
      // Close the masonry reveal below the glazing with a matching brick sill.
      // Its dimensions are an estimated visual cue, not a surveyed detail.
      add("iebBrick",t,cy-ht/2-.04,w+.24,.08,.30,.15);
      panels.at(-1).workshopSill=true;
     }else if(pop){
      // The UW exterior photo shows glazed returns on the projecting black window box,
      // with slim front mullions. Keep the opaque shell/collision behind the decorative glazing.
      const returnOffset=(w+.08)/2+.018,returnTrimDepth=.065;
      for(const side of [-1,1]){
       const returnT=t+side*returnOffset;
       add("glass",returnT,cy,.40,ht-.08,.035,.275,angle+Math.PI/2);
       // UW Engineering's pop-out close-up shows dark horizontal perimeter
       // rails around the side glazing. Reuse the existing metal trim batch;
       // dimensions are illustrative and the mapped shell stays untouched.
       // Fit the side head/sill between the rear jamb and front corner.
       // Avoid intersecting coplanar trim faces; glass remains unchanged.
       const railStart=.10+.05/2,railEnd=depth+.025-.155/2;
       for(const end of [-1,1]){
        // Seat the return rails against the underside of the head and top of the fascia.
        // Matching outer faces must not overlap coplanarly with the widened caps.
        add("iebTrim",returnT,cy+end*(ht/2-.075),railEnd-railStart,.05,.065,(railStart+railEnd)/2,angle+Math.PI/2);
        panels.at(-1).iebReturnRail=true;
       }
       // Continue the existing low front transom across the glazed return.
       // Fit the same 50 mm metal profile between rear and front jambs.
       // Side rail placement is an illustrative modeling estimate.
       if(railEnd>railStart&&ht>.50){
        add("iebTrim",returnT,cy-ht*.38,railEnd-railStart,.05,.065,(railStart+railEnd)/2,angle+Math.PI/2);
        panels.at(-1).iebReturnTransom=true;
       }
       // UW Mark Stone exterior: a dark perimeter frames the projecting window.
       // Estimate a slim rear jamb at the wall-side end of each glazed return.
       // Fit the rear post between the enlarged head and fascia, flush with
       // both return rails. Retain its section and wall-side position.
       add("iebTrim",returnT,cy,.05,ht-.10,.065,.10,angle+Math.PI/2);
       panels.at(-1).iebReturnRearJamb=true;
       // Close the front/side glazing corner with a single deeper metal
       // jamb. The former narrow bar missed the return pane at its outer end.
       // UW Mark Stone photo shows continuous dark perimeter framing;
       // the 100 x 155 mm section is an estimated visual detail.
       // The front posts fit between the 50 mm head and lower fascia returns.
       add("iebTrim",t+side*(w/2+.035),cy,.10,ht-.10,.155,depth+.025);
       panels.at(-1).iebCornerJamb=true;
       add("iebTrim",t+side*w/6,cy,.045,ht-.10,.075,depth+.065);
       panels.at(-1).iebPopoutMullion=true;
      }
      // The UW pop-out close-up shows a slim low horizontal glazing rail.
      // Segment it at the two existing vertical mullions and corner jambs
      // so the front trim has no overlapping coplanar intersections.
      const frontSegments=[[-w/2+.015,-w/6-.0225],
       [-w/6+.0225,w/6-.0225],[w/6+.0225,w/2-.015]];
      for(const [left,right] of frontSegments){
       add("iebTrim",t+(left+right)/2,cy-ht*.38,right-left,.05,.075,depth+.065);
       panels.at(-1).iebPopoutTransom=true;
      }
      // Match the front faces of both corner jambs and mullions, keeping
      // the existing back edge of the cap and fascia at 15 mm from the wall.
      // Model-derived 17.5 mm extension, not a measured facade dimension.
      const capBack=.015,capFront=depth+.025+.155/2;
      const capDepth=capFront-capBack,capOffset=(capFront+capBack)/2;
      // Cover both outer side-rail faces; the previous cap ended 25.5 mm
      // inside each face. Width follows the modeled return frame, not a survey.
      const capWidth=2*returnOffset+returnTrimDepth;
      add("iebTrim",t,cy+ht/2,capWidth,.10,capDepth,capOffset);
      // The photographed lower black fascia is deeper than the top rail.
      // Extend downward only; the existing glazing and upper contact stay fixed.
      add("iebTrim",t,cy-ht/2-.04,capWidth,.18,capDepth,capOffset);
      // Estimated recessed drip edge under the projecting metal fascia.
      // Keep its front and side edges inside the existing cap envelope.
      add("iebTrim",t,cy-ht/2-.145,capWidth-.04,.03,.07,capFront-.055);
      panels.at(-1).iebPopoutDrip=true;
      // Estimated side returns meet the front drip without overlapping it.
      const dripBack=capBack+.02,dripEnd=capFront-.09;
      for(const side of [-1,1]){
       add("iebTrim",t+side*(capWidth/2-.035),cy-ht/2-.145,.03,.03,dripEnd-dripBack,(dripBack+dripEnd)/2);
       panels.at(-1).iebPopoutDripReturn=true;
      }
     }else if(broad||door){
      // The wide flush glazing receives a dark perimeter as well as a center
      // mullion. Reuse the existing trim batch and keep the pane unchanged.
      // Nominal 45/50 mm sections are illustrative, not measured.
      panels.at(-1).iebBroadFrame="pane";
      for(const side of [-1,1]){
       add("iebTrim",t+side*(w/2-.0225),cy,.045,ht,.07,depth+.065);
       panels.at(-1).iebBroadFrame="jamb";
       add("iebTrim",t,cy+side*(ht/2-.025),w-.09,.05,.07,depth+.065);
       panels.at(-1).iebBroadFrame="rail";
      }
      add("iebTrim",t,cy,.045,ht-.10,.07,depth+.065);
      panels.at(-1).iebBroadFrame="mullion";
      // UW's June 2025 exterior photograph shows a horizontal division in
      // tall upper flush glazing. Fit two segments between the jambs and
      // center mullion; do not alter the entrance or projecting window boxes.
      // Section and elevation are estimated rather than measured.
      // Extend the existing split rail to ordinary ground broad glazing, not doors.
      if(w>.135&&(f>0||(!door&&ht>.30))){
       const span=(w-.135)/2;
       for(const side of [-1,1]){
        add("iebTrim",t+side*(.045/2+span/2),cy-ht*.12,span,.05,.07,depth+.065);
        panels.at(-1)[f>0?"iebBroadTransom":"iebGroundBroadTransom"]=true;
       }
      }
     }
     else {
      // Reuse the upper narrow-window trim at ground level, without adding
      // masonry reveals or widening the existing glass or collision.
      // Section sizes are illustrative, not a surveyed ground-floor schedule.
      if(f===0&&w>.09&&ht>.10){
       panels.at(-1).iebGroundNarrow="pane";
       for(const side of [-1,1]){
        add("iebTrim",t+side*(w/2-.0225),cy,.045,ht,.08,.185);
        panels.at(-1).iebGroundNarrow="jamb";
        add("iebTrim",t,cy+side*(ht/2-.025),w-.09,.05,.08,.185);
        panels.at(-1).iebGroundNarrow=side===1?"head":"sill";
       }
       // Reuse the upper narrow-window horizontal profile inside the ground
       // perimeter. The ground-level rail location is illustrative, not surveyed.
       // Keep a clear gap above the bottom rail even for smaller future panes.
       if(ht>.30){
        add("iebTrim",t,cy-ht*.23,w-.09,.045,.08,.185);
        panels.at(-1).iebGroundTransom=true;
       }
       // Ground glazing is framed by masonry on the documented east elevation.
       // Extend the existing upper narrow-window reveal technique to these
       // ground bays where there is enough side clearance. Section sizes and
       // exact bay assignments are estimates; preserve the solid OSM shell.
       if(bay-w>=.42){
        for(const side of [-1,1]){
         add("iebBrick",t+side*(w/2+.07),cy,.06,ht,.28,.14);
         panels.at(-1).iebGroundReveal="jamb";
        }
        add("iebBrick",t,cy+ht/2+.03,w+.20,.06,.28,.14);
        panels.at(-1).iebGroundReveal="head";
       }
      }
      // Mark Stone/UW exterior: narrow vertical windows have dark projecting sills.
      // Fit the existing dark sill beneath both masonry returns on any
      // floor, using the same estimated 20 mm drip projection as at grade.
      // Preserve shallow sills where the mapped bay has no masonry reveal.
      const groundReveal=f===0&&w>.09&&ht>.10&&bay-w>=.42;
      const upperReveal=f>0&&bay-w>=.42;
      if(groundReveal||upperReveal){
       add("iebTrim",t,cy-ht/2-.035,w+.20,.07,.30,.15);
       panels.at(-1)[groundReveal?"iebGroundRevealSill":"iebUpperRevealSill"]=true;
      }else add("iebTrim",t,cy-ht/2-.035,Math.min(bay-.08,w+.14),.07,.21,.115);
      // The east exterior shows deeply shadowed narrow upper openings.
      // Brick jambs and a head create a relative recess without cutting the OSM shell.
      // Dimensions and assignment to upper narrow bays are estimates.
      if(f>0&&bay-w>=.42){
       for(const side of [-1,1]){
        add("iebBrick",t+side*(w/2+.07),cy,.06,ht,.28,.14);
        panels.at(-1).upperNarrowReveal="jamb";
       }
       add("iebBrick",t,cy+ht/2+.03,w+.20,.06,.28,.14);
       panels.at(-1).upperNarrowReveal="head";
       // UW's close exterior photographs show dark perimeter framing inside
       // the masonry recess. Keep the existing sill, and add slim inner
       // jambs and a head rail, proud of the pane but behind the brick face.
       for(const side of [-1,1]){
        add("iebTrim",t+side*(w/2-.0225),cy,.045,ht,.08,.185);
        panels.at(-1).iebNarrowFrame="jamb";
       }
       // Fit head and sill between full-height jambs. The dark lower
       // edge is visible in UW's exterior photo; rail dimensions are estimated.
       for(const side of [-1,1]){
        add("iebTrim",t,cy+side*(ht/2-.025),w-.09,.05,.08,.185);
        panels.at(-1).iebNarrowFrame=side===1?"head":"sill";
       }
       // Slim dark horizontal breaks in the reference narrow glazing.
       // Reuse the trim; the height and section are illustrative.
       if(w>.09&&ht>.20){
        add("iebTrim",t,cy-ht*.23,w-.09,.045,.08,.185);
        panels.at(-1).iebNarrowTransom=true;
       }
      }
     }
     // KieranTimberlake describes darker honed brick interspersed in a
     // rough masonry field. Keep the estimated staggered accents strictly
     // within exposed side piers, clear of the window casing and bay ends.
     const inner=w/2+.13, space=bay/2-.12-inner, brickWidth=Math.min(.22,space*.62);
     if(brickWidth>=.12){
      for(const side of [-1,1])for(let k=0;k<7;k++){
       if((column*3+f*7+k*5+(side===1?4:0))%11>=3)continue;
       const fraction=((column+f+k)%3+1)/4;
       const shift=inner+brickWidth/2+(space-brickWidth)*fraction;
       add("iebAccent",t+side*shift,y+fh*(.20+.10*k),brickWidth,.075,.022,.016);
       panels.at(-1).masonryAccent=true;
      }
     }
    }else if(lsb){
     const podium=f===0,glassHeight=fh*(podium?.66:.88),w=bay-2*margin;
     // The architect describes natural timber on the north elevation.
     // Model alternating full-height wood bays on the long northeast-facing
     // edges; preserve the six central atrium bays and existing west accents.
     // Bay rhythm and placement are illustrative, not a surveyed panel schedule.
     const northTimber=nx>.30&&nz<-.30&&len>=8&&j%2===0;
     const copper=!solar&&f>0&&(northTimber||(nx<-.35&&((column%5)===0||column%5===1)));
     const pointAtrium=e===atriumEdge&&!podium&&j>=Math.floor(n/2)-3&&j<Math.floor(n/2)+3;
     // Kawneer documents wider custom mullions for the PV-bearing bays.
     // Estimated 105 mm face and 220 mm depth; preserve the glazing and fin roots.
     const finBay=solar&&f>=2&&(e===solarLongest&&longStackBays.size?longStackBays.has(j):j%2===0);
     // Two adjacent storefront bays form a ground-based glazed entry.
     // Reference photo: dark framed leaves, upper glazing and metal pull handles.
     // Bay choice, hardware and dimensions are illustrative, not surveyed.
     const entryLeaf=podium&&e===entry&&(j===Math.floor(n/2)||j===Math.floor(n/2)-1);
     if(entryLeaf){
      const sill=.045,dh=Math.min(2.55,fh*.66),top=fh*.88,dw=w-.10;
      add("black",t,(top+sill)/2,w,top-sill,.13,.09);
      // Northshore's entrance photo shows broad dark bottom door rails.
      // Approximate a 300 mm kick rail, with the glass stopping at its head
      // and the rail fitted between the existing 55 mm vertical jambs.
      // Fit the lower pane to the clear jamb span and underside of the head rail.
      const kickHeight=.30, glassBottom=sill+kickHeight, glassTop=sill+dh-.045;
      add("lobby",t,(glassBottom+glassTop)/2,dw-.055,glassTop-glassBottom,.065,.18);
      add("black",t,sill+kickHeight/2,dw-.055,kickHeight,.11,.20);
      panels.at(-1).lsbEntryTrim="kickRail";
      // Stop lower jambs at the underside of the continuous head rail.
      for(const side of [-1,1]){
       add("black",t+side*dw/2,sill+(dh-.045)/2,.055,dh-.045,.12,.20);
       panels.at(-1).lsbEntryTrim="lowerJamb";
      }
      add("black",t,sill+dh,dw+.06,.09,.13,.20);
      // Fit the upper glazing to the clear opening between the dark jambs
      // and rails, eliminating the 25 mm overlap at the top and side gaps.
      const transomBottom=sill+dh+.045,transomTop=top-.07;
      add("lobby",t,(transomTop+transomBottom)/2,dw-.055,transomTop-transomBottom,.065,.18);
      add("black",t,top-.035,w,.07,.13,.20);
      const inner=j===Math.floor(n/2)?-1:1;
      // Northshore exterior shows long pull bars and dark jambs around the
      // upper entrance glazing. Dimensions are visual estimates.
      for(const side of [-1,1]){
       add("black",t+side*dw/2,(transomBottom+transomTop)/2,.055,transomTop-transomBottom,.12,.20);
       panels.at(-1).lsbEntryTrim="upperJamb";
      }
      // Northshore Exteriors shows pale capital letters on the upper glass.
      // Original condensed 5x7 relief lettering, not a copied font or texture.
      // Split at the existing central jamb; all dimensions are estimates.
      const lettering=j===Math.floor(n/2)?"LIFE SCIENCES":"BUILDING";
      const columns=lettering.length*6-1;
      const sx=Math.min(.016,(dw-.19)/77);
      const sy=Math.min(.018,(transomTop-transomBottom-.10)/7);
      if(sx>=.005&&sy>=.008){
       for(let k=0;k<lettering.length;k++){
        const glyph=entryGlyphs[lettering[k]];if(!glyph)continue;
        for(let row=0;row<7;row++)for(let col=0;col<5;){
         if(!(glyph[row]&(16>>col))){col++;continue;}
         const start=col;while(col<5&&(glyph[row]&(16>>col)))col++;
         const u=(k*6+(start+col)/2-columns/2)*sx;
         // Increasing facade t points left when viewed from outside.
         // Back of the 12 mm relief touches the upper glass face.
         add("lsbSilver",t-u,(transomTop+transomBottom)/2+(3-row)*sy,
          (col-start)*sx,sy,.012,.2185);
         panels.at(-1).lsbEntrySign=lettering;
         panels.at(-1).signGlyph=k;
        }
       }
      }
      const handleT=t+inner*dw*.32,handleY=sill+dh*.48;
      add("metal",handleT,handleY,.04,.95,.075,.27);
      panels.at(-1).lsbEntryTrim="pull";
      for(const side of [-1,1]){
       // Fit standoffs to the exact modeled glass and pull faces (20 mm gap).
       add("metal",handleT,handleY+side*.38,.035,.04,.020,.2225);
       panels.at(-1).lsbEntryTrim="mount";
      }
     }else if(pointAtrium){
      // Vitro's case study photograph shows a tall, minimally framed glazed
      // atrium with cable-supported panes. Use opaque exterior glazing cues,
      // not a transparent interior. All fitting dimensions are estimates.
      // Narrow the estimated horizontal glazing joint from 90 mm to 24 mm.
      const cy=y+fh*.5, gh=fh-.024;
      // Fine vertical joints, matching the minimalist point-supported wall.
      // Preserve existing cable and clip positions.
      const paneWidth=bay-.024;
      add("lsbGlass",t,cy,paneWidth,gh,.11,.07);
      panels.at(-1).pointAtrium="pane";
      for(const side of [-1,1]){
       // The point-supported glass uses vertical cables, rather than
       // separate floor-height frame pieces. Bridge the inter-floor gaps
       // with one uninterrupted cable per position, within the old pane limits.
       if(f===1){
        const low=fh+.012,high=h-.012;
        add("metal",t+side*w*.35,(low+high)/2,.018,high-low,.065,.12);
        panels.at(-1).pointAtrium="cable";
       }
       for(const level of [-1,1]){
        // Seat the estimated point fitting on the glass face while retaining cable contact.
        const clipT=t+side*w*.35,clipY=cy+level*gh*.39;
        // Illustrative spider fitting: preserve its 90 mm envelope and
        // contact planes; narrower stem and two fitted arms replace the block.
        add("metal",clipT,clipY,.036,.09,.05,.15);
        panels.at(-1).pointAtrium="clip";
        for(const arm of [-1,1]){
         add("metal",clipT+arm*.0315,clipY,.027,.036,.05,.15);
         panels.at(-1).pointAtrium="clipArm";
        }
       }
      }
     }else if(copper){
      // Parklex confirms Rustik natural timber cladding; Kevin Scott's
      // exterior close-up shows tall rectangular panels with fine dark joints.
      // Retain the existing facade extent and face plane. The 14 mm joints
      // and panel subdivisions are estimated, not a measured panel schedule.
      const ht=fh-.06, cols=w>=1.10?2:1, rows=2, gap=.014;
      add("black",t,y+fh*.5,w,ht,.08,.06);
      if(northTimber)panels.at(-1).lsbNorthTimber=true;
      const pw=(w-gap*(cols-1))/cols, ph=(ht-gap*(rows-1))/rows;
      for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
       add("lsbCopper",t+(col-(cols-1)/2)*(pw+gap),
        y+fh*.5+(row-(rows-1)/2)*(ph+gap),pw,ph,.045,.1175);
      }
     }
     else{
      // Northshore's entrance image shows tall dark-framed ground glazing
      // beneath the timber volume. Extend ordinary north podium bays to the
      // existing plinth; preserve entry leaves and the upper facade.
      // Frame section, head height and exact bay positions are estimates.
      const northPodium=podium&&nx>.30&&nz<-.30&&len>=8&&w>.32;
      const low=.56,high=fh*.94;
      const gh=northPodium?high-low:glassHeight;
      const cy=northPodium?(low+high)/2:y+fh*.52;
      add(podium?"lobby":"lsbGlass",t,cy,w,gh,.11,.07);
      if(northPodium)panels.at(-1).lsbPodiumFrame="glass";
      // Match the dark storefront grid: the central bar shares the same
      // face and backing plane as its adjoining jambs and horizontal rails.
      const northUpper=!podium&&nx>.30&&nz<-.30&&len>=8&&w>.32;
      // The custom solar mullion supports the full two-fin module. The
      // lower fin previously extended 0.02 floor heights below the metal.
      // Extend only the custom support downward to the modeled fin root;
      // keep glass, fin area, upper datum and ordinary storefronts intact.
      const mullionY=finBay?cy-fh*.01:cy,mullionHeight=finBay?fh*.90:gh;
      add((northPodium||northUpper)?"black":"metal",t,mullionY,finBay?.105:.055,mullionHeight,(northPodium||northUpper)?.08:finBay?.22:.16,(northPodium||northUpper)?.16:.14);
      if(northPodium){
       panels.at(-1).lsbPodiumFrame="mullion";
       const jamb=.055,rail=.055,center=.055,half=(w-2*jamb-center)/2;
       for(const side of [-1,1]){
        add("black",t+side*(w-jamb)/2,cy,jamb,gh,.08,.16);
        panels.at(-1).lsbPodiumFrame="jamb";
        for(const level of [-1,1]){
         add("black",t+side*(center/2+half/2),cy+level*(gh-rail)/2,half,rail,.08,.16);
         panels.at(-1).lsbPodiumFrame=level<0?"sill":"head";
        }
        // Northshore entrance photo shows a horizontal storefront rail above
        // the door heads. Estimated datum; fit between existing vertical bars.
        const transomY=low+gh*.65;
        add("black",t+side*(center/2+half/2),transomY,half,rail,.08,.16);
        panels.at(-1).lsbPodiumFrame="transom";
       }
      }
      // Mission Glass exterior: ordinary ground-floor glazing also has
      // slim perimeter framing. Reuse the existing metal center profile;
      // keep the north entry treatment separate and fit rails to clear spans.
      // Section and exact bay assignment are illustrative, not surveyed.
      if(podium&&!northPodium&&w>.32){
       const jamb=.055,rail=.055,center=.055,half=(w-2*jamb-center)/2;
       for(const side of [-1,1]){
        add("metal",t+side*(w-jamb)/2,cy,jamb,gh,.16,.14);
        panels.at(-1).lsbOrdinaryPodiumFrame="jamb";
        for(const level of [-1,1]){
         add("metal",t+side*(center/2+half/2),cy+level*(gh-rail)/2,half,rail,.16,.14);
         panels.at(-1).lsbOrdinaryPodiumFrame=level<0?"sill":"head";
        }
        // Estimated storefront transom, fitted between the existing jamb
        // and center profile. North podium and entrance doors are separate.
        add("metal",t+side*(center/2+half/2),cy+gh*.15,half,rail,.16,.14);
        panels.at(-1).lsbOrdinaryPodiumFrame="transom";
       }
      }
      // The north timber/glazing photo shows dark perimeter framing around
      // the narrow vertical windows. Approximate the casing only on the
      // ordinary upper north bays; leave the point-supported atrium and
      // photovoltaic facade untouched. Fit rails between the jambs and
      // existing uninterrupted central mullion (no coplanar intersections).
      if(northUpper){
       const jamb=.05,rail=.045,center=.055,cy=y+fh*.52;
       const half=(w-2*jamb-center)/2;
       for(const side of [-1,1]){
        add("black",t+side*(w-jamb)/2,cy,jamb,glassHeight,.08,.16);
        panels.at(-1).lsbNorthWindowFrame="jamb";
        for(const level of [-1,1]){
         add("black",t+side*(center/2+half/2),cy+level*(glassHeight-rail)/2,half,rail,.08,.16);
         panels.at(-1).lsbNorthWindowFrame=level<0?"sill":"head";
        }
        // Mission Glass close-up shows a slim horizontal joint across the
        // vertical blue glazing. Split at the existing center mullion and
        // jambs; estimated upper transom position and 35 mm face.
        add("black",t+side*(center/2+half/2),cy+glassHeight*.28,half,.035,.08,.16);
        panels.at(-1).lsbNorthWindowFrame="transom";
       }
      }
     }
     if(pointAtrium){
      // Point-supported glass has fine joints, not projecting metal transoms.
      // Keep the dark joint behind the glass face, and inside the roof height.
      // One continuous recessed joint per row avoids bright shell slivers
      // between adjacent panes. Match the glass run, not the entire OSM edge.
      const first=Math.max(0,Math.floor(n/2)-3),last=Math.min(n,Math.floor(n/2)+3);
      if(j===first){
       // A single recessed dark backing conceals the opaque silver shell
       // through all internal vertical joints, without adding visible mullions.
       // Its face is behind the panes and horizontal joints. Not actual
       // transparent glazing or a surveyed assembly.
       if(f===1){
        const low=fh+.012,high=h-.012;
        add("black",(first+last)*bay/2,(low+high)/2,(last-first)*bay-.024,high-low,.04,.04);
        panels.at(-1).pointAtrium="backing";
        // Recessed half-joints at the two outer bay boundaries. Stop at
        // the existing 360 mm roof edge cap, rather than intersecting it.
        const sealTop=h-.36;
        for(const side of [-1,1]){
         const edgeT=side<0?first*bay+.006:last*bay-.006;
         add("black",edgeT,(fh+sealTop)/2,.012,sealTop-fh,.06,.09);
         panels.at(-1).pointAtrium="sideSeal";
        }
       }
       // Fit the five internal vertical silicone joints between adjacent
       // panes. The last row stops beneath the existing roof cap.
       const jointLow=y+.012,jointHigh=Math.min(y+fh-.012,h-.36);
       for(let k=first+1;k<last;k++){
        add("black",k*bay,(jointLow+jointHigh)/2,.024,jointHigh-jointLow,.06,.09);
        panels.at(-1).pointAtrium="verticalSeal";
       }
       const top=f===profile.floors-1;
       // Internal joints span 24 mm; the roof and sill terminate in
       // 12 mm half-joints so neither overlaps the adjacent glass.
       add("black",(first+last)*bay/2,y+fh-(top?.006:0),
        (last-first)*bay-.024,top?.012:.024,.06,.09);
       panels.at(-1).pointAtrium="rail";
       if(f===1){
        add("black",(first+last)*bay/2,fh+.006,
         (last-first)*bay-.024,.012,.06,.09);
        panels.at(-1).pointAtrium="sillSeal";
       }
      }
     }else if(solar&&f>=2){
      // The south elevation has continuous pale metal bands across the
      // photovoltaic curtain wall. Replace the fragmented per-bay strips
      // with one original strip per straight OSM edge and floor, retaining
      // the previous vertical envelope and edge clearance. Estimated profile.
      if(j===0){
       // The architect's solar-fin close-up shows a pale perimeter frame
       // around stacked glazed volumes. Strengthen the long elevation's
       // middle and roof edges, without moving the OSM shell or PV fins.
       const outerFrame=e===solarLongest&&(f===3||f===5);
       add("lsbSilver",len/2,y+fh-.065,len-.04,.13,outerFrame?.52:.22,outerFrame?.26:.12);
       panels.at(-1).lsbSolarBand=true;
       if(outerFrame)panels.at(-1).lsbSolarFrame="band";
       if(e===solarLongest&&(f===2||f===4)){
        // Estimated shallow relief, not the actual multi-metre cantilever.
        if(f===2){
         add("lsbSilver",len/2,y+.065,len-.04,.13,.52,.26);
         panels.at(-1).lsbSolarFrame="base";
        }
        const low=y+(f===2?.13:0),high=y+2*fh-.13;
        for(const end of [.18,len-.18]){
         add("lsbSilver",end,(low+high)/2,.12,high-low,.52,.26);
         panels.at(-1).lsbSolarFrame="jamb";
        }
       }
      }
     }else if(copper){
      // Mission Glass's exterior close-up shows fine dark joints instead
      // of silver spandrels interrupting the vertical timber strips.
      // Recess the estimated 60 mm floor seam behind the timber face.
      const seam=f===profile.floors-1?.03:.06;
      add("black",t,y+fh-(f===profile.floors-1?seam/2:0),w,seam,.08,.06);
      panels.at(-1).lsbTimberSeam=true;
     }else add("lsbSilver",t,y+fh-.065,bay-.04,.13,.20,.11);
     if(solar&&f>=2){
      // Keep the three aligned transom lines continuous behind the solar
      // fins, across one straight mapped edge only. Reuse the existing
      // metal batch and section; no joins across corners or change to glass.
      if(j===0){
       add("metal",len/2,y+fh*.52,len-.04,.045,.10,.13);
       panels.at(-1).lsbSolarTransom="center";
       for(const side of [-1,1]){
        add("metal",len/2,y+fh*.52+side*glassHeight*.28,len-.04,.04,.10,.13);
        panels.at(-1).lsbSolarTransom=side<0?"lower":"upper";
       }
      }
      // The project documents two frameless glass segments per story/module,
      // eight vertically stacked across four levels, held by custom mullions.
      // Alternate existing bays to approximate the documented column count;
      // retain every curtain-wall pane/transom and align roots with its mullion.
      // Module height, 25 mm joint and projected dimensions are estimates.
      if(finBay){
       const moduleHeight=fh*.90, gap=.025, segmentHeight=(moduleHeight-gap)/2;
       // Project reports 6412 square feet total fin area. Estimate projection
       // from one broad face per segment, not a surveyed glass dimension.
       const depth=Math.min(.70,Math.max(.45,6412*.09290304/496/segmentHeight));
       const root=.15;
       for(const side of [-1,1])
        add("pv",t,y+fh*.51+side*(segmentHeight+gap)/2,.028,segmentHeight,depth,root+depth/2);
      }
     }
     if(entryLeaf){
      // Meet the modeled 45 mm door sill exactly; avoid a 5 mm overlap.
      add("metal",t,.045/2,w,.045,.20,.17);
      panels.at(-1).lsbEntryTrim="threshold";
     }
    }else if(gates){
     // Pair consecutive stories into vertical rainscreen strips. Four finish variants
     // approximate the documented flat/grooved matte/gloss terracotta, not timber.
     const tier=Math.floor((f-1)/2);
     // The street panorama shows the curved end dominated by broad dark glazing,
     // with isolated clay strips. Keep the denser alternating rhythm elsewhere.
     const strip=cap?((column+tier)%5===0||(column+tier)%11===1):((column+tier)%3===0||(column+tier)%7===1);
     const solid=(f>0&&strip)||(f===0&&cap&&!door&&column%3===0);
     if(solid){
      const w=bay-2*margin,finish=((column+tier)%4+4)%4,mat="clay"+finish;
      // Mapillary 1021371153329516 shows deep projecting upper clay bands
      // around the curved end. ECO Cladding confirms varying cavity depths.
      // Estimated additional 180 mm relief on the upper (non-setback) shell;
      // keep the inner face fixed and move the joint cues with the clay face.
      const depth=(finish>=2?.23:.15)+(cap&&f>=2?.18:0);
      // The east-end street panorama shows isolated short clay blocks below the
      // tall recessed glazing. Alternate their estimated position at ground level,
      // without altering the paired upper-story rainscreen or the collision shell.
      const short=cap&&f===0, low=short&&Math.floor(column/3)%2===0;
      // Street panorama: short base panels alternate with substantially taller
      // hanging clay strips, with dark glazed bays above the lower blocks.
      // Heights and bay assignments are visual estimates, not measured dimensions.
      const panelHeight=short?fh*(low?.36:.64):fh-.14;
      const center=short?y+fh*(low?.20:.64):y+fh*.5;
      if(low){
       const cy=y+fh*.68, gh=fh*.52;
       add("lobby",t,cy,w,gh,.085,.065);
       panels.at(-1).gatesLowWindow="pane";
       // Close the visible transition between projecting clay and recessed glazing.
       // The panorama shows dark metal at this change of plane; the two flashing
       // profiles below are illustrative, not a measured weatherproofing detail.
       const clayTop=center+panelHeight/2, glassBottom=cy-gh/2;
       const rise=glassBottom-clayTop, front=depth+.045, inner=.13;
       if(rise>.035&&front>inner+.025){
        add("black",t,(clayTop+glassBottom)/2,w,rise,.09,.085);
        panels.at(-1).gatesLowSill="riser";
        add("black",t,clayTop+.0125,w,.025,front-inner,(front+inner)/2);
        panels.at(-1).gatesLowSill="cap";
       }
       // Estimated perimeter trim on the existing recessed pane. Fit rails
       // between the jambs and keep the dark glazing within the original bay.
       const frame=Math.min(.05,w*.08);
       // Split the horizontal rail at the two continuous vertical mullions.
       // All black framing now shares the existing perimeter face plane.
       // Section dimensions are estimated, not measured.
       const mw=.042, mx=w*.26;
       for(const [lo,hi] of [[-w/2+frame,-mx-mw/2],[-mx+mw/2,mx-mw/2],[mx+mw/2,w/2-frame]]){
        if(hi<=lo)continue;
        add("black",t+(lo+hi)/2,cy,hi-lo,.045,.10,.13);
        panels.at(-1).gatesLowWindow="transom";
       }
       for(const side of [-1,1]){
        add("black",t+side*mx,cy,mw,gh-2*frame,.10,.13);
        panels.at(-1).gatesLowWindow="mullion";
        add("black",t+side*(w-frame)/2,cy,frame,gh,.10,.13);
        panels.at(-1).gatesLowWindow="jamb";
        add("black",t,cy+side*(gh-frame)/2,w-2*frame,frame,.10,.13);
        panels.at(-1).gatesLowWindow="rail";
       }
      }
      // Street panorama: the hanging clay blocks have a dark recessed base.
      // Model a dark glazing cue with narrow metal frame, not a verified doorway.
      // Keep the entire cue on the lower ring and below the clay edge.
      if(short&&!low){
       // Seat the recess on the existing 560 mm plinth rather than burying its sill.
       const bottom=.56,top=center-panelHeight/2-.08,gh=top-bottom,gw=w-.12;
       if(gh>.20&&gw>.25){
        const cy=(bottom+top)/2;
        add("glass",t,cy,gw,gh,.085,.065);
        for(const side of [-1,1])add("black",t+side*(gw/2-.025),cy,.05,gh,.105,.135);
        for(const yy of [bottom+.025,top-.025])add("black",t,yy,gw-.10,.05,.105,.135);
        // Close the modeled 80 mm head gap with a dark metal return from
        // the recessed glazing to the projecting clay face. This section is
        // illustrative; the street image does not resolve its dimensions.
        const clayBottom=center-panelHeight/2,front=depth+.045,inner=.08;
        if(clayBottom>top&&front>inner){
         add("black",t,(top+clayBottom)/2,gw,clayBottom-top,front-inner,(front+inner)/2);
         panels.at(-1).gatesHangingHead=true;
        }
       }
      }
      add(mat,t,center,w,panelHeight,depth,depth/2+.045);
      // Mapillary 1021371153329516: a dark horizontal soffit closes the
      // base of the projecting upper clay strips. Approximate the underside
      // with a recessed metal closure at the setback, not a structural claim.
      if(cap&&f===2){
       const closureDepth=depth+.04;
       add("black",t,splitY,w-.04,.14,closureDepth,closureDepth/2-.02,angle,true);
       panels.at(-1).claySoffit=true;
      }
      // Mapillary 1021371153329516: deep dark vertical reveals flank the
      // projecting clay at the curved east end. Estimate slim metal liners
      // within the existing bay margin, recessed behind the clay face.
      if(cap&&f>0&&margin>=.064){
       for(const side of [-1,1])
        add("black",t+side*(w/2+.032),center,.064,panelHeight-.08,.095,.075);
      }
      for(const k of (finish%2===0?[0]:[-1,0,1]))add("clayJoint",t+k*w/4,center,.018,panelHeight-.08,.018,depth+.052);
      // The curved-end panorama shows horizontal courses across the lower clay blocks.
      // Approximate a maximum 0.65 m course height, leaving the upper rainscreen unchanged.
      if(short){
       const courses=Math.max(2,Math.ceil(panelHeight/.65));
       for(let k=1;k<courses;k++){
        const yy=center+panelHeight*(k/courses-.5);
        add("clayJoint",t,yy,w-.035,.016,.016,depth+.052);
        // The street panorama shows the lower clay courses continuing around
        // the corner. Preserve physical seam dimensions after lower-ring scaling:
        // t is measured on the upper edge, but depth is in world metres.
        const scale=e.ll/len;
        if(scale>0&&depth>.10)for(const side of [-1,1]){
         add("clayJoint",t+side*(w/2+.007/scale),yy,(depth-.03)/scale,.016,.016,depth/2+.045,angle+Math.PI/2);
         panels.at(-1).lowerClaySideJoint=true;
        }
       }
      }else for(const k of [-.16,.17])add("clayJoint",t,center+k*fh,w-.035,.016,.016,depth+.052);
      // Panorama 1021371153329516 shows the horizontal terracotta courses
      // continuing around the projecting upper ends. Carry the existing
      // face seams onto both exposed side returns without widening the clay.
      // A thin seam cue, not a measured rainscreen joint or source texture.
      if(cap&&f>=2&&depth>.10){
       for(const side of [-1,1])for(const k of [-.16,.17]){
        add("clayJoint",t+side*(w/2+.007),center+k*fh,depth-.03,.016,.016,depth/2+.045,angle+Math.PI/2);
        panels.at(-1).claySideJoint=true;
       }
      }
     }else{
      const w=bay-2*(cap&&f>0?Math.min(.045,margin):margin);
      // East-end photo: dark base below the recessed ground-floor glazing.
      const eastBase=cap&&f===0&&!door;
      const cy=y+fh*(eastBase?.65:f===0?.51:.57), gh=fh*(eastBase?.54:f===0?.88:.68);
      add(f===0?"lobby":"glass",t,cy,w,gh,.085,.065);
      const eastFrame=eastBase&&w>.42?.06:0;
      if(eastBase){
       // Close the modeled gap between the dark metal base and the glazing.
       // Keep the lower edge and depth; dimensions are estimated.
       const baseBottom=fh*.01,baseTop=cy-gh/2;
       add("black",t,(baseBottom+baseTop)/2,w,baseTop-baseBottom,.14,.085);
       panels.at(-1).gatesEastBase=true;
       // Recessed dark glazing has narrow vertical divisions and a horizontal
       // transom; these are decorative metal profiles, not a transparent interior.
       // Estimated perimeter on the existing lower-ring glazing. The add()
       // mapping scales all horizontal dimensions consistently with the setback.
       // Keep the pane, base and material batch unchanged.
       // Continuous vertical profiles divide the horizontal transom into
       // clear spans. Align their outer faces to the 195 mm perimeter face,
       // avoiding overlapping boxes and stepped joints on the lower ring.
       const posts=[{u:0,half:.055/2}];
       if(w>=1.65)for(const k of [-1,1])posts.push({u:k*w*.26,half:.042/2});
       posts.sort((a,b)=>a.u-b.u);
       let left=-w/2+eastFrame;
       for(const post of [...posts,{u:w/2-eastFrame,half:0}]){
        const right=post.u-post.half;
        if(right>left){
         add("black",t+(left+right)/2,cy+gh*.20,right-left,.045,.085,.1525);
         panels.at(-1).gatesEastFrame="transom";
        }
        left=post.u+post.half;
       }
       if(w>=1.65)for(const k of [-1,1]){
        add("black",t+k*w*.26,cy,.042,gh-2*eastFrame,.075,.1575);
        panels.at(-1).gatesEastFrame="mullion";
       }
       if(eastFrame){
        for(const side of [-1,1]){
         add("black",t+side*(w-eastFrame)/2,cy,eastFrame,gh,.11,.14);
         panels.at(-1).gatesEastFrame="jamb";
         add("black",t,cy+side*(gh-eastFrame)/2,w-2*eastFrame,eastFrame,.11,.14);
         panels.at(-1).gatesEastFrame="rail";
        }
       }
      }
      // Shallow black horizontal eyebrows over upper glazing on the photographed curved end.
      if(cap&&f>0){
       // Thin continuous-looking horizontal glazing division, estimated from the curved end.
       // Match the perimeter's outer face without moving the inner face.
       // The intermediate bar then projects 10 mm beyond the generic mullion,
       // removing their formerly coplanar front faces at the intersection.
       const upperJamb=.09; // estimated 90 mm dark perimeter, flush with the pane edge
       add("black",t,cy+gh*.26,w>.42?w-2*upperJamb:w,.052,.11,.14);
       // Mapillary 1021371153329516: dark frame surrounds the broad end glazing.
       // Approximate the narrow jambs using the existing black metal batch.
       if(w>.42){
        for(const side of [-1,1])
         add("black",t+side*(w-upperJamb)/2,cy,upperJamb,gh,.11,.14);
        // Broad dark perimeter visible around the curved-end glazing
        // (Mapillary 1021371153329516). Estimated jamb/rail sizes; cover the
        // full pane edge and fit horizontal profiles between inner jamb faces.
        // The add() function scales both widths consistently on setback bays.
        for(const side of [-1,1])
         add("black",t,cy+side*(gh/2-.0275),w-2*upperJamb,.055,.11,.14);
       }
      }
      if(cap&&f>=2){
       add("black",t,y+fh*.94,w,.10,.42,.25);
       add("black",t,y+fh*.94,w,.14,.08,.46);
      }
      // Seat the opaque spandrel against the lower glazing edge. The former
      // top overlapped the glass by 0.02 story heights and masked its sill.
      // Keep the existing lower datum, normal offset and material.
      if(f>0){
       const bottom=y+fh*.01,top=cy-gh/2;
       add("black",t,(bottom+top)/2,w,top-bottom,.12,.08);
       panels.at(-1).gatesUpperSpandrel=true;
       // Terra5 close-up: a narrow vertical joint divides the dark spandrel.
       // Add two thin ACM faces on the original backing, leaving a recessed
       // 18 mm nominal seam. This section is illustrative, not surveyed.
       if(w>.42){
        const seam=.018,face=(w-seam)/2;
        for(const side of [-1,1]){
         add("black",t+side*(seam+face)/2,(bottom+top)/2,face,top-bottom,.025,.1525);
         panels.at(-1).gatesSpandrelFace=true;
        }
       }
      }
      // Fit the center mullion inside the curved-end upper perimeter rails.
      // It previously extended into the opaque spandrel and above the glass.
      // Preserve the existing section and lower-ring mapping.
      const framedUpper=cap&&f>0&&w>.42;
      // The Allen School exterior and ECO Cladding close-up show the upper
      // glazing enclosed by dark metal. Reuse the ground curtain-wall framing
      // section and the lower-ring scaling path. Section sizes are estimates.
      const plainUpper=f>0&&!framedUpper;
      const upperFrame=plainUpper?Math.min(.055,w*.08,gh*.08):0;
      if(upperFrame>0){
       for(const side of [-1,1]){
        add("black",t+side*(w-upperFrame)/2,cy,upperFrame,gh,.13,.12);
        panels.at(-1).gatesPlainUpperFrame="jamb";
        add("black",t,cy+side*(gh-upperFrame)/2,w-2*upperFrame,upperFrame,.13,.12);
        panels.at(-1).gatesPlainUpperFrame="rail";
       }
      }
      // Cladding Corp's Terra5 case study close-up shows a short horizontal
      // subdivision in side glazing next to the dark spandrel.
      // Reuse the ordinary upper frame plane for an illustrative vent rail
      // on selected bays, not a measured operable-window schedule.
      if(plainUpper&&upperFrame>0&&w>2*upperFrame+.055+.36&&(column+f)%3===0){
       const span=(w-2*upperFrame-.055)/2;
       add("black",t-(.055/2+span/2),cy-gh*.28,span,Math.min(.045,upperFrame),.13,.12);
       panels.at(-1).gatesPlainUpperVentRail=true;
      }
      // UW Engineering exterior: slim dark perimeter profiles around ordinary
      // ground-level curtain wall bays. Reuse the east-base frame technique;
      // section dimensions are estimated, not measured. Leave entrances intact.
      const plainGround=f===0&&!eastBase&&!door;
      const groundFrame=plainGround?Math.min(.055,w*.08,gh*.08):0;
      if(groundFrame>0){
       for(const side of [-1,1]){
        add("black",t+side*(w-groundFrame)/2,cy,groundFrame,gh,.13,.12);
        panels.at(-1).gatesPlainGroundFrame="jamb";
        add("black",t,cy+side*(gh-groundFrame)/2,w-2*groundFrame,groundFrame,.13,.12);
        panels.at(-1).gatesPlainGroundFrame="rail";
       }
      }
      // MCLV's plaza photograph shows a low horizontal division in the
      // tall ground-level curtain wall. The exact datum and section are estimated.
      // Keep both segments between the existing jambs and center mullion,
      // on the same front plane; no coplanar overlap at their joints.
      if(plainGround&&groundFrame>0&&w>2*groundFrame+.055){
       const span=(w-2*groundFrame-.055)/2;
       for(const side of [-1,1]){
        add("black",t+side*(.055/2+span/2),cy-gh*.17,span,Math.min(.045,groundFrame),.13,.12);
        panels.at(-1).gatesPlainGroundTransom=true;
       }
      }
      add("black",t,eastBase||framedUpper||plainUpper||plainGround?cy:y+fh*.53,.055,eastBase?gh-2*eastFrame:framedUpper?gh-.11:plainGround?gh-2*groundFrame:plainUpper?gh-2*upperFrame:fh*.87,.13,eastBase?.13:.12);
      if(plainGround)panels.at(-1).gatesPlainGroundMullion=true;
      if(eastBase)panels.at(-1).gatesEastFrame="center";
      if(framedUpper)panels.at(-1).gatesUpperMullion=true;
      if(plainUpper)panels.at(-1).gatesPlainUpperMullion=true;
      if(door){
       const dh=Math.min(2.55,fh*.84),dw=Math.min(1.9,w*.9);
       // Mission Glass documents all-glass entrances. Fit two decorative
       // leaves to the clear widths between the three existing metal posts.
       // The head underside is 15 mm below the previous modeled leaf top.
       // Estimated profiles only; retain the OSM shell and collision.
       const jamb=.055,sill=.06,clearHeight=dh-.015;
       // Close the modeled gap below both leaves and posts with a continuous
       // dark threshold at grade. Dimensions are illustrative, not surveyed.
       add("black",t,sill/2,dw+jamb,sill,.15,.19);
       panels.at(-1).gatesEntry="threshold";
       for(const k of [-1,1]){
        add("lobby",t+k*dw/4,sill+clearHeight/2,dw/2-jamb,clearHeight,.09,.135);
        panels.at(-1).gatesEntry="leaf";
       }
       for(const k of [-1,0,1]){
        add("black",t+k*dw/2,sill+clearHeight/2,jamb,clearHeight,.15,.19);
        panels.at(-1).gatesEntry="post";
       }
       // Connect the existing decorative pulls to the glass instead of
       // leaving them floating 72.5 mm off the leaf. Mount dimensions estimated.
       const pullHeight=Math.min(.55,dh*.32),pullY=dh*.48;
       for(const k of [-1,1]){
        add("metal",t+k*.12,pullY,.045,pullHeight,.075,.29);
        panels.at(-1).gatesEntry="pull";
        for(const end of [-1,1]){
         add("metal",t+k*.12,pullY+end*(pullHeight/2-.045),.035,.035,.0725,.21625);
         panels.at(-1).gatesEntry="mount";
        }
       }
       add("black",t,dh+.09,dw+.08,.09,.19,.18);
       panels.at(-1).gatesEntry="head";
      }
     }
     add("black",t,y+fh-.045,bay-margin,.09,.18,.10);
     // Mapillary 1021371153329516 shows linear fixtures on the dark
     // projecting soffit. Seat the existing fixture on the underside, and
     // keep its footprint clear of the lower shell (including oblique edges).
     // Fixture dimensions and the offset candidates are estimated.
     if(cap&&f===2&&bay>.8){
      const width=Math.min(1.35,bay*.65),depth=.085;
      const inside=(poly,x,z)=>{
       let hit=false;
       for(let i=0,j=poly.length-1;i<poly.length;j=i++){
        const a=poly[j],b=poly[i];
        if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;
       }
       return hit;
      };
      for(const offset of [-.28,-.20,-.12]){
       // Include 10 mm clearance around the fixture. Check ends, sides
       // and center against both rings, rather than assuming a uniform setback.
       let clear=true;
       for(const u of [-width/2-.01,0,width/2+.01])for(const v of [-depth/2-.01,0,depth/2+.01]){
        const x=a[0]+ux*(t+u)+nx*(offset+v),z=a[1]+uz*(t+u)+nz*(offset+v);
        if(!inside(ring,x,z)||inside(lowerRing,x,z))clear=false;
       }
       if(!clear)continue;
       add("soffitLight",t,splitY-.02,width,.04,depth,offset,angle,true);
       break;
      }
     }
    }else{
     const w=Math.min(bay*.72,2.35);
     if(door){
      // Ed LaCasse's dusk exterior (LMN_UW_039) shows glazed entry leaves
      // under a tall metal-framed atrium. Illustrative paired leaves, not an
      // operable doorway: retain the exact OSM shell and collision.
      const dw=w, sill=.07, dh=Math.min(2.42,fh*.65)-.01, top=Math.min(3.2,fh*.86);
      // Keep the original head datum; fit glass and posts between the
      // threshold and rails. These metric sections are modeled estimates.
      const jamb=.065, head=sill+dh, leafTop=head-.04, upperBottom=head+.04, upperTop=top-.07;
      add("metal",t,(top+sill)/2,dw+.18,top-sill,.13,.075);
      for(const side of [-1,1]){
       add("lobby",t+side*dw/4,(sill+leafTop)/2,dw/2-jamb,leafTop-sill,.065,.205);
       panels.at(-1).allenEntry="leaf";
       // Stand the existing pull 45 mm off the glass, with two metal mounts.
       // These are illustrative hardware sections, not measured specifications.
       const pullT=t+side*.12,pullY=sill+dh*.48;
       add("metal",pullT,pullY,.035,.46,.075,.32);
       panels.at(-1).allenEntry="pull";
       for(const end of [-1,1]){
        add("metal",pullT,pullY+end*.18,.035,.035,.045,.26);
        panels.at(-1).allenEntry="mount";
       }
       add("metal",t+side*dw/2,(upperTop+sill)/2,jamb,upperTop-sill,.18,.23);
       panels.at(-1).allenEntry="side";
      }
      add("metal",t,(sill+leafTop)/2,jamb,leafTop-sill,.18,.23);
      panels.at(-1).allenEntry="center";
      add("lobby",t,(upperTop+upperBottom)/2,dw-jamb,upperTop-upperBottom,.065,.205);
      panels.at(-1).allenEntry="transomGlass";
      add("metal",t,head,dw-jamb,.08,.18,.23);
      panels.at(-1).allenEntry="head";
      add("metal",t,top-.035,dw+.18,.07,.18,.23);
      panels.at(-1).allenEntry="top";
      add("metal",t,.035,dw+.10,.07,.20,.19);
      panels.at(-1).allenEntry="threshold";
     }else if(e===entry&&j===Math.floor(n/2)){
      // The Allen facade has a tall metal-framed glazed entrance bay. Position
      // is a street-facing approximation, not a surveyed atrium reconstruction.
      const aw=bay*.86;
      add("glass",t,y+fh*.5,aw,fh-.10,.11,.10);
      // Seat the atrium mullions on the modeled pane sill and beneath the
      // continuous 110 mm head rail; the old profiles overlapped the head
      // and protruded past the pane. Estimated sections, not surveyed.
      const postBottom=y+.05,postTop=y+fh-.11;
      // Continuous lower metal shoe beneath the three existing uprights.
      // Ed LaCasse's LMN_UW_039 shows a horizontal atrium grid; the
      // 50 mm section is illustrative. Fit to the pane bottom and posts.
      add("metal",t,y+.025,aw+.075,.05,.22,.18);
      panels.at(-1).allenAtriumSill=true;
      for(const k of [-1,0,1]){
       add("metal",t+k*aw/2,(postBottom+postTop)/2,.075,postTop-postBottom,.22,.18);
       panels.at(-1).allenAtriumMullion=true;
      }
      // Fit the horizontal grid between the existing 75 mm uprights.
      // Ed LaCasse LMN_UW_039 shows the grid; sections are estimates.
      // Align the front faces to the 290 mm plane of the continuous posts.
      const clearSpan=aw/2-.075;
      for(const [level,ht,depth] of [[.25,.045,.12],[.5,.06,.20],[.75,.045,.12]]){
       for(const side of [-1,1]){
        add("metal",t+side*aw/4,y+fh*level,clearSpan,ht,depth,.29-depth/2);
        panels.at(-1).allenAtriumRail=true;
       }
      }
      // Extend the head to cover both outer post faces, matching the sill.
      add("metal",t,y+fh-.055,aw+.075,.11,.22,.18);
      // Fit the estimated diagonal braces to the center and outer post axes.
      // Their back faces now meet the 290 mm metal grid plane.
      if(f<=3){
       const dx=aw*.5,dy=fh*.76;
       for(const side of [-1,1]){
        const u=side*dx/2,offset=.3175;
        panels.push({mat:"shade",x:a[0]+ux*(t+u)+nx*offset,
         y:y+fh*.5,z:a[1]+uz*(t+u)+nz*offset,
         w:Math.hypot(dx,dy),ht:.045,d:.055,angle,
         roll:-Math.atan2(side*dy,dx),atriumBrace:true});
       }
      }
      // UW-hosted Ed LaCasse exterior: two prominent continuous silver vertical
      // profiles stand proud of the tall glazed bay. Their location and size are
      // illustrative; start above the entry and stop below the roof edge.
      if(f===1){
       const bottom=fh+.06,top=h-.35;
       for(const side of [-1,1])
        add("shade",t+side*aw*.19,(bottom+top)/2,.095,top-bottom,.27,.29);
      }
     }else if(f===0){
      // Ed LaCasse's Allen street elevation shows taller lower glazing below
      // broad light-metal headers, narrow mullions and a concrete base.
      // Heights and bay placement are estimated; retain the OSM collision shell.
      const bottom=.52,top=fh*.78,gh=top-bottom,cy=(top+bottom)/2;
      add("metal",t,cy,w+.10,gh+.10,.10,.065);
      add("glass",t,cy,w,gh,.11,.12);
      for(const k of [-1,1]){
       // Fit the existing mullion between the two 50 mm perimeter rails.
       // Keep the full depth and the uninterrupted split transom junction.
       add("metal",t+k*w/6,cy,.055,gh-(w>.30?.10:0),.16,.18);
       if(w>.30)panels.at(-1).allenFittedMullion="ground";
      }
      // Ed LaCasse's street photo shows framed lower glazing. Keep the two
      // existing mullions; add estimated 50 mm perimeter sections and split
      // the transom at the mullions to avoid overlapping coplanar faces.
      if(w>.30){
       for(const side of [-1,1]){
        add("metal",t+side*(w/2-.025),cy,.05,gh,.095,.18);
        panels.at(-1).allenGroundFrame="jamb";
        add("metal",t,cy+side*(gh/2-.025),w-.10,.05,.095,.18);
        panels.at(-1).allenGroundFrame="rail";
       }
       const outer=w/3-.0775,mid=w/3-.055;
       for(const side of [-1,1]){
        add("metal",t+side*(w/6+.0275+outer/2),bottom+gh*.73,outer,.065,.16,.18);
        panels.at(-1).allenGroundFrame="transom";
       }
       add("metal",t,bottom+gh*.73,mid,.065,.16,.18);
       panels.at(-1).allenGroundFrame="transom";
      }else add("metal",t,bottom+gh*.73,w,.065,.16,.18);
      add("shade",t,(top+.10+fh-.18)/2,w+.10,fh-.18-top-.10,.13,.10);
      add("plinth",t,bottom-.055,w+.14,.11,.20,.12);
     }else{
      add("metal",t,y+fh*.56,w+.10,fh*.62,.10,.065);
      add("glass",t,y+fh*.56,w,fh*.57,.11,.12);
      // Stop the projecting center mullion at the inside of the head/sill.
      // The 50 mm perimeter section is a modeled, not surveyed, dimension.
      add("metal",t,y+fh*.56,.055,fh*.57-(w>.15?.10:0),.16,.18);
      if(w>.15)panels.at(-1).allenFittedMullion="upper";
      // UW's published Allen Center exterior shows repeated framed glazing.
      // Add narrow projecting perimeter jambs to the regular upper windows,
      // leaving the atrium, shades and opaque OSM shell untouched.
      // The 50 x 95 mm profile is an illustrative dimension.
      if(w>.15)for(const side of [-1,1]){
       add("metal",t+side*(w/2-.025),y+fh*.56,.05,fh*.57,.095,.18);
       panels.at(-1).allenWindowJamb=true;
      }
      // UW CSE's 2009 faculty booklet cover shows dark framed rectangular panes.
      // Complete the perimeter with head and sill rails between the jambs;
      // dimensions and repetition across regular upper bays are illustrative.
      if(w>.15)for(const side of [-1,1]){
       add("metal",t,y+fh*.56+side*(fh*.57/2-.025),w-.10,.05,.095,.18);
       panels.at(-1).allenWindowRail=true;
      }
      // The UW-hosted Allen exterior shows horizontal divisions in upper glazing.
      // Estimated 45 mm transom, kept inside the existing glass opening and metal batch.
      // Split at the central mullion and stop at the jambs: avoid coplanar
      // overlapping front faces without changing the visible opening.
      if(w>.155){
       const half=(w-.155)/2,center=.0275+half/2;
       for(const side of [-1,1]){
        add("metal",t+side*center,y+fh*.70,half,.045,.16,.18);
        panels.at(-1).allenSplitTransom=true;
       }
      }else add("metal",t,y+fh*.70,w,.045,.16,.18);
      if(f>0&&f<profile.floors-1){
       // Ed LaCasse street elevation: projecting silver sunshades tilt down toward the street.
       // Eight degrees is an estimated slope; preserve existing depth and facade footprint.
       const pitch=Math.PI/22,drop=.30*Math.sin(pitch);
       add("shade",t,y+fh*.91,w+.16,.13,.60,.29,angle,false,pitch);
       panels.at(-1).allenShadeGrille=true;
       // Ed LaCasse's LMN_UW_DSC_13 close-up shows a fine gridded shade underside.
       // Five simplified transverse ribs suggest that rhythm without a full grille.
       // Local coordinates follow the tilted shade; all sizes/counts are estimates.
       if(w>.24)for(const s of [-.18,-.09,0,.09,.18]){
        const v=-.073;
        add("metal",t,y+fh*.91+v*Math.cos(pitch)-s*Math.sin(pitch),w-.20,.016,.018,
          .29+v*Math.sin(pitch)+s*Math.cos(pitch),angle,false,pitch);
        panels.at(-1).allenShadeRib=true;
       }
       for(const k of [-1,1])add("metal",t+k*w*.43,y+fh*.88,.09,.12,.56,.29,angle,false,pitch);
       add("metal",t,y+fh*.91-drop,w+.18,.10,.08,.29+.30*Math.cos(pitch),angle,false,pitch);
       // Lara Swimmer's street-corner photograph shows triangular side supports
       // beneath the projecting metal shades. Original metric approximation:
       // each strut runs from the wall to the underside of the existing shade.
       const run=.47,rise=.26;
       for(const k of [-1,1]){
        add("metal",t+k*w*.43,y+fh*.91-.23,.055,.055,Math.hypot(run,rise),.275,angle,false,-Math.atan2(rise,run));
        panels.at(-1).allenShadeStrut=true;
       }
      }
      add("plinth",t,y+fh*.24,w+.14,.13,.20,.12);
     }
     if(f===profile.floors-1){
      // Ed LaCasse's street and terrace views show a continuous light-gray
      // standing-seam crown. Keep the original corner clearance and replace
      // broad brick gaps between adjacent bays with narrow panel joints.
      // 25 mm is illustrative; reuse the existing silver shade material.
      const leftGap=j===0?margin/2:Math.min(margin/2,.0125);
      const rightGap=j===n-1?margin/2:Math.min(margin/2,.0125);
      const crownWidth=bay-leftGap-rightGap,crownCenter=t+(leftGap-rightGap)/2;
      const ribs=Math.max(1,Math.round((bay-margin)/.34));
      add("shade",crownCenter,h-.52,crownWidth,.96,.16,.09);
      panels.at(-1).allenCrown={edge:e.i,bay:j};
      for(let k=0;k<ribs;k++){
       add("shade",crownCenter+crownWidth*((k+.5)/ribs-.5),h-.52,.035,.88,.045,.19);
       panels.at(-1).allenCrownRib=true;
      }
     }
    }
   }
  }
  // Lara Swimmer/Esto east exterior: a continuous projecting masonry
  // header and slender metal flashing visually unite the workshop bays.
  // Fit to the existing OSM edge, above the glazing and below level 1.
  // Depth, height and setbacks are estimates, not a measured lintel.
  if(ieb&&nx>.65&&len>=8){
   const w=len-.14, bottom=fh*.93, top=fh*.98;
   add("iebBrick",len/2,(bottom+top)/2,w,top-bottom,.18,.09);
   panels.at(-1).workshopHeader="masonry";
   // Seat the thin flashing on the projecting masonry, not above an open gap.
   // Keep its width, depth and 25 mm section; section is an estimated detail.
   add("metal",len/2,top+.025/2,w,.025,.20,.10);
   panels.at(-1).workshopHeader="flashing";
  }
  if(e===entry){
   const t=(Math.floor(n/2)+.5)*bay;
   const cy=Math.min(3.32,fh-.12), span=Math.min(len-.2,bay*1.8);
   // UW courtyard and entrance photographs show a pale continuous soffit
   // below a dark canopy edge. Split the existing envelope rather than
   // stacking coincident surfaces; keep the fixture contact plane unchanged.
   if(ieb&&span>=1.4){
    add("black",t,cy+.02,span,.18,.72,.34);
    panels.at(-1).iebEntryCanopy="cap";
    add("plinth",t,cy-.09,span,.04,.72,.34);
    panels.at(-1).iebEntryCanopy="soffit";
   }else if(lsb&&n>=2){
    // Northshore Exteriors' entrance photograph shows warm timber soffits
    // below a dark glazed frontage. Center the estimated canopy on both
    // existing door bays, not just the right-hand leaf. No new walkable area.
    const center=t-bay/2, width=Math.min(len-.2,2*bay-.10);
    add("black",center,cy+.02,width,.18,.72,.34);
    panels.at(-1).lsbEntryCanopy="cap";
    // Photo-guided narrow timber joints; dimensions and count estimated.
    // Recess the backing and preserve the original canopy envelope.
    add("black",center,cy-.0825,width,.025,.72,.34);
    panels.at(-1).lsbEntryCanopy="soffitBacking";
    const gap=.012,stripDepth=(.72-2*gap)/3;
    for(let k=-1;k<=1;k++){
     add("lsbCopper",center,cy-.1025,width,.015,stripDepth,.34+k*(stripDepth+gap));
     panels.at(-1).lsbEntryCanopy="soffit";
    }
    // Center each linear fixture on the outer timber strip, clear of its
    // recessed joint; the top touches the strip underside. Visual only.
    const lightDepth=.34+stripDepth+gap;
    for(const side of [-1,1]){
     add("soffitLight",center+side*width/4,cy-.12,width*.28,.02,.045,lightDepth);
     panels.at(-1).lsbEntryCanopy="light";
    }
   }else add(gates||ieb?"black":"shade",t,cy,span,.22,.72,.34);
   // PAE project courtyard photographs show a continuous dark canopy edge
   // and warm recessed soffit lights. Fit illustrative profiles to the existing
   // entry canopy only; no real opening, grade change or dynamic lights.
   if(ieb&&span>=1.4){
    add("iebTrim",t,cy-.05,span,.12,.08,.68);
    panels.at(-1).iebEntryCanopy="fascia";
    // Completed entrance photograph: pale capitals on dark fascia.
    // Reuse the LSB relief alphabet and pale plinth batch; estimated profile.
    const lettering="INTERDISCIPLINARY ENGINEERING BUILDING";
    const columns=lettering.length*6-1;
    const sx=Math.min(.012,(span-.24)/columns),sy=.012;
    if(sx>=.005){
     for(let k=0;k<lettering.length;k++){
      const glyph=entryGlyphs[lettering[k]];if(!glyph)continue;
      // Coalesce identical adjacent row spans into a single solid stroke.
      // Preserve every occupied glyph cell, while removing internal box faces.
      const rectangles=[],active=new Map();
      for(let row=0;row<7;row++){
       const next=new Map();
       for(let col=0;col<5;){
        if(!(glyph[row]&(16>>col))){col++;continue;}
        const start=col;while(col<5&&(glyph[row]&(16>>col)))col++;
        const key=start+":"+col;
        let rect=active.get(key);
        if(rect)rect.bottom=row;
        else{rect={start,end:col,top:row,bottom:row};rectangles.push(rect);}
        next.set(key,rect);
       }
       active.clear();for(const [key,rect] of next)active.set(key,rect);
      }
      for(const {start,end,top,bottom} of rectangles){
       const u=(k*6+(start+end)/2-columns/2)*sx;
       // Increasing facade t points left when viewed from outside.
       add("plinth",t-u,cy-.05+(3-(top+bottom)/2)*sy,(end-start)*sx,(bottom-top+1)*sy,.008,.724);
       panels.at(-1).iebEntrySign=lettering;
       panels.at(-1).signGlyph=k;
      }
     }
    }
    const count=Math.max(1,Math.floor(span/1.4));
    for(let k=0;k<count;k++){
     add("soffitLight",t+span*((k+.5)/count-.5),cy-.122,.14,.024,.14,.45);
     panels.at(-1).iebEntryCanopy="light";
    }
   }
  }
 }
 // UW Engineering documents a rooftop solar array on the IEB. This is an
 // illustrative low-profile rack layout, not a surveyed array or panel count.
 // Orient to the longest actual roof edge, leave clearance around the OSM roof,
 // and keep the shell, structural height, collision and terrain placement intact.
 // UW-Solar's January 2020 report documents 286 Silfab 350 W modules
 // on LSB ballasted roof racks. Reuse the IEB rack construction and
 // existing materials. Roof massing, module size, tilt and layout are estimates.
 if(ieb||lsb){
  const axis=edges.reduce((best,e)=>e.len>best.len?e:best,edges[0]);
  const ux=axis.ux,uz=axis.uz,nx=-uz,nz=ux,angle=Math.atan2(nx,nz);
  const local=ring.map(([x,z])=>[x*ux+z*uz,x*nx+z*nz]);
  const roofClear=(x,z)=>{
   let inside=false,min=Infinity;
   for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
    const k=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;
    min=Math.min(min,Math.hypot(x-a[0]-k*dx,z-a[1]-k*dz));
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
   }
   return inside&&min>=1.65;
  };
  const amin=Math.min(...local.map(p=>p[0])),amax=Math.max(...local.map(p=>p[0]));
  const bmin=Math.min(...local.map(p=>p[1])),bmax=Math.max(...local.map(p=>p[1]));
  const sites=[];
  for(let u=amin+2.2;u<amax-1.65;u+=lsb?1.20:4.4)for(let v=bmin+1.7;v<bmax-1.65;v+=lsb?2.50:3.4){
   const x=u*ux+v*nx,z=u*uz+v*nz;
   if(!roofClear(x,z))continue;
   if(lsb&&![-.50,.50].every(a=>[-.98,.98].every(b=>roofClear(x+ux*a+nx*b,z+uz*a+nz*b))))continue;
   sites.push({x,z,u,v});
  }
  // Prefer complete rows on the south side; never force the documented
  // count outside a revised OSM polygon.
  if(lsb)sites.sort((a,b)=>(nz>=0?b.v-a.v:a.v-b.v)||a.u-b.u);
  for(const {x,z} of (lsb?sites.slice(0,286):sites)){
   const width=lsb?1.00:1.05,depth=lsb?1.96:1.70;
   // +Z is south in the UW map. Keep the existing rack grid, but tilt toward
   // the southern half-plane rather than following an arbitrary ring direction.
   const pitch=nz>=0?.10:-.10;
   panels.push({mat:"pv",x,y:h+.15,z,w:width,ht:.06,d:depth,angle,pitch,roofFixture:true});
   // Estimated aluminum edge rails sit flush on the sloping module surface.
   // Transform the local rail centers with the same pitch as the PV module.
   const rail=(u,v,w,d)=>{
    const up=.036,along=v*Math.cos(pitch)+up*Math.sin(pitch);
    panels.push({mat:"metal",x:x+ux*u+nx*along,y:h+.15+up*Math.cos(pitch)-v*Math.sin(pitch),z:z+uz*u+nz*along,w,ht:.018,d,angle,pitch,roofFixture:true});
   };
   for(const s of [-1,1]){rail(s*(lsb?.488:.513),0,.024,depth);rail(0,s*(lsb?.968:.838),lsb?.952:1.002,.024);}
   for(const s of [-.55,.55]){
    const ht=.15-s*Math.tan(pitch)-.03/Math.cos(pitch);
    if(lsb){
     // UW-Solar documents penetrationless ballasted racks, not their dimensions.
     // A shallow concrete foot fits under the existing dark support; keep its
     // original upper contact plane and module layout, using the plinth batch.
     const foot=.035;
     panels.push({mat:"plinth",x:x+nx*s,y:h+foot/2,z:z+nz*s,w:.95,ht:foot,d:.20,angle,roofFixture:true,lsbPVBallast:true});
     panels.push({mat:"black",x:x+nx*s,y:h+(ht+foot)/2,z:z+nz*s,w:.91,ht:ht-foot,d:.12,angle,roofFixture:true});
    }else panels.push({mat:"iebTrim",x:x+nx*s,y:h+ht/2,z:z+nz*s,w:.96,ht,d:.12,angle,roofFixture:true});
   }
  }
 }
 // Ed LaCasse's dusk photograph shows a small gabled glazed atrium roof.
 // Its size, height and setback are estimates; this is an exterior roof cue
 // on the simplified shell, not a surveyed opening or reconstructed interior.
 if(profile.kind==="allen"&&entry){
  const n=Math.max(1,Math.round(entry.len/3.15)),t=(Math.floor(n/2)+.5)*entry.len/n;
  const {a,ux,uz,nx,nz}=entry,angle=Math.atan2(ux,uz),pitch=.28;
  const half=1.5,length=4,depth=half/Math.cos(pitch);
  const x=a[0]+ux*t-nx*4,z=a[1]+uz*t-nz*4;
  const clear=(px,pz)=>{
   let inside=false,min=Infinity;
   for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
    const k=l?Math.max(0,Math.min(1,((px-a[0])*dx+(pz-a[1])*dz)/l)):0;
    min=Math.min(min,Math.hypot(px-a[0]-k*dx,pz-a[1]-k*dz));
    if((a[1]>pz)!==(b[1]>pz)&&px<(b[0]-a[0])*(pz-a[1])/(b[1]-a[1])+a[0])inside=!inside;
   }
   return inside&&min>=1;
  };
  if([-2,0,2].every(u=>[-1.5,0,1.5].every(v=>clear(x+nx*u+ux*v,z+nz*u+uz*v)))){
   const box=(mat,u,v,y,w,ht,d,pitch=0)=>panels.push({mat,x:x+nx*u+ux*v,y:h+y,z:z+nz*u+uz*v,w,ht,d,angle,pitch,roofFixture:true,atriumRoof:true});
   box("metal",0,0,.09,length,.18,2*half);
   for(const side of [-1,1]){
    const p=side*pitch,v=side*half/2,y=.18+half/2*Math.tan(pitch);
    box("glass",0,v,y,length-.12,.07,depth,p);
    for(const u of [-1.94,0,1.94])box("shade",u,v+.04*Math.sin(p),y+.04*Math.cos(p),.065,.05,depth,p);
   }
   box("shade",0,0,.18+half*Math.tan(pitch)+.04,length,.08,.12);
   // Continuous eave rails and intermediate longitudinal glazing bars.
   // The photographed metal grid informs the detail; side spacing is estimated.
   for(const side of [-1,1]){
    box("shade",0,side*(half-.03),.22,length,.08,.06);
    const p=side*pitch,v=side*half/2,y=.18+half/2*Math.tan(pitch);
    box("shade",0,v+.04*Math.sin(p),y+.04*Math.cos(p),length-.12,.05,.065,p);
   }
   // Ed LaCasse dusk exterior: the visible gable is glazed with a central
   // upright. Close both open ends with a true triangular prism, not a box.
   // End thickness and mullion placement are illustrative; no interior implied.
   const rise=(half-.06)*Math.tan(pitch);
   for(const side of [-1,1]){
    box("glass",side*1.91,0,.18+rise/2,.07,rise,2*half-.12);
    panels.at(-1).shape="gable";
    box("shade",side*1.96,0,.18+rise/2,.11,rise,.055);
    // Estimated lower glazing shoe, continuous across the triangular end.
    box("shade",side*1.94,0,.205,.10,.05,2*half-.12);
    panels.at(-1).atriumEndSill=true;
    // Ed LaCasse’s dusk elevation shows a silver perimeter around the glazed gable.
    // Seat both raked end rails on the lower shoe and against the center post.
    // The 45 mm profile and exact joints are illustrative, not surveyed.
    const inner=.0275,outer=half-.06,span=outer-inner;
    for(const slope of [-1,1]){
     const v=(inner+outer)/2;
     box("shade",side*1.96,slope*v,.18+rise-v*Math.tan(pitch),.10,.045,span/Math.cos(pitch),slope*pitch);
     panels.at(-1).atriumEndRake=true;
    }
   }
  }
 }
 // UW construction photographs document a penthouse deck and air handlers;
 // Ed LaCasse's elevation and the Commons exterior show the raised metal volume.
 // Approximate its envelope independently of the gabled atrium and original shell.
 if(profile.kind==="allen"){
  const axis=edges.reduce((best,e)=>e.len>best.len?e:best,edges[0]);
  const {ux,uz,nx,nz}=axis,angle=Math.atan2(nx,nz);
  const local=ring.map(([x,z])=>[x*ux+z*uz,x*nx+z*nz]);
  const amin=Math.min(...local.map(p=>p[0])),amax=Math.max(...local.map(p=>p[0]));
  const bmin=Math.min(...local.map(p=>p[1])),bmax=Math.max(...local.map(p=>p[1]));
  const clear=(x,z)=>{
   let inside=false,min=Infinity;
   for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
    const k=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;
    min=Math.min(min,Math.hypot(x-a[0]-k*dx,z-a[1]-k*dz));
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
   }
   return inside&&min>=1.5;
  };
  // The previous compact volume read as a small rooftop box in the game review.
  // Broaden the estimated mechanical penthouse while retaining the roof clearance.
  const w=24,d=8,ht=1.60,atrium=panels.filter(p=>p.atriumRoof);
  const candidates=[];
  for(let u=amin+w/2+.25;u<=amax-w/2;u+=.5)for(let v=bmin+d/2+.25;v<=bmax-d/2;v+=.5){
   if(atrium.some(p=>{
    const du=Math.abs(u-p.x*ux-p.z*uz),dv=Math.abs(v-p.x*nx-p.z*nz);
    const radius=Math.hypot(p.w,p.d,p.ht)/2;
    return du<w/2+.12+radius+1&&dv<d/2+.12+radius+1;
   }))continue;
   candidates.push({u,v,score:Math.hypot(u-(amin+amax)/2,v-(bmin+bmax)/2)});
  }
  candidates.sort((a,b)=>a.score-b.score||a.u-b.u||a.v-b.v);
  const samples=n=>Array.from({length:Math.ceil(n/.5)+1},(_,i)=>-n/2+n*i/Math.ceil(n/.5));
  const chosen=candidates.find(({u,v})=>samples(w+.24).every(a=>samples(d+.24).every(b=>
   clear((u+a)*ux+(v+b)*nx,(u+a)*uz+(v+b)*nz))));
  if(chosen){
   const {u,v}=chosen;
   const part=(mat,a,b,y,w,ht,d,rot,kind)=>panels.push({mat,x:(u+a)*ux+(v+b)*nx,y:h+y,z:(u+a)*uz+(v+b)*nz,w,ht,d,angle:angle+rot,roofFixture:true,allenPenthouse:kind});
   part("metal",0,0,.74,w,1.48,d,0,"core");
   // A shallow shadow line under the folded crown, inspired by the dark
   // reveal beneath Allen's photographed metal cladding. The roof detail
   // itself is estimated. Preserve the original 24.24 x 8.24 x .12 m envelope.
   part("metal",0,0,1.56,w+.24,.08,d+.24,0,"cap");
   part("metal",0,0,1.50,w,.04,d,0,"capUnderCore");
   for(const side of [-1,1]){
    part("black",0,side*(d/2+.06),1.50,w+.24,.04,.12,0,"capUnderLong");
    part("black",side*(w/2+.06),0,1.50,d,.04,.12,Math.PI/2,"capUnderEnd");
   }
   // Continuous folded base flashing closes the 40 mm gap beneath the
   // raised standing seams. Estimated detail; reuse the dark metal batch.
   // Long strips span the corners; end strips meet them without overlap.
   const toe=.036;
   for(const side of [-1,1]){
    part("shade",0,side*(d/2+toe/2),.02,w+2*toe,.04,toe,0,"baseFlashingLong");
    part("shade",side*(w/2+toe/2),0,.02,d,.04,toe,Math.PI/2,"baseFlashingEnd");
   }
   // Folded corner covers join the toe flashing to the cap without
   // coincident outer faces. Estimated construction, not a surveyed detail.
   const cornerLeg=.09;
   for(const su of [-1,1])for(const sv of [-1,1]){
    part("shade",su*(w/2+(toe-cornerLeg)/2),sv*(d/2+toe/2),.76,cornerLeg+toe,1.44,toe,0,"cornerCoverLong");
    part("shade",su*(w/2+toe/2),sv*(d/2-cornerLeg/2),.76,cornerLeg,1.44,toe,Math.PI/2,"cornerCoverEnd");
   }
   // Narrow raised standing seams, estimated rhythm, no borrowed photo texture.
   for(const side of [-1,1]){
    const longCount=Math.round(w/.5),shortCount=Math.round(d/.5);
    for(let k=0;k<longCount;k++)part("shade",(k+.5-longCount/2)*w/longCount,side*(d/2+.018),.76,.04,1.44,.036,0,"seam");
    for(let k=0;k<shortCount;k++)part("shade",side*(w/2+.018),(k+.5-shortCount/2)*d/shortCount,.76,.04,1.44,.036,Math.PI/2,"seam");
   }
  }
 }
 // Allen's photographed metal crown reads as a flat line in the game.
 // Reuse the IEB inset coping method on exposed Allen roof edges only.
 // The raised two-part profile is an estimate, not a surveyed parapet.
 if(profile.kind==="allen"){
  const inside=(x,z)=>{
   let hit=false;
   for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;
   }
   return hit;
  };
  for(const e of visible){
   if(e.len<4)continue;
   const {a,len,ux,uz,nx,nz}=e,w=len-.60,angle=Math.atan2(nx,nz);
   const x=a[0]+ux*len/2-nx*.16,z=a[1]+uz*len/2-nz*.16;
   const steps=Math.ceil(w/.20);
   if(!Array.from({length:steps+1},(_,i)=>-w/2+w*i/steps)
      .every(u=>[-.12,0,.12].every(v=>inside(x+ux*u+nx*v,z+uz*u+nz*v))))continue;
   panels.push({mat:"metal",x,y:h+.10,z,w,ht:.20,d:.16,angle,roofFixture:true,allenRoofCoping:"base",roofEdge:e.i});
   panels.push({mat:"metal",x,y:h+.225,z,w,ht:.05,d:.24,angle,roofFixture:true,allenRoofCoping:"cap",roofEdge:e.i});
  }
 }
 // UW Engineering's exterior photograph suggests a crisp roof termination.
 // Low folded metal coping, not a surveyed parapet or extra storey.
 // The entire cap is inset within the mapped roof; keep the PV field untouched.
 if(ieb){
  const inside=(x,z)=>{
   let hit=false;
   for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;
   }
   return hit;
  };
  for(const e of edges){
   if(e.len<1.4)continue;
   const {a,len,ux,uz,nx,nz}=e,w=len-.48,angle=Math.atan2(nx,nz);
   const x=a[0]+ux*len/2-nx*.14,z=a[1]+uz*len/2-nz*.14;
   const samples=Math.ceil(w/.20);
   if(!Array.from({length:samples+1},(_,i)=>-w/2+w*i/samples)
     .every(u=>[-.10,0,.10].every(v=>inside(x+ux*u+nx*v,z+uz*u+nz*v))))continue;
   panels.push({mat:"iebTrim",x,y:h+.08,z,w,ht:.16,d:.14,angle,roofFixture:true,iebRoofCoping:"base",roofEdge:e.i});
   panels.push({mat:"metal",x,y:h+.18,z,w,ht:.04,d:.20,angle,roofFixture:true,iebRoofCoping:"cap",roofEdge:e.i});
  }
 }
 // Cladding Corp's aerial photograph shows the dark-framed rectangular
 // atrium rooflight. Dimensions and location are illustrative, not surveyed.
 // Keep the existing shell and collision; reuse the existing material batches.
 if(gates){
  // The aerial photo shows a light roof field bordered by a dark raised edge.
  // Estimated low parapet relief, not a surveyed railing or extra story.
  const insideRoof=(x,z)=>{
   let inside=false;
   for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
   }
   return inside;
  };
  for(const e of edges){
   if(e.len<1.4)continue;
   const {a,len,ux,uz,nx,nz}=e,w=len-.48,angle=Math.atan2(nx,nz);
   const x=a[0]+ux*len/2-nx*.14,z=a[1]+uz*len/2-nz*.14;
   // Reject cap strips that cross concave returns or narrow roof edges.
   if(!Array.from({length:Math.ceil(w/.25)+1},(_,i)=>-w/2+w*i/Math.ceil(w/.25))
     .every(u=>[-.10,.10].every(v=>insideRoof(x+ux*u+nx*v,z+uz*u+nz*v))))continue;
   panels.push({mat:"black",x,y:h+.18,z,w,ht:.36,d:.16,angle,roofFixture:true,roofParapet:"wall",roofEdge:e.i});
   panels.push({mat:"black",x,y:h+.39,z,w,ht:.06,d:.20,angle,roofFixture:true,roofParapet:"cap",roofEdge:e.i});
  }
  const axis=edges.reduce((best,e)=>e.len>best.len?e:best,edges[0]);
  const ux=axis.ux,uz=axis.uz,nx=-uz,nz=ux,angle=Math.atan2(nx,nz);
  const local=ring.map(([x,z])=>[x*ux+z*uz,x*nx+z*nz]);
  const a0=Math.min(...local.map(p=>p[0])),a1=Math.max(...local.map(p=>p[0]));
  const b0=Math.min(...local.map(p=>p[1])),b1=Math.max(...local.map(p=>p[1]));
  const clear=(x,z)=>{
   let hit=false,min=Infinity;
   for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
    const k=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;
    min=Math.min(min,Math.hypot(x-a[0]-k*dx,z-a[1]-k*dz));
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;
   }
   return hit&&min>=2;
  };
  // Contractor aerial shows a much wider glazed field than the old placeholder.
  // Dimensions are conservative visual estimates; keep the OSM envelope fixed.
  const width=16,depth=6.4,sites=[];
  for(let u=a0+width/2+2;u<=a1-width/2-2;u+=1)for(let v=b0+depth/2+2;v<=b1-depth/2-2;v+=1){
   if(![-width/2,0,width/2].every(i=>[-depth/2,0,depth/2].every(j=>clear((u+i)*ux+(v+j)*nx,(u+i)*uz+(v+j)*nz))))continue;
   sites.push({u,v,score:Math.hypot(u-(a0+a1)/2,v-(b0+b1)/2)});
  }
  sites.sort((a,b)=>a.score-b.score||a.u-b.u||a.v-b.v);
  // Check the complete rooflight footprint in ranked order, not just corners.
  const grid=n=>Array.from({length:Math.ceil(n/.5)+1},(_,i)=>-n/2+n*i/Math.ceil(n/.5));
  const gu=grid(width),gv=grid(depth);
  const site=sites.find(({u,v})=>gu.every(i=>gv.every(j=>clear((u+i)*ux+(v+j)*nx,(u+i)*uz+(v+j)*nz))));
  if(site){
   const {u,v}=site;
   const box=(mat,i,j,y,w,ht,d)=>panels.push({mat,x:(u+i)*ux+(v+j)*nx,y:h+y,z:(u+i)*uz+(v+j)*nz,w,ht,d,angle,roofFixture:true,rooflight:true});
   box("black",0,0,.19,width,.38,depth);
   const cw=(width-.24)/6,cd=(depth-.24)/3;
   // Seat each pane within the 65 mm metal grid, with an 8 mm dark
   // gasket on each edge. Gaskets are illustrative, not surveyed.
   const railWidth=.065,gasket=.008,glassW=cw-railWidth-2*gasket,glassD=cd-railWidth-2*gasket;
   for(let i=0;i<6;i++)for(let j=0;j<3;j++){
    const a=(i-2.5)*cw,b=(j-1)*cd;
    box("glass",a,b,.42,glassW,.08,glassD);
    for(const s of [-1,1]){
     box("black",a+s*(glassW+gasket)/2,b,.415,gasket,.07,glassD+2*gasket);
     panels.at(-1).rooflightGasket="side";
     box("black",a,b+s*(glassD+gasket)/2,.415,glassW,.07,gasket);
     panels.at(-1).rooflightGasket="end";
    }
   }
   for(let i=0;i<=6;i++)box("metal",(i-3)*cw,0,.46,.065,.10,depth-.12);
   // Fit transverse bars between the uninterrupted longitudinal bars.
   // Avoid coplanar overlap at all 28 intersections; same 65 mm profile.
   for(let j=0;j<=3;j++)for(let i=0;i<6;i++)
    box("metal",(i-2.5)*cw,(j-1.5)*cd,.46,cw-.065,.10,.065);
   // Close the exposed curb shoulder around the glazed grid with stepped
   // dark perimeter flashing. Model-derived dimensions, not surveyed.
   // The long strips stop outside the longitudinal rails; the end strips
   // meet them without sharing horizontal top-face area.
   const sideDepth=(depth-(depth-.12))/2;
   const endWidth=(width-(width-.24)-.065)/2;
   for(const s of [-1,1]){
    box("black",0,s*(depth-sideDepth)/2,.42,width,.08,sideDepth);
    panels.at(-1).rooflightFlashing="long";
    box("black",s*(width-endWidth)/2,0,.42,endWidth,.08,depth-2*sideDepth);
    panels.at(-1).rooflightFlashing="end";
   }
   // Cladding Corp's aerial view shows four small equipment housings in a
   // row beside the glazed rooflight. Scale, exact alignment and finish
   // are estimated. Keep the complete row clear of the roof edge and glass.
   const stations=[-.36,-.12,.12,.36].map(k=>k*width);
   const side=[depth/2+.95,-depth/2-.95].find(j=>stations.every(i=>
    [-.58,0,.58].every(a=>[-.51,0,.51].every(b=>
     clear((u+i+a)*ux+(v+j+b)*nx,(u+i+a)*uz+(v+j+b)*nz)))));
   if(side!==undefined)for(const [unit,i] of stations.entries()){
    const fixture=(mat,y,w,ht,d,part)=>panels.push({mat,x:(u+i)*ux+(v+side)*nx,y:h+y,z:(u+i)*uz+(v+side)*nz,w,ht,d,angle,roofFixture:true,roofEquipment:part,roofUnit:unit});
    fixture("black",.07,1.16,.14,1.02,"base");
    fixture("metal",.39,1.04,.50,.90,"housing");
    // Recess the dark vent core by 25 mm and fit three metal louver courses
    // on all four sides. These are illustrative details, not surveyed HVAC.
    // The outer envelope, cap and roof placement remain unchanged.
    fixture("black",.69,.99,.10,.85,"vent");
    for(const dy of [-.032,0,.032])for(const s of [-1,1]){
     const louver=(du,dv,w,d)=>panels.push({mat:"metal",
      x:(u+i+du)*ux+(v+side+dv)*nx,y:h+.69+dy,
      z:(u+i+du)*uz+(v+side+dv)*nz,w,ht:.014,d,angle,
      roofFixture:true,roofEquipmentLouver:true,roofUnit:unit});
     louver(0,s*.4375,1.04,.025);
     louver(s*.5075,0,.025,.85);
    }
    fixture("metal",.76,1.12,.04,.98,"cap");
   }
   // LMN / Tim Griffith and Mortenson aerial views show a dark flat-roof
   // glazed event pavilion west of the central rooflight. All dimensions
   // are visual estimates. Retain the main roof datum and OSM collision.
   // The Tim Griffith aerial shows a continuous projecting dark roof edge.
   // 350 mm overhang and fascia thickness are visual estimates.
   // Aerial views show a substantially longer western roof volume; 30 x 14 m
   // and the revised bay rhythm are visual estimates, not measured dimensions.
   const pw=30,pd=14,rw=pw+.70,rd=pd+.70,ph=3.25;
   const fixtures=panels.filter(q=>q.rooflight||q.roofEquipment);
   const candidates=[];
   for(let pu=a0+rw/2;pu<=a1-rw/2;pu+=.5)for(let pv=b0+rd/2;pv<=b1-rd/2;pv+=.5){
    const px=pu*ux+pv*nx,pz=pu*uz+pv*nz;
    if(px>u*ux+v*nx-10)continue;
    if(fixtures.some(q=>Math.abs(pu-q.x*ux-q.z*uz)<rw/2+q.w/2+1&&
      Math.abs(pv-q.x*nx-q.z*nz)<rd/2+q.d/2+1))continue;
    candidates.push({pu,pv,px,pz});
   }
   candidates.sort((a,b)=>a.px-b.px||Math.abs(a.pv-v)-Math.abs(b.pv-v)||a.pu-b.pu);
   // Check candidates in the same deterministic ranking, stopping at the first
   // valid one instead of exhaustively sampling every possible roof position.
   const samples=n=>Array.from({length:Math.ceil(n/.5)+1},(_,i)=>-n/2+n*i/Math.ceil(n/.5));
   const us=samples(rw),vs=samples(rd);
   const chosen=candidates.find(({px,pz})=>us.every(a=>vs.every(b=>clear(px+ux*a+nx*b,pz+uz*a+nz*b))));
   if(chosen){
    const {px,pz}=chosen;
    const part=(mat,a,b,y,w,ht,d,rot,kind)=>panels.push({mat,
     x:px+ux*a+nx*b,y:h+y,z:pz+uz*a+nz*b,w,ht,d,angle:angle+rot,
     roofFixture:true,roofPavilion:kind});
    part("black",0,0,1.50,pw,3,pd,0,"core");
    // UW RAIVN aerial shows a dark perimeter upstand enclosing the gray roof field.
    // Estimated 120 mm coping, with a 70 mm recess; retain the existing top datum.
    const rim=.12,finish=.05;
    part("black",0,0,(2.90+ph-rim)/2,rw,ph-rim-2.90,rd,0,"roof");
    part("roof",0,0,ph-rim+finish/2,rw-2*rim,finish,rd-2*rim,0,"roofMembrane");
    for(const side of [-1,1]){
     part("black",0,side*(rd-rim)/2,ph-rim/2,rw,rim,rim,0,"roofLongCoping");
     part("black",side*(rw-rim)/2,0,ph-rim/2,rim,rim,rd-2*rim,0,"roofEndCoping");
    }
    for(const side of [-1,1]){
     // The UW RAIVN and Mortenson aerials show broad orange vertical strips
     // framing dark glass, not thin orange mullions. Width is estimated.
     // Fit each glass panel between the adjacent pier faces with a 35 mm gap.
     const facade=(span,count,normal,long)=>{
      const piers=Array.from({length:count+1},(_,k)=>({
       u:(k-count/2)*(span-.22)/count,
       clay:long?k%2===0:k===0||k===count}));
      for(const q of piers)q.w=q.clay?.44:.08;
      const place=(mat,u,offset,w,ht,depth,kind,y=1.57)=>long?
       part(mat,u,side*(normal/2+offset),y,w,ht,depth,side<0?Math.PI:0,kind):
       part(mat,side*(normal/2+offset),u,y,w,ht,depth,Math.PI/2+(side<0?Math.PI:0),kind);
      // Seat the full-height piers on the roof deck and below the canopy.
      // Extend their backing to the core while keeping the exposed face at
      // 140 mm relief; the profile is illustrative, not a measured section.
      for(const q of piers)place(q.clay?"clay0":"black",q.u,.07,q.w,2.90,.14,"pier",1.45);
      for(let k=0;k<count;k++){
       const left=piers[k].u+piers[k].w/2+.035,right=piers[k+1].u-piers[k+1].w/2-.035;
       place("glass",(left+right)/2,.04,right-left,2.66,.08,"glass");
       // Estimated dark head and sill profiles; fit inside each glass bay.
       // Keep the existing terracotta piers, glazing, and roof datum intact.
       const rail=.055;
       for(const y of [.24+rail/2,2.90-rail/2])
        place("black",(left+right)/2,.085,right-left+.070,rail,.05,"glazingRail",y);
       // Close the 35 mm reveals at each pier with an estimated 55 mm jamb.
       // A 10 mm lap on either side hides the joint; reuse the black frame batch.
       for(const edge of [left-.0175,right+.0175])
        place("black",edge,.085,.055,2.66-2*rail,.05,"glazingJamb",1.57);
       // Estimated dark intermediate glazing profile, seated between head and sill.
       place("black",(left+right)/2,.085,.065,2.66-2*rail,.05,"glazingMullion",1.57);
      }
     };
     facade(pw,8,pd,true);facade(pd,4,pw,false);
    }
   // Contractor aerial shows a dark rectangular feature east of the rooflight.
   // Function and dimensions are unknown; represent a closed low enclosure.
   const ew=5,ed=1.6,trim=.12;
   const occupied=panels.filter(q=>q.rooflight||q.roofEquipment||q.roofPavilion);
   const east=Math.sign(ux)||1;
   let enclosure=null;
   for(const dist of [23,21,25,19,27,17]){
    for(const off of [0,-2,2,-4,4]){
     const eu=u+dist*east,ev=v+off;
     if(occupied.some(q=>Math.abs(eu-q.x*ux-q.z*uz)<ew/2+q.w/2+1&&
       Math.abs(ev-q.x*nx-q.z*nz)<ed/2+q.d/2+1))continue;
     if(!grid(ew).every(i=>grid(ed).every(j=>clear((eu+i)*ux+(ev+j)*nx,(eu+i)*uz+(ev+j)*nz))))continue;
     enclosure={eu,ev};break;
    }
    if(enclosure)break;
   }
   if(enclosure){
    const {eu,ev}=enclosure;
    const part=(mat,i,j,y,w,ht,d,kind)=>panels.push({mat,x:(eu+i)*ux+(ev+j)*nx,
     y:h+y,z:(eu+i)*uz+(ev+j)*nz,w,ht,d,angle,roofFixture:true,roofEnclosure:kind});
    part("metal",0,0,.10,ew,.20,ed,"base");
    part("black",0,0,.22,ew-2*trim,.04,ed-2*trim,"inset");
    for(const side of [-1,1]){
     part("metal",0,side*(ed-trim)/2,.26,ew,.12,trim,"longRim");
     part("metal",side*(ew-trim)/2,0,.26,trim,.12,ed-2*trim,"endRim");
    }
   }
   // Cladding Corp / Mortenson aerial: a compact group of small roof fixtures
   // on the opposite side of the skylight from the four equipment housings.
   // Count, function, dimensions and placement are estimates, not survey data.
   const occupiedRoof=panels.filter(q=>q.roofFixture&&!q.roofParapet);
   const offsets=[-1.55,0,1.55].flatMap(i=>[-.80,.80].map(j=>[i,j]));
   const west=-Math.sign(ux)||-1;
   const roofFree=(cu,cv)=>offsets.every(([i,j])=>{
    const a=cu+i,b=cv+j;
    if(![-.29,0,.29].every(x=>[-.29,0,.29].every(z=>clear((a+x)*ux+(b+z)*nx,(a+x)*uz+(b+z)*nz))))return false;
    return occupiedRoof.every(q=>{
     const delta=q.angle-angle,c=Math.abs(Math.cos(delta)),s=Math.abs(Math.sin(delta));
     return Math.abs(a-q.x*ux-q.z*uz)>=.29+(q.w*c+q.d*s)/2+.60||
      Math.abs(b-q.x*nx-q.z*nz)>=.29+(q.w*s+q.d*c)/2+.60;
    });
   });
   let cluster=null;
   const opposite=side===undefined?[1,-1]:[-Math.sign(side)];
   for(const sign of opposite){
    for(const dv of [depth/2+2.7,depth/2+3.7,depth/2+4.7,depth/2+5.7]){
     for(const du of [4,2,0,6,-2]){
      const cu=u+du*west,cv=v+sign*dv;
      if(roofFree(cu,cv)){cluster={cu,cv};break;}
     }
     if(cluster)break;
    }
    if(cluster)break;
   }
   if(cluster)for(const [unit,[i,j]] of offsets.entries()){
    const x=(cluster.cu+i)*ux+(cluster.cv+j)*nx,z=(cluster.cu+i)*uz+(cluster.cv+j)*nz;
    panels.push({mat:"black",x,y:h+.12,z,w:.44,ht:.24,d:.44,angle,roofFixture:true,roofVentCluster:"base",roofVentUnit:unit});
    panels.push({mat:"metal",x,y:h+.29,z,w:.58,ht:.10,d:.58,angle,roofFixture:true,roofVentCluster:"cap",roofVentUnit:unit});
   }
   }
  }
 }
 return {profile,ring,h,panels,...(gates?{lowerRing,splitY}:{})};
}

// Original procedural running-bond brick, no photo pixels. The repeating tile
// spans 0.92 x 0.304 metres (four courses by four units); the original
// metric brick module and texel density are retained. Color is illustrative.
function allenMasonry(T,wall){
 const width=256,height=128,pixels=new Uint8Array(width*height*4),relief=new Uint8Array(width*height*4);
 // Reuse the IEB approach: deterministic grain and unit-to-unit variation.
 const hash=(x,y)=>{let n=Math.imul(x+1,0x45d9f3b)^Math.imul(y+1,0x119de1f3);n=Math.imul(n^(n>>>16),0x45d9f3b);return (n^(n>>>16))>>>0;};
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const row=Math.floor(y/32),shifted=(x+(row%2)*32)%width;
  const joint=y%32<4||shifted%64<3;
  const tone=hash(Math.floor(shifted/64),row)%25-12;
  const grain=hash(x,y)%9-4;
  const rgb=joint?[207,195,179]:[184+tone+grain,135+tone+grain,102+tone+grain];
  const i=(y*width+x)*4;
  pixels.set([...rgb,255],i);
  // Original scalar height field: recessed joints and a one-texel softened edge.
  // Keep the same bond, metric UVs and mip levels as the color map.
  const edge=Math.min(y%32-4,31-y%32,shifted%64-3,63-shifted%64);
  const value=joint?36:edge===0?144:220+grain;
  relief.set([value,value,value,255],i);
 }
 const map=new T.DataTexture(pixels,width,height,T.RGBAFormat);
 map.colorSpace=T.SRGBColorSpace;
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.repeat.set(1/.92,1/.304);
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 const bump=new T.DataTexture(relief,width,height,T.RGBAFormat);
 bump.colorSpace=T.NoColorSpace;
 bump.wrapS=bump.wrapT=T.RepeatWrapping;
 bump.repeat.copy(map.repeat);
 bump.magFilter=map.magFilter;bump.minFilter=map.minFilter;
 bump.generateMipmaps=true;bump.needsUpdate=true;
 // The sRGB tile already contains the masonry color; avoid multiplying it
 // by a second warm tint in the standard-material lighting pipeline.
 const material=wall.clone();material.color.setHex(0xffffff);material.map=map;
 material.bumpMap=bump;material.bumpScale=.006;
 return material;
}
// Original IEB masonry field: rugged brick with intermittent darker honed
// units. Four courses by four units avoid the short Allen tile's repetition.
// Nominal brick module, colors and finish values are estimates, not a survey.
function iebMasonry(T,wall){
 const width=256,height=128,colors=new Uint8Array(width*height*4),heights=new Uint8Array(colors.length),roughness=new Uint8Array(colors.length);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const row=Math.floor(y/32),u=(x+(row%2)*32)%width,col=Math.floor(u/64);
  const joint=y%32<3||u%64<2;
  const honed=(col+row*3)%5===1;
  const tone=((col*11+row*7)%17)-8;
  // Independent pixel and coarse-cell hashes avoid the former repeating modulo
  // lattice. Rug field brick has more relief than the honed dark units.
  const noise=(u,v)=>{let h=Math.imul(u+1,0x45d9f3b)^Math.imul(v+1,0x119de1f3);h=Math.imul(h^(h>>>16),0x45d9f3b);return ((h^(h>>>16))>>>0)%17-8;};
  const grain=Math.round(noise(x,y)*.5+noise(x>>2,y>>2)*.5);
  const fine=Math.round(grain*.25);
  const edge=Math.min(y%32-3,31-y%32,u%64-2,63-u%64);
  // The architect's courtyard photo shows narrow, lighter mortar lines.
  // Keep the metric bond and use a two-texel recessed shoulder rather than
  // a single abrupt step. Values are illustrative, not measured samples.
  const shade=edge===0?5:edge===1?2:0;
  const face=honed?[83+tone+fine,65+tone+fine,59+tone+fine]:[126+tone+grain,95+tone+grain,79+tone+grain];
  const rgb=joint?[132+fine,123+fine,112+fine]:face.map(v=>v-shade);
  const value=joint?45:edge===0?116:edge===1?174:honed?211+fine:216+grain*3;
  const faceRough=honed?133+fine:230+grain;
  const rough=joint?240:edge<2?Math.round(faceRough+(240-faceRough)*(edge===0?.5:.25)):faceRough;
  const i=(y*width+x)*4;
  colors.set([...rgb,255],i);heights.set([value,value,value,255],i);roughness.set([rough,rough,rough,255],i);
 }
 const texture=(data,space)=>{
  const t=new T.DataTexture(data,width,height,T.RGBAFormat);
  t.colorSpace=space;t.wrapS=t.wrapT=T.RepeatWrapping;
  t.repeat.set(1/.92,1/.304);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.needsUpdate=true;return t;
 };
 const material=wall.clone();material.color.setHex(0xffffff);material.roughness=1;
 material.map=texture(colors,T.SRGBColorSpace);material.bumpMap=texture(heights,T.NoColorSpace);
 material.bumpScale=.004;material.roughnessMap=texture(roughness,T.NoColorSpace);
 return material;
}
// Project onto each vertical face's actual tangent rather than the dominant
// world axis, so oblique OSM edges keep metric bond.
// Anchor vertical courses at the building ground datum, not the bottom of
// the extruded foundation. A deeper DEM footing must not shift the visible bond.
function metricMasonryUV(shell,base){
 const p=shell.attributes.position,n=shell.attributes.normal,uv=shell.attributes.uv;
 for(let i=0;i<p.count;i++){
  if(Math.abs(n.getY(i))>.001)continue;
  uv.setXY(i,-n.getZ(i)*p.getX(i)+n.getX(i)*p.getZ(i),p.getY(i)+base);
 }
 uv.needsUpdate=true;
}

// Original low-contrast timber grain for LSB's Rustik cladding. No photo pixels.
// The grain runs along local V on vertical panels. Reuse the existing material
// batch, mipmapped RGBA data-texture technique and neutral sRGB multiplier.
function lsbTimber(T,material){
 const width=64,height=128,data=new Uint8Array(width*height*4),relief=new Uint8Array(data.length),finish=new Uint8Array(data.length);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const u=2*Math.PI*x/width,v=2*Math.PI*y/height;
  const warp=.24*Math.sin(v)+.09*Math.sin(2*v+u);
  const grain=Math.round(5*Math.sin(9*u+warp)+3*Math.sin(17*u+2*warp)+2*Math.sin(3*u+.4*Math.cos(v)));
  const i=(y*width+x)*4;
  data.set([152+grain,100+grain,71+grain,255],i);
  // Original fine-grained scalar relief, aligned to the existing color UVs.
  const value=128+grain*4;
  relief.set([value,value,value,255],i);
  // Slightly smoother raised grain; scalar finish is illustrative, not measured.
  const rough=219-Math.round(grain*2);
  finish.set([rough,rough,rough,255],i);
 }
 const map=new T.DataTexture(data,width,height,T.RGBAFormat);
 map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 const bump=new T.DataTexture(relief,width,height,T.RGBAFormat);
 bump.colorSpace=T.NoColorSpace;
 bump.wrapS=map.wrapS;bump.wrapT=map.wrapT;
 bump.magFilter=map.magFilter;bump.minFilter=map.minFilter;
 bump.generateMipmaps=true;bump.needsUpdate=true;
 material.color.setHex(0xffffff);material.map=map;
 material.bumpMap=bump;material.bumpScale=.0008;
 const roughness=new T.DataTexture(finish,width,height,T.RGBAFormat);
 roughness.colorSpace=T.NoColorSpace;roughness.wrapS=map.wrapS;roughness.wrapT=map.wrapT;
 roughness.magFilter=map.magFilter;roughness.minFilter=map.minFilter;
 roughness.generateMipmaps=true;roughness.needsUpdate=true;
 // Keep the prior mean finish (219/255 ≈ .86) without multiplying twice.
 material.roughness=1;material.roughnessMap=roughness;
 return material;
}

// The UW RAIVN / Mortenson aerials show a pale granular main roof field.
// Original deterministic aggregate texture; grain size and tones are estimates.
// Reuse the existing mipmapped procedural masonry texture technique.
function gatesRoofAggregate(T,material,membrane=false){
 const size=128,colors=new Uint8Array(size*size*4),height=new Uint8Array(colors.length);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  let seed=Math.imul(x+1,0x45d9f3b)^Math.imul(y+1,0x27d4eb2d);
  seed=Math.imul(seed^(seed>>>16),0x45d9f3b);seed=(seed^(seed>>>16))>>>0;
  const grain=(seed%47)-23, v=174+grain, i=(y*size+x)*4;
  // LSB aerials show a light roof beneath dark photovoltaic modules.
  // Use a low-contrast original membrane approximation, not copied pixels.
  // The periodic lap seam (2.56 m repeat) is an illustrative material cue.
  if(membrane){
   const seam=Math.min(x,size-x)<=1, dark=membrane==="dark";
   const grainTone=Math.round(grain/5)-(seam?8:0);
   // Preserve Allen’s prior dark blue-grey roof palette; seams are estimated.
   const tone=(dark?82:196)+grainTone;
   colors.set(dark?[tone,tone+7,tone+11,255]:[tone,tone,tone-2,255],i);
   const h=seam?140:128+Math.round(grain/4);height.set([h,h,h,255],i);
  }else{
   colors.set([v,v-4,v-11,255],i);
   const h=128+grain*3;height.set([h,h,h,255],i);
  }
 }
 const tex=(data,space)=>{
  const t=new T.DataTexture(data,size,size,T.RGBAFormat);
  t.colorSpace=space;t.wrapS=t.wrapT=T.RepeatWrapping;
  t.repeat.set(1/2.56,1/2.56);t.magFilter=T.LinearFilter;
  t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
  return t;
 };
 material.color.setHex(0xffffff);material.map=tex(colors,T.SRGBColorSpace);
 material.bumpMap=tex(height,T.NoColorSpace);material.bumpScale=membrane?.001:.004;
}

// Eight recessed vertical grooves on the outward ceramic face, with
// continuous top/bottom caps and an unchanged rear and side envelope.
// Reuse Three's indexed box geometry and the two existing instance batches.
// Groove spacing and depth are illustrative; no photo pixels are copied.
function gatesClayGeometry(T){
 // Remove seven redundant points on flat crests; retain all eight valleys,
 // shoulders and perimeter points. Remap every face, including caps and
 // rear, so shared geometric edges stay watertight.
 const steps=Array.from({length:33},(_,i)=>i).filter(i=>i===0||i===32||i%4!==0);
 const segments=steps.length-1;
 const g=new T.BoxGeometry(1,1,1,segments,1,1),p=g.attributes.position;
 const uv=g.attributes.uv;
 for(let i=0;i<p.count;i++){
  const oldX=p.getX(i),step=steps[Math.round((oldX+.5)*segments)];
  const x=step/32-.5;
  p.setX(i,x);
  // Preserve normalized material coordinates on front, rear and caps.
  // Side faces already lie at x=+/-0.5 and must keep their original UVs.
  if(Math.abs(g.attributes.normal.getX(i))<.5){
   const u=uv.getX(i);
   uv.setX(i,Math.abs(u-(oldX+.5))<1e-5?x+.5:.5-x);
  }
  if(p.getZ(i)>=.49999&&step%4===2)p.setZ(i,.475);
 }
 uv.needsUpdate=true;
 p.needsUpdate=true;
 g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
 return g;
}

// Laminated facade glass is not the same finish as a rooftop PV module.
// Reuse the box envelope; pale narrow edges and muted broad faces.
// An opaque approximation avoids unsorted transparent instances.
function lsbFinGeometry(T,cube){
 const g=cube.clone(),n=g.attributes.normal,colors=new Float32Array(n.count*3);
 const face=new T.Color(0x66827c),edge=new T.Color(0xa4b7af);
 for(let i=0;i<n.count;i++){
  const c=Math.abs(n.getX(i))>.5?face:edge;
  colors.set([c.r,c.g,c.b],i*3);
 }
 g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
 return g;
}

// Original illustrative rooftop PV cell grid. UW confirms rooftop arrays,
// but neither module make nor cell layout is surveyed. No source pixels.
function rooftopPVTexture(T){
 const width=128,height=256,data=new Uint8Array(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const u=x/width*6,v=y/height*12;
  const joint=u%1<.065||v%1<.065;
  const bus=Math.abs(u%1-.5)<.025;
  const tone=(Math.floor(u)*7+Math.floor(v)*3)%7;
  const rgb=joint?[77,91,99]:bus?[61,77,89]:[35+tone,50+tone,64+tone];
  data.set([...rgb,255],(y*width+x)*4);
 }
 const map=new T.DataTexture(data,width,height,T.RGBAFormat);
 map.colorSpace=T.SRGBColorSpace;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 return map;
}
function rooftopPVGeometry(cube){
 const g=cube.clone(),uv=g.attributes.uv,n=g.attributes.normal;
 for(let i=0;i<uv.count;i++)if(n.getY(i)<.5)uv.setXY(i,.04,.02);
 uv.needsUpdate=true;return g;
}
// The as-built LSB office bars have a bright continuous metal perimeter
// and shaded underside. Reuse the opaque facade vertex-colour technique;
// these tones are illustrative, not measured aluminium reflectance.
// The underlying wall must keep its own original uncoloured material.
function lsbSilverGeometry(T,cube){
 const g=cube.clone(),n=g.attributes.normal,colors=new Float32Array(n.count*3);
 const front=new T.Color(0xd5d9d8),top=new T.Color(0xbfc8c9),
  underside=new T.Color(0x889496),returns=new T.Color(0xaab5b7);
 for(let i=0;i<n.count;i++){
  const c=n.getZ(i)>.5?front:n.getY(i)>.5?top:n.getY(i)<-.5?underside:returns;
  colors.set([c.r,c.g,c.b],i*3);
 }
 g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
 return g;
}
// Original subtle glazing tone across the outward pane face.
// Not an environment reflection or measured transmission; opaque to preserve batching.
// Gates has darker black-blue glass alongside terracotta; LSB retains its prior palette.
// Allen's photographed office panes show varying reflected sky and interior
// brightness. Original neutral tint, not measured reflectance. Keep skylights
// and the terrace balustrade consistent; no new geometry or material batch.
function allenPaneTone(p){
 if(p.roofFixture||p.allenTerraceRail)return 1;
 let hash=Math.imul(Math.round(p.x*100),0x45d9f3b)^Math.imul(Math.round(p.y*100),0x27d4eb2d)^Math.imul(Math.round(p.z*100),0x119de1f3);
 hash=Math.imul(hash^(hash>>>16),0x45d9f3b);
 return .90+(((hash^(hash>>>16))>>>0)%5)*.04;
}
function facadeGlazingGeometry(T,cube,kind){
 const g=cube.clone(),n=g.attributes.normal,p=g.attributes.position,colors=new Float32Array(n.count*3);
 const [top,bottom,side]=kind==="iebLobby"?[0x657b78,0x3b4742,0x29383a]:kind==="lsbLobby"?[0x607774,0x394b41,0x293b37]:kind==="gatesLobby"?[0x617985,0x3b4540,0x303f40]:kind==="gates"?[0x36536a,0x1d303b,0x283944]:kind==="ieb"?[0x526b78,0x263d49,0x28363e]:kind==="allen"||kind==="allenGable"?[0x536d7a,0x293f4b,0x344752]:kind==="allenLobby"?[0x67858b,0x39545a,0x344752]:[0x5b7784,0x48636f,0x405760];
 const upper=new T.Color(top),lower=new T.Color(bottom),edge=new T.Color(side);
 for(let i=0;i<n.count;i++){
  // Horizontal Gates rooflight uses the same batch: its upward face must
  // read as glass, not the dark cut edge of a vertical pane.
  // IEB projecting windows have two exposed return sides; use the same
  // broad-face tone on both sides without changing any window transforms.
  // Allen terrace glazing has two exposed faces; the sloping atrium
  // skylights use the local upper face, like the Gates rooflight.
  // The rotated triangular prism has its two broad end faces on local X.
  // Ground-level Allen glazing has a distinct, lighter illustrative palette.
  const broad=kind==="allenGable"?Math.abs(n.getX(i))>.5:
   kind==="ieb"||kind==="allen"||kind==="allenLobby"||kind==="gatesLobby"||kind==="lsbLobby"||kind==="iebLobby"?Math.abs(n.getZ(i))>.5:n.getZ(i)>.5;
  const c=broad?(p.getY(i)>0?upper:lower):(kind==="gates"||kind==="allen")&&n.getY(i)>.5?upper:edge;
  colors.set([c.r,c.g,c.b],i*3);
 }
 g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
 return g;
}
// Ed LaCasse's LMN_UW_DSC_13 shows a fine gridded underside on the
// projecting silver shades. Original shallow relief, no photograph pixels.
// The existing five ribs retain their geometry; the finer grid is illustrative.
function allenShadeGrille(T,cube,baseMaterial){
 const width=128,height=64,data=new Uint8Array(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const dx=Math.min(x%8,8-x%8),dy=Math.min(y%8,8-y%8);
  const distance=Math.min(dx,dy);
  const value=distance===0?218:distance===1?172:112;
  data.set([value,value,value,255],(y*width+x)*4);
 }
 const bump=new T.DataTexture(data,width,height,T.RGBAFormat);
 bump.colorSpace=T.NoColorSpace;bump.wrapS=bump.wrapT=T.RepeatWrapping;
 bump.magFilter=T.LinearFilter;bump.minFilter=T.LinearMipmapLinearFilter;
 bump.generateMipmaps=true;bump.needsUpdate=true;
 const geometry=cube.clone(),uv=geometry.attributes.uv,n=geometry.attributes.normal;
 // Flat top and returns: no UV derivative means no artificial relief.
 for(let i=0;i<uv.count;i++)if(n.getY(i)>-.5)uv.setXY(i,.5,.5);
 uv.needsUpdate=true;
 // UW describes brushed-metal sun shades. Preserve the original grid relief,
 // but distinguish the darker underside and folded returns from the top face.
 // Neutral linear multipliers and material values are illustrative, not measured.
 const colors=new Float32Array(n.count*3);
 for(let i=0;i<n.count;i++){
  const tone=n.getY(i)<-.5?.84:n.getY(i)>.5?1:.96;
  colors.set([tone,tone,tone],i*3);
 }
 geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
 const material=baseMaterial.clone();material.bumpMap=bump;material.bumpScale=.0025;
 material.vertexColors=true;material.roughness=.46;material.metalness=.36;
 return {geometry,material};
}
export function createResearchBuilding(T,b,baseHeight,foundationDepth=0) {
 const plan=researchPlan(b);if(!plan)return null;
 const {profile,ring,h,panels}=plan;
 const footing=Number.isFinite(foundationDepth)?Math.max(0,foundationDepth):0;
 const group=new T.Group();group.name=profile.name;group.userData.landmarkType="research";group.userData.osmId=String(b.id);group.userData.height=h+(panels.some(p=>p.roofPavilion)?3.25:panels.some(p=>p.allenPenthouse)?1.60:0);
 const palette={iebTrim:[0x303238,.65,.28],iebAccent:[0x493a37,.48,0],iebBrick:[0x785347,.94,0],lsbCopper:[0x986447,.86,0],lsbGlass:[0x50717e,.28,.24],lsbSilver:[0xa6b2b8,.55,.35],pv:[0x425d59,.30,.22],pvFin:[0xffffff,.20,.05],brick:[0x95613e,.92,0],black:[0x292f33,.72,.22],plinth:[0xa9a7a0,.92,0],metal:[0x69747a,.63,.30],shade:[0xb6b9b6,.58,.23],glass:[0x314c5b,.26,.22],lobby:[0x47656c,.30,.16],clay0:[0xb87848,.82,0],clay1:[0xc48a59,.82,0],clay2:[0xa96842,.46,0],clay3:[0xb98255,.46,0],clayJoint:[0x82583e,.92,0],soffitLight:[0xe7cf9b,.65,0,0x6d5125],roof:[0x52595d,.9,0],gatesRoof:[0xa49f93,.96,0]};
 const materials=new Map();
 const mat=key=>{if(!materials.has(key)){const [color,roughness,metalness,emissive=0]=palette[key];materials.set(key,new T.MeshStandardMaterial({color,roughness,metalness,emissive}));}return materials.get(key);};
 if(profile.kind==="lsb")lsbTimber(T,mat("lsbCopper"));
 // Keep roof finish separate from the existing dark roof fixtures.
 const lsbCap=profile.kind==="lsb"?mat("roof").clone():null;
 if(lsbCap){lsbCap.name="LSB pale roof membrane";lsbCap.roughness=.96;gatesRoofAggregate(T,lsbCap,true);}
 const allenCap=profile.kind==="allen"?mat("roof").clone():null;
 if(allenCap){allenCap.name="Allen dark roof membrane";gatesRoofAggregate(T,allenCap,"dark");}
 if(profile.kind==="gates"){
  gatesRoofAggregate(T,mat("gatesRoof"));
  // Grooved finishes use recessed geometry instead of a duplicate bump map.
 }
 const wall=mat(profile.kind==="gates"?"black":profile.kind==="ieb"?"iebBrick":profile.kind==="lsb"?"lsbSilver":"brick");
 const shellWall=profile.kind==="allen"?allenMasonry(T,wall):profile.kind==="ieb"?iebMasonry(T,wall):wall;
 const addShell=(outline,base,depth,cap)=>{
  const shape=new T.Shape();outline.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
  const shell=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false});shell.rotateX(-Math.PI/2);
  if(profile.kind==="allen"||profile.kind==="ieb")metricMasonryUV(shell,base);
  // Gates aggregate, Allen and LSB membrane caps use metric X/Z projection.
  // Keep the same tile scale across roof triangles.
  if((profile.kind==="gates"&&cap===mat("gatesRoof"))||cap===lsbCap||cap===allenCap){
   const {position,normal,uv}=shell.attributes;
   for(let i=0;i<position.count;i++)if(Math.abs(normal.getY(i))>.999)
    uv.setXY(i,position.getX(i),position.getZ(i));
   uv.needsUpdate=true;
  }
  const mesh=new T.Mesh(shell,[cap,shellWall]);mesh.position.y=base;group.add(mesh);
 };
 if(plan.lowerRing){
  addShell(plan.lowerRing,-footing,plan.splitY+footing,wall);
  addShell(ring,plan.splitY,h-plan.splitY,mat("gatesRoof"));
 }else addShell(ring,-footing,h+footing,lsbCap||allenCap||mat("roof"));
 const cube=new T.BoxGeometry(1,1,1),rows=new Map();
 for(const p of panels){const key=p.allenShadeGrille?"allenShadeGrille":profile.kind==="lsb"&&p.mat==="pv"&&!p.roofFixture?"pvFin":p.shape==="gable"?"gable:"+p.mat:p.mat;if(!rows.has(key))rows.set(key,[]);rows.get(key).push(p);}
 const o=new T.Object3D();
 let gableGeometry,clayGeometry,finGeometry,pvGeometry,glazingGeometry;
 for(const [key,batch] of rows){
  const triangular=batch[0].shape==="gable";
  if(triangular&&!gableGeometry){
   const shape=new T.Shape();shape.moveTo(-.5,-.5);shape.lineTo(.5,-.5);shape.lineTo(0,.5);shape.closePath();
   gableGeometry=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false});
   gableGeometry.translate(0,0,-.5);gableGeometry.rotateY(Math.PI/2);
  }
  const grooved=profile.kind==="gates"&&(key==="clay1"||key==="clay3");
  if(grooved&&!clayGeometry)clayGeometry=gatesClayGeometry(T);
  const isFin=key==="pvFin";
  if(isFin&&!finGeometry)finGeometry=lsbFinGeometry(T,cube);
  const grille=key==="allenShadeGrille"?allenShadeGrille(T,cube,mat("shade")):null;
  // Keep the triangular roof ends, facade boxes and lobby batches separate.
  // Each receives the same opaque technique with its own geometry and palette.
  const allenGlazing=profile.kind==="allen"&&(key==="glass"||key==="gable:glass"||key==="lobby");
  const allenGable=allenGlazing&&triangular;
  const allenLobby=allenGlazing&&key==="lobby";
  const silver=profile.kind==="lsb"&&key==="lsbSilver";
   const material=grille?grille.material:allenGlazing||silver?mat(batch[0].mat).clone():mat(isFin?"pvFin":batch[0].mat);
   const silverGeometry=silver?lsbSilverGeometry(T,cube):null;
   if(silver){material.color.setHex(0xffffff);material.vertexColors=true;}
  if(isFin)material.vertexColors=true;
  // UW/LMN exterior photos distinguish the more open street-level glazing from the dark upper facade.
  // Reuse Allen lobby vertex colours; tones are illustrative, not a reflection or transparent interior.
  const gatesLobby=profile.kind==="gates"&&key==="lobby";
  const lsbLobby=profile.kind==="lsb"&&key==="lobby";
  const iebLobby=profile.kind==="ieb"&&key==="lobby";
  const isGlazing=allenGlazing||gatesLobby||lsbLobby||iebLobby||key==="lsbGlass"||((profile.kind==="gates"||profile.kind==="ieb")&&key==="glass");
  if(isGlazing){glazingGeometry=facadeGlazingGeometry(T,allenGable?gableGeometry:cube,allenGable?"allenGable":allenLobby?"allenLobby":gatesLobby?"gatesLobby":lsbLobby?"lsbLobby":iebLobby?"iebLobby":profile.kind);material.color.setHex(0xffffff);material.vertexColors=true;}
  const isRoofPV=key==="pv"&&batch.every(p=>p.roofFixture);
  if(isRoofPV){
   pvGeometry=rooftopPVGeometry(cube);
   material.color.setHex(0xffffff);material.map=rooftopPVTexture(T);
  }
  const m=new T.InstancedMesh(silver?silverGeometry:isGlazing?glazingGeometry:triangular?gableGeometry:grooved?clayGeometry:isFin?finGeometry:isRoofPV?pvGeometry:grille?grille.geometry:cube,material,batch.length);
  if(silver)m.name="LSB silver perimeter and trim";
   else if(grille)m.name="Allen projecting shade grille";
  else if(isFin)m.name="LSB laminated photovoltaic fins";
  else if(key==="pv")m.name="Rooftop photovoltaic modules";
  else if(isGlazing)m.name=allenGable?"Allen atrium gable glazing":allenLobby?"Allen lobby glazing":gatesLobby?"Gates street-level glazing":lsbLobby?"LSB street-level glazing":iebLobby?"IEB entrance glazing":profile.kind==="allen"?"Allen facade and skylight glazing":profile.kind==="gates"?"Gates dark blue glazing":profile.kind==="ieb"?"IEB projecting and flush glazing":"LSB blue-grey curtain wall glazing";
  batch.forEach((p,i)=>{
    // Box bottom-face V runs along local Z. Turn only the horizontal timber
    // strips by 90 degrees and swap X/Z scale so grain follows their length,
    // without changing the panel footprint or creating another material batch.
    const soffit=p.lsbEntryCanopy==="soffit";
    o.position.set(p.x,p.y,p.z);
    o.rotation.set(p.pitch||0,p.angle+(soffit?Math.PI/2:0),p.roll||0,'YXZ');
    o.scale.set(soffit?p.d:p.w,p.ht,soffit?p.w:p.d);
    o.updateMatrix();m.setMatrixAt(i,o.matrix);
    // Reuse the LSB instanced tint technique for Allen office glazing only.
    if(profile.kind==="allen"&&key==="glass"){
     const tone=allenPaneTone(p);
     m.setColorAt(i,new T.Color(tone,tone,tone));
    }
    // Vitro documents low-iron point-supported glass in the northeast atrium.
    // Keep its lighter existing palette; gently vary the ordinary upper glazing
    // in linear colour space using the existing instanced timber tint technique.
    // This is an opaque artistic cue, not measured transmission or reflection.
    if(profile.kind==="lsb"&&key==="lsbGlass"){
     const hash=(Math.imul(Math.round(p.x*100),0x45d9f3b)^Math.imul(Math.round(p.z*100),0x119de1f3))>>>0;
     const tone=p.pointAtrium==="pane"?1:.88+(hash%5)*.02;
     m.setColorAt(i,new T.Color(tone,tone,tone));
    }
    // Natural timber panels vary slightly in tone. Stable metric-coordinate
    // hashing avoids flicker or changing existing panels when a bay is added.
    // Keep canopy boards in the same batch and preserve their grain direction.
    if(profile.kind==="lsb"&&key==="lsbCopper"){
     let hash=Math.imul(Math.round(p.x*100),0x45d9f3b)^Math.imul(Math.round(p.y*100),0x27d4eb2d)^Math.imul(Math.round(p.z*100),0x119de1f3);
     hash=Math.imul(hash^(hash>>>16),0x45d9f3b);
     const variation=((hash^(hash>>>16))>>>0)%9;
     const tone=1-variation*.0175;
     m.setColorAt(i,new T.Color(tone,tone,tone));
    }
   });
  m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();group.add(m);
 }
 return group;
}
