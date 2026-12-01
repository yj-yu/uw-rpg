"""Generate original, stylized UW preview assets in Blender. Run with --background --python."""
import bpy
import math
import random
from pathlib import Path
from mathutils import Vector

OUT=Path("assets/generated")
OUT.mkdir(parents=True,exist_ok=True)
rng=random.Random(42)

def material(name,color,roughness=.8):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*color,1)
    m.use_nodes=True
    bs=m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value=(*color,1)
    bs.inputs["Roughness"].default_value=roughness
    return m

def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)

def finish(name,mat):
    ob=bpy.context.object
    ob.name=name
    ob.data.materials.append(mat)
    return ob

def box(name,loc,size,mat,bevel=.0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    ob=finish(name,mat);ob.dimensions=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bevel:
        mod=ob.modifiers.new("Soft masonry edges","BEVEL");mod.width=bevel;mod.segments=2
        ob.modifiers.new("Weighted normals","WEIGHTED_NORMAL")
    return ob

def branch(a,b,r1,r2,mat):
    v=Vector(b)-Vector(a)
    bpy.ops.mesh.primitive_cone_add(vertices=10,radius1=r1,radius2=r2,depth=v.length,location=(Vector(a)+Vector(b))/2)
    ob=finish("Branch",mat)
    ob.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    return ob

def export(name):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+".glb")),export_format='GLB',use_selection=True,export_apply=True)

def tree():
    clear()
    bark=material("Warm gray bark",(.21,.12,.085))
    petals=[material("Blossom "+str(i),c) for i,c in enumerate([(.96,.55,.67),(1,.76,.82),(.98,.88,.88),(.83,.33,.48)])]
    branch((0,0,0),(.15,.05,3.2),.32,.19,bark)
    for i in range(9):
        angle=i*2.39996
        end=(math.cos(angle)*rng.uniform(1.3,2.8),math.sin(angle)*rng.uniform(1.3,2.8),rng.uniform(4.0,5.5))
        branch((.12,.02,2.0+i*.12),end,.12,.035,bark)
        for j in range(7):
            p=tuple(end[k]+rng.uniform(-.9,.9) for k in range(3))
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=rng.uniform(.65,1.15),location=p)
            ob=finish("Blossom cluster",petals[(i+j)%4])
            ob.scale=(1.1,.95,.72)
            for poly in ob.data.polygons: poly.use_smooth=True
    export("cherry-tree")

def arch(name,x,y,z,w,h,depth,mat):
    # Pointed arch silhouette, local X/Z plane, extruded along Y.
    pts=[(-w/2,0),(w/2,0),(w/2,h*.62),(w*.38,h*.79),(w*.20,h*.91),(0,h),(-w*.20,h*.91),(-w*.38,h*.79),(-w/2,h*.62)]
    n=len(pts)
    verts=[(x+px,y+dy,z+pz) for dy in (-depth/2,depth/2) for px,pz in pts]
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
    ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob);ob.data.materials.append(mat)

def hall():
    clear()
    stone=material("Warm sandstone",(.57,.46,.34))
    trim=material("Pale limestone",(.83,.75,.61))
    glass=material("Blue gray glass",(.075,.16,.22),.26)
    roof=material("Slate roof",(.12,.17,.22))
    box("Hall masonry",(0,0,4),(16,7,8),stone,.07)
    for side in (-1,1):
        y=side*3.54
        for x in (-6,-3,0,3,6):
            arch("Limestone surround",x,y,1.2,1.9,4.9,.22,trim)
            arch("Pointed window",x,y+side*.13,1.46,1.48,4.39,.15,glass)
            box("Stone mullion",(x,y+side*.23,3.3),(.10,.12,3.7),trim)
        for x in (-7.5,-4.5,-1.5,1.5,4.5,7.5):
            box("Buttress",(x,y+side*.19,3.7),(.37,.65,7.4),trim,.04)
        box("Cornice",(0,y,7.8),(16.3,.45,.35),trim,.04)
    verts=[(-8,-3.8,8),(8,-3.8,8),(8,3.8,8),(-8,3.8,8),(-8,0,11),(8,0,11)]
    mesh=bpy.data.meshes.new("Gable");mesh.from_pydata(verts,[],[(0,1,5,4),(3,4,5,2),(0,4,3),(1,2,5),(0,3,2,1)]);mesh.update()
    ob=bpy.data.objects.new("Slate gabled roof",mesh);bpy.context.collection.objects.link(ob);ob.data.materials.append(roof)
    export("gothic-hall")

tree()
hall()
print("Generated original preview GLB assets:",OUT)
