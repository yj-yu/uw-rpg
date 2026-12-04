"""Build the UW Life Sciences Building and attached greenhouse in Blender."""

import json
from math import atan2, pi
from pathlib import Path
import random
import sys

import bpy
from mathutils import Matrix, Vector
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_anderson_hall import masonry_uv, move_new_objects, shell
from build_suzzallo_facade import masonry, material, mesh


ROOT = Path(__file__).resolve().parents[2]
OSM_ID = 522343055
GROUND_ANCHOR = (-172.409, 306.291)


def footprint():
    world = json.loads((ROOT / 'data/world.json').read_text(encoding='utf-8'))
    points = next(building['points'] for building in world['buildings'] if building['id'] == OSM_ID)[:-1]
    center = [round(sum(axis) / len(axis), 3) for axis in zip(*points)]
    angle = atan2(points[-1][1] - points[0][1], points[0][0] - points[-1][0])
    transform = Matrix.Rotation(angle, 4, 'Z')
    local = [transform.inverted() @ Vector((x - center[0], center[1] - z, 0)) for x, z in points]
    if sum(a.x * b.y - a.y * b.x for a, b in zip(local, local[1:] + local[:1])) < 0:
        local.reverse()
    return center, transform, local


def clip(points, axis, limit, sign):
    result = []
    for a, b in zip(points, points[1:] + points[:1]):
        a_in, b_in = (a[axis] - limit) * sign >= 0, (b[axis] - limit) * sign >= 0
        if a_in:
            result.append(a)
        if a_in != b_in:
            result.append(a.lerp(b, (limit - a[axis]) / (b[axis] - a[axis])))
    return result


def wood_grain(surface):
    """Create a subtle original vertical grain for the warm rainscreen panels."""
    width, height = 128, 256
    rng = np.random.default_rng(3747)
    y, x = np.indices((height, width))
    ripple = 0.025 * np.sin(x * 0.54 + 0.63 * np.sin(y * 0.026))
    lines = 0.025 * np.sin(x * 0.13) + 0.022 * rng.random((1, width))
    noise = rng.random((height, width)) * 0.030
    pixels = np.ones((height, width, 4), dtype=np.float32)
    pixels[:, :, :3] = np.clip(np.array((0.524, 0.286, 0.168)) + (ripple + lines + noise)[:, :, None], 0, 1)
    tex = bpy.data.images.new('Original Life Sciences warm panel grain', width, height, alpha=False)
    tex.colorspace_settings.name = 'sRGB'
    tex.pixels.foreach_set(pixels.ravel())
    tex.pack()
    nodes = surface.node_tree.nodes
    image = nodes.new('ShaderNodeTexImage')
    image.image = tex
    nodes.active = image
    surface.node_tree.links.new(image.outputs['Color'], nodes.get('Principled BSDF').inputs['Base Color'])


def glass_material(name, color, alpha):
    mat = material(name, color, 0.22)
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Alpha'].default_value = alpha
    shader.inputs['Metallic'].default_value = 0.07
    mat.diffuse_color = (*color, alpha)
    mat.surface_render_method = 'BLENDED'
    return mat


def glazing_plane(name, xlo, xhi, y, bottom, top, surface):
    return mesh(name, [(xlo, y, bottom), (xhi, y, bottom), (xhi, y, top), (xlo, y, top)],
                [(0, 1, 2, 3)], surface)


def beam_between(name, a, b, thick, depth, surface):
    span = Vector(b) - Vector(a)
    block = masonry(name, 0, 0, 0, thick, depth, span.length, surface)
    block.location = (Vector(a) + Vector(b)) / 2
    block.rotation_euler = span.to_track_quat('Z', 'Y').to_euler()


def opaque_solar_box(bounds, elevations, palette, count):
    west, east, front, back = bounds
    base, top = elevations
    dark, silver, glass, glass_alt, fins, lining = palette
    center = (west + east) / 2
    width, depth, height = east - west, back - front, top - base
    masonry('Solar bar recessed structure', center, (front + back) / 2 + 0.12, (base + top) / 2,
            width - 0.14, depth - 0.26, height - 0.14, dark)
    for z in (base, top):
        masonry('Clean silver curtain wall perimeter band', center, front - 0.075, z,
                width + 0.14, 0.30, 0.17, silver)
        masonry('Cantilever clad soffit or cap', center, (front + back) / 2, z,
                width + 0.08, depth + 0.16, 0.15, silver if z == top else lining)
    for x in (west, east):
        masonry('Deep side trim at photovoltaic box', x, front - 0.035, (base + top) / 2, 0.18, 0.28, height, silver)
        masonry('Pale metal return panel', x, (front + back) / 2 + 0.23, (base + top) / 2,
                0.12, depth - 0.50, height - 0.3, silver)
        masonry('Narrow glazed return near cantilever nose', x + (-0.081 if x == west else 0.081), front + 0.76,
                (base + top) / 2, 0.07, 1.32, height - 0.33, glass)
        for i in range(1, 6):
            y = front + 1.54 + (depth - 1.90) * i / 6
            masonry('Metal return panel vertical reveal', x + (-0.07 if x == west else 0.07), y,
                    (base + top) / 2, 0.024, 0.022, height - 0.31, dark)
    pitch = width / count
    for i in range(count):
        x = west + (i + 0.5) * pitch
        for floor in range(2):
            step = height / 2
            lo = base + floor * step
            masonry('Blue-green glazed photovoltaic wall bay', x, front - 0.005, lo + step * 0.51,
                    pitch - 0.025, 0.068, step - 0.14, glass_alt if (i + floor) % 5 == 0 else glass)
            for fraction in (0.13, 0.54, 0.84):
                masonry('Curtain wall narrow horizontal transom', x, front - 0.072, lo + step * fraction,
                        pitch, 0.079, 0.041, dark)
            boundary = x - pitch / 2 + 0.072
            masonry('Tall perpendicular photovoltaic glazing fin', boundary, front - 0.465, lo + step * 0.50,
                    0.041, 0.82, step - 0.16, fins)
            masonry('Thin bright photovoltaic fin edge', boundary, front - 0.892, lo + step * 0.50,
                    0.024, 0.052, step - 0.21, silver)
            for fraction in (0.27, 0.64):
                masonry('Photovoltaic fin attachment shoe', boundary, front - 0.14, lo + step * fraction,
                        0.096, 0.29, 0.076, dark)
        if i % 5 == 0:
            masonry('Soffit longitudinal panel joint', x, (front + back) / 2, base - 0.083, 0.021, depth, 0.026, dark)


def wood_wing(points, wood, roof, dark, glass, glass_alt, silver):
    ring = clip(clip(points, 1, 5.77, 1), 0, 30.61, -1)
    mass = shell(ring, 4.58, 27.18, wood)
    mass.data.materials.append(roof)
    mass.data.polygons[1].material_index = 1
    masonry_uv(mass, (2.43, 3.42))
    for a, b in zip(ring, ring[1:] + ring[:1]):
        delta = b - a
        width = delta.length
        if width < 1.18:
            continue
        at = (a + b) / 2
        seen = set(bpy.context.collection.objects)
        all_glazing = at.y > 17 and width > 12
        count = max(1, round(width / (1.37 if all_glazing else 2.36)))
        tick = width / count
        masonry('Dark fine wood wing roof coping', 0, -0.03, 27.285, width, 0.13, 0.15, dark)
        for level in range(5):
            masonry('Fine horizontal joints in stained panel field', 0, -0.012, 6.72 + level * 4.47,
                    width, 0.020, 0.026, dark)
        for i in range(count):
            x = (i + 0.5) * tick - width / 2
            glw = tick * (0.76 if all_glazing else (0.48 if i % 3 != 2 else 0.35))
            for level in range(5):
                bottom = 4.63 + level * 4.47
                masonry('Continuous dark vertical woodland glazing', x, -0.085, bottom + 2.22, glw, 0.091,
                        4.42, glass_alt if (i + level) % 6 == 0 else glass)
                masonry('Low inter-floor spandrel section', x, -0.148, bottom + 0.21, glw - 0.03, 0.043, 0.31, dark)
            for offset in (-glw / 2, glw / 2):
                masonry('Dark mullion in warm-toned wood screen', x + offset, -0.131, 15.81, 0.058,
                        0.078, 22.43, dark)
        move_new_objects(seen, Matrix.Translation(at) @ Matrix.Rotation(atan2(delta.y, delta.x), 4, 'Z'))
    masonry('Recessed glass ground-floor north entry line', -7.34, 18.15, 3.12, 74.3, 0.18, 2.95, glass_alt)
    for x in range(-43, 31, 3):
        masonry('North entry window vertical framing', x, 18.28, 3.14, 0.058, 0.15, 2.99, dark)
    masonry('Northern canopy edge', -7.25, 17.94, 4.59, 74.3, 1.47, 0.17, silver)


def atrium(dark, silver, clear, warm, wood, glass):
    xmin, xmax, south, north = -48.97, -35.48, -5.56, 7.07
    lo, hi = 1.65, 22.88
    for side in (-1, 1):
        y = south if side < 0 else north
        glazing_plane('Clear atrium flank glazing', xmin, xmax, y, lo, hi, clear)
        for i in range(8):
            x = xmin + (xmax - xmin) * i / 7
            masonry('Tall atrium flank mullion', x, y, (lo + hi) / 2, 0.071, 0.115, hi - lo, dark)
    before = set(bpy.context.collection.objects)
    glazing_plane('Six-story glass-box west elevation', -6.35, 6.35, 0, lo, hi, clear)
    for i in range(11):
        x = -6.31 + i * 1.262
        masonry('Slim west atrium mullion', x, -0.067, (lo + hi) / 2, 0.065, 0.145, hi - lo, dark)
        for z in (4.39, 7.93, 11.46, 15.00, 18.53, 22.08):
            masonry('Point-fixing fittings on frameless glass', x + 0.075, -0.131, z + 0.126, 0.073, 0.064, 0.066, silver)
    for z in (1.65, 4.39, 7.93, 11.46, 15.00, 18.53, 22.08, 22.88):
        masonry('Fine structural west atrium transom', 0, -0.07, z, 12.66, 0.115, 0.09, dark)
    for x in (-1.18, 0, 1.18):
        masonry('Aluminum storefront entry stile', x, -0.11, 2.68, 0.067, 0.13, 2.17, dark)
    masonry('Paired glazed west entry doors', 0, -0.06, 2.68, 2.25, 0.091, 2.18, glass)
    for x in (-0.11, 0.11):
        masonry('Tubular pull to atrium entrance', x, -0.242, 2.77, 0.052, 0.065, 0.53, silver)
    move_new_objects(before, Matrix.Translation((xmin, (south + north) / 2, 0)) @ Matrix.Rotation(-pi / 2, 4, 'Z'))

    masonry('Clear atrium lightweight roof cap', (xmin + xmax) / 2, (south + north) / 2, hi,
            xmax - xmin, north - south, 0.14, dark)
    # A reconstruction of the visible stair silhouette and broad landings behind the glass box.
    for level in range(5):
        z = 2.49 + level * 3.82
        masonry('Visible oak atrium landing soffit', -44.61, 0.80, z - 0.13, 5.85, 11.32, 0.21, wood)
        masonry('Warm continuous lobby fixture', -47.34, 0.80, z - 0.259, 0.082, 11.0, 0.088, warm)
        masonry('Light edge of broad stair landing', -47.61, 0.80, z - 0.037, 0.11, 11.25, 0.16, silver)
        if level == 4:
            continue
        sign = -1 if level % 2 else 1
        for stair in range(17):
            y = sign * (-3.2 + stair * 0.36)
            height = z + (stair + 1) * (3.82 / 17)
            masonry('Individual visible atrium stair tread', -45.40 + 0.28 * (level % 2), y, height - 0.065,
                    2.69, 0.40, 0.158, wood)
        for x in (-46.66, -44.09):
            a, b = (x, -3.22 * sign, z + 1.03), (x, 2.67 * sign, z + 4.63)
            beam_between('Angled lobby stair railing', a, b, 0.065, 0.066, silver)
            for i in range(7):
                point = Vector(a).lerp(Vector(b), i / 6)
                masonry('Small visible lobby stair baluster', x, point.y, point.z - 0.47, 0.028, 0.038, 0.89, silver)


def greenhouse(points, concrete, silver, clear, leaf, soil, gray):
    base_ring = clip(clip(points, 1, -11.55, -1), 0, -12.8, 1)
    shell(base_ring, -0.38, 0.82, concrete)
    xmin, xmax, near = -12.66, 69.50, -23.11
    depth, rise, sill, top = 11.54, 1.12, 0.83, 4.08
    lanes = (near, near + depth / 2, near + depth)
    glazing_plane('Clear Burke-Gilman greenhouse walls', xmin, xmax, near, sill, top, clear)
    glazing_plane('Clear greenhouse back walls', xmin, xmax, near + depth, sill, top, clear)
    for x in (xmin, xmax):
        face = [(x, near, sill), (x, near + depth, sill), (x, near + depth, top), (x, near, top)]
        mesh('Glazed gable greenhouse end', face, [(0, 1, 2, 3)], clear)
    for inner, outer in zip(lanes[:-1], lanes[1:]):
        ridge = (inner + outer) / 2
        verts = [(x, y, z) for x in (xmin, xmax) for y, z in ((inner, top), (ridge, top + rise), (outer, top))]
        mesh('Shallow twin glazed greenhouse roofs', verts, [(0, 3, 4, 1), (1, 4, 5, 2)], clear)
        for y, z in ((inner, top), (ridge, top + rise), (outer, top)):
            masonry('Long greenhouse aluminum roof beam', (xmin + xmax) / 2, y, z, xmax - xmin, 0.092, 0.119, silver)
        for index in range(45):
            x = xmin + (xmax - xmin) * index / 44
            beam_between('Repeated sloping greenhouse rafter', (x, inner, top), (x, ridge, top + rise), 0.083, 0.076, silver)
            beam_between('Repeated sloping greenhouse rafter', (x, ridge, top + rise), (x, outer, top), 0.083, 0.076, silver)
    for y in (near, near + depth):
        for z in (0.91, 2.55, 3.93):
            masonry('Thin rails across greenhouse glazing', (xmin + xmax) / 2, y, z, xmax - xmin, 0.082, 0.066, silver)
        for index in range(62):
            x = xmin + (xmax - xmin) * index / 61
            masonry('Greenhouse storefront mullion', x, y, (sill + top) / 2, 0.080, 0.093, top - sill, silver)
    for x in (xmin, xmax):
        for index in range(10):
            y = near + index * depth / 9
            masonry('Narrow end glass mullion', x, y, (sill + top) / 2, 0.072, 0.081, top - sill, silver)
        for z in (sill, 2.55, top):
            masonry('Greenhouse end glazing rail', x, near + depth / 2, z, 0.065, depth, 0.058, silver)

    rng = random.Random(3747)
    for x in range(-8, 68, 4):
        for y in (-21.3, -16.60, -13.45):
            masonry('Visible research growing table', x, y, 1.39, 3.52, 0.91, 0.10, gray)
            for offset in (-1.40, 1.40):
                masonry('Raised greenhouse table leg', x + offset, y, 1.12, 0.073, 0.064, 0.56, gray)
            for i in range(4):
                grow_x = x + (i - 1.5) * 0.72
                size = rng.uniform(0.31, 0.68)
                masonry('Plant pot visible through glazed wall', grow_x, y, 1.57, 0.31, 0.31, 0.28, soil)
                verts = [(grow_x, y, 1.69), (grow_x - size * 0.50, y, 1.86 + size), (grow_x, y, 1.77 + size * 0.32),
                         (grow_x + size * 0.45, y + 0.14, 1.94 + size), (grow_x, y + size * 0.54, 1.94 + size * 0.59)]
                mesh('Original greenhouse foliage silhouettes', verts, [(0, 1, 2), (0, 2, 3), (0, 3, 4)], leaf)


def base_and_services(points, concrete, dark, glass, silver, roof):
    slab_ring = clip(clip(points, 0, 33.09, -1), 1, -17.24, 1)
    shell(slab_ring, -0.72, 2.10, concrete)
    masonry('Recessed connecting lab core', 0.26, 1.77, 11.84, 71.1, 11.96, 20.10, dark)
    masonry('Northern rooftop membrane and cap', -3.07, 6.69, 23.02, 68.9, 17.1, 0.145, roof)
    masonry('Dark enclosed lab band over concrete podium', -2.48, -9.36, 3.69, 66.7, 11.33, 3.14, dark)
    masonry('Revelation zone glazing above concrete', -2.48, -15.06, 3.79, 66.7, 0.115, 2.98, glass)
    masonry('Concrete podium under photovoltaic curtain wall', -27.2, -16.23, 1.64, 27.5, 1.17, 3.28, concrete)
    for center in (-31.0, -25.3, -19.6):
        masonry('South podium deep entrance recess', center, -16.835, 1.53, 3.81, 0.10, 2.66, dark)
        masonry('South podium glazed doors', center, -16.89, 1.41, 3.57, 0.073, 2.42, glass)
        for x in (-1.75, 0, 1.75):
            masonry('Podium dark aluminium door stile', center + x, -16.947, 1.43, 0.08, 0.083, 2.45, dark)
        masonry('Thin pale concrete entry lintel', center, -16.88, 2.89, 3.95, 0.28, 0.24, silver)
    for i in range(30):
        x = -34.82 + i * 2.19
        masonry('Fine metal mullion over concrete podium', x, -15.15, 3.79, 0.063, 0.17, 2.94, dark)
    for x in (-16.4, -4.81, 8.90, 20.80):
        for y in (1.54, 5.09):
            dish = masonry('Roof mount for campus photovoltaics', x, y, 23.23, 8.35, 2.21, 0.15, dark)
            dish.rotation_euler.x = 0.09
            panel = masonry('Dark roof solar modules', x, y - 0.05, 23.33, 8.30, 2.14, 0.079, glass)
            panel.rotation_euler.x = 0.09
            for offset in (-3.13, -1.04, 1.04, 3.13):
                grid = masonry('Roof solar thin silver module divisions', x + offset, y - 0.05, 23.38, 0.041, 2.12, 0.027, silver)
                grid.rotation_euler.x = 0.09
    for x, y, w, d in ((-27.43, 3.30, 8.76, 4.81), (15.21, 9.36, 9.78, 4.21)):
        masonry('Recessed mechanical screen on flat roof', x, y, 24.0, w, d, 2.0, dark)
        masonry('Mechanical fittings in gray sheet metal', x, y, 25.12, w - 1.16, d - 0.74, 0.33, silver)


def render(scene, output, transform, name, position, target, scale):
    if scene.camera is None:
        bpy.ops.object.camera_add()
        scene.camera = bpy.context.object
    camera = scene.camera
    camera.location = transform @ Vector(position)
    camera.rotation_euler = (transform @ Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = scale
    scene.render.filepath = str(output / f'life-sciences-{name}.png')
    bpy.ops.render.render(write_still=True)


def prepare_render(scene, transform):
    scene.render.engine = 'BLENDER_EEVEE_NEXT'
    scene.eevee.taa_render_samples = 16
    scene.render.resolution_x = 1310
    scene.render.resolution_y = 855
    scene.world = bpy.data.worlds.new('Mild Seattle studio backdrop')
    scene.world.use_nodes = True
    background = scene.world.node_tree.nodes.get('Background')
    background.inputs['Color'].default_value = (0.53, 0.60, 0.68, 1)
    background.inputs['Strength'].default_value = 0.42
    scene.view_settings.view_transform = 'AgX'
    for position, energy, size in (((-29, -57, 73), 140000, 95), ((34, 51, 43), 75000, 78)):
        bpy.ops.object.light_add(type='AREA', location=transform @ Vector(position))
        light = bpy.context.object
        light.rotation_euler = (-light.location).to_track_quat('-Z', 'Y').to_euler()
        light.data.energy = energy
        light.data.shape = 'DISK'
        light.data.size = size


def main(output):
    output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    center, transform, points = footprint()
    scene['osm_way'] = str(OSM_ID)
    scene['game_center'] = center
    scene['game_ground_anchor'] = GROUND_ANCHOR
    scene['reference'] = 'https://perkinswill.com/project/university-of-washington-life-sciences-building/'
    wood = material('Warm stained wood rainscreen', (0.33, 0.153, 0.081), 0.56)
    wood_grain(wood)
    silver = material('Pale architectural aluminum', (0.57, 0.61, 0.61), 0.49)
    dark = material('Charcoal frame and tinted spandrel', (0.072, 0.089, 0.10), 0.62)
    lining = material('Muted silver cantilever soffit', (0.33, 0.36, 0.35), 0.52)
    blue = material('Blue gray unitized curtain glazing', (0.10, 0.22, 0.28), 0.26)
    blue_alt = material('Differently reflected window glazing', (0.157, 0.272, 0.31), 0.29)
    pv = material('Gray-green perpendicular PV glass fins', (0.285, 0.39, 0.34), 0.31)
    atrium_glass = glass_material('Transparent glass-box atrium', (0.32, 0.47, 0.53), 0.25)
    greenhouse_glass = glass_material('Transparent horticultural greenhouse glazing', (0.48, 0.63, 0.67), 0.20)
    concrete = material('Light cast-in-place wall podium', (0.57, 0.53, 0.46), 0.92)
    roof = material('Dark flat roof membrane', (0.21, 0.23, 0.23), 0.93)
    leaf = material('Greenhouse leaf silhouettes', (0.12, 0.25, 0.091), 0.92)
    soil = material('Warm pot and propagation soil', (0.18, 0.105, 0.06), 0.94)
    light = material('Warm architectural stair light', (0.82, 0.57, 0.32), 0.58)
    shader = light.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Emission Color'].default_value = (0.93, 0.65, 0.33, 1)
    shader.inputs['Emission Strength'].default_value = 0.75

    base_and_services(points, concrete, dark, blue, silver, roof)
    atrium(dark, silver, atrium_glass, light, wood, blue)
    wood_wing(points, wood, roof, dark, blue, blue_alt, silver)
    palette = (dark, silver, blue, blue_alt, pv, lining)
    opaque_solar_box((-44.90, 26.50, -16.11, -5.30), (14.19, 24.78), palette, 65)
    opaque_solar_box((-36.41, 31.96, -15.74, -5.47), (5.22, 14.10), palette, 62)
    greenhouse(points, concrete, silver, greenhouse_glass, leaf, soil, dark)
    for obj in list(bpy.context.collection.objects):
        if obj.data.materials[0] == wood and not obj.data.uv_layers:
            masonry_uv(obj, (2.43, 3.42))
        obj.matrix_world = transform @ obj.matrix_world
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(output / 'life-sciences-building.blend'), compress=True)
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name = 'Life Sciences Building'
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(output / 'life-sciences-building.glb'), export_format='GLB')
    prepare_render(scene, transform)
    render(scene, output, transform, 'burke-gilman', (-62, -137, 46), (6.0, -2.0, 12.4), 143)
    render(scene, output, transform, 'west-atrium', (-109, -45, 31), (-22.7, 0, 12.8), 96)
    print('Life Sciences Building manifest center / ground sample:', center, GROUND_ANCHOR)


if __name__ == '__main__':
    main(Path(sys.argv[sys.argv.index('--') + 1]).resolve())
