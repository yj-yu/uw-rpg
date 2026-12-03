# Guggenheim Hall visual references

The mesh uses [OpenStreetMap way 30924849](https://www.openstreetmap.org/way/30924849) for the mapped wall perimeter. The main entrance faces toward Drumheller Fountain and Rainier Vista. The west elevation was compared against the following photographs.

| Reference | View | Details used |
| --- | --- | --- |
| [Bassetti Architects' renovation portfolio](https://www.bassettiarch.com/portfoliodetails/guggenheim) | Oblique view along the western entrance front | Three steep cross gables, slate roof, paired projecting stone oriels, window spacing, warm brick palette, and parapet coping. |
| [Bassetti Architects' renovation portfolio](https://www.bassettiarch.com/portfoliodetails/guggenheim) | Opposing oblique and front-on entrance close-up | Recessed, layered arch surround, four oak doors with pointed glazing, carved piers, stone stairs, and gable window above the arch. |
| [University of Washington Department of Linguistics](https://linguistics.washington.edu/naclo-2023-university-washington) | Low-angle daylight view of the west wing | Oriel corbels, grouped cast-stone mullions, quatrefoil panels, and projecting roofline masonry. |

The photographs informed original geometry and custom brick and slate textures. They are excluded from the runtime asset. Window counts and details on the rear and return elevations, roof junctions, and building heights are visual estimates. The model depicts the exterior only.

From the repository root, rebuild using Blender 4.5 LTS.

```text
blender --background --python-exit-code 1 --python tools/buildings/build_guggenheim_hall.py -- ../guggenheim-review
```
