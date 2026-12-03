// Maintainer-authorized SNU render.js blob 42a3da0e77727df1e62d1993ad7aacd905754a99, lines 324–347.
// Donor dot texture, particle initialization, drift, recycling and wrap retained.
// UW adapter: fixed low/mid budget, injected camera/DEM, capped frame delta and explicit visual preset; no live weather or accumulation.
export function createSeattleSnow(T,scene,{mobile=false,random=Math.random,canvasFactory=()=>document.createElement("canvas")}={}){
 const n=mobile?700:1500,pos=new Float32Array(n*3),ph=new Float32Array(n);
 const c=canvasFactory();c.width=c.height=32;const g=c.getContext("2d");const r=g.createRadialGradient(16,16,0,16,16,16);r.addColorStop(0,"rgba(255,255,255,1)");r.addColorStop(.5,"rgba(255,255,255,0.7)");r.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=r;g.fillRect(0,0,32,32);
 for(let i=0;i<n;i++){pos[i*3]=(random()-.5)*80;pos[i*3+1]=random()*34-4;pos[i*3+2]=(random()-.5)*80;ph[i]=random()*6.28;}
 const geometry=new T.BufferGeometry();geometry.setAttribute("position",new T.BufferAttribute(pos,3));
 const mesh=new T.Points(geometry,new T.PointsMaterial({color:0xffffff,size:.22,map:new T.CanvasTexture(c),transparent:true,depthWrite:false,opacity:0}));mesh.frustumCulled=false;mesh.visible=false;mesh.name="SNU Seattle snow";scene.add(mesh);
 let t=0;
 function update(dt,k,camPos,hAt,wx=0,wz=0){
  k=Number.isFinite(k)?Math.max(0,Math.min(1,k)):0;mesh.visible=k>.03;if(!mesh.visible)return;
  mesh.material.opacity=Math.min(1,k*1.2);dt=Number.isFinite(dt)?Math.max(0,Math.min(.05,dt)):0;
  if(dt>0){t+=dt;const a=mesh.geometry.attributes.position,arr=a.array;
   for(let i=0,j=0;j<n;i+=3,j++){arr[i+1]-=dt*(1.1+.5*Math.sin(ph[j]));arr[i]+=dt*(Math.sin(t*.9+ph[j])*.6+wx*.8);arr[i+2]+=dt*(Math.cos(t*.7+ph[j])*.5+wz*.8);
    if(arr[i+1]<-4){arr[i+1]=28+random()*3;arr[i]=(random()-.5)*80;arr[i+2]=(random()-.5)*80;}
    if(arr[i]>40)arr[i]-=80;else if(arr[i]<-40)arr[i]+=80;if(arr[i+2]>40)arr[i+2]-=80;else if(arr[i+2]<-40)arr[i+2]+=80;
   }a.needsUpdate=true;
  }
  const floor=hAt(camPos.x,camPos.z);mesh.position.set(camPos.x,Math.max(Number.isFinite(floor)?floor:0,camPos.y-12),camPos.z);
 }
 return {mesh,update};
}
