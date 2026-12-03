# Anderson Hall exterior references

The building shell follows [OpenStreetMap way 52325619](https://www.openstreetmap.org/way/52325619). The local map center is `[29.711, 360.346]` and the estimated ridge height is 21.3 m. Shape and façade placement were checked against photographs and historic elevations. The southern curtain wall represents the completed renovation at the level of its overall volume and framing.

| Reference | Model features checked |
|---|---|
| [Joe Mabel, north oblique 01](https://commons.wikimedia.org/wiki/File:University_of_Washington_-_Anderson_Hall_01.jpg), [north entrance 02](https://commons.wikimedia.org/wiki/File:University_of_Washington_-_Anderson_Hall_02.jpg), and [opposite oblique 03](https://commons.wikimedia.org/wiki/File:University_of_Washington_-_Anderson_Hall_03.jpg), May 2023 | Paired cross-gabled end pavilions, Gothic leaded windows, five shallow-arched central bays, slate roof, layered stone entry arch |
| [UW Anderson Hall landmark nomination, 2022](https://facilities.uw.edu/files/media/ah_nomination_220926-web.pdf#page=57), photos on page A.17 and elevations on pages A.43–A.45 | South courtyard's lowered floor, flanking masonry, stone window surrounds, service elevations and roof outline |
| [UW College of the Environment, 2026 reopening](https://environment.uw.edu/news/2026/04/historic-anderson-hall-re-opens-its-doors-after-major-renovation/) and [Lease Crutcher Lewis completion coverage](https://lewisbuilds.com/news-insights/breathing-new-life-into-uws-anderson-hall-through-progressive-design-build-delivery/) | Restored north elevation and completed two-story south curtain wall |
| [UW Facilities renovation project](https://facilities.uw.edu/projects/past-projects/anderson-hall-renovation), south design rendering | Approximate location and pattern of the glazed entrance and canopy |

The original brick and slate textures are generated in the Blender script. Photographs were used for visual comparison. The side elevations, stone tracery and exterior heights are approximations. The south rendering records the design intent, and exact installed south hardware and landscaping are outside the model's coverage. From the repository root, `blender --background --python-exit-code 1 --python tools/buildings/build_anderson_hall.py -- ../anderson-final` creates the editable model, GLB and both elevation previews.
