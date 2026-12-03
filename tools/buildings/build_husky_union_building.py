"""Build the UW HUB's brick plaza front and post-renovation glass entries."""

from math import atan2
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_denny_hall import mapped_mesh, patterned_material, roof_prism
from build_smith_hall import block, footprint, material, mesh
from build_suzzallo_facade import arch


OSM_WAY = 222822705
MAP_ROTATION = -.177
EAVE = 15.5
PEAK = 20.5
REFERENCES = ('https://www.awu-arch.com/uw-hub',
              'https://cplinc.com/project/uw-husky-union-building-modernization/')


def apply_transform(before, transform):
    for obj in set(bpy.context.collection.objects) - before:
        obj.matrix_world = transform @ obj.matrix_world


def beam(name, start, end, width, depth, surface):
    a, b = Vector(start), Vector(end)
    existing = set(bpy.context.collection.objects)
    block(name, 0, 0, 0, width, depth, (b - a).length, surface)
    transform = Matrix.Translation((a + b) / 2) @ (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    apply_transform(existing, transform)


def leaded_window(x, z, width, tall, stone, glass, metal):
    block('Limestone window casing', x, -.08, z + tall / 2, width, .30, tall, stone)
    block('Gray-blue window glass', x, -.245, z + tall / 2, width - .22, .065, tall - .22, glass)
    for u in (-.28, 0, .28):
        block('Leaded vertical mullion', x + u * width, -.285, z + tall / 2, .059, .065, tall, metal)
    for frac in (.26, .52, .77):
        block('Leaded horizontal rails', x, -.287, z + tall * frac, width, .065, .058, metal)
    block('Stone sill', x, -.17, z, width + .20, .41, .15, stone)


def brick_elevation(length, style, stone, glass, metal, trim, tinted):
    for z in (1.1, 5.3, 13.5, EAVE - .17):
        block('Sandstone horizontal course', 0, -.09, z, length, .26, .28, stone)
    count = max(1, round(length / 3.38))
    spacing = length / count
    for index in range(count):
        x = spacing * (index + .5) - length / 2
        width = min(2.4, spacing * .75)
        if style == 'west-wing':
            block('Tall recessed limestone window panel', x, -.10, 7.35, width, .31, 8.15, stone)
            for z in (3.3, 7.03, 9.08):
                leaded_window(x, z, width * .86, 1.42, stone, glass, metal)
            block('Mid-panel limestone rib', x, -.31, 6.65, .17, .12, 6.18, stone)
            block('Modern clerestory glass band', x, -.12, 14.0, spacing - .15, .29, 2.85, tinted[index % len(tinted)])
            block('Clerestory horizontal rail', x, -.30, 14.0, spacing, .13, .095, metal)
            block('Clerestory shade', x, -.42, 15.55, spacing, .88, .13, trim)
            continue
        for z in (2.18, 5.81, 9.29, 12.8):
            leaded_window(x, z, width, 1.50, stone, glass, metal)


def glass_elevation(length, level, stone, metal, tinted, timber, trim, entry, ramp):
    bays = max(2, round(length / 2.42))
    spacing = length / bays
    rows = 9
    base = 1.28 if ramp else .35
    height = level - base - .46
    row_height = height / rows
    for index in range(bays):
        x = spacing * (index + .5) - length / 2
        for row in range(rows):
            z = base + (row + .5) * row_height
            block('Variegated exterior curtain glass', x, -.18, z, spacing - .098, .17,
                  row_height - .078, tinted[(row * 7 + index * 5 + (index // 4)) % len(tinted)])
        block('Deep vertical curtainwall mullion', x - spacing / 2, -.32, base + height / 2,
              .122, .29, height, metal)
        if index % 4 == 0:
            block('Vertical curtain wall structural post', x - spacing / 2, -.38, base + height / 2,
                  .35, .42, height, trim)
        block('Metal shade canopy outrigger', x - spacing / 2, -.84, level - .16, .12, 1.58, .14, metal)
    for row in range(rows + 1):
        z = base + row * row_height
        block('Curtainwall horizontal rail', 0, -.34, z, length, .28, .087, metal)
        if ramp and row in (2, 3, 4, 5, 6, 7):
            block('Projecting horizontal daylight fin', 0, -.66, z, length - .15, .61, .086, trim)
    block('South curtain wall canopy', 0, -.86, level - .13, length + .46, 1.63, .105, tinted[0])
    block('Roof-edge metal cap', 0, -.11, level + .08, length, .37, .255, trim)
    block('Concrete foundation under curtain wall', 0, -.12, base / 2, length, .38, base, stone)
    if entry:
        for sign in (-1, 1):
            x = sign * 1.05
            block('Double glass entry door', x, -.39, base + 1.28, 2.03, .19, 2.52, metal)
            block('Door glazing', x, -.507, base + 1.28, 1.81, .077, 2.29, tinted[1])
            block('Door crossrail', x, -.56, base + 1.04, 1.86, .11, .077, trim)
            block('Door vertical stile', x, -.56, base + 1.28, .095, .12, 2.51, trim)
        for z in (4.90, 8.11, 11.32):
            # Warm V braces remain visible at the projecting glazed portal.
            for u in (-1.92, 1.92):
                beam('Portal glulam V-brace', (u-1.65, -.41, z+.62), (u, -.41, z), .10, .14, timber)
                beam('Portal glulam V-brace', (u, -.41, z), (u+1.65, -.41, z+.62), .10, .14, timber)
        block('Glass door rain canopy', 0, -.87, base + 2.86, 5.0, 1.62, .12, tinted[0])
    if ramp:
        for step in range(7):
            rise = (step + 1) * base / 7
            depth = 5.74 - .73 * step
            block('Wide entry stair tread', -5.2, -depth / 2, rise / 2, 5.82, depth, rise, stone)
        block('South door landing', 0, -1.65, base - .16, length * .74, 3.2, .34, stone)
        x0, x1, y = -9.5, min(10.5, length / 2), -3.18
        beam('Steel floating accessible walkway', (x0, y, .14), (x1, y, base - .11), .31, 2.3, trim)
        # Horizontal fine steel pickets and string rails around landing and ramp.
        for z in (.82, 1.19, 1.54):
            beam('Stainless steel walkway rail', (x0, y-.95, z), (x1, y-.95, base+z-.23), .048, .048, trim)
        for i in range(14):
            t = i / 13
            block('Walkway rail post', x0 + (x1 - x0) * t, y-.95, .77+(base-.23)*t,
                  .065, .065, 1.58, trim)


def historical_plaza(brick, stone, shale, metal, glazing):
    # The central historic bays face the west plaza. Their stone oriel wraps at both sides.
    before = set(bpy.context.collection.objects)
    roofline = [(-10.7, 0), (-10.7, EAVE + .34), (-5.4, EAVE + .34),
                (0, PEAK), (5.4, EAVE + .34), (10.7, EAVE + .34), (10.7, 0)]
    vertices = [(x, -.38, z) for x, z in roofline]
    mapped_mesh('Main plaza triangular brick gable', vertices, [tuple(reversed(range(len(vertices))))], brick)
    for s in (-1, 1):
        beam('Pale stone gable coping', (0, -.54, PEAK), (s * 5.4, -.54, EAVE+.34), .20, .32, stone)
    for z in (16.05, 17.26, 18.44):
        length = max(1.85, (PEAK - z) * 2.1)
        block('Stone band across plaza gable', 0, -.54, z, length, .22, .15, stone)
    for x in (-9.25, 9.25):
        for z in (1.4, 5.8, 9.8, 13.25):
            lower_parts = set(bpy.context.collection.objects)
            leaded_window(x, z, 2.38, 1.72, stone, glazing, metal)
            apply_transform(lower_parts, Matrix.Translation((0, -.42, 0)))
    for z in (.19, 4.92, 13.40):
        block('Historic plaza belt course', 0, -.55, z, 21.4, .34, .28, stone)
    block('Narrow blind stone gable niche', 0, -.57, 18.5, 1.05, .29, 2.23, stone)
    block('Gable niche dark inset', 0, -.73, 18.53, .43, .11, 1.63, shale)
    for x in (-2.05, 2.05):
        arch('Recessed pointed double entrance', x, -.93, .14, 3.9, 4.9, .46, stone, glazing)
        block('Dark central door stile', x, -.77, 1.47, .122, .125, 2.45, metal)
        block('Glazed door transom', x, -.76, 2.81, 2.49, .13, .116, metal)
    profile = [(-2.97, -.03), (-2.97, -1.08), (-1.96, -1.65),
               (1.96, -1.65), (2.97, -1.08), (2.97, -.03)]
    for lower, upper in ((5.6, 14.61), (5.45, 5.79), (14.45, 14.82)):
        coordinates = [(x, y - (.10 if upper-lower < .5 else 0), z)
                       for z in (lower, upper) for x, y in profile]
        n = len(profile)
        mapped_mesh('Faceted historic stone oriel', coordinates,
                    [(i, (i+1)%n, (i+1)%n+n, i+n) for i in range(n)] + [tuple(range(n, 2*n))], stone)
    for z in (6.44, 11.13):
        for x in (-1.28, 0, 1.28):
            glazing_parts = set(bpy.context.collection.objects)
            leaded_window(x, z, 1.23, 2.17, stone, glazing, metal)
            apply_transform(glazing_parts, Matrix.Translation((0, -1.65, 0)))
    # A shallow west-projecting gable roof is behind the historic plaza masonry.
    roof_prism('Steep slate plaza gable backing', -.2, 8.0, -5.7, 5.7,
               EAVE+.02, PEAK-.04, .03, shale, north_south=True)
    transform = Matrix.Translation((-26.46, 25.61, 0)) @ Matrix.Rotation(-1.5707963268, 4, 'Z')
    apply_transform(before, transform)


def build(ring):
    brick = patterned_material('Mottled reddish-buff masonry', (.54, .362, .267), (.40, .32, .25), 14, 11, 2003)
    stone = material('Pale cast sandstone', (.64, .55, .43))
    shale = material('Weathered gray slate', (.14, .153, .155))
    metal = material('Dark gray painted metal', (.053, .073, .078), .56)
    trim = material('Aluminum shade frames', (.28, .31, .31), .46)
    timber = material('Honey glulam', (.51, .235, .075), .65)
    glaze = material('Historic glass in shadow', (.06, .095, .125), .28)
    tinted = [material(f'Curtain glass {i+1}', tone, .26) for i, tone in enumerate((
        (.225, .298, .316), (.12, .197, .223), (.34, .385, .40), (.25, .31, .312), (.16, .22, .224)))]

    if sum(a.cross(b) for a,b in zip(ring, ring[1:]+ring[:1])) < 0:
        ring.reverse()
    edges = list(zip(ring, ring[1:]+ring[:1]))
    south_main = max((edge for edge in edges if ((edge[0] + edge[1]) / 2).y < -36 and
                      -(edge[1] - edge[0]).normalized().x < -.28),
                    key=lambda edge: (edge[1] - edge[0]).length)
    roof_ring = [(*p, EAVE) for p in ring]
    mesh('Mapped membrane roof', roof_ring, [tuple(range(len(ring)))], shale)
    for a, b in edges:
        vector = b - a
        length = vector.length
        mid = (a + b) / 2
        outward = Vector((vector.y, -vector.x)).normalized()
        modern = (mid.y < -31 and outward.y < -.28) or (mid.y > 47 and abs(mid.x) < 6)
        central = mid.x < -24.7 and 19.7 < mid.y < 31.9
        before = set(bpy.context.collection.objects)
        if modern and length > 4.4:
            glass_elevation(length, EAVE + .18, stone, metal, tinted, timber, trim,
                            entry=(a, b) == south_main or mid.y > 48, ramp=(a, b) == south_main)
        else:
            mapped_mesh('Mapped historic brick perimeter', [(-length/2,0,0),(length/2,0,0),
                         (length/2,0,EAVE),(-length/2,0,EAVE)], [(0,1,2,3)], brick, tile=(4.5,2.7))
            if length > 3.4 and not central:
                style = 'west-wing' if mid.x < -14 and -24 < mid.y < 16 else 'brick'
                brick_elevation(length, style, stone, glaze, metal, trim, tinted)
            block('Membrane roof coping', 0, -.06, EAVE, length, .29, .18, trim)
        transform = Matrix.Translation(mid.to_3d()) @ Matrix.Rotation(atan2(vector.y, vector.x), 4, 'Z')
        apply_transform(before, transform)
    historical_plaza(brick, stone, shale, metal, glaze)
    for x, y, width, depth, h in ((-.88, 21.1, 12.4, 20.5, 1.55), (20.2,-6.4,16.6,22.2,1.31),
                                  (4.6,-40.0,10.9,16.3,1.94), (10.6,47.7,8.5,13.5,.91)):
        block('Corrugated metal roof enclosure', x, y, EAVE + h/2, width, depth, h, trim)
        for z in (.17, .41, .64):
            block('Roof enclosure horizontal metal joint', x, y-depth/2-.01, EAVE + h*z, width, .042, .026, metal)


def main(output):
    output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    center, points = footprint(OSM_WAY)
    scene['osm_way'] = str(OSM_WAY)
    scene['game_center'] = center
    scene['reference_sites'] = list(REFERENCES)
    scene['scope'] = 'Photo-guided exterior, approximate elevations and access geometry'
    build([Matrix.Rotation(-MAP_ROTATION, 2) @ p for p in points])
    bpy.context.view_layer.update()
    rotation = Matrix.Rotation(MAP_ROTATION, 4, 'Z')
    for obj in scene.objects:
        obj.matrix_world = rotation @ obj.matrix_world
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(output / 'husky-union-building.blend'), compress=True)
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name = 'Husky Union Building'
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(output / 'husky-union-building.glb'), export_format='GLB')

    scene.render.engine = 'BLENDER_EEVEE_NEXT'
    scene.world = bpy.data.worlds.new('Seattle sky')
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes.get('Background')
    sky.inputs['Color'].default_value = (.34,.44,.58,1)
    sky.inputs['Strength'].default_value = .63
    for direction, strength in (((.44,-.61,-.91),2.0),((.57,.35,2.12),1.13)):
        bpy.ops.object.light_add(type='SUN', rotation=direction)
        bpy.context.object.data.energy = strength
        bpy.context.object.data.angle = .21
    bpy.ops.object.camera_add()
    camera = bpy.context.object
    scene.camera = camera
    camera.data.type = 'ORTHO'
    scene.render.resolution_x, scene.render.resolution_y = 1350, 900
    scene.render.resolution_percentage = 100
    scene.eevee.taa_render_samples = 25
    views = (('west-plaza', (-118,30,30), (-10,4,8), 148),
             ('south-glass', (-81,-131,28), (1,-13,7), 153))
    for slug, position, target, width in views:
        camera.data.ortho_scale = width
        camera.location = rotation @ Vector(position)
        camera.rotation_euler = (rotation @ Vector(target) - camera.location).to_track_quat('-Z','Y').to_euler()
        scene.render.filepath = str(output / f'husky-union-building-{slug}.png')
        bpy.ops.render.render(write_still=True)
    print(f'HUB game center {center}, peak {PEAK}')


if __name__ == '__main__':
    main(Path(sys.argv[sys.argv.index('--') + 1]).resolve())
