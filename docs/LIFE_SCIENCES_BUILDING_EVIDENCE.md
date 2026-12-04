# UW Life Sciences Building exterior references

The model follows the attached greenhouse and main-building envelope from [OpenStreetMap way 522343055](https://www.openstreetmap.org/way/522343055). Its game center is `[-130.481, 315.620]`. The grading anchor `[-172.409, 306.291]` samples the lower Burke-Gilman approach. The highest coping in the model stands 27.36 m above that datum. The [Life Sciences Bike House](https://www.openstreetmap.org/way/762382399) is a separate map feature.

| Visually checked reference | Features used |
|---|---|
| [Perkins&Will west oblique](https://perkinswill.com/wp-content/uploads/2019/05/LSB_Hero-Image-02-scaled.jpg) and [west steps view](https://perkinswill.com/wp-content/uploads/2019/05/04_Life_Sciences_Building_cropped-1.jpg) | Warm north bar, mostly clear west atrium, visible communicating stair and landings, silver cantilever return |
| [Perkins&Will south elevation](https://perkinswill.com/wp-content/uploads/2019/05/03_Life_Sciences_Building_cropped.jpg) and [close photovoltaic wall view](https://perkinswill.com/wp-content/uploads/2019/05/10_Life_Sciences_Building_cropped.jpg) | Staggered two-part cantilever, continuous aluminum edges, dark soffits, perpendicular vertical glass fins and their visible attachments, exposed concrete at the trail grade |
| [Northshore Exteriors north entrance photo](https://www.northshoreext.com/portfolio-collections/my-portfolio/uw-life-sciences-building) | Warm vertical panels, black mullions and recessed glazed lobby behind the panel overhang |
| [UW Department of Biology greenhouse photos and visitor information](https://biology.washington.edu/uw-biology-greenhouse) | Attached greenhouse at the lower level, pale frame, shallow paired glass roof pitches and framed glazing |

The [architect's project description](https://perkinswill.com/project/university-of-washington-life-sciences-building/) and [Kawneer's installation case study](https://www.kawneer.com/projects/featured-projects/university-of-washington-life-sciences-building/) confirm the photovoltaic fins and glass-box atrium. Individual glazing pitches, roof equipment coordinates, and the less visible east elevations are approximate. The stair and greenhouse tables provide silhouettes visible through exterior glazing. The model contains original geometry and a generated panel texture. The photographs served as visual references.

From the repository root, `blender --background --python-exit-code 1 --python tools/buildings/build_life_sciences_building.py -- ../life-sciences-final` builds the editable source, GLB and two previews.
