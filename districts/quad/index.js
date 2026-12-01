// Quad-only scenery. Real UW OSM hall footprints determine the layout.
// No surveyed individual tree coordinates or live bloom condition are asserted.
// Count and campus layout: https://www.washington.edu/cherryblossoms/behind-the-blossoms/
// https://www.washington.edu/cherryblossoms/campus-map-of-cherry-trees/
// Reference implementations reviewed: KAIST campus-planting.js @ ba5a1bd93c4a059b4e1b3095538da167f47fe014
// and SNU zone-assets.js @ 72ebb5d4d7104e2900860d3f5fe7193cd121c8f2.
// Source reuse terms were not explicit in either repository; original compatible geometry
// uses their shared instanced vegetation approach without copying campus-specific source/data.
// Integration: scene.add(createQuadDistrict(THREE, world, {heightAt, blocked, season}));
// Only call in mapped mode, after building/road collision is available.
export function quadTreeSites(world,{blocked=()=>false}={}){
  const names=['Savery Hall','Raitt Hall','Smith Hall','Miller Hall'];
  const halls=names.map(name=>world.buildings?.find(b=>b.points?.length>=3&&[b.tags?.name,b.tags?.['name:en']].includes(name)));
  if(halls.some(b=>!b))return [];
  const center=b=>{const p=b.points.slice();if(p.length>3&&p[0][0]===p.at(-1)[0]&&p[0][1]===p.at(-1)[1])p.pop();return p.reduce((v,q)=>[v[0]+q[0]/p.length,v[1]+q[1]/p.length],[0,0])};
  const midpoint=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const c=halls.map(center),sw=midpoint(c[0],c[2]),ne=midpoint(c[1],c[3]),length=Math.hypot(ne[0]-sw[0],ne[1]-sw[1]);
  if(length<15)return [];
  const origin=midpoint(sw,ne),u=[(ne[0]-sw[0])/length,(ne[1]-sw[1])/length];
  let v=[-u[1],u[0]];if((c[2][0]-c[0][0])*v[0]+(c[2][1]-c[0][1])*v[1]<0)v=v.map(x=>-x);
  const proj=(p,axis)=>(p[0]-origin[0])*axis[0]+(p[1]-origin[1])*axis[1];
  const nw=halls.slice(0,2).flatMap(b=>b.points),se=halls.slice(2).flatMap(b=>b.points);
  const low=Math.max(Math.min(...nw.map(p=>proj(p,u))),Math.min(...se.map(p=>proj(p,u))));
  const high=Math.min(Math.max(...nw.map(p=>proj(p,u))),Math.max(...se.map(p=>proj(p,u))));
  const left=Math.max(...nw.map(p=>proj(p,v)))+3.8,right=Math.min(...se.map(p=>proj(p,v)))-3.8;
  if(![low,high,left,right].every(Number.isFinite)||high-low<35||right-left<12||high-low>240||right-left>100)return [];
  const toXZ=(a,b)=>[origin[0]+a*u[0]+b*v[0],origin[1]+a*u[1]+b*v[1]];
  const dist=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],d=dx*dx+dz*dz,t=d?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/d)):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)};
  const inside=(p,ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit}return hit};
  const radius=Math.hypot(high-low,right-left)/2+35,near=p=>Math.hypot(p[0]-origin[0],p[1]-origin[1])<radius;
  const buildings=(world.buildings||[]).map(b=>b.points||[]).filter(p=>p.length>=3&&p.some(near));
  const widths={footway:2.2,path:1.8,pedestrian:4,steps:3,cycleway:3,service:4,residential:6,primary:11,secondary:9,tertiary:7};
  const paths=[];
  for(const r of world.roads||[]){if(r.tags?.tunnel==='yes'||r.tags?.bridge==='yes')continue;const w=parseFloat(r.tags?.width)||widths[r.tags?.highway]||4;for(let i=1;i<(r.points?.length||0);i++){const a=r.points[i-1],b=r.points[i];if(dist(origin,a,b)<radius)paths.push([a,b,Math.min(20,Math.max(1,w))/2+0.85]);}}
  const sites=[];
  const allowed=p=>!blocked(p[0],p[1],1.4)&&!buildings.some(r=>inside(p,r)||r.some((a,i)=>dist(p,a,r[(i+1)%r.length])<2.3))&&!paths.some(([a,b,clearance])=>dist(p,a,b)<clearance)&&!sites.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<4.2);
  function place(a,b){
    const offsets=[0,-1,1,-2,2,-3,3,-4,4,-5,5];
    let best=null,score=Infinity;
    for(const da of offsets)for(const db of offsets){const aa=a+da,bb=b+db,d=da*da+db*db;if(d>=score||aa<low+2||aa>high-2||bb<left||bb>right)continue;const p=toXZ(aa,bb);if(allowed(p)){best=p;score=d}}
    if(best)sites.push(best);
  }
  // UW documents 29 Yoshino trees; perimeter rows and the southwest end are illustrative,
  // not individual surveyed tree locations. Keep the central crossing and entrances clear.
  const span=high-low;
  for(const b of [left+Math.min(2,(right-left)/8),right-Math.min(2,(right-left)/8)])
    for(let i=0;i<12;i++)place(low+span*(0.12+0.84*i/11),b);
  for(let i=0;i<5;i++)place(low+span*.045,left+(right-left)*(i+1)/6);
  return sites;
}

export function createQuadDistrict(T,world,{heightAt=()=>0,blocked=()=>false,season='spring'}={}){
  const sites=quadTreeSites(world,{blocked});
  const group=new T.Group();group.name='UW Quad Yoshino grove';group.userData={treeCount:sites.length,placement:'Approximate perimeter layout based on mapped UW halls',season};
  if(!sites.length)return group;
  const seedRand=(seed)=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const rnd=seedRand(2901962),wood=[],crown=[],petals=[];
  const up=new T.Vector3(0,1,0),o=new T.Object3D();
  const colors={spring:[0xffe2e9,0xf5c2d0,0xfff0f0,0xe9b2c7],summer:[0x587e3e,0x76954b,0x426b37],autumn:[0xcf8848,0xb75236,0xf2ad59],winter:[]};
  const hues=colors[season]||colors.spring;
  function branch(a,b,r,shade){const start=new T.Vector3(...a),end=new T.Vector3(...b),axis=end.clone().sub(start);wood.push({position:start.clone().lerp(end,.5),rotation:new T.Quaternion().setFromUnitVectors(up,axis.clone().normalize()),scale:[r,axis.length(),r],shade})}
  for(const [x,z] of sites){
    const y=heightAt(x,z);if(!Number.isFinite(y))continue;
    const h=5.9+rnd()*2.2,spin=rnd()*Math.PI*2,leanX=(rnd()-.5)*.7,leanZ=(rnd()-.5)*.7;
    const fork=[x+leanX,y+2.1,z+leanZ];branch([x,y-.03,z],fork,.35+rnd()*.12,0x645045);
    for(let i=0;i<5;i++){
      const a=spin+i*2*Math.PI/5+(rnd()-.5)*.4,reach=2.0+rnd()*1.1;
      const joint=[x+Math.cos(a)*reach*.5,y+h*.64,z+Math.sin(a)*reach*.5],tip=[x+Math.cos(a)*reach,y+h*(.78+rnd()*.12),z+Math.sin(a)*reach];
      branch(fork,joint,.16+rnd()*.05,0x6b5549);branch(joint,tip,.08+rnd()*.035,0x796253);
      for(let k=0;k<2;k++){
        const angle=a+(k===0?-.7:.7),end=[tip[0]+Math.cos(angle)*.85,tip[1]+.55+rnd()*.55,tip[2]+Math.sin(angle)*.85];
        branch(tip,end,.04,0x806a5e);
        if(hues.length)crown.push({p:end,s:[1.25+rnd()*.8,1.0+rnd()*.5,1.25+rnd()*.8],a:rnd()*6.28,color:hues[Math.floor(rnd()*hues.length)]});
      }
    }
    if(hues.length)crown.push({p:[x+leanX,y+h,z+leanZ],s:[2.05,1.45,1.9],a:spin,color:hues[0]});
    if(season==='spring')for(let i=0;i<20;i++){const a=rnd()*6.28,r=1+rnd()*3.1,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r,py=heightAt(px,pz);if(Number.isFinite(py))petals.push({p:[px,py+.028,pz],s:[.06+rnd()*.07,.012,.04+rnd()*.035],a:rnd()*6.28,color:hues[i%hues.length]})}
  }
  function batch(name,geometry,rows,apply){
    if(!rows.length){geometry.dispose();return}
    const m=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({color:0xffffff,roughness:.92}),rows.length);m.name=name;
    rows.forEach((r,i)=>{apply(r,o);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,new T.Color(r.color??r.shade));});
    m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;m.computeBoundingSphere();group.add(m);
  }
  batch('Yoshino trunks and branches',new T.CylinderGeometry(.54,1,1,7),wood,(r,o)=>{o.position.copy(r.position);o.quaternion.copy(r.rotation);o.scale.set(...r.scale)});
  const blossomGeo=new T.IcosahedronGeometry(1,1),p=blossomGeo.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=1+.13*Math.sin(x*17+y*9)*Math.cos(z*13-y*7);p.setXYZ(i,x*r,y*r,z*r)}p.needsUpdate=true;blossomGeo.computeVertexNormals();
  const apply=(r,o)=>{o.position.set(...r.p);o.rotation.set(0,r.a,0);o.scale.set(...r.s)};
  batch('Yoshino seasonal crowns',blossomGeo,crown,apply);
  batch('Fallen cherry petals',new T.BoxGeometry(1,1,1),petals,apply);
  return group;
}
