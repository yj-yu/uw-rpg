# U District street furniture

This module renders mapped street furniture as batched, non-colliding Three.js instances. It contains no invented Seattle coordinates.

Supported kinds: traffic_signal, pedestrian_signal, street_sign, streetlight, bench, bicycle_rack, waste_bin, bollard.

Each record requires local metric x/z, kind, stable source and id, and optional yaw in radians. Convert longitude/latitude with the same Seattle projection as game.js. Never use Seoul or Daejeon coordinates.

## Integration

After the Seattle DEM sampler and OSM world are ready:

~~~js
import {createUdistrictStreetFurniture} from './systems/udistrict-street-furniture.mjs';
const furniture = createUdistrictStreetFurniture(THREE, mappedInventory, {
  bounds: mapBounds,
  heightAt: height
});
scene.add(furniture);
~~~

The integration owner should mount this after world construction and before the render loop. Do not populate it with guessed fixtures: connect a reviewed SDOT/OSM inventory export first. Mesh dimensions and colors are illustrative, not surveyed drawings.

## Provenance and limits

- Locations must come from public SDOT inventory or OSM features with stable source IDs.
- Retain source attribution with the generated inventory and OSM map.
- No Mapillary photos were inspected or used in this change.
- SNU/KAIST files remain read-only references. Their repository-wide licensing does not establish permission to copy source or non-CC0 assets; this is an original adapter.
- Geometry is decorative and excluded from collision. Existing mapped collision remains authoritative.
