"""Build the two Northlake Commons wings and public terraces from site evidence."""

import json
from math import atan2, cos, radians
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_smith_hall import block, material, mesh


ROOT = Path(__file__).resolve().parents[2]
SITE_ID = 'relation/16056550'
ORIGIN = (-122.32512, 47.65436)
WORLD_LATITUDE = 47.655
PLAZA = 5.20
OFFICE_FLOORS = (9.05, 13.15, 17.25, 21.35)


def footprint():
    data = json.loads((ROOT / 'data/landmark-sites.json').read_text(encoding='utf8'))
    site = next(site for site in data['buildings'] if site['id'] == SITE_ID)
    lon0, lat0 = ORIGIN
    scale = 111320 * cos(radians(WORLD_LATITUDE))
    return [[Vector(((lon - lon0) * scale, (lat - lat0) * 110574)) for lon, lat in ring[:-1]]
            for ring in site['rings']]


def clip_x(points, limit, side):
    result = []
    for a, b in zip(points[-1:] + points[:-1], points):
        a_inside, b_inside = (a.x - limit) * side >= 0, (b.x - limit) * side >= 0
        if a_inside != b_inside:
            result.append(a.lerp(b, (limit - a.x) / (b.x - a.x)))
        if b_inside:
            result.append(b)
    if sum(a.cross(b) for a, b in zip(result, result[1:] + result[:1])) < 0:
        result.reverse()
    return result


def deck(name, ring, z, thickness, surface):
    size = len(ring)
    vertices = [(*p, h) for h in (z - thickness, z) for p in ring]
    faces = [tuple(reversed(range(size))), tuple(range(size, size * 2))]
    faces.extend((i, (i + 1) % size, (i + 1) % size + size, i + size) for i in range(size))
    mesh(name, vertices, faces, surface)


def rail(x, y, z, width, steel):
    posts = max(1, round(width / 1.55))
    for index in range(posts + 1):
        block('Railing post', x + width * (index / posts - 0.5), y, z + 0.52, 0.065, 0.073, 1.04, steel)
    for h in (0.26, 0.52, 0.77, 1.06):
        block('Horizontal rail', x, y, z + h, width, 0.047, 0.032, steel)


def stair_rail(start, end, surface):
    a, b = Vector(start), Vector(end)
    along = (b - a).normalized()
    depth = Vector((0, 0.036, 0))
    up = along.cross(depth)
    vertices = [tuple(point + dy * depth + dz * up) for point in (a, b)
                for dy, dz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    mesh('Sloping stair handrail', vertices,
         [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], surface)


def glass_bay(x, y, z, width, height, pane, frame):
    block('Curtain glazing', x, y, z, width - 0.055, 0.08, height - 0.047, pane)
    block('Curtain wall mullion', x - width * 0.5, y - 0.06, z, 0.066, 0.09, height, frame)
    block('Curtain wall transom', x, y - 0.059, z + height * 0.18, width, 0.084, 0.061, frame)


def facade(wing, west, surface):
    steel, timber, charcoal, cladding, glass, shimmer, infill = surface
    for start, end in zip(wing, wing[1:] + wing[:1]):
        delta = end - start
        length = delta.length
        if length < 0.3:
            continue
        center = (start + end) / 2
        outward = Vector((delta.y, -delta.x)).normalized()
        lake_face = outward.y < -0.55 and center.y < -23
        inner_face = abs(outward.x) > 0.9 and (-13.5 < center.x < 4.0)
        count = max(1, round(length / 3.20))
        spacing = length / count
        before = set(bpy.context.collection.objects)

        block('Timber soffit at glazed ground story', 0, 0.16, OFFICE_FLOORS[0] - 0.38, length, 0.52, 0.30, timber)
        for index in range(count):
            x = (index + 0.5) * spacing - length / 2
            glass_bay(x, 0.98, (PLAZA + OFFICE_FLOORS[0]) / 2, spacing, 3.70, glass, steel)
            if index % 2 == 0:
                block('Glulam column under overhang', x, 0.16, (PLAZA + OFFICE_FLOORS[0]) / 2,
                      0.37, 0.42, OFFICE_FLOORS[0] - PLAZA, timber)

        for level, (low, high) in enumerate(zip(OFFICE_FLOORS, OFFICE_FLOORS[1:])):
            height = high - low
            block('Dark projecting floor fascia', 0, -0.09, low + 0.20, length, 0.35, 0.40, charcoal)
            for index in range(count):
                x = (index + 0.5) * spacing - length / 2
                deck_end = lake_face and west and index < max(1, round(count * 0.32))
                full_glass = lake_face or (inner_face and level == 2) or index in (0, count - 1)
                if deck_end:
                    glass_bay(x, 2.1, low + height / 2, spacing, height - 0.47, glass, steel)
                    block('Exposed deck post', x, 0.38, low + height / 2, 0.32, 0.38, height, timber)
                    block('Timber canopy soffit', x, 1.05, high - 0.22, spacing, 2.20, 0.21, timber)
                    rail(x, -0.11, low + 0.27, spacing, steel)
                elif full_glass:
                    glass_bay(x, -0.045, low + height * 0.55, spacing, height - 0.46,
                              glass if (index + level) % 4 else shimmer, steel)
                    if lake_face and index % 3 == 1:
                        block('Operable window', x + spacing * 0.22, -0.116, low + height * 0.50,
                              0.56, 0.055, height * 0.58, shimmer)
                else:
                    window = min(1.43, spacing * 0.62)
                    shift = spacing * (0.065 if level % 2 else -0.065)
                    window_x = x + shift
                    top, bottom = high - 0.63, low + 0.71
                    pane_height = top - bottom
                    # Narrow silver sidelights and offset dark rectangular skin panels.
                    glass_bay(window_x, 0.015, (top + bottom) / 2, window, pane_height, glass, steel)
                    block('Silver window infill', window_x + window * 0.41, -0.011, (top + bottom) / 2,
                          0.24, 0.06, pane_height, infill)
                    left = spacing / 2 + shift - window / 2
                    right = spacing - window - left
                    for cx, width in ((x - spacing / 2 + left / 2, left), (x + spacing / 2 - right / 2, right)):
                        for strip in range(3):
                            block('Staggered rainscreen panel', cx, -0.036 if strip % 2 else -0.047,
                                  low + (strip + 0.5) * height / 3, width - 0.014, 0.16,
                                  height / 3 - 0.017, charcoal if (strip + index + level) % 5 else cladding)
                    block('Window head panel', window_x, -0.047, (top + high) / 2, window, 0.16, high - top, charcoal)
                    block('Window sill panel', window_x, -0.04, (low + bottom) / 2, window, 0.16, bottom - low, charcoal)

        block('Roof coping', 0, -0.08, OFFICE_FLOORS[-1] + 0.06, length, 0.30, 0.34, steel)
        transform = Matrix.Translation(center.to_3d()) @ Matrix.Rotation(atan2(delta.y, delta.x), 4, 'Z')
        for obj in set(bpy.context.collection.objects) - before:
            obj.matrix_world = transform @ obj.matrix_world


def build():
    steel = material('Powder coated blue-black steel', (0.034, 0.047, 0.059), 0.58)
    timber = material('Honey glulam and wood soffits', (0.55, 0.29, 0.118), 0.76)
    charcoal = material('Grey zinc rainscreen', (0.091, 0.109, 0.128), 0.66)
    cladding = material('Slightly lighter zinc panels', (0.106, 0.122, 0.140), 0.69)
    glass = material('Blue reflected curtain glass', (0.045, 0.145, 0.222), 0.23)
    shimmer = material('Paler insulated glass', (0.078, 0.184, 0.235), 0.27)
    infill = material('Silver window infill', (0.57, 0.62, 0.62), 0.66)
    roof = material('Light roof membrane', (0.64, 0.67, 0.68), 0.91)
    concrete = material('Board-formed podium concrete', (0.39, 0.36, 0.31), 0.94)
    paving = material('Light concrete plaza', (0.57, 0.56, 0.53), 0.89)
    planting = material('Low sedum and shrubs', (0.13, 0.23, 0.072), 0.95)
    outside, courtyard = footprint()
    west_limit = min(p.x for p in courtyard) + 1.0
    east_limit = max(p.x for p in courtyard)
    west = clip_x(outside, west_limit, -1)
    east = clip_x(outside, east_limit, 1)
    surface = (steel, timber, charcoal, cladding, glass, shimmer, infill)
    for wing, is_west in ((west, True), (east, False)):
        facade(wing, is_west, surface)
        for floor in OFFICE_FLOORS:
            deck('Cross-laminated timber floor plate', wing, floor, 0.22, roof if floor == OFFICE_FLOORS[-1] else timber)
        deck('Shared podium under wing', wing, PLAZA, PLAZA + 0.15, concrete)
        for a, b in zip(wing, wing[1:] + wing[:1]):
            delta = b - a
            if delta.length < 6 or max(a.y, b.y) > -8:
                continue
            transform = Matrix.Translation(((a + b) / 2).to_3d()) @ Matrix.Rotation(atan2(delta.y, delta.x), 4, 'Z')
            before = set(bpy.context.collection.objects)
            sections = max(1, round(delta.length / 2.8))
            width = delta.length / sections
            for index in range(sections):
                x = (index + 0.5) * width - delta.length / 2
                block('Podium steel mesh screen', x, -0.13, PLAZA * 0.46, width - 0.06, 0.21, PLAZA * 0.82,
                      charcoal if index % 3 else concrete)
                for strip in (-0.30, -0.15, 0, 0.15, 0.30):
                    block('Podium screen batten', x + strip * width, -0.25, PLAZA * 0.46, 0.038, 0.08, PLAZA * 0.83, steel)
            rail(0, -0.10, PLAZA, delta.length, steel)
            for obj in set(bpy.context.collection.objects) - before:
                obj.matrix_world = transform @ obj.matrix_world

    width = east_limit - west_limit
    mid = (west_limit + east_limit) / 2
    block('Public courtyard paving', mid, 1.0, PLAZA - 0.19, width + 0.35, 78, 0.38, paving)
    block('South podium central wall', mid, -37.8, PLAZA / 2, width, 0.44, PLAZA, concrete)
    # Open galleries and the enclosed top-floor link terminate before the public entrances.
    for y in (-21.0, 20.0):
        for z in OFFICE_FLOORS:
            block('Bridge timber soffit', mid, y, z - 0.22, width + 0.64, 7.2, 0.44, timber)
            for by in (y - 3.58, y + 3.58):
                block('Deep bridge fascia', mid, by, z - 0.06, width + 0.62, 0.22, 0.49, charcoal)
                if z == OFFICE_FLOORS[-1]:
                    for i in range(8):
                        glass_bay(west_limit + (i + 0.5) * width / 8, by, z - 2.22, width / 8, 3.65,
                                  glass, steel)
                elif z != OFFICE_FLOORS[-2]:
                    rail(mid, by, z, width, steel)
            for fraction in (0.22, 0.78):
                block('Bridge glulam column', west_limit + fraction * width, y - 2.5,
                      (PLAZA + z) / 2, 0.46, 0.50, z - PLAZA, timber)

    for row in range(2):
        x0, y0, z0 = mid - 8.25 + row * 5.65, -41.2 + row * 0.52, PLAZA * row / 2
        for step in range(15):
            height = z0 + PLAZA * (step + 1) / 30
            block('Open exterior stair tread', x0 + step * 0.36, y0, height, 0.38, 2.18, 0.15, steel)
        for y in (y0 - 1.04, y0 + 1.04):
            for step in (0, 4, 9, 14):
                block('Stair railing post', x0 + step * 0.36, y, z0 + PLAZA * (step + 1) / 30 + 0.53,
                      0.075, 0.078, 1.06, steel)
            for h in (-0.12, 0.48, 1.12):
                stair_rail((x0 - 0.15, y, z0 + PLAZA / 30 + h),
                           (x0 + 5.19, y, z0 + PLAZA / 2 + h), steel)
        block('Exterior stair landing', mid - 2.9 + row * 5.65, -41.0 + row * 0.50,
              PLAZA * (row + 1) / 2, 1.75, 2.55, 0.23, steel)
    for x in (mid - 4.35, mid + 4.35):
        for y in (-25.0, 1.6, 28.0):
            block('Low courtyard planter', x, y, PLAZA + 0.23, 3.05, 4.6, 0.46, charcoal)
            block('Courtyard planting', x, y, PLAZA + 0.49, 2.91, 4.43, 0.19, planting)
    for x, y, width, depth in ((17, 19, 9, 5.4), (19, 4, 6, 4.1), (-22, 3, 7, 6.5), (16, -17, 5, 4.3)):
        block('Rooftop mechanical enclosure', x, y, OFFICE_FLOORS[-1] + 0.78, width, depth, 1.56, charcoal)
        block('Mechanical metal cap', x, y, OFFICE_FLOORS[-1] + 1.57, width + 0.15, depth + 0.15, 0.10, infill)


def render(scene, output, camera, name, position, target, scale):
    camera.location = position
    camera.rotation_euler = (Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.ortho_scale = scale
    scene.render.filepath = str(output / f'ai2-northlake-{name}.png')
    bpy.ops.render.render(write_still=True)


def main(output):
    output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene['osm_relation'] = SITE_ID
    scene['longitude_latitude_origin'] = ORIGIN
    scene['reference'] = 'https://www.weberthompson.com/project/northlake-commons/'
    scene['scope'] = 'Photo-guided two-wing reconstruction and georeferenced site outline'
    build()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(output / 'ai2-northlake-commons.blend'))
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name = 'Ai2 Northlake Commons'
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(output / 'ai2-northlake-commons.glb'), export_format='GLB')

    bpy.ops.object.camera_add()
    camera = bpy.context.object
    camera.data.type = 'ORTHO'
    scene.camera = camera
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.color_type = 'MATERIAL'
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = 'BOTH'
    scene.render.resolution_x = 1400
    scene.render.resolution_y = 930
    scene.render.resolution_percentage = 100
    render(scene, output, camera, 'aerial', (67, 107, 66), (1, 3, 9), 136)
    render(scene, output, camera, 'waterfront', (-45, -108, 22), (1, -9, 10), 110)
    render(scene, output, camera, 'plaza', (-3, 82, 17), (0, 1, 11), 94)


if __name__ == '__main__':
    main(Path(sys.argv[sys.argv.index('--') + 1]).resolve())
