# Meany Hall exterior references

The building follows [OpenStreetMap way 26447608](https://www.openstreetmap.org/way/26447608). This asset depicts the current performing arts venue at the southwest corner of Red Square.

| Reference | View | Details modeled |
| --- | --- | --- |
| [University of Washington ADA access guide](https://www.washington.edu/admin/ada/meany.htm) | Main entrance close-up | Deep square entrance recess, vertical concrete fins, divided glass and double doors. |
| [UW Department of Dance](https://dance.washington.edu/facilities/meany-hall-katharyn-alvord-gerlich-theater) | Ground-level oblique | Concrete-framed openings perpendicular to each other, warm brick, and tall stage block behind the lobby. |
| [Meany Center rentals](https://meanycenter.org/visit/venues/meany-hall-rentals) | Skylight and fly-loft close-up | Triangular glazed clerestories, standing-seam sloped roof, dark brick headers, and diagonal brick diamonds. |
| [Eric Haley, UW Cities and Buildings Database](https://digitalcollections.lib.washington.edu/digital/collection/buildings/id/12203) | Northeast from Red Square | Position of the two concrete-fin openings and the adjacent lower wing. |
| [UW Center for an Informed Public](https://www.cip.uw.edu/2026/02/19/cip-faculty-appointments-2026/) and [KING 5 aerial](https://www.king5.com/article/news/health/coronavirus/university-of-washington-greek-row-seattle-wa/281-3d75a5ef-4c94-43a2-9676-7f6e1178aa10) | Higher-angle plaza and south approach | Taller fly loft behind the lower lobby, flat roof fields behind the silver standing-seam skirt, and the long upper south window band. |
| [Meany Center Studio Theatre](https://meanycenter.org/visit/venues/meany-hall-studio-theatre) | Entry description | A separate studio entrance on the east side below the plaza. |

The photographs were used for visual reference. The GLB includes an original procedural brick texture. Roof dimensions, fly-loft dimensions, the east studio approach, and details obscured by trees or roofs are approximations. Interior theater spaces are outside this asset's scope.

Run the builder from the repository root using Blender 4.5 LTS.

```text
blender --background --python-exit-code 1 --python tools/buildings/build_meany_hall.py -- ../meany-review
```
