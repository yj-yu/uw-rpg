"""Fit the Suzzallo west wing to Red Square and complete its mapped envelope."""

import json
from math import atan2, cos, radians
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector
from mathutils.geometry import delaunay_2d_cdt

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_smith_hall import block
from build_suzzallo_facade import build_facade, material, mesh


ROOT = Path(__file__).resolve().parents[2]
SITE_ID = 'relation/2955450'
WEST_WING_WIDTH = 77.8
JOIN_DEPTH = 16.8
REAR_WALL_HEIGHT = 20.4


def site_frame():
    world = json.loads((ROOT / 'data/world.json').read_text(encoding='utf8'))
    sites = json.loads((ROOT / 'data/landmark-sites.json').read_text(encoding='utf8'))
    site = next(b for b in sites['buildings'] if b['id'] == SITE_ID)
    lon0, lat0 = world['origin']
    scale = 111320 * cos(radians(lat0))

    def projected(coordinate):
        lon, lat = coordinate
        return Vector(((lon - lon0) * scale, (lat - lat0) * 110574))

    north, south = map(projected, site['frontEdge'])
    middle = (north + south) / 2
    along = (south - north).normalized()
    inward = Vector((-along.y, along.x))
    rings = [[Vector(((projected(p) - middle).dot(along), (projected(p) - middle).dot(inward)))
             for p in ring[:-1]] for ring in site['rings']]
    return middle, along, inward, (south - north).length, rings


def contains(point, ring):
    x, y = point
    return sum((a.y > y) != (b.y > y) and x < a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y)
               for a, b in zip(ring, ring[1:] + ring[:1])) % 2 == 1


def oriented(ring, clockwise=False):
    area = sum(a.cross(b) for a, b in zip(ring, ring[1:] + ring[:1]))
    return list(reversed(ring)) if (area < 0) != clockwise else ring


def clip_behind_west_wing(outline):
    rear = []
    for a, b in zip(outline[-1:] + outline[:-1], outline):
        if (a.y >= JOIN_DEPTH) != (b.y >= JOIN_DEPTH):
            rear.append(a.lerp(b, (JOIN_DEPTH - a.y) / (b.y - a.y)))
        if b.y >= JOIN_DEPTH:
            rear.append(b)
    return oriented(rear)


def roof_around_courtyard(outer, courtyard, surface):
    points = outer + courtyard
    loops = [list(range(len(outer))), list(range(len(outer), len(points)))]
    edges = [(i, j) for loop in loops for i, j in zip(loop, loop[1:] + loop[:1])]
    outline, _, triangles, *_ = delaunay_2d_cdt(points, edges, [], 0, 1e-5)
    faces = []
    for face in triangles:
        center = sum((outline[i] for i in face), Vector((0, 0))) / 3
        if contains(center, outer) and not contains(center, courtyard):
            faces.append(face)
    assert faces
    mesh('Later wings roof around mapped courtyard', [(*v, REAR_WALL_HEIGHT) for v in outline], faces, surface)


def rear_envelope(outline, courtyard):
    brick = material('Later wings warm brick', (0.33, 0.17, 0.105), 0.88)
    stone = material('Later wings limestone trim', (0.56, 0.48, 0.36))
    glass = material('Later wings shaded glazing', (0.092, 0.15, 0.16), 0.37)
    roof = material('Later wings muted roof', (0.18, 0.21, 0.18), 0.87)
    outside = clip_behind_west_wing(outline)
    courtyard = oriented(courtyard, clockwise=True)
    roof_around_courtyard(outside, courtyard, roof)
    for ring in (outside, courtyard):
        for start, end in zip(ring, ring[1:] + ring[:1]):
            delta = end - start
            length = delta.length
            if length < 0.025:
                continue
            midpoint = (start + end) / 2
            transform = Matrix.Translation(midpoint.to_3d()) @ Matrix.Rotation(atan2(delta.y, delta.x), 4, 'Z')
            before = set(bpy.context.collection.objects)
            block('Later wings brick perimeter', 0, 0.15, REAR_WALL_HEIGHT / 2, length, 0.3, REAR_WALL_HEIGHT, brick)
            west_join = abs(start.y - JOIN_DEPTH) < 0.002 and abs(end.y - JOIN_DEPTH) < 0.002
            if not west_join:
                for z in (1.1, 5.5, 19.92):
                    block('Later wings horizontal stone course', 0, -0.07, z, length, 0.25, 0.20, stone)
            if length > 3.3:
                bays = max(1, round(length / 4.7))
                pitch = length / bays
                width = min(2.45, pitch * 0.65)
                for i in range(bays):
                    x = pitch * (i + 0.5) - length / 2
                    if west_join and abs(midpoint.x + x * delta.x / length) < 34.3:
                        continue
                    for z in (3.3, 8.6, 12.6, 16.65):
                        block('Stone window surround', x, -0.08, z, width, 0.21, 2.63, stone)
                        block('Dark window glass', x, -0.195, z, width - 0.23, 0.12, 2.36, glass)
                        block('Window mullion', x, -0.25, z, 0.065, 0.06, 2.36, stone)
            for obj in set(bpy.context.collection.objects) - before:
                obj.matrix_world = transform @ obj.matrix_world


def main(output):
    output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    middle, along, inward, span, (outline, courtyard) = site_frame()
    build_facade()
    fit = Matrix.Diagonal((span / WEST_WING_WIDTH, 1, 1, 1))
    bpy.context.view_layer.update()
    for obj in bpy.context.collection.objects:
        obj.matrix_world = fit @ obj.matrix_world
    rear_envelope(outline, courtyard)

    orientation = Matrix.Rotation(atan2(along.y, along.x), 4, 'Z')
    bpy.context.view_layer.update()
    for obj in bpy.context.collection.objects:
        obj.matrix_world = orientation @ obj.matrix_world
    scene.unit_settings.system = 'METRIC'
    scene['osm_relation'] = SITE_ID
    scene['map_front_midpoint'] = (middle.x, -middle.y)
    scene['mapped_west_edge_m'] = span
    scene['scope'] = 'Detailed 1926 west wing plus an approximate later-wings envelope'
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(output / 'suzzallo-library.blend'))
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name = 'Suzzallo Library'
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(output / 'suzzallo-library.glb'), export_format='GLB')

    bpy.ops.object.camera_add()
    camera = bpy.context.object
    camera.data.type = 'ORTHO'
    scene.camera = camera
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.color_type = 'MATERIAL'
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = 'BOTH'
    scene.render.resolution_x, scene.render.resolution_y = 1450, 960
    scene.render.resolution_percentage = 100
    for name, location, target, scale in (
        ('red-square', (10, -113, 29), (1, 13, 15), 108),
        ('courtyard', (92, 99, 91), (5, 33, 10), 156),
    ):
        camera.location = orientation @ Vector(location)
        camera.rotation_euler = (orientation @ Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
        camera.data.ortho_scale = scale
        scene.render.filepath = str(output / f'suzzallo-library-{name}.png')
        bpy.ops.render.render(write_still=True)
    print(f'Suzzallo facade midpoint [{middle.x:.6f}, {-middle.y:.6f}], front edge {span:.3f} m')


if __name__ == '__main__':
    main(Path(sys.argv[sys.argv.index('--') + 1]).resolve())
