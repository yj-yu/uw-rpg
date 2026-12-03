"""Model the UW NightRide shuttle chassis, with wheel positions supplied by the game."""
from math import cos, pi, sin
from pathlib import Path
import sys

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_hub_transit_kiosk import box, finish, material


def lettering(name, text, point, rotation, size, mat):
    bpy.ops.object.text_add(location=point, rotation=rotation)
    data = bpy.context.object.data
    data.body, data.size, data.resolution_u, data.align_x = text, size, 3, "CENTER"
    bpy.ops.object.convert(target="MESH")
    finish(bpy.context.object, name, mat)


def rod(name, a, b, radius, mat):
    from mathutils import Vector
    start, end = Vector(a), Vector(b)
    axis = end - start
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=radius, depth=axis.length,
        location=(start+end)*.5, rotation=axis.to_track_quat("Z","Y").to_euler())
    finish(bpy.context.object, name, mat)


def build(out):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    purple = material("UW purple coach paint", (.078,.035,.31), .39, .25)
    white = material("Coach body white", (.83,.83,.80), .42, .19)
    gold = material("Gold rear accent", (.89,.59,.07), .44, .13)
    dark = material("Rubber and powder-coated steel", (.025,.028,.037), .76, .1)
    glass = material("Tinted gray blue safety glass", (.056,.084,.111), .24, .31)
    silver = material("Chrome trim and bumper", (.57,.60,.61), .26, .77)
    red = material("Red lamp lens", (.49,.015,.012), .34, .06)
    amber = material("Amber clearance lens", (.9,.27,.016), .39, .08)
    light = material("Headlamp glass", (.89,.85,.69), .28, .13)

    box("Continuous chassis frame", (0,-.02,.59), (1.80,6.19,.36), dark,.061)
    box("Passenger floor and lower coach body", (0,-.73,.91), (2.16,4.83,.43), white,.075)
    box("Coach passenger body", (0,-.73,1.75), (2.32,4.89,1.58), white,.11)
    box("Curved roof fascia", (0,-.63,2.57), (2.31,5.08,.21), white,.095)
    box("Purple header over the windshield", (0,1.81,2.41), (2.31,.51,.46), purple,.13)
    box("Purple hood", (0,2.44,1.14), (2.18,1.53,.48), purple,.17)
    box("Front bumper", (0,3.218,.59), (2.23,.25,.24), silver,.055)
    box("Rear bumper", (0,-3.17,.57), (2.23,.21,.25), silver,.04)
    windshield=box("Sloped windshield", (0,2.00,1.76), (1.86,.052,.80), glass,.024)
    windshield.rotation_euler.x=-.43
    box("Dashboard cowling under windshield",(0,2.04,1.37),(2.04,.67,.23),purple,.069)
    for sign in [-1,1]:
        rod("Purple windshield pillar",(sign*.92,2.18,1.40),(sign*.97,1.83,2.16),.061,purple)
    box("Rear purple service panel", (0,-3.171,1.68), (2.18,.043,1.82), purple,.015)
    box("Rear door glass", (0,-3.197,1.84), (1.18,.018,.76), glass,.04)
    box("Radiator shadow", (0,3.21,.91), (1.45,.074,.42), dark,.045)
    for level in [.79,.90,1.01]:
        box("Horizontal grille bars",(0,3.257,level),(1.42,.055,.043),silver,.012)
    for sign in [-1,1]:
        x=sign*1.162
        box("Lower side skirting", (sign*1.13,.13,.67), (.08,2.94,.38), silver,.03)
        box("Rear skirt behind the wheel", (sign*1.11,-2.78,.68), (.11,.68,.35), silver,.025)
        box("Wheel opening surround", (sign*1.13,-2.11,.91), (.076,1.19,.14), dark,.018)
        for center_y,mat in [(2.11,purple),(-2.11,silver)]:
            arch=[(sign*1.155,center_y+.456*cos(j*pi/8),.35+.456*sin(j*pi/8)) for j in range(9)]
            for a,b in zip(arch,arch[1:]):
                rod("Rounded wheel arch lip",a,b,.039,mat)
        box("Front bumper corner panel",(sign*1.012,2.91,.78),(.20,.69,.31),purple,.055)
        box("Rear purple side band", (x,-2.90,1.76), (.05,.40,1.5), purple,.012)
        box("Gold tail-side stripe", (x*1.021,-2.65,1.76), (.008,.105,1.52), gold,.003)
        for y in [-2.30,-1.46,-.62,.22]:
            box("Recessed passenger window frame", (x,y,1.98), (.036,.75,.81), dark,.03)
            box("Tinted side window", (x*1.019,y,1.98), (.015,.676,.727), glass,.021)
            box("Opening top-light divider", (x*1.029,y,2.17), (.009,.68,.025), dark,.004)
        box("Purple front quarter panel", (x,1.28,1.56), (.054,.87,1.8), purple,.021)
        for y in [1.08,1.45]:
            box("Entry or driver door glass", (x*1.024,y,1.57), (.023,.31,1.59), glass,.026)
            box("Silver door frame dividing rail", (x*1.038,y,1.44), (.009,.32,.024), silver,.003)
        box("Front headlight", (sign*.91,3.223,1.00), (.34,.072,.29), light,.025)
        box("Amber front indicator", (sign*.99,3.264,.89), (.15,.017,.081), amber,.008)
        box("Red brake and tail light", (sign*.91,-3.211,1.07), (.18,.04,.28), red,.02)
        rod("Cantilever mirror arm",(sign*1.04,2.15,1.46),(sign*1.31,2.27,1.57),.031,dark)
        box("Side mirror housing",(sign*1.34,2.27,1.64),(.14,.12,.26),dark,.027)
        box("Amber marker on cap",(sign*.73,2.04,2.54),(.14,.029,.071),amber,.009)
        for y in [-1.5,.61]:
            box("Amber side marker",(x*1.025,y,.75),(.014,.112,.049),amber,.008)
        rotation=(pi/2,0,sign*pi/2)
        lettering("Side NightRide lettering","NightRide",(x*1.029,-.92,1.21),rotation,.16,purple)
        lettering("Side transportation lettering","UW TRANSPORTATION",(x*1.030,-.93,1.10),rotation,.069,purple)
    lettering("Front university name","UNIVERSITY OF WASHINGTON",(0,2.071,2.416),(pi/2,0,pi),.080,white)
    lettering("Rear NightRide lettering","NightRide",(0,-3.218,1.19),(pi/2,0,0),.19,white)
    # Tubular bike rack folded vertically in front of the grille.
    for x in [-.64,.64]:
        rod("Bike rack uprights",(x,3.34,.62),(x,3.34,1.36),.027,dark)
    for z in [.62,.78,1.35]:
        rod("Bike rack crossbars",(-.64,3.34,z),(.64,3.34,z),.025,dark)
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/"nightride-shuttle.blend"),compress=True)
    by_material={}
    for obj in bpy.context.scene.objects:
        by_material.setdefault(obj.data.materials[0].name,[]).append(obj)
    for name,parts in by_material.items():
        bpy.ops.object.select_all(action="DESELECT")
        for item in parts:
            item.select_set(True)
        bpy.context.view_layer.objects.active=parts[0]
        bpy.ops.object.convert(target="MESH")
        if len(parts)>1:
            bpy.ops.object.join()
        parts[0].name=name
    bpy.ops.export_scene.gltf(filepath=str(out/"nightride-shuttle.glb"),export_format="GLB")


if __name__=="__main__":
    build(Path(sys.argv[sys.argv.index("--")+1]).resolve())
