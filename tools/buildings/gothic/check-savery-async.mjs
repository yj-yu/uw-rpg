// Actual Three.js scene regression with a controlled loader; no browser required.
export async function checkSaveryAsync(T,fixture,makePair,install,load,assert){
 const scene=new T.Scene(),old=new T.Group();
 old.userData.landmarkType='gothic';old.position.y=45.25;scene.add(old);
 const entry={id:fixture.id,name:'Savery Hall',source:'landmark',mesh:old,footprint:fixture.points,foundationBottom:42};
 const args={scene,buildings:[fixture],reviewBuildings:[entry],terrainHeightAt:()=>44};
 const bad=JSON.parse(JSON.stringify(fixture));bad.points[2][0]+=.2;
 let [high,low]=makePair();
 assert(install(T,{...args,buildings:[fixture,bad],high,low})===null);
 assert(old.parent===scene&&entry.mesh===old&&high.scene.parent===null&&low.scene.parent===null);
 let calls=0;
 const loader={loadAsync:async url=>{calls++;return url.endsWith('high.glb')?high:low;}};
 assert(await load(T,{...args,buildings:[fixture,bad]},loader)===null);assert(calls===0);
 old.visible=false;
 const first=load(T,args,loader),second=load(T,args,loader);
 assert(first===second);assert(old.parent===scene);assert(calls===0);
 const root=await first;
 assert(root?.isObject3D);assert(await second===root);assert(calls===2);
 assert(entry.mesh===root&&entry.source==='gothic-glb-lod'&&old.parent===null);
 assert(scene.children.length===1&&root.parent===scene);assert(root.visible===false);
 assert(await load(T,args,loader)===null);assert(calls===2);
 const newer=new T.Group();newer.userData.landmarkType='gothic';newer.position.y=45.25;
 scene.remove(root);scene.add(newer);entry.source='landmark';entry.mesh=newer;
 [high,low]=makePair();
 const waiting=load(T,args,loader);
 const replacement=new T.Group();replacement.userData.landmarkType='gothic';replacement.position.y=45.25;
 scene.remove(newer);scene.add(replacement);entry.mesh=replacement;
 assert(await waiting===null);assert(entry.mesh===replacement&&replacement.parent===scene);
 assert(high.scene.parent===null&&low.scene.parent===null);
 let failed=false;
 try{await load(T,args,{loadAsync:async()=>{throw Error('missing GLB');}});}catch{failed=true;}
 assert(failed);assert(entry.mesh===replacement&&scene.children.length===1);
 const retry=await load(T,args,loader);
 assert(retry?.isObject3D&&retry.parent===scene&&replacement.parent===null);
 assert(scene.children.length===1);
}
