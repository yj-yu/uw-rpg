/**
 * Seattle street furniture renderer for the U District.
 * Input records use game-local metric x/z coordinates and source IDs.
 * No coordinates are invented by this module.
 */
const KINDS = new Set(['traffic_signal','pedestrian_signal','street_sign','streetlight','bench','bicycle_rack','waste_bin','bollard']);

export function normalizeStreetFurniture(features, bounds) {
  if (!Array.isArray(features)) return [];
  const b = Array.isArray(bounds) && bounds.length === 4 ? bounds : null;
  const seen = new Set(), out = [];
  for (const f of features) {
    if (!f || !KINDS.has(f.kind)) continue;
    const x=Number(f.x), z=Number(f.z), yaw=Number(f.yaw ?? 0);
    if (!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(yaw)) continue;
    if (b && (x<b[0]||z<b[1]||x>b[2]||z>b[3])) continue;
    const source=String(f.source||'').trim(), id=String(f.id??'').trim();
    if (!source||!id) continue;
    const key=source+':'+id;
    if (seen.has(key)) continue;
    seen.add(key); out.push({x,z,yaw,kind:f.kind,source,id});
  }
  return out;
}
function mat(T,color,metalness=.12,roughness=.78){return new T.MeshStandardMaterial({color,metalness,roughness});}
function inst(T,group,geometry,material,records,heightAt,offsetY=0){
  if(!records.length)return null;
  const mesh=new T.InstancedMesh(geometry,material,records.length), d=new T.Object3D();
  records.forEach((r,i)=>{d.position.set(r.x,heightAt(r.x,r.z)+offsetY,r.z);d.rotation.set(0,r.yaw,0);d.updateMatrix();mesh.setMatrixAt(i,d.matrix);});
  mesh.instanceMatrix.needsUpdate=true;mesh.userData.sourceFeatures=records.map(r=>r.source+':'+r.id);group.add(mesh);return mesh;
}
export function createUdistrictStreetFurniture(T,features,{bounds=[-950,-550,950,420],heightAt=()=>0}={}){
  if(!T?.Group||!T?.InstancedMesh||!T?.Object3D)throw new TypeError('A compatible Three.js namespace is required');
  const records=normalizeStreetFurniture(features,bounds),group=new T.Group();
  group.name='U District mapped street furniture';
  const by=k=>records.filter(r=>r.kind===k);
  const pole=new T.CylinderGeometry(.055,.075,3.15,8),shortPole=new T.CylinderGeometry(.045,.06,1.05,8);
  const arm=new T.BoxGeometry(.9,.075,.075),sign=new T.BoxGeometry(.62,.42,.055),signal=new T.BoxGeometry(.22,.62,.2);
  const lamp=new T.SphereGeometry(.16,8,6),seat=new T.BoxGeometry(1.55,.12,.48),leg=new T.BoxGeometry(.09,.42,.09);
  const rack=new T.TorusGeometry(.34,.035,6,12,Math.PI),bin=new T.CylinderGeometry(.22,.19,.72,10),bollard=new T.CylinderGeometry(.075,.095,.82,8);
  const steel=mat(T,0x46515a,.72,.42),dark=mat(T,0x26313a,.35,.58),blue=mat(T,0x284d68,.08,.65);
  const signalMat=mat(T,0x252b30,.2,.55),warm=mat(T,0xf2d8a0,.05,.35),wood=mat(T,0x98704e,.05,.82),green=mat(T,0x365b49,.05,.8);
  inst(T,group,pole,steel,[...by('traffic_signal'),...by('pedestrian_signal')],heightAt,1.58);
  inst(T,group,arm,steel,by('traffic_signal'),heightAt,3.0);
  inst(T,group,signal,signalMat,by('traffic_signal'),heightAt,2.55);
  inst(T,group,signal,signalMat,by('pedestrian_signal'),heightAt,2.35);
  inst(T,group,shortPole,steel,by('street_sign'),heightAt,.53);
  inst(T,group,sign,blue,by('street_sign'),heightAt,1.22);
  inst(T,group,pole,steel,by('streetlight'),heightAt,1.58);
  inst(T,group,arm,steel,by('streetlight'),heightAt,3.05);
  inst(T,group,lamp,warm,by('streetlight'),heightAt,3.12);
  inst(T,group,seat,wood,by('bench'),heightAt,.48);
  inst(T,group,leg,dark,by('bench'),heightAt,.24);
  inst(T,group,rack,steel,by('bicycle_rack'),heightAt,.38);
  inst(T,group,bin,green,by('waste_bin'),heightAt,.38);
  inst(T,group,bollard,steel,by('bollard'),heightAt,.42);
  group.userData.featureCount=records.length;
  group.userData.featureCounts=Object.fromEntries([...KINDS].map(k=>[k,by(k).length]).filter(([,n])=>n));
  group.userData.collisionPolicy='decorative-only; existing world collision is authoritative';
  group.userData.dispose=()=>{const gs=new Set(),ms=new Set();group.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)for(const m of(Array.isArray(o.material)?o.material:[o.material]))ms.add(m);});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());};
  return group;
}
