# Gowen Hall visual references

The asset uses Seattle's mapped outline as imported from [OpenStreetMap way 118781382](https://www.openstreetmap.org/way/118781382). Dimensions and roof intersections were estimated. The source photographs are reference only. The brick and slate textures are original, generated tiles.

| Reference | View | Details used |
| --- | --- | --- |
| [Eric Haley, University of Washington Cities and Buildings Database, 2008](https://digitalcollections.lib.washington.edu/digital/collection/buildings/id/12186/rec/5) | North elevation | Five tall reading-room bays, tracery, narrow stone shafts with collars, diamond relief panels, and the steep stone-banded gable. |
| [UW Libraries Special Collections, Todd Collection, 1933](https://digitalcollections.lib.washington.edu/digital/collection/todd/id/59/) | South oblique, historic | North and south elevations have different window proportions. This view informed the tall south window bands, base courses, and roof silhouette. Smith Hall was built later. |
| [LSJ/CHID 332 Gowen Hall study, Quad entrance slide](https://www.slideserve.com/hide/gowen-hall) | Quad oblique and entrance close-up | The prominent gable sits to the right in the courtyard view. The close-up shows stone steps, glazed oak double doors, and a deep stone surround. |

Trees obscure portions of the Quad elevation in the available photographs. Secondary windows, door position relative to the gable, the Smith Hall connection, and some roof details are approximate.

Run the builder from the repository root with Blender 4.5 LTS.

```text
blender --background --python-exit-code 1 --python tools/buildings/build_gowen_hall.py -- ../gowen-review
```
