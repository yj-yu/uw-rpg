# Odegaard Undergraduate Library

The Blender model follows [OpenStreetMap way 26447602](https://www.openstreetmap.org/way/26447602), centered at `[-180.471, -154.888]` in game coordinates. The coping and skylight peak at about 15.75 m above the asset datum. The downhill west side extends below that datum. Facade dimensions and grades are estimates from photographs.

- [Joe Mabel's 2015 Red Square entry photograph](https://commons.wikimedia.org/wiki/File:University_of_Washington_-_Odegaard_Undergraduate_Library_01.jpg) shows the recessed glass doors, tall brick fins, and cast concrete shelves. It is available under CC BY-SA 3.0 or GFDL.
- The [UW College of Arts & Sciences oblique view](https://artsci.washington.edu/news/2021-08/hello-campus-weve-missed-you) shows the projecting stair cores, set-back center entrance, and brick infill panels wrapping the corner.
- [Jeff Yang's 2005 plaza view](https://commons.wikimedia.org/wiki/File:Building_II_on_UW_campus.jpg), CC BY 2.0, shows the stepped brick massing and repeated frame bays. The adjacent garage exhaust towers are separate structures.
- The [2014 George Washington Lane view](https://commons.wikimedia.org/wiki/File:University_of_Washington,_February_2014_-2.JPG) shows the extra exposed row of glazing down the grade.
- [Miller Hull's renovation case study](https://millerhull.com/project/odegaard-library/) confirms the new atrium skylight. Its external geometry is approximate.

The Blender and GLB files contain original procedural brick and concrete textures. No reference photos are packaged with the asset.

```text
blender --background --python-exit-code 1 --python tools/buildings/build_odegaard_library.py -- ../odegaard-review
```
