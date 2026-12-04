"""Build UW Hutchinson Hall's mapped exterior with its original composed roof forms."""

import json
from math import atan2, cos, pi, sin
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_anderson_hall import course_texture, masonry_uv, move_new_objects, shell, window
from build_suzzallo_facade import masonry, material, mesh, molding, rosette


ROOT = Path(__file__).resolve().parents[2]
OSM_ID = 222822504
EAVES = 11.65
RIDGE = 19.85
BASE = -1.42


def footprint():
    world = json.loads((ROOT / 'data/world.json').read_text(encoding='utf-8'))
    points = next(building['points'] for building in world['buildings'] if building['id'] == OSM_ID)[:-1]
    center = [round(sum(axis) / len(axis), 3) for axis in zip(*points)]
    angle = atan2(points[4][1] - points[0][1], points[0][0] - points[4][0])
    rotation = Matrix.Rotation(angle, 4, 'Z')
    local = [rotation.inverted() @ Vector((x - center[0], center[1] - z, 0)) for x, z in points]
    return center, rotation, local


def slice_x(points, limit, side):
    ring = []
    for a, b in zip(points, points[1:] + points[:1]):
        a_keep, b_keep = (a.x - limit) * side >= 0, (b.x - limit) * side >= 0
        if a_keep:
            ring.append(a)
        if a_keep != b_keep:
            ring.append(a.lerp(b, (limit - a.x) / (b.x - a.x)))
    return ring


def brick_shell(points, top, brick, stone):
    masonry_uv(shell(points, 0.38, top, brick), (4.70, 2.27))
    shell(points, BASE, 0.40, stone)


def rectangle(x, y, width, depth):
    return [Vector((x + sx * width / 2, y + sy * depth / 2, 0))
            for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]


def gabled_roof(name, width, depth, base, ridge, brick, slate, stone, front_only=False):
    verts = [(-width / 2, -depth / 2, base), (width / 2, -depth / 2, base), (0, -depth / 2, ridge),
             (-width / 2, depth / 2, base), (width / 2, depth / 2, base), (0, depth / 2, ridge)]
    masonry_uv(mesh(name + ' slate slopes', verts, [(0, 2, 5, 3), (2, 1, 4, 5)], slate), (4.8, 3.1), roof=True)
    masonry_uv(mesh(name + ' brick gable faces', verts, [(0, 1, 2), (5, 4, 3)], brick), (4.70, 2.27))
    for sign in (-1,) if front_only else (-1, 1):
        molding(name + ' raking stone coping', [(-width / 2, base), (0, ridge), (width / 2, base)],
                sign * depth / 2, 0.19, 0.21, stone)


def bay_frame(x, wall_y, z, width, height, stone, glass, lead, brick, slate, cap=False):
    before = set(bpy.context.collection.objects)
    if cap:
        # Cross-gable masonry continues from the wall face, above the vertical mullions.
        gabled_roof('Triangular gymnasium cross gable', width + 0.82, 5.58, 10.26, 17.42, brick, slate, stone,
                    front_only=True)
        for off in (-width / 2 - 0.45, width / 2 + 0.45):
            masonry('Stepped gable shoulder', off, -2.83, 11.52, 0.36, 0.53, 2.38, brick)
    move_new_objects(before, Matrix.Translation((x, wall_y + 2.78, 0)))
    before = set(bpy.context.collection.objects)
    window(x, z, width, height, 3, stone, glass, lead, shallow=True)
    for floor in (z + 0.23, z + height * 0.56):
        masonry('Cast stone gymnasium transom', x, -0.21, floor, width + 0.05, 0.19, 0.13, stone)
    move_new_objects(before, Matrix.Translation((0, wall_y - 0.055, 0)))


def gym(points, brick, slate, stone, glass, lead, copper):
    ring = slice_x(slice_x(points, -17.48, 1), 26.49, -1)
    brick_shell(ring, EAVES, brick, stone)
    before = set(bpy.context.collection.objects)
    gabled_roof('Main gymnasium roof', 29.0, 44.0, EAVES, RIDGE, brick, slate, stone)
    move_new_objects(before, Matrix.Translation((4.51, -1.78, 0)) @ Matrix.Rotation(-pi / 2, 4, 'Z'))
    for side in (-1, 1):
        before = set(bpy.context.collection.objects)
        # Work in the currently outward view, with the far side using a 180-degree turn.
        y = -16.34 if side < 0 else -12.55
        facing = -side
        for x in (-7.55, 4.00, 16.15):
            # The Denny Field side has two mapped shallow projections.
            front = y
            if side > 0:
                front = -max(p.y for p in ring if abs(p.x - x) < 5.4) - 0.06
            bay_frame(x * facing, front, 4.76, 3.78, 8.67, stone, glass, lead, brick, slate, cap=True)
        for x in (-13.2, -1.73, 9.58, 21.77):
            new = set(bpy.context.collection.objects)
            window(x * facing, 5.25, 2.62, 4.16, 2, stone, glass, lead)
            move_new_objects(new, Matrix.Translation((0, y, 0)))
        for x in (-13.15, -6.89, -0.84, 4.84, 10.2, 16.58, 22.01):
            new = set(bpy.context.collection.objects)
            center = x * facing
            window(center, 0.97, 2.49, 1.97, 3, stone, glass, lead)
            for off in (-0.27, 0.27):
                masonry('Small dark slit above basement belt', center + off, -0.069, 3.56, 0.20, 0.10, 0.91, lead)
            move_new_objects(new, Matrix.Translation((0, y - (0.19 if side > 0 else 0), 0)))
        masonry('Continuous stone basement water table', 4.48 * facing, y - 0.039, 3.06, 43.99, 0.22, 0.18, stone)
        masonry('Dark copper eave gutter', 4.48 * facing, y + 0.06, 11.58, 43.98, 0.17, 0.20, copper)
        for x in (-16.8, -2.35, 10.37, 25.78):
            masonry('Patinated copper downspout', x * facing, y - 0.13, 6.28, 0.096, 0.14, 10.5, copper)
        if side > 0:
            move_new_objects(before, Matrix.Rotation(pi, 4, 'Z'))


def tower(brick, slate, stone, glass, lead, copper):
    x, y, r = -22.97, -8.2, 5.16
    shape = [Vector((x + a, y + b, 0)) for a, b in ((-3.96, -r), (3.96, -r), (r, -3.96),
             (r, 3.96), (3.96, r), (-3.96, r), (-r, 3.96), (-r, -3.96))]
    brick_shell(shape, 20.82, brick, stone)
    base = [(v.x, v.y, 20.84) for v in shape]
    roof = base + [(x, y, 25.02)]
    masonry_uv(mesh('Eight-sided tower slate roof', roof, [(i, (i + 1) % 8, 8) for i in range(8)], slate),
               (4.8, 3.1), roof=True)
    finial = [(x - 0.20, y - 0.20, 25.0), (x + 0.20, y - 0.20, 25.0), (x + 0.20, y + 0.20, 25.0),
              (x - 0.20, y + 0.20, 25.0), (x, y, 25.72)]
    mesh('Patinated copper tower finial', finial, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], copper)
    for index, (a, b) in enumerate(zip(shape, shape[1:] + shape[:1])):
        delta = b - a
        before = set(bpy.context.collection.objects)
        if index in (0, 6):
            window(0, 5.08, 5.77 if index == 0 else 5.10, 12.41, 5, stone, glass, lead, shallow=True)
            for offset in (-2.02, -1.01, 0, 1.01, 2.02):
                molding('Curved stone tracery in tall tower opening', [(offset - 0.43, 16.70),
                        (offset - 0.25, 15.94), (offset, 15.56), (offset + 0.25, 15.94), (offset + 0.43, 16.70)],
                        -0.31, 0.094, 0.145, stone)
                rosette(offset, -0.24, 10.04, 0.17, 0.056, stone)
            masonry('Gothic tower window stone belt', 0, -0.19, 9.82, 5.86, 0.25, 0.14, stone)
            for i in range(4):
                window((i - 1.5) * 1.23, 1.37, 1.03, 2.55, 1, stone, glass, lead, shallow=True)
        if index % 2:
            masonry('Cut stone corner battlement', 0, -0.04, 20.02, delta.length + 0.19, 0.33, 1.02, stone)
            molding('Corner battlement diagonal carving', [(-0.29, 20.33), (0.30, 19.75)], -0.215, 0.075, 0.064, lead)
            molding('Corner battlement diagonal carving', [(-0.27, 19.75), (0.32, 20.33)], -0.213, 0.075, 0.064, lead)
        else:
            for z in (18.65, 19.28, 19.89, 20.52):
                for off in (-2.5, -1.5, -0.5, 0.5, 1.5, 2.5):
                    masonry('Patterned stone key in upper tower brickwork', off, -0.041, z, 0.15, 0.13, 0.13, stone)
        for z in (4.48, 17.85):
            masonry('Continuous cast-stone tower belt', 0, -0.07, z, delta.length, 0.28, 0.16, stone)
        move_new_objects(before, Matrix.Translation((a + b) / 2) @ Matrix.Rotation(atan2(delta.y, delta.x), 4, 'Z'))


def door_portal(x, y, z, stone, glass, lead, oak, height=4.18):
    def round_head(width, tall):
        radius = width / 2
        return [(x - radius, z)] + [(x - radius * cos(pi * i / 20), z + tall - radius + radius * sin(pi * i / 20))
                                    for i in range(21)] + [(x + radius, z)]

    arch_xz = round_head(2.73, height)
    backdrop = [(a, y - 0.13, b) for a, b in arch_xz]
    mesh('Shadow within arched entry', backdrop, [tuple(reversed(range(len(backdrop))))], lead)
    for tier in range(3):
        molding('Layered stone entrance arch', round_head(3.14 - tier * 0.16, height + 0.21 - tier * 0.105),
                y - 0.47 + tier * 0.115, 0.135, 0.22, stone)
    for off in (-0.55, 0.55):
        masonry('Glazed oak leaf door', x + off, y - 0.21, z + 1.20, 1.04, 0.15, 2.39, oak)
        masonry('Reflected entry glazing', x + off, y - 0.304, z + 1.51, 0.67, 0.07, 1.34, glass)
        for row in range(3):
            masonry('Oak glazing bead', x + off, y - 0.35, z + 1.03 + row * 0.40, 0.66, 0.06, 0.04, oak)


def entry_and_north_wing(brick, slate, stone, glass, lead, oak):
    wing_transform = Matrix.Translation((-41.96, 3.02, 0)) @ Matrix.Rotation(-pi / 4, 4, 'Z')
    before = set(bpy.context.collection.objects)
    brick_shell(rectangle(0, 0, 15.35, 21.48), 10.88, brick, stone)
    gabled_roof('Angled north former small gymnasium', 15.58, 21.69, 10.78, 18.22, brick, slate, stone)
    for side in (-1, 1):
        objects = set(bpy.context.collection.objects)
        for x in (-4.4, 0, 4.4):
            window(x, 5.08, 2.38, 4.35, 2, stone, glass, lead, shallow=True)
            window(x, 1.39, 2.07, 2.38, 2, stone, glass, lead)
        window(0, 12.03, 0.61, 1.65, 1, stone, glass, lead)
        move_new_objects(objects, Matrix.Translation((0, side * 10.78, 0))
                         @ Matrix.Rotation(pi if side > 0 else 0, 4, 'Z'))
    for side in (-1, 1):
        objects = set(bpy.context.collection.objects)
        for x in (-6.72, -2.27, 2.23, 6.71):
            window(x, 5.47, 2.49, 3.78, 3, stone, glass, lead)
            window(x, 1.28, 2.10, 2.13, 2, stone, glass, lead)
        move_new_objects(objects, Matrix.Translation((side * 7.71, 0, 0)) @ Matrix.Rotation(side * pi / 2, 4, 'Z'))
    move_new_objects(before, wing_transform)

    connector = [Vector((u, v, 0)) for u, v in ((-36.08, -4.13), (-29.01, -6.43), (-28.02, -8.17),
                 (-18.1, -8.1), (-17.45, 5.50), (-28.15, 5.65), (-34.86, 3.84))]
    brick_shell(connector, 9.0, brick, stone)
    verts = [(-36.24, -4.18, 9.03), (-28.10, -6.67, 9.03), (-19.91, -7.04, 9.03),
             (-19.91, 5.75, 9.03), (-33.46, 5.75, 9.03), (-31.77, 0.55, 12.72), (-22.12, 0.25, 12.72)]
    masonry_uv(mesh('Hipped entry-link slate roof', verts, [(0, 1, 5), (1, 2, 6, 5), (2, 3, 6), (3, 4, 5, 6), (4, 0, 5)], slate),
               (4.8, 3.1), roof=True)
    before = set(bpy.context.collection.objects)
    door_portal(0, -0.14, 1.88, stone, glass, lead, oak)
    for z, w, t in ((6.55, 3.85, 0.22), (6.87, 3.26, 0.15)):
        masonry('Elaborate entry entablature', 0, -0.44, z, w, 0.28, t, stone)
    cornice = [(-1.82 + 3.64 * i / 16, 6.53 + 0.62 * sin(pi * i / 16)) for i in range(17)]
    molding('Segmental upper entrance molding', cornice, -0.51, 0.14, 0.13, stone)
    shield = [(-0.23, 6.60), (-0.23, 7.04), (0.23, 7.04), (0.23, 6.60), (0, 6.47), (-0.23, 6.60)]
    molding('Central cast-stone shield relief', shield, -0.61, 0.067, 0.071, stone)
    window(0, 7.07, 2.73, 1.56, 3, stone, glass, lead)
    for off in (-1.74, 1.74):
        masonry('Portal carved stone pilaster', off, -0.47, 4.23, 0.28, 0.39, 4.7, stone)
        masonry('Wrought lantern by oak entry', off * 1.26, -0.74, 4.68, 0.24, 0.24, 0.45, lead)
    for index in range(4):
        h, d = (index + 1) * 0.14, 1.68 - index * 0.28
        masonry('Wide brick front entry tread', 0, -0.61 - d / 2, 1.32 + h / 2, 4.74, d, h, brick)
        masonry('Cast-stone front step nose', 0, -0.61 - d + 0.07, 1.32 + h - 0.035, 4.78, 0.16, 0.069, stone)
    ramp = [(-6.16, -1.03, 1.22), (-2.43, -1.03, 1.88), (-2.43, -2.30, 1.88), (-6.16, -2.30, 1.22)]
    mesh('Sloped side approach to entrance', ramp, [(3, 2, 1, 0)], stone)
    for index in range(6):
        fraction = index / 5
        x, z = -6.16 + fraction * 3.73, 1.22 + fraction * 0.66
        masonry('Slender wheelchair ramp baluster', x, -2.31, z + 0.43, 0.044, 0.046, 0.86, lead)
    handrail = masonry('Continuous sloped ramp handrail', -4.295, -2.31, 2.46, 3.79, 0.068, 0.073, lead)
    handrail.rotation_euler.y = -atan2(0.66, 3.73)
    move_new_objects(before, Matrix.Translation((-32.51, -5.53, 0)) @ Matrix.Rotation(-0.29, 4, 'Z'))


def pool(points, brick, slate, stone, glass, lead, oak):
    brick_shell(slice_x(points, 26.49, 1), 9.46, brick, stone)
    before = set(bpy.context.collection.objects)
    gabled_roof('Former pool front gable', 17.55, 35.57, 9.46, 15.98, brick, slate, stone)
    move_new_objects(before, Matrix.Translation((35.71, -2.21, 0)))
    for side in (-1, 1):
        before = set(bpy.context.collection.objects)
        for i in (-1, 0, 1):
            window(i * 3.07, 4.75 if side < 0 else 2.83, 2.70, 5.23 if side < 0 else 5.44, 2,
                   stone, glass if side < 0 or i else lead, lead, shallow=True)
        window(0, 11.05, 1.05, 1.0, 1, stone, lead, lead)
        if side < 0:
            masonry('Small south wing entry projection', 0, -0.21, 1.89, 8.45, 0.81, 5.91, brick)
            door_portal(0, -0.65, -0.23, stone, glass, lead, oak, height=3.48)
            for x in (-2.88, 2.88):
                local = set(bpy.context.collection.objects)
                window(x, 0.17, 1.23, 2.11, 2, stone, glass, lead)
                move_new_objects(local, Matrix.Translation((0, -0.61, 0)))
            masonry('Low pool wing limestone band', 0, -0.59, 4.57, 8.49, 0.42, 0.22, stone)
        move_new_objects(before, Matrix.Translation((35.71, -20.55 if side < 0 else 15.90, 0))
                         @ Matrix.Rotation(pi if side > 0 else 0, 4, 'Z'))
    before = set(bpy.context.collection.objects)
    for x in (-13.2, -8.78, -4.36, 0, 4.39, 8.76, 13.2):
        window(x, 3.48, 2.58, 4.49, 2, stone, glass, lead, shallow=True)
    move_new_objects(before, Matrix.Translation((44.51, -2.23, 0)) @ Matrix.Rotation(pi / 2, 4, 'Z'))


def render(scene, output, name, transform, camera_position, target, scale):
    if scene.camera is None:
        bpy.ops.object.camera_add()
        scene.camera = bpy.context.object
    camera = scene.camera
    camera.location = transform @ Vector(camera_position)
    camera.rotation_euler = (transform @ Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = scale
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.color_type = 'TEXTURE'
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = 'BOTH'
    scene.render.resolution_x = 1430
    scene.render.resolution_y = 900
    scene.render.filepath = str(output / f'hutchinson-hall-{name}.png')
    bpy.ops.render.render(write_still=True)


def main(output):
    output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    center, transform, points = footprint()
    scene['osm_way'] = str(OSM_ID)
    scene['game_center'] = center
    scene['reference'] = 'https://facilities.uw.edu/files/media/hutchison-hra-final-p-25-44-june-8-2012.pdf'
    brick = material('Variegated brown running bond', (0.30, 0.19, 0.13))
    slate = material('Weathered gray slate', (0.19, 0.22, 0.22))
    stone = material('Pinkish-gray cast stone', (0.56, 0.50, 0.44))
    glass = material('Blue-gray leaded glass', (0.13, 0.20, 0.23), 0.24)
    lead = material('Dark patinated mullions', (0.12, 0.14, 0.14), 0.66)
    copper = material('Oxidized roof copper', (0.19, 0.36, 0.32), 0.62)
    oak = material('Weathered oak exterior doors', (0.14, 0.079, 0.046))
    course_texture(brick, 'Hutchinson original mixed tawny brick', (0.55, 0.425, 0.36),
                   (0.60, 0.525, 0.475), (512, 256), 21, 19)
    course_texture(slate, 'Hutchinson original weathered slate', (0.37, 0.408, 0.409),
                   (0.30, 0.32, 0.32), (512, 256), 21, 18)
    gym(points, brick, slate, stone, glass, lead, copper)
    tower(brick, slate, stone, glass, lead, copper)
    entry_and_north_wing(brick, slate, stone, glass, lead, oak)
    pool(points, brick, slate, stone, glass, lead, oak)
    for obj in list(bpy.context.collection.objects):
        if obj.data.materials[0] == brick and not obj.data.uv_layers:
            masonry_uv(obj, (4.70, 2.27))
        obj.matrix_world = transform @ obj.matrix_world
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(output / 'hutchinson-hall.blend'))
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name = 'Hutchinson Hall'
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(output / 'hutchinson-hall.glb'), export_format='GLB')
    render(scene, output, 'stevens-way', transform, (-52, -125, 32), (-3, 0, 10.7), 119)
    render(scene, output, 'denny-field', transform, (76, 120, 36), (-3, 0, 10.5), 121)
    print('Hutchinson Hall manifest center:', center)


if __name__ == '__main__':
    main(Path(sys.argv[sys.argv.index('--') + 1]).resolve())
