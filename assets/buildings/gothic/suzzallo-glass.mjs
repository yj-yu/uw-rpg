// Original shallow colored inserts, inspired by the leaded and stained glass
// visible in UW Facilities' west facade photo. Layout and colors are estimates.
export const suzzalloGlassColors={amberGlass:0x968057,blueGlass:0x5b7982};
export function suzzalloGlassPanes(t,y,w,h,at,angle,bay){
  const rows=[];
  // Six lights per tier, with two selected panes in three separated tiers.
  // The existing glass front is at +.245; lead cames extend to +.2665.
  for(let k=0;k<3;k++){
    const tier=1+2*k, first=(bay+2*k)%6;
    for(const col of [first,(first+3)%6]){
      const offset=(col-2.5)*w/6;
      const [x,z]=at(t+offset,.249);
      rows.push({role:'colored-pane',mat:(bay+k+col)%2?'amberGlass':'blueGlass',
        bay,t:t+offset,x,y:y+(tier+.5)*h*.075,z,w:w/6-.16,h:h*.075-.16,d:.006,angle});
    }
  }
  return rows;
}
