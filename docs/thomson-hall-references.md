# Thomson Hall exterior references

The building uses the 21-vertex [OpenStreetMap footprint](https://www.openstreetmap.org/way/30896795) in `data/world.json`. The local ground origin corresponds to game coordinates `(158.979, -171.777)` in metres. Four masonry window tiers, the projecting stair bays and angled roof intersections follow the photographed elevations.

| Source | View | Details used |
| --- | --- | --- |
| [UW ADA Access Guide](https://www.washington.edu/admin/ada/thomson.htm) | HUB Yard and close King Lane entrance | Relative façade proportions, alternate quoins, stepped arch casing, glazing divisions and cast-stone tympanum. |
| [UW Event Services, The Quad](https://eventservices.uw.edu/spaces/quad/) | Along King Lane | Pale stone horizontal courses, grouped windows, low Tudor arch and reddish buff brick. |
| [UW Asian Languages](https://asian.washington.edu/news/2021/06/14/new-gift-support-students-studying-india-university-washington) | Grieg Garden | Tall entrance projection, ornate parapet below the green roof, adjacent brick gable and ornamental reliefs. |
| [Thomson Hall entrance photo on Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Thomson_Hall,_University_of_Washington.jpg) | Grieg Garden entry detail | Name tablet, round seal and vertical finials around the arched head. |
| [Seattle Mechanical Engineering Landmark Nomination, figure 55](https://seattle.gov/Documents/Departments/Neighborhoods/HistoricPreservation/Landmarks/CurrentNominations/LPBCurrentNom_UW%20Mechanical%20Eng.pdf#page=66) | Oblique corner, Sonja Molchany, 2016 | Paired green roof gables, the way they intersect the main roof, masonry returns and basement openings. |

Roofs, carving patterns, window spacing behind foliage and the grade at each entrance are estimated from the exterior evidence. The brick and roof shingle textures were generated in Blender and embedded in the model.

```powershell
blender --background --python tools/buildings/build_thomson_hall.py -- ../thomson-hall-review
```
