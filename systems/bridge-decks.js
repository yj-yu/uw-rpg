import {streetVisualWidth} from './streets.js';
// Maintainer-authorized KAIST campus-roads.js blob 9f3e6d386c000bc8283ef6a1266e20759e704d7d, lines 601–613.
// Reuse endpoint projection/linear deck height, adapting to local metres and the UW road width.
// Only three inspected OSM pedestrian/trail spans are enabled: no surveyed deck elevations,
// no inferred highway or movable bridge clearance, and no water/collision bypass.
const REVIEWED=new Map([['4921383','footway'],['160546651','footway'],['4704942','cycleway']]);
export function createBridgeDecks(roads,height){
 const decks=new Map();
 for(const r of roads){
  if(!r)continue;
  const id=String(r.id),tag=r.tags||{},kind=REVIEWED.get(id);
  if(!kind||tag.highway!==kind||tag.bridge!=='yes'||String(tag.layer)!=='1'||r.points?.length!==2||
     ![tag.access,tag.foot].every(v=>v==null||['yes','designated','permissive','public'].includes(v))||
     (tag.opening_hours&&tag.opening_hours!=='24/7')||(tag.seasonal&&tag.seasonal!=='no')||
     (tag.construction&&tag.construction!=='no')||tag.status==='closed'||tag.smoothness==='impassable'||
     (tag.tunnel&&tag.tunnel!=='no')||(tag.indoor&&tag.indoor!=='no')||
     (tag['oneway:foot']&&tag['oneway:foot']!=='no')||(tag['foot:oneway']&&tag['foot:oneway']!=='no')||
     Object.keys(tag).some(k=>/^(?:(?:access|foot):(?:conditional|forward|backward)|(?:oneway:foot|foot:oneway):conditional)(?::|$)/.test(k)))continue;
  // Reuse public-access guards from UW campus-pedestrians.js (blob 420adc013c2e19603858c567c1219ed356f16ca8).
  // Unlike ground paths, the three reviewed layer-1 bridge identities remain allowed.
  if(!Array.isArray(r.points)||![r.points[0],r.points[1]].every(p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1])))continue;
  const [first,last]=r.points,l=Math.hypot(last[0]-first[0],last[1]-first[1]);
  if(!Number.isFinite(l)||l<=.3)continue;
  const dir=[(last[0]-first[0])/l,(last[1]-first[1])/l],start=height(...first),end=height(...last);
  if(![start,end].every(Number.isFinite))continue;
  // Use the complete renderer width policy, including KAIST makeWay's
  // separately mapped sidewalk widths (campus-roads.js blob
  // 5cb227c85e1e7312c2d4a200917fa165273721f0), not just its unit parser.
  // The collision corridor and rendered rail must share the same estimate.
  const width=streetVisualWidth(tag);
  if(width<=.8)continue;
  const station=(x,z)=>(x-first[0])*dir[0]+(z-first[1])*dir[1];
  const lateral=(x,z)=>-(x-first[0])*dir[1]+(z-first[1])*dir[0];
  // Donor expression uses a clamped projection, independent of lateral offset.
  const deck=(x,z)=>start+(end-start)*Math.max(0,Math.min(1,station(x,z)/l));
  decks.set(id,{id,name:tag.name||'Mapped trail bridge',first,last,length:l,width,start,end,station,lateral,deck});
 }
 return decks;
}
// Retain a deck only after approaching a mapped landing; crossing beneath the
// middle of an overpass does not snap a pedestrian up. Existing obstacles/water
// are checked by the caller before this adapter. Vehicles remain on the DEM.
export function advanceBridgeWalk(decks,current,from,to,height){
 const ground=()=>({id:null,y:height(...to),blocked:false});
 const inside=(d,p)=>d.station(...p)>=0&&d.station(...p)<=d.length&&Math.abs(d.lateral(...p))<=d.width/2-.4;
 const standing=decks.get(current);
 if(standing&&inside(standing,from)){
  if(inside(standing,to))return {id:standing.id,y:standing.deck(...to)+.062,blocked:false};
  const s=standing.station(...to);
  if(s<0||s>standing.length){
   // A diagonal step may cross a side rail before reaching the landing.
   // Interpolate lateral position at the end plane, using the KAIST
   // campus-roads.js mix/projection pattern (blob 5cb227c85e1e7312c2d4a200917fa165273721f0).
   // Only an actual crossing of the open end can leave the walking deck.
   const s0=standing.station(...from),end=s<0?0:standing.length;
   const t=(end-s0)/(s-s0),a=standing.lateral(...from),b=standing.lateral(...to);
   if(Math.abs(a+(b-a)*t)<=standing.width/2-.4+1e-9)return ground();
  }
  return {id:standing.id,y:standing.deck(...from)+.062,blocked:true};
 }
 for(const d of decks.values()){
  if(!inside(d,to))continue;
  const near=Math.min(Math.hypot(from[0]-d.first[0],from[1]-d.first[1]),Math.hypot(from[0]-d.last[0],from[1]-d.last[1]));
  if(!(near<=1.5&&Math.abs(height(...from)-d.deck(...to))<=.8))continue;
  // KAIST campus-roads.js landing-only access and mix(a,b,t) (blob
  // 5cb227c85e1e7312c2d4a200917fa165273721f0). For a step from outside
  // the deck, cross an open end before entering the rail corridor.
  // A player restored inside a landing corridor may still reacquire it.
  const s0=d.station(...from),s1=d.station(...to),a=d.lateral(...from),b=d.lateral(...to);
  const half=d.width/2-.4;
  if(s0<0||s0>d.length){
   const end=s0<0?0:d.length,t=(end-s0)/(s1-s0);
   if(Math.abs(a+(b-a)*t)>half+1e-9)continue;
  }else if(Math.abs(a)>half+1e-9)continue;
  return {id:d.id,y:d.deck(...to)+.062,blocked:false};
 }
 return ground();
}
