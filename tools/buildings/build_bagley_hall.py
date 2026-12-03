"""Build the mapped, photo-guided Daniel Bagley Hall exterior in Blender."""

import json
from math import atan2, cos, pi, sin
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_anderson_hall import course_texture, masonry_uv, move_new_objects, shell
from build_suzzallo_facade import masonry, material, mesh, molding


ROOT = Path(__file__).resolve().parents[2]
OSM_ID = 222825537
EAST_GRADE = 3.75
ROOF = 22.72
EAST_PARAPET = 25.085  # Architect's HRA reports ~70 feet above east grade.
GROUND_ANCHOR = (-92.453, 181.504)


def footprint():
    world = json.loads((ROOT / 'data/world.json').read_text(encoding='utf-8'))
    points = next(building['points'] for building in world['buildings'] if building['id'] == OSM_ID)[:-1]
    center = [round(sum(axis) / len(axis), 3) for axis in zip(*points)]
    angle = atan2(points[8][1] - points[3][1], points[3][0] - points[8][0])
    rotation = Matrix.Rotation(angle, 4, 'Z')
    local = [rotation.inverted() @ Vector((x - center[0], center[1] - z, 0)) for x, z in points]
    if sum(a.x * b.y - a.y * b.x for a, b in zip(local, local[1:] + local[:1])) < 0:
        local.reverse()
    return center, rotation, local


def steel_window(x, z, width, tall, lights, border, glazing, frame):
    masonry('Dark inset steel window reveal', x, -0.035, z + tall / 2, width, 0.12, tall, border)
    pane_width = width / lights
    for index in range(lights):
        center = x - width / 2 + (index + 0.5) * pane_width
        visible_width = pane_width - 0.12
        masonry('Leaded laboratory pane', center, -0.105, z + tall / 2, visible_width, 0.024, tall - 0.10,
                glazing[(index + int(z)) % len(glazing)])
        masonry('Narrow steel center mullion', center, -0.135, z + tall / 2, 0.028, 0.045, tall - 0.07, frame)
        for row in range(1, 6):
            masonry('Steel sash transom', center, -0.135, z + row * tall / 6, visible_width, 0.046, 0.025, frame)
        if index:
            masonry('Structural window mullion', center - pane_width / 2, -0.112, z + tall / 2, 0.076, 0.094, tall, frame)


def shallow_arc(x, base, width, height):
    # Bagley's Tudor arches rise less than half their span above the impost.
    points = [(x - width / 2, base)]
    for step in range(25):
        t = step / 12 - 1
        points.append((x + t * width / 2, base + height - width * (0.25 * abs(t) ** 1.64 + 0.025 * abs(t))))
    points.append((x + width / 2, base))
    return points


def portal(x, base, width, size, stone, shadow, frame, glazing, lamp):
    outer = shallow_arc(x, base, width, size)
    inside = shallow_arc(x, base, width - 0.22, size - 0.17)
    front_y, back_y = -1.49, -0.11
    local = [(u, front_y, v) for u, v in outer] + [(u, back_y, v) for u, v in inside]
    n = len(outer)
    mesh('Deep cast-stone entrance vault', local, [(i, i + n, i + 1 + n, i + 1) for i in range(n - 1)], shadow)
    outer_top = base + size + 1.12
    for a, b in zip(outer[1:-2], outer[2:-1]):
        mesh('Tudor arch stone spandrel', [(a[0], front_y + 0.03, a[1]), (b[0], front_y + 0.03, b[1]),
             (b[0], front_y + 0.03, outer_top), (a[0], front_y + 0.03, outer_top)], [(0, 1, 2, 3)], stone)
    for index in range(3):
        molding('Archivolt band', shallow_arc(x, base, width - 0.16 * index, size - 0.12 * index),
                front_y + 0.11 * index, 0.16, 0.22, stone)
    masonry('Recessed translucent fanlight', x, -0.16, base + size * 0.69, width - 0.43, 0.09, size * 0.29, shadow)
    for i in range(4):
        leaf = (width - 0.43) / 4
        center = x - (width - 0.43) / 2 + (i + 0.5) * leaf
        masonry('Steel framed entrance door', center, -0.23, base + 1.13, leaf - 0.034, 0.14, 2.26, frame)
        for z, height in ((0.69, 0.65), (1.62, 1.02)):
            masonry('Glazed entrance door panel', center, -0.31, base + z, leaf * 0.71, 0.03, height, glazing)
    masonry('Entrance lantern drop', x, -0.95, base + size * 0.84, 0.045, 0.053, 0.75, frame)
    masonry('Warm frosted lantern', x, -0.95, base + size * 0.76, 0.21, 0.20, 0.48, lamp)
    for z in (base + size * 0.76 - 0.27, base + size * 0.76 + 0.27):
        masonry('Entrance lantern cap', x, -0.95, z, 0.26, 0.25, 0.07, frame)


def main_entry(brick, stone, dark, frame, glazing, lamp):
    base = EAST_GRADE + 0.53
    before = set(bpy.context.collection.objects)
    for x in (-2.61, 2.61):
        portal(x, base, 4.84, 4.70, stone, dark, frame, glazing[0], lamp)
    for x in (-5.4, 0, 5.4):
        masonry('Thick cast-stone entry pier', x, -0.88, base + 2.79, 0.78, 1.39, 5.58, stone)
        masonry('Worked cast-stone pier crown', x, -1.07, base + 5.52, 0.86, 0.99, 0.42, stone)
        relief = [(x - 0.29, base + 4.60), (x - 0.26, base + 4.03), (x, base + 3.80),
                  (x + 0.26, base + 4.03), (x + 0.29, base + 4.60), (x, base + 4.97), (x - 0.29, base + 4.60)]
        molding('Vertical entry pier relief', relief, -1.58, 0.069, 0.057, stone)
    for z, depth, width, thickness in ((base + 5.83, 0.93, 11.84, 0.28), (base + 5.39, 0.72, 11.73, 0.20)):
        masonry('Horizontal entry lintel band', 0, -1.07, z, width, depth, thickness, stone)
    for index in range(4):
        rise = (index + 1) * 0.133
        depth = 2.14 - 0.34 * index
        masonry('Wide Rainier Vista granite stair', 0, -1.46 - depth / 2, EAST_GRADE + rise / 2, 14.47, depth, rise, stone)
    for x in (-10.55, 10.55):
        masonry('East risalit broad brick pier', x, -0.26, EAST_GRADE + 9.83, 2.63, 0.69, 19.66, brick)
        masonry('East risalit broad pier cap', x, -0.28, 23.52, 2.76, 0.69, 0.22, stone)
    east_view = Matrix.Rotation(pi, 4, 'Z')
    move_new_objects(before, Matrix.Translation((5.06, 25.73, 0)) @ east_view)
    before = set(bpy.context.collection.objects)
    for x in (-7.1, -2.37, 2.37, 7.1):
        for z in (11.18, 16.48):
            steel_window(x, z, 3.41, 3.58, 3, dark, glazing, frame)
            masonry('Risalit window stone sill', x, -0.113, z, 3.61, 0.28, 0.16, stone)
    for x in (-4.74, 0, 4.74):
        masonry('Window pier capital', x, -0.16, 20.40, 0.62, 0.33, 0.62, stone)
    move_new_objects(before, Matrix.Translation((5.06, 25.805, 0)) @ east_view)


def roof_edge(a, b, metal, stone, inset, rise, height):
    dx, dy = b.x - a.x, b.y - a.y
    length = (b - a).length
    inward = Vector((-dy / length, dx / length, 0))
    inner_a, inner_b = a + inward * inset, b + inward * inset
    mesh('Standing seam roof perimeter', [(a.x, a.y, height), (b.x, b.y, height),
         (inner_b.x, inner_b.y, height + rise), (inner_a.x, inner_a.y, height + rise)], [(0, 1, 2, 3)], metal)
    before = set(bpy.context.collection.objects)
    masonry('Stone perimeter coping', 0, -0.04, height - 0.09, length, 0.27, 0.23, stone)
    if inset > 0.55:
        for i in range(1, int(length / 0.76)):
            x = -length / 2 + i * 0.76
            seam = masonry('Patinated standing seam', x, inset / 2, height + rise / 2 + 0.04,
                           0.035, (inset ** 2 + rise ** 2) ** 0.5, 0.048, metal)
            seam.rotation_euler.x = atan2(rise, inset)
    move_new_objects(before, Matrix.Translation((a + b) / 2) @ Matrix.Rotation(atan2(dy, dx), 4, 'Z'))


def elevations(points, brick, stone, dark, frame, glazing, copper, steel):
    for a, b in zip(points, points[1:] + points[:1]):
        delta, center = b - a, (a + b) / 2
        length = delta.length
        if length < 1.3:
            continue
        east = center.y > 22.1 and abs(delta.x) > length * 0.85
        raised = east and -7.83 <= center.x <= 18.10 and center.y > 24.7
        west = center.y < -23
        ordinal = -1 if center.x < 0 else 1
        before = set(bpy.context.collection.objects)
        if length >= 4.15 and not raised:
            count = max(1, round(length / (4.58 if east else 4.2)))
            spacing = length / count
            for i in range(count):
                x = (i + 0.5) * spacing - length / 2
                width = min(3.55, spacing * 0.71)
                levels = (5.95, 11.63, 17.05) if east else (1.15, 6.86, 12.34, 17.19)
                for z in levels:
                    steel_window(x, z, width, 3.40 if east or (west and 3.0 < z < 17.0) else 2.66,
                                 3 if width > 2.1 else 2, dark, glazing, frame)
                    if east:
                        masonry('Cast-stone sill strip', x, -0.135, z, width + 0.13, 0.24, 0.16, stone)
                if east:
                    px = x + ordinal * spacing / 2
                    masonry('Tall projecting brick strip pier', px, -0.10, 14.05, 0.42, 0.28, 14.23, brick)
                    masonry('Art Deco cast-stone capital', px, -0.173, 21.12, 0.63, 0.31, 0.71, stone)
        if east:
            masonry('East terrace stone string course', 0, -0.06, EAST_GRADE + 0.19, length, 0.25, 0.22, stone)
        elif west:
            masonry('West stone foundation belt', 0, -0.082, 3.67, length, 0.32, 0.17, stone)
        move_new_objects(before, Matrix.Translation(center) @ Matrix.Rotation(atan2(delta.y, delta.x), 4, 'Z'))

        if raised:
            roof_edge(a, b, copper, stone, 0.14, 0.12, EAST_PARAPET)
        elif west:
            roof_edge(a, b, steel, stone, 0.30, 0.77, ROOF - 0.05)
        else:
            roof_edge(a, b, copper, stone, 1.54, 0.78, ROOF - 0.13)


def duct_path(points, radius, metal):
    coords = []
    for index, point in enumerate(points):
        a, b = points[max(0, index - 1)], points[min(len(points) - 1, index + 1)]
        direction = (Vector(b) - Vector(a)).normalized()
        across = direction.cross(Vector((0, 1, 0))).normalized() * radius
        perpendicular = direction.cross(across)
        coords.extend(tuple(Vector(point) + across * cos(2 * pi * side / 10) + perpendicular * sin(2 * pi * side / 10))
                      for side in range(10))
    faces = [(10 * i + j, 10 * i + (j + 1) % 10, 10 * (i + 1) + (j + 1) % 10, 10 * (i + 1) + j)
             for i in range(len(points) - 1) for j in range(10)]
    mesh('External stainless paired lab exhaust', coords, faces, metal)


def west_entry(stone, dark, metal, glazing, lamp):
    before = set(bpy.context.collection.objects)
    portal(0, 0.15, 4.0, 4.20, stone, dark, metal, glazing[0], lamp)
    for x in (-2.35, 2.35):
        masonry('West entry cast-stone pier', x, -0.90, 2.25, 0.65, 1.19, 4.5, stone)
    for anchor in (-6.50, 0.0, 6.50):
        for side in (-1, 1):
            x = anchor + side * 0.31
            duct_path([(x + side * 0.73, -0.28, 11.8), (x + side * 0.54, -0.58, 12.19),
                       (x + side * 0.22, -0.65, 12.38), (x, -0.64, 12.76),
                       (x, -0.54, 20.28), (x, -0.23, 23.24), (x, -0.14, 23.48)], 0.175, metal)
    move_new_objects(before, Matrix.Translation((5.12, -37.28, 0)))


def roof_structure(stone, brick, roof_material, steel, copper, glazing):
    masonry('Raised east entrance parapet panel', 5.06, 24.91, (ROOF + EAST_PARAPET) / 2,
            26.1, 1.17, EAST_PARAPET - ROOF, brick)
    masonry('Raised center east parapet cap', 5.06, 25.2, EAST_PARAPET, 25.57, 1.25, 0.16, stone)
    for x in (-5.31, -0.11, 5.09, 10.29, 15.49):
        masonry('Raised east parapet accent', x, 25.60, 24.04, 0.27, 0.24, 2.08, stone)
    for x, y, width, depth, h in ((5.06, 15.07, 15.24, 3.05, 3.05), (-14.5, -15.22, 7.0, 4.4, 1.85),
                                   (15.0, -13.3, 9.15, 5.6, 2.28)):
        masonry('Precast roof penthouse', x, y, ROOF + h / 2, width, depth, h, stone)
        masonry('Copper-capped roof penthouse', x, y, ROOF + h + 0.035, width + 0.14, depth + 0.14, 0.07, copper)
        for delta in (-0.24, 0.24):
            masonry('Roof penthouse exhaust cap', x + width * delta, y, ROOF + h + 0.33, 0.69, 0.70, 0.56, steel)
    for x, y, width in ((-17, 3.56, 4.28), (-7.8, 5.6, 3.7), (7.9, 4.52, 3.9), (17.7, 4.52, 3.72),
                       (-14.68, -27.41, 8.4), (8.53, -26.25, 10.75)):
        masonry('Low strip roof skylight', x, y, ROOF + 0.22, width, 1.45, 0.35, glazing[0])
        for index in range(1, int(width)):
            masonry('Steel skylight fin', x - width / 2 + index, y, ROOF + 0.43, 0.10, 1.47, 0.084, steel)
    for x, y in ((-17.8, -4.0), (-9.4, -5.5), (2.08, -3.82), (11.2, -6.30), (18.43, -1.17),
                 (24.48, -8.1), (27.41, -2.7), (-25.8, -21.0), (-20.65, 16.0), (26.12, 17.68),
                 (30.0, 16.0), (33.63, -17.38), (-20.3, -26.4), (17.03, -22.84)):
        masonry('Small stainless rooftop lab exhaust', x, y, ROOF + 0.57, 0.48, 0.47, 1.11, steel)
        masonry('Flat roof vent hood', x, y, ROOF + 1.18, 0.66, 0.61, 0.16, roof_material)


def render(scene, output, transform, name, location, target, scale):
    if scene.camera is None:
        bpy.ops.object.camera_add()
        scene.camera = bpy.context.object
    camera = scene.camera
    camera.location = transform @ Vector(location)
    camera.rotation_euler = (transform @ Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = scale
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.color_type = 'TEXTURE'
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = 'BOTH'
    scene.render.resolution_x = 1400
    scene.render.resolution_y = 880
    scene.render.filepath = str(output / f'bagley-hall-{name}.png')
    bpy.ops.render.render(write_still=True)


def main(output):
    output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    center, transform, points = footprint()
    scene['osm_way'] = str(OSM_ID)
    scene['game_center'] = center
    scene['game_ground_anchor'] = GROUND_ANCHOR
    scene['reference'] = 'https://facilities.uw.edu/files/media/bagley-hall-hra-final-0.pdf'
    brick = material('Bagley varied tapestry brick', (0.34, 0.20, 0.14))
    stone = material('Warm gray cast stone', (0.51, 0.48, 0.40))
    dark = material('Recessed dark opening backs', (0.23, 0.185, 0.14))
    frame = material('Weathered dark steel glazing', (0.16, 0.18, 0.17), 0.63)
    steel = material('Brushed roof stainless steel', (0.55, 0.58, 0.56), 0.38)
    copper = material('Patinated sheet copper', (0.23, 0.40, 0.37), 0.62)
    roof_material = material('Gray gravel roof membrane', (0.33, 0.35, 0.35), 0.94)
    glazing = (material('Bagley window smoky glass', (0.138, 0.22, 0.245), 0.28),
               material('Bagley window gray-green glass', (0.163, 0.246, 0.247), 0.28),
               material('Bagley window contrasting panes', (0.244, 0.30, 0.29), 0.28))
    lamp = material('Warm entrance lantern glass', (0.81, 0.71, 0.48), 0.59)
    course_texture(brick, 'Original Bagley mixed beige and red-brown brick', (0.56, 0.415, 0.35),
                   (0.62, 0.53, 0.43), (512, 256), 25, 19)
    mass = shell(points, 0.28, ROOF, brick)
    mass.data.materials.append(roof_material)
    mass.data.polygons[1].material_index = 1
    masonry_uv(mass, (4.6, 2.15))
    shell(points, 0, 0.29, stone)
    elevations(points, brick, stone, dark, frame, glazing, copper, steel)
    main_entry(brick, stone, dark, frame, glazing, lamp)
    west_entry(stone, dark, steel, glazing, lamp)
    roof_structure(stone, brick, roof_material, steel, copper, glazing)
    for obj in list(bpy.context.collection.objects):
        if obj.data.materials[0] == brick and not obj.data.uv_layers:
            masonry_uv(obj, (4.6, 2.15))
        obj.matrix_world = transform @ obj.matrix_world
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(output / 'bagley-hall.blend'))
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name = 'Bagley Hall'
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(output / 'bagley-hall.glb'), export_format='GLB')
    render(scene, output, transform, 'rainier-vista', (-46, 140, 30), (3, 3, 12.7), 110)
    render(scene, output, transform, 'west', (97, -133, 60), (2, -4, 11.5), 122)
    print('Bagley Hall manifest center / ground sample:', center, GROUND_ANCHOR)


if __name__ == '__main__':
    main(Path(sys.argv[sys.argv.index('--') + 1]).resolve())
