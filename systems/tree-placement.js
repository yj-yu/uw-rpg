// UW adapter for the existing KAIST-derived tree geometry and row sampler.
// No coordinates or species are inferred from upstream campus data.
export function treeKind(tags={}){
  const species=[tags.species,tags.genus,tags['taxon:species'],tags['species:en']].filter(Boolean).join(' ').toLowerCase();
  if(/\b(cherry|prunus)\b/.test(species))return 'cherry';
  if(tags.leaf_type==='needleleaved'||/\b(fir|pine|cedar|spruce|hemlock|conifer|abies|pinus|picea|tsuga|thuja|pseudotsuga|sequoia|chamaecyparis)\b/.test(species))return 'evergreen';
  return 'deciduous';
}

export function selectTreeLocations(trees,rows,blocked,walkLine){
  const cellSize=4, grid=new Map(), ids=new Set(), locations=[];
  const key=(x,z)=>Math.floor(x/cellSize)+','+Math.floor(z/cellSize);
  // Match the existing KAIST-derived walkLine guard in landcover.js: inspect
  // both coordinates directly. Sparse arrays bypass Array.every and otherwise
  // put undefined/NaN into the terrain sampler and instanced tree matrices.
  const valid=p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
  function near(x,z,r){
    for(let gx=Math.floor((x-r)/cellSize);gx<=Math.floor((x+r)/cellSize);gx++)
      for(let gz=Math.floor((z-r)/cellSize);gz<=Math.floor((z+r)/cellSize);gz++)
        if((grid.get(gx+','+gz)||[]).some(p=>Math.hypot(x-p[0],z-p[1])<r))return true;
    return false;
  }
  function insert(point,tags,rowSample,id){
    if(!valid(point))return;
    const [x,z]=point;
    if(blocked(x,z,.8)||near(x,z,rowSample?4:.05))return;
    const k=key(x,z);
    if(!grid.has(k))grid.set(k,[]);
    grid.get(k).push(point);
    locations.push({point,tags:tags||{},rowSample,id});
  }
  // Exact OSM nodes take priority: nearby but distinct surveyed positions are not
  // collapsed into the previous four-metre rounding bucket.
  for(const t of (Array.isArray(trees)?trees:[])){
    if(!t||!valid(t.point))continue;
    if(t.id!=null){if(ids.has(t.id))continue;ids.add(t.id);}
    insert(t.point,t.tags,false,t.id);
  }
  // Row samples are estimates and yield to exact nodes and earlier samples.
  for(const r of (Array.isArray(rows)?rows:[]))if(r)walkLine(r.points,8,(x,z)=>insert([x,z],r.tags,true,r.id));
  return locations;
}
