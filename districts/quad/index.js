// Quad-specific mapped tree replacement. No invented tree coordinates.
// See README.md for sources and integration.
const quadSegmentDistance=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],d=dx*dx+dz*dz,t=d?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/d)):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)};
const quadRoadWidths={footway:2.2,path:1.8,pedestrian:4,steps:3,cycleway:3,service:4,residential:6,primary:11,secondary:9,tertiary:7};
function quadRoadSegments(world,origin,radius){
 const paths=[];
 for(const r of world.roads||[]){if(r.tags?.tunnel==='yes'||r.tags?.bridge==='yes')continue;const w=parseFloat(r.tags?.width)||quadRoadWidths[r.tags?.highway]||4;for(let i=1;i<(r.points?.length||0);i++){const a=r.points[i-1],b=r.points[i];if(quadSegmentDistance(origin,a,b)<radius)paths.push([a,b,Math.min(20,Math.max(1,w))/2]);}}
 return paths;
}
export function quadTreeSites(world,{blocked=()=>false}={}){
 const names=['Savery Hall','Raitt Hall','Smith Hall','Miller Hall'];
 const halls=names.map(name=>world.buildings?.find(b=>b.points?.length>=3&&[b.landmark?.name,b.tags?.name,b.tags?.['name:en'],b.tags?.official_name].includes(name)));
 if(halls.some(b=>!b))return [];
 const center=b=>{const p=b.points.slice();if(p.length>3&&p[0][0]===p.at(-1)[0]&&p[0][1]===p.at(-1)[1])p.pop();return p.reduce((v,q)=>[v[0]+q[0]/p.length,v[1]+q[1]/p.length],[0,0])};
 const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],c=halls.map(center),sw=mid(c[0],c[2]),ne=mid(c[1],c[3]),len=Math.hypot(ne[0]-sw[0],ne[1]-sw[1]);
 if(len<15)return [];
 const origin=mid(sw,ne),u=[(ne[0]-sw[0])/len,(ne[1]-sw[1])/len];
 let v=[-u[1],u[0]];if((c[2][0]-c[0][0])*v[0]+(c[2][1]-c[0][1])*v[1]<0)v=v.map(x=>-x);
 const proj=(p,axis)=>(p[0]-origin[0])*axis[0]+(p[1]-origin[1])*axis[1];
 const nw=halls.slice(0,2).flatMap(b=>b.points),se=halls.slice(2).flatMap(b=>b.points);
 const low=Math.max(Math.min(...nw.map(p=>proj(p,u))),Math.min(...se.map(p=>proj(p,u)))),high=Math.min(Math.max(...nw.map(p=>proj(p,u))),Math.max(...se.map(p=>proj(p,u))));
 const left=Math.max(...nw.map(p=>proj(p,v))),right=Math.min(...se.map(p=>proj(p,v)));
 if(![low,high,left,right].every(Number.isFinite)||high-low<35||right-left<12||high-low>240||right-left>100)return [];
 const dist=quadSegmentDistance;
 const inside=(p,ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit}return hit};
 const radius=Math.hypot(high-low,right-left)/2+35;
 const buildings=(world.buildings||[]).map(b=>b.points||[]).filter(p=>p.length>=3);
 const paths=quadRoadSegments(world,origin,radius);
 const sites=[],cells=new Set();
 // Use only individually mapped OSM tree nodes. Never interpolate rows or shift coordinates.
 // The official UW cherry inventory identifies the Quad's perimeter grove as Yoshino.
 // Untagged nodes are deliberately NOT assumed to be cherry.
 for(const t of world.trees||[]){
   const p=t.point;if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))continue;
   const a=proj(p,u),b=proj(p,v);
   if(a<low||a>high||b<left+1||b>right-1)continue;
   const species=[t.tags?.species,t.tags?.genus,t.tags?.['taxon:species'],t.tags?.['species:en'],t.tags?.name].filter(Boolean).join(' ').toLowerCase();
   if(!/cherry|prunus|yoshino/.test(species)||/laurel|plum|peach|apricot|almond/.test(species))continue;
   if(blocked(p[0],p[1],.8)||buildings.some(r=>inside(p,r)||r.some((q,i)=>dist(p,q,r[(i+1)%r.length])<.8))||paths.some(([q,r,w])=>dist(p,q,r)<w+.5))continue;
   const cell=Math.round(p[0]/4)+','+Math.round(p[1]/4);
   if(cells.has(cell))continue;cells.add(cell);sites.push(p.slice());
 }
 return sites;
}

// Exposed for deterministic terrain and clearance regression tests.
export function quadRootSegments(x,z,heightAt,blocked,phase){
 const y=heightAt(x,z),roots=[];
 if(!Number.isFinite(y))return roots;
 for(let i=0;i<5;i++){
  const angle=phase+i*Math.PI*2/5,dx=Math.cos(angle),dz=Math.sin(angle);
  const tipX=x+dx*.67,tipZ=z+dz*.67,tipY=heightAt(tipX,tipZ);
  const midX=x+dx*.37,midZ=z+dz*.37,midY=heightAt(midX,midZ);
  if(!Number.isFinite(tipY)||!Number.isFinite(midY)||Math.abs(tipY-y)>.55||Math.abs(midY-y)>.4||blocked(tipX,tipZ,.12)||blocked(midX,midZ,.19))continue;
  const a=[x+dx*.13,y+.37,z+dz*.13],b=[midX,midY+.14,midZ],c=[tipX,tipY+.025,tipZ];
  roots.push([a,b,.16,0x51483b],[b,c,.095,0x56513c]);
 }
 return roots;
}

// Pure helpers are exported for terrain and seasonal regression tests.
export function quadSiteSeed(x,z){
 return (Math.imul(Math.round(x*100),73856093)^Math.imul(Math.round(z*100),19349663)^2901962)>>>0;
}

export function quadPetalFrame(x,z,heightAt,blocked=()=>false){
 if(blocked(x,z,.04))return null;
 const h=heightAt(x,z),d=.12;
 const a=heightAt(x-d,z),b=heightAt(x+d,z),c=heightAt(x,z-d),e=heightAt(x,z+d);
 if(![h,a,b,c,e].every(Number.isFinite))return null;
 const dx=(b-a)/(2*d),dz=(e-c)/(2*d);
 if(Math.hypot(dx,dz)>1.2)return null;
 const n=Math.hypot(dx,1,dz);
 return {p:[x,h+.065,z],normal:[-dx/n,1/n,-dz/n]};
}

// Small drooping branchlets at existing branch ends, never new tree sites.
export function quadHangingTwigs(tip,angle,heightAt,blocked=()=>false){
 const result=[];
 for(let i=0;i<2;i++){
  const a=angle+(i===0?-.63:.63),dx=Math.cos(a),dz=Math.sin(a);
  const joint=[tip[0]+dx*.24,tip[1]-.14,tip[2]+dz*.24];
  const end=[tip[0]+dx*.52,tip[1]-.49-i*.11,tip[2]+dz*.52];
  const safe=p=>{const y=heightAt(p[0],p[2]);return Number.isFinite(y)&&p[1]-y>=2.5&&!blocked(p[0],p[2],.12)};
  if(safe(joint)&&safe(end))result.push({joint,end});
 }
 return result;
}

function quadCrownGeometry(T){
 // Open, overlapping clusters rather than a single solid ball. Local dimensions
 // are normalized so the existing crown instances retain their envelope.
 const lobes=[
  [0,.02,0,.62,.68,.62],
  [-.52,.06,.04,.52,.55,.49],
  [.47,-.14,.17,.51,.51,.49],
  [.08,.31,-.43,.50,.52,.49],
  [-.16,-.24,.51,.47,.47,.47],
  [.43,.23,-.31,.46,.48,.43],
  [-.36,.26,-.31,.44,.46,.45]
 ];
 const positions=[],colors=[];
 for(let i=0;i<lobes.length;i++){
  const [cx,cy,cz,rx,ry,rz]=lobes[i];
  const geo=new T.IcosahedronGeometry(1,0);
  geo.rotateY(i*1.71);
  const p=geo.attributes.position;
  for(let j=0;j<p.count;j++){
   const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
   const ripple=1+.08*Math.sin(x*11+y*7+i)*Math.cos(z*9-y*5);
   positions.push(cx+x*rx*ripple,cy+y*ry*ripple,cz+z*rz*ripple);
   const shade=.90+.07*y+.025*Math.sin(x*12+z*8+i);
   colors.push(shade,shade,shade);
  }
  geo.dispose();
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.computeVertexNormals();g.computeBoundingSphere();
 return g;
}

export function createQuadDistrict(T,world,{heightAt,blocked=()=>false,season='spring'}={}){
  const sites=typeof heightAt==='function'?quadTreeSites(world,{blocked}).filter(([x,z])=>Number.isFinite(heightAt(x,z))):[];
  const group=new T.Group();group.name='UW Quad Yoshino grove';group.userData={treeCount:sites.length,placement:'OSM tagged cherry tree nodes',sites,season};
  if(!sites.length)return group;
  const seedRand=(seed)=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const wood=[],crown=[],petals=[];
  const up=new T.Vector3(0,1,0),o=new T.Object3D();
  const colors={spring:[0xffe2e9,0xf5c2d0,0xfff0f0,0xe9b2c7],summer:[0x587e3e,0x76954b,0x426b37],autumn:[0xcf8848,0xb75236,0xf2ad59],winter:[]};
  const hues=colors[season]||colors.spring;
  function branch(a,b,r,shade){const start=new T.Vector3(...a),end=new T.Vector3(...b),axis=end.clone().sub(start);wood.push({position:start.clone().lerp(end,.5),rotation:new T.Quaternion().setFromUnitVectors(up,axis.clone().normalize()),scale:[r,axis.length(),r],shade})}
  for(const [x,z] of sites){
    const y=heightAt(x,z);if(!Number.isFinite(y))continue;
    const rnd=seedRand(quadSiteSeed(x,z));
    const h=5.0+rnd()*2.2,spin=rnd()*Math.PI*2,leanX=(rnd()-.5)*.7,leanZ=(rnd()-.5)*.7;
    const fork=[x+leanX,y+2.1,z+leanZ];branch([x,y-.07,z],fork,.35+rnd()*.12,0x473c34);
    // Root flares stay within the original 0.8 m trunk clearance; follow the DEM.
    const roads=quadRoadSegments(world,[x,z],16);
    const rootBlocked=(px,pz,r)=>blocked(px,pz,r)||roads.some(([a,b,w])=>quadSegmentDistance([px,pz],a,b)<w+r);
    for(const [a,b,r,shade] of quadRootSegments(x,z,heightAt,rootBlocked,spin))branch(a,b,r,shade);
    for(let i=0;i<5;i++){
      const a=spin+i*2*Math.PI/5+(rnd()-.5)*.4,reach=3.0+rnd()*1.7;
      const joint=[x+Math.cos(a)*reach*.5,y+h*.49,z+Math.sin(a)*reach*.5],tip=[x+Math.cos(a)*reach,y+h*(.68+rnd()*.15),z+Math.sin(a)*reach];
      branch(fork,joint,.16+rnd()*.05,0x52443c);branch(joint,tip,.08+rnd()*.035,0x63534a);
      for(let k=0;k<2;k++){
        const angle=a+(k===0?-.7:.7),end=[tip[0]+Math.cos(angle)*.85,tip[1]+.55+rnd()*.55,tip[2]+Math.sin(angle)*.85];
        branch(tip,end,.04,0x806a5e);
        const s=[1.1+rnd()*.85,.65+rnd()*.45,1.1+rnd()*.85],rotation=rnd()*6.28,paletteIndex=rnd();
        if(hues.length)crown.push({p:end,s,a:rotation,color:hues[Math.floor(paletteIndex*hues.length)]});
        // Keep the woody silhouette identical across seasons. Use the existing
        // crown batch for smaller pendant blossom clusters, not more draw calls.
        for(const twig of quadHangingTwigs(end,angle,heightAt,blocked)){
          branch(end,twig.joint,.023,0x786357);
          branch(twig.joint,twig.end,.012,0x877164);
          if(season==='spring')crown.push({p:twig.end,s:[.28,.24,.28],a:rotation,color:hues[Math.floor(paletteIndex*hues.length)]});
        }
      }
    }
    if(hues.length)crown.push({p:[x+leanX,y+h,z+leanZ],s:[2.05,.95,1.9],a:spin,color:hues[0]});
    if(season==='spring')for(let i=0;i<80;i++){
      const a=rnd()*6.28,r=.5+Math.sqrt(rnd())*4.2,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
      const frame=quadPetalFrame(px,pz,heightAt,blocked),s=[.018+rnd()*.022,1,.013+rnd()*.014],rotation=rnd()*6.28;
      if(frame)petals.push({...frame,s,a:rotation,color:hues[i%hues.length]});
    }
  }
  function batch(name,geometry,rows,apply){
    if(!rows.length){geometry.dispose();return}
    const m=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({color:0xffffff,roughness:.92,vertexColors:!!geometry.attributes.color}),rows.length);m.name=name;
    rows.forEach((r,i)=>{apply(r,o);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,new T.Color(r.color??r.shade));});
    m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;m.computeBoundingSphere();group.add(m);
  }
  const barkGeo=new T.CylinderGeometry(.54,1,1,12,4);const bp=barkGeo.attributes.position;
  const barkColors=new Float32Array(bp.count*3);
  for(let i=0;i<bp.count;i++){
    const x=bp.getX(i),y=bp.getY(i),z=bp.getZ(i),a=Math.atan2(z,x);
    const ridge=1+.10*Math.cos(a*5)+.045*Math.sin(a*9+y*13);
    bp.setXYZ(i,x*ridge,y,z*ridge);
    const shade=.82+.12*Math.sin(a*7+y*9)+.05*Math.cos(a*11-y*7);
    const moss=(1-Math.max(0,Math.min(1,(y+.5)*2)))*Math.max(0,Math.sin(a*3+.4));
    barkColors.set([shade*(1-.12*moss),shade*(1+.11*moss),shade*(1-.23*moss)],i*3);
  }
  bp.needsUpdate=true;barkGeo.setAttribute('color',new T.BufferAttribute(barkColors,3));barkGeo.computeVertexNormals();
  batch('Yoshino trunks and branches',barkGeo,wood,(r,o)=>{o.position.copy(r.position);o.quaternion.copy(r.rotation);o.scale.set(...r.scale)});
  const blossomGeo=quadCrownGeometry(T);
  const normal=new T.Vector3();
  const apply=(r,o)=>{
    o.position.set(...r.p);
    if(r.normal){o.quaternion.setFromUnitVectors(up,normal.set(...r.normal));o.rotateY(r.a)}
    else o.rotation.set(0,r.a,0);
    o.scale.set(...r.s);
  };
  batch('Yoshino seasonal crowns',blossomGeo,crown,apply);
  // A notched oval silhouette, flat against the DEM instead of a floating box.
  const petal=new T.Shape();
  petal.moveTo(0,-.5);
  petal.bezierCurveTo(-.52,-.35,-.62,.22,-.32,.46);
  petal.quadraticCurveTo(-.12,.60,0,.36);
  petal.quadraticCurveTo(.12,.60,.32,.46);
  petal.bezierCurveTo(.62,.22,.52,-.35,0,-.5);
  const petalGeo=new T.ShapeGeometry(petal,4);petalGeo.rotateX(-Math.PI/2);
  batch('Fallen cherry petals',petalGeo,petals,apply);
  return group;
}

// Integration owner: replace matched generic trees before shared landcover is built.
// Keep world immutable, collision logic untouched, and skip replacement without the DEM.
export function replaceQuadTrees(T,scene,world,{heightAt,blocked,season}={}){
 const group=createQuadDistrict(T,world,{heightAt,blocked,season});
 if(!group.userData.treeCount)return {world,group};
 const cells=new Set(group.userData.sites.map(([x,z])=>Math.round(x/4)+','+Math.round(z/4)));
 const covered=p=>Array.isArray(p)&&cells.has(Math.round(p[0]/4)+','+Math.round(p[1]/4));
 // Existing landcover expands mapped rows at 8m intervals. Filter only samples in
 // replaced cells, not whole rows, preserving every other generic tree.
 const trees=(world.trees||[]).filter(t=>!covered(t.point));
 const rowPoints=[];
 for(const row of world.treeRows||[]){const p=row.points||[];for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],n=Math.floor(Math.hypot(b[0]-a[0],b[1]-a[1])/8);for(let k=0;k<=n;k++){const t=k/Math.max(1,n),point=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];if(!covered(point))rowPoints.push({point,tags:row.tags||{}})}}}
 scene.add(group);
 return {world:{...world,trees:[...trees,...rowPoints],treeRows:[]},group};
}
