// Original low-relief stone and lead detailing for the eight lower non-door bays.
// The official UW Facilities west-front photo shows paired lancets and ornamental heads.
// Dimensions and rosette motif are estimates, not a measured window schedule.
export function suzzalloLowerTracery(t,y,w,h,at,angle,bay){
  const rows=[];
  const line=(role,mat,a,b,thickness,out,depth)=>{
    const dt=b[0]-a[0],dy=b[1]-a[1];
    const u=t+(a[0]+b[0])/2,[x,z]=at(u,out);
    rows.push({role,mat,bay,t:u,x,y:y+(a[1]+b[1])/2,z,w:Math.hypot(dt,dy),h:thickness,d:depth,angle,roll:Math.atan2(dy,-dt)});
  };
  const stone=(role,a,b)=>line(role,'trim',a,b,.105,.29,.075);
  const lead=(a,b)=>line('came','lead',a,b,.027,.26,.025);
  // Central stone division and two narrow leaded lights.
  stone('mullion',[0,.10],[0,h*.76]);
  for(const s of [-1,1]){
    const c=s*w*.237,half=w*.207,base=h*.49,shoulder=h*.61,tip=h*.70;
    lead([c,.12],[c,base]);
    for(const side of [-1,1]){
      const edge=c+side*half;
      let prev=[edge,.10];
      // Separate vertical jamb and five segments form each pointed inner arch.
      stone('jamb',prev,[edge,base]);prev=[edge,base];
      for(let k=1;k<=5;k++){
        const q=k/5,r=1-q,next=[r*r*edge+2*r*q*edge+q*q*c,r*r*base+2*r*q*shoulder+q*q*tip];
        stone('lancet',prev,next);prev=next;
      }
    }
  }
  for(let i=1;i<=6;i++)lead([-w*.435,h*.072*i],[w*.435,h*.072*i]);
  const cy=h*.79,rad=w*.09;
  const p=a=>{const r=rad*(.83+.17*Math.cos(4*a));return [r*Math.cos(a),cy+r*Math.sin(a)];};
  for(let i=0;i<16;i++)stone('rosette',p(i*Math.PI/8),p((i+1)*Math.PI/8));
  return rows;
}
