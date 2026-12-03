"""Reconstruct the Denny Yard pewen from the UW tree-tour photographs."""
from math import cos, pi, sin
from pathlib import Path
from random import Random
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_hub_transit_kiosk import material


class Mesh:
    def __init__(self):
        self.vertices, self.faces = [], []

    def pipe(self, path, base, tip, sides, fluted=False):
        start = len(self.vertices)
        for i, point in enumerate(path):
            axis = (path[min(i + 1, len(path) - 1)] - path[max(0, i - 1)]).normalized()
            frame = axis.to_track_quat("Z", "Y")
            t = i / (len(path) - 1)
            radius = tip + (base - tip) * (1 - t)**1.15
            for side in range(sides):
                angle = side * 2*pi/sides
                groove = 1 + .11*cos(5*angle + t) if fluted else 1
                radial = Vector((cos(angle), sin(angle), 0))
                self.vertices.append(point + frame @ radial * radius * groove)
        for i in range(len(path) - 1):
            a = start + i*sides
            b = a + sides
            for side in range(sides):
                nxt = (side + 1) % sides
                self.faces.append((a+side,a+nxt,b+nxt,b+side))

    def scale_leaf(self, point, axis, outward, length, breadth):
        side = axis.cross(outward).normalized()
        index = len(self.vertices)
        self.vertices.extend((point - side*breadth, point + side*breadth,
            point + axis*length + outward*length*.8))
        self.faces.append((index,index+2,index+1))

    def object(self, name, shade, smooth):
        geometry = bpy.data.meshes.new(name)
        geometry.from_pydata(self.vertices, [], self.faces)
        geometry.update()
        obj = bpy.data.objects.new(name, geometry)
        bpy.context.collection.objects.link(obj)
        obj.data.materials.append(shade)
        if smooth:
            for face in geometry.polygons:
                face.use_smooth = True


def spline(knots, steps=5):
    path = []
    for i, (p1,p2) in enumerate(zip(knots,knots[1:])):
        p0, p3 = knots[max(i-1,0)], knots[min(i+2,len(knots)-1)]
        for j in range(steps):
            t = j/steps
            path.append(.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t))
    return [*path,knots[-1]]


def build(out):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system="METRIC"
    rng=Random(40332)
    bark, scars, inner, green, tips, dry = [Mesh() for _ in range(6)]
    trunk=spline([Vector(p) for p in [(0,0,-.08),(.04,.02,1),(.11,.07,4.75),(-.12,.22,8.0),
                                     (-.21,.29,11.2),(-.18,.25,14.1),(-.22,.19,15.55)]])
    bark.pipe(trunk,.57,.082,22,True)
    for n in range(7):
        angle=n*2*pi/7
        vector=Vector((cos(angle),sin(angle),0))
        bark.pipe(spline([vector*.19+Vector((0,0,.62)),vector*.61+Vector((0,0,.22)),
                         vector*.99+Vector((0,0,.018))],4),.19,.035,10,True)
    for n in range(23):
        z=.80+n*.23+rng.uniform(-.07,.07)
        a=n*2.39996
        base=Vector((cos(a)*.43,sin(a)*.43,z))
        scars.pipe([base,base+Vector((cos(a)*.095,sin(a)*.095,.067))],.063,.035,8)

    def spray(path, living, shaft=.052):
        def leaf_pair(index, roll, size):
            p=path[index]
            axis=(path[index+1]-path[index-1]).normalized()
            outward=axis.to_track_quat("Z","Y") @ Vector((cos(roll),sin(roll),0))
            target=dry if not living else tips if index>len(path)*.72 else green
            target.scale_leaf(p+outward*shaft*.68,axis,outward,size,size*.36)

        (inner if living else scars).pipe(path,shaft,.012,7)
        for i in range(1,len(path)-1):
            for leaf in range(5):
                leaf_pair(i,leaf*2*pi/5+i*2.39996, rng.uniform(.093,.152) if living else rng.uniform(.047,.076))

    for level,z in enumerate([5.3,6.35,7.4,8.45,9.5,10.55,11.55,12.52,13.4,14.25,14.9]):
        branches=6 if level<8 else 5
        for b in range(branches):
            angle=level*2.39996+b*2*pi/branches+rng.uniform(-.17,.17)
            along=Vector((cos(angle),sin(angle),0))
            side=Vector((-sin(angle),cos(angle),0))
            origin=Vector((-.09,.15,z+rng.uniform(-.3,.3)))
            radius=(4.55-2.75*(level/11)**3)*rng.uniform(.79,1.16)
            drop=(2.45-2.31*level/11)*rng.uniform(.84,1.10)
            up=Vector((0,0,1))
            path=spline([origin,origin+along*(radius*.34)-up*drop*.24,
                origin+along*(radius*.76)-up*drop,
                origin+along*radius-up*(drop-.73)+side*rng.uniform(-.24,.24)],8)
            bark.pipe(path,.127 if level<7 else .091,.035,9)
            for n in range(4):
                at=path[8+n*4]
                sign=(-1)**n
                run=rng.uniform(.76,1.29)*(1-level*.045)
                living=level>3 or rng.random()<.61
                for fork in range(3 if level>=6 else 2):
                    lateral=(.24+n*.12+fork*.32)*sign
                    start=at+along*.16*fork
                    droop=drop*.36+(0 if living else .34)
                    shoot=spline([start,start+along*run*.45+side*lateral*.48-up*droop*.68,
                        start+along*run*.82+side*lateral-up*droop,
                        start+along*run+side*lateral*1.28+up*(.55-droop)],5)
                    spray(shoot,living)
            spray(path[12:],True,.059)

    for mesh,name,rgb,smooth in [
        (bark,"Fissured charcoal bark",(.115,.085,.064),True),
        (scars,"Bark scars and retained brown branchlets",(.19,.132,.081),True),
        (inner,"Green woody stems",(.103,.143,.044),True),
        (green,"Overlapping evergreen leaf scales",(.092,.151,.034),False),
        (tips,"Sunlit curled branchlet tips",(.177,.229,.048),False),
        (dry,"Retained dry leaf scales",(.182,.120,.051),False),
    ]:
        shader=material(name,rgb,.94)
        shader.diffuse_color=(*rgb,1)
        shader.use_backface_culling=smooth
        mesh.object(name,shader,smooth)
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/"denny-yard-pewen.blend"),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(out/"denny-yard-pewen.glb"),export_format="GLB")


if __name__=="__main__":
    build(Path(sys.argv[sys.argv.index("--")+1]).resolve())
