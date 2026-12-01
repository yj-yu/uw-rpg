// KAIST RPG vehicles.js (blob 99dafefe20460c7aabde114fa58ea81396c28a6f): reuse cumulative-distance/binary interpolation from makeRoute. Maintainer-authorized source port; no donor coordinates, endpoints or saved records. Seattle routes use the existing OSM-derived world; no photo-derived dimensions claimed.
export function makePath(input) {
  const points=[];
  for(const p of input) {
    if(!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1])) return null;
    const last=points[points.length-1];
    if(!last||Math.hypot(p[0]-last[0],p[1]-last[1])>.05)points.push(p.slice(0,2));
  }
  if(points.length<2)return null;
  // KAIST vehicles.js makeRoute: cumulative distances and binary segment lookup.
  const distances = [0];
  for (let i = 1; i < points.length; i++) distances.push(distances[i-1] + Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
  const length = distances[distances.length-1];
  function at(offset) {
    // Open Seattle footways: clamp rather than wrap across an unmapped gap.
    const s = Math.max(0,Math.min(length,offset));
    let lo = 0, hi = distances.length-1;
    while (lo+1 < hi) {
      const mid = (lo+hi) >>> 1;
      if (distances[mid] <= s) lo = mid; else hi = mid;
    }
    const a = points[lo], b = points[hi], f = (s-distances[lo])/(distances[hi]-distances[lo]);
    return { x:a[0]+(b[0]-a[0])*f, z:a[1]+(b[1]-a[1])*f };
  }
  return {length,at};
}

export function pedestrianPaths(roads,spawn,blocked) {
  const paths=[], candidates=[];
  for(const road of roads||[]) {
    const t=road.tags||{};
    if(!['footway','pedestrian','path'].includes(t.highway)||t.foot==='no'||t.foot==='private'||t.access==='no'||t.access==='private'||(t.bridge&&t.bridge!=='no')||(t.tunnel&&t.tunnel!=='no')||t.indoor==='yes'||t.highway==='path'&&t.bicycle==='designated'&&t.foot!=='yes'&&t.foot!=='designated')continue;
    const points=road.points||[];
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      if(!a||!b||![a[0],a[1],b[0],b[1]].every(Number.isFinite))continue;
      const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
      if(l<.05)continue;
      // Cut long ways into short, bounded patrol intervals; no synthetic connector.
      const n=Math.ceil(l/45);
      for(let j=0;j<n;j++){
        const p=[a[0]+dx*j/n,a[1]+dz*j/n],q=[a[0]+dx*(j+1)/n,a[1]+dz*(j+1)/n];
        const d=Math.hypot((p[0]+q[0])/2-spawn[0],(p[1]+q[1])/2-spawn[1]);
        if(d<240)candidates.push({p,q,d,id:road.id});
      }
    }
  }
  candidates.sort((a,b)=>a.d-b.d);
  // Bound the expensive footprint/water checks; routes are verified against live collision.
  for(const {p,q,id} of candidates.slice(0,180)){
    if(paths.length>=20)break;
    const path=makePath([p,q]);if(!path||path.length<8)continue;
    const mid=path.at(path.length/2);
    if(paths.some(r=>Math.hypot(mid.x-r.mid.x,mid.z-r.mid.z)<12))continue;
    const steps=Math.ceil(path.length/.75);
    let clear=true;
    for(let k=0;k<=steps;k++){
      const v=path.at(path.length*k/steps);
      if(blocked(v.x,v.z,.35)){clear=false;break;}
    }
    if(clear)paths.push({...path,mid,id});
  }
  return paths;
}

export function createMappedPeople(scene,data,spawn,height,blocked,makeStudent) {
  const colors=[0x4b2e83,0x234f76,0xb34143,0x42494e,0xd2a24c];
  const people=pedestrianPaths(data.roads,spawn,blocked).map((route,i)=>{
    const obj=makeStudent(colors[i%colors.length]),d=route.length*(.25+.12*(i%5)),p=route.at(d);
    obj.position.set(p.x,height(p.x,p.z),p.z);obj.name="Mapped campus pedestrian";obj.userData.roadId=route.id;scene.add(obj);
    return {obj,route,d,dir:i%2?1:-1,phase:i,speed:1.1+(i%4)*.13};
  });
  function update(dt,target,active){
    if(!Number.isFinite(dt)||dt<=0)return;
    for(const p of people){
      const {obj,route}=p;
      const visible=Math.hypot(obj.position.x-target.x,obj.position.z-target.z)<230;
      obj.visible=visible;
      if(!visible)continue;
      const next=Math.max(0,Math.min(route.length,p.d+p.dir*p.speed*dt));
      const q=route.at(next);
      const stop=blocked(q.x,q.z,.35)||Math.hypot(q.x-target.x,q.z-target.z)<(active?3.5:1.25)||people.some(other=>other!==p&&Math.hypot(q.x-other.obj.position.x,q.z-other.obj.position.z)<.8);
      if(stop){obj.userData.animate?.(p.phase,0);continue;}
      const moved=Math.abs(next-p.d)>1e-6;
      if(moved){
        obj.rotation.y=Math.atan2(obj.position.x-q.x,obj.position.z-q.z);
        obj.position.set(q.x,height(q.x,q.z),q.z);
        p.phase+=dt*7;p.d=next;
      }
      if(next===0||next===route.length)p.dir*=-1;
      obj.userData.animate?.(p.phase,moved?.7:0);
    }
  }
  return {people,update};
}
