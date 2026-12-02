// Scoped visual LOD adapter for the existing mapped Suzzallo building.
// Collision and terrain remain owned by the caller; never register either child as a building.
import {createSuzzallo,suzzalloPlan} from './suzzallo.mjs';

export function createSuzzalloLOD(T,b,{distance=95,hysteresis=.15}={}){
  if(!Number.isFinite(distance)||distance<=0||!Number.isFinite(hysteresis)||hysteresis<0||hysteresis>=1)
    throw new RangeError('Invalid Suzzallo LOD thresholds');
  const p=suzzalloPlan(b);
  if(!p)return null;
  const xs=p.outer.map(v=>v[0]),zs=p.outer.map(v=>v[1]);
  const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2;
  const lod=new T.LOD();
  lod.name='Suzzallo Library';
  lod.position.set(x,0,z);
  lod.userData={landmarkType:'suzzallo',osmType:'relation',osmId:2955450,anchorXZ:[x,z]};
  // Source geometry uses absolute campus X/Z. Cancel the LOD anchor in each
  // child so it changes the distance origin, never the actual building position.
  for(const detail of ['high','low']){
    const model=createSuzzallo(T,b,{detail});
    model.position.set(-x,0,-z);
    model.visible=detail==='high';
    lod.addLevel(model,detail==='high'?0:distance,detail==='high'?0:hysteresis);
  }
  lod.updateMatrixWorld(true);
  return lod;
}
