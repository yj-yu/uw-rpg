"""Build a photo-guided west facade study with Blender in background mode."""

from math import cos, pi, sin
from pathlib import Path
import random
import sys

import bpy
from mathutils import Vector


def material(name, color, roughness=0.8):
    result = bpy.data.materials.new(name)
    result.diffuse_color = (*color, 1)
    result.use_nodes = True
    shader = result.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = result.diffuse_color
    shader.inputs['Roughness'].default_value = roughness
    return result


def mesh(name, vertices, faces, surface):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(surface)
    return obj


def block(name, x, y, z, width, depth, height, surface):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = (width, depth, height)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(surface)
    return obj


def arch_outline(width, height):
    spring = height - width * 3**0.5 / 2
    left = [(width * (0.5 - cos(i * pi / 30)), spring + width * sin(i * pi / 30))
            for i in range(11)]
    return [(-width / 2, 0), *left, *((-x, z) for x, z in reversed(left[:-1])), (width / 2, 0)]


def arch(name, x, y, z, width, height, trim, stone, glazing):
    outer = arch_outline(width, height)
    inner = arch_outline(width - 2 * trim, height - 2 * trim)
    count = len(outer)
    front = [(x + u, y, z + v) for u, v in outer]
    recess = [(x + u, y + 0.22, z + v + trim) for u, v in inner]
    rim = [(u, y + 0.30, v) for u, _, v in front]
    faces = []
    for index in range(count):
        following = (index + 1) % count
        faces.extend([(index, index + count, following + count, following),
                      (index, following, following + 2 * count, index + 2 * count)])
    mesh(name + ' stone reveal', front + recess + rim, faces, stone)
    mesh(name + ' glazing', recess, [tuple(reversed(range(count)))], glazing)


def masonry(name, x, y, z, width, depth, height, surface):
    """Construct static masonry directly, keeping each element editable."""
    vertices = [(x + a * width / 2, y + b * depth / 2, z + c * height / 2)
                for c in (-1, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return mesh(name, vertices, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4),
                                (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], surface)


def molding(name, points, y, width, depth, surface):
    """Sweep a shallow, beveled profile along a line in the elevation."""
    verts = []
    for i, (x, z) in enumerate(points):
        tangent = Vector(points[min(i + 1, len(points) - 1)]) - Vector(points[max(i - 1, 0)])
        normal = Vector((-tangent.y, tangent.x)).normalized()
        profile = ((-0.50, 0.5), (-0.33, -0.5), (0.33, -0.5), (0.50, 0.5))
        verts.extend((x + normal.x * width * w, y + depth * d, z + normal.y * width * w)
                     for w, d in profile)
    faces = [(3, 2, 1, 0), tuple(range(len(verts) - 4, len(verts)))]
    faces.extend((4 * i + j, 4 * i + (j + 1) % 4, 4 * (i + 1) + (j + 1) % 4, 4 * (i + 1) + j)
                 for i in range(len(points) - 1) for j in range(4))
    mesh(name, verts, faces, surface)


def arch_path(x, z, width, height):
    return [(x + u, z + v) for u, v in arch_outline(width, height)]


def rosette(x, y, z, radius, width, surface):
    outline = []
    for index in range(49):
        angle = 2 * pi * index / 48
        r = radius * (0.84 + 0.16 * cos(6 * angle))
        outline.append((x + r * cos(angle), z + r * sin(angle)))
    molding('Six-lobed stone tracery', outline, y, width, width * 0.7, surface)


def carved_figure(x, y, z, scale, trim):
    """Low-relief draped silhouette with an independent head and plinth."""
    outline = [(-0.21, 0.0), (0.22, 0.0), (0.19, 0.47), (0.26, 0.91),
               (0.17, 1.14), (-0.18, 1.14), (-0.28, 0.90), (-0.19, 0.52)]
    front = [(x + u * scale, y, z + v * scale) for u, v in outline]
    back = [(u, y + 0.21 * scale, v) for u, _, v in front]
    n = len(front)
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    faces.extend((i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n))
    mesh('Draped figure stone relief', front + back, faces, trim)
    head = [(x + scale * 0.115 * cos(i * pi / 6), z + scale * (1.27 + 0.15 * sin(i * pi / 6)))
            for i in range(13)]
    molding('Rounded figure head', head, y - 0.018, 0.14 * scale, 0.15 * scale, trim)
    masonry('Figure plinth', x, y + 0.08, z - 0.075 * scale, 0.60 * scale, 0.31 * scale, 0.15 * scale, trim)


def tracery(x, y, z, width, height, trim, lead):
    """Paired lancets below a cusped flower and branching stone bars."""
    spring = z + height - 0.87 * width
    for side in (-1, 1):
        center = x + side * width * 0.22
        branch_head = z + height * 0.75
        molding('Paired lancet', arch_path(center, z, width * 0.43, height * 0.82),
                y, 0.105, 0.09, trim)
        molding('Curved tracery branch', [(center, branch_head), (center, branch_head + 0.35),
                (x + side * width * 0.36, spring + 0.75), (x + side * width * 0.38, spring + 1.2)],
                y, 0.09, 0.08, trim)
        for fraction in (-0.10, 0, 0.10):
            molding('Vertical lead came', [(center + width * fraction, z),
                    (center + width * fraction, z + height * 0.67)], y + 0.06, 0.034, 0.026, lead)
        for index in range(1, 13):
            row = z + height * 0.052 * index
            molding('Horizontal lead came', [(center - width * 0.18, row),
                    (center + width * 0.18, row)], y + 0.06, 0.035, 0.027, lead)
    rosette(x, y, z + height - width * 0.25, width * 0.19, 0.11, trim)
    molding('Central stone mullion', [(x, z), (x, z + height - width * 0.42)], y - 0.03, 0.17, 0.13, trim)


def arcade_bay(x, entry, stone, trim, shadow, glass, oak, bronze):
    z = 1.25 if entry else 2.72
    height = 7.55 if entry else 6.08
    width = 4.9
    outer = arch_path(x, z, width, height)
    inner = arch_path(x, z, width - 0.36, height - 0.26)
    rim = [(u, -0.82, v) for u, v in outer]
    recess = [(u, 1.65 if entry else -0.08, v) for u, v in inner]
    count = len(rim)
    mesh('Deep stone vestibule' if entry else 'Recessed stone window', rim + recess,
         [(i, i + count, i + 1 + count, i + 1) for i in range(count - 1)], shadow)
    face_y = -0.79
    for u, v in zip(outer[1:-2], outer[2:-1]):
        mesh('Arcade spandrel ashlar', [(u[0], face_y, u[1]), (v[0], face_y, v[1]),
             (v[0], face_y, 9.38), (u[0], face_y, 9.38)], [(0, 1, 2, 3)], stone)
    for offset in (-2.81, 2.81):
        masonry('Square arcade pier', x + offset, -0.47, 5.3, 0.73, 0.89, 8.65, stone)
    for index in range(3):
        molding('Layered portal archivolt', arch_path(x, z, width - index * 0.24, height - index * 0.13),
                -0.82 + index * 0.104, 0.17, 0.18, trim)

    if entry:
        molding('Pointed entry hood', [(x - 2.77, 8.94), (x, 11.43), (x + 2.77, 8.94)], -0.88, 0.24, 0.31, trim)
        mesh('Triangular entry gable', [(x - 2.77, -0.76, 8.94), (x + 2.77, -0.76, 8.94),
             (x, -0.76, 11.43)], [(0, 1, 2)], stone)
        masonry('Vestibule interior sill', x, 0.56, 1.18, 4.68, 2.98, 0.14, stone)
        for side in (-1, 1):
            door_x = x + side * 0.86
            masonry('Oak entry door', door_x, 1.56, 2.91, 1.57, 0.20, 3.34, oak)
            for panel in range(3):
                masonry('Door vision glass', door_x, 1.44, 1.88 + panel * 0.85, 0.99, 0.06, 0.47, glass)
            masonry('Bronze door pull', door_x - side * 0.42, 1.37, 2.38, 0.055, 0.09, 0.38, bronze)
        masonry('Stone portal trumeau', x, -0.44, 3.3, 0.22, 0.35, 4.0, trim)
        carved_figure(x, -0.52, 5.32, 0.96, trim)
        rosette(x, -0.38, 6.55, 0.53, 0.08, trim)
        for side in (-1, 1):
            molding('Portal tympanum lancet', arch_path(x + side * 1.03, 5.52, 1.6, 1.46),
                    -0.43, 0.12, 0.13, trim)
    else:
        pane = [(u, -0.13, v) for u, v in arch_path(x, z, width - 0.5, height - 0.4)]
        mesh('Arcade leaded glazing', pane, [tuple(reversed(range(len(pane))))], glass)
        tracery(x, -0.21, z + 0.12, width - 0.62, height - 0.52, trim, stone)
        masonry('Lower window apron', x, -0.30, (z + 1.25) / 2, width, 0.88, z - 1.25, stone)


def build_facade():
    brick = material('Buff red-brown masonry', (0.37, 0.22, 0.13))
    stone = material('Pale cast stone', (0.61, 0.55, 0.46))
    trim = material('Light architectural tracery', (0.72, 0.64, 0.50))
    shadow = material('Recessed limestone', (0.38, 0.32, 0.26))
    glass = material('Lead-glass blue gray', (0.18, 0.23, 0.25), 0.28)
    oak = material('Dark entrance doors', (0.072, 0.046, 0.028))
    bronze = material('Patinated bronze and iron', (0.08, 0.11, 0.10), 0.45)
    slate = material('Weathered gray-green roof', (0.16, 0.24, 0.22), 0.66)
    width = 77.8
    pitch = 6.3
    masonry('Reading room upper brick volume', 0, 8.75, 17.85, width, 17.5, 17.1, brick)
    masonry('Lower exterior and vestibule rear', 0, 9.6, 4.65, width, 15.8, 9.3, stone)
    masonry('West terrace foundation', 0, 0.60, 0.64, width, 4.64, 1.28, stone)
    for z, depth, thickness in ((1.28, 0.64, 0.22), (9.55, 0.82, 0.33),
                                (10.03, 0.94, 0.27), (25.8, 0.78, 0.22), (26.06, 0.88, 0.20)):
        masonry('Continuous cast-stone course', 0, -0.45, z, width, depth, thickness, trim)

    verts = [(-39.5, -0.61, 26.08), (39.5, -0.61, 26.08), (39.5, 18.14, 26.08),
             (-39.5, 18.14, 26.08), (-35.44, 8.77, 34.1), (35.44, 8.77, 34.1)]
    mesh('Hipped roof', verts, [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4)], slate)
    masonry('Decorative roof ridge rail', 0, 8.77, 34.29, 71.2, 0.17, 0.16, bronze)
    ridge_vertices = []
    ridge_faces = []
    for index in range(132):
        x = -35.4 + index * 0.54
        start = len(ridge_vertices)
        ridge_vertices.extend([(x, 8.66, 34.1), (x + 0.07, 8.66, 34.1),
                               (x + 0.07, 8.66, 34.36), (x, 8.66, 34.36)])
        ridge_faces.append(tuple(range(start, start + 4)))
    mesh('Roof ridge crest uprights', ridge_vertices, ridge_faces, bronze)

    for index in range(-5, 6):
        x = index * pitch
        arch('Reading room upper opening', x, -0.67, 10.17, 4.98, 13.2, 0.27, trim, glass)
        molding('Outer window hood', arch_path(x, 10.17, 5.26, 13.44), -0.64, 0.14, 0.22, stone)
        tracery(x, -0.53, 10.32, 4.46, 12.59, trim, stone)
        arcade_bay(x, abs(index) <= 1, stone, trim, shadow, glass, oak, bronze)
        for offset in (-2.02, 0, 2.02):
            opening = arch_path(x + offset, 26.22, 1.9, 0.97 + 1.9 * 0.87)
            molding('Openwork parapet arcade', [(a, 26.22 + (b - 26.22) * 0.32) for a, b in opening],
                    -0.52, 0.13, 0.15, trim)
            masonry('Parapet vertical', x + offset - 0.99, -0.52, 26.66, 0.12, 0.14, 0.95, stone)
    masonry('Parapet coping', 0, -0.52, 27.11, width, 0.20, 0.16, trim)

    for index in range(12):
        x = (index - 5.5) * pitch
        masonry('Brick buttress shaft', x, -0.35, 16.55, 0.83, 1.05, 13.15, brick)
        masonry('Cast-stone figure buttress', x, -0.53, 23.35, 1.08, 1.13, 7.7, stone)
        arch('Pointed ornamental niche', x, -1.18, 20.04, 0.73, 3.45, 0.10, trim, shadow)
        carved_figure(x, -1.16, 20.33, 0.79, trim)
        for z in (10.35, 19.46, 20.01, 26.59, 27.61):
            masonry('Stepped buttress band', x, -0.58, z, 1.21, 1.21, 0.17, trim)
        molding('Pinnacle hoods', [(x - 0.51, 27.56), (x, 29.45), (x + 0.51, 27.56)], -0.94, 0.30, 0.36, trim)
        shield = [(x - 0.29, 9.29), (x - 0.26, 8.94), (x, 8.73), (x + 0.26, 8.94),
                  (x + 0.29, 9.29), (x - 0.29, 9.29)]
        molding('Terrace pier shield outline', shield, -0.96, 0.067, 0.064, trim)

    for side in (-1, 1):
        x = side * 37.26
        masonry('End turret brick core', x, 1.07, 14.8, 3.0, 4.1, 29.6, brick)
        masonry('End turret stone canopy', x, 0.75, 28.29, 3.28, 4.33, 3.78, stone)
        arch('End turret tall blind lancet', x, -1.49, 26.72, 1.36, 3.0, 0.17, trim, shadow)
        spike = [(x - 1.48, -1.31, 30.15), (x + 1.48, -1.31, 30.15),
                 (x + 1.48, 2.82, 30.15), (x - 1.48, 2.82, 30.15), (x, 0.68, 32.1)]
        mesh('Pyramidal end turret roof', spike, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], trim)
        for return_y in (2.2, 5.7, 9.2, 12.7, 16.2):
            masonry('West wing return window surround', side * 39.04, return_y, 17.2, 0.44, 1.92, 8.2, stone)
            masonry('West wing return glazing', side * 39.29, return_y, 17.2, 0.07, 1.61, 7.75, glass)

    for index in range(8):
        height = 0.157 * (index + 1)
        depth = 5.76 - index * 0.37
        masonry('Wide Red Square granite stair tread', 0, -depth / 2, height / 2, 20.7, depth, height, stone)
    for x in (-8.5, -3.25, 3.25, 8.5):
        points = [(x, -5.64, 1.03), (x, -3.08, 2.11), (x, -1.05, 2.11)]
        for a, b in zip(points, points[1:]):
            rail = masonry('Sloping entrance handrail', 0, 0, 0, 0.073, 0.076, (Vector(b) - Vector(a)).length, bronze)
            rail.rotation_euler = (Vector(b) - Vector(a)).to_track_quat('Z', 'Y').to_euler()
            rail.location = (Vector(a) + Vector(b)) / 2
        for y in (-5.64, -5.0, -4.36, -3.72, -3.08, -2.06, -1.05):
            base = sum(-y <= 5.76 - index * 0.37 for index in range(8)) * 0.157
            top = 1.03 + 1.08 * min(1, (y + 5.64) / 2.56)
            masonry('Stair baluster', x, y, (base + top) / 2, 0.10, 0.10, top - base, bronze)

    relief_courses(brick, slate)


def relief_courses(brick, slate):
    """Original colored brick and slate courses with no photographic textures."""
    rng = random.Random(83)
    for name, rows, count, width, surface in (
        ('Reading-room brick courses', 80, 235, 70.7, brick),
        ('West roof slate courses', 43, 195, 78.6, slate),
    ):
        roof = surface == slate
        vertices, faces, tones = [], [], []
        for row in range(rows):
            v = row / rows
            step = width / count
            for column in range(count):
                x = -width / 2 + (column + 0.5 * (row % 2)) * step
                if roof:
                    z = 26.12 + 8.02 * v
                    y = -0.63 + 9.38 * v
                    if abs(x) + 0.5 * step > 39.5 - 4.06 * v:
                        continue
                    dz = 8.02 / rows - 0.021
                    dy = dz * 9.38 / 8.02
                else:
                    z = 10.08 + v * 15.68
                    y = -0.016
                    dz = 15.68 / rows - 0.021
                    dy = 0
                    # Retain the actual narrow masonry strips and header above the windows.
                    if z < 23.64 and abs(x - round(x / 6.3) * 6.3) < 2.54:
                        continue
                first = len(vertices)
                vertices.extend([(x, y, z), (x + step - 0.024, y, z),
                                 (x + step - 0.024, y + dy, z + dz), (x, y + dy, z + dz)])
                faces.append(tuple(range(first, first + 4)))
                tones.append(rng.uniform(0.69, 1.22))
        obj = mesh(name, vertices, faces, surface)
        colors = obj.data.color_attributes.new(name='Course tint', type='FLOAT_COLOR', domain='CORNER')
        for poly, tone in zip(obj.data.polygons, tones):
            for loop in poly.loop_indices:
                colors.data[loop].color = (*(min(1, tone * c) for c in surface.diffuse_color[:3]), 1)
        # The facade course material is isolated from the structural shell.
        course_material = surface.copy()
        course_material.name = name
        nodes = course_material.node_tree.nodes
        tint = nodes.new('ShaderNodeVertexColor')
        tint.layer_name = colors.name
        course_material.node_tree.links.new(tint.outputs['Color'], nodes.get('Principled BSDF').inputs['Base Color'])
        obj.data.materials[0] = course_material


def main(output):
    output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene['reference'] = '\n'.join((
        'https://commons.wikimedia.org/wiki/File:View_of_Suzzallo_Library_from_the_Red_Square.jpg',
        'https://commons.wikimedia.org/wiki/File:Entrance_of_Suzzallo_Library.jpg',
        'https://commons.wikimedia.org/wiki/File:UW_Red_Square_Suzzallo_Library.JPG',
        'https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/',
    ))
    scene['scope'] = 'Photo-guided 1926 west wing. Secondary elevations and unsurveyed dimensions are approximated.'
    build_facade()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(output / 'suzzallo-west-facade.blend'))
    # Keep editable architectural parts in Blender and batch the game mesh by material.
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name = 'Suzzallo west facade'
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(output / 'suzzallo-west-facade.glb'), export_format='GLB')

    bpy.ops.object.camera_add(location=(-29, -110, 38))
    camera = bpy.context.object
    camera.rotation_euler = (Vector((0, 1, 16.5)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = 93
    scene.camera = camera
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.color_type = 'MATERIAL'
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = 'BOTH'
    scene.render.resolution_x = 1200
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(output / 'suzzallo-west-facade.png')
    bpy.ops.render.render(write_still=True)

    camera.data.type = 'PERSP'
    camera.data.lens = 29
    camera.location = (-8.7, -17.8, 6.5)
    camera.rotation_euler = (Vector((0, -0.65, 6.2)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(output / 'suzzallo-portal-detail.png')
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main(Path(sys.argv[sys.argv.index('--') + 1]).resolve())
