// Original roof detail based on the UW Astronomy Department's observatory reference.
// https://astro.washington.edu/jacobsen-observatory
// Center and radius approximate the round north end of OSM way 54029691.
// The closed shutter, finish and proportions are illustrative.
import {bindTerrainCloudShadow} from './seattle-sky.js';

export function addJacobsenDome(T, scene, building, roofHeight, skyUniforms=null) {
  if (String(building.id) !== '54029691' || building.tags?.ref !== 'OBS' || !Number.isFinite(roofHeight)) return;
  // The source is a round northern end, joined to a long rectangular wing.
  // Suppress this local-space detail if the map origin or roof outline changes.
  const matches = (x,z) => building.points.some(p => Math.hypot(p[0]-x,p[1]-z) < .5);
  if (!matches(-95.21,-601.75) || !matches(-91.50,-597.31) || !matches(-96.98,-599.81)) return;
  const dome = new T.Group();
  dome.name = 'Jacobsen Observatory dome';
  dome.position.set(-94.2, roofHeight, -598.8);
  const shell = new T.MeshStandardMaterial({color: 0xc4c7c6, roughness: 0.76});
  const trim = new T.MeshStandardMaterial({color: 0x747d81, roughness: 0.8});
  for (const mat of [shell, trim]) bindTerrainCloudShadow(T, mat, skyUniforms);
  const radius = 2.88;
  const drum = new T.Mesh(new T.CylinderGeometry(radius, radius, 0.52, 24), trim);
  drum.position.y = 0.26;
  dome.add(drum);

  const hemisphere = new T.Mesh(new T.SphereGeometry(radius, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), shell);
  hemisphere.position.y = 0.52;
  dome.add(hemisphere);

  // A great-circle strip gives the closed shutter a raised edge over the crown.
  const shutter = new T.Mesh(new T.SphereGeometry(radius + 0.045, 3, 24,
    Math.PI / 2 - 0.12, 0.24, 0, Math.PI), trim);
  shutter.geometry.rotateZ(Math.PI / 2);
  shutter.geometry.rotateX(-Math.PI / 2);
  shutter.rotation.y = 0.35;
  shutter.position.y = 0.52;
  dome.add(shutter);
  scene.add(dome);
  return dome;
}
