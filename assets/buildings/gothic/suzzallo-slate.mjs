// Simplified slate courses: original geometry, illustrative grouping, not measured tiles.
export function createSuzzalloSlate(T,p,detail,baseMaterial){
  const {start,end,near,far,eave,ridge}=p.roof;
  const mid=(near+far)/2, positions=[],colors=[],indices=[];
  const vertex=(t,d)=>{
    const [x,z]=p.at(t,-d);
    return [x,eave+(ridge-eave)*(1-Math.abs(d-mid)/((far-near)/2)),z];
  };
  const high=detail==='high',courses=high?10:1;
  const columns=high?Math.ceil((end-start)/1.5):1,pitch=(end-start)/columns;
  for(let side=0;side<2;side++){
    const first=side?mid:near,last=side?far:mid;
    for(let row=0;row<courses;row++){
      const d0=first+(last-first)*row/courses,d1=first+(last-first)*(row+1)/courses;
      const cuts=[start];
      for(let i=1-(row%2)*.5;i<columns;i++)cuts.push(start+i*pitch);
      cuts.push(end);
      for(let col=0;col<cuts.length-1;col++){
        const t0=cuts[col],t1=cuts[col+1];
        const a=vertex(t0,d0),b=vertex(t1,d0),c=vertex(t1,d1),d=vertex(t0,d1);
        // Four vertices per tile: preserve color boundaries and the hard ridge.
        const index=positions.length/3;
        positions.push(...a,...b,...c,...d);
        indices.push(index,index+2,index+1,index,index+3,index+2);
        if(high){
          // Coplanar groups, no invented raised seams or extra draw calls.
          const shade=.88+.12*((col*37+row*17+side*13)%19)/18;
          for(let i=0;i<4;i++)colors.push(shade,shade,shade);
        }
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  if(high)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  const material=baseMaterial.clone();
  material.color.setHex(0x59665f);material.vertexColors=high;material.side=T.FrontSide;
  const mesh=new T.Mesh(g,material);mesh.name='Inset slate reading-room roof';
  return mesh;
}

// A single lattice removes T-junctions between adjacent courses and at the ridge.
export function suzzalloRoofLattice(p,detail){
  const {start,end,near,far,eave,ridge}=p.roof;
  const mid=(near+far)/2, courses=detail==='high'?10:1;
  const columns=detail==='high'?Math.ceil((end-start)/1.5):1;
  const ts=Array.from({length:columns+1},(_,i)=>i===columns?end:start+(end-start)*i/columns);
  const ds=Array.from({length:2*courses+1},(_,i)=>i===courses?mid:i===2*courses?far:
    i<courses?near+(mid-near)*i/courses:mid+(far-mid)*(i-courses)/courses);
  const vertex=(t,d)=>{
    const [x,z]=p.at(t,-d);
    return [x,eave+(ridge-eave)*(1-Math.abs(d-mid)/((far-near)/2)),z];
  };
  return {ts,ds,courses,columns,vertex};
}
export function createSuzzalloAlignedSlate(T,p,detail,baseMaterial){
  const {ts,ds,courses,columns,vertex}=suzzalloRoofLattice(p,detail);
  const positions=[],colors=[],indices=[],high=detail==='high';
  for(let side=0;side<2;side++){
    for(let row=0;row<courses;row++){
      const d0=ds[side*courses+row],d1=ds[side*courses+row+1];
      for(let col=0;col<columns;col++){
        const t0=ts[col],t1=ts[col+1];
        const a=vertex(t0,d0),b=vertex(t1,d0),c=vertex(t1,d1),d=vertex(t0,d1);
        // Four vertices per tile: preserve color boundaries and the hard ridge.
        const index=positions.length/3;
        positions.push(...a,...b,...c,...d);
        indices.push(index,index+2,index+1,index,index+3,index+2);
        if(high){
          // Coplanar groups, no invented raised seams or extra draw calls.
          const shade=.88+.12*(((col+(row%2))*37+row*17+side*13)%19)/18;
          for(let i=0;i<4;i++)colors.push(shade,shade,shade);
        }
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  if(high)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  const material=baseMaterial.clone();
  material.color.setHex(0x59665f);material.vertexColors=high;material.side=T.FrontSide;
  const mesh=new T.Mesh(g,material);mesh.name='Inset slate reading-room roof';
  return mesh;
}
