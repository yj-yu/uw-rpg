"""Build Gerberding Hall's stone bell tower and mapped administration wings."""

from math import atan2, pi
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_denny_hall import frustum, mapped_mesh, patterned_material
from build_odegaard_library import box
from build_smith_hall import footprint, material, mesh
from build_suzzallo_facade import arch, arch_path, carved_figure, molding


OSM_WAY = 1491155050
BEARING = -.1756
EAVE = 15.62
RIDGE = 22.22
PEAK = 31.8
REFERENCES = (
    'https://commons.wikimedia.org/wiki/File:Gerberding_Hall.jpg',
    'https://commons.wikimedia.org/wiki/File:Gerberding_Hall,_University_of_Washington,_Seattle,_Washington.jpg',
    'https://commons.wikimedia.org/wiki/File:U_of_Washington_Admin_Building_01.jpg',
    'https://commons.wikimedia.org/wiki/File:U_of_Washington_Admin_Building_entrance_01.jpg',
    'https://hoodline.com/2026/01/uw-students-swarm-gerberding-hall-in-anti-ice-campus-push/',
)


def transform_created(before, transform):
    bpy.context.view_layer.update()
    for obj in set(bpy.context.collection.objects) - before:
        obj.matrix_world = transform @ obj.matrix_world


def pier(name, x, y, base, width, depth, height, stone):
    box(name, (x,y,base+height/2), (width,depth,height), stone, textured=True)
    for level,factor in ((0.15,1.26),(height-.15,1.17)):
        box(name+' cap', (x,y-.025,base+level), (width*factor,depth*factor,.21), stone)


def window(name, x, z, width, height, lights, trim, glass, lead):
    box(name+' limestone surround',(x,-.11,z+height/2),(width,.36,height),trim)
    body=width-.25
    box(name+' dark glazing',(x,-.32,z+height/2),(body,.07,height-.25),glass)
    for index in range(lights-1):
        u=x+body*((index+1)/lights-.5)
        box('Deep cut stone mullion',(u,-.37,z+height/2),(.105,.10,height),trim)
    for ratio in (.34,.68):
        box('Limestone transom',(x,-.36,z+height*ratio),(body,.13,.095),trim)
    for index in range(lights):
        u=x+body*((index+.5)/lights-.5)
        box('Thin leaded sash division',(u,-.37,z+height/2),(.029,.04,height-.25),lead)
    box('Projecting sill',(x,-.27,z),(width+.22,.55,.18),trim)


def pinnacles(x,y,z,height,trim):
    size=.29 if height<2 else .38
    box('Pinnacle base',(x,y,z+.14),(size*2.38,size*2.38,.29),trim)
    frustum('Square tapering stone pinnacle',x,y,[(z+.28,size,size),(z+.52,size*.74,size*.74),
        (z+height,size*.10,size*.10)],trim,4)


def footprint_walls(ring,stone,granite,trim,glass,lead):
    if sum(a.cross(b) for a,b in zip(ring,ring[1:]+ring[:1]))<0:
        ring.reverse()
    mesh('Flat roof and wing parapet datum',[(*p,EAVE-.08) for p in ring],[tuple(range(len(ring)))],granite)
    for start,end in zip(ring,ring[1:]+ring[:1]):
        direction=end-start
        length=direction.length
        mid=(start+end)/2
        base=-2.12 if mid.y < -3 else 0
        before=set(bpy.context.collection.objects)
        for lo,hi,material_used in ((base,1.43,granite),(1.43,EAVE,stone)):
            vertices=[(-length/2,0,lo),(length/2,0,lo),(length/2,0,hi),(-length/2,0,hi)]
            mapped_mesh('Mapped ashlar perimeter',vertices,[(0,1,2,3)],material_used,tile=(4.8,2.58))
        for z,w in ((1.45,.29),(4.16,.19),(14.82,.31),(EAVE-.02,.21)):
            box('Continuous horizontal stone molding',(0,-.13,z),(length,.48,w),trim)
        # The wing on the downhill side has continuous tall gridded openings.
        if length>3.5 and not (mid.x>19.2 and mid.y>6.8):
            rear=mid.y<-3.5
            bays=max(1,round(length/(4.9 if rear else 4.65)))
            width=length/bays
            for index in range(bays):
                x=(index+.5)*width-length/2
                if rear:
                    window('Three-light floor-spanning wing window',x,4.56,min(width*.74,3.1),8.98,3,trim,glass,lead)
                    window('Deep low-level sash',x,1.69,min(width*.63,2.4),1.82,2,trim,glass,lead)
                    window('Exposed downhill basement sash',x,-1.60,min(width*.46,1.68),1.31,2,trim,glass,lead)
                else:
                    for level,z in enumerate((1.72,4.75,8.16,11.59)):
                        window('Recessed paired leaded sash',x,z,min(width*.73,2.94),2.18 if level else 1.76,
                               2,trim,glass,lead)
                if index or rear:
                    local=x-width/2
                    pier('Slim Gothic facade pier',local,-.21,1.45,.30,.43,13.56,trim)
                    pinnacles(local,-.25,EAVE,1.33,trim)
        frame=Matrix.Translation(mid.to_3d())@Matrix.Rotation(atan2(direction.y,direction.x),4,'Z')
        transform_created(before,frame)


def pitched_main_roof(slate,stone,trim,glass,lead):
    x0,x1=-27.44,22.23
    y0,y1=-2.64,12.51
    ridge=(y0+y1)/2
    vertices=[(x,y,z) for x in (x0,x1) for y,z in ((y0,EAVE),(ridge,RIDGE),(y1,EAVE))]
    mapped_mesh('Dark green tiled gable roof',vertices,[(0,3,4,1),(1,4,5,2)],slate,tile=(2.55,1.72))
    mapped_mesh('Stonemasonry end gables',vertices,[(0,1,2),(3,5,4)],stone,tile=(4.8,2.7))
    box('Continuous ridgeline coping',((x0+x1)/2,ridge,RIDGE+.05),(x1-x0,.24,.27),trim)
    for i in range(51):
        box('Short ridgeline tooth',(x0+.25+i*.95,ridge,RIDGE+.26),(.30,.19,.24),slate)

    # Lower polygonal stair turret has its own copper cap and louver band.
    x,y=-3.55,-2.92
    frustum('Rear stair turret with copper spire',x,y,[(EAVE,1.74,1.42),(22.95,1.74,1.42)],stone,8)
    frustum('Copper pyramidal stair turrel cap',x,y,[(22.9,1.86,1.53),(23.28,1.71,1.44),(25.04,.08,.08)],slate,8)
    for offset in (-.48,.48):
        arch('Turret ventilator',x+offset,y-1.47,19.41,.61,2.65,.086,trim,glass)
    before=set(bpy.context.collection.objects)
    window('Slender rear stair sash',0,6.26,2.35,6.9,2,trim,glass,lead)
    transform_created(before,Matrix.Translation((-.6,-5.18,0)))


def portal(trim,glass,white):
    # Local negative Y points out of the lower face of the bell tower.
    base=.20
    arch('Deep carved Tudor entry',0,-.56,base,4.32,4.86,.43,trim,glass)
    for width,reach,offset in ((4.32,4.87,-.73),(4.11,4.63,-.63),(3.92,4.47,-.56)):
        molding('Layered beveled portal molding',arch_path(0,base,width,reach),offset,.11,.12,trim)
    # The stone hood terminates in a broad shallow peak, behind its carved figure.
    points=[(-2.43,3.41),(-2.43,5.05),(-1.94,5.09),(0,5.83),(1.94,5.09),(2.43,5.05),(2.43,3.41),
            (1.58,4.21),(0,4.99),(-1.58,4.21)]
    mesh('Shallow peaked entry stone hood',[(x,-.32,z) for x,z in points], [tuple(reversed(range(len(points))))],trim)
    molding('Peaked parapet over the entry',points[1:6],-.56,.14,.23,trim)
    for side in (-1,1):
        pier('Entry hood buttress',side*2.27,-.39,.20,.46,.73,4.97,trim)
        pinnacles(side*2.27,-.4,5.02,.86,trim)
    carved_figure(0,-.84,4.96,1.13,trim)
    for u in (-1.08,-.53,0,.53,1.08):
        box('Pale double door stile',(u,-.50,1.45),(.105,.18,2.5),white)
    for z in (.23,.87,1.51,2.16,2.73):
        box('Pale double door rails',(0,-.49,z),(2.2,.14,.16),white)
    for i in range(4):
        h=(i+1)*.10
        d=2.28-i*.38
        box('Stone entrance stoop',(0,-d/2,h/2),(4.58,d,h),trim)


def bell_tower(stone,trim,glass,lead,white):
    center=(22.545,9.35)
    width,depth=6.54,8.24
    box('Tower ashlar shaft',(*center,13.88),(width,depth,27.76),stone,textured=True)
    for z in (5.88,10.99,17.97,26.53,27.89):
        box('Continuous projecting tower stringcourse',(*center,z),(width+.24,depth+.22,.23),trim)
    for angle,length,offset in ((0,width,-depth/2),(pi,width,-depth/2),(pi/2,depth,-width/2),(-pi/2,depth,-width/2)):
        before=set(bpy.context.collection.objects)
        for side in (-1,1):
            x=side*.93
            arch('Paired tall belfry opening',x,-.25,18.28,1.48,7.5,.135,trim,lead)
            molding('Raised louver drip molding',arch_path(x,18.28,1.62,7.72),-.33,.103,.095,trim)
            for index in range(26):
                z=18.56+index*.252
                span=1.16 if index<24 else .78-(index-24)*.21
                louver=box('Dark angled tower louver',(0,0,0),(span,.15,.084),lead)
                louver.location=(x,-.242,z)
                louver.rotation_euler.x=.16
            box('Heavy projecting belfry sill',(x,-.17,18.35),(1.78,.51,.14),trim)
        for i in range(max(4,round(length/1.1))):
            count=max(4,round(length/1.1))
            x=(i+.5)*length/count-length/2
            box('Castellated tower merlon',(x,-.015,28.17),(.57,.66,1.06),trim)
            arch('Crown blind lancet',x,-.19,26.95,.38,1.42,.064,trim,lead)
        if angle==pi:
            portal(trim,glass,white)
        for x in (-length*.31,length*.31):
            window('Short lower tower sash',x,8.44,1.30,2.31,2,trim,glass,lead)
        bpy.context.view_layer.update()
        matrix=Matrix.Translation(Vector((*center,0)))@Matrix.Rotation(angle,4,'Z')@Matrix.Translation((0,offset,0))
        transform_created(before,matrix)
    for dx in (-width/2+.22,width/2-.22):
        for dy in (-depth/2+.22,depth/2-.22):
            x,y=center[0]+dx,center[1]+dy
            pier('Vertical corner belfry buttress',x,y,17.96,.44,.49,10.6,trim)
            pinnacles(x,y,28.05,PEAK-28.05,trim)
    mesh('Recessed tower roof',[(center[0]+u,center[1]+v,27.84) for u,v in
         ((-3.18,-4),(3.18,-4),(3.18,4),(-3.18,4))],[(0,1,2,3)],lead)


def build(ring):
    stone=patterned_material('Quiet warm gray cast stone',(.58,.546,.47),(.455,.43,.374),8,5,1949)
    granite=patterned_material('Weathered granite base',(.385,.365,.34),(.28,.265,.25),5,5,8532)
    slate=patterned_material('Green slate roof',(.185,.265,.247),(.129,.193,.173),9,9,3401)
    trim=material('Pale dressed stone trim',(.63,.60,.515))
    glass=material('Dark weathered windows',(.10,.132,.148),.27)
    lead=material('Shadowed iron louvers and lead sash',(.043,.057,.060),.78)
    white=material('Pale painted entry door',(.47,.49,.47))
    footprint_walls(ring,stone,granite,trim,glass,lead)
    pitched_main_roof(slate,stone,trim,glass,lead)
    bell_tower(stone,trim,glass,lead,white)


def previews(output,scene,model,rotation):
    scene.render.engine='BLENDER_EEVEE_NEXT'
    scene.world=bpy.data.worlds.new('Gray Seattle sky')
    scene.world.use_nodes=True
    sky=scene.world.node_tree.nodes.get('Background')
    sky.inputs['Color'].default_value=(.36,.46,.60,1)
    sky.inputs['Strength'].default_value=.62
    for direction,intensity in (((.53,-.35,2.20),2.1),((.62,.30,-.5),1.34)):
        bpy.ops.object.light_add(type='SUN',rotation=direction)
        bpy.context.object.data.energy=intensity
        bpy.context.object.data.angle=.19
    bpy.ops.object.camera_add()
    camera=bpy.context.object
    camera.data.type='ORTHO';scene.camera=camera
    scene.render.resolution_x,scene.render.resolution_y=1350,900
    scene.render.resolution_percentage=100;scene.eevee.taa_render_samples=24
    vertices=[model.matrix_world@v.co for v in model.data.vertices]
    for slug,eye in (('red-square',(46,105,34)),('rear-wing',(-45,-84,39))):
        position=rotation@Vector(eye)
        target=rotation@Vector((0,0,12))
        orient=(target-position).to_track_quat('-Z','Y');inv=orient.inverted()
        extents=[inv@point for point in vertices]
        left,right=min(p.x for p in extents),max(p.x for p in extents)
        bottom,top=min(p.y for p in extents),max(p.y for p in extents)
        camera.location=orient@Vector(((left+right)/2,(bottom+top)/2,(inv@position).z))
        camera.rotation_euler=orient.to_euler()
        camera.data.ortho_scale=max(right-left,1.5*(top-bottom))*1.12
        scene.render.filepath=str(output/f'gerberding-hall-{slug}.png')
        bpy.ops.render.render(write_still=True)


def main(output):
    output.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene;scene.unit_settings.system='METRIC'
    center,ring=footprint(OSM_WAY)
    scene['osm_way']=str(OSM_WAY);scene['game_center']=center
    scene['references']=list(REFERENCES)
    scene['scope']='Photo-guided exterior; heights and grade estimated'
    build([Matrix.Rotation(-BEARING,2)@v for v in ring])
    bpy.context.view_layer.update()
    rotation=Matrix.Rotation(BEARING,4,'Z')
    for obj in scene.objects:
        obj.matrix_world=rotation@obj.matrix_world
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(output/'gerberding-hall.blend'),compress=True)
    bpy.context.view_layer.objects.active=bpy.context.selected_objects[0]
    bpy.ops.object.join()
    model=bpy.context.object;model.name='Gerberding Hall'
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(output/'gerberding-hall.glb'),export_format='GLB')
    previews(output,scene,model,rotation)
    print(f'Gerberding game center {center}, peak {PEAK}')


if __name__=='__main__':
    main(Path(sys.argv[sys.argv.index('--')+1]).resolve())
