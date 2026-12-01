// Shared USGS DEM sampler and Washington Ecology NHD hydrography renderer.
// The NW/NE/SW and NE/SW/SE split follows Three.js PlaneGeometry and
// the diagonal used by KAIST campus-surface-mesh.js (yj-yu/kaist-rpg).
// Use the exact rendered triangle for walking, road and building placement.
export function triangleHeight(g, values, px, pz){
 const {nx,nz,x,z,dx,dz}=g;
 const u=Math.max(0,Math.min(nx-1,(px-x)/dx)),v=Math.max(0,Math.min(nz-1,(pz-z)/dz));
 const i=Math.min(nx-2,Math.floor(u)),j=Math.min(nz-2,Math.floor(v)),a=u-i,b=v-j,k=j*nx+i;
 const nw=values[k],ne=values[k+1],sw=values[k+nx],se=values[k+nx+1];
 return a+b<=1?nw+(ne-nw)*a+(sw-nw)*b:se+(sw-se)*(1-a)+(ne-se)*(1-b);
}
export function validateGrid(g){
 if(!g||!Number.isInteger(g.nx)||!Number.isInteger(g.nz)||g.nx<2||g.nz<2||
    ![g.x,g.z,g.dx,g.dz].every(Number.isFinite)||g.dx<=0||g.dz<=0||
    !Array.isArray(g.heights)||g.heights.length!==g.nx*g.nz||
    !g.heights.every(h=>Number.isFinite(h)&&h>=-100&&h<=300))throw Error('Invalid Seattle DEM');
}
export function makeTerrain(T,scene,data){
 const g=data.grid,{nx,nz,dx,dz,x,z,heights}=g;
 validateGrid(g);
 const polygons=(data.water||[]).map(p=>({...p,level:Number.isFinite(p.level)?p.level:5.1,minX:Math.min(...p.outer.map(q=>q[0])),maxX:Math.max(...p.outer.map(q=>q[0])),minZ:Math.min(...p.outer.map(q=>q[1])),maxZ:Math.max(...p.outer.map(q=>q[1]))}));
 const ring=(px,pz,p)=>{let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>pz)!=(b[1]>pz)&&px<(b[0]-a[0])*(pz-a[1])/(b[1]-a[1])+a[0])yes=!yes}return yes};
 const waterAt=(px,pz)=>polygons.find(p=>px>=p.minX&&px<=p.maxX&&pz>=p.minZ&&pz<=p.maxZ&&ring(px,pz,p.outer)&&!p.holes.some(h=>ring(px,pz,h)));
 const wet=(px,pz)=>!!waterAt(px,pz);
 // Lower only wet grid vertices for a visible water surface. This is not
 // measured bathymetry. The same vertex buffer drives the collision sampler.
 const surface=new Float32Array(nx*nz),wetNodes=new Uint8Array(nx*nz);
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const k=j*nx+i,w=waterAt(x+i*dx,z+j*dz);
  wetNodes[k]=w?1:0;surface[k]=w?Math.min(heights[k],w.level-.7):heights[k];
 }
 const height=(px,pz)=>triangleHeight(g,surface,px,pz);
 const geo=new T.PlaneGeometry(dx*(nx-1),dz*(nz-1),nx-1,nz-1);geo.rotateX(-Math.PI/2);geo.translate(x+dx*(nx-1)/2,0,z+dz*(nz-1)/2);
 const pos=geo.attributes.position,colors=new Float32Array(pos.count*3);
 for(let i=0;i<pos.count;i++)pos.setY(i,surface[i]);
 geo.computeVertexNormals();
 const normals=geo.attributes.normal,sun=new T.Vector3(-.42,.82,.38).normalize();
 const range=heights.reduce((r,v)=>[Math.min(r[0],v),Math.max(r[1],v)],[Infinity,-Infinity]);const minH=range[0],maxH=range[1],span=Math.max(1,maxH-minH);
 const low=new T.Color(0x617b58),mid=new T.Color(0x789568),high=new T.Color(0x98a27b),c=new T.Color();
 for(let i=0;i<pos.count;i++){
  const px=pos.getX(i),pz=pos.getZ(i),h=pos.getY(i),n=new T.Vector3(normals.getX(i),normals.getY(i),normals.getZ(i));
  const t=Math.max(0,Math.min(1,(h-minH)/span));c.copy(t<.55?low:mid).lerp(t<.55?mid:high,t<.55?t/.55:(t-.55)/.45);
  const shade=.58+.42*Math.max(0,n.dot(sun)),noise=.975+.025*Math.sin(px*.09+Math.cos(pz*.04))*Math.cos(pz*.07);
  if(wetNodes[i])c.set(0x536b70);
  colors.set([c.r*shade*noise,c.g*shade*noise,c.b*shade*noise],i*3);
 }
 geo.setAttribute('color',new T.BufferAttribute(colors,3));geo.computeBoundingSphere();const ground=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));ground.name='USGS 3DEP bare-earth terrain';scene.add(ground);
 const waterMat=new T.MeshStandardMaterial({color:0x396c80,roughness:.32,metalness:.08,side:T.DoubleSide});
 const makePath=(points,shape)=>{points.forEach(([a,b],i)=>i?shape.lineTo(a,-b):shape.moveTo(a,-b));shape.closePath();return shape};
 for(const p of polygons){const s=makePath(p.outer,new T.Shape());for(const h of p.holes)s.holes.push(makePath(h,new T.Path()));const g=new T.ShapeGeometry(s);g.rotateX(-Math.PI/2);const m=new T.Mesh(g,waterMat);m.position.y=p.level;m.name=p.name||'NHD waterbody';scene.add(m)}
 // Flowline widths are cartographic approximations; centreline geometry is from WA Ecology NHD.
 const streamPos=[],streamIndex=[];
 for(const line of data.waterways||[]){const pts=line.points;if(pts.length<2)continue;const order=Math.max(1,Math.min(8,line.order||1)),width=Number(line.width)|| (line.ftype===336?2.8:Math.min(5,.65*Math.pow(1.65,order-1)));
  const start=streamPos.length/3;
  for(let i=0;i<pts.length;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1,nx=-dz/len*width/2,nz=dx/len*width/2,p=pts[i],surface=waterAt(p[0],p[1])?.level??(height(p[0],p[1])+.14);streamPos.push(p[0]+nx,surface,p[1]+nz,p[0]-nx,surface,p[1]-nz)}
  for(let i=0;i<pts.length-1;i++){const k=start+i*2;streamIndex.push(k,k+1,k+2,k+1,k+3,k+2)}
 }
 if(streamPos.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(streamPos,3));g.setIndex(streamIndex);g.computeVertexNormals();const mesh=new T.Mesh(g,waterMat);mesh.name='Washington Ecology NHD stream and canal centreline surfaces (estimated widths)';scene.add(mesh)}
 const defaultLevel=polygons.find(p=>/lake washington/i.test(p.name))?.level??5.1;
 return {height,wet,waterAt,waterLevel:defaultLevel,polygons,ground,grid:{nx,nz,dx,dz},flowlines:(data.waterways||[]).length};
}
