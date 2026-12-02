// Direct maintainer-authorized adaptation of KAIST RPG player.js
// https://github.com/yj-yu/kaist-rpg/blob/4bd3311e8b9ccfcdb9b92f9ca8ced364776a9b35/player.js
// Source blob e07b1a9a43441627b059b17a7b9cebdbd43bf92d; procedural geometry only, no external assets or saved data.
// Keep UW's createStudent(T, jacket) / animate(phase, amount) interface and -Z heading.
const factories = new WeakMap();
function createStudentFactory(T) {
    // Original procedural character meshes: elliptical cross sections with sculpted profiles.
    // All geometry is generated locally, with no downloaded assets.
    function sculpt(rings, segments=24, colorize=null) {
      const positions=[],colors=[],indices=[];
      for(let j=0;j<rings.length;j++){
        const [y,rx,rz,cz=0]=rings[j];
        for(let i=0;i<=segments;i++){
          const a=2*Math.PI*i/segments, x=rx*Math.sin(a),z=cz+rz*Math.cos(a);
          positions.push(x,y,z);
          if(colorize){const rgb=colorize(x,y,z,a,j);colors.push(...rgb);}
        }
      }
      for(let j=0;j<rings.length-1;j++)for(let i=0;i<segments;i++){
        const a=j*(segments+1)+i,b=a+segments+1;
        indices.push(a,a+1,b,a+1,b+1,b);
      }
      const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
      if(colors.length)g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
      g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
    }
    const cloth=(x,y,z,a,j)=>{const k=.94+.035*Math.sin(a*5+j*1.8)+.025*Math.cos(a*11-j);return [k,k,k];};
    const shapes = {
      body: sculpt([[-.32,.01,.01],[-.30,.175,.115],[-.22,.18,.125],[-.10,.175,.125],[.03,.19,.135],[.18,.222,.15],[.31,.239,.137],[.39,.20,.11],[.43,.09,.075],[.45,.001,.001]],28,cloth),
      head: sculpt([[-.17,.001,.001,.025],[-.145,.065,.075,.025],[-.105,.098,.096,.015],[-.045,.119,.116,.004],[.025,.124,.122,-.005],[.095,.119,.112,-.013],[.145,.09,.088,-.014],[.174,.001,.001,-.015]],32),
      hair: sculpt([[-.075,.108,.105,-.025],[-.035,.126,.125,-.014],[.04,.132,.131,-.009],[.105,.123,.115,-.013],[.153,.087,.085,-.02],[.18,.001,.001,-.022]],32),
      legSegment: sculpt([[-.24,.001,.001],[-.21,.068,.073],[-.14,.082,.085],[0,.085,.094],[.12,.094,.103],[.20,.089,.09],[.24,.001,.001]],20,cloth),
      sleeve: sculpt([[-.235,.001,.001],[-.21,.071,.075],[-.12,.076,.082],[.02,.085,.088],[.12,.094,.092],[.19,.079,.079],[.23,.001,.001]],20,cloth),
      cuff: sculpt([[-.205,.001,.001],[-.18,.053,.055],[-.11,.059,.063],[.015,.07,.07],[.12,.071,.071],[.17,.001,.001]],20,cloth),
      bag: sculpt([[-.23,.001,.001],[-.215,.145,.075],[-.16,.176,.095],[.12,.176,.10],[.20,.145,.082],[.235,.001,.001]],24,cloth),
      shoe: sculpt([[-.058,.001,.001,.04],[-.052,.082,.145,.035],[-.015,.084,.15,.035],[.025,.078,.132,.021],[.065,.062,.085,-.01],[.082,.001,.001,-.02]],20),
      hand: sculpt([[-.085,.001,.001],[-.07,.043,.029,.01],[-.035,.051,.035,.005],[.03,.046,.035],[.07,.037,.032],[.085,.001,.001]],16),
      detail: new T.SphereGeometry(1,12,8)
    };
    for(const g of Object.values(shapes)){if(!g.getAttribute("color")){const col=new Float32Array(g.getAttribute("position").count*3).fill(1);g.setAttribute("color",new T.BufferAttribute(col,3));}}
    const hp=shapes.hair.getAttribute("position");
    for(let i=0;i<hp.count;i++){const z=hp.getZ(i),y=hp.getY(i);if(z>.025&&y<.045)hp.setY(i,y+(.045-y)*Math.min(1,(z-.025)/.075));}
    hp.needsUpdate=true;shapes.hair.computeVertexNormals();shapes.hair.computeBoundingSphere();
    const fabrics = new Map();
    function fabric(color) {
      if (!fabrics.has(color)) fabrics.set(color, new T.MeshStandardMaterial({ color, roughness: .85, vertexColors:true }));
      return fabrics.get(color);
    }
    function part(shape, color) {
      return new T.Mesh(shapes[shape], fabric(color));
    }
    function makeStudent(jacket = 0x4b2e83) {
      const g = new T.Group();
      const body = part("body", jacket); body.position.y = 1.0; body.scale.set(1, 1.18, 1);
      const head = part("head", "#f1c9a5"); head.position.y = 1.65; head.scale.set(1,1,1);
      const hair = part("hair", "#1d1d22"); hair.position.y = 1.69; hair.scale.set(1,1,1);
      const legL = new T.Group(); legL.position.set(-.115, .36, 0);
      const hip = new T.Group(); hip.name = "hip"; hip.position.y = .39;
      const thigh = part("legSegment", "#2b3240"); thigh.position.y = -.175;
      const knee = new T.Group(); knee.name = "knee"; knee.position.y = -.35;
      const shin=thigh.clone(); shin.scale.set(.86,1,.86); knee.add(shin);
      const shoe=part("shoe","#26292e");shoe.position.set(0,-.35,.035);knee.add(shoe);
      hip.add(thigh, knee); legL.add(hip);
      const legR = legL.clone(); legR.position.x = .115;
      const bag = part("bag", "#e8e3d5"); bag.position.set(0, 1.08, -.23);
      const armL = new T.Group();
      armL.position.set(-.245, 1.39, 0); armL.rotation.order = "YXZ";
      const sleeve = part("sleeve", jacket); sleeve.position.y = -.19;
      const elbow = new T.Group(); elbow.name = "elbow"; elbow.position.y = -.38;
      const cuff = part("cuff", jacket); cuff.position.y = -.14;
      const hand = part("hand", "#f1c9a5"); hand.name = "fist"; hand.position.y = -.36;
      elbow.add(cuff, hand); armL.add(sleeve, elbow);
      const armR = armL.clone(); armR.position.x = -armL.position.x;
      // Meter-scale avatar, approximately 1.75 m tall.
      g.scale.setScalar(1.75 / (hair.position.y + .18));
      const torso = new T.Group();
      const neck = new T.Mesh(new T.CylinderGeometry(.065,.075,.16,8),fabric("#f1c9a5")); neck.position.y=1.50;neck.geometry.setAttribute("color",new T.BufferAttribute(new Float32Array(neck.geometry.getAttribute("position").count*3).fill(1),3));
      torso.add(body, neck, head, hair, bag, armL, armR);
      function detail(parent,color,x,y,z,sx,sy,sz){
        const mesh=part("detail",color);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);parent.add(mesh);return mesh;
      }
      // Face: eyes, brows, nose bridge, mouth, ears and jaw silhouette.
      for(const side of [-1,1]){
        detail(torso,"#e2b592",side*.12,1.65,-.002,.025,.047,.022);
        detail(torso,"#eee6db",side*.048,1.666,.108,.026,.011,.009);
        detail(torso,"#302923",side*.048,1.666,.116,.011,.010,.005);
        detail(torso,"#292329",side*.048,1.692,.109,.031,.007,.007);
      }
      detail(torso,"#e6b895",0,1.63,.124,.023,.035,.025);
      detail(torso,"#99645c",0,1.586,.105,.033,.007,.006);
      // Jacket zipper, collar, belt and bag straps remain readable from chase camera.
      detail(torso,"#c4cbd0",0,1.10,.145,.008,.245,.009);
      for(const side of [-1,1]){
        const strap=detail(torso,"#353b40",side*.155,1.13,.116,.026,.265,.018);
        strap.rotation.z=-side*.07;
        detail(torso,"#25384d",side*.115,.94,.128,.050,.014,.009);
      }
      detail(torso,"#252c34",0,.755,.015,.177,.052,.118);
      detail(torso,"#d4d8d9",-.10,1.28,.139,.035,.023,.010);
      const figure = new T.Group(); figure.add(torso, legL, legR); g.add(figure);
      // KAIST faces +Z; the UW movement and camera convention faces -Z.
      figure.rotation.y = Math.PI;
      figure.position.y = .008; // Neutral sole rests on the existing UW ground anchor.
      g.userData = { legL, legR, body, bag, armL, armR, torso, figure,
        hips: [hip, legR.getObjectByName("hip")], knees: [knee, legR.getObjectByName("knee")], hipRestY:.39, legLink:.35,
        elbowL: elbow, elbowR: armR.getObjectByName("elbow") };
      g.traverse(o => { if (o.isMesh) o.castShadow = true; });
      return g;
    }
    // Visual animation only; preserve collision root and vehicle choreography.
    const humanGait = (mesh, phase, run, air, amount) => {
      const r=mesh.userData;if(!r?.hips||!r?.knees)return;
      const m=Math.max(0,Math.min(1,amount)),s=Math.sin(phase),c=Math.cos(phase);
      const a=(run?.78:.48)*m;
      r.legL.rotation.x=-s*a;r.legR.rotation.x=s*a;
      for(let i=0;i<2;i++){const wave=i?s:-s;r.knees[i].rotation.x=(.10+Math.max(0,wave)*(.62+(run?.35:0)))*m;}
      r.torso.rotation.x=(run?.19:.045)*m;
      r.torso.rotation.y=.075*s*m;
      r.torso.position.y=(.012+.020*Math.abs(c))*m + (1-m)*.006*Math.sin(performance.now()*.0025);
      r.armL.rotation.x=s*a*.85;r.armR.rotation.x=-s*a*.85;
      r.elbowL.rotation.x=-(run?.95:.25)*m;r.elbowR.rotation.x=-(run?.95:.25)*m;
      r.armL.rotation.z=.055;r.armR.rotation.z=-.055;
      if(air){r.legL.rotation.x=-.55;r.legR.rotation.x=-.28;r.knees[0].rotation.x=.85;r.knees[1].rotation.x=.55;r.torso.rotation.x=.13;r.torso.rotation.y=0;r.torso.position.y=0;r.armL.rotation.x=-.42;r.armR.rotation.x=-.30;r.elbowL.rotation.x=-.65;r.elbowR.rotation.x=-.65;}
    };
    return jacket => {
      const mesh = makeStudent(jacket);
      mesh.userData.animate = (phase, amount, run = false, air = false) => humanGait(mesh, phase, run, air, amount);
      return mesh;
    };
}
export function createStudent(T, jacket = 0x4b2e83) {
  if (!factories.has(T)) factories.set(T, createStudentFactory(T));
  return factories.get(T)(jacket);
}
