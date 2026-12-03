"""Build the Gowen Hall exterior from the mapped footprint and elevation photos."""

from collections import defaultdict
from math import cos, pi, sin
from pathlib import Path
import sys

import bpy
from mathutils import Vector
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_smith_hall import footprint
from build_suzzallo_facade import arch_outline, material

OSM_ID = 118781382
WALL = 15.65
TOP = 23.82


def tiled_material(name, palette, mortar_color, columns, rows, joint, roughness):
    """Build and pack an original sRGB texture with staggered courses."""
    resolution = 512
    rng = np.random.default_rng(OSM_ID + rows)
    y, x = np.mgrid[0:resolution, 0:resolution] / resolution
    row = np.floor(y * rows).astype(int)
    course_x = x * columns + (row % 2) * 0.5
    tile_index = np.floor(course_x).astype(int) % columns
    u, v = course_x % 1, y * rows % 1
    horizontal, vertical = joint
    gap = (u < horizontal) | (u > 1 - horizontal) | (v < vertical) | (v > 1 - vertical)
    rgb = np.array(palette)[rng.integers(0, len(palette), (rows, columns))[row, tile_index]]
    shade = rng.uniform(0.78, 1.22, (resolution, resolution))
    rgb = np.where(gap[..., None], mortar_color, rgb) * shade[..., None]
    pixels = np.ones((resolution, resolution, 4), dtype=np.float32)
    pixels[..., :3] = np.where(rgb < 0.0031308, 12.92 * rgb, 1.055 * np.power(rgb, 1 / 2.4) - 0.055)
    image = bpy.data.images.new(name + ' repeat tile', resolution, resolution)
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    surface = material(name, palette[0], roughness)
    shader = surface.node_tree.nodes.get('Principled BSDF')
    tile = surface.node_tree.nodes.new('ShaderNodeTexImage')
    tile.image = image
    surface.node_tree.links.new(tile.outputs['Color'], shader.inputs['Base Color'])
    surface.node_tree.nodes.active = tile
    return surface


class Geometry:
    def __init__(self, axis_u, axis_v):
        self.axis_u = axis_u
        self.axis_v = axis_v
        self.groups = defaultdict(lambda: ([], [], []))

    def add(self, name, surface, verts, faces):
        coordinates, polygons, uvs = self.groups[name, surface]
        offset = len(coordinates)
        coordinates.extend((*(self.axis_u * u + self.axis_v * v), z) for u, v, z in verts)
        for face in faces:
            points = [Vector(verts[i]) for i in face]
            normal = (points[1] - points[0]).cross(points[2] - points[1])
            if abs(normal.z) > abs(normal.x) + abs(normal.y):
                uvs.append([(p.x / 1.84, p.y / 1.84) for p in points])
            else:
                along = Vector((normal.y, -normal.x, 0)).normalized()
                uvs.append([(p.dot(along) / 1.84, p.z / 1.84) for p in points])
            polygons.append([offset + i for i in face])

    def make_objects(self):
        for (name, surface), (vertices, faces, uvs) in self.groups.items():
            mesh = bpy.data.meshes.new(name)
            mesh.from_pydata(vertices, [], faces)
            mesh.materials.append(surface)
            mesh.update()
            mapping = mesh.uv_layers.new(name='Masonry scale in metres')
            for polygon, coords in zip(mesh.polygons, uvs):
                for loop, uv in zip(polygon.loop_indices, coords):
                    mapping.data[loop].uv = uv
            obj = bpy.data.objects.new(name, mesh)
            bpy.context.collection.objects.link(obj)


class Elevation:
    """Model facing the outside of a counterclockwise footprint edge."""
    def __init__(self, geometry, start, end):
        self.geometry = geometry
        self.mid = (start + end) / 2
        self.length = (end - start).length
        self.u = (end - start).normalized()
        self.v = Vector((-self.u.y, self.u.x))

    def mesh(self, name, surface, vertices, faces):
        world = [(*(self.mid + self.u * x + self.v * y), z) for x, y, z in vertices]
        self.geometry.add(name, surface, world, faces)

    def box(self, name, surface, x, y, z, width, depth, height):
        verts = [(x + s * width / 2, y + t * depth / 2, z + k * height / 2)
                 for k in (-1, 1) for s, t in ((-1,-1), (1,-1), (1,1), (-1,1))]
        self.mesh(name, surface, verts, [(3,2,1,0), (4,5,6,7), (0,1,5,4),
                                        (1,2,6,5), (2,3,7,6), (3,0,4,7)])

    def bars(self, name, surface, points, depth, width):
        for (ax, az), (bx, bz) in zip(points, points[1:]):
            d = Vector((bx - ax, bz - az))
            n = Vector((-d.y, d.x)).normalized() * (width / 2)
            a, b = Vector((ax, az)), Vector((bx, bz))
            q = [a - n, b - n, b + n, a + n]
            verts = [(p.x, y, p.y) for y in (depth - width / 2, depth + width / 2) for p in q]
            self.mesh(name, surface, verts, [(0,1,2,3), (7,6,5,4), (0,4,5,1),
                                            (1,5,6,2), (2,6,7,3), (3,7,4,0)])

    def arch(self, name, x, z, w, h, stone, glass):
        outline = [(x + u, z + v) for u, v in arch_outline(w, h)]
        # The trim projects beyond a dark glazing plane; the wall stays sealed.
        self.mesh(name + ' glazing', glass, [(u, -0.055, v) for u, v in outline],
                  [tuple(reversed(range(len(outline))))])
        self.bars(name + ' stone surround', stone, outline + outline[:1], -0.14, 0.14)

    def rectangular_window(self, x, z, width, tall, stone, sash, glass, columns=2):
        self.box('Stone lintels and sills', stone, x, -0.075, z + tall / 2, width, 0.22, tall)
        self.box('Dark leaded glazing', glass, x, -0.195, z + tall / 2, width - 0.18, 0.035, tall - 0.21)
        for i in range(1, columns):
            self.box('Vertical sash', sash, x + width * (i / columns - 0.5), -0.22, z + tall / 2, 0.045, 0.04, tall - 0.17)
        for i in (0.32, 0.63, 0.82):
            self.box('Horizontal lead cames', sash, x, -0.23, z + tall * i, width - 0.16, 0.033, 0.037)


def gabled_roof(g, name, u0, u1, v0, v1, eave, ridge, surface, reverse=False, open_end=False):
    profile = ((v0, eave), ((v0 + v1) / 2, ridge), (v1, eave))
    points = [(u, v, z) if not reverse else (v, u, z) for u in (u0, u1) for v, z in profile]
    faces = [(0,3,4,1), (1,4,5,2), (0,1,2)]
    if not open_end:
        faces.append((3,5,4))
    g.add(name, surface, points, [f[::-1] if reverse else f for f in faces])


def build():
    center, ring = footprint(OSM_ID)
    axis_u = (ring[5] - ring[6]).normalized()
    axis_v = Vector((-axis_u.y, axis_u.x))
    footprint_uv = [Vector((p.dot(axis_u), p.dot(axis_v))) for p in ring]
    g = Geometry(axis_u, axis_v)
    brick = tiled_material('Variegated brown brick', [
        (0.153, 0.104, 0.081), (0.190, 0.123, 0.085), (0.143, 0.102, 0.081),
        (0.210, 0.151, 0.113), (0.117, 0.092, 0.079), (0.164, 0.126, 0.103),
    ], (0.167, 0.144, 0.121), 8, 24, (0.034, 0.068), 0.88)
    stone = material('Pink-gray cast stone', (0.51, 0.42, 0.34))
    dark_stone = material('Recessed cast stone', (0.31, 0.25, 0.20))
    glass = material('Weathered olive window glass', (0.115, 0.145, 0.112), 0.33)
    dark_glass = material('Shaded glazing', (0.046, 0.060, 0.059), 0.37)
    slate = tiled_material('Weathered gray-green slate', [
        (0.082, 0.110, 0.101), (0.087, 0.125, 0.113), (0.091, 0.107, 0.103),
        (0.073, 0.102, 0.104), (0.070, 0.091, 0.083),
    ], (0.055, 0.074, 0.069), 6, 9, (0.012, 0.033), 0.69)
    oak = material('Stained entrance oak', (0.22, 0.108, 0.045))
    sash = material('Dark bronze sash', (0.085, 0.079, 0.058))
    area = sum(a.x * b.y - a.y * b.x for a, b in zip(footprint_uv, footprint_uv[1:] + footprint_uv[:1]))
    p = footprint_uv if area > 0 else footprint_uv[::-1]
    count = len(p)
    vertices = [(*v, z) for z in (0, WALL) for v in p]
    sides = [(i, (i + 1) % count, (i + 1) % count + count, i + count) for i in range(count)]
    g.add('Mapped wall perimeter', brick, vertices, sides)
    g.add('Flat roofs over projections', slate, vertices, [tuple(range(count, 2 * count))])
    gabled_roof(g, 'Main slate ridge', -20.3, 24.6, -12.08, 5.58, WALL, 20.35, slate)
    gabled_roof(g, 'South wing ridge', 24.03, 33.78, -11.88, 6.46, 15.1, 18.8, slate)
    gabled_roof(g, 'Quad projection ridge', 5.42, 17.93, 8.46, 24.16, WALL, 19.22, slate, reverse=True)

    for a, b in zip(p, p[1:] + p[:1]):
        edge = Elevation(g, a, b)
        if edge.length < 2.4:
            continue
        mid = edge.mid
        quad_bank = mid.x < -7.4 and mid.y > 6 and abs(edge.u.x) > 0.9
        rear_strip = mid.y < -11 and abs(edge.u.x) > 0.9
        for z, projection, h in ((0.49, 0.22, 0.31), (3.32, 0.30, .21), (4.24, .20, .13), (15.48, .32, .33)):
            edge.box('Continuous stone courses', stone, 0, -projection / 4, z, edge.length, projection, h)
        if quad_bank:
            continue
        bays = max(1, round(edge.length / (2.18 if rear_strip else 2.7)))
        for i in range(bays):
            x = ((i + 0.5) / bays - 0.5) * edge.length
            width = min(1.72 if rear_strip else 1.45, edge.length / bays * .73)
            edge.rectangular_window(x, 1.0, width * .84, 1.52, stone, sash, dark_glass)
            edge.rectangular_window(x, 3.7, width, 1.60, stone, sash, glass)
            if rear_strip:
                edge.rectangular_window(x, 5.76, width, 8.63, stone, sash, glass, 2)
                edge.box('South reading-room piers', stone, x - edge.length / bays / 2, -.16, 10.18, .21, .3, 9.55)
            else:
                edge.rectangular_window(x, 6.18, width, 3.3, stone, sash, glass)
                edge.rectangular_window(x, 10.70, width, 3.45, stone, sash, glass)

    # Eric Haley's elevation photograph shows five tall bays with carved panels,
    # stone shafts, and a steep, stone-edged gable above the Quad-side entrance.
    front = Elevation(g, Vector((-7.16, 6.91)), Vector((-20.26, 6.91)))
    half = 6.55
    gabled_roof(g, 'Reading-room cross gable slate', 1.5, 7.03, -20.36, -7.06, 16.3, TOP, slate, reverse=True, open_end=True)
    front.mesh('Reading-room gable masonry', brick,
               [(-half, -.05, 15.37), (half, -.05, 15.37), (half, -.05, 16.3),
                (0, -.05, TOP), (-half, -.05, 16.3)], [(0,1,2,3,4)])
    front.bars('Stone gable verge', stone, [(-half, 16.3), (0, TOP), (half, 16.3)], -0.23, 0.27)
    front.bars('Secondary gable molding', dark_stone, [(-half, 16.03), (0, TOP - .39), (half, 16.03)], -0.17, 0.11)
    for z, width in ((15.7, 12.6), (17.08, 11.3), (18.88, 8.1), (20.67, 4.98)):
        front.box('Gable cast stone banding', stone, 0, -.16, z, width, .30, .28)
    for i in range(6):
        x = (i - 2.5) * 2.19
        front.box('Reading-room stone shaft', stone, x, -.25, 10.6, .31, .48, 12.44)
        for z, width, height in ((4.53,.52,.30), (8.62,.46,.25), (13.27,.57,.28), (16.67,.46,.37)):
            front.box('Molded shaft collar', stone, x, -.37, z, width, .55, height)
        front.bars('Finial', stone, [(x, 16.78), (x, 17.42)], -.34, .22)
    for i in range(-2, 3):
        x = i * 2.19
        front.arch('Five tall reading-room bays', x, 5.22, 1.96, 7.62, stone, glass)
        for offset in (-0.45, 0, 0.45):
            front.box('Reading-room lead cames', sash, x + offset, -.112, 8.06, .043, .07, 5.6)
        for z in (6.15, 7.08, 8.15, 9.2, 10.25, 10.88):
            front.box('Reading-room horizontal leadwork', sash, x, -.118, z, 1.79, .07, .041)
        for offset in (-0.45, 0.45):
            outline = [(x + offset + u, 10.91 + v) for u, v in arch_outline(.78, 1.47)]
            front.bars('Gothic tracery', stone, outline[:-1], -.167, .09)
        z = 14.42
        front.box('Carved rectangular panel', stone, x, -.13, z, 1.50, .32, 1.62)
        diamond = [(x-.44,z), (x,z+.65), (x+.44,z), (x,z-.65), (x-.44,z)]
        front.bars('Inset diamond relief', dark_stone, diamond, -.311, .070)
        for dz in (-.27, .26):
            front.bars('Panel foliation', dark_stone,
                       [(x + .22*cos(a*pi/5), z + dz + .20*sin(a*pi/5)) for a in range(11)], -.31, .052)

    front.arch('Carved north portal', 0, .25, 3.95, 4.45, stone, dark_stone)
    front.box('Recessed oak doors', oak, 0, -.174, 1.99, 2.24, .19, 2.95)
    for x in (-.58, .58):
        front.box('Door glass', dark_glass, x, -.274, 2.18, .72, .028, 1.72)
        for z in (1.8, 2.2, 2.6):
            front.box('Door glass bars', oak, x, -.30, z, .73, .055, .056)
    for i in range(4):
        depth = 1.55 - i * .29
        front.box('Stone entrance steps', stone, 0, -depth / 2, (i + 1) * .075, 3.48, depth, (i + 1) * .15)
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
    scene['scope'] = 'Photo-guided Gowen Hall exterior, measurements approximated'
    scene['reference_north'] = 'https://digitalcollections.lib.washington.edu/digital/collection/buildings/id/12186'
    scene['reference_south'] = 'https://digitalcollections.lib.washington.edu/digital/collection/todd/id/59/'
    bpy.ops.wm.save_as_mainfile(filepath=str(output / 'gowen-hall.blend'), compress=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name = 'Gowen Hall'
    bpy.ops.export_scene.gltf(filepath=str(output / 'gowen-hall.glb'), export_format='GLB')
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.render.resolution_x = 1450
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 100
    scene.display.shading.color_type = 'TEXTURE'
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = 'BOTH'
    for name, p, z in (('quad', v * 72 - u * 20, 33), ('south', -v * 72 + u * 24, 36)):
        bpy.ops.object.camera_add(location=(*p, z))
        camera = bpy.context.object
        camera.rotation_euler = (Vector((0, 0, 10.5)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
        camera.data.type = 'ORTHO'
        camera.data.ortho_scale = 72
        scene.camera = camera
        scene.render.filepath = str(output / f'gowen-hall-{name}.png')
        bpy.ops.render.render(write_still=True)
    print(f'Gowen Hall manifest: {OSM_ID}, {center}, {TOP} m')


if __name__ == '__main__':
    main(Path(sys.argv[sys.argv.index('--') + 1]).resolve())
