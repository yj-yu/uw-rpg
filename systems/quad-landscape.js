import {bindTerrainCloudShadow} from './seattle-sky.js';
import {drapeTriangles,validParcelRing,treeSectorLOD} from './landcover.js';
import {addCherryTwigs} from '../districts/quad/twig-detail.mjs';
import {createQuadBloomLOD} from '../districts/quad/bloom-lod.mjs';
import {applyQuadBarkDetail} from '../districts/quad/bark-detail.mjs';
import {addFloweringCherryGrove,cherryPetals} from './flowering-cherry.js';

import {toQuad,visibleWalkPolygons} from '../districts/quad/walk-boundary.mjs';
import {brickMortarAt,brickColorTint,brickReliefTexture} from '../districts/quad/brick-relief.mjs';
import {turfBlade} from '../districts/quad/turf-detail.mjs';
import {quadLawnTint} from '../districts/quad/lawn-tint.mjs';
import {applyQuadGroundNormals,stageQuadGroundHeights} from '../districts/quad/ground-normals.mjs';
import {quadPetalSurface,QUAD_LAWN_BIAS,QUAD_WALK_BIAS} from '../districts/quad/petal-surface.mjs';

const LAWN_IDS = new Set([
  835345013,835345014,835345015,835345016,835345017,835345018,835345019,835345020,
  835345021,835345022,835345023,835345024,835345025,835345026,835345030,835345031,
  835345032,835345033,835345034,835345035,835345036,835345037,835345040,835345041,
  835345045,835345049,835345050,835345054,
]);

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
  // KAIST world.js ground sampler (blob 2b63a75dbffd15c2d2af0101f857a861bf1af4d7).
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function groundTexture(T, paved) {
  const size = 128, pixels = new Uint8Array(size * size * 4);
  const random = randomSource(paved ? 1809 : 8402);
  const common = paved ? [153, 116, 102] : [103, 137, 70];
  // Preserve the original grass seed stream; the 128 brick slots affect paving only.
  const bricks = Array.from({length: paved ? (size/8)*(size/16) : 96}, () => random() * 41 - 20);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const mortar = brickMortarAt(x,y);
      const blade = paved ? 0 : turfBlade(x, y, size);
      const tint = paved
        ? brickColorTint(x,y,size,bricks,(random() - .5) * 14)
        : blade * 11 + (random() - .5) * 30;
      const base = paved && mortar ? [115, 103, 91] : common;
      pixels.set([base[0]+tint, base[1]+tint, base[2]+tint, 255], 4 * (y * size + x));
    }
  }
  return diffuseTexture(T, size, pixels);
}

function groundCover(T, group, rings, height, ground, paved, skyUniforms) {
  if (!rings.length) return;
  const vertices = [], indices = [];
  for (const ring of rings) {
    const shape = new T.Shape();
    ring.forEach(([x,z],i) => i ? shape.lineTo(x,-z) : shape.moveTo(x,-z));
    shape.closePath();
    const part = new T.ShapeGeometry(shape).rotateX(-Math.PI/2);
    const offset = vertices.length / 3;
    vertices.push(...part.attributes.position.array);
    for (const i of part.index.array) indices.push(i + offset);
    part.dispose();
  }
  if (indices.length < 3) return;
  const source = new T.BufferGeometry();
  source.setAttribute('position', new T.Float32BufferAttribute(vertices,3));
  source.setIndex(indices);
  const draped = ground ? drapeTriangles(T,source,ground,height) : source;
  if (ground) source.dispose();
  const p = draped.attributes.position, uv = [], shade = [];
  if (!p.count || (draped.index && draped.index.count < 3)) { draped.dispose(); return; }
  // The park polygon covers the same DEM triangles below these individual lawns.
  // Separate their depth from the broader park mesh and the ordinary path strips.
  const bias = paved ? QUAD_WALK_BIAS : QUAD_LAWN_BIAS;
  const heights=stageQuadGroundHeights(p,height,bias);
  // Fail closed for this visual layer. Do not publish a partly invalid
  // vertex buffer or advertise an invisible layer to falling petals.
  if(!heights){draped.dispose();return;}
  for (let i = 0; i < p.count; i++) {
    const x=p.getX(i), z=p.getZ(i), [u,v]=toQuad([x,z]);
    p.setY(i,heights[i]);
    uv.push(u/(paved?1.63:4.3),v/(paved?1.44:4.3));
    if (paved) shade.push(1,1,1);
    else shade.push(...quadLawnTint(x,z));
  }
  draped.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  draped.setAttribute('color',new T.Float32BufferAttribute(shade,3));
  draped.computeVertexNormals();
  const brickSurface=paved?brickReliefTexture(T):null;
  const material = new T.MeshStandardMaterial({
    map:groundTexture(T,paved), roughness:.96, vertexColors:true, side:T.DoubleSide,
    // Visual-only shallow joint relief; no vertex displacement or collision changes.
    ...(brickSurface ? {bumpMap:brickSurface,roughnessMap:brickSurface,bumpScale:.012} : {}),
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:paved?-8:-4,
  });
  // Keep the same continuous DEM normal field as the surrounding terrain.
  applyQuadGroundNormals(T,draped,ground);
  bindTerrainCloudShadow(T,material,skyUniforms);
  const mesh=new T.Mesh(draped,material);
  mesh.name=paved ? 'Liberal Arts Quad brick walks' : 'Liberal Arts Quad mapped lawns';
  group.add(mesh);
  return true;
}

function yoshinoTree(node) {
  if (!Array.isArray(node?.point) || node.point.length !== 2 || !Number.isFinite(node.point[0]) || !Number.isFinite(node.point[1])) return false;
  const [u,v]=toQuad(node.point);
  const species=[node.tags?.species,node.tags?.['species:en']].filter(Boolean).join(' ');
  return u>17 && u<160 && v>-7 && v<50 && /yoshino|yedoensis/i.test(species);
}

/**
 * Author the Quad at its OSM position and give the stock landcover renderer
 * only the tree/lawn records it still needs to draw.
 */
export function addQuadLandscape(T,scene,data,height,blocked=()=>false,ground=null,skyUniforms=null) {
  const stats={trees:0,replacedTreeNodes:0,lawns:0,walkSegments:0,petals:0};
  if (!data.origin) return {landcoverData:data,stats};
  const landcoverData={...data};
  const grove=[], points=new Set();
  landcoverData.trees=(data.trees ?? []).filter(node=>{
    if (!yoshinoTree(node)) return true;
    stats.replacedTreeNodes++;
    const [x,z]=node.point, key=x+','+z;
    // Keep invalid DEM samples out of the entire instanced Yoshino batch.
    // Retain the mapped inventory and blocked-site policy; no new coordinates.
    if (!points.has(key) && !blocked(x,z,.8) && Number.isFinite(height(x,z))) {
      points.add(key);
      grove.push(node);
    }
    return false;
  });
  const lawns=[];
  landcoverData.areas=(data.areas ?? []).filter(area=>{
    if (!LAWN_IDS.has(Number(area.id)) || area.tags?.landuse!=='grass' || !validParcelRing(area.points)) return true;
    lawns.push(area.points);
    return false;
  });
  const walks=visibleWalkPolygons(data.roads);
  const group=new T.Group();
  group.name='Liberal Arts Quad landscape';
  const lawnDrawn=groundCover(T,group,lawns,height,ground,false,skyUniforms);
  const walkDrawn=groundCover(T,group,walks,height,ground,true,skyUniforms);
  const petalAnchors=addFloweringCherryGrove(T,group,grove,height,point=>{
    const [u,v]=toQuad(point);return v>0 && v<41 && u<49 ? .69 : .95;
  }, skyUniforms, mesh=>createQuadBloomLOD(T,mesh,treeSectorLOD),addCherryTwigs);
  applyQuadBarkDetail(T,group,diffuseTexture,randomSource);
  // Only falling petals contact the visible overlays; trunks, paths and
  // every collision/terrain consumer continue using the original DEM.
  const petalHeight=quadPetalSurface(height,lawnDrawn?lawns:[],walkDrawn?walks:[]);
  const petals=cherryPetals(T,group,grove,petalHeight,petalAnchors);
  if (group.children.length) scene.add(group);
  stats.trees=grove.length;
  stats.lawns=lawnDrawn?lawns.length:0;
  stats.walkSegments=walkDrawn?walks.length:0;
  stats.petals=petals?.count??0;
  return {landcoverData,stats,update:petals?.update};
}
