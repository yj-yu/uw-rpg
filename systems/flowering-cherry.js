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
  const size = 256, pixels = new Uint8Array(size * size * 4);
  const random = randomSource(19362);
  const center = size / 2;
  for (let i = 0; i < pixels.length; i += 4) pixels.set([242, 218, 224], i);
  function disc(cx, cy, radius, color) {
    for (let y = Math.max(0, Math.floor(cy-radius)); y <= Math.min(size-1,Math.ceil(cy+radius)); y++) {
      for (let x = Math.max(0, Math.floor(cx-radius)); x <= Math.min(size-1,Math.ceil(cx+radius)); x++) {
        const distance = Math.hypot(x - cx, y - cy);
        if (distance > radius) continue;
        const i = 4 * (y * size + x);
        const alpha = Math.round(Math.min(1, (radius - distance) * .65) * 255);
        if (alpha >= pixels[i + 3]) pixels.set([...color, alpha], i);
      }
    }
  }
  const palettes = [[246,235,232], [244,214,223], [224,185,198], [250,234,236], [233,217,214]];
  const sprays = [[-.36,.08,.47],[.10,.24,.51],[.38,-.18,.40],[-.15,-.38,.38]];
  for (let i = 0; i < 255; i++) {
    const [sx, sy, spread] = sprays[i % sprays.length];
    const w = random() * Math.PI * 2;
    const dist = center * Math.sqrt(random()) * spread;
    const x = center * (1 + sx) + Math.cos(w) * dist;
    const y = center * (1 + sy) + Math.sin(w) * dist;
    const radius = 2.1 + random() * 3.0;
    const color = palettes[Math.floor(random() * palettes.length)];
    const start = random() * Math.PI * 2;
    for (let j = 0; j < 5; j++) {
      const a = start + j * Math.PI * 2 / 5;
      disc(x + radius * .79 * Math.cos(a), y + radius * .79 * Math.sin(a), radius, color);
    }
    if (radius > 3.8) disc(x, y, radius * .35, [207,154,162]);
  }
  return diffuseTexture(T, size, pixels);
}

// TubeGeometry's stored normals describe the original circular tube. The
// legacy Yoshino factory projects each ring onto a horizontal plane and
// tapers it before instancing; rebuild lighting from that actual geometry.
export function finishBranchNormals(geometry, rings, sides) {
  geometry.computeVertexNormals();
  const normals=geometry.attributes.normal;
  // TubeGeometry duplicates the UV seam. Average the two post-deformation
  // normals so the bark has no artificial lighting stripe at that seam.
  for(let ring=0;ring<=rings;ring++) {
    const a=ring*(sides+1), b=a+sides;
    const x=normals.getX(a)+normals.getX(b), y=normals.getY(a)+normals.getY(b), z=normals.getZ(a)+normals.getZ(b);
    const length=Math.hypot(x,y,z);
    if(length>1e-8) {
      normals.setXYZ(a,x/length,y/length,z/length);
      normals.setXYZ(b,x/length,y/length,z/length);
    }
  }
  normals.needsUpdate=true;
  return geometry;
}

function branchShape(T) {
  const path = new T.CatmullRomCurve3([
    new T.Vector3(0,-.5,0), new T.Vector3(.13,-.23,0),
    new T.Vector3(.25,.06,0), new T.Vector3(.12,.32,0), new T.Vector3(0,.5,0),
  ]);
  const rings = 6, sides = 10;
  const geometry = new T.TubeGeometry(path, rings, 1, sides);
  const positions = geometry.attributes.position;
  for (let ring = 0; ring <= rings; ring++) {
    const t = ring / rings, center = path.getPointAt(t);
    const radius = 1.06 - .51 * t;
    for (let side = 0; side <= sides; side++) {
      const i = ring * (sides + 1) + side;
      positions.setXYZ(i, center.x + (positions.getX(i) - center.x) * radius, center.y,
        center.z + (positions.getZ(i) - center.z) * radius);
    }
  }
  return finishBranchNormals(geometry,rings,sides);
}

function blossomSpray(T) {
  const geometry = new T.PlaneGeometry(1,1,2,2);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i);
    positions.setZ(i, .14 - .58 * (x*x + y*y) + .11 * x*y);
  }
  geometry.computeVertexNormals();
  return geometry;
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
          blossoms.push({x:cx,y:cy,z:cz,k:scale*(.47+random()*.65),a:random()*Math.PI*2,t:.91+random()*.11});
        }
        if (chosen) {
          const inner=radial(1.85+random(),forkY+.75+random()*1.35,tipAngle);
          tube(a,inner,.037);
          for(let k=0;k<5;k++) {
            blossoms.push({x:inner.x+(random()-.5)*1.4*scale,y:inner.y+(random()-.5)*1.41*scale,
              z:inner.z+(random()-.5)*1.4*scale,k:scale*(.81+random()*.47),a:random()*Math.PI*2,t:.91+random()*.11});
          }
        }
      }
    }
  }
  const fixture=new T.Object3D(), tint=new T.Color();
  const wood=new T.InstancedMesh(branchShape(T),
    new T.MeshStandardMaterial({color:0x4b3a34,roughness:1}),tubes.length);
  const vertical=new T.Vector3(0,1,0);
  tubes.forEach(({a,b,r,tone},i)=>{
    fixture.position.copy(a).lerp(b,.5);
    const axis=b.clone().sub(a);
    fixture.scale.set(r,axis.length()+.035,r);
    fixture.quaternion.setFromUnitVectors(vertical,axis.normalize());
    fixture.rotateY(i * 2.39996);
    fixture.updateMatrix();
    wood.setMatrixAt(i,fixture.matrix);
    wood.setColorAt(i,tint.setRGB(tone,tone,tone));
  });
  wood.name='Yoshino cherry trunks, roots and branches';
  wood.computeBoundingSphere();
  group.add(wood);
  const flowers = flowerTexture(T);
  const blooming=new T.InstancedMesh(blossomSpray(T),
    new T.MeshStandardMaterial({map:flowers,emissiveMap:flowers,emissive:0x584651,
      alphaTest:.23,alphaToCoverage:true,side:T.DoubleSide,roughness:1}),
    blossoms.length*3);
  blossoms.forEach(({x,y,z,k,a,t},i)=>{
    for(let plane=0;plane<3;plane++) {
      const azimuth = a + plane * 2.39996;
      fixture.position.set(x + Math.cos(azimuth)*k*.15, y + Math.sin(azimuth)*k*.12, z + Math.sin(azimuth)*k*.15);
      fixture.rotation.set((plane-1)*.9 + Math.sin(azimuth)*.35, azimuth, Math.cos(azimuth)*.64,'YXZ');
      fixture.scale.set(k*1.40,k*(1.16+.24*Math.sin(azimuth)),k);
      fixture.updateMatrix();
      const instance=i*3+plane;
      blooming.setMatrixAt(instance,fixture.matrix);
      blooming.setColorAt(instance,tint.setRGB(t,t*.96,t*.98));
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
