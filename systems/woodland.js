// OSM wood/forest polygon visual approximation, not mapped tree coordinates.
export function woodlandProxyPoints(areas, roads, blocked, mapped) {
  // Visual representatives inside mapped woodland only; not an individual-tree survey.
  const step=12, cellSize=32, grid=new Map(), used=new Map(), points=[];
  const key=(x,z)=>Math.floor(x/cellSize)+','+Math.floor(z/cellSize);
  const add=(map,k,v)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(v)};
  const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
  for(const r of roads||[]){
    const t=r.tags||{},type=t.highway;
    if(!type||t.tunnel==='yes'||t.location==='underground')continue;
    // Conservative clearance estimates; OSM centerlines do not establish surveyed width.
    const half=/^(motorway|trunk|primary|secondary)$/.test(type)?8:/^(tertiary|residential|unclassified|service)$/.test(type)?5:2.5;
    const clearance=half+2;
    for(let i=1;i<(r.points||[]).length;i++){
      const a=r.points[i-1],b=r.points[i];if(!valid(a)||!valid(b))continue;
      for(let x=Math.floor((Math.min(a[0],b[0])-clearance)/cellSize);x<=Math.floor((Math.max(a[0],b[0])+clearance)/cellSize);x++)
        for(let z=Math.floor((Math.min(a[1],b[1])-clearance)/cellSize);z<=Math.floor((Math.max(a[1],b[1])+clearance)/cellSize);z++)
          add(grid,x+','+z,{a,b,clearance});
    }
  }
  function nearRoad(x,z){
    return (grid.get(key(x,z))||[]).some(({a,b,clearance})=>{
      const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
      const f=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;
      return Math.hypot(x-a[0]-f*dx,z-a[1]-f*dz)<clearance;
    });
  }
  function inside(x,z,ring){
    let inside=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const a=ring[i],b=ring[j];
      if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    }
    return inside;
  }
  function reserve(p){add(used,key(...p),p)}
  function occupied(x,z){
    for(const dx of [-cellSize,0,cellSize])for(const dz of [-cellSize,0,cellSize])
      if((used.get(key(x+dx,z+dz))||[]).some(p=>Math.hypot(x-p[0],z-p[1])<8))return true;
    return false;
  }
  for(const p of mapped||[])if(valid(p))reserve(p);
  const hash=(x,z)=>((Math.imul(x,73856093)^Math.imul(z,19349663))>>>0)/4294967296;
  for(const a of areas||[]){
    const t=a.tags||{},p=a.points||[];
    if(t.natural!=='wood'&&t.landuse!=='forest')continue;
    if(p.length<4||!p.every(valid)||p[0][0]!==p.at(-1)[0]||p[0][1]!==p.at(-1)[1])continue;
    const xs=p.map(q=>q[0]),zs=p.map(q=>q[1]);
    for(let gx=Math.ceil(Math.min(...xs)/step);gx<=Math.floor(Math.max(...xs)/step);gx++)
      for(let gz=Math.ceil(Math.min(...zs)/step);gz<=Math.floor(Math.max(...zs)/step);gz++){
        if(points.length>=1800)return points;
        const x=gx*step+(hash(gx,gz)-.5)*5,z=gz*step+(hash(gz,gx+19)-.5)*5;
        if(!inside(x,z,p)||blocked(x,z,1.5)||nearRoad(x,z)||occupied(x,z))continue;
        const kind=t.leaf_type==='needleleaved'?'evergreen':t.leaf_type==='broadleaved'?'deciduous':hash(gx+31,gz)<.42?'evergreen':'deciduous';
        const point=[x,z];points.push({point,kind,areaId:a.id});reserve(point);
      }
  }
  return points;
}
