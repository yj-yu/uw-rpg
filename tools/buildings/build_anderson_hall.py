"""Build the photo-guided, georeferenced exterior of UW Anderson Hall."""

import json
from math import atan2, cos, pi, sin
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector
import numpy as np


sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_suzzallo_facade import arch, arch_path, masonry, material, mesh, molding, rosette


ROOT = Path(__file__).resolve().parents[2]
OSM_ID = 52325619
EAVES = 13.80
RIDGE = 20.7
END_RIDGE = 21.3


def footprint():
    world = json.loads((ROOT / 'data/world.json').read_text(encoding='utf-8'))
    points = next(b['points'] for b in world['buildings'] if b['id'] == OSM_ID)[:-1]
    center = [round(sum(axis) / len(axis), 3) for axis in zip(*points)]
    angle = atan2(points[3][1] - points[9][1], points[9][0] - points[3][0])
    rotation = Matrix.Rotation(angle, 4, 'Z')
    local = [rotation.inverted() @ Vector((x - center[0], center[1] - z, 0)) for x, z in points]
    return center, rotation, local


def course_texture(surface, name, brick, mortar, size, rows, columns):
    """Create an original repeatable game texture for masonry or natural slate."""
    width, height = size
    rng = np.random.default_rng(52325619)
    y, x = np.indices((height, width))
    row = y * rows / height
    column = x * columns / width + (row.astype(int) % 2) * 0.5
    tones = rng.uniform(0.73, 1.23, (rows, columns))
    tone = tones[row.astype(int), column.astype(int) % columns] + rng.uniform(-0.046, 0.046, (height, width))
    joint = (row % 1 < (0.075 if columns > 15 else 0.10)) | (column % 1 < 0.045)
    pixels = np.ones((height, width, 4), dtype=np.float32)
    pixels[:, :, :3] = np.where(joint[:, :, None], mortar, tone[:, :, None] * np.array(brick))
    pixels = np.clip(pixels, 0, 1)
    image = bpy.data.images.new(name, width, height, alpha=True)
    image.colorspace_settings.name = 'sRGB'
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    nodes = surface.node_tree.nodes
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = image
    nodes.active = tex
    surface.node_tree.links.new(tex.outputs['Color'], nodes.get('Principled BSDF').inputs['Base Color'])


def masonry_uv(obj, scale, roof=False):
    coords = obj.data.uv_layers.new(name='Course coordinates')
    for face in obj.data.polygons:
        longitudinal = 0 if abs(face.normal.y) > abs(face.normal.x) else 1
        for index in face.loop_indices:
            x, y, z = obj.data.vertices[obj.data.loops[index].vertex_index].co
            if roof:
                coords.data[index].uv = (x / scale[0], (y + z * 0.54) / scale[1])
            else:
                coords.data[index].uv = ((x, y)[longitudinal] / scale[0], z / scale[1])


def shell(points, lower, upper, surface):
    if sum(a.x * b.y - a.y * b.x for a, b in zip(points, points[1:] + points[:1])) < 0:
        points = points[::-1]
    n = len(points)
    vertices = [(p.x, p.y, z) for z in (lower, upper) for p in points]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    faces.extend((i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n))
    return mesh('Mapped masonry footprint', vertices, faces, surface)


def gable_roofs(brick, slate, stone):
    main = [(-18.1, -6.05, EAVES), (18.3, -6.05, EAVES), (18.3, 8.98, EAVES),
            (-18.1, 8.98, EAVES), (-18.1, 1.46, RIDGE), (18.3, 1.46, RIDGE)]
    masonry_uv(mesh('Long slate roof', main, [(0, 1, 5, 4), (4, 5, 2, 3)], slate), (5.5, 3.4), roof=True)
    for center, width, south in ((-18.03, 11.03, -10.18), (18.37, 11.76, -9.86)):
        left, right = center - width / 2, center + width / 2
        north = 10.82
        slopes = [(left, south, EAVES), (right, south, EAVES), (center, south, END_RIDGE),
                  (left, north, EAVES), (right, north, EAVES), (center, north, END_RIDGE)]
        masonry_uv(mesh('End pavilion slate roof', slopes, [(0, 2, 5, 3), (2, 1, 4, 5)], slate),
                   (3.4, 5.5), roof=True)
        masonry_uv(mesh('Brick pavilion gables', slopes, [(0, 1, 2), (5, 4, 3)], brick), (5.1, 2.6))
        for front in (south, north):
            molding('Raking stone gable coping', [(left, EAVES), (center, END_RIDGE), (right, EAVES)],
                    front, 0.21, 0.26, stone)
            span = width * 0.50
            masonry('Gable stone tie course', center, front, 17.55, span, 0.19, 0.15, stone)


def window(x, z, width, height, lights, stone, glass, lead, pointed=False, shallow=False):
    """Window bays have their own glazing and sandstone faces."""
    if pointed:
        outline = arch_path(x, z, width, height)
    elif shallow:
        outline = [(x - width / 2, z), (x - width / 2, z + height - 0.38)]
        outline.extend((x + t * width / 2, z + height - 0.38 * t * t) for t in (-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1))
        outline.append((x + width / 2, z))
    else:
        outline = [(x - width / 2, z), (x - width / 2, z + height), (x + width / 2, z + height), (x + width / 2, z)]
    mesh('Inset leaded glazing', [(a, -0.038, b) for a, b in outline],
         [tuple(reversed(range(len(outline))))], glass)
    molding('Cast-stone window surround', outline, -0.32, 0.22, 0.31, stone)
    molding('Deep secondary window molding', [(x + (a - x) * 0.961, z + (b - z) * 0.978) for a, b in outline],
            -0.22, 0.102, 0.20, stone)
    masonry('Projecting window sill', x, -0.18, z, width + 0.18, 0.43, 0.15, stone)
    for i in range(lights):
        offset = (i + 0.5) / lights - 0.5
        cx = x + offset * width
        top = z + height - (abs(offset * 2) ** 2 * width * 0.75 if pointed else 0.35 * abs(offset * 2))
        if i:
            mullion_x = cx - width / (2 * lights)
            molding('Tapered stone mullion', [(mullion_x, z), (mullion_x, top)],
                    -0.27, 0.14, 0.18, stone)
        for lane in range(1, 4):
            sub = cx + (lane - 2) * width / lights / 4
            masonry('Vertical lead line', sub, -0.059, (top + z) / 2, 0.028, 0.026, top - z - 0.20, lead)
        for level in range(1, int((top - z) / 0.43)):
            masonry('Horizontal lead line', cx, -0.061, z + level * 0.43, width / lights, 0.029, 0.027, lead)
        if pointed:
            branch = [(cx - width / lights * 0.41, top - 0.5), (cx, top - 1.3),
                      (cx + width / lights * 0.41, top - 0.5)]
            molding('Branching Gothic tracery', branch, -0.22, 0.088, 0.14, stone)
    if pointed:
        rosette(x, -0.29, z + height - 0.93, 0.41, 0.076, stone)


def move_new_objects(objects, transform):
    for obj in set(bpy.context.collection.objects) - objects:
        obj.matrix_world = transform @ obj.matrix_world


def north_portal(stone, darker, glass, oak, lead):
    opening = arch_path(0, 0.56, 2.52, 4.22)
    front = [(x, -1.55, z) for x, z in opening]
    back = [(x * 0.92, -0.14, z) for x, z in opening]
    length = len(opening)
    mesh('Deep Gothic north entry reveal', front + back,
         [(i, i + length, i + 1 + length, i + 1) for i in range(length - 1)], darker)
    for a, b in zip(opening[1:-2], opening[2:-1]):
        mesh('Upper portal spandrel', [(a[0], -1.54, a[1]), (b[0], -1.54, b[1]),
             (b[0], -1.54, 5.51), (a[0], -1.54, 5.51)], [(0, 1, 2, 3)], stone)
    for step in range(4):
        height = 0.14 * (step + 1)
        depth = 1.22 - 0.21 * step
        masonry('North entrance granite step', 0, -1.48 - depth / 2, height / 2, 3.22, depth, height, stone)
    for side in (-1, 1):
        masonry('Carved side pier', side * 1.50, -0.89, 3.05, 0.53, 1.30, 4.98, stone)
        molding('Recessed vertical panel', [(side * 1.5, 1.14), (side * 1.5, 4.92)], -1.56, 0.16, 0.10, darker)
        masonry('Vaned wall lantern', side * 1.47, -1.64, 2.51, 0.19, 0.18, 0.41, lead)
        masonry('Old oak door', side * 0.53, -0.12, 1.88, 1.02, 0.19, 2.64, oak)
        masonry('Door glass panel', side * 0.53, -0.22, 2.03, 0.69, 0.06, 1.37, glass)
    for layer in range(3):
        molding('Layered north Gothic archive', arch_path(0, 0.55, 2.6 - layer * 0.16, 4.32 - layer * 0.10),
                -1.62 + layer * 0.17, 0.13, 0.24, stone)
    masonry('North portal lintel coping', 0, -0.77, 5.6, 3.82, 1.68, 0.19, stone)
    arch('Upper glazed north door fanlight', 0, -0.22, 3.17, 1.91, 0.98, 0.10, stone, glass)


def south_portal(stone, glass, darkmetal):
    masonry('Two-story south curtain wall', 0, -0.13, 2.82, 3.88, 0.17, 5.64, glass)
    for x in (-1.99, -1.25, -0.64, 0, 0.64, 1.25, 1.99):
        masonry('Bronze south curtain-wall vertical', x, -0.30, 2.85, 0.089, 0.23, 5.69, darkmetal)
    for z in (0.09, 2.37, 2.78, 5.66):
        masonry('Bronze south curtain-wall horizontal', 0, -0.29, z, 4.06, 0.22, 0.11, darkmetal)
    masonry('Glazed courtyard canopy', 0, -0.81, 2.77, 4.1, 1.40, 0.095, glass)
    masonry('Canopy narrow edge', 0, -1.55, 2.77, 4.10, 0.11, 0.11, darkmetal)
    for x in (-0.86, 0.86):
        masonry('South entry door rail', x, -0.37, 1.26, 0.07, 0.11, 2.29, darkmetal)
    for side in (-1, 1):
        masonry('Courtyard stone reveal', side * 2.10, -0.19, 2.86, 0.21, 0.38, 5.72, stone)


def elevations(stone, brick, glass, lead, oak, darkmetal, darker):
    for north in (True, False):
        y = 8.84 if north else -5.94
        direction = Matrix.Rotation(pi if north else 0, 4, 'Z')
        transform = Matrix.Translation((0, y, 0)) @ direction
        before = set(bpy.context.collection.objects)
        for i in range(-2, 3):
            x = i * 4.89
            window(x, 7.22, 4.21, 4.68, 4, stone, glass, lead, shallow=True)
            if i != 0:
                window(x, 2.08 if north else 3.62, 4.14, 3.12, 4, stone, glass, lead)
                if not north:
                    window(x, 0.34, 4.04, 2.57, 4, stone, glass, lead)
                if north:
                    rosette(x, -0.28, 5.88, 0.24, 0.07, stone)
            for side in (-1, 1):
                sx = x + side * 2.34
                molding('Stepped ornamental pier', [(sx, 6.81), (sx, 9.56), (sx, 11.8), (sx, 12.28)],
                        -0.28, 0.35, 0.45, stone)
                masonry('Pier step', sx, -0.38, 8.92, 0.51, 0.51, 0.21, stone)
            masonry('Terracotta spandrel cap', x, -0.22, 7.04, 4.15, 0.42, 0.17, stone)
        for z in (1.11, 2.01, 13.72):
            masonry('Continuous stone eave or base course', 0, -0.08, z, 24.67, 0.24, 0.14, stone)
        if north:
            north_portal(stone, darker, glass, oak, lead)
        else:
            south_portal(stone, glass, darkmetal)
            cap = [(-2.23, -0.11, EAVES), (2.23, -0.11, EAVES), (0, -0.11, 17.45)]
            masonry_uv(mesh('Small south central brick gable', cap, [(0, 1, 2)], brick), (5.1, 2.6))
            molding('Central south gable coping', [(x, z) for x, _, z in cap[::2]] + [(2.23, EAVES)], -0.15, 0.19, 0.2, stone)
            window(0, 14.1, 0.86, 1.24, 2, stone, glass, lead)
        move_new_objects(before, transform)

        for x in (-18.02, 18.27):
            before = set(bpy.context.collection.objects)
            local_x = -x if north else x
            if north:
                window(local_x, 6.20, 6.76, 8.38, 5, stone, glass, lead, pointed=True)
                window(local_x, 2.16, 6.61, 3.73, 5, stone, glass, lead)
                for offset in (-2.30, -1.15, 0, 1.15, 2.30):
                    rosette(local_x + offset, -0.26, 6.04, 0.24, 0.063, stone)
            else:
                window(local_x, 3.33, 5.15, 3.65, 5, stone, glass, lead)
                window(local_x, 0.29, 4.92, 2.71, 4, stone, glass, lead, shallow=True)
            for offset in (-4.47, 4.47):
                molding('Pavilion finial buttress', [(local_x + offset, 5.85), (local_x + offset, 12.51),
                        (local_x + offset, 13.85)], -0.20, 0.39, 0.32, stone)
            window(local_x, 17.15, 0.78, 1.8, 2, stone, darker, lead, shallow=True)
            move_new_objects(before, Matrix.Translation((0, 10.79 if north else (-10.17 if x < 0 else -9.8), 0)) @ direction)

    for side in (-1, 1):
        before = set(bpy.context.collection.objects)
        for x in (-7.18, -2.38, 2.42, 7.22):
            window(x, 6.40, 2.41, 4.55, 2, stone, glass, lead, shallow=True)
            window(x, 1.95, 2.52, 3.05, 2, stone, glass, lead)
        move_new_objects(before, Matrix.Translation((side * (24.31 if side > 0 else 23.58), 0, 0))
                         @ Matrix.Rotation(side * pi / 2, 4, 'Z'))


def render(scene, path, location):
    if scene.camera is None:
        bpy.ops.object.camera_add()
        scene.camera = bpy.context.object
    camera = scene.camera
    camera.location = location
    camera.rotation_euler = (Vector((0, 0, 9.4)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = 60
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.color_type = 'TEXTURE'
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = 'BOTH'
    scene.render.resolution_x = 1400
    scene.render.resolution_y = 850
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
    scene['source'] = 'https://facilities.uw.edu/files/media/ah_nomination_220926-web.pdf#page=83'
    brick = material('Anderson Hall multitone stretcher bond', (0.34, 0.17, 0.10))
    slate = material('Gray-green natural slate', (0.18, 0.24, 0.22))
    stone = material('Pale gray cast stone', (0.52, 0.49, 0.42))
    darker = material('Darkened stone reveals', (0.28, 0.25, 0.20))
    glass = material('Blue gray leaded glass', (0.12, 0.19, 0.20), 0.23)
    lead = material('Steel lead cames', (0.23, 0.25, 0.23))
    oak = material('Dark oak doors', (0.088, 0.056, 0.031))
    bronze = material('South entry bronze metal', (0.18, 0.12, 0.075), 0.44)
    course_texture(brick, 'Original weathered brick and mortar', (0.54, 0.35, 0.28), (0.57, 0.51, 0.41), (512, 256), 23, 20)
    course_texture(slate, 'Original gray-green slate courses', (0.31, 0.39, 0.37), (0.25, 0.31, 0.30), (512, 256), 16, 17)
    masonry_uv(shell(points, 1.0, EAVES, brick), (5.1, 2.6))
    shell(points, 0, 1.02, stone)
    gable_roofs(brick, slate, stone)
    elevations(stone, brick, glass, lead, oak, bronze, darker)
    for obj in list(bpy.context.collection.objects):
        obj.matrix_world = transform @ obj.matrix_world
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(output / 'anderson-hall.blend'))
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name = 'Anderson Hall'
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(output / 'anderson-hall.glb'), export_format='GLB')
    render(scene, output / 'anderson-hall-north.png', (29, 66, 29))
    render(scene, output / 'anderson-hall-south.png', (-26, -68, 31))
    print('Anderson Hall manifest center:', center)


if __name__ == '__main__':
    main(Path(sys.argv[sys.argv.index('--') + 1]).resolve())
