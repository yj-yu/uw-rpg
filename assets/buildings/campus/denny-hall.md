# Denny Hall

The editable Blender model uses the [OpenStreetMap footprint for Denny Hall](https://www.openstreetmap.org/way/30861157). Its origin is at the footprint's vertex average in UW RPG world coordinates, `[-64.624, -373.029]`. Its roof finial is approximately 34.5 m above the asset datum. The elevation heights, roof profiles, and sash dimensions are visual estimates.

Two exterior photographs guided the model. The south lawn view establishes the three round-headed entrances, broad stair, curved projecting towers, two slate cones, stepped sandstone roof pediments, clock and central cupola. The north-east approach shows the low semicircular side bay, shaped roof dormers, and paired pale chimney stacks.

- [South lawn, Guywelch2000, February 2026, CC BY 4.0](https://commons.wikimedia.org/wiki/File:Denny_Hall_UW_Seattle_south_facade_2026.jpg)
- [North-east approach, Joe Mabel, May 2020, CC BY-SA 4.0 or GFDL](https://commons.wikimedia.org/wiki/File:Univ_of_Wash_Denny_Hall_12.jpg)

The ashlar and slate textures are original procedural tiles packed into the Blender file and embedded in the GLB. Photography is used as reference.

To regenerate the Blender file, GLB and two Eevee review views from the repository root, run:

```text
blender --background --python-exit-code 1 --python tools/buildings/build_denny_hall.py -- ../denny-review
```
