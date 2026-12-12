// Seattle street surfaces, following the layered road approach in SNU/KAIST RPG.
// KAIST campus-roads.js (blob 540a997d362ac091fdeb71bc826bbce32d9b979f):
// reuse its clipped polygon fan and reversed map-coordinate winding.
// The Seattle adapter shares the existing KAIST DEM triangle clipper.
import {terrainClip,validParcelRing} from './landcover.js';
import {bindTerrainCloudShadow} from './seattle-sky.js';
export function appendStreetTriangles(dest,poly,height,offset,drape){
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const emit=ring=>{
  const p=ring.filter((v,i)=>Math.hypot(v[0]-ring[(i+ring.length-1)%ring.length][0],v[1]-ring[(i+ring.length-1)%ring.length][1])>1e-5);
  if(p.length<3)return;
  const start=dest.position.length/3;
  for(const [x,z] of p){dest.position.push(x,height(x,z)+offset,z);dest.uv.push(x*.5,z*.5);}
  for(let j=1;j<p.length-1;j++){
   const a=cross(p[0],p[j],p[j+1]);
   if(Math.abs(a)<1e-7)continue;
   if(a>0)dest.index.push(start,start+j+1,start+j);
   else dest.index.push(start,start+j,start+j+1);
  }
 };
 drape(poly,emit);
}

// Maintainer-authorized KAIST campus-roads.js makeWay (blob
// 5cb227c85e1e7312c2d4a200917fa165273721f0): triangulate a closed OSM
// highway area before draping. UW's existing KAIST-derived terrain clipper
// requires convex input, so clip each triangle rather than the concave ring.
// Only at-grade pedestrian areas are in scope; keep road routing unchanged.
export function appendPedestrianArea(T,dest,points,tags,height,offset,drape){
 if(!drape||tags.area!=='yes'||!['pedestrian','footway'].includes(tags.highway)||
    tags.footway==='crossing'||tags.indoor&&tags.indoor!=='no'||
    tags.bridge&&tags.bridge!=='no'||!exteriorStreet(tags)||
    !validParcelRing(points))return false;
 const outline=points.slice(0,-1);
 const triangles=T.ShapeUtils.triangulateShape(outline.map(v=>new T.Vector2(...v)),[]);
 if(!triangles.length)return false;
 for(const tri of triangles)appendStreetTriangles(dest,tri.map(i=>outline[i]),height,offset,drape);
 return true;
}

function addRibbonBend(dest,a,b,c,radius,height,offset,drape,inner=0,side=0){
 const ux=b[0]-a[0],uz=b[1]-a[1],vx=c[0]-b[0],vz=c[1]-b[1];
 const first=Math.hypot(ux,uz),second=Math.hypot(vx,vz);
 // Match the at-grade strip minimum: a short mapped leg still needs its outer join.
 if(first<.001||second<.001)return;
 const turn=Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz);
 if(Math.abs(turn)<.025||Math.abs(turn)>Math.PI-.05)return;
 if(side&&side!==-Math.sign(turn))return;
 // The inside edges already overlap. Close only the outside wedge.
 const angle=Math.atan2(uz,ux)-Math.sign(turn)*Math.PI/2;
 const pieces=Math.ceil(Math.abs(turn)/.38);
 const ring=[];
 for(let i=0;i<=pieces;i++){
  const arc=angle+turn*i/pieces;
  ring.push([b[0]+radius*Math.cos(arc),b[1]+radius*Math.sin(arc)]);
 }
 if(!inner){
  appendStreetTriangles(dest,[b,...ring],height,offset,drape);
 }else{
  // SNU roads.js arcPts/sidewalkStrip (blob 28f85758013625e041b5ce5da5a14b522f88b880):
  // reuse the same outside arc stations for the sidewalk and curb. Clip
  // each convex annular wedge separately; never fill the inner carriageway.
  const innerPoint=i=>{
   const arc=angle+turn*i/pieces;
   return [b[0]+inner*Math.cos(arc),b[1]+inner*Math.sin(arc)];
  };
  for(let i=0;i<pieces;i++)
   appendStreetTriangles(dest,[innerPoint(i),ring[i],ring[i+1],innerPoint(i+1)],height,offset,drape);
 }
}
// Maintainer-authorized reuse: yj-yu/kaist-rpg campus-roads.js,
// blob 540a997d362ac091fdeb71bc826bbce32d9b979f, pavementMaterial procedural aggregate + repair seal.
// No donor photo, texture, coordinates, or other data are copied.
export function roadGrain(){
    const size = 256,
      bytes = new Uint8Array(size * size * 4);
    let state = 0x31415926;
    const random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    for (let i = 0; i < bytes.length; i += 4) {
      const v = random(),
        g = 81 + 90 * (random() + random()) * 0.5 + (v > 0.94 ? 45 : v < 0.08 ? -32 : 0);
      bytes[i] = g;
      bytes[i + 1] = random() * 255;
      bytes[i + 2] = random() * 255;
      bytes[i + 3] = 255;
    }
    // A few repaired hairline cracks per tile, fading to the original aggregate at their ends.
    for (let n = 0; n < 7; n++) {
      let x = 25 + random() * 204,
        y = 25 + random() * 204,
        angle = random() * Math.PI * 2;
      for (let i = 0; i < 29; i++) {
        angle += (random() - 0.5) * 0.83;
        for (let j = 0; j < 3; j++) {
          x += Math.cos(angle) * 0.37;
          y += Math.sin(angle) * 0.37;
          const px = Math.floor(x),
            py = Math.floor(y);
          if (px > 1 && px < size - 2 && py > 1 && py < size - 2)
            bytes[(py * size + px) * 4 + 3] = 255 - Math.min(i, 29 - i, 6) * 21;
        }
      }
    }
    // Bake KAIST's grayscale aggregate and repair seal into an opaque map.
    // UW uses a shared MeshStandardMaterial instead of the donor shader.
    for(let i=0;i<bytes.length;i+=4){
      const gray=Math.round(bytes[i]*(.70+.30*bytes[i+3]/255));
      bytes[i]=bytes[i+1]=bytes[i+2]=gray;bytes[i+3]=255;
    }
    return {size,bytes};
}
// KAIST campus-roads.js (blob 5cb227c85e1e7312c2d4a200917fa165273721f0):
// bake its open-cell grass-paver branch into UW's existing road grain texture.
// World UVs repeat every 2 m; 7 x 5 cells approximate the donor .28 x .40 m.
// Pattern and colours are illustrative, not surveyed Seattle pavement.
export function grassPaverPixels(size,grain){
 const pixels=new Uint8Array(grain.length);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4;
  const cellX=Math.abs(((x+.5)*7/size)%1-.5);
  const cellY=Math.abs(((y+.5)*5/size)%1-.5);
  const grass=cellX<.26&&cellY<.31;
  const color=grass?[36,51,17]:[159,158,150];
  const grit=(grain[i]-128)/255;
  for(let c=0;c<3;c++)pixels[i+c]=Math.round(color[c]*(1+grit*(grass?.50:.32)));
  pixels[i+3]=255;
 }
 return pixels;
}
const WIDTH={motorway:14,trunk:12,primary:11,secondary:9,tertiary:7,residential:6,unclassified:6,living_street:5,service:4.2,footway:2.1,pedestrian:4,path:1.4,cycleway:2.8,track:3,steps:1.8};
const SURFACE={asphalt:'asphalt',concrete:'concrete','concrete:plates':'concrete',paving_stones:'pavers',brick:'brick',sett:'pavers',cobblestone:'pavers',pebblestone:'gravel',gravel:'gravel',fine_gravel:'gravel',compacted:'gravel',ground:'earth',dirt:'earth',unpaved:'earth',woodchips:'earth',wood:'wood',grass:'grass',grass_paver:'grassPaver'};
const BGT_PICTURED_BIKE_WAYS=new Set([384194395,537610610,339617607,370478189]);
const RAINIER_CROSSINGS=new Set([313298244,369723301]);
const N22_CROSSING=475752925;

// Reuse the dense-coordinate guard in the KAIST-derived landcover walkLine.
// Keep the donor makeWay minimum of two points, but preserve all valid UW
// vertices (including repeats) and reject an entire corrupt way rather than
// invent a connection across a missing OSM vertex.
// KAIST campus-roads.js makeWay (blob 5cb227c85e1e7312c2d4a200917fa165273721f0)
// rejects paths collapsed by its vertex filter. Reuse UW terrain.js's
// osmWaterwayLines non-coincident guard without altering any source vertices.
export function validStreetPath(points){
 if(!Array.isArray(points)||points.length<2)return false;
 for(const p of points)if(!Array.isArray(p)||p.length!==2||!Number.isFinite(p[0])||!Number.isFinite(p[1]))return false;
 return points.some(p=>p[0]!==points[0][0]||p[1]!==points[0][1]);
}

// Adapt KAIST campus-roads.js makeWay (blob 5cb227c85e1e7312c2d4a200917fa165273721f0).
// Unlike its 4 cm filter, preserve every nonzero Seattle mapped segment.
export function streetRibbonPoints(points){
 return points.filter((p,i)=>!i||p[0]!==points[i-1][0]||p[1]!==points[i-1][1]);
}
export function n22CrossingProfile(roads){
 // SNU roads.js (blob 28f85758013625e041b5ce5da5a14b522f88b880)
 // separates bridge/layer surfaces; reuse UW's shared render eligibility
 // before enabling this photo-guided, at-grade tactile/raised geometry.
 const way=(Array.isArray(roads)?roads:[]).find(road=>road&&Number(road.id)===N22_CROSSING&&road.tags?.footway==='crossing'&&validStreetPath(road.points));
 if(!way||!renderableStreet(way.tags)||way.tags.highway!=='footway'||
    way.tags.area==='yes'||way.tags.indoor&&way.tags.indoor!=='no'||
    way.points?.length!==3)return null;
 if(crossingLayerKey(way.points[1],way.tags)!=='0|'+String(way.points[1]))return null;
 const [a,[x,z],b]=way.points;
 const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
 if(length<5||length>15)return null;
 const ux=(b[0]-a[0])/length,uz=(b[1]-a[1])/length;
 const across=(px,pz)=>(px-x)*ux+(pz-z)*uz;
 const along=(px,pz)=>(px-x)*-uz+(pz-z)*ux;
 const left=-across(...a),right=across(...b);
 // The existing straight-deck approximation is only valid when the mapped
 // middle node lies on the span, with room for both tactile pads. These
 // are model eligibility tolerances, not surveyed dimensions.
 if(left<1||right<1||Math.abs(along(...a))>.5||Math.abs(along(...b))>.5)return null;
 const top=1.45,edge=3.1,rise=.127;
 const lift=(px,pz)=>{
  const cross=across(px,pz),road=Math.abs(along(px,pz));
  if(cross< -left-.80||cross>right+.80||road>edge)return 0;
  const end=Math.min(1,(cross+left+.8)/.8,(right+.8-cross)/.8);
  return rise*Math.min(1,(edge-road)/(edge-top))*end;
 };
 const point=(u,v)=>[x+ux*u-uz*v,z+uz*u+ux*v];
 return {point,lift,left,right,top,edge,yaw:Math.atan2(-uz,ux)};
}

function addN22Surface(T,scene,profile,height,drape,wetness,concreteTexture){
 if(!profile||!drape)return;
 const {point,lift,left,right,top,edge,yaw}=profile;
 const group=new T.Group();
 group.name='N22 raised crossing and tactile paving';
 const base=(x,z)=>height(x,z)+lift(x,z);
 const make=(name,color,regions,offset,wetKind)=>{
  const datas={position:[],uv:[],index:[]};
  for(const [a,b,c,d] of regions){
   appendStreetTriangles(datas,[point(a,c),point(b,c),point(b,d),point(a,d)],base,offset,drape);
  }
  if(!datas.index.length)return;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(datas.position,3));
  geometry.setIndex(datas.index);geometry.computeVertexNormals();
  // SNU roads.js raised-deck pavement (blob 28f85758013625e041b5ce5da5a14b522f88b880)
  // shares adjoining pavement grain and wet response. Reuse the existing
  // KAIST-derived concrete texture and world-space UVs, not an asphalt map.
  // Paint and tactile paving retain their own untextured materials.
  if(wetKind==='concrete')geometry.setAttribute('uv',new T.Float32BufferAttribute(datas.uv,2));
  const material=new T.MeshStandardMaterial({color,roughness:.94,map:wetKind==='concrete'?concreteTexture:null});
  // Reuse the SNU roads.js applyWet response already registered for UW's
  // other concrete and white paint meshes (donor blob 28f85758013625e041b5ce5da5a14b522f88b880).
  // Tactile panels/domes have no confirmed material; keep their contrast unchanged.
  if(wetKind)wetness?.register(wetKind,material);
  const mesh=new T.Mesh(geometry,material);
  mesh.name=name;group.add(mesh);
 };
 make('Concrete crossing deck',0xadaa9e,[
  [-left,right,-top,top],[-left-.8,-left,-top,top],[right,right+.8,-top,top],
 ],.062,'concrete');
 make('Sloped approaches to crossing',0x99978d,[
  [-left,right,-edge,-top],[-left,right,top,edge],
 ],.062,'concrete');
 const bars=[];
 for(let u=-left+.25,i=0;u<right-.15;u+=.78,i++){
  if(i%3!==2)bars.push([u,Math.min(u+.32,right),-1.04,1.04]);
 }
 make('Paired white crosswalk bars',0xf0efe7,bars,.069,'white');
 const pads=[-left+.12,right-.59];
 make('Tactile warning panels',0xc99125,pads.map(u=>[u,u+.47,-1.08,1.08]),.073);
 const domes=new T.InstancedMesh(new T.SphereGeometry(.022,8,5),
  new T.MeshStandardMaterial({color:0xe0a736,roughness:.88}),pads.length*5*19);
 const marker=new T.Object3D();
 let index=0;
 for(const u of pads)for(let row=0;row<5;row++)for(let col=0;col<19;col++){
  const [x,z]=point(u+.047+row*.094,-.99+col*.11);
  marker.position.set(x,base(x,z)+.077,z);
  marker.scale.set(1,.44,1);marker.rotation.y=yaw;
  marker.updateMatrix();domes.setMatrixAt(index++,marker.matrix);
 }
 domes.computeBoundingSphere();domes.name='Tactile warning domes';group.add(domes);
 scene.add(group);
}

function crossingStyle(tags){
 const marking=tags['crossing:markings'];
 if(marking)return marking;
 return tags.crossing==='zebra'?'zebra':null;
}

// Directly reuse the upstream campus schema's tunnel flag:
 // KAIST tools/build_campus.py (blob 29c06fb21ae0208cf1993948851c16927cdf867b)
 // and SNU tools/build_campus.py (blob f1fb7e958aa456ca32654ac65bac639a36836540).
 // Both exclude these ways from outdoor surfaces; keep the OSM inventory,
 // bridge handling and navigation unchanged. A covered way alone is not buried.
 // KAIST campus-roads.js makeWay (blob 5cb227c85e1e7312c2d4a200917fa165273721f0)
 // also excludes indoor ways. In UW's raw OSM tags, explicit indoor=no
 // means outdoors; reuse this guard for surfaces and crossing clearance alike.
export function exteriorStreet(tags={}){
 return !['yes','building_passage'].includes(tags.tunnel)&&
  (!tags.indoor||tags.indoor==='no');
}

// KAIST campus-roads.js makeWay (blob 5cb227c85e1e7312c2d4a200917fa165273721f0)
// recognises both footway and cycleway crossing tags. For Seattle, reuse
// UW's existing white crossing renderer only for the supported mapped styles;
// leave unmarked and other bicycle crossing surfaces intact.
export function markedCycleCrossing(tags){
 return tags.highway==='cycleway'&&tags.cycleway==='crossing'&&/^(zebra|ladder|lines)(:|$)/.test(crossingStyle(tags)??'');
}

// SNU roads.js (blob 28f85758013625e041b5ce5da5a14b522f88b880)
// separates different OSM layers and bridges when matching nearby roads.
// Apply that guard to shared-node crossing paint gaps. Missing layer is
// the OSM default (0); malformed layers must not match another surface.
function crossingLayerKey(point,tags){
 if(tags.bridge&&tags.bridge!=='no')return null;
 const raw=String(tags.layer??'0');
 if(!/^[+-]?\d+$/.test(raw)||!Number.isSafeInteger(Number(raw)))return null;
 return Number(raw)+'|'+String(point);
}

// SNU roads.js (blob 28f85758013625e041b5ce5da5a14b522f88b880)
// filters underground, construction and incomplete ways before creating road
// features. Share UW's existing render eligibility with crossing paint gaps.
function renderableStreet(tags){
 return !!tags.highway&&exteriorStreet(tags)&&
  !['proposed','construction','raceway','corridor','elevator'].includes(tags.highway);
}
// Reuse the existing SNU-derived layer guard for DEM-only decorations.
function groundDecorationStreet(tags,deck){
 return !deck&&renderableStreet(tags)&&crossingLayerKey([0,0],tags)==='0|0,0'&&
  (!tags.indoor||tags.indoor==='no')&&(!tags.area||tags.area==='no')&&
  (!tags.tunnel||tags.tunnel==='no');
}

// Preserve the reviewed Rainier Vista sign layout only on its mapped
// at-grade footway. The signs use terrain height, not a bridge deck.
export function rainierCrossingSignPoses(road,deck=null){
 const {id,points,tags={}}=road;
 if(!RAINIER_CROSSINGS.has(Number(id))||!groundDecorationStreet(tags,deck)||
    tags.highway!=='footway'||tags.footway!=='crossing'||points?.length!==3||
    !points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))return [];
 const [a,[x,z],b]=points,length=Math.hypot(b[0]-a[0],b[1]-a[1]);
 if(length<=.1||Math.hypot(x-a[0],z-a[1])<=.1||Math.hypot(b[0]-x,b[1]-z)<=.1)return [];
 const dx=(b[1]-a[1])/length,dz=(a[0]-b[0])/length;
 // A middle node beyond either endpoint is not a valid crossing anchor.
 const along=((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/length;
 if(along<=0||along>=length)return [];
 return [-1,1].map(sign=>({x:x+dx*sign*2.65,z:z+dz*sign*2.65,yaw:Math.atan2(dx,dz)}));
}

function streetSegmentMinimum(drape,deck,tags){
 return drape&&!deck&&(!tags.bridge||tags.bridge==='no')?.001:.05;
}
function crossingClearances(roads,bridgeDecks,drape){
 const points=new Map();
 for(const {id,points:ring,tags={}} of roads){
  // SNU roads.js separates crossings on bridges from surface roads. A
  // reviewed UW deck remains elevated even if refreshed OSM tags omit bridge.
  if(bridgeDecks.get(String(id))?.deck)continue;
  if(!renderableStreet(tags)||(tags.footway!=='crossing'&&!markedCycleCrossing(tags))||tags.bridge&&tags.bridge!=='no')continue;
  if(!/^(zebra|ladder|lines)(:|$)/.test(crossingStyle(tags)??''))continue;
  const setback=(markedCycleCrossing(tags)?streetVisualWidth(tags):(mappedRoadWidth(tags.width)||WIDTH.footway))*.65+.24;
  // Only endpoints of segments that can actually emit crossing paint.
  const minimum=streetSegmentMinimum(drape,null,tags);
  for(let i=1;i<ring.length;i++){
   const a=ring[i-1],b=ring[i];
   if(Math.hypot(b[0]-a[0],b[1]-a[1])<minimum)continue;
   for(const p of [a,b]){
    const key=crossingLayerKey(p,tags);
    if(key!==null)points.set(key,Math.max(points.get(key)??0,setback));
   }
  }
 }
 return points;
}

// SNU roads.js allowed/line (blob 28f85758013625e041b5ce5da5a14b522f88b880):
// clearance follows the road station, not just its immediately adjacent segment.
// UW adapts that interval rule to its existing per-way ribbons in two linear
// sweeps. Existing gap widths, layer matching, bridge exclusions and paint
// phase remain unchanged. No source vertices or surveyed dimensions are added.
export function crossingPaintMargins(points,gapAt,minimum){
 const gaps=points.map(p=>gapAt(p)||0),lengths=points.slice(1).map((p,i)=>{
  const length=Math.hypot(p[0]-points[i][0],p[1]-points[i][1]);
  return length>=minimum?length:0;
 });
 const left=gaps.slice(),right=gaps.slice();
 const last=points.length-1;
 const closed=last>1&&points[0][0]===points[last][0]&&points[0][1]===points[last][1];
 for(let pass=0;pass<(closed?2:1);pass++){
  // SNU station intervals are continuous along a road chain. For an
  // exactly closed OSM way, the first and last station share a vertex.
  // A second sweep carries the same clearance across that artificial seam.
  if(pass){left[0]=Math.max(left[0],left[last]);right[last]=Math.max(right[last],right[0]);}
  for(let i=1;i<=last;i++)left[i]=Math.max(left[i],left[i-1]-lengths[i-1]);
  for(let i=last-1;i>=0;i--)right[i]=Math.max(right[i],right[i+1]-lengths[i]);
 }
 return lengths.map((length,i)=>[left[i],length-right[i+1]]);
}

// The UW reference shows slim, double-sided signs on the centerline before its crossings.
function addCrossingSigns(T,scene,poses,height){
 if(!poses.length||typeof document==='undefined')return;
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=384;
 const pen=canvas.getContext('2d');
 pen.fillStyle='#edf32e';pen.fillRect(0,0,128,384);
 pen.fillStyle='#fffaf2';pen.fillRect(12,85,104,215);
 pen.strokeStyle='#302c20';pen.lineWidth=4;pen.strokeRect(12,85,104,215);
 pen.textAlign='center';pen.fillStyle='#181d1b';pen.font='bold 25px sans-serif';
 pen.fillText('STATE',64,37);pen.fillText('LAW',64,68);
 pen.beginPath();
 for(let i=0;i<8;i++){
  const angle=(i+.5)*Math.PI/4,x=64+38*Math.cos(angle),y=134+38*Math.sin(angle);
  if(i===0)pen.moveTo(x,y);else pen.lineTo(x,y);
 }
 pen.closePath();pen.fillStyle='#b52825';pen.fill();
 pen.fillStyle='#fffdf4';pen.font='bold 23px sans-serif';pen.fillText('STOP',64,142);
 pen.fillStyle='#181d1b';pen.font='bold 22px sans-serif';pen.fillText('FOR',64,190);
 pen.beginPath();pen.arc(64,214,9,0,Math.PI*2);pen.fill();
 pen.lineWidth=8;pen.lineCap='round';
 for(const [[ax,ay],[bx,by]] of [[[64,229],[60,253]],[[60,253],[47,282]],[[60,253],[79,281]],[[63,231],[47,247]],[[63,231],[81,246]]]){
  pen.beginPath();pen.moveTo(ax,ay);pen.lineTo(bx,by);pen.stroke();
 }
 pen.font='bold 19px sans-serif';pen.fillText('WITHIN',64,329);pen.fillText('CROSSWALK',64,354);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const sign=new T.PlaneGeometry(.29,.87);
 const signMat=new T.MeshStandardMaterial({map,roughness:.92});
 const base=new T.BoxGeometry(.36,.045,.49);
 const baseMat=new T.MeshStandardMaterial({color:0x2e3030,roughness:1});
 const group=new T.Group();group.name='Rainier Vista crossing signs';
 for(const {x,z,yaw} of poses){
  const y=height(x,z)+.065;
  for(const face of [-1,1]){
   const panel=new T.Mesh(sign,signMat);
   panel.position.set(x+Math.sin(yaw)*face*.012,y+.5,z+Math.cos(yaw)*face*.012);
   panel.rotation.y=yaw+(face===1?0:Math.PI);group.add(panel);
  }
  const plate=new T.Mesh(base,baseMat);plate.position.set(x,y,z);plate.rotation.y=yaw;group.add(plate);
 }
 scene.add(group);
}

export function mappedRoadWidth(value) {
 const match=String(value??'').trim().match(/^(\d+(?:\.\d+)?)\s*(m|ft|feet|')?(?:\s*(\d+(?:\.\d+)?)\s*(?:in|"))?$/i);
 if(!match||match[3]&&!/^(ft|feet|')$/i.test(match[2]??''))return 0;
 const metric=/^(ft|feet|')$/i.test(match[2]??'')?Number(match[1])*.3048+Number(match[3]??0)*.0254:Number(match[1]);
 return metric>0&&metric<50?metric:0;
}

// Reuse the KAIST campus-roads.js makeWay service-width defaults (blob
// 5cb227c85e1e7312c2d4a200917fa165273721f0, lines 550-558).
// These are visual estimates, not surveyed Seattle widths. Retain UW's
// explicit metric/imperial width precedence and all other road defaults.
export function streetVisualWidth(tags){
 const mapped=mappedRoadWidth(tags.width);
 if(mapped)return mapped;
 const kind=tags.highway||'';
 // KAIST campus-roads.js makeWay (blob 5cb227c85e1e7312c2d4a200917fa165273721f0):
 // lanes * 3.05 + .4 for one or two lanes. Limit the estimate to mapped
 // at-grade one-way connector ramps; leave ambiguous lanes and decks intact.
 // Share the SNU-derived direction adapter with lane paint, including
 // implicit OSM roundabouts when a supported lane count is mapped.
 if(/^(motorway|trunk|primary|secondary|tertiary)_link$/.test(kind)&&
    streetDirection(tags)!==0&&
    (!tags.bridge||tags.bridge==='no')&&exteriorStreet(tags)&&
    tags.width==null&&['1','2'].includes(String(tags.lanes))){
  return Number(tags.lanes)*3.05+.4;
 }
 // KAIST makeWay (blob 5cb227c85e1e7312c2d4a200917fa165273721f0):
 // missing-lane connector default is 3.7 m. Apply it only to explicitly
 // one-way, at-grade connectors with explicit no-parking on both sides.
 // This is a visual estimate, not a measured Seattle carriageway width.
 if(/^(motorway|trunk|primary|secondary|tertiary)_link$/.test(kind)&&
    streetDirection(tags)!==0&&tags.width==null&&tags.lanes==null&&
    (tags['parking:both']==='no'||tags['parking:lane:both']==='no_parking')&&
    ['bridge','tunnel','indoor','covered','area'].every(k=>!tags[k]||tags[k]==='no')&&
    (!tags.layer||tags.layer==='0')&&!tags.junction&&
    !Object.keys(tags).some(k=>/^(shoulder|width:|lanes:|turn:lanes)/.test(k)||
      k.startsWith('parking')&&!((k==='parking:both'&&tags[k]==='no')||
        (k==='parking:lane:both'&&tags[k]==='no_parking'))||
      k.startsWith('cycleway')&&!['no','separate'].includes(tags[k]))){
  return 3.7;
 }
 // KAIST makeWay uses lane count before the road-class default. Extend the
 // pinned formula to ordinary Seattle one-way roads only where two or fewer
 // lanes are explicitly mapped and no mapped parking/shoulder/deck complicates
 // the estimate. Preserve service subtypes and all ambiguous geometry.
 if(/^(primary|secondary|tertiary|residential|unclassified|living_street|service)$/.test(kind)&&
    streetDirection(tags)!==0&&tags.width==null&&
    ['1','2'].includes(String(tags.lanes))&&!tags.service&&
    (!tags.bridge||tags.bridge==='no')&&(!tags.tunnel||tags.tunnel==='no')&&
    (!tags.indoor||tags.indoor==='no')&&(!tags.area||tags.area==='no')&&
    (!tags.covered||tags.covered==='no')&&(!tags.layer||tags.layer==='0')&&
    !Object.keys(tags).some(k=>/^(parking|shoulder|width:|lanes:)/.test(k))){
  return Number(tags.lanes)*3.05+.4;
 }
 // KAIST campus-roads.js makeWay (blob 5cb227c85e1e7312c2d4a200917fa165273721f0):
 // three or more mapped lanes use 3.12 m per lane + .4 m. Limit this
 // visual estimate to ordinary at-grade one-way arterials with no mapped
 // additional cycle lanes, parking, shoulders, or width breakdown.
 if(/^(primary|secondary|tertiary)$/.test(kind)&&
    streetDirection(tags)!==0&&tags.width==null&&
    ['3','4'].includes(String(tags.lanes))&&!tags.service&&!tags.junction&&
    ['bridge','tunnel','indoor','area','covered'].every(k=>!tags[k]||tags[k]==='no')&&
    (!tags.layer||tags.layer==='0')&&
    !Object.keys(tags).some(k=>/^(parking|shoulder|width:|lanes:|busway)/.test(k)||
      k.startsWith('cycleway')&&!['no','separate'].includes(tags[k]))){
  return Number(tags.lanes)*3.12+.4;
 }
 if(kind==='service'){
  if(tags.service==='driveway')return 3.35;
  if(tags.service==='parking_aisle')return 4.5;
 }
 // KAIST makeWay, same pinned blob above: separately mapped sidewalks.
 if(kind==='footway'&&tags.footway==='sidewalk')return tags.segregated==='yes'?3.5:2.35;
 return WIDTH[kind]||WIDTH[kind.replace(/_link$/,'')]||3;
}

// Adapt KAIST campus-roads.js laneLines (blob 5cb227c85e1e7312c2d4a200917fa165273721f0):
// its missing-lanes one-way branch does not invent a divider. UW needs a
// positive lane count for sharrow offsets, so use one lane in that case.
// Keep the existing two-way class fallback and eight-lane rendering cap.
// Reuse SNU roads.js's signed direction and KAIST campus-roads.js's
// one-way lane paint branch. The Seattle raw-OSM adapter also recognizes
// the documented implicit direction of junction=roundabout.
// https://wiki.openstreetmap.org/wiki/Tag:junction%3Droundabout
// OSM highway=motorway also implies one-way unless explicitly overridden.
// https://wiki.openstreetmap.org/wiki/Tag:highway%3Dmotorway
// https://wiki.openstreetmap.org/wiki/Link_(highway)
// Do not infer direction for motorway_link or junction=circular alone;
// explicit directions and unresolved reversible/alternating tags win.
export function streetDirection(tags){
 if(tags.oneway==='-1')return -1;
 if(['yes','1','true'].includes(tags.oneway))return 1;
 return tags.oneway==null&&(tags.junction==='roundabout'||tags.highway==='motorway')?1:0;
}
// Share the existing KAIST-derived raw OSM integer guard with directional
// lane splits. Number() alone accepts hexadecimal, exponents and blanks.
function positiveLaneCount(value){
 const raw=String(value);
 return /^[1-9]\d*$/.test(raw)&&Number.isSafeInteger(Number(raw))?Number(raw):0;
}
export function streetLaneCount(tags){
 const oneWay=streetDirection(tags)!==0;
 // Apply the existing KAIST-derived one-way integer guard to both directions.
 // Raw OSM values such as '3;4' or '3.5' are not a resolved lane count.
 // Keep the class fallback rather than inventing paint from a numeric prefix.
 const explicit=positiveLaneCount(tags.lanes);
 return Math.max(1,Math.min(8,explicit||(oneWay?1:/primary|secondary|tertiary|residential/.test(tags.highway||'')?2:1)));
}

export function roadSurface(tags,motor) {
 // KAIST campus-roads.js makeWay (blob 5cb227c85e1e7312c2d4a200917fa165273721f0):
 // path/track default to dirt; rock and unhewn cobbles select stone.
 // Reuse UW's existing paver material as a stone proxy. Preserve explicit
 // known surface tags; a missing surface is a visual estimate, not a survey.
 const mapped=Object.hasOwn(SURFACE,tags.surface)?SURFACE[tags.surface]:null;
 if(mapped)return mapped;
 if(['rock','unhewn_cobblestone','stepping_stones'].includes(tags.surface))return 'pavers';
 if(!tags.surface&&!motor&&['path','track'].includes(tags.highway))return 'earth';
 return motor||tags.highway==='cycleway'?'asphalt':'concrete';
}

function drawSharrow(dest,center,along,height,drape){
 const outward=[along[1],-along[0]];
 const paint=(a,b,stroke=.075)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),x=-dz/len*stroke/2,z=dx/len*stroke/2;
  const corners=[[a[0]+x,a[1]+z],[a[0]-x,a[1]-z],[b[0]-x,b[1]-z],[b[0]+x,b[1]+z]];
  const road=corners.map(([across,forward])=>[center[0]+outward[0]*across+along[0]*forward,center[1]+outward[1]*across+along[1]*forward]);
  appendStreetTriangles(dest,road,height,.088,drape);
 };
 for(const x of [-.33,.33])for(let i=0;i<10;i++){
  const a=i*Math.PI/5,b=(i+1)*Math.PI/5;
  paint([x+.24*Math.cos(a),-.48+.24*Math.sin(a)],[x+.24*Math.cos(b),-.48+.24*Math.sin(b)],.040);
 }
 for(const [a,b] of [[[-.33,-.48],[-.10,-.16]],[[-.10,-.16],[.11,-.48]],[[.11,-.48],[-.33,-.48]],[[.11,-.48],[.20,-.18]],[[.20,-.18],[.33,-.48]],[[-.25,-.15],[-.05,-.15]],[[.20,-.18],[.33,-.12]]])paint(a,b,.043);
 for(const z of [.16,.48]){paint([-.57,z],[0,z+.29],.12);paint([0,z+.29],[.57,z],.12);}
}

// Maintainer-authorized SNU roads.js attrOf/hasSide (blob 28f85758013625e041b5ce5da5a14b522f88b880).
// Seattle x points east and z south. The right normal of the stored OSM way
// is (-dz, dx), even for oneway=-1. Explicit side tags take precedence.
export function sidewalkSigns(tags,fallback=true){
 const hasSide=name=>{
  const explicit=tags["sidewalk:"+name];
  if(explicit)return explicit==="yes";
  const both=tags["sidewalk:both"];
  if(both)return both==="yes";
  if(tags.sidewalk)return tags.sidewalk===name||tags.sidewalk==="both"||tags.sidewalk==="yes";
  return fallback;
 };
 return [-1,1].filter(sign=>hasSide(sign===-1?"left":"right"));
}

// SNU roads.js laneCentre and right-hand normal (blob 28f85758013625e041b5ce5da5a14b522f88b880).
// UW keeps its existing approximate road widths; positive offset is right of the OSM way.
export function opposingLaneDivider(tags,lanes,width){
 const f=positiveLaneCount(tags['lanes:forward']),b=positiveLaneCount(tags['lanes:backward']);
 if(tags['lanes:both_ways']!=null&&String(tags['lanes:both_ways'])!=='0')return 0;
 if(Number.isInteger(f)&&f>0&&f<lanes&&(tags['lanes:backward']==null||b===lanes-f))return width*(.5-f/lanes);
 if(tags['lanes:forward']==null&&Number.isInteger(b)&&b>0&&b<lanes)return width*(b/lanes-.5);
 // KAIST campus-roads.js laneLines (blob 5cb227c85e1e7312c2d4a200917fa165273721f0):
 // the opposing divider occupies floor(count/2), not an extra lane boundary.
 // Only use this visual fallback for an explicit, uncapped odd count with no
 // directional/shared-lane evidence; never treat it as a surveyed lane split.
 if(streetDirection(tags)===0&&lanes>=3&&lanes%2===1&&String(tags.lanes)===String(lanes)&&
    tags.oneway!=='reversible'&&tags.oneway!=='alternating'&&
    !Object.keys(tags).some(k=>/^(lanes:|turn:lanes:|oneway:)/.test(k)))
  return width*(Math.floor(lanes/2)/lanes-.5);
 return 0;
}

// Seattle-specific extension of the existing SNU lane offset and KAIST strip renderer.
// Only explicitly mapped two-way left-turn lanes qualify; no inferred widths.
// FHWA MUTCD 11th ed. §3B.05: solid outside, broken inside the shared lane.
// https://mutcd.fhwa.dot.gov/pdfs/11th_Edition/part3.pdf
export function sharedTurnBounds(tags,lanes,width){
 const f=positiveLaneCount(tags['lanes:forward']),b=positiveLaneCount(tags['lanes:backward']);
 if(streetDirection(tags)!==0||tags['lanes:both_ways']!=='1'||tags['turn:lanes:both_ways']!=='left'||!Number.isInteger(f)||!Number.isInteger(b)||f<1||b<1||f+b+1!==lanes||!Number.isFinite(width)||width/lanes<.5)return null;
 return [width*(b/lanes-.5),width*((b+1)/lanes-.5)];
}

// Adapt SNU hasSide precedence to mapped shared bicycle lanes; never paint the
// opposite side merely because one side is shared. OSM sides are way-relative.
export function sharrowDirections(tags){
 const direction=streetDirection(tags);
 const dirs=direction?[direction]:[1,-1];
 return dirs.filter(sign=>{
  const side=sign===1?'right':'left';
  return (tags['cycleway:'+side]||tags['cycleway:both']||tags.cycleway)==='shared_lane';
 });
}

// Reuse SNU station intervals and KAIST crossing paint exclusions.
// A bicycle symbol cannot be clipped like a dash. Retain its existing
// conservative 1.4 m station envelope, including at OSM segment ends.
export function sharrowFitsPaint(at,start,end){
 return at-1.4>=start&&at+1.4<end;
}

export function sharrowPose(a,ux,uz,at,sign,width,lanes){
 // SNU laneCentre: outside edge minus half one lane, signed by travel direction.
 const lane=lanes===1?0:sign*(width/2-width/lanes*.5);
 return {center:[a[0]+ux*at-uz*lane,a[1]+uz*at+ux*lane],along:[ux*sign,uz*sign]};
}

// Preserve the existing Seattle joint spacing and dimensions across OSM
// vertices. KAIST campus-roads.js paint (blob 5cb227c85e1e7312c2d4a200917fa165273721f0)
// drapes narrow paint bands; UW must also retain clipped fragments of a band
// that straddles a source segment. These are estimated visual seams.
export function concreteJointIntervals(distance,length,spacing){
 const intervals=[];
 const first=Math.max(1,Math.ceil((distance-.036)/spacing));
 for(let station=first*spacing;station-.016<distance+length;station+=spacing){
  const start=Math.max(0,station-distance-.016);
  const end=Math.min(length,station-distance+.036);
  if(end-start>1e-5)intervals.push([start,end]);
 }
 return intervals;
}

// SNU roads.js allowed/line and KAIST campus-roads.js laneLines both
// clip paint against crossing intervals without restarting its station phase.
// Retain the existing photo-guided UW trail dash length and period.
export function trailDashIntervals(distance,length,paintStart=0,paintEnd=length){
 const intervals=[];
 for(let j=-distance;j<length;j+=5.7){
  const start=Math.max(0,j,paintStart),end=Math.min(j+1.7,length,paintEnd);
  if(end>start)intervals.push([start,end]);
 }
 return intervals;
}

export function buildStreets(T,scene,roads,height=()=>0,ground=null,wetness=null,bridgeDecks=new Map(),raisedCrossing=null,skyUniforms=null){
 // Shared filter protects both crossing clearances and the actual mesh builder.
 // Leave the source inventory and routing untouched.
 roads=(Array.isArray(roads)?roads:[]).filter(r=>r&&validStreetPath(r.points));
 const bins={asphalt:[],concrete:[],pavers:[],brick:[],gravel:[],earth:[],wood:[],grass:[],grassPaver:[],curb:[],walk:[],joint:[],yellow:[],white:[],rail:[],railLower:[],railUpper:[],railPost:[]};
 const gp=ground?.attributes.position;
 const drape=gp?terrainClip([gp.getX(0),gp.getZ(0),gp.getX(gp.count-1),gp.getZ(gp.count-1)],ground):null;
 const surfaces=Object.fromEntries(Object.keys(bins).map(k=>[k,{position:[],uv:[],index:[]}]));
 const car=/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service)(?:_link)?$/;
 const crossingSigns=[];
 const crossingGaps=crossingClearances(roads,bridgeDecks,drape);
 const {size,bytes}=roadGrain();
 function surfaceTexture(pixels){
  const texture=new T.DataTexture(pixels,size,size);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
 }
 const concreteGrain=bytes.map((value,index)=>index%4===3?255:Math.round(195+value*.32));
 const concreteTexture=surfaceTexture(concreteGrain);
 const textures={asphalt:surfaceTexture(bytes),concrete:concreteTexture,walk:concreteTexture,curb:concreteTexture};
 if(drape&&roads.some(r=>r.tags?.surface==='grass_paver'&&exteriorStreet(r.tags)))textures.grassPaver=surfaceTexture(grassPaverPixels(size,bytes));
 // KAIST campus-roads.js laneLines (blob 5cb227c85e1e7312c2d4a200917fa165273721f0)
 // retains positive clipped paint intervals. Preserve narrow fragments of
 // Seattle's existing zebra bars and lane dashes at OSM vertices too; the
 // DEM polygon clipper rejects degeneracy, while box/bridge strips keep
 // their established minimum length.
 // KAIST makeWay drops near-duplicate input vertices; UW must keep short
 // mapped at-grade segments rather than dropping the entire strip and its
 // arc length. Use a 1 mm numerical guard for terrain-clipped pavement.
 function strip(type,a,b,width,offset=0,y=.035,tags={},deck=null){const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
 // KAIST campus-roads.js paint (blob 5cb227c85e1e7312c2d4a200917fa165273721f0)
 // retains clipped station intervals. SNU roads.js allowed/line (blob
 // 28f85758013625e041b5ce5da5a14b522f88b880) also excludes crossing gaps.
 // At-grade paint and joints use their exact clipped extent in the fallback,
 // without the ordinary ribbon's 8 cm overlap (which leaks into those gaps).
 const exactBand=['joint','white','yellow'].includes(type)&&!deck&&(!tags.bridge||tags.bridge==='no');
 if(l<(exactBand?1e-5:drape&&!deck&&type!=='rail'&&(!tags.bridge||tags.bridge==='no')?.001:.05))return;if(l>8){const n=Math.ceil(l/8);for(let i=0;i<n;i++)strip(type,[a[0]+dx*i/n,a[1]+dz*i/n],[a[0]+dx*(i+1)/n,a[1]+dz*(i+1)/n],width,offset,y,tags,deck);return;}const ox=-dz/l*offset,oz=dx/l*offset,ax=a[0]+ox,az=a[1]+oz,bx=b[0]+ox,bz=b[1]+oz,ha=deck?deck(ax,az):height(ax,az,tags),hb=deck?deck(bx,bz):height(bx,bz,tags);if(drape&&!deck&&type!=='rail'&&(!tags.bridge||tags.bridge==='no')){
  const wx=-dz/l*width/2,wz=dx/l*width/2;
  appendStreetTriangles(surfaces[type],[[ax+wx,az+wz],[ax-wx,az-wz],[bx-wx,bz-wz],[bx+wx,bz+wz]],height,y+.02,drape);
  return;
 }bins[type].push([(ax+bx)/2,(ha+hb)/2+y,(az+bz)/2,Math.atan2(dx,dz),width,Math.hypot(l,hb-ha)+(exactBand?0:.08),-Math.atan2(hb-ha,l)]);}
 for(const r of roads){const t=r.tags||{},kind=t.highway;if(!renderableStreet(t))continue;const motor=car.test(kind);const lanes=streetLaneCount(t);const w=streetVisualWidth(t);const deck=bridgeDecks.get(String(r.id))?.deck||null;
 // KAIST makeWay removes repeated stations before joining pavement.
 // Only collapse exact duplicates for at-grade ribbons; retain short mapped
 // segments, source coordinates, area outlines, crossings and reviewed decks.
 const points=drape&&!deck&&(!t.bridge||t.bridge==='no')&&t.area!=='yes'&&
  t.footway!=='crossing'&&!markedCycleCrossing(t)?streetRibbonPoints(r.points):r.points;
 const campusStreet=/^(?:(?:East |West )?Stevens Way|Memorial Way)\b/.test(t.name??'');
 const sharrowSigns=sharrowDirections(t);
 // SNU roads.js (blob 28f85758013625e041b5ce5da5a14b522f88b880)
 // keeps bridge and layer surfaces separate. Sharrows use the ground-only
 // DEM clipper, unlike ordinary lane paint which can follow a deck.
 const campusSharrow=drape&&motor&&sharrowSigns.length&&campusStreet&&groundDecorationStreet(t,deck);
 const trailPaint=BGT_PICTURED_BIKE_WAYS.has(Number(r.id))&&kind==='cycleway'&&t.surface==='asphalt'&&t.segregated==='yes';
 const paintMargins=(motor||trailPaint)&&!deck&&crossingGaps.size?
  crossingPaintMargins(points,p=>crossingGaps.get(crossingLayerKey(p,t)),streetSegmentMinimum(drape,deck,t)):null;
 const surface=roadSurface(t,motor);
 // A mapped plaza is a filled surface, not a perimeter road ribbon.
 // A reviewed deck is authoritative even if a refreshed OSM way loses its bridge tag.
 if(!deck&&appendPedestrianArea(T,surfaces[surface],points,t,height,.062,drape))continue;
 const concreteSidewalk=t.footway==='sidewalk'&&surface==='concrete';
 const oneWay=streetDirection(t)!==0;
 const center=opposingLaneDivider(t,lanes,w),sharedTurn=sharedTurnBounds(t,lanes,w);
 const crossing=t.footway==='crossing'||markedCycleCrossing(t),marking=crossingStyle(t);
 const zebra=/^(zebra|ladder)(:|$)/.test(marking??'');
 const edgeLines=/^(lines|ladder)(:|$)/.test(marking??'');
 let sharrowDistance=0,trailDistance=0,wayDistance=0;
 crossingSigns.push(...rainierCrossingSignPoses(r,deck));
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<streetSegmentMinimum(drape,deck,t))continue;
  // KAIST campus-roads.js makeWay (blob 5cb227c85e1e7312c2d4a200917fa165273721f0)
  // closes terminal road wedges with a fan. Reuse UW's narrower bend fan
  // at the shared endpoint of mapped circular junctions, not a full cap
  // that could encroach on a traffic island. No coordinate snapping.
  const next=points[i+1]??(motor&&['roundabout','circular'].includes(t.junction)&&
   t.area!=='yes'&&points.length>=4&&b[0]===points[0][0]&&b[1]===points[0][1]?points[1]:null);
  // KAIST campus-roads.js makeWay (blob 5cb227c85e1e7312c2d4a200917fa165273721f0)
  // builds the bridge ribbon independently of lane paint. A reviewed deck
  // must remain solid even if a refreshed OSM record acquires crossing tags.
  if(deck||!crossing||marking==='surface'){
   // At driveway mouths, keep the through street above overlapping access-way ribbons.
   const elevation=!motor?.042:/^(service|living_street)/.test(kind)?.027:.035;
   strip(surface,a,b,w,0,elevation,t,deck);
   if(drape&&!deck&&(!t.bridge||t.bridge==='no')&&next){
    addRibbonBend(surfaces[surface],a,b,next,w/2,height,elevation+.02,drape);
   }
  }
  const point=at=>[a[0]+dx*at/len,a[1]+dz*at/len];
  if(crossing&&!(raisedCrossing&&drape&&Number(r.id)===N22_CROSSING)){
   if(zebra){
    const spacing=.78;
    const paired=marking.endsWith(':paired');
    const split=marking==='zebra:double';
    const first=Math.max(0,Math.floor((wayDistance-.35)/spacing));
    for(let stripe=first;;stripe++){
     const j=.35+stripe*spacing-wayDistance;
     if(j>=len)break;
     if(paired&&stripe%3===2)continue;
     const start=Math.max(0,j),end=Math.min(j+.34,len);
     if(end<=start)continue;
     if(split)for(const side of [-1,1]){
      strip('white',point(start),point(end),w*.37,side*w*.255,.071,t,deck);
     }
     else strip('white',point(start),point(end),w*.9,0,.071,t,deck);
    }
   }
   if(edgeLines)for(const side of [-1,1])strip('white',a,b,.13,side*w*.46,.071,t,deck);
  }
  const campusConcrete=campusStreet&&motor&&surface==='concrete';
  const nearCampus=Math.abs(a[0]+b[0])<950&&Math.abs(a[1]+b[1]+170)<1300;
  if(!deck&&(campusConcrete||concreteSidewalk&&nearCampus)){
   const spacing=campusConcrete?4.5:1.8;
   if(!t.bridge||t.bridge==='no'){
    for(const [start,end] of concreteJointIntervals(wayDistance,len,spacing)){
     strip('joint',point(start),point(end),w*.97,0,campusConcrete?.039:.045,t);
    }
   }else for(let at=spacing-wayDistance%spacing;at<len;at+=spacing){
    strip('joint',point(Math.max(0,at-.016)),point(Math.min(len,at+.036)),w*.97,0,campusConcrete?.039:.045,t);
   }
  }
  const [paintStart,paintEnd]=paintMargins?.[i-1]??[0,len];
  if(trailPaint){
   for(const [start,end] of trailDashIntervals(trailDistance,len,paintStart,paintEnd)){
    strip('yellow',point(start),point(end),.083,0,.071,t,deck);
   }
   trailDistance=(trailDistance+len)%5.7;
  }
  if(campusSharrow){
   const ux=dx/len,uz=dz/len;
   for(let at=12+(r.id%9)-sharrowDistance;at<len-1.4;at+=37){
    if(!sharrowFitsPaint(at,paintStart,paintEnd))continue;
    for(const sign of sharrowSigns){
     const pose=sharrowPose(a,ux,uz,at,sign,w,lanes);
     drawSharrow(surfaces.white,pose.center,pose.along,height,drape);
    }
   }
   sharrowDistance=(sharrowDistance+len)%37;
  }
  if(deck){
   // Maintainer-authorized KAIST campus-roads.js border (blob
   // 5cb227c85e1e7312c2d4a200917fa165273721f0): two open steel rails,
   // at +.48/+1.08 m, with posts spaced 2.35 m apart. UW retains its
   // reviewed straight-span deck plane and existing collision corridor.
   // Generic visual proxy, not a measured or photo-verified railing.
   for(const side of [-1,1]){
    const offset=side*(w/2-.08);
    strip('railLower',a,b,.11,offset,.062+.48+.055/2,t,deck);
    strip('railUpper',a,b,.11,offset,.062+1.08+.085/2,t,deck);
    // Reviewed spans have exactly two points. Include both end posts.
    const stations=[0];
    for(let at=2.35;at<len-.12;at+=2.35)stations.push(at);
    stations.push(len);
    for(const at of stations){
     const [px,pz]=point(at),x=px-dz/len*offset,z=pz+dx/len*offset;
     bins.railPost.push([x,deck(x,z)+.062+1.11/2,z,Math.atan2(dx,dz),.11,.11,0]);
    }
   }
  }else if(t.bridge&&t.bridge!=='no'){strip('rail',a,b,.16,w/2-.08,.72,t);strip('rail',a,b,.16,-w/2+.08,.72,t)}
  // SNU roads.js attrOf/hasSide: explicit OSM sidewalks override the fallback.
  // Retain UW's previous default classes; do not invent sidewalks on service roads.
  const sidewalkFallback=/primary|secondary|tertiary|residential/.test(kind);
  if(motor)for(const sign of sidewalkSigns(t,sidewalkFallback)){
   strip('walk',a,b,1.7,sign*(w/2+.85),.065,t,deck);
   strip('curb',a,b,.15,sign*(w/2+.075),.09,t,deck);
   // Same world-space UVs, DEM heights and offsets as the existing strips.
   // Only connect the exterior of an eligible surface-road bend.
   if(drape&&!deck&&(!t.bridge||t.bridge==='no')&&next&&!crossing&&t.area!=='yes'){
    addRibbonBend(surfaces.walk,a,b,next,w/2+1.7,height,.085,drape,w/2,sign);
    addRibbonBend(surfaces.curb,a,b,next,w/2+.15,height,.11,drape,w/2,sign);
   }
  }
  if(motor&&lanes>=2&&!oneWay&&!/service|living_street/.test(kind)&&t['lane_markings']!=='no'&&paintEnd>paintStart){
   if(sharedTurn){
    for(const [index,boundary] of sharedTurn.entries()){
     const outward=index===0?-1:1;
     strip('yellow',point(paintStart),point(paintEnd),.10,boundary+outward*.10,.07,t,deck);
     for(let j=-(wayDistance%9);j<len;j+=9){
      const start=Math.max(paintStart,j),end=Math.min(j+3,paintEnd);
      if(end>start)strip('yellow',point(start),point(end),.10,boundary-outward*.10,.07,t,deck);
     }
    }
   }else for(const offset of [center-.10,center+.10])strip('yellow',point(paintStart),point(paintEnd),.10,offset,.07,t,deck);
  }
  // KAIST campus-roads.js laneLines (blob 5cb227c85e1e7312c2d4a200917fa165273721f0)
  // skips service-road paint unless supported by appearance evidence.
  // Extend KAIST's living_street guard to shared-space streets as well as
  // UW's existing driveway/parking-aisle exceptions. Lane counts describe
  // capacity, not paint. Preserve Seattle alleys and explicit marking evidence.
  const unconfirmedAccessPaint=(kind==='living_street'||kind==='service'&&['driveway','parking_aisle'].includes(t.service))&&
   t.lane_markings==null&&!Object.keys(t).some(k=>k.startsWith('turn:lanes'));
  if(motor&&(oneWay||lanes>=3)&&t['lane_markings']!=='no'&&!unconfirmedAccessPaint){
   for(let lane=1;lane<lanes;lane++){
    const off=w*(lane/lanes-.5);
    if(!oneWay&&(sharedTurn?sharedTurn.some(boundary=>Math.abs(off-boundary)<.25):Math.abs(off-center)<.25))continue;
    for(let j=-(wayDistance%9);j<len;j+=9){
     const start=Math.max(paintStart,j),end=Math.min(j+3,paintEnd);
     if(end>start)strip('white',point(start),point(end),.10,off,.075,t,deck);
    }
   }
  }
  wayDistance+=len;
 }
 }
 const colors={asphalt:0x81848a,concrete:0xb6b3aa,pavers:0xb1a192,brick:0x9e6250,gravel:0xa3977f,earth:0x877257,wood:0x947b5d,grass:0x768954,grassPaver:0xffffff,curb:0xc6c2b8,walk:0xaaa79e,joint:0x89877e,yellow:0xf3c44e,white:0xf1f0e9,rail:0x6c7379,railLower:0x6c7379,railUpper:0x6c7379,railPost:0x6c7379};
 for(const [kind,list] of Object.entries(bins)){if(!list.length)continue;const mat=new T.MeshStandardMaterial({color:kind==='grassPaver'?0x878c78:colors[kind],roughness:.95,map:kind==='grassPaver'?null:textures[kind]??null});wetness?.register(kind,mat);bindTerrainCloudShadow(T,mat,skyUniforms);const mesh=new T.InstancedMesh(new T.BoxGeometry(1,({rail:1.05,railLower:.055,railUpper:.085,railPost:1.11}[kind]??.04),1),mat,list.length),o=new T.Object3D();list.forEach(([x,y,z,yaw,w,l,pitch],i)=>{o.position.set(x,y,z);o.rotation.set(pitch,yaw,0,'YXZ');o.scale.set(w,1,l);o.updateMatrix();mesh.setMatrixAt(i,o.matrix)});mesh.computeBoundingSphere();mesh.name='Street '+kind;scene.add(mesh)}
 for(const [kind,s] of Object.entries(surfaces)){
  if(!s.index.length)continue;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(s.position,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(s.uv,2));
  geo.setIndex(s.index);geo.computeVertexNormals();geo.computeBoundingSphere();
  const mat=new T.MeshStandardMaterial({color:colors[kind],roughness:.95,map:textures[kind]??null,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  wetness?.register(kind,mat);bindTerrainCloudShadow(T,mat,skyUniforms);const mesh=new T.Mesh(geo,mat);mesh.name='DEM-draped street '+kind;scene.add(mesh);
 }
 addCrossingSigns(T,scene,crossingSigns,height);
 addN22Surface(T,scene,raisedCrossing,height,drape,wetness,concreteTexture);
 return bins;
}
