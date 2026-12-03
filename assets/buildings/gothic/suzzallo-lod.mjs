// Scoped visual LOD adapter for the existing mapped Suzzallo building.
// Collision and terrain remain owned by the caller; never register either child as a building.
import {createSuzzalloSouthRelief} from './suzzallo-south-relief.mjs';
import {createSuzzallo,suzzalloPlan} from './suzzallo.mjs';
import {createSuzzalloFoundation,SUZZALLO_ANCHOR} from './suzzallo-foundation.mjs';

export function createSuzzalloLOD(T,b,{distance=95,hysteresis=.15,baseHeight=0,terrainHeightAt,terrainGrid}={}){
  if(!Number.isFinite(distance)||distance<=0||!Number.isFinite(hysteresis)||hysteresis<0||hysteresis>=1)
    throw new RangeError('Invalid Suzzallo LOD thresholds');
  if(!Number.isFinite(baseHeight))throw RangeError('Invalid Suzzallo terrain datum');
  const foundation=terrainHeightAt===undefined?null:createSuzzalloFoundation(T,b,baseHeight,terrainHeightAt,terrainGrid,{jointLodDistance:distance,jointLodHysteresis:hysteresis});
  if(terrainHeightAt!==undefined&&!foundation)return null;
  const p=suzzalloPlan(b);
  if(!p)return null;
  // Use the same pinned metric anchor as the foundation and exported GLBs.
  // Recomputing the centre from precise OSM vertices shifts the local skirt.
  const [x,z]=SUZZALLO_ANCHOR;
  const lod=new T.LOD();
  lod.name='Suzzallo Library';
  lod.position.set(x,baseHeight,z);
  lod.userData={landmarkType:'suzzallo',osmType:'relation',osmId:2955450,anchorXZ:[x,z]};
  // Source geometry uses absolute campus X/Z. Cancel the LOD anchor in each
  // child so it changes the distance origin, never the actual building position.
  for(const detail of ['high','low']){
    const model=createSuzzallo(T,b,{detail});
    const relief=createSuzzalloSouthRelief(T,b,detail);
    if(relief)model.add(relief);
    model.position.set(-x,0,-z);
    model.visible=detail==='high';
    lod.addLevel(model,detail==='high'?0:distance,detail==='high'?0:hysteresis);
  }
  // One shared skirt, not an LOD level. The courtyard remains open.
  if(foundation)lod.add(foundation);
  lod.updateMatrixWorld(true);
  return lod;
}
