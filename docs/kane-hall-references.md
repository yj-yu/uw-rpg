# Kane Hall visual references

| View | Source | Modeled features |
|---|---|---|
| Red Square, nearly straight on | [Seattle UW Kane Hall I](https://commons.wikimedia.org/wiki/File:Seattle_UW_Kane_Hall_I.jpg) | Ten major concrete piers, seven infilled middle bays, two open end balconies, and broad stair |
| Plaza oblique, 23 January 2008 | [Cody Logan, UW kanehall](https://commons.wikimedia.org/wiki/File:UW_kanehall.jpg) | Concrete frame against brick end masses, smoke glazing, and timber entrance framing |
| Low oblique under the portico | [Zoshua Colah, Red Square image](https://images.unsplash.com/photo-1741636371823-52de696d395c?w=1200) | Depth of piers and door recesses, inclined balcony soffit, solid balusters, and horizontal casting joints |

The photo pixels are reference only. Brick and concrete use original repeating textures. The game uses [OpenStreetMap way 26447597](https://www.openstreetmap.org/way/26447597) for footprint and collision. Dimensions, roof equipment, and secondary elevations are approximate. The Red Square Campanile is a separate structure.

Rebuild with `blender --background --python-exit-code 1 --python tools/buildings/build_kane_hall.py -- ../kane-review`.
