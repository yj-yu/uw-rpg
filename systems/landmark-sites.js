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

export function allenLibraryPassage(roads){
 const way=roads.find(road=>String(road.id)==='476746218'&&road.tags?.covered==='yes');
 if(!way?.points?.length)return null;
 const [ax,az]=way.points[0], [bx,bz]=way.points.at(-1);
 const length=Math.hypot(bx-ax,bz-az);
 if(length<5||length>15)return null;
 const dx=(bx-ax)/length,dz=(bz-az)/length;
 // The opening uses the mapped walk's axis and extends beyond both portal faces.
 const point=(along,across)=>[ax+dx*along-dz*across,az+dz*along+dx*across];
 return [point(-1.5,-1.9),point(length+1.5,-1.9),point(length+1.5,1.9),point(-1.5,1.9)];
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
