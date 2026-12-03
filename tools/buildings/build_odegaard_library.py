"""Build a photo-guided Odegaard Undergraduate Library in Blender."""

from math import atan2
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_denny_hall import mapped_mesh, patterned_material
from build_smith_hall import footprint, material, mesh


OSM_WAY = 26447602
ROOF = 14.55
PEAK = 15.75
REFERENCES = (
    'https://commons.wikimedia.org/wiki/File:University_of_Washington_-_Odegaard_Undergraduate_Library_01.jpg',
    'https://artsci.washington.edu/news/2021-08/hello-campus-weve-missed-you',
    'https://commons.wikimedia.org/wiki/File:Building_II_on_UW_campus.jpg',
    'https://commons.wikimedia.org/wiki/File:University_of_Washington,_February_2014_-2.JPG',
    'https://millerhull.com/project/odegaard-library/',
)


def box(name, location, dimensions, surface, textured=False):
    cx, cy, cz = location
    dx, dy, dz = (d / 2 for d in dimensions)
    vertices = [(cx+sx*dx, cy+sy*dy, cz+sz*dz) for sz in (-1,1)
                for sx,sy in ((-1,-1),(1,-1),(1,1),(-1,1))]
    faces = [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    if textured:
        return mapped_mesh(name, vertices, faces, surface, tile=(3.48, 2.28))
    return mesh(name, vertices, faces, surface)


def bay(x, width, base, top, entry, brick, concrete, glass, metal):
    stories = 4 if base < -1 else 3
    story = (top - base) / stories
    box('Full-height projecting brick fin', (x-width/2,.25,(base+top)/2),
        (.36,2.38,top-base), brick, textured=True)
    for level in range(stories):
        z = base + level * story
        opening = width - .38
        band = .82 if level or not entry else .16
        box('Deep slab and concrete shelf', (x,.19,z+band/2), (width,2.43,band), concrete)
        box('Recessed glass pane', (x,1.26,z+(band+story)/2),
            (opening,.093,story-band-.11), glass)
        if entry:
            stile = .095 if level else .113
            for offset in (-.31, 0, .31):
                box('Entrance or window mullion', (x+offset*opening,1.17,z+(band+story)/2),
                    (stile,.18,story-band), metal)
            box('Glazing transom', (x,1.14,z+story*.69), (opening,.15,.13), concrete)
            if level == 0:
                for offset in (-.13,.13):
                    box('Brushed metal door pull', (x+offset,1.026,z+1.19), (.048,.17,.54), metal)
        else:
            height = min(1.85, story * .44)
            box('Shallow brick spandrel in a recessed bay', (x,.01,z+band+height/2),
                (opening*.72,.33,height), brick, textured=True)
            box('Concrete cap over brick insert', (x,-.025,z+band+height),
                (opening*.74,.45,.16), concrete)
            for offset in (-.37,.37):
                box('Slim side light jamb', (x+opening*offset,1.18,z+(band+story)/2),
                    (.08,.14,story-band), metal)


def elevation(start, end, world_center, brick, concrete, coping, glass, metal):
    delta = end - start
    length = delta.length
    direction = delta.normalized()
    midpoint = (start+end)/2
    wx, wz = midpoint.x+world_center[0], world_center[1]-midpoint.y
    faces_plaza = direction.x > .95 and wz > -134.0
    entry = faces_plaza and -191.24 < wx < -172.53 and wz > -130.3
    front_core = faces_plaza and wz > -130.3 and not entry
    west = midpoint.x < -23
    base = -3.55 if west else 0
    before = set(bpy.context.collection.objects)
    if front_core or length < 4.6:
        box('Solid brick stair core return', (0,.17,(base+ROOF)/2),
            (length,.37,ROOF-base), brick, textured=True)
    else:
        # A deeply set dark inner wall gives the window geometry real reveal depth.
        box('Inset masonry in shadow', (0,1.50,(base+ROOF)/2), (length,.36,ROOF-base), metal)
        count = max(1, round(length / (3.05 if entry else 3.69)))
        width = length/count
        for index in range(count):
            x = (index+.5)*width-length/2
            bay(x,width,base,ROOF-.44,entry,brick,concrete,glass[index%len(glass)],metal)
        box('End pier around corner glazing', (length/2-.10,.24,(base+ROOF)/2),
            (.30,2.4,ROOF-base), brick, textured=True)
    box('Weathered concrete roof fascia', (0,.15,ROOF-.29), (length+.06,2.4,.58), concrete)
    box('Dark metal parapet cap', (0,-.03,ROOF+.02), (length+.08,.38,.09), coping)
    if entry:
        box('Continuous entrance threshold', (0,.08,.075), (length,2.95,.15), concrete)
    transform = Matrix.Translation(midpoint.to_3d()) @ Matrix.Rotation(atan2(delta.y,delta.x),4,'Z')
    for obj in set(bpy.context.collection.objects)-before:
        obj.matrix_world = transform @ obj.matrix_world


def build(center, ring):
    brick = patterned_material('Warm russet brick with mortar joints', (.59,.406,.285), (.43,.37,.31), 26, 17, 9284)
    concrete = patterned_material('Weathered warm concrete', (.47,.436,.376), (.428,.395,.342), 5, 7, 805)
    membrane = material('Gravel-tone roofing', (.34,.35,.34))
    coping = material('Roof edge zinc', (.16,.166,.162), .7)
    metal = material('Dark bronze storefront frames', (.085,.075,.064), .52)
    glass = [material(f'Recessed glass {i+1}',rgb,.24) for i,rgb in enumerate((
        (.105,.139,.16),(.136,.159,.17),(.112,.136,.143),(.144,.173,.187)))]
    roof_glass = material('Green-gray atrium skylight glazing', (.25,.316,.321), .21)
    if sum(a.cross(b) for a,b in zip(ring,ring[1:]+ring[:1])) < 0:
        ring.reverse()
    mesh('Mapped flat roof', [(*v,ROOF-.04) for v in ring], [tuple(range(len(ring)))], membrane)
    for start,end in zip(ring,ring[1:]+ring[:1]):
        elevation(start,end,center,brick,concrete,coping,glass,metal)

    # The atrium's renovated daylight roof is a shallow framed clerestory.
    box('Low atrium skylight curb', (-.8,-8.6,ROOF+.34), (16.55,12.2,.73), coping)
    for row in range(4):
        for col in range(6):
            box('Repeated skylight glazing panel', (-.8+(col-2.5)*2.69,-8.6+(row-1.5)*2.94,ROOF+.84),
                (2.60,2.87,.12), roof_glass)
    for i in range(7):
        box('Atrium roof frame', (-.8+(i-3)*2.69,-8.6,PEAK-.10), (.10,12.1,.20), coping)
    for i in range(5):
        box('Atrium skylight perimeter and transom frame', (-.8,-8.6+(i-2)*2.94,PEAK-.10),
            (16.53,.12,.20), coping)
    for x,y,w,d in ((13.4,-18.3,7.7,7.05),(-13.4,15.0,7.25,5.25)):
        box('Roof service penthouse', (x,y,ROOF+.48), (w,d,.96), membrane)
        box('Roof service penthouse cover', (x,y,ROOF+1.0), (w+.16,d+.16,.13), coping)


def render_views(output, scene, model):
    scene.render.engine = 'BLENDER_EEVEE_NEXT'
    scene.world = bpy.data.worlds.new('Seattle daylight')
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes.get('Background')
    sky.inputs['Color'].default_value = (.38,.47,.63,1)
    sky.inputs['Strength'].default_value = .66
    for direction,power in (((.62,-.36,.20),2.25),((.47,.43,2.49),1.02)):
        bpy.ops.object.light_add(type='SUN',rotation=direction)
        bpy.context.object.data.energy=power
        bpy.context.object.data.angle=.24
    bpy.ops.object.camera_add()
    camera = bpy.context.object
    camera.data.type='ORTHO'
    scene.camera=camera
    scene.render.resolution_x,scene.render.resolution_y=1350,900
    scene.render.resolution_percentage=100
    scene.eevee.taa_render_samples=24
    vertices = [model.matrix_world @ vertex.co for vertex in model.data.vertices]
    for slug,position,target in (
        ('red-square',(43,-111,22),(0,-11,6.4)),
        ('george-washington-lane',(-98,-51,29),(0,0,7.5)),
    ):
        orient = (Vector(target)-Vector(position)).to_track_quat('-Z','Y')
        inv = orient.inverted()
        points = [inv @ vertex for vertex in vertices]
        xmin,xmax = min(p.x for p in points),max(p.x for p in points)
        ymin,ymax = min(p.y for p in points),max(p.y for p in points)
        camera.data.ortho_scale = 1.09*max(xmax-xmin, (ymax-ymin)*1.5)
        camera.location = orient @ Vector(((xmin+xmax)/2, (ymin+ymax)/2, (inv @ Vector(position)).z))
        camera.rotation_euler = orient.to_euler()
        scene.render.filepath=str(output/f'odegaard-library-{slug}.png')
        bpy.ops.render.render(write_still=True)


def main(output):
    output.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    center,ring=footprint(OSM_WAY)
    scene['osm_way']=str(OSM_WAY)
    scene['game_center']=center
    scene['reference_sites']=list(REFERENCES)
    scene['scope']='Photo-guided exterior with visually estimated heights and window recesses'
    build(center,ring)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(output/'odegaard-library.blend'),compress=True)
    bpy.context.view_layer.objects.active=bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name='Odegaard Undergraduate Library'
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    model = bpy.context.object
    bpy.ops.export_scene.gltf(filepath=str(output/'odegaard-library.glb'),export_format='GLB')
    render_views(output,scene,model)
    print(f'Odegaard game center {center}, peak {PEAK}')


if __name__=='__main__':
    main(Path(sys.argv[sys.argv.index('--')+1]).resolve())
