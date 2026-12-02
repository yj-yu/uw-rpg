// Scoped scene adapter for Savery Hall. The integration owner calls this after
// procedural buildings are mounted, before generic GLB dispatch.
// No world, obstacle or shared entrypoint writes.
import {matchesSaveryGLB,createSaveryGLBLOD} from './savery-glb.mjs';

export function installSaveryVisual(T,{scene,buildings,reviewBuildings,buildingLabels=[],high,low,terrainHeightAt,terrainGrid}){
 const matches=buildings.filter(matchesSaveryGLB);
 const entries=reviewBuildings.filter(e=>String(e.id)==='26447622');
 if(matches.length!==1||entries.length!==1)return null;
 const b=matches[0],entry=entries[0],old=entry.mesh;
 if(entry.source!=='landmark'||entry.name!=='Savery Hall'||!old?.isObject3D||
    old.parent!==scene||old.userData.landmarkType!=='gothic'||
    old.position.x!==0||old.position.z!==0||!Number.isFinite(old.position.y)||
    !matchesSaveryGLB({...b,points:entry.footprint}))return null;
 // Require the original procedural datum, not the bbox centre or a second
 // height lookup. A failed GLB/DEM validation happens before any scene edit.
 const datum=old.position.y;
 const depth=Number.isFinite(entry.foundationBottom)?Math.max(0,datum-entry.foundationBottom):0;
 const root=createSaveryGLBLOD(T,b,high,low,{baseHeight:datum,foundationDepth:depth,terrainHeightAt,terrainGrid});
 if(!root)return null;
 const labels=buildingLabels.filter(l=>l.name===entry.name);
 const label=labels.length===1&&labels[0].sprite?.isObject3D?labels[0].sprite:null;
 // Synchronous swap; only one visual remains when this function returns.
 // Do not dispose the old resources: the caller may share them with other models.
 scene.add(root);scene.remove(old);entry.mesh=root;entry.source='gothic-glb-lod';
 if(label)label.position.y=datum+root.userData.height+2;
 return root;
}
