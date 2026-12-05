// Original, estimated corner lanterns; UW Facilities facade photo and seismic article.
// Same metric frontage coordinates, box and tapered batches as the main model.
export function suzzalloTowers(L,roof,at,angle,solid){
  const rows=[];
  for(const t of [2.1,L-2.1]){
    const out=-1.7, w=2.0,d=2.2, post=.30;
    // Check the widest cornice footprint, not just the center. Never span a courtyard.
    const fits=[-1,0,1].every(a=>[-1,0,1].every(b=>solid(at(t+a*1.16,out+b*1.26))));
    if(!fits)continue;
    const add=(role,mat,dt,offset,y,w,h,d,kind='box')=>{
      const [x,z]=at(t+dt,out+offset);
      rows.push({tower:t,role,mat,x,y,z,w,h,d,angle,kind});
    };
    // The base intersects the existing shell and inset sloping roof.
    add('base','brick',0,0,(roof.eave+22.5)/2,w,22.5-roof.eave,d);
    add('sill','stone',0,0,22.65,2.16,.30,2.36);
    // Four separate piers create a genuine open lantern, no opaque center.
    for(const a of [-1,1])for(const b of [-1,1])
      add('pier','trim',a*(w-post)/2,b*(d-post)/2,23.70,post,1.80,post);
    for(const b of [-1,1])
      add('lintel','stone',0,b*(d-post)/2,24.75,w,.30,post);
    for(const a of [-1,1])
      add('lintel','stone',a*(w-post)/2,0,24.75,post,.30,d-2*post);
    add('cornice','trim',0,0,25.00,2.32,.20,2.52);
    add('cap','stone',0,0,25.95,2.0,1.60,2.2,'pinnacle');
    add('finial','trim',0,0,26.90,.19,.30,.19);
  }
  return rows;
}
