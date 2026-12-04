# Hutchinson Hall exterior references

The asset is oriented to [OpenStreetMap way 222822504](https://www.openstreetmap.org/way/222822504). Its map center and ground anchor are `[100.834, -512.307]`. The entry steps account for the higher approach from Stevens Way while the shell extends below the datum near the lower south end. The copper tower finial reaches 25.72 m in the model.

| Visually checked source | Features used |
|---|---|
| [UW Historic Resources Addendum, original elevations and roof drawing](https://facilities.uw.edu/files/media/hutchison-hra-final-p-25-44-june-8-2012.pdf#page=2), pp. 26–28 | Footprint divisions, angled former small gymnasium, tower, entry link, triple cross-gables on the central hall, and lower former pool wing |
| [UW Historic Resources Addendum, 2012 photographs](https://facilities.uw.edu/files/media/hutchison-hra-final-p-25-44-june-8-2012.pdf#page=10), pp. 34–36 | Stevens Way composition, tower glazing and stonework, brick steps, former pool gable and the comparatively shallow Denny Field elevation |
| [UW School of Drama exterior photograph](https://drama.washington.edu/undergraduate-programs) and [UW accessibility entrance photo](https://www.washington.edu/admin/ada/hutchin.htm) | Weathered slate and brick tones, corner battlement faces, copper finial, glazed oak doors, cast-stone around the entry, and approach ramp |
| [UW Historic Resources Addendum, architectural description](https://facilities.uw.edu/files/media/hutchison-hra-final-p-1-24-june-8-2012.pdf#page=13), pp. 13–15 | Masonry materials, eight-sided tower roof, program-driven form, and removal of the original main roof skylight |

The supplied text and photographs guided the exterior only. Window details, individual carving, some roof planes, and grade transitions are approximate. Brick and slate are original generated textures.

From the repository root, `blender --background --python-exit-code 1 --python tools/buildings/build_hutchinson_hall.py -- ../hutchinson-final` generates the editable scene, GLB, and both preview renders.
