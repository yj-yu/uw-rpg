// Original lower stone facing, anchored to the two actual OSM plaza edges.
// Courses and joint dimensions are visual estimates, not a measured stone schedule.
// No new collision: the facing is only a shallow veneer on the existing wall.
export function suzzalloAshlar(edges) {
  const rows=[];
  const low=1.18, high=7.01, courses=6, joint=.018;
  for(let edge=0;edge<edges.length-1;edge++){
    const a=edges[edge], b=edges[edge+1];
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const ux=(b[0]-a[0])/len, uz=(b[1]-a[1])/len;
    const nx=uz,nz=-ux,angle=Math.atan2(nx,nz);
    const add=(role,mat,course,left,right,y,h,offset,d)=>{
      const t=(left+right)/2;
      rows.push({role,mat,edge,course,left,right,x:a[0]+ux*t+nx*offset,z:a[1]+uz*t+nz*offset,y,w:right-left,h,d,angle});
    };
    // A warm mortar backing prevents the underlying brick from showing through joints.
    // Recess its face below the stones and the existing pointed arch overlays.
    add('mortar','mortar',-1,.008,len-.008,(low+high)/2,high-low,-.005,.046);
    const n=Math.ceil(len/1.65), pitch=len/n, h=(high-low)/courses;
    for(let course=0;course<courses;course++){
      const cuts=[0];
      for(let t=(course%2?.5:1)*pitch;t<len-1e-6;t+=pitch)cuts.push(t);
      cuts.push(len);
      for(let i=1;i<cuts.length;i++){
        const l=cuts[i-1]+joint/2, rr=cuts[i]-joint/2;
        if(rr<=l)continue;
        add('ashlar','stone',course,l,rr,low+(course+.5)*h,h-joint,.021,.044);
      }
    }
  }
  return rows;
}
