# Architecture Hall exterior references

Architecture Hall uses [OpenStreetMap way 49888203](https://www.openstreetmap.org/way/49888203) for its building outline. The public entrance faces east toward West Stevens Way. The model represents the post-2007 exterior.

| Reference | View | Details used |
| --- | --- | --- |
| [Hacker Architects' renovation portfolio](https://www.hackerarchitects.com/home/architecture-hall) | Straight-on Stevens Way facade | The four round brick columns under a raised entablature, projecting cornices, lower stairs, limestone-colored terra cotta, formal window groups, and recessed central door. |
| [UW College of Built Environments](https://be.uw.edu/spaces/architecture-hall/) | Oblique from the east | Return elevation, tall rectangular windows, parapet line, and pale masonry palette. |
| [Hacker Architects' renovation portfolio](https://www.hackerarchitects.com/education/architecture-hall) | Close view of the glazed court connection | Dark steel mullions and transoms, tall glazed addition, and the quieter cream brick backing wall. |
| [Eric Haley, UW Cities and Buildings Database, 2008](https://digitalcollections.lib.washington.edu/digital/collection/buildings/id/12181) | Rear oblique | Exterior egress stair and landing, blind auditorium bays, and shallow auditorium parapet. |
| [UW Facilities Historic Resource Addendum](https://facilities.uw.edu/files/media/architecture-hall-hra.pdf) | Building description and pre-renovation history | Beaux-Arts masonry, terra cotta details, studio skylights, and historic design of the added egress stairs. |

The photographs served as visual references. The GLB uses an original procedural masonry texture. Roof junctions, unseen return details, glass-link placement, sculpture relief, and dimensions are estimates.

From the repository root, rebuild with Blender 4.5 LTS.

```text
blender --background --python-exit-code 1 --python tools/buildings/build_architecture_hall.py -- ../architecture-hall-review
```
