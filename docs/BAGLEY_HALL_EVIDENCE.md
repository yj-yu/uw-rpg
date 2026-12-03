# Daniel Bagley Hall exterior references

The model follows [OpenStreetMap way 222825537](https://www.openstreetmap.org/way/222825537), with an H-shaped shell, east entrance above a lower west-side datum, and a flat roof. The game center is `[-61.448, 160.669]`. The grade sample `[-92.453, 181.504]` anchors the west entry datum. The historic report gives the east entrance parapet height as approximately 70 feet above local grade. The model rooftop equipment reaches 26.38 m above its west datum.

| Visually checked source | Details used |
|---|---|
| [UW Historic Resources Addendum, PDF pp. 13–14](https://facilities.uw.edu/files/media/bagley-hall-hra-final-0.pdf#page=13), plan and aerial view | H-shaped outlines, east wing and central core, copper perimeter edging, west metal parapet and interior rooftop equipment |
| [UW Historic Resources Addendum, PDF pp. 17–18](https://facilities.uw.edu/files/media/bagley-hall-hra-final-0.pdf#page=17), Johnson Partnership, 22 March 2013 | South plaza-facing wings and service elevations, cast-stone belts and rectangular steel-sash openings |
| [UW Historic Resources Addendum, PDF pp. 21–22](https://facilities.uw.edu/files/media/bagley-hall-hra-final-0.pdf#page=21), Johnson Partnership, 22 March 2013 | Western laboratory exhaust pipes and raised metal parapet, eastern penthouse and roof equipment |
| [UW Digital Collections northeast exterior, 1937–1940](https://digitalcollections.lib.washington.edu/digital/collection/uwcampus/id/35622/) | Raised central brick entrance block, three main window rows, cast-stone accents and twin arches |
| [UW accessibility guide entrance image](https://www.washington.edu/admin/ada/bagley.htm) and [Bayley Construction exterior project photograph](https://www.thebluebook.com/iProView/1318390/bayley-construction/subcontractors//construction-projects/bagley-hall-lab-university-of-washington-282827/) | Steps and low Tudor arch profile with recessed doors and lanterns, copper perimeter bands and adjacent Chemistry Building visible in the wider framing |

Bagley is the 1930s building in this asset. The adjacent 1995 Chemistry Building has its own [mapped way 30924790](https://www.openstreetmap.org/way/30924790). The brick texture is generated. Individual window dimensions, later mechanical layouts, and service doors are estimates. The archived and project photographs were used for visual comparison.

From the repository root, `blender --background --python-exit-code 1 --python tools/buildings/build_bagley_hall.py -- ../bagley-final` creates the editable scene, runtime GLB, and two preview renders.
