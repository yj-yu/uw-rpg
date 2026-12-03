import {drapeTriangles} from './landcover.js';
import {footprintShape,insideRing} from './landmark-sites.js';

const BASIN_ID=8097377;
const ROSE_BEDS=new Set([1491155051,1491155052,1491155053,1491155054,1491155055,1491155056]);

export function addDrumhellerLandscape(T,scene,data,height,ground){
 const basin=data.areas?.find(area=>Number(area.id)===BASIN_ID);
 if(!basin||basin.points.length<4)return null;
 const ring=basin.points.slice(0,-1);
 const cx=ring.reduce((sum,p)=>sum+p[0],0)/ring.length,cz=ring.reduce((sum,p)=>sum+p[1],0)/ring.length;
 const scale=factor=>ring.map(([x,z])=>[cx+(x-cx)*factor,cz+(z-cz)*factor]);
 const inner=scale(.978),walk=scale(1.085);
 let terrainHigh=Math.max(height(cx,cz),...ring.map(([x,z])=>height(x,z)));
 const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
 for(let x=Math.min(...xs);x<Math.max(...xs);x+=1.25)for(let z=Math.min(...zs);z<Math.max(...zs);z+=1.25){
  if(insideRing(x,z,inner))terrainHigh=Math.max(terrainHigh,height(x,z));
 }
 const surface=terrainHigh+.10;
 const group=new T.Group();group.name='Drumheller Fountain and pool surround';
 const material=(color,roughness=.9)=>new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide});

 const waterGeo=new T.ShapeGeometry(footprintShape(T,inner));waterGeo.rotateX(-Math.PI/2);
 const water=new T.Mesh(waterGeo,material(0x33555a,.34));water.name='Mapped Drumheller basin water';water.position.y=surface;group.add(water);
 const rim=new T.ExtrudeGeometry(footprintShape(T,ring,[inner]),{depth:.44,bevelEnabled:false});rim.rotateX(-Math.PI/2);
 const coping=new T.Mesh(rim,material(0xa9a294));coping.position.y=surface-.20;coping.name='Low concrete coping';group.add(coping);

 let apron=new T.ShapeGeometry(footprintShape(T,walk,[ring]));apron.rotateX(-Math.PI/2);
 if(ground){const flat=apron;apron=drapeTriangles(T,flat,ground,height);flat.dispose();}
 const pos=apron.attributes.position;
 for(let i=0;i<pos.count;i++)pos.setY(i,height(pos.getX(i),pos.getZ(i))+.062);
 apron.computeVertexNormals();group.add(new T.Mesh(apron,material(0x9c9688)));

 const jetMat=new T.MeshBasicMaterial({color:0xdbeced,transparent:true,opacity:.60,depthWrite:false});
 const center=new T.Vector3(cx,surface,cz);
 const stream=(angle,start,end,peak,radius)=>{
  const points=[];
  for(let i=0;i<=14;i++){
   const t=i/14,range=start+(end-start)*t;
   points.push(new T.Vector3(cx+Math.cos(angle)*range,surface+4*peak*t*(1-t),cz+Math.sin(angle)*range));
  }
  group.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),16,radius,5,false),jetMat));
 };
 const main=new T.Mesh(new T.CylinderGeometry(.20,.32,7.2,9,1,true),jetMat);
 main.position.copy(center);main.position.y+=3.6;group.add(main);
 for(let i=0;i<8;i++)stream(i*Math.PI/4,2.4,12.1,2.4,.058);
 const spray=[];
 for(let i=0;i<620;i++){
  const phase=(i*.61803398875)%1,y=7.6*phase,angle=i*2.399963;
  const spread=(.30+1.04*Math.pow(Math.abs(phase-.43),1.6))*(.18+((i*.41421356)%1)*.82);
  spray.push(cx+Math.cos(angle)*spread,surface+y,cz+Math.sin(angle)*spread);
 }
 const sprayGeo=new T.BufferGeometry();sprayGeo.setAttribute('position',new T.Float32BufferAttribute(spray,3));
 const sprayPoints=new T.Points(sprayGeo,new T.PointsMaterial({color:0xe6f4f5,size:.18,transparent:true,opacity:.40,depthWrite:false}));
 sprayPoints.name='Drumheller central spray mist';group.add(sprayPoints);

 // The rose beds have individual mapped boundaries. Sample inside them only.
 const shrubs=[],blooms=[];
 const soilMaterial=material(0x65553e);
 for(const bed of data.areas){
  if(!ROSE_BEDS.has(Number(bed.id))||bed.points.length<4)continue;
  let soil=new T.ShapeGeometry(footprintShape(T,bed.points));soil.rotateX(-Math.PI/2);
  if(ground){const flat=soil;soil=drapeTriangles(T,flat,ground,height);flat.dispose();}
  const positions=soil.attributes.position;
  for(let i=0;i<positions.count;i++)positions.setY(i,height(positions.getX(i),positions.getZ(i))+.045);
  soil.computeVertexNormals();group.add(new T.Mesh(soil,soilMaterial));
  const xs=bed.points.map(p=>p[0]),zs=bed.points.map(p=>p[1]);
  for(let x=Math.min(...xs)+.40;x<Math.max(...xs)-.30;x+=1.51)for(let z=Math.min(...zs)+.40;z<Math.max(...zs)-.30;z+=1.45){
   if(!insideRing(x,z,bed.points)||insideRing(x,z,walk))continue;
   const h=height(x,z),variation=.5+.5*Math.sin(x*4.9+z*2.4);
   shrubs.push([x,h+.26,z,.40+variation*.13,.26+variation*.13]);
   blooms.push([x+.10,h+.52+variation*.12,z-.11,.105+variation*.045,.09]);
  }
 }
 function foliage(rows,color,name){
  if(!rows.length)return;
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),material(color),rows.length),object=new T.Object3D();
  rows.forEach(([x,y,z,r,h],i)=>{object.position.set(x,y,z);object.scale.set(r,h,r);object.updateMatrix();mesh.setMatrixAt(i,object.matrix);});
  mesh.computeBoundingSphere();mesh.name=name;group.add(mesh);
 }
 foliage(shrubs,0x49653c,'Rainier Vista rose foliage');foliage(blooms,0xad5969,'Rainier Vista rose blooms');
 scene.add(group);
 return {ring:[...ring,ring[0]],jetCount:9,shrubs:shrubs.length};
}
