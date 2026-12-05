// Original procedural slate courses for Raitt's existing four roof planes.
// No image textures. Tile dimensions, relief and color variation are visual estimates.
export function raittSlateCourses(plan) {
  const [[A,B,F],[, ,E],[,C],[,D]]=plan.faces;
  const planes=[[A,B,F,E],[B,C,F],[C,D,E,F],[D,A,E]];
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const norm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l);};
  const clip=(poly,axis,limit,sign)=>{
    const out=[];
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length];
      const da=sign*(a[axis]-limit),db=sign*(b[axis]-limit);
      if(da>=0)out.push(a);
      if((da>=0)!==(db>=0)){
        const t=da/(da-db);out.push(a.map((x,j)=>x+t*(b[j]-x)));
      }
    }
    return out;
  };
  const positions=[],shades=[];
  let tiles=0;
  const width=.54,course=.31,seam=.024;
  for(let face=0;face<planes.length;face++){
    const [o,end,peak]=planes[face],u=norm(sub(end,o)),r=sub(peak,o);
    const v=norm(r.map((x,i)=>x-dot(r,u)*u[i]));
    const poly=planes[face].map(p=>{const d=sub(p,o);return [dot(d,u),dot(d,v)];});
    const minU=Math.min(...poly.map(p=>p[0])),maxU=Math.max(...poly.map(p=>p[0])),maxV=Math.max(...poly.map(p=>p[1]));
    const toWorld=([s,t])=>{
      const p=o.map((x,i)=>x+s*u[i]+t*v[i]);
      // A shallow relief avoids z-fighting but tapers to zero at the ridge.
      p[1]+=Math.min(.012,Math.max(0,(plan.ridge-p[1])*.25));
      return p;
    };
    for(let row=0;row*course<maxV;row++){
      const shift=(row%2)*width/2;
      for(let col=Math.floor((minU-shift)/width);col*width+shift<maxU;col++){
        const x=col*width+shift,y=row*course;
        let tile=clip(poly,0,x+seam/2,1);
        tile=clip(tile,0,x+width-seam/2,-1);
        tile=clip(tile,1,y+seam/2,1);
        tile=clip(tile,1,y+course-seam/2,-1);
        if(tile.length<3)continue;
        let added=false;
        const shade=.94+((Math.imul(row+17,73856093)^Math.imul(col+227,19349663)^Math.imul(face+1,83492791))>>>0)%11*.012;
        for(let i=1;i+1<tile.length;i++){
          const a=tile[0],b=tile[i],c=tile[i+1];
          const area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
          if(Math.abs(area)<1e-7)continue;
          const tri=[a,b,c].map(toWorld);
          const p=sub(tri[1],tri[0]),q=sub(tri[2],tri[0]);
          if(p[2]*q[0]-p[0]*q[2]<0)[tri[1],tri[2]]=[tri[2],tri[1]];
          positions.push(...tri.flat());shades.push(shade,shade,shade);added=true;
        }
        if(added)tiles++;
      }
    }
  }
  return {positions,shades,tiles};
}
