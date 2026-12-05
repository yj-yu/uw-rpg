// Original, illustrative relief geometry based on the Raitt Hall southwest facade.
// Local edge coordinates in meters; reuse the landmark's existing stone/trim batches.
export function raittMasonryDetails(length, bayCount, hasPortal = false) {
  if (!Number.isFinite(length) || length <= 0 || !Number.isInteger(bayCount) || bayCount < 1 || length / bayCount < 4) throw new RangeError('Invalid Raitt facade span');
  const details = [];
  const add = (mat,t,y,w,h,d,out,role) => details.push({mat,t,y,w,h,d,out,role});
  // Alternating masonry corner dressings, inset from each real facade endpoint.
  for (let k=0;k<16;k++) {
    const w=k%2===0?.94:.55, t=.12+w/2, y=3.25+k*.68;
    for (const x of [t,length-t]) add('stone',x,y,w,.48,.14,.27,'quoin');
  }
  // Low-relief frames within the existing parapet band, not freestanding railings.
  const spacing=length/bayCount;
  const panelW=Math.min(1.12,(spacing-1.35)/3), frame=.085;
  for(let i=0;i<bayCount;i++) {
    if(hasPortal && i===Math.floor(bayCount/2)) continue;
    for(const j of [-1,0,1]) {
      const t=(i+.5)*spacing+j*(panelW+.12), y=15.35;
      add('stone',t,y,panelW,.48,.06,.205,'parapet-panel');
      for(const s of [-1,1]) {
        add('trim',t,y+s*.1975,panelW,frame,.065,.25,'parapet-frame');
        add('trim',t+s*(panelW-frame)/2,y,frame,.31,.065,.25,'parapet-frame');
      }
    }
  }
  return details;
}
