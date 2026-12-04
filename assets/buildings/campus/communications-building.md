# Communications Building

The exterior uses [OpenStreetMap way 30896763](https://www.openstreetmap.org/way/30896763) at the game-space origin `[191.258, -218.450]`. [Entrance node 2317747189](https://www.openstreetmap.org/node/2317747189) anchors the carved portal on the northwestern courtyard frontage. The stair toe takes the terrain datum at `[191.449, -234.197]`. The green-gray slate roofs, relief carving, steps and exterior window dimensions are visual estimates.

| View | Photo reference | Features observed |
| --- | --- | --- |
| Courtyard elevation, oblique | [Stemper Architecture Collaborative, masonry restoration gallery](https://www.stemperac.com/projects/uw-communications-building-masonry) | Long recessed facade, stone bands, green roof, stepped gables, angled oriels and pale corner quoins |
| Portal, close | [UW College of Arts & Sciences](https://artsci.washington.edu/contact) | Broad terra-cotta arch, shield frieze, raised lettering, dark framed double doors and suspended lantern |
| Construction details and setback | [Stemper restoration gallery](https://www.stemperac.com/projects/uw-communications-building-masonry) | Coping blocks, older reddish brick, grouped stone-mullioned windows and deep reveals |
| Stevens Way, looking southwest | [Sammi Brie, November 16, 2024, CC0](https://commons.wikimedia.org/wiki/File:Communications_Building,_University_of_Washington.jpg) | Two pale stone arched doors, narrow center gable, centered upper window pairs and comparatively blank brick shoulders |

The photo pixels serve as visual reference. The GLB embeds separately generated brick, facing, and slate textures. Secondary windows and roof equipment are approximated.

```text
blender --background --python-exit-code 1 --python tools/buildings/build_communications_building.py -- ../communications-review
```
