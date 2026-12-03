"""Build the Guggenheim Hall exterior with its Rainier Vista elevation."""

from math import cos, pi, sin
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_gowen_hall import Elevation, Geometry, gabled_roof, tiled_material
from build_smith_hall import footprint
from build_suzzallo_facade import arch_outline, material


OSM_ID = 30924849
EAVE = 15.0
RIDGE = 21.6
PROJECT = 'https://www.bassettiarch.com/portfoliodetails/guggenheim'
CLOSE_VIEW = 'https://linguistics.washington.edu/naclo-2023-university-washington'


def rose(edge, x, y, z, radius, surface, width=0.035):
    """Open four-lobe cast-stone ornament."""
    points = []
    for i in range(25):
        angle = pi * i / 12
        r = radius * (0.76 + 0.24 * cos(angle * 4))
        points.append((x + r * cos(angle), z + r * sin(angle)))
    edge.bars('Cast-stone quatrefoils', surface, points, y, width)


def west_window(edge, x, z, width, height, stone, glass, sash, lights=2):
    jamb = .16
    edge.box('Deep window stone surround', stone, x, -.06, z + height / 2, width, .17, height)
    edge.box('Window glazing', glass, x, -.151, z + height / 2, width - 2 * jamb, .023, height - 2 * jamb)
    for sign in (-1, 1):
        edge.box('Cast-stone jamb return', stone, x + sign * (width - jamb) / 2, -.22,
                 z + height / 2, jamb, .22, height)
    for y in (z + jamb / 2, z + height - jamb / 2):
        edge.box('Projecting lintel and sill', stone, x, -.22, y, width, .22, jamb)
    for i in range(1, lights):
        edge.box('Cast-stone mullions', stone, x + width * (i / lights - .5), -.219,
                 z + height / 2, .135, .177, height)
    for i in range(1, lights * 3):
        if i % 3:
            edge.box('Fine metal sash', sash, x + (width - 2 * jamb) * (i / (lights * 3) - .5), -.173,
                     z + height / 2, .038, .027, height - 2 * jamb)
    for i in (.24, .50, .73):
        edge.box('Fine metal cross bars', sash, x, -.173, z + i * height, width - 2 * jamb, .031, .038)


def gable(geometry, u0, u1, v, variant, brick, slate, stone, glass, sash):
    eave = EAVE - 0.16
    apex = RIDGE if variant == 'center' else RIDGE - 0.22
    width = u1 - u0
    edge = Elevation(geometry, Vector((u1, v)), Vector((u0, v)))
    gabled_roof(geometry, variant + ' cross gable slate', v - 11, v + 0.03, u0, u1,
                eave, apex, slate, reverse=True, open_end=True)
    profile = [(-width / 2, eave), (width / 2, eave), (0, apex)]
    edge.mesh(variant + ' gable masonry', brick, [(x, -0.035, z) for x, z in profile], [(0,1,2)])
    edge.bars('Cast-stone rake coping', stone, [profile[0], profile[2], profile[1]], -.17, .24)
    if variant == 'center':
        west_window(edge, 0, 12.13, 4.10, 3.53, stone, glass, sash, lights=3)
        edge.box('Gable dedication plaque', stone, 0, -.11, 16.55, 1.3, .16, 1.36)
        edge.box('Dedication inset', brick, 0, -.205, 16.55, 1.07, .038, 1.11)
        for i in range(7):
            rose(edge, (i - 3) * .55, -.385, 11.77, .195, stone)
    else:
        west_window(edge, 0, 13.87, 2.04, 2.42, stone, glass, sash)
        edge.box('Gable square panel', stone, 0, -.09, 16.85, 1.24, .18, 1.16)
        rose(edge, 0, -.216, 16.85, .38, stone, .075)


def oriel(edge, x, stone, carved_stone, glass, sash):
    width = 3.32
    edge.box('Oriel stone assembly', stone, x, -.55, 10.76, width, 1.08, 4.19)
    for z, w, depth, height in ((8.22,2.3,.50,.22), (8.46,2.7,.72,.23), (8.69,3.08,.98,.23),
                                (8.91,3.48,1.18,.20), (12.87,3.54,1.17,.22), (13.65,3.58,1.23,.24)):
        edge.box('Oriel bays and stepped corbels', stone, x, -depth / 2, z, w, depth, height)
    for i in range(3):
        u = x + (i - 1) * 1.08
        edge.box('Oriel tall glazing', glass, u, -1.119, 10.76, .87, .066, 2.97)
        edge.box('Oriel metal mullion', sash, u, -1.160, 10.76, .039, .041, 2.97)
        for z in (9.88, 10.61, 11.32):
            edge.box('Oriel metal transom', sash, u, -1.16, z, .89, .042, .042)
    for sign in (-1, 1):
        edge.box('Oriel side glazing', glass, x + sign * (width / 2 + .018), -.62, 10.76, .05, .74, 2.97)
    edge.box('Oriel parapet ground', carved_stone, x, -.95, 13.26, 3.36, .21, .59)
    for i in range(7):
        rose(edge, x + (i - 3) * .45, -1.085, 13.24, .191, stone)
        rose(edge, x + (i - 3) * .45, -1.147, 9.15, .163, stone)


def pointed_portal(edge, brick, stone, carved_stone, glass, sash, oak):
    courses = []
    for i in range(6):
        width = 5.60 - i * .25
        height = 7.78 - i * .165
        depth = -1.78 + i * .22
        points = [(x, z + .35) for x, z in arch_outline(width, height)]
        edge.bars('Six nested stone arch moldings', stone, points, depth, .17)
        courses.append([(x, depth, z) for x, z in points])

    n = len(courses[0])
    edge.mesh('Recessed arch tunnel', carved_stone, sum(courses, []),
              [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j)
               for i in range(len(courses) - 1) for j in range(n - 1)])
    edge.mesh('Arched entrance shadow', carved_stone, [(x, -.56, z) for x, _, z in courses[-1]],
              [tuple(reversed(range(n)))])
    for s in (-1, 1):
        x = s * 3.31
        edge.box('Entrance wing pier', brick, x, -.89, 4.48, 1.56, 1.77, 8.65)
        for z, w, h in ((.47,1.63,.22), (3.46,1.67,.30), (8.5,1.69,.26), (8.82,1.81,.24)):
            edge.box('Entrance carved pier banding', stone, x, -.98, z, w, 1.85, h)
        for u in (-.46, .46):
            edge.box('Entrance cast-stone pinnacles', stone, x + u, -1.95, 6.78, .174, .25, 2.08)
        edge.bars('Entrance crocketed gablets', stone, [(x-.65,5.22),(x,6.52),(x+.65,5.22)], -1.89, .14)
        rose(edge, x, -1.83, 5.87, .245, stone, .055)
        rose(edge, x, -1.97, 8.54, .184, stone, .045)
    edge.box('Portal lintel above arches', carved_stone, 0, -.76, 8.74, 5.65, 1.46, 1.04)
    edge.bars('Shaped dedication cornice', stone, [(-2.92,8.77),(0,9.37),(2.92,8.77)], -1.62, .18)
    for i in range(13):
        x = (i - 6) * .413
        rose(edge, x, -1.54, 8.62 + .42 * (1 - abs(x) / 2.7), .145, stone)
        top = 8.33 + .38 * (1 - abs(x) / 2.7)
        lower = 8.24 - 2.24 * (abs(x) / 2.7) ** 1.65
        edge.box('Carved vertical portal ribs', stone, x, -1.84,
                 (top + lower) / 2, .055, .088, top - lower)
    for i in range(4):
        x = (i - 1.5) * .96
        edge.box('Four-leaf oak entrance', oak, x, -.672, 1.74, .914, .18, 2.78)
        for name, width, height, z0, depth, trim in (
            ('Pointed oak door light', .59, 1.08, 1.76, -.775, oak),
            ('Upper vault glazing and tracery', .77, 2.42, 3.22, -.625, stone),
        ):
            points = [(x + u, z0 + z) for u, z in arch_outline(width, height)]
            edge.mesh(name, glass, [(u, depth, z) for u, z in points], [tuple(reversed(range(len(points))))])
            edge.bars(name + ' frame', trim, points + points[:1], depth - .01, .056)
        edge.box('Recessed door kickplate', sash, x, -.778, .53, .86, .046, .24)
        edge.box('Bronze door pull', sash, x + .27, -.791, 1.36, .06, .067, .37)
    for i in range(3):
        depth = 2.68 - i * .28
        edge.box('Broad stone entry steps', stone, 0, -depth / 2, (i + 1) * .075, 6.59, depth, (i + 1) * .15)


def build():
    center, points = footprint(OSM_ID)
    axis_u = (points[14] - points[1]).normalized()
    axis_v = Vector((-axis_u.y, axis_u.x))
    ring = [Vector((p.dot(axis_u), p.dot(axis_v))) for p in points]
    area = sum(a.x * b.y - a.y * b.x for a, b in zip(ring, ring[1:] + ring[:1]))
    if area < 0:
        ring.reverse()
    g = Geometry(axis_u, axis_v)
    brick = tiled_material('Warm tapestry brick', [
        (.36,.225,.136), (.29,.155,.095), (.42,.287,.179), (.315,.208,.134),
        (.28,.195,.148), (.39,.261,.180), (.35,.170,.101),
    ], (.363,.313,.238), 9, 26, (.029,.067), .83)
    slate = tiled_material('Gray-blue slate', [
        (.112,.145,.155), (.084,.111,.119), (.131,.170,.171), (.094,.131,.144), (.115,.148,.142),
    ], (.071,.090,.096), 7, 11, (.013,.039), .68)
    stone = material('Pink cast-stone trim', (.595,.455,.389), .77)
    carved_stone = material('Recessed pink cast stone', (.351,.272,.232), .81)
    glass = material('Blue-gray glazing', (.155,.230,.253), .28)
    dark_glass = material('Secondary shaded glazing', (.069,.102,.115), .32)
    sash = material('Dark bronze sash', (.123,.115,.094), .68)
    oak = material('Golden stained oak', (.308,.127,.041), .55)

    count = len(ring)
    vertices = [(*p, z) for z in (0, EAVE) for p in ring]
    g.add('Guggenheim mapped masonry shell', brick, vertices,
          [(i, (i + 1) % count, (i + 1) % count + count, i + count) for i in range(count)])
    g.add('Flat roof surfaces', slate, vertices, [tuple(range(count, count * 2))])
    gabled_roof(g, 'Main gray-blue slate roof', -26.45, 24.35, -6.8, 15.74, EAVE - .07, 20.04, slate)
    gabled_roof(g, 'East wing slate roof', -23.57, -4.86, -12.0, 13.02, EAVE, 18.85, slate, reverse=True)

    for a, b in zip(ring, ring[1:] + ring[:1]):
        edge = Elevation(g, a, b)
        if edge.length < 2.45:
            continue
        west = edge.mid.y > 14.0 and abs(edge.u.x) > .89
        for z, h in ((.42,.29), (8.26,.23), (14.47,.23)):
            if z > 14 and west and abs(edge.mid.x) < 5:
                continue
            edge.box('Cast-stone belt courses', stone, 0, -.11, z, edge.length, .34, h)
        bays = max(1, round(edge.length / (3.05 if west else 3.30)))
        for i in range(bays):
            x = ((i + .5) / bays - .5) * edge.length
            width = min(2.43, edge.length / bays * .77)
            # The portal covers the two lower stories in the center projection.
            if west and abs(edge.mid.x) < 5.0:
                continue
            for z, h in ((.92,1.76), (4.31,2.80), (9.29,3.18)):
                if west and h > 3 and abs(edge.mid.x + x * edge.u.x) > 15.5:
                    continue
                if west:
                    west_window(edge, x, z, width, h, stone, glass, sash)
                else:
                    edge.rectangular_window(x, z, width, h, stone, sash, dark_glass, columns=4)
            if west and abs(edge.mid.y - 15.8) < .80:
                edge.box('Brick roof parapet merlon', brick, x, -.12, EAVE + .195, width * .68, .34, .49)
                edge.box('Stone parapet coping', stone, x, -.14, EAVE + .48, width * .70, .39, .126)
                rose(edge, x, -.314, 14.34, .136, stone)

    # Three west gables and two projecting stone oriels distinguish the street elevation.
    gable(g, -26.65, -14.30, 17.66, 'South', brick, slate, stone, glass, sash)
    gable(g, -5.07, 3.05, 18.46, 'center', brick, slate, stone, glass, sash)
    gable(g, 13.32, 24.12, 17.61, 'North', brick, slate, stone, glass, sash)
    south = Elevation(g, Vector((-14.30, 17.67)), Vector((-26.65, 17.67)))
    north = Elevation(g, Vector((24.12, 17.83)), Vector((13.32, 17.83)))
    for wing in (south, north):
        oriel(wing, 0, stone, carved_stone, glass, sash)
        for x in (-3.86, 3.86):
            west_window(wing, x, 9.40, 2.17, 3.02, stone, glass, sash)
    portal = Elevation(g, Vector((3.04, 18.58)), Vector((-5.16, 18.58)))
    pointed_portal(portal, brick, stone, carved_stone, glass, sash, oak)
    rear = Elevation(g, Vector((-11.0,-16.0)), Vector((11.0,-16.0)))
    rear.box('Setback rooftop mechanical screen', sash, 0, 0, 17.15, 9.9, 3.7, 1.43)
    g.make_objects()
    return center, axis_u, axis_v


def main(output):
    output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    center, u, v = build()
    scene['osm_way'] = str(OSM_ID)
    scene['game_center'] = center
    scene['scope'] = 'Photo-guided west elevation; roof and secondary elevations estimated'
    scene['project_photographs'] = PROJECT
    scene['facade_detail_photo'] = CLOSE_VIEW
    bpy.ops.wm.save_as_mainfile(filepath=str(output / 'guggenheim-hall.blend'), compress=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name = 'Guggenheim Hall'
    bpy.ops.export_scene.gltf(filepath=str(output / 'guggenheim-hall.glb'), export_format='GLB')
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.render.resolution_x = 1450
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 100
    scene.display.shading.color_type = 'TEXTURE'
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = 'BOTH'
    for name, position, target, scale in (
        ('rainier-vista', u * 25 + v * 80, (0,0,10), 75),
        ('northwest', -u * 39 + v * 70, (0,0,9), 75),
        ('portal', u * -7 + v * 67, (*(v * 18 - u), 9.65), 39),
    ):
        bpy.ops.object.camera_add(location=(*position, 23.5 if name == 'portal' else 32))
        camera = bpy.context.object
        camera.rotation_euler = (Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
        camera.data.type = 'ORTHO'
        camera.data.ortho_scale = scale
        scene.camera = camera
        scene.render.filepath = str(output / f'guggenheim-hall-{name}.png')
        bpy.ops.render.render(write_still=True)
    print(f'Guggenheim Hall manifest: {OSM_ID}, {center}, 22 m')


if __name__ == '__main__':
    main(Path(sys.argv[sys.argv.index('--') + 1]).resolve())
