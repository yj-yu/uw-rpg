// Original low-relief paired portal geometry. Metres; +out faces Red Square.
// Reference: UW Facilities west facade photo. Dimensions are estimates, not a survey.
// No exterior stair/collision geometry: the existing world owns terrain and traversal.
export function suzzalloPortals(L,at,angle) {
  const rows=[];
  for(let i=4;i<=6;i++){
    const t=(i+.5)*L/11;
    const add=(role,mat,offset,y,w,h,d,out,roll=0)=>{
      const [x,z]=at(t+offset,out);
      rows.push({role,portal:i,t:t+offset,mat,x,y,z,w,h,d,angle,roll});
    };
    for(const side of [-1,1]){
      const c=side*.76;
      // Two recessed-looking timber door leaves, divided by the existing stone pier.
      add('leaf','door',c,1.85,1.18,3.06,.08,.30);
      add('panel','glass',c,2.40,.86,.76,.035,.36);
      add('panel','glass',c,3.00,.86,.28,.035,.36);
      add('rail','lead',c,2.84,.90,.065,.045,.385);
      add('panel','trim',c,1.03,.78,.43,.035,.355);
      add('handle','copper',c-side*.35,1.51,.055,.26,.08,.40);
      // Paired shallow pointed stone heads above the individual leaves.
      // Four segments on each side share the existing instanced box geometry.
      for(const s of [-1,1]){
        let prev=[c+s*.61,3.40];
        for(let k=1;k<=4;k++){
          const q=k/4, a=1-q;
          const next=[c+s*.61*(1-q*q),a*a*3.40+2*a*q*4.10+q*q*4.60];
          const dt=next[0]-prev[0],dy=next[1]-prev[1];
          add('pointed-head','trim',(prev[0]+next[0])/2,(prev[1]+next[1])/2,
            Math.hypot(dt,dy),.105,.12,.32,Math.atan2(dy,-dt));
          prev=next;
        }
      }
      add('jamb','stone',side*1.42,1.94,.17,3.56,.20,.27);
    }
  }
  return rows;
}
