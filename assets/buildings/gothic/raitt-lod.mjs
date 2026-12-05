// Scoped visual LOD adapter for the existing mapped Raitt Hall building.
// Collision and terrain remain owned by the caller; never register either child as a building.
import {createRaittHall,raittPlan} from './raitt.mjs';

export function createRaittLOD(T,b,{distance=95,hysteresis=.15,foundationDepth=0}={}){
  if(!Number.isFinite(distance)||distance<=0||!Number.isFinite(hysteresis)||hysteresis<0||hysteresis>=1)
    throw new RangeError('Invalid RaittHall LOD thresholds');
  const p=raittPlan(b);
  if(!p)return null;
  const xs=p.outer.map(v=>v[0]),zs=p.outer.map(v=>v[1]);
  const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2;
  const lod=new T.LOD();
  lod.name='Raitt Hall';
  lod.position.set(x,0,z);
  lod.userData={landmarkType:'raitt',osmType:'way',osmId:26447626,anchorXZ:[x,z]};
  // Source geometry uses absolute campus X/Z. Cancel the LOD anchor in each
  // child so it changes the distance origin, never the actual building position.
  for(const detail of ['high','low']){
    const model=createRaittHall(T,b,{detail,foundationDepth});
    model.position.set(-x,0,-z);
    model.visible=detail==='high';
    lod.addLevel(model,detail==='high'?0:distance,detail==='high'?0:hysteresis);
  }
  lod.updateMatrixWorld(true);
  return lod;
}
