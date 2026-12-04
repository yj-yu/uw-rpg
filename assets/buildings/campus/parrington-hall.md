# Parrington Hall

The model uses the closed T-shaped [OpenStreetMap footprint 30922695](https://www.openstreetmap.org/way/30922695), including the two rounded wings and north stem. The game-space asset origin is `[-172.587, -269.934]`. The west edge of Memorial Way lies below the principal stair, whose approach datum is sampled at `[-159.392, -254.844]`. The front gable peaks at approximately 23.5 m above that point. The dimensions and grades are estimates from the mapped footprint and photographs.

| Direction | Photograph | Features represented |
| --- | --- | --- |
| Straight on after the 2020 renovation | [Hermanson Company project photograph](https://www.hermanson.com/projects/university-of-washington-parrington-hall-renovation/) | Central entrance, tall brick gable, four round-headed attic lights, metal dormers and the horizontal sandstone bands |
| Front oblique | [SAH Archipedia survey](https://sah-archipedia.org/buildings/WA-01-033-0085-05) | Depth of the entrance cross-gable, slate hips, stair and rounded wings |
| South-west, at sidewalk level | [Parrington Hall 03](https://commons.wikimedia.org/wiki/File:Univ_of_Wash_Parrington_Hall_03.jpg) | Curved red brick, recessed lower bays and the projecting eaves |
| North elevation | [Parrington Hall 04](https://commons.wikimedia.org/wiki/File:Univ_of_Wash_Parrington_Hall_04.jpg) | Hipped north stem, window arrangement and visible roof ventilators above the curved bays |
| Accessible side entry | [UW ADA guide, photographed at entrance 2](https://www.washington.edu/admin/ada/parring.htm) | Round-headed door and the handrailed approach |

The 2020 renovation retained the historic exterior. The model uses archival facade photos where the current project photos show limited angles. Temporary signage and interior detail are outside the exterior asset. Brick, sandstone and slate image maps are original procedural materials embedded in the GLB. The photographs provide visual reference.

```text
blender --background --python-exit-code 1 --python tools/buildings/build_parrington_hall.py -- ../parrington-review
```
