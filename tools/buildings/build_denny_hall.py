"""Build the photo-guided, editable Denny Hall exterior and a batched game mesh."""

from math import atan2, cos, pi, sin, sqrt
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_smith_hall import block, footprint, material, mesh


NAMES = ('South lawn', 'North-east approach')
REFERENCES = (
    'https://commons.wikimedia.org/wiki/File:Denny_Hall_UW_Seattle_south_facade_2026.jpg',
    'https://commons.wikimedia.org/wiki/File:Univ_of_Wash_Denny_Hall_12.jpg',
)
OSM_WAY = 30861157
# Rotate the south-east-facing architectural elevation into map coordinates.
MAP_ROTATION = pi / 4 + 0.005
EAVE = 15.4
RIDGE = 23.4
TOWER_HEIGHT = 34.5


def patterned_material(name, base, joint, rows, columns, seed):
    surface = material(name, base, .91)
    size = 256
    rng = np.random.default_rng(seed)
    y, x = np.indices((size, size), dtype=np.float32) / size
    row = np.floor(y * rows).astype(int)
    shifted = (x * columns + (row % 2) * .5) % columns
    col = shifted.astype(int)
    variation = rng.normal(0, .028, (rows, columns))[row, col] + rng.normal(0, .011, (size, size))
    colors = np.array(base)[None, None, :] + variation[:, :, None]
    horizontal = (y * rows) % 1
    vertical = shifted % 1
    joints = (horizontal < .028) | (vertical < .019)
    colors[joints] = joint
    rgba = np.dstack((np.clip(colors, 0, 1), np.ones((size, size)))).astype('float32')
    image = bpy.data.images.new(name + ' tile', width=size, height=size)
    image.pixels.foreach_set(rgba.ravel())
    image.pack()
    nodes = surface.node_tree.nodes
    texture = nodes.new('ShaderNodeTexImage')
    texture.image = image
    surface.node_tree.links.new(texture.outputs['Color'], nodes.get('Principled BSDF').inputs['Base Color'])
    return surface


def mapped_mesh(name, points, faces, surface, tile=(4.8, 2.4)):
    obj = mesh(name, points, faces, surface)
    uv = obj.data.uv_layers.new(name='Masonry UV')
    for poly in obj.data.polygons:
        indices = poly.loop_indices
        coords = [obj.data.vertices[obj.data.loops[i].vertex_index].co for i in indices]
        direction = Vector((-poly.normal.y, poly.normal.x, 0))
        if direction.length < .001:
            direction = Vector((1, 0, 0))
        direction.normalize()
        vertical = poly.normal.cross(direction)
        for i, point in zip(indices, coords):
            uv.data[i].uv = (point.dot(direction) / tile[0], point.dot(vertical) / tile[1])
    return obj


def roof_prism(name, x0, x1, y0, y1, eave, ridge, inset, surface, north_south=False):
    center_y = (y0 + y1) / 2
    points = [(x0, y0, eave), (x1, y0, eave), (x1, y1, eave), (x0, y1, eave),
              (x0 + inset, center_y, ridge), (x1 - inset, center_y, ridge)]
    faces = [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4)]
    if north_south:
        points = [(y, x, z) for x, y, z in points]
        faces = [tuple(reversed(face)) for face in faces]
    mapped_mesh(name, points, faces, surface, tile=(2.35, 1.38))


def frustum(name, x, y, silhouette, surface, segments=24):
    coords = [(x + rx * cos(2 * pi * i / segments), y + ry * sin(2 * pi * i / segments), z)
              for z, rx, ry in silhouette for i in range(segments)]
    faces = [(j * segments + i, j * segments + (i + 1) % segments,
              (j + 1) * segments + (i + 1) % segments, (j + 1) * segments + i)
             for j in range(len(silhouette) - 1) for i in range(segments)]
    faces.append(tuple(range(len(coords) - segments, len(coords))))
    mapped_mesh(name, coords, faces, surface, tile=(3.1, 1.45))


def round_arch(name, x, y, z, width, height, border, frame, infill):
    def outline(w, h):
        spring = h - w / 2
        return [(-w / 2, 0), (w / 2, 0)] + [
            (w / 2 * cos(pi * i / 14), spring + w / 2 * sin(pi * i / 14)) for i in range(15)]

    lower = outline(width, height)
    inner = outline(width - 2 * border, height - 2 * border)
    count = len(lower)
    outer_points = [(x + u, y, z + v) for u, v in lower]
    inner_points = [(x + u, y + .09, z + v + border) for u, v in inner]
    faces = [(i, (i + 1) % count, (i + 1) % count + count, i + count) for i in range(count)]
    mesh(name + ' surround', outer_points + inner_points, faces, frame)
    mesh(name + ' infill', inner_points, [tuple(range(count))], infill)


def window(x, z, width, height, arched, frame, glass, iron):
    if arched:
        round_arch('Round-headed sash', x, -.13, z, width, height, .13, frame, glass)
    else:
        block('Sash casing', x, -.10, z + height / 2, width, .22, height, frame)
        block('Recessed blue-gray glazing', x, -.215, z + height / 2, width - .22, .045, height - .24, glass)
    for offset in (-width / 5, 0, width / 5):
        block('Steel sash mullion', x + offset, -.251, z + height * .43, .035, .045, height * .79, iron)
    for level in (.28, .53, .73):
        block('Steel sash rail', x, -.253, z + height * level, width - .32, .05, .04, iron)
    block('Projecting stone sill', x, -.14, z - .037, width + .14, .36, .16, frame)


def facade(ring, sandstone, ashlar, frame, glass, iron):
    if sum(a.cross(b) for a, b in zip(ring, ring[1:] + ring[:1])) < 0:
        ring.reverse()
    for a, b in zip(ring, ring[1:] + ring[:1]):
        delta = b - a
        length = delta.length
        mid = (a + b) / 2
        outer_bay = abs(mid.x) > 26.8 and abs(mid.y) < 7.4
        front_turret = mid.y < -12 and 7.5 < abs(mid.x) < 17
        entry = abs(mid.x) < 6 and mid.y < -12 and length > 6
        top = 10.55 if outer_bay else EAVE
        foundation = [(0, 2.25, ashlar), (2.25, top, sandstone)]
        for low, high, surface in foundation:
            mapped_mesh('Mapped coursed facade', [(*a, low), (*b, low), (*b, high), (*a, high)],
                        [(0, 1, 2, 3)], surface)
        before = set(bpy.context.collection.objects)
        block('Stone foundation course', 0, -.085, 2.25, length, .28, .24, frame)
        block('Wrapping floor stringcourse', 0, -.12, 8.18, length, .34, .31, frame)
        block('Eave cornice', 0, -.14, top - .19, length + .08, .40, .32, frame)
        if not entry and length > (2.15 if front_turret or outer_bay else 3.35):
            bays = max(1, round(length / 4.0))
            for i in range(bays):
                x = length * ((i + .5) / bays - .5)
                width = min(2.18, length / bays - .48)
                if outer_bay:
                    window(x, .71, width * .78, 1.15, False, frame, glass, iron)
                    window(x, 3.65, width, 3.8, False, frame, glass, iron)
                else:
                    window(x, 3.42, width, 3.5, True, frame, glass, iron)
                    window(x, 9.05, width, 3.64, False, frame, glass, iron)
        transform = Matrix.Translation(mid.to_3d()) @ Matrix.Rotation(atan2(delta.y, delta.x), 4, 'Z')
        for obj in set(bpy.context.collection.objects) - before:
            obj.matrix_world = transform @ obj.matrix_world


def sculptures(slate, frame, glass, iron, copper, door):
    roof_prism('Hipped hall roof', -26.1, 28.2, -12.5, 12.0, EAVE - .12, RIDGE, 9.0, slate)
    roof_prism('Rear stair wing hipped roof', 3.9, 39.0, -8.52, 10.72, EAVE - .10,
               22.05, 5.6, slate, north_south=True)
    for x, y, rx, ry in ((-10.65, -12.18, 3.78, 3.52), (12.85, -12.51, 3.73, 3.72)):
        frustum('Curving slate turret roof and finial', x, y,
                [(15.24, rx, ry), (15.73, rx * .91, ry * .91), (19.2, rx * .40, ry * .40),
                 (22.55, .09, .09), (23.20, .04, .04)], slate)
        frustum('Curved stone cornice below turret', x, y,
                [(14.86, rx * .94, ry * .97), (15.10, rx, ry), (15.43, rx, ry)], frame)
    for x, rx in ((-29.8, 6.6), (32.6, 6.4)):
        frustum('Shallow roof over semicircular side bay', x, .24,
                [(10.45, rx, 6.46), (11.51, rx * .62, 3.2), (11.62, .55, .55)], slate)
    # Stone chimneys at the ridge ends with recessed seams and stacked caps.
    for x, y in ((-22.9, 2.8), (25.0, 2.1), (-4.65, 33.4), (7.1, 33.4)):
        block('Coursed sandstone chimney', x, y, 21.0, .88, .94, 6.40, frame)
        for z, width in ((23.72, 1.00), (24.01, 1.14), (24.20, 1.20)):
            block('Stacked chimney cap', x, y, z, width, width + .075, .16, frame)
    for x in (-2.1, 3.7):
        points = [(x - 1.18, 37.15, 16.08), (x + 1.18, 37.15, 16.08),
                  (x + 1.18, 37.15, 19.24), (x, 37.15, 20.53), (x - 1.18, 37.15, 19.24)]
        mapped_mesh('North entry wing roof dormer', points, [(4, 3, 2, 1, 0)], frame)
        block('North dormer dark inset', x, 37.21, 17.84, 1.45, .17, 2.36, glass)
    for x, y in ((-20.7, -9.9), (22.0, -9.5)):
        block('Heavy pitched dormer base', x, y + .54, 17.52, 2.35, 2.25, 3.94, slate)
        window_width = 1.71
        block('Dormer sash surround', x, y - .67, 17.62, window_width + .22, .32, 2.71, frame)
        block('Dormer glass', x, y - .86, 17.60, window_width, .12, 2.40, glass)
        for d in (-.36, .36):
            block('Dormer window mullion', x + d, y - .944, 17.60, .055, .07, 2.45, iron)
        roof_prism('Dormer hipped cap', x - 1.5, x + 1.5, y - 1.08, y + 2.23, 19.24, 21.40, 1.27, slate)

    for x, peak in ((-4.1, 21.35), (1.0, 23.15), (6.1, 21.35)):
        y = -12.79
        base = EAVE - .11
        points = [(x + u, v, z) for v in (y, y + 2.17)
                  for u, z in ((-2.44, base), (2.44, base), (2.34, peak - 2.03),
                               (1.35, peak - .98), (.63, peak - .47), (0, peak),
                               (-.63, peak - .47), (-1.35, peak - .98), (-2.34, peak - 2.03))]
        count = len(points) // 2
        faces = [tuple(range(count))]
        faces.extend((i, i + count, (i + 1) % count + count, (i + 1) % count) for i in range(count))
        mapped_mesh('Shaped sandstone pediment', points, faces, frame)
        round_arch('Gable sash', x, y - .12, base + .37, 2.8, 4.14, .25, frame, glass)
        for d in (-.53, .53):
            block('Gable sash mullion', x + d, y - .168, base + 1.89, .055, .06, 2.64, iron)
        frustum('Stone finial', x, y + .22, [(peak - .1, .23, .23), (peak + .36, .23, .23),
                    (peak + .59, .07, .07)], frame, 8)
    # A freestanding clock medallion and two hands on the middle pediment.
    x, y, z = 1.0, -12.97, 21.68
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=.63, depth=.08,
                                       location=(x, y, z), rotation=(pi / 2, 0, 0))
    clock = bpy.context.object
    clock.name = 'Circular clock face'
    clock.data.materials.append(frame)
    block('Clock minute hand', x, y - .052, z + .15, .035, .025, .32, iron)
    block('Clock hour hand', x - .104, y - .052, z, .24, .025, .034, iron)

    x, y = 1.0, -2.15
    block('Cupola square plinth', x, y, 23.84, 4.65, 4.54, 2.30, copper)
    for z, width in ((24.85, 4.9), (25.10, 4.94), (26.22, 4.50), (29.44, 3.38)):
        block('Cupola projecting cornice', x, y, z, width, width, .18, copper)
    frustum('Octagonal cupola base', x, y, [(25.77, 1.84, 1.84), (26.09, 1.84, 1.84),
                (26.34, 1.63, 1.63)], copper, 8)
    frustum('Dark center of belfry openings', x, y, [(26.27, .76, .76), (29.45, .76, .76)], iron, 12)
    for i in range(8):
        theta = i * pi / 4
        block('Exposed belfry post', x + 1.34 * cos(theta), y + 1.34 * sin(theta), 27.87,
              .26, .26, 3.33, copper)
    frustum('Cupola curved dome and lantern', x, y, [(29.43, 1.80, 1.80), (29.87, 1.76, 1.76),
                (30.51, 1.45, 1.45), (31.10, .98, .98), (31.48, .68, .68),
                (32.18, .68, .68), (32.66, .51, .51), (33.34, .18, .18), (TOWER_HEIGHT, .025, .025)], copper)
    for i in range(7):
        rise = (i + 1) * .32
        depth = 4.56 - i * .43
        block('South entrance stair tread', .67, -13.16 - depth / 2, rise / 2, 13.3, depth, rise, frame)
    before = set(bpy.context.collection.objects)
    for x in (-3.48, .67, 4.82):
        round_arch('Carved entry arch', x, -.37, 2.25, 3.43, 4.86, .35, frame, door)
        window(x, 9.0, 3.0, 3.6, False, frame, glass, iron)
        block('Dark oak double-door seam', x, -.30, 3.65, .055, .075, 2.72, iron)
        block('Door transom', x, -.33, 5.21, 2.64, .07, .11, frame)
        for sign in (-1, 1):
            block('Brass pull handle', x + sign * .16, -.36, 3.65, .055, .07, .33, frame)
    for obj in set(bpy.context.collection.objects) - before:
        obj.location.y -= 13.14


def main(output):
    output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene['osm_way'] = str(OSM_WAY)
    scene['photo_views'] = dict(zip(NAMES, REFERENCES))
    scene['scope'] = 'Photo-guided exterior with approximate heights and windows'
    center, points = footprint(OSM_WAY)
    scene['game_center'] = center
    ring = [Matrix.Rotation(-MAP_ROTATION, 2) @ point for point in points]
    sandstone = patterned_material('Ochre sandstone ashlar', (.74, .63, .49), (.55, .46, .36), 7, 5, 181)
    ashlar = patterned_material('Gray granite plinth', (.50, .49, .44), (.40, .40, .36), 4, 4, 203)
    slate = patterned_material('Gray-black slate', (.14, .15, .16), (.095, .105, .116), 8, 7, 227)
    frame = material('Carved sandstone trim', (.71, .61, .47))
    glass = material('Blue-gray exterior glazing', (.07, .119, .153), .24)
    iron = material('Cast iron sash', (.045, .04, .034), .59)
    door = material('Weathered oak', (.13, .069, .038), .72)
    copper = material('Aged belfry cladding', (.11, .10, .091), .71)
    facade(ring, sandstone, ashlar, frame, glass, iron)
    sculptures(slate, frame, glass, iron, copper, door)
    bpy.context.view_layer.update()
    rotation = Matrix.Rotation(MAP_ROTATION, 4, 'Z')
    for obj in scene.objects:
        obj.matrix_world = rotation @ obj.matrix_world

    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(output / 'denny-hall.blend'))
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name = 'Denny Hall'
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(output / 'denny-hall.glb'), export_format='GLB')

    scene.render.engine = 'BLENDER_EEVEE_NEXT'
    scene.world = bpy.data.worlds.new('Overcast sky')
    scene.world.use_nodes = True
    scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value = (.40, .50, .65, 1)
    scene.world.node_tree.nodes.get('Background').inputs['Strength'].default_value = .55
    bpy.ops.object.light_add(type='SUN', rotation=(.68, -.34, -.78))
    bpy.context.object.data.energy = 2.0
    bpy.context.object.data.angle = .18
    bpy.ops.object.light_add(type='SUN', rotation=(.84, .6, 2.13))
    bpy.context.object.data.energy = .87
    bpy.context.object.data.angle = .25
    bpy.ops.object.camera_add()
    camera = bpy.context.object
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = 93
    scene.camera = camera
    scene.render.resolution_x = 1350
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 100
    scene.eevee.taa_render_samples = 28
    for name, position in (('south', (29, -100, 42)), ('north', (-38, 103, 51))):
        camera.location = rotation @ Vector(position)
        target = rotation @ Vector((1.1, 5.5, 15.1))
        camera.rotation_euler = (target - camera.location).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = str(output / f'denny-hall-{name}.png')
        bpy.ops.render.render(write_still=True)
    print(f'Denny Hall game center {center}, height {TOWER_HEIGHT}')


if __name__ == '__main__':
    main(Path(sys.argv[sys.argv.index('--') + 1]).resolve())
