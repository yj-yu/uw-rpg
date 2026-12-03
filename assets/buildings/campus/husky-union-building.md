# Husky Union Building

The outline follows [OpenStreetMap way 222822705](https://www.openstreetmap.org/way/222822705). The game-space origin is `[206.077, -34.225]` and the west gable peak is about 20.5 m above the model datum. The roof volumes, openings and approach grades are estimated from photographs.

- The [Alex Wu Architect project gallery](https://www.awu-arch.com/uw-hub) includes two exterior views. Benjamin Benschneider's plaza photograph shows the matching pointed arch doors, projecting sandstone oriel, triangular gable and long clerestory band. The Swimmer street photograph shows the multi-story curtain wall and horizontal shades of the modern addition.
- The [Coughlin Porter Lundeen modernization gallery](https://cplinc.com/project/uw-husky-union-building-modernization/) includes Benjamin Benschneider's dusk portal photograph and floating-ramp view. These show the exposed timber bracing, steel glazing rails, projecting canopy, entry stairs and accessible walkway.

Photographs are reference only. The model's brick texture is an original procedural tile and the glTF carries it as an embedded texture.

```text
blender --background --python-exit-code 1 --python tools/buildings/build_husky_union_building.py -- ../hub-review
```
