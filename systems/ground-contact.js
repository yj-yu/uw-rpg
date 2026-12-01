// UW ground collision geometry. Upstream: yj-yu/kaist-rpg vehicles.js blob
// 99dafefe20460c7aabde114fa58ea81396c28a6f, local/contains/intersects/clearGround;
// player.js blob e07b1a9a43441627b059b17a7b9cebdbd43bf92d, axis sliding.
// Direct reuse authorized by maintainer. Ground-only UW adapter: no flight, saves,
// endpoints or KAIST geography. Rectangle vs OSM polygon and sweep are UW additions.
function local(x,z,yaw,side,along) {
  return {x:x+Math.cos(yaw)*side+Math.sin(yaw)*along,z:z-Math.sin(yaw)*side+Math.cos(yaw)*along};
}

function contains(v,x,z,padding=0) {
  const dx=x-v.x, dz=z-v.z, w=v.spec.width/2+padding, l=v.spec.length/2+padding;
  if (dx*dx+dz*dz>w*w+l*l) return false;
  const sin=Math.sin(v.yaw), cos=Math.cos(v.yaw);
  return Math.abs(dx*cos-dz*sin) < w && Math.abs(dx*sin+dz*cos) < l;
}

function intersects(v,x,z,yaw,other,padding=.10) {
  const dx=other.x-x, dz=other.z-z;
  const range=(v.spec.width+v.spec.length+other.spec.width+other.spec.length)/2+4*padding;
  if (dx*dx+dz*dz>range*range) return false;
  const relative=yaw-other.yaw, c=Math.abs(Math.cos(relative)), s=Math.abs(Math.sin(relative));
  const aw=v.spec.width/2+padding, al=v.spec.length/2+padding, bw=other.spec.width/2+padding, bl=other.spec.length/2+padding;
  const side = angle => Math.abs(dx*Math.cos(angle)-dz*Math.sin(angle));
  const along = angle => Math.abs(dx*Math.sin(angle)+dz*Math.cos(angle));
  return side(yaw)<aw+bw*c+bl*s && along(yaw)<al+bw*s+bl*c &&
    side(other.yaw)<bw+aw*c+al*s && along(other.yaw)<bl+aw*s+al*c;
}

function pose(mesh) {
  return {x:mesh.position.x,z:mesh.position.z,yaw:mesh.rotation.y,spec:mesh.userData.spec};
}

function corners(v) {
  const w=v.spec.width/2,l=v.spec.length/2;
  return [[-w,-l],[w,-l],[w,l],[-w,l]].map(([s,a])=>{const p=local(v.x,v.z,v.yaw,s,a);return [p.x,p.z]});
}

function inRing(p,ring) {
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;
  }
  return hit;
}

function segmentsTouch(a,b,c,d) {
  const eps=1e-8;
  const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
  const on=(p,q,r)=>Math.abs(cross(p,q,r))<=eps&&r[0]>=Math.min(p[0],q[0])-eps&&r[0]<=Math.max(p[0],q[0])+eps&&r[1]>=Math.min(p[1],q[1])-eps&&r[1]<=Math.max(p[1],q[1])+eps;
  const x=cross(a,b,c),y=cross(a,b,d),u=cross(c,d,a),v=cross(c,d,b);
  return (x*y<0&&u*v<0)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
}

function footprintTouches(v,obstacle) {
  const rect=corners(v),ring=obstacle.ring;
  if(!ring?.length)return false;
  const xs=rect.map(p=>p[0]),zs=rect.map(p=>p[1]);
  if(Math.max(...xs)<obstacle.minX||Math.min(...xs)>obstacle.maxX||Math.max(...zs)<obstacle.minZ||Math.min(...zs)>obstacle.maxZ)return false;
  if(rect.some(p=>inRing(p,ring))||ring.some(p=>inRing(p,rect)))return true;
  for(let i=0;i<4;i++)for(let j=0;j<ring.length;j++)if(segmentsTouch(rect[i],rect[(i+1)%4],ring[j],ring[(j+1)%ring.length]))return true;
  return false;
}

function vehicleClear(v,groundBlocked,obstacles,fleet) {
  const radius=Math.hypot(v.spec.width,v.spec.length)/2;
  if(obstacles.some(b=>v.x+radius>=b.minX&&v.x-radius<=b.maxX&&v.z+radius>=b.minZ&&v.z-radius<=b.maxZ&&footprintTouches(v,b)))return false;
  const w=v.spec.width/2,l=v.spec.length/2;
  // Ground/shoreline samples are <= 0.5 m apart across the actual chassis.
  const nx=Math.max(1,Math.ceil(w*4)),nz=Math.max(1,Math.ceil(l*4));
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const p=local(v.x,v.z,v.yaw,-w+2*w*i/nx,-l+2*l*j/nz);
    if(groundBlocked(p.x,p.z))return false;
  }
  return !fleet.some(o=>intersects(v,v.x,v.z,v.yaw,o));
}

function sweepPose(start,end,clear) {
  const dx=end.x-start.x,dz=end.z-start.z,dy=end.yaw-start.yaw;
  const radius=Math.hypot(start.spec.width,start.spec.length)/2;
  const n=Math.max(1,Math.ceil((Math.hypot(dx,dz)+Math.abs(dy)*radius)/.15));
  const at=t=>({...start,x:start.x+dx*t,z:start.z+dz*t,yaw:start.yaw+dy*t});
  let previous=start;
  for(let i=1;i<=n;i++){
    const p=at(i/n);
    if(!clear(p)){
      let lo=(i-1)/n,hi=i/n;
      for(let j=0;j<6;j++){const m=(lo+hi)/2;if(clear(at(m)))lo=m;else hi=m}
      return {pose:lo===0?start:at(lo),hit:true};
    }
    previous=p;
  }
  return {pose:previous,hit:false};
}

function slideFoot(x,z,dx,dz,blocked) {
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.15));
  for(let i=0;i<n;i++){
    const a=x+dx/n,b=z+dz/n;
    if(!blocked(a,b)){x=a;z=b}
    else if(a!==x&&!blocked(a,z))x=a;
    else if(b!==z&&!blocked(x,b))z=b;
  }
  return {x,z};
}

function exitPoints(v) {
  const gap=v.spec.width/2+.65;
  return [gap,-gap,gap+.8,-gap-.8].map(s=>local(v.x,v.z,v.yaw,s,0));
}
export {local,contains,intersects,pose,corners,footprintTouches,vehicleClear,sweepPose,slideFoot,exitPoints};
