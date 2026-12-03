# Gerberding Hall

The editable Blender exterior follows [OpenStreetMap way 1491155050](https://www.openstreetmap.org/way/1491155050). Its game-space origin is `[-111.266, -38.555]`. The cast stone bell tower peaks at about 31.8 m. The stepped site datum, exterior heights, and ornamental scale are estimated from photos.

| View | Photo | Features represented |
| --- | --- | --- |
| Up toward the belfry | [Chetsford, 2018, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Gerberding_Hall.jpg) | Paired tall pointed louvers, castellated top, narrow corner pinnacles |
| Tower and green roof, oblique | [Ken Lund, 2007](https://commons.wikimedia.org/wiki/File:Gerberding_Hall,_University_of_Washington,_Seattle,_Washington.jpg) and [Administration Building view](https://commons.wikimedia.org/wiki/File:U_of_Washington_Admin_Building_01.jpg) | Pale cast stone, projecting belfry courses, main ridge and lower capped stair turret |
| Entrance close-up | [Administration Building entrance](https://commons.wikimedia.org/wiki/File:U_of_Washington_Admin_Building_entrance_01.jpg) | Pointed layered surround, shallow peaked hood, stone figure, pale paired doors |
| From the lower service drive | [Hoodline, exterior photograph](https://hoodline.com/2026/01/uw-students-swarm-gerberding-hall-in-anti-ice-campus-push/) | Angled wing, floor-spanning multi-light window groups, exposed lower row and small roof pinnacles |

The packaged stone and roof maps are original procedural textures. Photographs are used as visual references. Relief carving and secondary windows remain simplified.

```text
blender --background --python-exit-code 1 --python tools/buildings/build_gerberding_hall.py -- ../gerberding-review
```
