// Isolated pre-#276 spawn-height factory from UW 4c0ccbacaacc. The #163 compatibility adapter wraps this interface. The current runtime uses the independently tested live petal path.
function randomSource(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}
export function cherryPetals(T,group,trees,height) {
  if (!trees.length) return null;
  const rows=[];
  for (const node of trees) {
    const [x,z]=node.point,random=randomSource(Number(node.id)||1925);
    for(let i=0;i<11;i++) {
      const angle=random()*Math.PI*2,radius=1.3+random()*4.1;
      const px=x+Math.cos(angle)*radius,pz=z+Math.sin(angle)*radius;
      rows.push({x:px,z:pz,y:height(px,pz),phase:random(),size:.022+random()*.040,
        speed:.068+random()*.060,angle,reach:2.4+random()*2.8});
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([
    0,-.68,0,-.33,-.15,.05,-.48,.35,0,-.25,.67,-.10,0,.52,.08,.25,.67,-.10,.48,.35,0,.33,-.15,.05,0,0,.18,
  ],3));
  geometry.setIndex([8,0,1,8,1,2,8,2,3,8,3,4,8,4,5,8,5,6,8,6,7,8,7,0]);geometry.computeVertexNormals();
  const object=new T.Object3D(),color=new T.Color(),petals=new T.InstancedMesh(geometry,
    new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.96,emissive:0x261016}),rows.length);
  const palette=[0xffddd9,0xf6bfd0,0xfde9e6,0xe8a6bd];
  rows.forEach((_,i)=>petals.setColorAt(i,color.setHex(palette[i%palette.length])));
  petals.instanceMatrix.setUsage(T.DynamicDrawUsage);petals.frustumCulled=false;
  petals.name='Falling Yoshino petals';group.add(petals);
  let age=0;
  const update=(dt,camera)=>{
    if(camera){const distance=Math.hypot(camera.x-trees[0].point[0],camera.z-trees[0].point[1]);
      petals.visible=distance<220;if(!petals.visible||dt<=0)return;}
    age=(age+dt)%600;
    rows.forEach((row,i)=>{
      const fall=(row.phase+age*row.speed)%1,flutter=row.angle+fall*8+age*.81;
      object.position.set(row.x+fall*1.12+Math.sin(flutter)*.31,
        row.y+.13+row.reach*(1-fall),row.z+Math.cos(flutter*.77)*.35-fall*.74);
      object.rotation.set(flutter,flutter*.7,-flutter*.51,'YXZ');
      const fade=Math.min(1,fall*13,(1-fall)*15),size=row.size*fade;
      object.scale.set(size,size,1);object.updateMatrix();petals.setMatrixAt(i,object.matrix);
    });
    petals.instanceMatrix.needsUpdate=true;
  };
  update(0);
  return {count:rows.length,update};
}
