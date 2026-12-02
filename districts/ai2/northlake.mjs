import {verifiedWayId} from './verified-footprint.mjs';
// Northlake Commons, 3800 Latona Ave NE, Seattle.
// Original geometry; visual reference only (no photograph pixels or upstream assets copied).
// Exterior: Weber Thompson / Built Work Photography; Guardian Glass project page.
// Street elevation reference: https://architizer.com/idea/4057768/ (Built Work Photography).
// Courtyard reference: https://architizer.com/idea/3994635/ (Built Work Photography).
// Roof and trail-side cladding reference: https://www.djc.com/news/ae/12169792.html
// Developer facade photos (Built Work Photography): https://www.hcgreydev.com/projects/northlakecommons
// No photo pixels are included. Column spacing and trim dimensions are visual approximations,
// not a surveyed floor plan. Do not carve terraces until building:part geometry is verified.
// Developer photo BWP_Northlake Commons-2 and -6 (Built Work Photography): tall corner
// glazing and visible timber columns at the trail/plaza. Bay locations are approximate.
// Metres, original world x/z coordinates; collision remains the original footprint.
export function isNorthlake(tags={}) {
  const names=[tags.name,tags['name:en'],tags.official_name].filter(Boolean).join(' ');
  return /\bnorthlake commons\b/i.test(names) ||
    (String(tags['addr:housenumber'])==='3800' && /^(?:latona (?:ave|avenue)(?:\.?\s+(?:ne|northeast))?\.?)$/i.test(tags['addr:street']||''));
}
// OSM relation 16056550: one outer and one inner ring confirmed by review
// run 46739061336. Shared collision must support holes before live integration.
function normalizeRing(points,clockwise=false){
  if(!Array.isArray(points)||points.some(q=>!Array.isArray(q)))return null;
  const p=points.map(q=>q.slice(0,2));
  if(p.length>3&&p[0].every((v,i)=>v===p.at(-1)[i]))p.pop();
  if(p.length<3||p.some(q=>q.length!==2||q.some(v=>!Number.isFinite(v))))return null;
  let area=0;
  for(let i=0;i<p.length;i++){const a=p[i],v=p[(i+1)%p.length];area+=a[0]*v[1]-v[0]*a[1]}
  if(Math.abs(area)<2||new Set(p.map(q=>q.join(','))).size!==p.length)return null;
  if((area<0)!==clockwise)p.reverse();
  // Normalize the starting vertex so cyclic OSM node order does not change facade patterns.
  let start=0;
  for(let i=1;i<p.length;i++)if(p[i][0]<p[start][0]||(p[i][0]===p[start][0]&&p[i][1]<p[start][1]))start=i;
  p.push(...p.splice(0,start));
  return p;
}
function contains(p,ring){
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;
  }
  return hit;
}
export function createNorthlake(T,b,foundationDepth=0){
  if(['222831554','238213605'].includes(String(b.id)))return null;
  const tags=b.tags||{};
  if(!isNorthlake(tags) && !(verifiedWayId!==null && String(b.id)===String(verifiedWayId)))return null;
  const p=normalizeRing(b.points);
  if(!p||b.holes!=null&&!Array.isArray(b.holes))return null;
  const holes=(b.holes||[]).map(r=>normalizeRing(r,true));
  if(holes.some(r=>!r||r.some(q=>!contains(q,p))))return null;
  const tagged=parseFloat(tags.height),h=Number.isFinite(tagged)&&tagged>12&&tagged<40?tagged:21;
  const g=new T.Group();g.name='Northlake Commons (Ai2)';g.userData={landmarkType:'timber',source:'OSM footprint; Weber Thompson exterior reference',height:h,heightEstimate:h!==tagged};
  const mat=(color,roughness=.75,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const concrete=mat(0x92928a),roof=mat(0xc7cac6),charcoal=mat(0x4a5157),glass=mat(0x527f9b,.25,.18),glassDark=mat(0x345667,.32,.15),wood=mat(0xb88855,.83),woodLight=mat(0xd0a16c,.8),metal=mat(0x202a31,.5,.35);
  const shape=new T.Shape();p.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
  // Opposite winding leaves the mapped courtyard open through roof and footing.
  for(const ring of holes){
    const path=new T.Path();ring.forEach(([x,z],i)=>i?path.lineTo(x,-z):path.moveTo(x,-z));path.closePath();shape.holes.push(path);
  }
  g.userData.courtyardCount=holes.length;
  // The shared engine supplies a nonnegative DEM-derived visual footing depth.
  // Extend only downward; the roof, facade datum, x/z and collision polygon stay fixed.
  const footing=Number.isFinite(foundationDepth)?Math.max(0,foundationDepth):0;
  const core=new T.ExtrudeGeometry(shape,{depth:h+footing,bevelEnabled:false});core.rotateX(-Math.PI/2);if(footing)core.translate(0,-footing,0);g.add(new T.Mesh(core,[roof,charcoal]));
  g.userData.foundationDepth=footing;
  // BWP_Northlake Commons-3 (Built Work Photography / Weber Thompson): warm
  // linear lighting under exposed timber. Model only thin wall-mounted strips,
  // not unsurveyed bridges, walkable decks or actual luminaire locations.
  const light=mat(0xe8bb73,.55);light.emissive?.setHex(0xffbd65);light.emissiveIntensity=.65;
  const batches=new Map();
  const box=(m,x,y,z,w,v,d,a)=>{if(w<=0||v<=0||d<=0)return;let list=batches.get(m);if(!list)batches.set(m,list=[]);list.push([x,y,z,w,v,d,a])};
  const base=h*.20, floor=(h-base)/4;
  for(let i=0;i<p.length;i++){
    const a=p[i],q=p[(i+1)%p.length],dx=q[0]-a[0],dz=q[1]-a[1],l=Math.hypot(dx,dz);if(l<.2)continue;
    const ux=dx/l,uz=dz/l,nx=uz,nz=-ux,angle=Math.atan2(uz,-ux);
    const panel=(m,t,y,w,v,d,o)=>box(m,a[0]+ux*t+nx*o,y,a[1]+uz*t+nz*o,w,v,d,angle);
    // South-facing street has a heavier concrete podium and dark metal screens.
    const south=nz>.35,n=Math.max(1,Math.ceil(l/2.6)),bay=l/n;
    // The street elevation shows a continuous dark cap and slim rail above the concrete base.
    // Keep relief on the wall; a real walkable deck requires surveyed building parts.
    if(south){
      panel(charcoal,l/2,base-.09,l,.18,.26,.15);
      for(const y of [base+.20,base+.68])panel(metal,l/2,y,l,.045,.065,.27);
      for(let t=.25;t<l;t+=1.4)panel(metal,t,base+.43,.045,.49,.065,.27);
    }
    panel(concrete,l/2,(base-footing)/2,l,base+footing,.10,.06);
    // Precast podium panel joints visible in Built Work Photography's Northlake Commons-4
    // exterior (https://architizer.com/idea/4057768/); approximate spacing, relief only.
    if(south){
      panel(concrete,l/2,base-.40,l,.22,.18,.13);
      for(let t=1.2;t<l-.12;t+=2.4)panel(charcoal,t,base*.48,.022,base*.89,.023,.124);
    }
    for(let j=0;j<n;j++){
      const t=(j+.5)*bay;
      if(!south||j%3===1)panel(glassDark,t,base*.51,bay*.89,base*.75,.13,.13);
      else{
        // Photo-visible dark vertical metal grille over the concrete podium.
        panel(metal,t,base*.5,bay*.85,base*.73,.10,.13);
        for(let k=0;k<7;k++)panel(charcoal,t+(k-3)*bay*.115,base*.50,.035,base*.72,.10,.21);
        panel(concrete,t,base*.13,bay*.88,.14,.14,.19);
      }
      if(j%2===0)panel(woodLight,j*bay+.12,base*.5,.25,base*.92,.23,.23);
    }
    for(let f=0;f<4;f++){
      const y=base+floor*f;
      panel(charcoal,l/2,y+.22,l,.44,.25,.15);
      // BWP_Northlake Commons-2 and -6 (Built Work Photography / developer gallery):
      // the trail elevation has uninterrupted grey rainscreen fields, not continuous
      // bright timber stripes. Keep exposed timber on the glazed bays only.
      // The street-side podium/terrace vocabulary remains as before.
      if(south){
        panel(wood,l/2,y+.48,l,.13,.24,.19);
        panel(woodLight,l/2,y+.53,l,.055,.19,.23);
        if(f>0)panel(wood,l/2,y+.04,l,.16,.17,.19);
      }
      for(let j=0;j<n;j++){
        const t=(j+.5)*bay;
        // The trail-side photographs show broad charcoal rainscreen fields with narrow
        // punched glazing, rather than an almost uninterrupted curtain wall.
        const rhythm=(j+2*i)%7,clad=!south&&rhythm<5;
        // Tall corner panes and dark frame returns visible in the exterior photo.
        // This is facade relief, not a change to surveyed openings or massing.
        const corner=!south&&n>=3&&j===n-1;
        if(!south&&(corner||!clad)){
          // Short soffit and glulam accents in glazed bays. No new walkable mass.
          panel(wood,t,y+.48,bay*.92,.13,.24,.19);
          panel(woodLight,t,y+.53,bay*.92,.055,.19,.23);
          if(f>0)panel(wood,t,y+.04,bay*.92,.16,.17,.19);
        }
        if(corner){
          panel(glass,t,y+floor*.55,bay*.97,floor*.84,.13,.13);
          panel(metal,t-bay*.48,y+floor*.55,.055,floor*.86,.15,.23);
          panel(metal,t+bay*.46,y+floor*.55,.075,floor*.86,.17,.23);
          panel(metal,t,y+floor*.55,.045,floor*.86,.10,.22);
          panel(metal,t,y+floor*.70,bay*.94,.045,.095,.22);
        }else if(clad){
          panel(charcoal,t,y+floor*.55,bay*.98,floor*.77,.13,.10);
          // Staggered rectangular rainscreen joints visible in Built Work Photography exterior views.
          for(let row=1;row<4;row++){
            const seamY=y+floor*(.18+row*.18);
            panel(metal,t,seamY,bay*.96,.018,.018,.18);
            const seamT=t+(row%2?-.19:.16)*bay;
            panel(metal,seamT,seamY+floor*.09,.018,floor*.18,.018,.18);
          }
          if(rhythm===1||rhythm===3){
            const w=bay*.55, cy=y+floor*.55;
            panel(glass,t,cy,w,floor*.67,.08,.20);
            panel(metal,t-w*.50,cy,.048,floor*.69,.07,.25);
            panel(metal,t+w*.50,cy,.048,floor*.69,.07,.25);
            // Pale vertical infill beside the recessed blue glazing is visible in the trail views.
            panel(concrete,t+w*.33,cy,w*.23,floor*.64,.045,.265);
          }
        }else{
          panel((j+f)%5===0?glassDark:glass,t,y+floor*.56,bay*.94,floor*.76,.13,.11);
          panel(metal,t,y+floor*.56,.055,floor*.78,.13,.20);
          panel(metal,t,y+floor*.66,bay*.93,.045,.09,.20);
          // Narrow operable window frame nested in the blue curtain wall, not a fake opening.
          if(j%3===1&&bay>.8){
            const w=bay*.29,cy=y+floor*.54,wh=floor*.48;
            for(const s of [-1,1]){
              panel(metal,t+s*w/2,cy,.034,wh,.065,.21);
              panel(metal,t,cy+s*wh/2,w,.034,.065,.21);
            }
          }
        }
        panel(metal,j*bay+.04,y+floor*.54,.075,floor*.88,.19,.20);
      }
    }
    panel(charcoal,l/2,h-.18,l,.36,.32,.16);
    panel(metal,l/2,h+.48,l,.07,.10,.03);
    for(let t=.5;t<l;t+=2.1)panel(metal,t,h+.22,.065,.50,.065,.03);
  }
  // Courtyard reference: Weber Thompson gallery, Built Work Photography / FLOR
  // Photography. Charcoal fascia, blue glazing and exposed glulam columns.
  // Relief only: no guessed bridges, decks, entrances or collision changes.
  for(const ring of holes)for(let i=0;i<ring.length;i++){
    const a=ring[i],q=ring[(i+1)%ring.length],dx=q[0]-a[0],dz=q[1]-a[1],l=Math.hypot(dx,dz);
    if(l<.2)continue;
    const ux=dx/l,uz=dz/l,nx=uz,nz=-ux,angle=Math.atan2(uz,-ux);
    const panel=(m,t,y,w,v,d,o)=>box(m,a[0]+ux*t+nx*o,y,a[1]+uz*t+nz*o,w,v,d,angle);
    const n=Math.max(1,Math.ceil(l/2.6)),bay=l/n;
    panel(concrete,l/2,(base-footing)/2,l,base+footing,.10,.06);
    for(let f=0;f<5;f++){
      const y=f?base+(f-1)*floor:0,ht=f?floor:base;
      panel(charcoal,l/2,y+ht-.22,l,.44,.18,.12);
      panel(wood,l/2,y+ht-.48,l,.12,.18,.17);
      if(l>1.2)for(let t=bay*.5;t<l;t+=bay){
        const w=Math.min(bay*.60,1.5);
        if(w>.3)panel(light,t,y+ht-.56,w,.028,.045,.23);
      }
      for(let j=0;j<n;j++){
        const t=(j+.5)*bay;
        panel(glass,t,y+ht*.48,bay*.92,ht*.74,.12,.10);
        panel(metal,t,y+ht*.48,.05,ht*.76,.11,.19);
        if(j%2===0)panel(woodLight,j*bay+.12,y+ht*.48,.24,ht*.82,.20,.22);
      }
    }
  }
  const unit=new T.BoxGeometry(1,1,1),o=new T.Object3D();
  for(const [m,rows] of batches){const mesh=new T.InstancedMesh(unit,m,rows.length);rows.forEach(([x,y,z,w,v,d,a],i)=>{o.position.set(x,y,z);o.rotation.set(0,a,0);o.scale.set(w,v,d);o.updateMatrix();mesh.setMatrixAt(i,o.matrix)});mesh.computeBoundingBox();mesh.computeBoundingSphere();g.add(mesh)}
  return g;
}
