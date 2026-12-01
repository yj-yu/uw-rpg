// SDOT point inventory + shared Seattle road/terrain contracts. No surveyed yaw claimed.
export function planRacks(world, inventory, {wet=()=>false}={}){
 const sites=[],rejected={invalid:0,offAve:0,clearance:0,duplicate:0};
 if(!Array.isArray(world?.origin)||!Array.isArray(inventory?.features))return {sites,rejected};
 const [lon,lat]=world.origin,scale=111320*Math.cos(lat*Math.PI/180);
 const widths={motorway:14,trunk:12,primary:11,secondary:9,tertiary:7,residential:6,unclassified:6,living_street:5,service:4.2,footway:2.1,pedestrian:4,path:1.4,cycleway:2.8,track:3,steps:1.8};
 const motor=/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service)$/;
 const segments=[];
 for(const r of world.roads||[]){
  const t=r.tags||{},k=String(t.highway||'').replace(/_link$/,'');
  if(!Object.hasOwn(widths,k)||(t.bridge&&t.bridge!=='no')||(t.tunnel&&t.tunnel!=='no')||Number(t.layer||0)!==0)continue;
  const w=parseFloat(t.width),width=Number.isFinite(w)&&w>0&&w<50?w:widths[k];
  for(let i=1;i<(r.points||[]).length;i++){
   const [x,z]=r.points[i-1],dx=r.points[i][0]-x,dz=r.points[i][1]-z,l=Math.hypot(dx,dz);
   if(l>.2)segments.push({x,z,ux:dx/l,uz:dz/l,l,width,motor:motor.test(k),ave:/^University Way (NE|Northeast)$/i.test(t.name||''),id:r.id});
  }
 }
 function distance(x,z,s){const u=Math.max(0,Math.min(s.l,(x-s.x)*s.ux+(z-s.z)*s.uz));return Math.hypot(x-s.x-u*s.ux,z-s.z-u*s.uz);}
 const buildings=(world.buildings||[]).map(b=>b.points||[]).filter(p=>p.length>=3).map(p=>({p,minX:Math.min(...p.map(q=>q[0])),maxX:Math.max(...p.map(q=>q[0])),minZ:Math.min(...p.map(q=>q[1])),maxZ:Math.max(...p.map(q=>q[1]))}));
 function inBuilding(x,z){return buildings.some(b=>{
  if(x<b.minX-.3||x>b.maxX+.3||z<b.minZ-.3||z>b.maxZ+.3)return false;
  let inside=false;const p=b.p;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
   const a=p[i],q=p[j],dx=q[0]-a[0],dz=q[1]-a[1],l=Math.hypot(dx,dz);
   if(l>.01&&distance(x,z,{x:a[0],z:a[1],ux:dx/l,uz:dz/l,l})<.3)return true;
   if((a[1]>z)!==(q[1]>z)&&x<(q[0]-a[0])*(z-a[1])/(q[1]-a[1])+a[0])inside=!inside;
  }return inside;
 });}
 const seen=new Set();
 for(const f of inventory.features){
  const a=f.properties||{},id=String(a.UNITID||a.OBJECTID||''),p=f.geometry?.coordinates;
  if(!id||a.CURRENT_STATUS!=='INSVC'||f.geometry?.type!=='Point'||!Array.isArray(p)||p.length<2||!p.slice(0,2).every(Number.isFinite)){rejected.invalid++;continue;}
  if(seen.has(id)){rejected.duplicate++;continue;}seen.add(id);
  const x=(p[0]-lon)*scale,z=(lat-p[1])*110574;
  const local=segments.filter(s=>distance(x,z,s)<=25);
  const near=local.filter(s=>s.ave&&s.motor).sort((a,b)=>distance(x,z,a)-distance(x,z,b))[0];
  if(!near||distance(x,z,near)>18){rejected.offAve++;continue;}
  const cap=Number(a.RACK_CAPACITY),known=Number.isFinite(cap)&&cap>0?cap:null;
  // Pinned SNU rack is five hoops (3.7m wide). Do not substitute it for a two-space rack.
  const model=known!==null&&known>=8&&known<=12?'snu-five-hoop':'single-hoop';
  const halfLength=model==='snu-five-hoop'?1.85:.45,halfDepth=model==='snu-five-hoop'?.344:.07;
  // Local +X lies along the road; this is an inferred orientation, not surveyed.
  const yaw=Math.atan2(-near.uz,near.ux),points=[];
  for(const u of [-halfLength,0,halfLength])for(const v of [-halfDepth,0,halfDepth])points.push([x+near.ux*u-near.uz*v,z+near.uz*u+near.ux*v]);
  if(points.some(([px,pz])=>wet(px,pz)||inBuilding(px,pz)||local.some(s=>distance(px,pz,s)<s.width/2+.18))){rejected.clearance++;continue;}
  if(sites.some(s=>Math.hypot(s.x-x,s.z-z)<s.halfLength+halfLength+.25)){rejected.duplicate++;continue;}
  sites.push({id,x,z,yaw,model,capacity:known,modelType:a.MODEL_TYPE||null,roadId:near.id,halfLength,halfDepth,placement:'inventory point; inferred road-parallel orientation'});
 }
 return {sites,rejected};
}
// Fit a local support plane over the actual rack footprint using the shared DEM.
// The inventory point is never moved. The rigid rack follows the local grade;
// non-planar ground remains an approximation.
export function rackGrounding(s,height){
 const c=Math.cos(s.yaw),q=Math.sin(s.yaw),a=s.halfLength,b=s.halfDepth;
 if(!(a>0&&b>0))return null;
 const y=height(s.x,s.z);
 const sample=(u,v)=>height(s.x+c*u+q*v,s.z-q*u+c*v);
 const left=sample(-a,0),right=sample(a,0),back=sample(0,-b),front=sample(0,b);
 if(![y,left,right,back,front].every(Number.isFinite))return null;
 return {y,along:(right-left)/(2*a),across:(front-back)/(2*b)};
}
// Base plates and short sleeves bridge the small gap between a rigid hoop
// and the actual DEM at each foot. No change to the inventory origin or yaw.
// Foot coordinates are the transformed tube endpoints, not a second estimate.
export function rackFootSupport(x,y,z,height){
 const ground=height(x,z);
 if(![x,y,z,ground].every(Number.isFinite))return null;
 const plateY=ground+.012,top=Math.max(ground+.024,y+.018);
 return {x,z,ground,plateY,top,sleeveY:(ground+top)/2,sleeveHeight:top-ground};
}
export function paintRacks(T,scene,plan,height,asset=null){
 const group=new T.Group();group.name='The Ave SDOT bicycle racks';
 const valid=plan.sites.map(s=>{const g=rackGrounding(s,height);return g?{...s,...g}:null;}).filter(Boolean);
 const single=valid.filter(s=>s.model==='single-hoop'),multi=valid.filter(s=>s.model==='snu-five-hoop');
 const dummy=new T.Object3D(),m=new T.Matrix4(),basis=new T.Matrix4();
 const tangent=new T.Vector3(),normal=new T.Vector3(),cross=new T.Vector3();
 const feet=[],foot=new T.Vector3();
 function batch(name,geometry,material,rows,offset=0,sourceMatrix=null){
  if(!rows.length)return;
  const mesh=new T.InstancedMesh(geometry,material,rows.length);mesh.name=name;
  rows.forEach((s,i)=>{dummy.position.set(s.x,s.y+offset,s.z);const c=Math.cos(s.yaw),q=Math.sin(s.yaw);
   tangent.set(c,s.along,-q).normalize();
   normal.set(-c*s.along-q*s.across,1,q*s.along-c*s.across).normalize();
   cross.crossVectors(tangent,normal).normalize();
   basis.makeBasis(tangent,normal,cross);dummy.quaternion.setFromRotationMatrix(basis);dummy.updateMatrix();if(sourceMatrix){m.multiplyMatrices(dummy.matrix,sourceMatrix);mesh.setMatrixAt(i,m);}else mesh.setMatrixAt(i,dummy.matrix);
   if(name==='Original single hoop')for(const u of [-.4,.4]){
    foot.set(u,0,0).applyMatrix4(dummy.matrix);
    const support=rackFootSupport(foot.x,foot.y,foot.z,height);
    if(support)feet.push({...support,yaw:s.yaw});
   }
  });
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);
 }
 // A single inverted-U loop is an original generic approximation; exact model unknown.
 const steel=new T.MeshStandardMaterial({color:0x687176,metalness:.7,roughness:.42});
 const curve=new T.CatmullRomCurve3([new T.Vector3(-.4,0,0),new T.Vector3(-.4,.58,0),new T.Vector3(-.3,.77,0),new T.Vector3(0,.82,0),new T.Vector3(.3,.77,0),new T.Vector3(.4,.58,0),new T.Vector3(.4,0,0)],false,'centripetal');
 batch('Original single hoop',new T.TubeGeometry(curve,24,.035,8,false),steel,single,.02);
 // Illustrative steel surface mounts; their exact finish/fasteners are not surveyed.
 // Keep their radius within the planner's reserved single-hoop footprint.
 if(feet.length){
  const plate=new T.InstancedMesh(new T.CylinderGeometry(.065,.065,.024,10),steel,feet.length);
  plate.name='Single hoop ground plates';
  const sleeve=new T.InstancedMesh(new T.CylinderGeometry(.042,.042,1,10),steel,feet.length);
  sleeve.name='Single hoop ground sleeves';
  const o=new T.Object3D();
  feet.forEach((f,i)=>{
   o.position.set(f.x,f.plateY,f.z);o.scale.set(1,1,1);o.updateMatrix();plate.setMatrixAt(i,o.matrix);
   o.position.y=f.sleeveY;o.scale.y=f.sleeveHeight;o.updateMatrix();sleeve.setMatrixAt(i,o.matrix);
  });
  for(const mesh of [plate,sleeve]){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);}
 }

 let imported=0;
 if(asset&&multi.length){
  asset.updateMatrixWorld(true);
  asset.traverse(src=>{if(src.isMesh&&src.geometry?.attributes?.position?.count){batch('SNU CC0 five-hoop rack',src.geometry,src.material,multi,.02,src.matrixWorld);imported++;}});
 }
 group.userData={count:single.length+(imported?multi.length:0),single:single.length,snu:imported?multi.length:0,missingSnu:imported?0:multi.length,invalidGround:plan.sites.length-valid.length,groundPlates:feet.length,rejected:plan.rejected};
 scene.add(group);return group;
}
