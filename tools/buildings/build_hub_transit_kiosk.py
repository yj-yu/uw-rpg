"""Author the Stevens Way HUB NightRide timetable case in Blender 4.5."""

from math import pi
from pathlib import Path
import sys

import bpy


def material(name, color, roughness, metallic=0):
    result = bpy.data.materials.new(name)
    result.use_nodes = True
    shader = result.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    return result


def finish(obj, name, mat):
    obj.name = name
    obj.data.materials.append(mat)
    return obj


def box(name, position, dimensions, mat, radius=.003):
    bpy.ops.mesh.primitive_cube_add(size=1, location=position)
    obj = finish(bpy.context.object, name, mat)
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if radius:
        bevel = obj.modifiers.new("Rounded metal edges", "BEVEL")
        bevel.width, bevel.segments = radius, 2
        obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
    return obj


def disc(name, position, radius, mat):
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=radius, depth=.004,
        location=position, rotation=(pi/2, 0, 0))
    return finish(bpy.context.object, name, mat)


def label(name, value, x, z, size, mat):
    bpy.ops.object.text_add(location=(x, -.076, z), rotation=(pi/2, 0, 0))
    obj = bpy.context.object
    obj.data.body, obj.data.size, obj.data.resolution_u = value, size, 4
    obj.data.align_x = "CENTER"
    bpy.ops.object.convert(target="MESH")
    return finish(bpy.context.object, name, mat)


def build(output):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    bronze = material("Brown powder-coated aluminum", (.15,.093,.082), .47, .5)
    trim = material("Satin aluminum schedule surround", (.47,.48,.47), .42, .55)
    backing = material("Off-white schedule board", (.76,.77,.73), .84)
    purple = material("Indigo NightRide decal", (.028,.027,.30), .6)
    white = material("Cream white lettering", (.90,.88,.78), .73)
    gold = material("Reflective gold lettering", (.94,.59,.04), .55)
    ink = material("Dark timetable ink", (.038,.055,.067), .9)
    rubber = material("Schedule case gaskets", (.035,.029,.024), .88)
    for x in [-.27,.27]:
        box("Kiosk uprights", (x,0,1.05), (.075,.11,2.09), bronze)
        box("Cast metal mounting shoes", (x,0,.032), (.132,.165,.061), bronze, .009)
        for y in [-.048,.048]:
            box("Foundation anchor head", (x,y,.065), (.015,.015,.007), trim)
    box("Top drip cap", (0,-.006,2.09), (.65,.155,.063), bronze, .008)
    box("Weatherproof display cabinet", (0,0,1.49), (.50,.128,.98), bronze, .013)
    box("Recessed black seal", (0,-.062,1.49), (.469,.024,.941), rubber)
    box("Aluminum sign backplate", (0,-.071,1.49), (.452,.009,.925), trim, .001)
    box("Timetable paper", (0,-.075,1.65), (.407,.001,.56), backing, 0)
    label("Stop heading", "E STEVENS WAY NE", 0, 1.873, .028, ink)
    label("Location header", "HUSKY UNION BUILDING", 0, 1.831, .023, ink)
    for i in range(8):
        z = 1.78 - i*.043
        box("Timetable rules", (0,-.0759,z), (.36,.0004,.002), ink, 0)
        for col in range(5):
            x = -.15 + col*.071
            box("Printed schedule columns", (x,-.0761,z-.015), (.029+(i+col)%3*.007,.0005,.004), ink, 0)
    box("NightRide decal field", (0,-.077,1.20), (.408,.002,.255), purple, 0)
    disc("NightRide medallion", (-.103,-.079,1.23), .065, white)
    box("Bus pictogram body", (-.103,-.082,1.232), (.068,.003,.061), purple, .004)
    for x in [-.123,-.083]:
        box("Bus windshield", (x,-.084,1.244), (.029,.002,.025), white, .002)
        box("Bus marker lamps", (x,-.084,1.213), (.009,.002,.007), gold, .001)
    label("NightRide lettering", "NightRide", .015, 1.105, .050, white).location.y = -.083
    label("HUB lettering", "HUB", .126, 1.252, .031, gold).location.y = -.083
    for x in [-.218,.218]:
        for z in [1.047,1.934]:
            disc("Display face fasteners", (x,-.080,z), .009, trim)
    box("Service lock", (.226,-.082,1.50), (.021,.017,.033), trim)
    output.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(output / "hub-transit-kiosk.blend"), compress=True)
    by_material = {}
    for obj in bpy.context.scene.objects:
        by_material.setdefault(obj.data.materials[0].name, []).append(obj)
    for name, parts in by_material.items():
        bpy.ops.object.select_all(action="DESELECT")
        for part in parts:
            part.select_set(True)
        bpy.context.view_layer.objects.active = parts[0]
        bpy.ops.object.convert(target="MESH")
        if len(parts) > 1:
            bpy.ops.object.join()
        parts[0].name = name
    bpy.ops.export_scene.gltf(filepath=str(output / "hub-transit-kiosk.glb"), export_format="GLB")


if __name__ == "__main__":
    build(Path(sys.argv[sys.argv.index("--") + 1]).resolve())
