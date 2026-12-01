// Shared DEM sampler for terrain, roads, buildings and actors.
// The water polygons are USGS NHD, not invented coastline shapes.
export function makeTerrain(T,scene,data){
 const g=data.grid,{nx,nz,dx,dz,x,z,heights}=g;
 if(nx<2||nz<2||heights.length!==nx*nz||!heights.every(Number.isFinite))throw Error('Invalid DEM');
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 function raw(px,pz){const u=clamp((px-x)/dx,0,nx-1),v=clamp((pz-z)/dz,0,nz-1),i=Math.min(nx-2,Math.floor(u)),j=Math.min(nz-2,Math.floor(v)),a=u-i,b=v-j,k=j*nx+i;
 return (heights[k]*(1-a)+heights[k+1]*a)*(1-b)+(heights[k+nx]*(1-a)+heights[k+nx+1]*a)*b}
 const waterY=data.waterLevel;
 const polygons=(data.water||[]).map(p=>({...p,minX:Math.min(...p.outer.map(q=>q[0])),maxX:Math.max(...p.outer.map(q=>q[0])),minZ:Math.min(...p.outer.map(q=>q[1])),maxZ:Math.max(...p.outer.map(q=>q[1]))}));
 const ring=(x,z,p)=>{let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!=(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes}return yes};
 const wet=(x,z)=>polygons.some(p=>x>=p.minX&&x<=p.maxX&&z>=p.minZ&&z<=p.maxZ&&ring(x,z,p.outer)&&!p.holes.some(h=>ring(x,z,h)));
 const height=(x,z)=>wet(x,z)?Math.min(raw(x,z),waterY-.7):raw(x,z);
 const geo=new T.PlaneGeometry(dx*(nx-1),dz*(nz-1),nx-1,nz-1);geo.rotateX(-Math.PI/2);geo.translate(x+dx*(nx-1)/2,0,z+dz*(nz-1)/2);
 const pos=geo.attributes.position,colors=new Float32Array(pos.count*3),c=new T.Color();
 for(let i=0;i<pos.count;i++){const px=pos.getX(i),pz=pos.getZ(i),h=height(px,pz);pos.setY(i,h);c.set(wet(px,pz)?0x567071:0x728d61);const f=.94+.06*Math.sin(px*.06)*Math.cos(pz*.08);colors.set([c.r*f,c.g*f,c.b*f],i*3)}
 geo.setAttribute('color',new T.BufferAttribute(colors,3));geo.computeVertexNormals();geo.computeBoundingSphere();
 scene.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:1})));
 const waterMat=new T.MeshStandardMaterial({color:0x396c80,roughness:.32,metalness:.08,side:T.DoubleSide});
 const path=(p,s)=>{p.forEach(([x,z],i)=>i?s.lineTo(x,-z):s.moveTo(x,-z));s.closePath();return s};
 for(const p of polygons){const s=path(p.outer,new T.Shape());for(const h of p.holes)s.holes.push(path(h,new T.Path()));const geo=new T.ShapeGeometry(s);geo.rotateX(-Math.PI/2);const m=new T.Mesh(geo,waterMat);m.position.y=waterY;m.name=p.name||'Mapped water';scene.add(m)}
 return {height,wet,waterY,polygons};
}
