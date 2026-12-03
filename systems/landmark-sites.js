// Supplement the way-only OSM import with verified landmark relations.
export function addLandmarkSites(world, sites) {
 const [longitude,latitude]=world.origin;
 const scale=111320*Math.cos(latitude*Math.PI/180);
 const point=([lon,lat])=>[(lon-longitude)*scale,(latitude-lat)*110574];
 const ids=new Set(world.buildings.map(building=>String(building.id)));
 const relations=[];
 for(const site of sites.buildings){
  if(ids.has(String(site.id)))continue;
  const [outer,...inner]=site.rings;
  relations.push({id:site.id,tags:site.tags,points:outer.map(point),holes:inner.map(ring=>ring.map(point))});
  ids.add(String(site.id));
 }
 return {...world,buildings:[...world.buildings,...relations]};
}

export function insideRing(x,z,ring){
 let hit=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[i],b=ring[j];
  if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;
 }
 return hit;
}

export function insideBuilding(x,z,outer,holes=[]){
 return insideRing(x,z,outer)&&!holes.some(ring=>insideRing(x,z,ring));
}

export function footprintShape(T,outer,holes=[]){
 const path=(ring,shape)=>{
  ring.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));
  shape.closePath();
  return shape;
 };
 const shape=path(outer,new T.Shape());
 for(const ring of holes)shape.holes.push(path(ring,new T.Path()));
 return shape;
}
