import assert from 'node:assert/strict';
import {createNativePinnacleSupport} from '../../../assets/buildings/gothic/suzzallo-pinnacle-support.mjs';
// Interface tests with planar intersections; optional native Three.js module runs real mesh raycasts.
export function runSupportTests(THREE, check){
  const entry={id:'relation/2955450',name:'Suzzallo Library',glbFile:'suzzallo-library.glb',source:'landmark',hasPinnacleBatch:false};
  const root=new THREE.Group();root.position.set(12,4,-7);
  const floor=new THREE.Mesh(new THREE.BoxGeometry(4,.2,4),new THREE.MeshStandardMaterial());
  floor.position.y=2;root.add(floor);
  let probe=createNativePinnacleSupport(THREE,entry,root);
  check(!!probe,'valid native root');
  check(Math.abs(probe(12,-7).y-6.1)<1e-6,'translated roof world Y');
  check(probe(100,-7)===null,'outside bounds');
  check(probe(NaN,-7)===null,'nonfinite input');
  check(createNativePinnacleSupport(THREE,{...entry,hasPinnacleBatch:true},root)===null,'duplicate guard');
  check(createNativePinnacleSupport(THREE,{...entry,id:'way/222831554'},root)===null,'Allen excluded');
  check(createNativePinnacleSupport(THREE,entry,new THREE.Group())===null,'empty root');
  check(createNativePinnacleSupport(THREE,entry,root,{maxSlopeDegrees:90})===null,'invalid slope');
  const upper=new THREE.Mesh(new THREE.BoxGeometry(2,.2,2),new THREE.MeshStandardMaterial());
  upper.position.y=3;upper.rotation.z=Math.PI/6;root.add(upper);
  probe=createNativePinnacleSupport(THREE,entry,root);
  check(probe(12,-7)===null,'steep top must not fall through to floor');
  upper.rotation.z=0;upper.material.transparent=true;upper.material.opacity=.5;
  probe=createNativePinnacleSupport(THREE,entry,root);
  check(probe(12,-7)===null,'transparent top rejected');
  upper.visible=false;probe=createNativePinnacleSupport(THREE,entry,root);
  check(Math.abs(probe(12,-7).y-6.1)<1e-6,'hidden upper geometry excluded');
  const back=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.MeshStandardMaterial());
  back.rotation.x=Math.PI/2;back.position.y=3;root.add(back);
  probe=createNativePinnacleSupport(THREE,entry,root);
  check(probe(12,-7)===null,'back-facing upper surface cannot expose lower floor');
  check(back.material.side===THREE.FrontSide,'live material side unchanged');
  check(Math.abs(probe(13.5,-7).y-6.1)<1e-6,'uncovered floor remains usable');
  back.visible=false;
  const mirrored=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial());
  mirrored.scale.x=-1;root.add(mirrored);
  check(createNativePinnacleSupport(THREE,entry,root)===null,'unsupported visible mesh must not be silently skipped');
  mirrored.visible=false;
  check(!!createNativePinnacleSupport(THREE,entry,root),'hidden unsupported mesh does not block probe');
  root.visible=false;check(createNativePinnacleSupport(THREE,entry,root)===null,'hidden root excluded');
  // Coincident top layers must not depend on mesh insertion order.
  root.visible=true;
  const layer=new THREE.Mesh(new THREE.BoxGeometry(4,.2,4),new THREE.MeshStandardMaterial({transparent:true,opacity:.5}));
  layer.position.y=2;root.add(layer);
  probe=createNativePinnacleSupport(THREE,entry,root);
  check(probe(12,-7)===null,'coincident transparent layer after opaque floor rejected');
  root.remove(floor);root.add(floor);
  probe=createNativePinnacleSupport(THREE,entry,root);
  check(probe(12,-7)===null,'coincident transparent layer before opaque floor rejected');
  layer.material.transparent=false;layer.material.opacity=1;
  probe=createNativePinnacleSupport(THREE,entry,root);
  check(Math.abs(probe(12,-7).y-6.1)<1e-6,'coincident opaque upward triangles accepted');
  layer.material.transparent=true;layer.material.opacity=.5;
  layer.position.y-=.001;
  probe=createNativePinnacleSupport(THREE,entry,root);
  check(Math.abs(probe(12,-7).y-6.1)<1e-6,'lower separated layer does not reject valid roof');

}
if(!process.argv[2]) throw new Error('Provide the absolute path to the pinned Three.js module; native validation must not silently pass.');
{
  const THREE=await import(process.argv[2]);let count=0;
  runSupportTests(THREE,(ok,label)=>{assert.ok(ok,label);count++;});
  console.log(count+' native support checks passed');
}
