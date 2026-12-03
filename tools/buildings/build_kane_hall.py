"""Build Kane Hall's Red Square portico and mapped brick auditorium wings."""

from math import atan2
from pathlib import Path
from random import Random
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_smith_hall import block, footprint, material, mesh


OSM_ID = 26447597
HEIGHT = 17.7


def surface_texture(surface, base, brick=False):
    size = 128
    rng = Random(7 if brick else 19)
    pixels = []
    for row in range(size):
        for col in range(size):
            course = row // 8
            joint = col + 16 * (course % 2)
            if brick and (row % 8 == 0 or joint % 32 < 2):
                color = (0.57, 0.49, 0.41)
                shade = rng.uniform(0.93, 1.04)
            else:
                color = base
                shade = rng.uniform(0.88, 1.08) if brick else rng.uniform(0.90, 1.04)
                if brick:
                    shade *= (0.91, 1.07, 0.99, 0.96)[(joint // 32 + course * 3) % 4]
            pixels.extend([*(min(1, channel * shade) for channel in color), 1.0])
    tile = bpy.data.images.new(surface.name + ' original tile', size, size, alpha=False)
    tile.pixels.foreach_set(pixels)
    tile.pack()
    shader = surface.node_tree.nodes.get('Principled BSDF')
    texture = surface.node_tree.nodes.new('ShaderNodeTexImage')
    texture.image = tile
    surface.node_tree.links.new(texture.outputs['Color'], shader.inputs['Base Color'])


def add_uv(obj, scale):
    data = obj.data
    layer = data.uv_layers.new().data
    for face in data.polygons:
        normal = face.normal
        u_axis = 1 if abs(normal.x) > abs(normal.y) else 0
        v_axis = 1 if abs(normal.z) > 0.7 else 2
        if v_axis == 1:
            u_axis = 0
        for loop in face.loop_indices:
            vertex = data.vertices[data.loops[loop].vertex_index].co
            layer[loop].uv = (vertex[u_axis] / scale[0], vertex[v_axis] / scale[1])


def shell(points, bottom, top, walls, roof):
    count = len(points)
    vertices = [(*p, z) for z in (bottom, top) for p in points]
    sides = [(i, (i + 1) % count, (i + 1) % count + count, i + count) for i in range(count)]
    wall = mesh('Setback auditorium massing on mapped outline', vertices, sides, walls)
    # Use cumulative wall distance for the masonry coursing around corners.
    uv = wall.data.uv_layers.new().data
    distance = 0
    for polygon in wall.data.polygons:
        width = (points[(polygon.index+1) % count] - points[polygon.index]).length
        for loop, (u, z) in zip(polygon.loop_indices, ((0,bottom),(width,bottom),(width,top),(0,top))):
            uv[loop].uv = ((distance+u)/1.06,z/1.10)
        distance += width
    mesh('Flat auditorium roof', vertices[count:], [tuple(range(count))], roof)


def clip_to_portico(points, setback):
    clipped = []
    for a,b in zip(points[-1:] + points[:-1],points):
        if (a.y >= setback) != (b.y >= setback):
            clipped.append(a.lerp(b,(setback-a.y)/(b.y-a.y)))
        if b.y >= setback:
            clipped.append(b)
    if sum(a.cross(b) for a,b in zip(clipped,clipped[1:] + clipped[:1])) < 0:
        clipped.reverse()
    return clipped


def build(ring):
    concrete = material('Weathered cast concrete', (0.48, 0.44, 0.37), 0.90)
    brick = material('Warm brown brick side walls', (0.28, 0.14, 0.081), 0.88)
    shadow = material('Recessed board-marked concrete', (0.30, 0.28, 0.24), 0.91)
    glass = material('Smoke grey glazing', (0.072, 0.088, 0.094), 0.34)
    glass2 = material('Muted grey glazing', (0.123, 0.129, 0.125), 0.46)
    frame = material('Dark bronze frames', (0.042, 0.035, 0.027), 0.52)
    timber = material('Entrance timber frames', (0.22, 0.107, 0.047), 0.61)
    roof = material('Flat lead-grey roof', (0.22, 0.225, 0.22), 0.88)
    surface_texture(concrete, (0.73,0.69,0.61))
    surface_texture(brick, (0.64,0.42,0.31), brick=True)

    # Two near-collinear OSM edges form the southeast elevation facing Red Square.
    a,b = ring[2],ring[0]
    center = (a+b)/2
    span = (b-a).length
    direction = (b-a).normalized()
    inward = Vector((-direction.y,direction.x))
    points = [Vector(((p-center).dot(direction),(p-center).dot(inward))) for p in ring]
    shell(clip_to_portico(points,4.05),0,HEIGHT-0.24,brick,roof)
    for x in (-span * 0.5 + 1.35, span * 0.5 - 1.35):
        block('Brick auditorium end tower',x,4.06,(HEIGHT-0.06)/2,2.5,3.2,HEIGHT-0.06,brick)
        block('Brick end tower coping',x,4.06,HEIGHT-0.02,2.59,3.28,0.13,roof)

    # The photo reads as a structural frame, with two open end bays and seven glazed bays.
    width = span - 4.65
    bay = width / 9
    block('Full width concrete lintel',0,0.48,HEIGHT-0.61,width+0.98,2.45,1.22,concrete)
    block('Concrete portico canopy',0,1.95,HEIGHT-0.62,width+0.98,4.18,0.75,shadow)
    block('Metal coping',0,0.48,HEIGHT+0.02,width+1.04,2.48,0.08,roof)
    for i in range(10):
        x = i * bay - width/2
        for bottom,top in zip((1.12,5.8,11.2),(5.8,11.2,HEIGHT-1.08)):
            block('Board-cast concrete pier',x,1.28,(bottom+top)/2,0.98,3.28,top-bottom-0.024,concrete)
        block('Concrete pier center at cold joints',x,1.29,9.0,0.92,3.22,15.8,shadow)
    for i in range(9):
        x = (i+0.5)*bay-width/2
        block('Deep sloping balcony fascia base',x,1.31,5.84,bay-0.97,2.4,0.68,shadow)
        bevel = [(x+sx*(bay-0.99)/2,y,z) for sx in (-1,1)
                 for y,z in ((1.33,6.15),(0.92,7.30),(2.92,7.30),(2.92,6.15))]
        mesh('Inclined concrete face',bevel,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],concrete)
        if i in (0,8):
            block('Open end balcony ledge',x,1.19,7.48,bay-0.98,1.9,0.36,concrete)
            block('Open end balcony handrail',x,0.46,8.08,bay-0.99,0.20,0.21,concrete)
            for j in range(7):
                block('Concrete baluster',x+(j-3)*0.43,0.46,7.77,0.16,0.17,0.55,concrete)
        else:
            for sign in (-1,1):
                pane_x = x + sign*(bay-1.08)/4
                for z, height in ((8.14,1.55),(11.11,4.38),(14.60,2.72)):
                    block('Inset smoke window',pane_x,2.35,z,(bay-1.05)/2-0.10,0.12,height,
                          glass2 if z>9 and (i+sign)%3 else glass)
            block('Concrete secondary fin',x,1.76,11.94,0.29,0.50,8.28,shadow)
            for z in (7.34,8.98,13.25,15.94):
                block('Dark glazing rail',x,2.26,z,bay-1.04,0.14,0.085,frame)
        for offset in (-0.78,0.78):
            block('Recessed entrance door',x+offset/2,3.43,2.71,0.755,0.12,3.12,timber)
            block('Door glazing',x+offset/2,3.34,2.92,0.53,0.07,2.43,glass)
        block('Dark doorway transom',x,3.46,4.56,2.33,0.13,0.54,glass)
    for step in range(7):
        rise = 0.16*(step+1)
        depth = 4.55-step*0.41
        block('Red Square full-width stair',0,0.96-depth/2,rise/2,width+5.5,depth,rise,concrete)
    block('Portico landing',0,1.71,0.56,width+4.5,3.44,1.12,concrete)
    for x,y,sx,sy in ((-9,12,7,5.2),(11,22,9,5.7)):
        block('Roof mechanical housing',x,y,HEIGHT+0.37,sx,sy,1.1,roof)
    rear = clip_to_portico(points,4.05)
    for a,b in zip(rear,rear[1:] + rear[:1]):
        if min(a.y,b.y)<=4.06 or (b-a).length<0.5:
            continue
        mid = (a+b)/2
        before = set(bpy.context.collection.objects)
        block('Rear roof parapet coping',0,0,HEIGHT-0.14,(b-a).length,0.36,0.22,concrete)
        transform = Matrix.Translation(mid.to_3d()) @ Matrix.Rotation(atan2(b.y-a.y,b.x-a.x),4,'Z')
        for obj in set(bpy.context.collection.objects) - before:
            obj.matrix_world = transform @ obj.matrix_world

    transform = Matrix.Translation(center.to_3d()) @ Matrix.Rotation(atan2(direction.y,direction.x),4,'Z')
    for obj in bpy.context.collection.objects:
        if not obj.data.uv_layers:
            add_uv(obj,(1.06,1.10) if obj.data.materials[0]==brick else (3.6,3.6))
        obj.matrix_world = transform @ obj.matrix_world
    return center,inward,direction


def main(output):
    output.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    center,ring = footprint(OSM_ID)
    facade,inward,direction = build(ring)
    scene['osm_way'] = str(OSM_ID)
    scene['game_center'] = center
    scene['reference'] = 'https://commons.wikimedia.org/wiki/Category:Kane_Hall,_University_of_Washington'
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(output/'kane-hall.blend'))
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name = 'Kane Hall'
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(output/'kane-hall.glb'),export_format='GLB')
    bpy.ops.object.camera_add()
    camera = bpy.context.object
    camera.data.type = 'ORTHO'
    scene.camera = camera
    scene.render.engine = 'BLENDER_EEVEE_NEXT'
    scene.eevee.taa_render_samples = 24
    scene.world = bpy.data.worlds.new('Seattle daylight')
    scene.world.use_nodes = True
    background = scene.world.node_tree.nodes.get('Background')
    background.inputs['Color'].default_value = (0.44,0.55,0.68,1)
    background.inputs['Strength'].default_value = 0.48
    for offset,height,energy in ((-0.22,0.74,2.0),(0.94,0.53,0.76)):
        ray = Vector((*(-inward+direction*offset),height))
        bpy.ops.object.light_add(type='SUN',rotation=(-ray).to_track_quat('-Z','Y').to_euler())
        bpy.context.object.data.energy = energy
        bpy.context.object.data.angle = 0.28
    scene.render.resolution_x,scene.render.resolution_y = 1400,900
    scene.render.resolution_percentage = 100
    for name,side,distance,z,scale in (('plaza',8,105,16,93),('corner',51,75,25,113)):
        camera.location = (*(facade-inward*distance+direction*side),z)
        camera.rotation_euler = (Vector((*(facade+inward*10),9))-camera.location).to_track_quat('-Z','Y').to_euler()
        camera.data.ortho_scale = scale
        scene.render.filepath = str(output/f'kane-hall-{name}.png')
        bpy.ops.render.render(write_still=True)
    print('Kane Hall game center:',center)


if __name__ == '__main__':
    main(Path(sys.argv[sys.argv.index('--')+1]).resolve())
