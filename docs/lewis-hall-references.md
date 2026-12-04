# Lewis Hall exterior references

The asset models the restored Lewis Hall on the T-shaped outline from [OpenStreetMap way 56008700](https://www.openstreetmap.org/way/56008700). The principal entrance faces southwest toward the Liberal Arts Quad. The asset origin is at mapped center `[195.749, -425.043]` in local metres. Its ground anchor is at elevation zero in Blender, so the game places it at the terrain height sampled at that center.

| Reference | View | Details modeled |
| --- | --- | --- |
| [Washington DES, SHKS project portfolio, PDF page 20](https://des.wa.gov/sites/default/files/2023-10/2024-013-SHKS.pdf#page=20) | Front, close oblique, wider oblique, and exploded roof axonometric | Restored copper cresting and turret roofs, intersecting main hip and cross gable over the rear ell, minor gable roofs, composition shingles, gutters, and red brick. |
| [SHKS Architects, Lewis Hall renovation](https://shksarchitects.com/projects/university-of-washington-lewis-hall/) | Close oblique along the southwest façade | Bay facets around the turrets, the sandstone frieze, deep window returns, flat-roofed Doric porch, iron side rails, porch base opening and broad entrance stairs. |
| [UW Department of Applied Mathematics](https://amath.washington.edu/) | Opposite oblique across the lawn | Three front levels, the upper triplet above the porch, the corners of the side wing, and the relative height of the turret peaks and roof ridge. |
| [UW Facilities, Historic Resources Addendum, PDF page 7](https://facilities.uw.edu/files/media/lewis-hall-hra.pdf#page=7) | Historic written building description | Canted rear junctions, east and west stair-bay dormers, shallow rear roof, basement doors, double-hung wood sashes, and Tenino sandstone details. |

The portfolio's 2015 restoration images take precedence for the current roof condition. The HRA's earlier exterior describes a period when the turret roofs were absent. The exact roof angles, dimensions, secondary openings and rail ornament are approximate. All material textures were procedurally authored. No photograph pixels are included in the game asset.

Run the builder from the repository root in Blender 4.5 LTS.

```text
blender --background --python-exit-code 1 --python tools/buildings/build_lewis_hall.py -- ../lewis-hall-review
```
