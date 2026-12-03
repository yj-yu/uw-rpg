"""Build Smith Hall from its mapped footprint and Quad elevation photographs."""

import json
from math import atan2
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_suzzallo_facade import arch, material, mesh


ROOT = Path(__file__).resolve().parents[2]
PROFILES = {
    'smith-hall': (118781383, 4.15, 15.4, 22.0, (0.32, 0.145, 0.095), 'right'),
    'raitt-hall': (26447626, 3.4, 14.8, 22.8, (0.37, 0.177, 0.114), 'arch'),
    'savery-hall': (26447622, 4.4, 14.6, 21.4, (0.30, 0.127, 0.080), 'gable'),
    'miller-hall': (160546650, 3.75, 15.7, 23.4, (0.29, 0.119, 0.079), 'tower'),
}


def block(name, x, y, z, width, depth, height, surface):
    dx, dy, dz = width / 2, depth / 2, height / 2
    vertices = [(x + sx * dx, y + sy * dy, z + sz * dz) for sz in (-1, 1)
                for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    mesh(name, vertices, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4),
                          (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], surface)


def footprint(osm_id):
    world = json.loads((ROOT / 'data/world.json').read_text(encoding='utf-8'))
    points = next(b['points'] for b in world['buildings'] if b['id'] == osm_id)[:-1]
    center = [round(sum(axis) / len(axis), 3) for axis in zip(*points)]
    # Blender's +Y maps to the game's -Z.
    ring = [Vector((x - center[0], center[1] - z)) for x, z in points]
    return center, ring


def build(ring, center, profile):
    _, bay_spacing, wall_height, ridge_height, brick_color, entrance = profile
    brick = material('Red brick', brick_color)
    dark_brick = material('Recessed brick spandrels', (0.24, 0.092, 0.055))
    stone = material('Buff cast stone', (0.64, 0.55, 0.41))
    glass = material('Dark leaded glazing', (0.063, 0.112, 0.137), 0.31)
    slate = material('Green-gray roofing', (0.13, 0.22, 0.19))
    oak = material('Door panels', (0.096, 0.045, 0.025))
    edges = list(zip(ring, ring[1:] + ring[:1]))
    if sum(a.x * b.y - a.y * b.x for a, b in edges) < 0:
        edges = [(b, a) for a, b in edges]
        ring.reverse()

    count = len(ring)
    shell = [(p.x, p.y, z) for z in (0, wall_height) for p in ring]
    shell_faces = [tuple(reversed(range(count))), tuple(range(count, 2 * count))]
    shell_faces.extend((i, (i + 1) % count, (i + 1) % count + count, i + count) for i in range(count))
    mesh('OSM building shell', shell, shell_faces, brick)

    # Select the long elevation whose outward normal points toward the Quad lawn.
    lawn = Vector((38 - center[0], center[1] + 225))
    def quad_facing(edge):
        start, end = edge
        delta = end - start
        outward = Vector((delta.y, -delta.x)).normalized()
        return delta.length * max(0, outward.dot((lawn - (start + end) / 2).normalized()))

    front = max(edges, key=quad_facing)
    front_direction = (front[1] - front[0]).normalized()
    for start, end in edges:
        delta = end - start
        length = delta.length
        if length < 3.5:
            continue
        direction = delta.normalized()
        rotation = atan2(delta.y, delta.x)
        inward = Vector((-direction.y, direction.x))
        quad_side = direction.dot(front_direction) > 0.98 and abs((start - front[0]).dot(inward)) < 0.8
        midpoint = (start + end) / 2
        before = set(bpy.context.collection.objects)
        for z, height in ((0.75, 1.5), (3.7, 0.19), (wall_height - 0.5, 0.39), (wall_height - 0.02, 0.17)):
            block('Continuous stone course', 0, -0.10, z, length, 0.32, height, stone)

        bays = max(1, round(length / bay_spacing))
        entry_bay = bays - 2 if entrance == 'right' else bays // 2
        bay = length / bays
        for index in range(bays):
            x = (index + 0.5) * bay - length / 2
            width = min(2.75, bay * 0.73)
            block('Recessed window bay', x, -0.035, 8.7, width + 0.33, 0.12, 10.0, dark_brick)
            for floor, z in enumerate((1.7, 4.35, 7.65, 10.85)):
                if (start, end) == front and index == entry_bay and floor < 2:
                    continue
                height = 1.61 if floor == 0 else 2.63
                block('Cast stone window frame', x, -0.16, z + height / 2, width, 0.25, height, stone)
                block('Recessed glazing', x, -0.23, z + height / 2, width - 0.25, 0.15, height - 0.24, glass)
                for offset in (-width / 6, width / 6):
                    block('Window mullion', x + offset, -0.32, z + height / 2, 0.074, 0.10, height, stone)
                block('Window transom', x, -0.33, z + height * 0.72, width, 0.11, 0.078, stone)
                block('Projecting window sill', x, -0.24, z, width + 0.12, 0.46, 0.16, stone)
            if quad_side:
                block('Brick pier', x - bay / 2, -0.13, 8.9, 0.39, 0.38, 10.2, brick)
                block('Pier capital', x - bay / 2, -0.20, 14.18, 0.57, 0.49, 0.34, stone)

        if (start, end) == front:
            x = (entry_bay + 0.5) * bay - length / 2
            arch('Quad entry arch', x, -0.66, 0.12, 3.05, 4.22, 0.30, stone, oak)
            block('Door center stile', x, -0.49, 1.54, 0.10, 0.14, 2.80, stone)
            block('Canopy lintel', x, -0.44, 4.54, 3.46, 0.89, 0.31, stone)
            for index in range(3 if entrance == 'right' else 5):
                depth = 2.1 - index * 0.39
                rise = (index + 1) * 0.14
                block('Entry step', x, -depth * 0.5, rise * 0.5, 3.35, depth, rise, stone)
            if entrance in ('gable', 'tower'):
                width = min(bay * 1.55, 6.2)
                base = wall_height - 0.12
                top = ridge_height - (1.0 if entrance == 'tower' else 2.4)
                gable = [(x + offset, y, z) for y in (-0.25, 1.9)
                         for offset, z in ((-width / 2, base), (width / 2, base), (0, top))]
                mesh('Quad entrance cross gable', gable,
                     [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], brick)
                arch('Gable lancet', x, -0.48, base + 0.15, 1.05, 1.9, 0.13, stone, glass)

        transform = Matrix.Translation(midpoint.to_3d()) @ Matrix.Rotation(rotation, 4, 'Z')
        for obj in set(bpy.context.collection.objects) - before:
            obj.matrix_world = transform @ obj.matrix_world

    direction = front_direction
    inward = Vector((-direction.y, direction.x))
    u_min, u_max = min(v.dot(direction) for v in ring) + 4, max(v.dot(direction) for v in ring) - 4
    v_min = front[0].dot(inward) + 0.1
    v_max = min(v_min + 15.5, max(v.dot(inward) for v in ring) - 1)
    roof = [(*(direction * u + inward * v), z) for u in (u_min, u_max)
            for v, z in ((v_min, wall_height), ((v_min + v_max) / 2, ridge_height), (v_max, wall_height))]
    mesh('Main gable roof', roof,
         [(0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0), (0, 1, 2), (3, 5, 4)], slate)
    return (front[0] + front[1]) / 2, inward


def main(output, slug):
    output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    profile = PROFILES[slug]
    center, ring = footprint(profile[0])
    midpoint, inward = build(ring, center, profile)
    scene['osm_way'] = str(profile[0])
    scene['game_center'] = center
    scene['reference'] = 'https://facilities.uw.edu/files/media/ah_nomination_220926-web.pdf#page=81'
    scene['scope'] = 'Photo-guided Quad elevation and approximated secondary elevations'
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(output / f'{slug}.blend'))
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name = slug.replace('-', ' ').title()
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    model = bpy.context.object
    bpy.ops.export_scene.gltf(filepath=str(output / f'{slug}.glb'), export_format='GLB')

    position = midpoint - inward * 72 + Vector((-19, -13))
    bpy.ops.object.camera_add(location=(*position, 34))
    camera = bpy.context.object
    rotation = (Vector((0, 0, 10)) - camera.location).to_track_quat('-Z', 'Y')
    camera.rotation_euler = rotation.to_euler()
    projected = [rotation.inverted() @ (model.matrix_world @ Vector(corner)) for corner in model.bound_box]
    low_x, high_x = min(v.x for v in projected), max(v.x for v in projected)
    low_y, high_y = min(v.y for v in projected), max(v.y for v in projected)
    view = rotation.inverted() @ camera.location
    camera.location = rotation @ Vector(((low_x + high_x) / 2, (low_y + high_y) / 2, view.z))
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = max(high_x - low_x, (high_y - low_y) * 1400 / 900) * 1.09
    scene.camera = camera
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.color_type = 'MATERIAL'
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = 'BOTH'
    scene.render.resolution_x = 1400
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(output / f'{slug}.png')
    bpy.ops.render.render(write_still=True)
    print(f'{slug} game center: {center}')


if __name__ == '__main__':
    output, *slugs = sys.argv[sys.argv.index('--') + 1:]
    for slug in slugs or ['smith-hall']:
        main(Path(output).resolve(), slug)
