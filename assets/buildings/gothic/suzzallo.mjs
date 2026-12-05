// Original UW procedural model; coordinates are metres (x east, z south, y up).
// OSM relation 2955450; see docs/buildings/gothic-suzzallo.md for evidence and credits.
import {createSuzzalloSlate} from './suzzallo-slate.mjs';
import {suzzalloOrnaments,suzzalloTracery,suzzalloRoofline} from './suzzallo-ornaments.mjs';
import {suzzalloTowers} from './suzzallo-towers.mjs';
import {suzzalloAshlar} from './suzzallo-ashlar.mjs';
import {suzzalloPortals} from './suzzallo-portals.mjs';
import {suzzalloLowerTracery} from './suzzallo-lower-tracery.mjs';
import {suzzalloGlassPanes,suzzalloGlassColors} from './suzzallo-glass.mjs';
import {matchesSuzzalloFoundation} from './suzzallo-foundation.mjs';
export function suzzalloPlan(b) {
  if (!matchesSuzzalloFoundation(b)) return null;
  const ring = p => {
    if (!Array.isArray(p) || p.length<4 || p.some(v=>!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite))) return null;
    if (p[0][0]!==p.at(-1)[0] || p[0][1]!==p.at(-1)[1]) return null;
    return p.slice(0,-1);
  };
  const outer=ring(b.points), holes=(b.holes||[]).map(ring);
  if(!outer || holes.length!==1 || holes.some(h=>!h)) return null;
  const inside=(p,r)=>{let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],c=r[j];if((a[1]>p[1])!==(c[1]>p[1]) && p[0]<(c[0]-a[0])*(p[1]-a[1])/(c[1]-a[1])+a[0])hit=!hit;}return hit;};
  const solid=p=>inside(p,outer)&&!holes.some(h=>inside(p,h));
  // Measured local vertices from the two connected plaza-facing OSM edges.
  const anchors=[[-57.78,-62.76],[-51.95,-95.58],[-46.34,-127.68]];
  const near=(a,c)=>Math.hypot(a[0]-c[0],a[1]-c[1])<.25;
  const k=outer.findIndex(p=>near(p,anchors[0]));
  if(k<0)return null;
  const n=outer.length, get=(i)=>outer[(i+n)%n];
  const dir=[1,-1].find(s=>near(get(k+s),anchors[1])&&near(get(k+2*s),anchors[2]));
  if(!dir)return null;
  const a=get(k),mid=get(k+dir),c=get(k+2*dir),L=Math.hypot(c[0]-a[0],c[1]-a[1]);
  const u=[(c[0]-a[0])/L,(c[1]-a[1])/L], normal=[u[1],-u[0]];
  const at=(t,out=0)=>[a[0]+u[0]*t+normal[0]*out,a[1]+u[1]*t+normal[1]*out];
  if(L<63||L>69||Math.abs((mid[0]-a[0])*normal[0]+(mid[1]-a[1])*normal[1])>.15)return null;
  if(!solid(at(L/2,-1))||solid(at(L/2,1)))return null;
  // The raised reading-room roof is a conservative inset strip, not a surveyed roof outline.
  const roof={start:1,end:L-1,near:.7,far:11.5,eave:20.5,ridge:26.3};
  for(let t=roof.start;t<=roof.end;t+=.5)for(let d=roof.near;d<=roof.far;d+=.5)if(!solid(at(t,-d)))return null;
  for(const t of [roof.start,roof.end])for(const d of [roof.near,roof.far])if(!solid(at(t,-d)))return null;
  const bay=L/11, angle=Math.atan2(normal[0],normal[1]);
  const rows=[], arches=[], lowerTracery=[], upperTracery=[], glazing=[];
  const block=(mat,t,y,w,h,d,out)=>{const [x,z]=at(t,out);rows.push({mat,x,y,z,w,h,d,angle});};
  // A hollow stone surround projects in front of its inset glazing, not a flat plaque.
  const archPair=(mat,t,y,w,h,out,frameY,frameW,frameH)=>{
    const [x,z]=at(t,.07),[gx,gz]=at(t,out);
    arches.push({mat:"stone",x,y:frameY,z,w:frameW,h:frameH,angle,depth:.20,
      aperture:{w,h,y:y-frameY}});
    arches.push({mat,x:gx,y,z:gz,w,h,angle,depth:.045});
  };
  block("stone",L/2,.6,L,1.2,.26,.12);
  block("stone",L/2,7.25,L,.55,.32,.17);
  block("stone",L/2,20.15,L,.48,.32,.17);
  block("copper",L/2,20.5,L,.17,.2,.07);
  for(let i=0;i<11;i++){
    const t=(i+.5)*bay, door=i>=4&&i<=6, w=3.65, h=10.97, y=8.0;
    archPair("glass",t,y,w,h,.20,y-.13,w+.5,h+.3);
    const upper=suzzalloTracery(t,y,w,h,at,angle);
    upperTracery.push(...upper);rows.push(...upper);
    glazing.push(...suzzalloGlassPanes(t,y,w,h,at,angle,i));
    block("stone",t,y-.15,w+.6,.25,.40,.15);
    archPair(door?"door":"glass",t,door?.32:1.3,door?3.05:2.65,door?5.8:4.85,.21,
      door?.22:1.15,door?3.75:3.45,door?6.35:5.4);
    if(door)block("trim",t,2.45,.12,4.1,.10,.28);
    else lowerTracery.push(...suzzalloLowerTracery(t,1.3,2.65,4.85,at,angle,i));
    if(door){
      // Low-profile portal threshold; collision remains owned by the existing footprint.
      block("stone",t,.12,3.95,.24,.5,.16);
    }else block("stone",t,1.13,3.85,.23,.42,.16);
  }
  for(let i=0;i<=11;i++){
    const t=Math.max(.30,Math.min(L-.30,i*bay));
    block("stone",t,3.7,.65,7.4,.55,.22);
    block("brick",t,13.6,.56,12.1,.40,.17);
    block("stone",t,17.9,.68,4.15,.50,.23);
    block("trim",t,20.52,.46,1.05,.42,.19);
    block("stone",t,7.55,.83,.37,.63,.25);
  }
  const ornaments=suzzalloOrnaments(L,at,angle);
  const roofline=suzzalloRoofline(L,roof,at,angle);
  const portals=suzzalloPortals(L,at,angle);
  const towers=suzzalloTowers(L,roof,at,angle,solid);
  const ashlar=suzzalloAshlar([a,mid,c]);
  return {outer,holes,at,L,roof,rows:[...rows,...ornaments,...roofline,...portals,...towers,...ashlar,...lowerTracery,...glazing],arches,ornaments,roofline,portals,towers,ashlar,lowerTracery,upperTracery,glazing,upperBays:11,doorBays:3,angle};
}

// Distant preview retains the mapped shell, all arch apertures and silhouette.
// Do not add a second building for LOD: replace the visual child, not the collision.
export function suzzalloDetailRows(p,detail='high') {
  if(detail==='high')return p.rows;
  if(detail!=='low')throw new RangeError('Unknown Suzzallo detail level');
  const omit=new Set([
    ...p.upperTracery.filter(r=>r.role!=='mullion'),
    ...p.lowerTracery.filter(r=>r.role!=='mullion'&&r.role!=='jamb'),
    ...p.ashlar.filter(r=>r.role==='ashlar'),
    ...p.glazing
  ]);
  return p.rows.filter(r=>!omit.has(r)).map(r=>r.role==='mortar'?{...r,mat:'stone'}:r);
}

export function createSuzzallo(T,b,{detail='high'}={}) {
  const p=suzzalloPlan(b);if(!p)return null;
  const detailRows=suzzalloDetailRows(p,detail);
  const group=new T.Group();group.name="Suzzallo Library";
  group.userData={landmarkType:"suzzallo",osmType:"relation",osmId:2955450,upperBays:p.upperBays,doorBays:p.doorBays,detail};
  const colors={...suzzalloGlassColors,stone:0xc2b39d,mortar:0xb4a58e,trim:0xd8c9b0,brick:0x986c51,glass:0x334b53,door:0x302722,lead:0x77817b,copper:0x54736a,slate:0x4b5a60};
  const mats=Object.fromEntries(Object.entries(colors).map(([k,color])=>[k,new T.MeshStandardMaterial({color,roughness:(k==="glass"||k in suzzalloGlassColors)?.38:.85,metalness:(k==="glass"||k in suzzalloGlassColors)?.12:0})]));
  const path=(r,shape)=>{r.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();return shape;};
  const shape=path(p.outer,new T.Shape());shape.holes=p.holes.map(r=>path(r,new T.Path()));
  const shell=new T.ExtrudeGeometry(shape,{depth:p.roof.eave,bevelEnabled:false});shell.rotateX(-Math.PI/2);
  const core=new T.Mesh(shell,[mats.slate,mats.brick]);core.name="OSM outer shell and open courtyard";group.add(core);
  const {start,end,near,far,eave,ridge}=p.roof;
  const v=(t,d,y)=>{const [x,z]=p.at(t,-d);return [x,y,z];};
  const d=(near+far)/2, A=v(start,near,eave),B=v(end,near,eave),C=v(end,d,ridge),D=v(start,d,ridge),E=v(start,far,eave),F=v(end,far,eave);
  const roofMesh=(tri,mat,name)=>{const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(tri.flat(2),3));g.computeVertexNormals();const m=new T.Mesh(g,mat);m.name=name;group.add(m);};
  // Counter-clockwise from outside: upward slate normals and outward gable normals.
  // Retain shared two-sided materials for the existing shell and facade batches.
  mats.slate.side=T.DoubleSide;mats.brick.side=T.DoubleSide;
  group.add(createSuzzalloSlate(T,p,detail,mats.slate));
  roofMesh([[A,E,D],[B,C,F]],mats.brick,"Reading-room roof gables");
  const cube=new T.BoxGeometry(1,1,1), archGeometries=new Map(), batches=new Map();
  function batch(key,mat,g,r){if(!batches.has(key))batches.set(key,{mat,g,rows:[]});batches.get(key).rows.push(r);}
  // Share one low-poly tapered geometry; all other trim uses the existing box batches.
  const pinnacle=new T.CylinderGeometry(.07,Math.SQRT1_2,1,4,1,false);
  pinnacle.rotateY(Math.PI/4);
  for(const r of detailRows){
    const tapered=r.kind==="pinnacle";
    batch((tapered?"pinnacle:":"box:")+r.mat,mats[r.mat],tapered?pinnacle:cube,r);
  }
  for(const r of p.arches){
    const a=r.aperture;
    const key=[r.w,r.h,r.depth,a?.w,a?.h,a?.y].join(":");
    let g=archGeometries.get(key);
    if(!g){
      const outline=(s,w,h,y=0)=>{
        s.moveTo(-w/2,y);s.lineTo(w/2,y);s.lineTo(w/2,y+h*.76);
        s.quadraticCurveTo(w*.47,y+h*.91,0,y+h);
        s.quadraticCurveTo(-w*.47,y+h*.91,-w/2,y+h*.76);s.closePath();return s;
      };
      const s=outline(new T.Shape(),r.w,r.h);
      if(a)s.holes.push(outline(new T.Path(),a.w,a.h,a.y));
      g=new T.ExtrudeGeometry(s,{depth:r.depth,bevelEnabled:false,curveSegments:8});archGeometries.set(key,g);
    }
    batch("arch:"+r.mat+":"+key,mats[r.mat],g,{...r,w:1,h:1,d:1});
  }
  const obj=new T.Object3D();
  for(const [key,{mat,g,rows}] of batches){const mesh=new T.InstancedMesh(g,mat,rows.length);mesh.name=key;
    rows.forEach((r,i)=>{obj.position.set(r.x,r.y,r.z);obj.rotation.set(0,r.angle,0);if(r.roll)obj.rotateZ(r.roll);obj.scale.set(r.w,r.h,r.d);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);});
    mesh.computeBoundingBox();mesh.computeBoundingSphere();group.add(mesh);
  }
  return group;
}
