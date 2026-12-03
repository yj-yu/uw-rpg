function randomSource(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function diffuseTexture(T, size, rgba) {
  const texture = new T.DataTexture(rgba, size, size);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function flowerTexture(T) {
  const size = 128, pixels = new Uint8Array(size * size * 4);
  const random = randomSource(19362);
  function disc(cx, cy, radius, color) {
    for (let y = Math.max(0, Math.floor(cy-radius)); y <= Math.min(size-1,Math.ceil(cy+radius)); y++) {
      for (let x = Math.max(0, Math.floor(cx-radius)); x <= Math.min(size-1,Math.ceil(cx+radius)); x++) {
        const distance = Math.hypot(x - cx, y - cy);
        if (distance > radius) continue;
        const i = 4 * (y * size + x);
        pixels.set([...color, Math.round(Math.min(1, radius-distance) * 255)], i);
      }
    }
  }
  const palettes = [[246,235,232], [244,214,223], [224,185,198], [250,234,236], [233,217,214]];
  for (let i = 0; i < 290; i++) {
    const w = random() * Math.PI * 2;
    const dist = Math.sqrt(random()) * (40 + 13 * Math.cos(w * 5) ** 2);
    const x = 64 + Math.cos(w) * dist, y = 64 + Math.sin(w) * dist;
    const radius = 1.25 + random() * 2.2;
    const color = palettes[Math.floor(random() * palettes.length)];
    const start = random() * Math.PI * 2;
    for (let j = 0; j < 5; j++) {
      const a = start + j * Math.PI * 2 / 5;
      disc(x + radius * .79 * Math.cos(a), y + radius * .79 * Math.sin(a), radius, color);
    }
    if (radius > 2.3) disc(x, y, radius * .35, [199,148,153]);
  }
  return diffuseTexture(T, size, pixels);
}

export function addFloweringCherryGrove(T,group,trees,height,treeScale=()=>1) {
  if (!trees.length) return;
  const tubes = [], blossoms = [];
  for (const [index,node] of trees.entries()) {
    const [x,z]=node.point;
    const random=randomSource(Number(node.id) || 27901+index);
    const trunkHeight=1.5 + random()*.63;
    const scale=treeScale(node.point)+random()*.28;
    const ground=height(x,z);
    const local=(a,b,c)=>new T.Vector3(x+a*scale,ground+b*scale,z+c*scale);
    const root=local(0,-.04,0), trunk=local(-.09,.68,.1), fork=local(-.19,trunkHeight,.17);
    const tube=(a,b,r)=>tubes.push({a,b,r:r*scale,tone:.78+random()*.3});
    tube(root,trunk,.35);
    tube(trunk,fork,.265);
    for (let r=0;r<4;r++) {
      const a = r*Math.PI/2 + random()*.39;
      tube(local(Math.cos(a)*.66,.02,Math.sin(a)*.66),trunk,.12);
    }
    const startAngle=random()*Math.PI*2;
    for (let main=0;main<7;main++) {
      const angle=startAngle+main*Math.PI*2/7+(random()-.5)*.43;
      const radial=(distance,y,a=angle)=>local(Math.cos(a)*distance,y,Math.sin(a)*distance);
      const forkY=trunkHeight+1.18+random()*1.74;
      const reach=3.5+random()*1.15;
      const a=radial(1.32,trunkHeight+.49+random()*.46);
      const b=radial(reach*.69,forkY);
      tube(fork,a,.15);
      tube(a,b,.10);
      const chosen=main%3===0;
      for (let j=0;j<4;j++) {
        const tipAngle=angle+(j-1.5)*.28+(random()-.5)*.14;
        const length=reach+random()*.90;
        const tip=radial(length,forkY+.34+random()*1.45,tipAngle);
        tube(b,tip,.035+random()*.02);
        for (let k=0;k<7;k++) {
          const angle2=random()*Math.PI*2, r=Math.sqrt(random())*1.28*scale;
          const cx=tip.x+Math.cos(angle2)*r, cz=tip.z+Math.sin(angle2)*r;
          const cy=tip.y+(random()-.38)*1.55*scale;
          blossoms.push({x:cx,y:cy,z:cz,k:scale*(.54+random()*.74),a:random()*Math.PI*2,t:.87+random()*.15});
        }
        if (chosen) {
          const inner=radial(1.85+random(),forkY+.75+random()*1.35,tipAngle);
          tube(a,inner,.037);
          for(let k=0;k<5;k++) {
            blossoms.push({x:inner.x+(random()-.5)*1.4*scale,y:inner.y+(random()-.5)*1.41*scale,
              z:inner.z+(random()-.5)*1.4*scale,k:scale*(1.05+random()*.48),a:random()*Math.PI*2,t:.87+random()*.15});
          }
        }
      }
    }
  }
  const fixture=new T.Object3D(), tint=new T.Color();
  const wood=new T.InstancedMesh(new T.CylinderGeometry(.64,1,1,7,1,true),
    new T.MeshStandardMaterial({color:0x4b3a34,roughness:1}),tubes.length);
  const vertical=new T.Vector3(0,1,0);
  tubes.forEach(({a,b,r,tone},i)=>{
    fixture.position.copy(a).lerp(b,.5);
    const axis=b.clone().sub(a);
    fixture.scale.set(r,axis.length()+.035,r);
    fixture.quaternion.setFromUnitVectors(vertical,axis.normalize());
    fixture.updateMatrix();
    wood.setMatrixAt(i,fixture.matrix);
    wood.setColorAt(i,tint.setRGB(tone,tone,tone));
  });
  wood.name='Yoshino cherry trunks, roots and branches';
  wood.computeBoundingSphere();
  group.add(wood);
  const blooming=new T.InstancedMesh(new T.PlaneGeometry(1,1),
    new T.MeshStandardMaterial({map:flowerTexture(T),alphaTest:.30,alphaToCoverage:true,side:T.DoubleSide,roughness:1}),
    blossoms.length*3);
  blossoms.forEach(({x,y,z,k,a,t},i)=>{
    for(let plane=0;plane<3;plane++) {
      fixture.position.set(x,y,z);
      fixture.rotation.set(plane===2 ? Math.PI/2.8 : (plane===1 ? .23 : -.21),
        a+plane*Math.PI/3,plane*.51,'YXZ');
      fixture.scale.set(k*1.48,k*1.45,1);
      fixture.updateMatrix();
      const instance=i*3+plane;
      blooming.setMatrixAt(instance,fixture.matrix);
      blooming.setColorAt(instance,tint.setRGB(t,t*(.88+plane*.045),t*.96));
    }
  });
  blooming.name='Yoshino cherry bloom clusters';
  blooming.computeBoundingSphere();
  group.add(blooming);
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
