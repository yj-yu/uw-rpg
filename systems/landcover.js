// OSM-mapped parks, grass, woodland and tree inventory, draped over USGS DEM.
export function addLandcover(T,scene,data,height,blocked=()=>false){
 const palette={grass:0x719568,meadow:0x829d68,forest:0x496d50,wood:0x527756,scrub:0x788e5d,heath:0x8c9b66,wetland:0x587d6c,park:0x7d9b69,garden:0x7b9a66,pitch:0x6d9669,recreation_ground:0x77976b,playground:0x9a9a71,orchard:0x6b8d5b,allotments:0x8ba36e,cemetery:0x6b8864};
 const groups=new Map();
 for(const a of data.areas||[]){
  const t=a.tags||{},kind=t.leisure||t.landuse||t.natural;
  const color=palette[kind];if(!color||a.points.length<4)continue;
  const p=a.points;if(p[0][0]!==p.at(-1)[0]||p[0][1]!==p.at(-1)[1])continue;
  const shape=new T.Shape();p.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
  const g=new T.ShapeGeometry(shape);g.rotateX(-Math.PI/2);const pos=g.attributes.position,colors=new Float32Array(pos.count*3),base=new T.Color(color);
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i);pos.setY(i,height(x,z)+.045);const noise=.965+.035*Math.sin(x*.19+z*.07)*Math.cos(z*.13);colors.set([base.r*noise,base.g*noise,base.b*noise],i*3)}
  g.setAttribute('color',new T.BufferAttribute(colors,3));g.computeVertexNormals();
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}));mesh.name='OSM '+kind+' area';scene.add(mesh);groups.set(kind,(groups.get(kind)||0)+1);
 }
 const locations=[];
 for(const t of data.trees||[])if(t.point)locations.push({point:t.point,tags:t.tags||{}});
 for(const row of data.treeRows||[]){const pts=row.points||[],tags=row.tags||{};for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.floor(l/8);for(let k=0;k<=n;k++){const f=k/Math.max(1,n);locations.push({point:[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f],tags})}}}
 const unique=[],cell=new Set();for(const t of locations){const [x,z]=t.point,k=Math.round(x/4)+','+Math.round(z/4);if(cell.has(k)||blocked(x,z,.8))continue;cell.add(k);unique.push(t)}
 const treeKinds={evergreen:[],deciduous:[],cherry:[]};
 for(const t of unique){const species=String(t.tags.species||t.tags.genus||t.tags['taxon:species']||'').toLowerCase();const kind=/cherry|prunus/.test(species)?'cherry':/fir|pine|cedar|spruce|hemlock|conifer/.test(species)?'evergreen':'deciduous';treeKinds[kind].push(t.point)}
 const trunkGeo=new T.CylinderGeometry(.11,.19,2.7,7),canopyGeo=new T.IcosahedronGeometry(1,1);
 const trunkMat=new T.MeshStandardMaterial({color:0x655044,roughness:1});
 for(const [kind,pts] of Object.entries(treeKinds)){if(!pts.length)continue;
  const colors={evergreen:0x315d45,deciduous:0x527e4d,cherry:0xe9aeca};const canopyMat=new T.MeshStandardMaterial({color:colors[kind],roughness:.95});
  const trunks=new T.InstancedMesh(trunkGeo,trunkMat,pts.length),crowns=new T.InstancedMesh(canopyGeo,canopyMat,pts.length),o=new T.Object3D();
  pts.forEach(([x,z],i)=>{const y=height(x,z);const scale=kind==='cherry'?1.25:kind==='evergreen'?1.05:1.15;
   o.position.set(x,y+1.35,z);o.scale.set(1,1,1);o.rotation.y=(i*2.399)%6.28;o.updateMatrix();trunks.setMatrixAt(i,o.matrix);
   o.position.set(x,y+(kind==='evergreen'?5.1:4.3),z);o.scale.set(kind==='evergreen'?.85:1.25,kind==='evergreen'?1.75:1.05,kind==='evergreen'?.85:1.2);o.rotation.y=(i*1.618)%6.28;o.updateMatrix();crowns.setMatrixAt(i,o.matrix);
  });trunks.computeBoundingSphere();crowns.computeBoundingSphere();trunks.name='OSM mapped tree trunks';crowns.name='OSM mapped '+kind+' canopies';scene.add(trunks,crowns);
 }
 return {areas:[...groups.entries()].reduce((a,[k,v])=>(a[k]=v,a),{}),trees:unique.length};
}
