# Suzzallo Library footprint

UW identifies Suzzallo Library as SUZ, campus map marker 975267. The original OpenStreetMap feature carries the same name and reference. Its geometry is a multipolygon. At relation version 15, way 222831555 is the outer boundary and way 222831556 is the inner boundary. The name belongs to the relation. [UW campus map](https://map.uw.edu/?id=2099#!m/975267?share) · [OSM relation and member roles](https://www.openstreetmap.org/relation/2955450)

At main commit `c61eae2`, neither member occurs in the 5,044 entries in `data/world.json` under `buildings`. Nearby way 222831554 is already named Allen Library. The Overpass query in `tools/import_world.py` selects building ways and misses the Suzzallo relation. The renderer and obstacle checks in `game.js` each consume a single ring per building.

A name-only edit has no matching footprint. To represent Suzzallo faithfully, preserve the relation identity and both member rings through import, rendering and collision. Use its inner ring as a hole so that the game does not fill or block the courtyard. Verify that Allen keeps its own footprint and name. This can be tested with the single relation before refreshing any other map data.

Map data © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright).
