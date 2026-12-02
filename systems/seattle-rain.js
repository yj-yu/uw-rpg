// Maintainer-authorized port of SNU index.html rain initialization and step, blob f95392d739679ee8c4a74c1bc316aef034731be2, lines 1606–1611.
// Donor particle geometry and motion retained; adapters inject Three.js, camera, terrain and frame delta.
// A visual weather preset, not live observations or indoor precipitation physics.
export function createSeattleRain(T,scene,{mobile=false,random=Math.random}={}){
  const n=mobile?700:1600,pos=new Float32Array(n*2*3);
  for(let i=0;i<n;i++){const x=(random()-.5)*90,y=random()*30-4,z=(random()-.5)*90;pos.set([x,y,z,x+0.15,y+1.1,z],i*6);}
  const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(pos,3));
  const m=new T.LineSegments(g,new T.LineBasicMaterial({color:"#c9d6e2",transparent:true,opacity:0,depthWrite:false}));
  m.frustumCulled=false;m.visible=false;m.name="SNU Seattle rain";scene.add(m);
  function update(dt,k,camPos,hAt){
    k=Number.isFinite(k)?Math.max(0,Math.min(1,k)):0;
    m.visible=k>0.05;if(!m.visible)return;
    m.material.opacity=0.6*k;const a=m.geometry.attributes.position;
    dt=Number.isFinite(dt)?Math.max(0,Math.min(0.05,dt)):0;
    if(dt>0){for(let i=0;i<a.count;i+=2){let y=a.getY(i)-38*dt;if(y<-4){y=26+random()*4;const x=(random()-.5)*90,z=(random()-.5)*90;a.setX(i,x);a.setZ(i,z);a.setX(i+1,x+0.15);a.setZ(i+1,z);}a.setY(i,y);a.setY(i+1,y+1.1);}a.needsUpdate=true;}
    // Keep the donor ground anchor, but also cover high review cameras on tall buildings.
    const floor=hAt(camPos.x,camPos.z);
    m.position.set(camPos.x,Math.max(Number.isFinite(floor)?floor:0,camPos.y-12),camPos.z);
  }
  return {mesh:m,update};
}
