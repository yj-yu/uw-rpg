# Suzzallo Library west wing

The editable Blender scene covers the 1926 west wing facing Red Square. Its eleven window bays use paired tracery, six-lobed ornaments, and a lead grid. The lower level has eight stone window bays and three projecting gabled entrance portals. The portals have recessed reveals and paired doors behind the carved central columns. The ridge crest, turret silhouette, and railings were matched across views.

| Photograph | View | Model features checked |
|---|---|---|
| [Iamnoone069, 1 September 2023](https://commons.wikimedia.org/wiki/File:View_of_Suzzallo_Library_from_the_Red_Square.jpg) | Oblique west elevation looking east from Red Square | Pointed two-light windows, cusped tracery, roof slate, ornamental parapet, stepped piers |
| [Joe Mabel, 13 July 2009](https://commons.wikimedia.org/wiki/File:Entrance_of_Suzzallo_Library.jpg) | Close low-angle entrance | Triple arch depth, figures over the stone trumeaux, stair railings, paired inset doors |
| [A.Schneider83, 29 November 2014](https://commons.wikimedia.org/wiki/File:UW_Red_Square_Suzzallo_Library.JPG) | Distant full elevation from Red Square | Eleven bays, roof height relative to masonry, end turrets, three-bay entrance |

The [UW Libraries history](https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/) gives the reading room's 250-foot length and 52-foot width. The [UW annual report](https://finance.uw.edu/uwar/annualreport2002.pdf#page=27) confirms the eleven west windows. Those dimensions ground the scale. Exterior heights, roof and stair dimensions, individual carvings, and the short end returns are estimates. The model contains original geometry and materials. The reference photographs were viewed for comparison only.

From the repository root, `blender --background --python-exit-code 1 --python tools/buildings/build_suzzallo_facade.py -- ../suzzallo-multiview` builds the standalone west wing and two preview renders.

The fitted game model uses the mapped 65.917 m Red Square edge between OpenStreetMap nodes 2317750127 and 2317750102. The builder fits the standalone facade horizontally to that edge and preserves its estimated vertical proportions. West terrace stairs extend into the plaza. The game samples the DEM 4.5 m in front of the mapped edge for the model's vertical datum. The outer ring and courtyard come from [Suzzallo relation 2955450](https://www.openstreetmap.org/relation/2955450). The relation and [Allen Library way 222831554](https://www.openstreetmap.org/way/222831554) share the wall between nodes 2317750097 and 2317750117, with opposite perimeter directions. The game treats them as distinct buildings. The later wings have simplified exterior geometry and estimated windows and heights. No interior is represented.

Rebuild the fitted scene and its two review renders with `blender --background --python-exit-code 1 --python tools/buildings/place_suzzallo_library.py -- ../suzzallo-placement`.
