// Actual Three.js scene regression; caller supplies fresh parsed GLBs.
export function checkSaveryInstall(T,fixture,makePair,install,assert){
 const scene=new T.Scene(),old=new T.Group(),unrelated=new T.Group();
 old.userData.landmarkType='gothic';old.position.y=45.25;scene.add(old,unrelated);
 const collision={ring:fixture.points},entry={id:fixture.id,name:'Savery Hall',mesh:old,source:'landmark',footprint:fixture.points,foundationBottom:42};
 const sprite=new T.Sprite();sprite.position.set(-20,65,-230);
 const args={scene,buildings:[fixture],reviewBuildings:[entry],buildingLabels:[{name:'Savery Hall',sprite}]};
 let [high,low]=makePair();
 const bad=JSON.parse(JSON.stringify(fixture));bad.points[2][0]+=.2;
 const untouched=()=>{assert(entry.mesh===old);assert(old.parent===scene);assert(scene.children.length===2);assert(sprite.position.y===65);};
 assert(install(T,{...args,buildings:[bad],high,low})===null);untouched();
 assert(install(T,{...args,reviewBuildings:[entry,{...entry}],high,low})===null);untouched();
 let rejected=false;try{install(T,{...args,high,low,terrainHeightAt:()=>NaN})}catch{rejected=true}assert(rejected);untouched();
 assert(high.scene.parent===null&&low.scene.parent===null);
 const root=install(T,{...args,high,low,terrainHeightAt:()=>44});
 assert(root?.isObject3D);assert(entry.mesh===root);assert(entry.source==='gothic-glb-lod');
 assert(old.parent===null);assert(root.parent===scene);assert(scene.children.length===2);
 assert(unrelated.parent===scene);assert(entry.footprint===collision.ring);
 assert(root.position.y===45.25);assert(Math.abs(sprite.position.y-68.45)<1e-8);
 assert(sprite.position.x===-20&&sprite.position.z===-230);
 assert(root.children.length===2);
 assert(install(T,{...args,high,low})===null);assert(scene.children.length===2);
 root.updateMatrixWorld(true);
 const box=new T.Box3().setFromObject(root);assert(Math.abs(box.max.y-66.45)<1e-4);
}
