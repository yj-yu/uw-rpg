// Original photo-referenced Raitt Hall model. Metric campus coordinates: +X east, +Y up, +Z south.
// OSM way 26447626; see docs/buildings/gothic-raitt.md for attribution and integration.
import {raittMasonryDetails} from './raitt-masonry.mjs';
import {raittSlateCourses} from './raitt-slate.mjs';
export function raittPlan(b) {
  if(Number(b?.id)!==26447626 || (b.osmType&&b.osmType!=="way") || b.tags?.name!=="Raitt Hall" || b.holes?.length)return null;
  const pts=b.points;
  if(!Array.isArray(pts)||pts.length<4||pts.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))return null;
  const near=(a,c,eps=.08)=>Math.hypot(a[0]-c[0],a[1]-c[1])<eps;
  if(!near(pts[0],pts.at(-1),1e-6))return null;
  const outer=pts.slice(0,-1);
  // These three OSM corners define the south end and Quad-facing side; reject stale coordinates.
  const anchors=[[25.9,-307.79],[41.68,-291.9],[85.86,-335.21]];
  const matched=anchors.map(a=>outer.find(p=>near(p,a)));
  if(matched.some(p=>!p))return null;
  const inside=([x,z])=>{let hit=false;for(let i=0,j=outer.length-1;i<outer.length;j=i++){const a=outer[i],c=outer[j];if((a[1]>z)!==(c[1]>z)&&x<(c[0]-a[0])*(z-a[1])/(c[1]-a[1])+a[0])hit=!hit;}return hit;};
  function edge(a,c) {
    const L=Math.hypot(c[0]-a[0],c[1]-a[1]),u=[(c[0]-a[0])/L,(c[1]-a[1])/L],n=[-u[1],u[0]];
    const at=(t,out=0)=>[a[0]+t*u[0]+out*n[0],a[1]+t*u[1]+out*n[1]];
    // Require intermediate vertices on the real facade and check both sides.
    const ia=outer.indexOf(a),ic=outer.indexOf(c);
    const follows=[1,-1].some(dir=>{for(let i=(ia+dir+outer.length)%outer.length;i!==ic;i=(i+dir+outer.length)%outer.length){const p=outer[i],t=(p[0]-a[0])*u[0]+(p[1]-a[1])*u[1],d=(p[0]-a[0])*n[0]+(p[1]-a[1])*n[1];if(t<0||t>L||Math.abs(d)>.12)return false;}return true;});
    if(!follows)return null;
    for(let t=.8;t<L-.5;t+=.5)if(!inside(at(t,-.35))||inside(at(t,.35)))return null;
    return {L,u,n,at,angle:Math.atan2(n[0],n[1])};
  }
  const end=edge(matched[0],matched[1]),side=edge(matched[1],matched[2]);
  if(!end||!side||end.L<21||end.L>24||side.L<60||side.L>64)return null;
  const eave=15.8, ridge=21.2, rows=[], arches=[], faces=[];
  const block=(e,mat,t,y,w,h,d,out=.08,role="trim")=>{const [x,z]=e.at(t,out);rows.push({x,y,z,w,h,d,angle:e.angle,mat,role});};
  function window(e,t,y,w,h,low=false){
    block(e,"stone",t,y,w+.32,h+.32,.16,.09,"surround");
    block(e,"glass",t,y,w,h,.055,.19,"glazing");
    for(const f of [-1/6,1/6])block(e,"stone",t+f*w,y,.13,h,.13,.23,"mullion");
    block(e,"stone",t,y+h*.26,w,.13,.12,.23,"transom");
    block(e,"stone",t,y-h*.51,w+.48,.17,.28,.15,"sill");
    // Three stone-separated lights, each subdivided into two narrow columns.
    // Stop the fine cames at the stone transom; dimensions are visual estimates.
    if(!low){
      const transom=.26*h, halfTransom=.065, margin=.07, lead=.028;
      const bands=[[-h/2+margin,transom-halfTransom,5],[transom+halfTransom,h/2-margin,2]];
      for(const f of [-1/3,0,1/3]){
        const center=t+f*w, lightW=w/3-2*margin;
        for(const [bottom,top,cells] of bands){
          const span=top-bottom;
          block(e,"lead",center,y+(bottom+top)/2,lead,span,.035,.237,"came-vertical");
          for(let k=1;k<cells;k++)block(e,"lead",center,y+bottom+span*k/cells,lightW,lead,.035,.237,"came-horizontal");
        }
      }
    }
  }
  function bay(e,t,w,low=false){
    window(e,t,5.25,w,4.1,low);window(e,t,11.3,w,4.5,low);
    block(e,"stone",t,8.24,w+.30,.8,.17,.10,"spandrel");
    for(const f of [-.30,0,.30])block(e,"trim",t+f*w,8.24,.28,.44,.08,.22,"relief");
    window(e,t,1.15,w*.78,1.5,true);
  }
  for(const e of [end,side]) {
    block(e,"stone",e.L/2,1.4,e.L-.12,2.8,.19,.08,"base");
    // Base must precede glazing in depth, with horizontal sill/cornice bands.
    block(e,"stone",e.L/2,2.8,e.L-.10,.22,.30,.16,"band");
    block(e,"stone",e.L/2,14.32,e.L-.10,.38,.35,.18,"cornice");
    block(e,"stone",e.L/2,15.35,e.L-.10,.86,.20,.09,"parapet");
    const count=e===end?3:10, spacing=e.L/count;
    for(const r of raittMasonryDetails(e.L,count,e===end))block(e,r.mat,r.t,r.y,r.w,r.h,r.d,r.out,r.role);
    for(let i=0;i<count;i++){
      const t=(i+.5)*spacing;
      if(e===end&&i===1)continue;
      bay(e,t,Math.min(4.35,spacing-.9));
    }
    for(let i=0;i<=count;i++){
      const t=Math.min(e.L-.23,Math.max(.23,i*spacing));
      block(e,"stone",t,8.45,.43,10.9,.24,.16,"pier");
    }
  }
  // South entrance: the observed projecting central stone bay, arched opening and tall upper window.
  const t=end.L/2;
  // The photographs show a projecting central bay with angled stone shoulders.
  // Its depth and chamfer are estimates. Keep the footprint and collision unchanged.
  const portal={origin:end.at(t),angle:end.angle,y:.2,height:15.2,
    profile:[[-2.65,-.03],[2.65,-.03],[2.65,.02],[2.35,.27],[-2.35,.27],[-2.65,.02]]};
  // The upper portal glazing must sit OUTSIDE the projecting stone bay, not be buried in it.
  const firstPortalWindow=rows.length;
  window(end,t,11.4,3.55,4.5);
  for(const r of rows.slice(firstPortalWindow)){
    r.x+=end.n[0]*.20;r.z+=end.n[1]*.20;
  }
  block(end,"trim",t,8.15,4.4,.62,.20,.31,"portal-frieze");
  for(const f of [-1,1]){
    block(end,"trim",t+f*2.18,4.5,.38,7.1,.23,.33,"portal-jamb");
    block(end,"stone",t+f*2.18,13.2,.46,2.0,.24,.30,"portal-crown");
  }
  const [px,pz]=end.at(t,.285);
  arches.push({x:px,z:pz,y:.75,w:3.6,h:5.95,angle:end.angle,depth:.22,mat:"trim",aperture:{w:2.98,h:5.49,y:.12}});
  // The official southwest photograph shows concentric stone mouldings around
  // the pointed entrance. Recess each successive face; dimensions are estimates.
  // The door remains a visual panel in front of the unchanged collision shell.
  const [mx,mz]=end.at(t,.32);
  arches.push({x:mx,z:mz,y:.87,w:2.98,h:5.49,angle:end.angle,depth:.15,mat:"stone",name:"Portal middle moulding",aperture:{w:2.70,h:5.25,y:.08}});
  const [ix,iz]=end.at(t,.315);
  arches.push({x:ix,z:iz,y:.95,w:2.70,h:5.25,angle:end.angle,depth:.075,mat:"trim",name:"Portal inner moulding",aperture:{w:2.43,h:5.02,y:.08}});
  const [gx,gz]=end.at(t,.285);
  arches.push({x:gx,z:gz,y:1.03,w:2.43,h:5.02,angle:end.angle,depth:.035,mat:"door"});
  // Inset hipped slate roof checked against the actual outline (not a surveyed roof plan).
  const start=1.1,finish=side.L-1.1,nearD=.8,farD=14.0;
  for(let s=start;s<=finish;s+=.35)for(let d=nearD;d<=farD;d+=.35)if(!inside(side.at(s,-d)))return null;
  for(const s of [start,finish])for(const d of [nearD,farD])if(!inside(side.at(s,-d)))return null;
  const v=(s,d,y)=>{const [x,z]=side.at(s,-d);return [x,y,z];};
  const A=v(start,nearD,eave),B=v(finish,nearD,eave),C=v(finish,farD,eave),D=v(start,farD,eave),E=v(start+5.4,(nearD+farD)/2,ridge),F=v(finish-5.4,(nearD+farD)/2,ridge);
  faces.push([A,B,F],[A,F,E],[B,C,F],[C,D,E],[C,E,F],[D,A,E]);
  // Photo-referenced stepped south gable, with actual thickness and a stone coping.
  // Local profile is illustrative; it remains on the mapped south end, not a new footprint.
  const crest=[[-2.5,.55],[-2.1,.55],[-2.1,1.15],[-1.8,1.15],[0,4.8],[1.8,1.15],[2.1,1.15],[2.1,.55],[2.5,.55]];
  const profile=[[-2.5,0],...crest,[2.5,0]];
  const coping=crest.slice(0,-1).map((a,i)=>{
    const b=crest[i+1],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
    const n=[.16*dy/l,-.16*dx/l];
    return [a,b,[b[0]+n[0],b[1]+n[1]],[a[0]+n[0],a[1]+n[1]]];
  });
  const gable={origin:end.at(t,-.18),angle:end.angle,profile,coping,depth:.18};
  // A small central stone apex finial and three blind-panel recesses under the peak.
  block(end,"trim",t,20.76,.24,.32,.26,.02,"gable-finial");
  for(const f of [-1,0,1]){
    block(end,"stone",t+f*.64,16.35,.54,.70,.11,.045,"gable-panel-frame");
    block(end,"glass",t+f*.64,16.35,.38,.51,.035,.111,"gable-panel-inset");
  }
  block(end,"stone",t,15.98,2.15,.15,.23,.055,"gable-sill");
  return {outer,end,side,eave,ridge,rows,arches,faces,gable,portal};
}

export function createRaittHall(T,b,{foundationDepth=0,detail="high"}={}) {
  const p=raittPlan(b);if(!p)return null;
  if(detail!=="high"&&detail!=="low")throw new RangeError("Invalid Raitt detail");
  const detailRows=detail==="high"?p.rows:p.rows.filter(r=>!r.role.startsWith("came-")&&r.role!=="parapet-frame");
  if(!Number.isFinite(foundationDepth)||foundationDepth<0)throw new RangeError("Invalid visual foundation");
  const root=new T.Group();root.name="Raitt Hall";
  root.userData={landmarkType:"raitt",osmType:"way",osmId:26447626,height:p.ridge,detail};
  const colors={brick:0x886453,stone:0xc5b69b,trim:0xe1d3b8,glass:0x354956,lead:0x68716f,slate:0x526b65,door:0x302924};
  const mats=Object.fromEntries(Object.entries(colors).map(([k,color])=>[k,new T.MeshStandardMaterial({color,roughness:k==="glass"?.36:.83,metalness:k==="glass"?.12:0,side:k==="slate"?T.DoubleSide:T.FrontSide})]));
  const shape=new T.Shape();p.outer.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
  const shell=new T.ExtrudeGeometry(shape,{depth:p.eave+foundationDepth,bevelEnabled:false});shell.rotateX(-Math.PI/2);shell.translate(0,-foundationDepth,0);
  const core=new T.Mesh(shell,[mats.slate,mats.brick]);core.name="Mapped OSM shell";root.add(core);
  const faceMesh=(tri,mat,name)=>{const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(tri.flat(2),3));g.computeVertexNormals();const m=new T.Mesh(g,mat);m.name=name;root.add(m);};
  faceMesh(p.faces,mats.slate,"Inset hipped roof");
  if(detail==="high"){
    const tiles=raittSlateCourses(p),g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(tiles.positions,3));
    const {r,g:green,b:blue}=mats.slate.color;
    g.setAttribute("color",new T.Float32BufferAttribute(tiles.shades.flatMap(s=>[r*s,green*s,blue*s]),3));
    g.computeVertexNormals();g.computeBoundingSphere();
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,side:T.FrontSide});
    const roofTiles=new T.Mesh(g,material);roofTiles.name="Staggered slate roof courses";
    roofTiles.userData.tileCount=tiles.tiles;root.add(roofTiles);
  }
  // Extrude a horizontal chamfered bay section vertically. The door remains a visual
  // inset panel, not an accessible interior; the mapped collision shell is untouched.
  const portalShape=new T.Shape();
  p.portal.profile.forEach(([x,z],i)=>i?portalShape.lineTo(x,-z):portalShape.moveTo(x,-z));
  portalShape.closePath();
  const portalGeo=new T.ExtrudeGeometry(portalShape,{depth:p.portal.height,bevelEnabled:false});
  portalGeo.rotateX(-Math.PI/2);
  const portalMesh=new T.Mesh(portalGeo,mats.stone);
  portalMesh.name="Chamfered portal bay";
  portalMesh.position.set(p.portal.origin[0],p.portal.y,p.portal.origin[1]);
  portalMesh.rotation.y=p.portal.angle;root.add(portalMesh);
  // Extruded gable and coping are actual solid geometry, not a two-sided billboard.
  const gableShape=pts=>{const s=new T.Shape();pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s;};
  const gableMesh=(profiles,mat,name,depth,offset)=>{
    const g=new T.ExtrudeGeometry(profiles.map(gableShape),{depth,bevelEnabled:false});
    const m=new T.Mesh(g,mat), [x,z]=p.gable.origin, n=p.end.n;
    m.name=name;m.position.set(x+n[0]*offset,p.eave,z+n[1]*offset);m.rotation.y=p.gable.angle;root.add(m);
  };
  gableMesh([p.gable.profile],mats.brick,"South gable",p.gable.depth,0);
  gableMesh(p.gable.coping,mats.trim,"Stepped stone gable coping",.24,-.015);
  const cube=new T.BoxGeometry(1,1,1),obj=new T.Object3D();
  for(const mat of new Set(detailRows.map(r=>r.mat))){
    const rows=detailRows.filter(r=>r.mat===mat), mesh=new T.InstancedMesh(cube,mats[mat],rows.length);mesh.name="raitt:"+mat;
    rows.forEach((r,i)=>{obj.position.set(r.x,r.y,r.z);obj.rotation.set(0,r.angle,0);obj.scale.set(r.w,r.h,r.d);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);});mesh.computeBoundingBox();mesh.computeBoundingSphere();root.add(mesh);
  }
  const outline=(s,w,h,y=0)=>{s.moveTo(-w/2,y);s.lineTo(w/2,y);s.lineTo(w/2,y+h*.77);s.quadraticCurveTo(w*.49,y+h*.91,0,y+h);s.quadraticCurveTo(-w*.49,y+h*.91,-w/2,y+h*.77);s.closePath();return s;};
  for(const r of p.arches){const sh=outline(new T.Shape(),r.w,r.h);if(r.aperture)sh.holes.push(outline(new T.Path(),r.aperture.w,r.aperture.h,r.aperture.y));const geo=new T.ExtrudeGeometry(sh,{depth:r.depth,bevelEnabled:false,curveSegments:8});const mesh=new T.Mesh(geo,mats[r.mat]);mesh.name=r.name??(r.aperture?"Portal arch surround":"Inset door panel");mesh.position.set(r.x,r.y,r.z);mesh.rotation.y=r.angle;root.add(mesh);}
  return root;
}
