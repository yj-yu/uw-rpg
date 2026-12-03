"""Build the Meany Hall exterior using its mapped outline and published photos."""

from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_gowen_hall import Elevation, Geometry, tiled_material
from build_smith_hall import footprint
from build_suzzallo_facade import material


OSM_ID = 26447608
NORTH_EAVE = 13.75
SOUTH_EAVE = 11.4
TOWER_TOP = 21.65
ARCHIVE = 'https://digitalcollections.lib.washington.edu/digital/collection/buildings/id/12203'
ROOF_PHOTO = 'https://meanycenter.org/visit/venues/meany-hall-rentals'
AERIAL = 'https://www.cip.uw.edu/2026/02/19/cip-faculty-appointments-2026/'


def rectangle(edge, name, surface, left, right, bottom, top, depth=0):
    if right - left < .001 or top - bottom < .001:
        return
    edge.mesh(name, surface,
              [(left,depth,bottom),(right,depth,bottom),(right,depth,top),(left,depth,top)],
              [(0,1,2,3)])


def brick_courses(edge, left, right, levels, accent, depth=-.016):
    for z in levels:
        start = round(left / .26) * .26
        for i in range(int((right - start) / .26) + 1):
            x = start + i * .26
            if left + .10 < x < right - .10:
                rectangle(edge, 'Alternating dark brick headers', accent, x - .076, x + .076,
                          z - .058, z + .058, depth)


def glass_panel(edge, x, z, width, height, depth, glass, metal):
    edge.box('Blue-green façade glass', glass, x, depth, z + height / 2, width, .04, height)
    for dz in (0.025, height - .025):
        edge.box('Dark metal transoms', metal, x, depth - .032, z + dz, width, .057, .062)
    for side in (-1, 1):
        edge.box('Dark metal mullions', metal, x + side * width / 2, depth - .032,
                 z + height / 2, .061, .069, height)


def foyer(edge, x, width, bottom, top, brick, accent, concrete, glass, metal, doors):
    """Model the real depth of a large opening rather than overlaying a window."""
    half = width / 2
    left, right = x - half, x + half
    wall = edge.length / 2
    rectangle(edge, 'Wall beside glazed foyer', brick, -wall, left, 0, NORTH_EAVE)
    rectangle(edge, 'Wall beside glazed foyer', brick, right, wall, 0, NORTH_EAVE)
    rectangle(edge, 'Brick header above foyer', brick, left, right, top, NORTH_EAVE)
    rectangle(edge, 'Brick base below foyer', brick, left, right, 0, bottom)
    levels = (2.30, 4.33, 6.34, 8.34, 10.34, 12.37)
    brick_courses(edge, -wall, left, levels, accent)
    brick_courses(edge, right, wall, levels, accent)
    brick_courses(edge, left, right, [z for z in levels if z > top], accent)
    inset = 1.87
    edge.box('Tall chamfered concrete portal head', concrete, x, .45, top - .12, width, 1.22, .25)
    for side in (-1, 1):
        edge.box('Cast-concrete foyer jamb', concrete, x + side * half, inset * .46,
                 (top + bottom) / 2, .31, inset, top - bottom)
    edge.mesh('Sloping concrete foyer soffit', concrete,
              [(left,0,top),(left,inset,top-.91),(right,inset,top-.91),(right,0,top)], [(0,1,2,3)])
    edge.box('Recessed foyer threshold', concrete, x, inset / 2, bottom + .035, width, inset + .15, .15)

    bay_count = 7 if doors else 5
    bay = width / bay_count
    lower_glass = bottom + 2.95
    middle_glass = lower_glass + 3.41
    upper_glass = top - .91
    for i in range(bay_count + 1):
        mc = left + i * bay
        major = doors and i in (2, 4)
        thickness = .45 if major else .284
        # Deep tapered fins widen toward the glazing and catch light at the front.
        vertices = [(mc + s * (thickness / 2 if y == .27 else thickness * .72), y, z)
                    for z in (bottom if doors else lower_glass, upper_glass + .49)
                    for s, y in ((-1,.27),(1,.27),(1,1.40),(-1,1.40))]
        edge.mesh('Tapered concrete façade fins', concrete, vertices,
                  [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
        if i < bay_count:
            x_center = mc + bay / 2
            edge.box('Narrow concrete intermediate fin', concrete, x_center, 1.55,
                     (lower_glass + upper_glass) / 2, .155, .68, upper_glass - lower_glass)
            for start, end in ((bottom, lower_glass), (lower_glass, middle_glass), (middle_glass, upper_glass)):
                glass_panel(edge, x_center, start + .12, bay - .37, end - start - .25, inset, glass, metal)
            if doors:
                for offset in (-.42, .42):
                    edge.box('Glazed foyer door leaf', glass, x_center + offset, inset - .087,
                             bottom + 1.25, .79, .077, 2.33)
                    edge.box('Horizontal door push plate', metal, x_center + offset, inset - .15,
                             bottom + 1.08, .78, .059, .133)
    for height in (lower_glass, middle_glass):
        edge.box('Concrete transom and slab edge', concrete, x, inset * .60, height, width, 1.43, .251)


def metal_skirt(g, roof, outside, inside, seam, eave, top):
    for a, b, c, d in zip(outside, outside[1:] + outside[:1], inside, inside[1:] + inside[:1]):
        g.add('Sloped standing-seam roof', roof, [(*a,eave),(*b,eave),(*d,top),(*c,top)], [(0,1,2,3)])
        count = round((b-a).length / .43)
        for i in range(1, count):
            t = i / count
            low = a.lerp(b, t)
            high = c.lerp(d, t)
            offset = (b - a).normalized() * .023
            g.add('Standing seam flashing', seam,
                  [(*(low-offset),eave+.021),(*(low+offset),eave+.021),
                   (*(high+offset),top+.021),(*(high-offset),top+.021)], [(0,1,2,3)])
    g.add('Flat central roof membrane', roof, [(*p,top) for p in inside], [tuple(range(len(inside)))])


def skylights(edge, x, width, count, glass, metal, roof_depth=0):
    pitch = width / count
    for i in range(count):
        u = x - width / 2 + pitch * (i + .5)
        w = pitch * .88
        d = 1.67
        z = NORTH_EAVE + .29
        y = roof_depth
        peak = z + 1.56
        tip = u + w * .29
        vertices = [(u-w/2,y,z),(u+w/2,y,z),(tip,y+.18,peak),
                    (u-w/2,y+d,z+.58),(u+w/2,y+d,z+.58),(tip,y+d,peak+.23)]
        edge.mesh('Triangular glazed clerestory', glass, vertices, [(0,1,2),(0,2,5,3),(1,4,5,2)])
        edge.mesh('Clerestory opaque rear flashing', metal, vertices, [(3,5,4)])
        edge.bars('Clerestory metal apex trim', metal, [(u-w/2,z),(tip,peak),(u+w/2,z)], y-.01, .047)
        edge.mesh('Clerestory ridge flashing', metal,
                  [(tip-.043,y+.18,peak+.022),(tip+.043,y+.18,peak+.022),
                   (tip+.043,y+d,peak+.25),(tip-.043,y+d,peak+.25)], [(0,1,2,3)])


def capped_roof(g, ring, surface, south):
    """Close the north and south roof fields at their different plate elevations."""
    line = -23
    clipped = []
    for a, b in zip(ring, ring[1:] + ring[:1]):
        a_in = (a.y < line) == south
        b_in = (b.y < line) == south
        if a_in:
            clipped.append(a)
        if a_in != b_in:
            clipped.append(a.lerp(b, (line - a.y) / (b.y - a.y)))
    z = (SOUTH_EAVE if south else NORTH_EAVE) - .068
    g.add('Mapped roof field', surface, [(*p,z) for p in clipped], [tuple(range(len(clipped)))])


def build():
    center, points = footprint(OSM_ID)
    ring = points
    area = sum(a.x*b.y - a.y*b.x for a, b in zip(ring, ring[1:] + ring[:1]))
    if area < 0:
        ring = ring[::-1]
    g = Geometry(Vector((1,0)), Vector((0,1)))
    brick = tiled_material('Meany warm brick veneer', [
        (.259,.136,.072), (.307,.172,.100), (.337,.186,.104), (.279,.155,.087),
        (.274,.119,.058), (.365,.209,.120), (.249,.152,.098),
    ], (.201,.148,.104), 8, 22, (.028,.056), .87)
    accent = material('Deep red-brown brick headers', (.092,.048,.030), .86)
    concrete = material('Warm-gray cast concrete', (.47,.445,.401), .84)
    roof = material('Weathered gray roofing', (.28,.295,.287), .78)
    seam = material('Standing-seam zinc', (.38,.415,.41), .61)
    glass = material('Foyer blue-green glazing', (.088,.146,.155), .27)
    clerestory = material('Pale aqua skylight glazing', (.278,.421,.424), .31)
    metal = material('Dark bronze window fins', (.084,.080,.065), .73)

    # North-facing entry spans successive nearly-collinear OSM segments.
    p = points
    front = Elevation(g, p[18], p[12])
    east = Elevation(g, p[24], p[22])
    south = Elevation(g, p[1], p[0])
    for a,b in zip(ring, ring[1:] + ring[:1]):
        indices = {p.index(a), p.index(b)}
        if (min(indices) >= 12 and max(indices) <= 18) or indices in ({22,23},{23,24},{0,1}):
            continue
        segments = [(a,b)]
        if (a.y < -23) != (b.y < -23):
            joint = a.lerp(b, (-23-a.y)/(b.y-a.y))
            segments = [(a,joint),(joint,b)]
        for start,end in segments:
            edge = Elevation(g, start,end)
            eave = SOUTH_EAVE if edge.mid.y < -23 else NORTH_EAVE
            rectangle(edge, 'Mapped brick exterior', brick, -edge.length/2, edge.length/2, 0, eave)
            brick_courses(edge, -edge.length/2, edge.length/2, (2.3,4.3,6.3,8.3,10.3), accent)
            edge.box('Concrete foundation edge', concrete, 0, -.035, .13, edge.length, .17, .26)

    foyer(front, -3.7, 14.2, .13, 11.9, brick, accent, concrete, glass, metal, True)
    foyer(east, 8.2, 15.5, .85, 11.55, brick, accent, concrete, glass, metal, False)
    skylights(front, -3.8, 14.05, 5, clerestory, metal, .07)
    skylights(east, 7.9, 15.7, 8, clerestory, metal, .34)

    south_wall = south.length / 2
    rectangle(south, 'South rehearsal-wing wall', brick, -south_wall, south_wall, 0, SOUTH_EAVE)
    brick_courses(south, -south_wall, south_wall, (1.9,3.9,5.9), accent)
    for i in range(33):
        x = (i-16) * 1.54
        south.box('South continuous concrete window lintel', concrete, x, -.102, 9.77, 1.53, .28, .255)
        glass_panel(south, x, 7.61, 1.25, 1.98, -.13, glass, metal)
    rectangle(south, 'South metal roof coping', seam, -south_wall, south_wall, 11.39, 11.53, -.018)

    # The aerial photographs show a shallow sloped skirt around a flat northern roof.
    north_outer = [Vector((-21.8,-15.26)),p[24],p[22],p[21],p[19],p[18],p[12]]
    north_center = Vector((0,8))
    north_inner = [north_center.lerp(point,.83) for point in north_outer]
    capped_roof(g, ring, roof, south=False)
    capped_roof(g, ring, roof, south=True)
    split = sorted(a.lerp(b, (-23 - a.y) / (b.y - a.y)).x
                   for a, b in zip(ring, ring[1:] + ring[:1]) if (a.y < -23) != (b.y < -23))
    for left, right in zip(split[::2], split[1::2]):
        step = Elevation(g, Vector((left,-23)), Vector((right,-23)))
        rectangle(step, 'Brick step between the roof fields', brick,
                  -step.length/2, step.length/2, SOUTH_EAVE-.08, NORTH_EAVE-.05)
    metal_skirt(g, roof, north_outer, north_inner, seam, NORTH_EAVE, 15.86)
    main = Elevation(g, Vector((-25.55,-16.0)), Vector((31.04,-16.0)))
    for i in range(3):
        main.box('Low-profile roof vents', seam, (i-1) * 8.3, -26, SOUTH_EAVE + .21, 2.55, 1.14, .42)

    # A tall, flat-roofed fly loft rises between the lower lobby and rehearsal wing.
    tower = [Vector((-28.58,-19.65)),Vector((11.45,-19.65)),Vector((11.45,1.24)),Vector((-28.58,1.24))]
    base = SOUTH_EAVE - .3
    for a, b in zip(tower, tower[1:] + tower[:1]):
        edge = Elevation(g,a,b)
        half = edge.length / 2
        rectangle(edge, 'Mainstage fly-loft brick', brick, -half, half, base, TOWER_TOP)
        rectangle(edge, 'Mainstage fly-loft parapet flashing', seam, -half, half, TOWER_TOP-.18,TOWER_TOP,-.025)
        for i in range(-round(half/3.2), round(half/3.2)+1):
            for step in range(13):
                z = 15.12 + step * .44
                x = i * 3.2
                offset = min(step, 12-step) * .249
                for sign in (-1,1) if offset else (1,):
                    x_brick = x + sign * offset
                    if abs(x_brick) < half-.15:
                        rectangle(edge, 'Diamond-pattern brick diapering', accent,
                                  x_brick-.076,x_brick+.076,z-.07,z+.07,-.02)
    g.add('Fly-loft flat roof', roof, [(*p,TOWER_TOP) for p in tower], [(0,1,2,3)])
    mechanical = Elevation(g,tower[0],tower[1])
    for x in (-12,-4,4,12):
        mechanical.box('Fly-loft vents', seam, x,9.45,TOWER_TOP+.155, 1.99,1.07,.31)

    # Meany documents a separate lower studio-theatre door on the east side.
    studio = Elevation(g, p[29], p[28])
    for x in (-1.29,0,1.29):
        glass_panel(studio, 1.15+x, .17, 1.2, 2.48, -.103, glass, metal)
    studio.box('Studio entrance cast-concrete header', concrete, 1.15,-.115,2.76,4.2,.31,.39)
    for step in range(4):
        depth = 1.79 - .33 * step
        studio.box('Studio approach steps', concrete, 1.15,-depth/2,-.16+.07*step,5.21,depth,.16+.10*step)
    g.make_objects()
    return center


def main(output):
    output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    center = build()
    scene.unit_settings.system = 'METRIC'
    scene['osm_way'] = str(OSM_ID)
    scene['game_center'] = center
    scene['reference_archival'] = ARCHIVE
    scene['reference_entry_and_skylights'] = ROOF_PHOTO
    scene['reference_aerial'] = AERIAL
    bpy.ops.wm.save_as_mainfile(filepath=str(output / 'meany-hall.blend'), compress=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name = 'Meany Hall'
    bpy.ops.export_scene.gltf(filepath=str(output / 'meany-hall.glb'), export_format='GLB')
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.render.resolution_x = 1450
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 100
    scene.display.shading.color_type = 'TEXTURE'
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = 'BOTH'
    for name, position in (('red-square', (89,112,49)),('southwest',(-104,-120,58)),
                           ('northeast-detail',(54,76,22))):
        bpy.ops.object.camera_add(location=position)
        camera = bpy.context.object
        close = name == 'northeast-detail'
        target = Vector((10,19,9)) if close else Vector((0,-12,8))
        camera.rotation_euler = (target-camera.location).to_track_quat('-Z','Y').to_euler()
        camera.data.type = 'ORTHO'
        camera.data.ortho_scale = 56 if close else 112
        scene.camera = camera
        scene.render.filepath = str(output / f'meany-hall-{name}.png')
        bpy.ops.render.render(write_still=True)
    print(f'Meany Hall manifest: {OSM_ID}, {center}, 22 m')


if __name__ == '__main__':
    main(Path(sys.argv[sys.argv.index('--') + 1]).resolve())
