# Mary Gates Hall exterior references

The model uses [OpenStreetMap way 1491155057](https://www.openstreetmap.org/way/1491155057) for the shell outline. Its map center is `[15.306, 19.595]`. Roof heights, outdoor stairs and dimensions beyond the mapped outline are estimates.

| Reference | Observations used in the model |
|---|---|
| [Hartman-Cox Architects project gallery](https://www.hartmancox.com/mary-gates-hall-university-of-washington), overall and close photographs of Grant Lane | Three pointed, recessed arches with layered stone moldings, pier pinnacles, pale cast-stone window surrounds and grouped windows, one gabled pavilion opposite the paired gables |
| [Wonderlane, April 2008](https://commons.wikimedia.org/wiki/File:Mary_Gates_Hall,_April_2008.jpg), oblique Grant Lane view | Slate pitch, roof and masonry colors and contrast, arcade and side window proportions |
| [Hartman-Cox Architects project gallery](https://www.hartmancox.com/mary-gates-hall-university-of-washington), single-portico exterior view | Deep single-arch opening and a separate steep brick gable |
| [Martin Kraft, Drumheller Fountain view](https://commons.wikimedia.org/wiki/File:MK03243_University_of_Washington_Drumheller_Fountain.jpg), September 2013 | Fountain-side masonry height and repetitive light window surrounds |
| [UW Physics history](https://phys.washington.edu/uw-physics-history) and [Bassetti Architects renovation](https://www.bassettiarch.com/portfoliodetails/marygates) | Historic west and south wings, subsequent addition, central commons under a skylight |

The north entrance is the best documented elevation. The arrangement of less visible windows, the south and east roof valleys, the west portal placement and skylight framing are approximate. Masonry and slate textures are generated specifically for this model. The photographs were viewed for comparison.

From the repository root, `blender --background --python-exit-code 1 --python tools/buildings/build_mary_gates_hall.py -- ../mary-gates-final` creates the editable Blender file, GLB and both preview renders.
