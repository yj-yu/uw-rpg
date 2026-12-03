"""Build the photo-guided Mary Gates Hall exterior from its mapped footprint."""

import json
from math import atan2, pi
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_anderson_hall import course_texture, masonry_uv, move_new_objects, shell, window
from build_suzzallo_facade import arch_path, masonry, material, mesh, molding, rosette


ROOT = Path(__file__).resolve().parents[2]
OSM_ID = 1491155057
EAVES = 14.55


def footprint():
    world = json.loads((ROOT / 'data/world.json').read_text(encoding='utf-8'))
    points = next(b['points'] for b in world['buildings'] if b['id'] == OSM_ID)[:-1]
    center = [round(sum(axis) / len(axis), 3) for axis in zip(*points)]
    angle = atan2(points[7][1] - points[16][1], points[16][0] - points[7][0])
    rotation = Matrix.Rotation(angle, 4, 'Z')
    local = [rotation.inverted() @ Vector((x - center[0], center[1] - z, 0)) for x, z in points]
    return center, rotation, local


def pitched_roof(name, x, y, width, depth, eave, ridge, brick, slate, coping, cross=False):
    local = [(-width / 2, -depth / 2, eave), (width / 2, -depth / 2, eave),
             (0, -depth / 2, ridge), (-width / 2, depth / 2, eave),
             (width / 2, depth / 2, eave), (0, depth / 2, ridge)]
    points = [(x - v, y + u, z) if cross else (x + u, y + v, z) for u, v, z in local]
    masonry_uv(mesh(name, points, [(0, 2, 5, 3), (2, 1, 4, 5)], slate), (6.0, 4.4), roof=True)
    masonry_uv(mesh(name + ' brick gable ends', points, [(0, 1, 2), (5, 4, 3)], brick), (5.0, 2.28))
    for end in (-1, 1):
        before = set(bpy.context.collection.objects)
        molding('Stone gable coping', [(-width / 2, eave), (0, ridge), (width / 2, eave)],
                end * depth / 2, 0.24, 0.29, coping)
        placement = Matrix.Translation((x, y, 0))
        if cross:
            placement @= Matrix.Rotation(pi / 2, 4, 'Z')
        move_new_objects(before, placement)


def roof_complex(brick, slate, stone, glass, steel):
    pitched_roof('Historic west roof', -15.2, -2.0, 14.9, 76.8, EAVES, 19.8, brick, slate, stone)
    pitched_roof('East wing roof', 19.4, -2.7, 14.1, 87.7, EAVES, 19.1, brick, slate, stone)
    pitched_roof('North connecting roof', 5.4, 34.6, 17.2, 48.8, EAVES, 19.1, brick, slate, stone, cross=True)
    pitched_roof('South courtyard roof', -6.8, -32.4, 14.6, 30.6, EAVES, 18.0, brick, slate, stone, cross=True)
    for x, width, height in ((-17.28, 9.7, 22.18), (-7.32, 7.3, 21.2), (22.4, 10.25, 21.8)):
        pitched_roof('North-facing cross gable', x, 37.23, width, 15.2, EAVES, height, brick, slate, stone)
    # A low two-plane skylight spans the commons inside the four masonry wings.
    pitched_roof('Central glazed commons skylight', 2.0, 1.0, 16.8, 35.0, 14.65, 17.1,
                 brick, glass, steel)
    for index in range(12):
        y = -16.35 + 3.15 * index
        # Use a local front-facing molding rotated to lie across the glazed slopes.
        molding('Exposed atrium glazing ribs', [(-6.40, 14.67), (2.0, 17.17), (10.40, 14.67)],
                y, 0.10, 0.12, steel)
    for x in (-6.4, 2, 10.4):
        z = 17.15 if x == 2 else 14.66
        masonry('Atrium glazing longitudinal support', x, 1, z, 0.12, 35, 0.10, steel)


def arcade_molding(x, z, width, height, stone, cloth, door, steel):
    contour = arch_path(x, z, width, height)
    nested = arch_path(x, z, width - 0.36, height - 0.23)
    outside = [(u, -1.26, v) for u, v in contour]
    inside = [(u, -0.04, v) for u, v in nested]
    n = len(outside)
    mesh('Deep masonry arcade reveal', outside + inside,
         [(i, i + n, i + 1 + n, i + 1) for i in range(n - 1)], cloth)
    for a, b in zip(contour[1:-2], contour[2:-1]):
        mesh('Stone portal spandrel', [(a[0], -1.25, a[1]), (b[0], -1.25, b[1]),
             (b[0], -1.25, z + height + 0.86), (a[0], -1.25, z + height + 0.86)], [(0, 1, 2, 3)], stone)
    for layer in range(3):
        molding('Recessed archivolt courses', arch_path(x, z, width - layer * 0.20, height - layer * 0.14),
                -1.30 + 0.16 * layer, 0.16, 0.21, stone)
    for side in (-1, 1):
        xx = x + side * 0.58
        masonry('Paired oak hall doors', xx, -0.066, z + 1.36, 1.10, 0.115, 2.67, door)
        masonry('Tall inset door panel', xx, -0.14, z + 1.6, 0.72, 0.042, 1.28, steel)
    masonry('Arcade back-wall fanlight', x, -0.09, z + 3.15, 2.22, 0.14, 0.84, steel)


def north_wall(points, x, half_width):
    """Use the foremost mapped point under a bay so the glazing stays visible."""
    left, right = x - half_width, x + half_width
    limits = [point.y for point in points if left <= point.x <= right]
    for a, b in zip(points, points[1:] + points[:1]):
        for edge in (left, right):
            if min(a.x, b.x) < edge < max(a.x, b.x):
                fraction = (edge - a.x) / (b.x - a.x)
                limits.append(a.y + fraction * (b.y - a.y))
    return max(limits) + 0.055


def north_front(points, brick, stone, darker, glass, lead, oak):
    before = set(bpy.context.collection.objects)
    # In this elevation positive horizontal coordinates are west as seen from Grant Lane.
    center = -2.45
    for x in (center - 4.58, center, center + 4.58):
        arcade_molding(x, 0.40, 3.89, 4.68, stone, darker, oak, lead)
        masonry('Stepped arcade stone parapet', x, -0.88, 5.78, 4.52, 0.96, 0.40, stone)
        for off in (-1.52, 1.52):
            rosette(x + off, -1.38, 5.78, 0.13, 0.044, darker)
    for index in range(4):
        x = center + (index - 1.5) * 4.58
        masonry('Brick arcade pier', x, -0.71, 2.23, 0.78, 1.14, 3.64, brick)
        masonry('Cast-stone pier die', x, -0.82, 4.79, 0.85, 1.01, 1.57, stone)
        for off in (-0.21, 0.21):
            at = x + off
            molding('Pier paired carved pinnacles', [(at - 0.19, 5.65), (at - 0.13, 6.57),
                    (at, 6.97), (at + 0.13, 6.57), (at + 0.19, 5.65)], -1.39, 0.13, 0.15, stone)
    for z in (0.35, 12.98, 14.35):
        masonry('North connecting stone sill or eave', center, -0.16, z, 22.9, 0.42, 0.15, stone)
    for u in range(20):
        masonry('Carved eave corbel', center - 10.35 + u * 1.08, -0.31, 14.13, 0.19, 0.40, 0.21, stone)
    for step in range(3):
        rise = 0.13 * (step + 1)
        depth = 1.34 - 0.25 * step
        masonry('Wide brick and stone stair landing', center, -1.27 - depth / 2, rise / 2, 14.6, depth, rise, stone)
    north_facing = Matrix.Rotation(pi, 4, 'Z')
    move_new_objects(before, Matrix.Translation((0, north_wall(points, -center, 7.2), 0)) @ north_facing)
    for x in (center - 4.58, center, center + 4.58):
        before = set(bpy.context.collection.objects)
        for z in (6.22, 9.63):
            window(x, z, 3.24, 2.55, 3, stone, glass, lead)
        move_new_objects(before, Matrix.Translation((0, north_wall(points, -x, 1.62), 0)) @ north_facing)

    for x, width in ((-17.28, 5.60), (-7.32, 4.57), (22.4, 5.42)):
        before = set(bpy.context.collection.objects)
        for z, height in ((0.70, 2.49), (4.32, 2.86), (8.25, 3.16)):
            window(-x, z, width, height, 3, stone, glass, lead)
        for z in (3.53, 7.67, 12.17, 14.39):
            masonry('North pavilion stone band', -x, -0.14, z, width + 2.4, 0.39, 0.14, stone)
        for offset in (-1.22, 0, 1.22):
            rosette(-x + offset, -0.29, 7.83, 0.22, 0.063, stone)
        move_new_objects(before, Matrix.Translation((0, north_wall(points, x, width / 2), 0)) @ north_facing)
        before = set(bpy.context.collection.objects)
        window(-x, 15.20, width * 0.68, 2.53, 3, stone, glass, lead)
        move_new_objects(before, Matrix.Translation((0, 44.88, 0)) @ north_facing)


def side_windows(points, stone, glass, lead):
    order = points
    if sum(a.x * b.y - a.y * b.x for a, b in zip(points, points[1:] + points[:1])) < 0:
        order = points[::-1]
    for a, b in zip(order, order[1:] + order[:1]):
        delta = b - a
        length = delta.length
        center = (a + b) / 2
        if length < 4.0 or center.y > 40 and abs(delta.y) < length * 0.25:
            continue
        north_edge = center.y > 40
        west_portal = center.x < -33 and -27 < center.y < -14
        spacing = 4.22 if center.y < -30 else 4.58
        count = max(1, round(length / spacing))
        gap = length / count
        before = set(bpy.context.collection.objects)
        for index in range(count):
            x = (index - (count - 1) / 2) * gap
            for z in (1.04, 4.30, 7.70, 11.04):
                if west_portal and z < 7.0:
                    continue
                window(x, z, min(3.04, gap * 0.71), 2.34, 3 if gap > 4.1 else 2, stone, glass, lead)
        for z in (0.58, 3.72, 10.77, 14.48):
            masonry('Sloped-site masonry belt', 0, -0.07, z, length, 0.29, 0.16, stone)
        if not north_edge:
            for u in range(count + 1):
                x = -length / 2 + u * gap
                masonry('Stone corbel under coping', x, -0.20, 14.25, 0.16, 0.34, 0.23, stone)
        move_new_objects(before, Matrix.Translation(center) @ Matrix.Rotation(atan2(delta.y, delta.x), 4, 'Z'))


def west_side_entry(brick, slate, stone, glass, lead, darker, oak):
    pitched_roof('Historic side entrance gable', -28.7, -20.5, 8.12, 12.15, EAVES, 20.7, brick, slate, stone, cross=True)
    before = set(bpy.context.collection.objects)
    arcade_molding(0, 0.24, 4.28, 5.65, stone, darker, oak, lead)
    for off in (-2.45, 2.45):
        masonry('Solid entrance side jamb', off, -0.59, 3.08, 0.65, 1.35, 5.68, stone)
    masonry('Straight masonry portal cap', 0, -0.49, 6.56, 5.62, 1.65, 0.24, stone)
    window(0, 15.17, 3.05, 2.24, 3, stone, glass, lead)
    move_new_objects(before, Matrix.Translation((-34.78, -20.52, 0)) @ Matrix.Rotation(-pi / 2, 4, 'Z'))


def render(scene, path, location, target):
    if scene.camera is None:
        bpy.ops.object.camera_add()
        scene.camera = bpy.context.object
    camera = scene.camera
    camera.location = location
    camera.rotation_euler = (Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = 88 if 'north' in path.name else 126
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.color_type = 'TEXTURE'
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = 'BOTH'
    scene.render.resolution_x = 1400
    scene.render.resolution_y = 900
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def main(output):
    output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    center, transform, points = footprint()
    scene['osm_way'] = str(OSM_ID)
    scene['game_center'] = center
    scene['reference'] = 'https://www.hartmancox.com/mary-gates-hall-university-of-washington'
    brick = material('Mary Gates warm mixed brick', (0.34, 0.19, 0.10))
    slate = material('Blue-gray slate', (0.17, 0.23, 0.24))
    stone = material('Warm pink cast stone', (0.63, 0.50, 0.39))
    darker = material('Weathered stone reveal', (0.34, 0.26, 0.19))
    glass = material('Cool leaded glass', (0.13, 0.22, 0.24), 0.26)
    skylight = material('Blue-gray skylight glass', (0.26, 0.41, 0.46), 0.19)
    lead = material('Aged bronze and lead', (0.20, 0.21, 0.19))
    oak = material('Dark varnished oak', (0.081, 0.039, 0.018))
    membrane = material('Dark terrace roof membrane', (0.13, 0.14, 0.14))
    course_texture(brick, 'Mary Gates original multi-tone brick', (0.61, 0.40, 0.31), (0.65, 0.56, 0.46), (512, 256), 22, 19)
    course_texture(slate, 'Mary Gates original slate courses', (0.29, 0.35, 0.36), (0.25, 0.29, 0.31), (512, 256), 21, 20)
    mass = shell(points, 0.43, EAVES, brick)
    mass.data.materials.append(membrane)
    mass.data.polygons[1].material_index = 1
    masonry_uv(mass, (5.0, 2.28))
    shell(points, 0, 0.45, stone)
    roof_complex(brick, slate, stone, skylight, lead)
    side_windows(points, stone, glass, lead)
    north_front(points, brick, stone, darker, glass, lead, oak)
    west_side_entry(brick, slate, stone, glass, lead, darker, oak)
    # Box piers use the same projected course mapping as the rest of the shell.
    for obj in list(bpy.context.collection.objects):
        if obj.data.materials[0] == brick and not obj.data.uv_layers:
            masonry_uv(obj, (5.0, 2.28))
        obj.matrix_world = transform @ obj.matrix_world
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(output / 'mary-gates-hall.blend'))
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name = 'Mary Gates Hall'
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(output / 'mary-gates-hall.glb'), export_format='GLB')
    render(scene, output / 'mary-gates-hall-north.png', transform @ Vector((-16, 130, 20)), transform @ Vector((0, 20, 10.1)))
    render(scene, output / 'mary-gates-hall-west.png', transform @ Vector((-114, -43, 61)), transform @ Vector((0, 0, 10.3)))
    print('Mary Gates Hall manifest center:', center)


if __name__ == '__main__':
    main(Path(sys.argv[sys.argv.index('--') + 1]).resolve())
