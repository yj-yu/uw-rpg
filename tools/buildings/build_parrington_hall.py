"""Build the mapped and photo-guided exterior of UW's Parrington Hall."""

from math import atan2, cos, pi, sin
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from build_denny_hall import frustum, mapped_mesh, patterned_material, roof_prism, round_arch
from build_odegaard_library import box
from build_smith_hall import footprint, material, mesh


OSM_WAY=30922695
BEARING=pi/4
EAVE=15.22
WING_EAVE=14.02
PEAK=23.5
PORTAL_X=-1.34
FRONT=-15.70
REFERENCES=(
    'https://www.hermanson.com/projects/university-of-washington-parrington-hall-renovation/',
    'https://sah-archipedia.org/buildings/WA-01-033-0085-05',
    'https://commons.wikimedia.org/wiki/File:Univ_of_Wash_Parrington_Hall_03.jpg',
    'https://commons.wikimedia.org/wiki/File:Univ_of_Wash_Parrington_Hall_04.jpg',
    'https://www.washington.edu/admin/ada/parring.htm',
)


def transform_new(before, transform):
    bpy.context.view_layer.update()
    for obj in set(bpy.context.collection.objects)-before:
        obj.matrix_world=transform@obj.matrix_world


def beam(name,a,b,width,depth,surface):
    origin,tip=Vector(a),Vector(b)
    direction=tip-origin
    obj=box(name,(0,0,0),(width,depth,direction.length),surface)
    obj.matrix_world=Matrix.Translation((origin+tip)/2)@direction.to_track_quat('Z','Y').to_matrix().to_4x4()


def sash(x,y,z,w,h,style,frame,glass,trim):
    if style=='round':
        round_arch('Romanesque recessed sash',x,y-.28,z,w,h,.132,frame,glass)
        spring=z+h-w/2
        for angle in (pi/4,pi/2,3*pi/4):
            end=(x+cos(angle)*(w/2-.15),y-.212,spring+sin(angle)*(w/2-.15))
            beam('Fanlight radial spoke',(x,y-.212,spring),end,.057,.043,frame)
        box('Fanlight tangent rail',(x,y-.212,spring),(w-.21,.065,.071),frame)
    else:
        box('Dark-painted rectangular casing',(x,y-.105,z+h/2),(w,.24,h),frame)
        box('Recessed double-hung glazing',(x,y-.235,z+h/2),(w-.185,.045,h-.20),glass)
    box('Double-hung meeting rail',(x,y-.263,z+h*.44),(w-.22,.085,.061),frame)
    box('Short sandstone window sill',(x,y-.163,z+.015),(w+.15,.41,.14),trim)


def building_shell(ring, brick, roughstone, stone, glass, frame, cornice):
    if sum(a.cross(b) for a,b in zip(ring,ring[1:]+ring[:1]))<0:
        ring.reverse()
    mesh('Mapped T-plan roof deck',[(*p,WING_EAVE-.04) for p in ring],[tuple(range(len(ring)))],cornice)
    for a,b in zip(ring,ring[1:]+ring[:1]):
        direction=b-a
        width=direction.length
        midpoint=(a+b)/2
        curved=abs(midpoint.x)>19.6 and midpoint.y<4.2
        wing=midpoint.y<4 and (midpoint.x>12.1 or midpoint.x<-15.3)
        lower=-.72 if midpoint.y>4 else -.22
        upper=WING_EAVE if wing else EAVE
        front_center=midpoint.y<-15.1 and width>8
        rear_end=midpoint.y>27.8
        before=set(bpy.context.collection.objects)
        for bottom,top,surface in ((lower,.85,roughstone),(.85,upper,brick)):
            mapped_mesh('Mapped red masonry perimeter',[(-width/2,0,bottom),(width/2,0,bottom),
                (width/2,0,top),(-width/2,0,top)],[(0,1,2,3)],surface,tile=(3.85,2.23))
        for z,t in ((.9,.17),(5.28,.21),(9.42,.12)):
            box('Tenino sandstone horizontal course',(0,-.045,z),(width,.20,t),stone)
        box('Deep overhanging timber eave',(0,-.17,upper-.16),(width,.62,.25),cornice)
        if rear_end:
            for world_x in (-6.44,-1.02,4.48):
                if not min(a.x,b.x)<=world_x<max(a.x,b.x):
                    continue
                local_x=(world_x-midpoint.x)/direction.normalized().x
                sash(local_x,0,1.55,1.92,2.65,'round',frame,glass,stone)
                sash(local_x,0,5.68,1.92,3.20,'round',frame,glass,stone)
                sash(local_x,0,10.15,1.74,2.71,'square',frame,glass,stone)
        if width>2.7 and not front_center and not rear_end:
            count=max(1,round(width/3.15))
            gap=width/count
            for index in range(count):
                x=(index+.5)*gap-width/2
                w=min(2.05,gap*.71)
                if curved and midpoint.y<-8.5:
                    box('Shallow blind brick panel on bowed ground floor',(x,-.085,2.70),(w,.19,2.73),brick,textured=True)
                else:
                    sash(x,0,1.60,w,2.46,'square',frame,glass,stone)
                sash(x,0,5.66,w,3.25,'round',frame,glass,stone)
                sash(x,0,10.13,w,2.51 if wing else 2.75,'square',frame,glass,stone)
                if midpoint.y>18:
                    sash(x,0,.05,w*.71,1.10,'square',frame,glass,stone)
            if not curved:
                brackets=max(1,round(width/.78))
                for index in range(brackets):
                    x=(index+.5)*width/brackets-width/2
                    box('Dark timber eave corbel',(x,-.15,upper-.34),(.129,.47,.23),cornice)
        movement=Matrix.Translation(midpoint.to_3d())@Matrix.Rotation(atan2(direction.y,direction.x),4,'Z')
        transform_new(before,movement)


def front_elevation(brick, stone, slate, metal, frame, glass, oak):
    before=set(bpy.context.collection.objects)
    x=PORTAL_X
    round_arch('Broad Romanesque principal portal',x,-.61,1.41,3.91,4.26,.35,brick,glass)
    box('Dark wood and glazing double doors',(x,-.54,2.59),(2.55,.29,2.39),frame)
    for sign in (-1,1):
        box('Glazed door panel',(x+sign*.62,-.702,2.68),(1.02,.06,1.82),glass)
        box('Door pull and latch',(x+sign*.11,-.754,2.70),(.064,.09,.49),metal)
        sash(x+sign*4.02,0,1.97,2.06,2.90,'round',frame,glass,stone)
        for offset in (7.3,10.2):
            sash(x+sign*offset,0,1.52,1.96,2.94,'square',frame,glass,stone)
        box('Low brick entrance stair cheek',(x+sign*6.80,-2.14,.59),(.59,4.31,1.18),brick,textured=True)
        beam('Sloping sandstone cheek coping',(x+sign*6.80,-4.25,.69),
            (x+sign*6.80,-.12,1.62),.64,.17,stone)
    for angle in (pi/5,2*pi/5,3*pi/5,4*pi/5):
        beam('Broad entrance transom radial came',(x,-.45,3.84),
             (x+1.55*cos(angle),-.45,3.84+1.55*sin(angle)),.071,.05,frame)
    for index in range(9):
        top=(index+1)*.158
        depth=4.34-index*.39
        box('Broad exterior stone stair tread',(x,-depth/2,top/2),(13.23,depth,top),stone)
    for rail in (-4.03,4.03):
        for index in range(3):
            t=index/2
            box('Dark stair handrail post',(x+rail,-4+t*3.76,.56+t*1.24),(.073,.073,.87),frame)
        beam('Dark stair rail',(x+rail,-4,.99),(x+rail,-.24,2.24),.075,.075,frame)
    box('Carved sandstone name panel',(x,-.13,5.54),(4.03,.25,.39),stone)
    for index,position in enumerate((-12.15,-9.72,-7.58,-5.01,-3.56,-1.18,0.0,1.25,3.84,5.28,7.48,9.76,12.12)):
        sx=x+position*.91
        sash(sx,-.024,6.09,1.02 if abs(position)<6 else 1.24,3.0,'round',frame,glass,stone)
        sash(sx,-.024,10.61,1.04 if abs(position)<6 else 1.25,2.76,'square',frame,glass,stone)
    # Tall central gable reaches over the lower hipped roof.
    vertices=[(x-6.86,-.46,EAVE-.18),(x+6.86,-.46,EAVE-.18),(x,-.46,PEAK),
              (x-6.86,9.19,EAVE-.18),(x+6.86,9.19,EAVE-.18),(x,9.19,PEAK)]
    mapped_mesh('Prominent triangular brick front gable',vertices,[(0,1,2)],brick,tile=(3.85,2.23))
    mapped_mesh('Slates on the entrance cross-gable',vertices,[(0,2,5,3),(1,4,5,2)],slate,tile=(2.07,1.60))
    for side in (-1,1):
        beam('Dark raking gable fascia',(x+side*6.89,-.57,EAVE-.19),(x,-.57,PEAK-.02),.155,.38,metal)
    for z in (16.54,19.31,20.55,21.78):
        w=13.72*(PEAK-z)/(PEAK-EAVE+.18)
        box('Narrow sandstone band across front gable',(x,-.48,z),(w,.19,.12),stone)
    for dx in (-2.34,-.78,.78,2.34):
        sash(x+dx,-.48,17.12,1.00,2.36,'round',frame,glass,stone)
    round_arch('Blind niche at gable peak',x,-.565,20.04,.62,1.36,.075,brick,oak)
    transform_new(before,Matrix.Translation((0,FRONT-.09,0)))


def roofs(stone,slate,metal,frame,glass):
    roof_prism('Main slate hip',-22.15,18.90,-15.51,3.02,EAVE-.15,21.44,7.50,slate)
    roof_prism('Rear stem slate hip',1.1,29.07,-10.74,8.27,EAVE-.15,19.86,7.2,slate,north_south=True)
    for x,y,rx,ry in ((-21.95,-5.30,7.74,8.72),(18.42,-5.32,8.21,8.13)):
        frustum('Shallow rounded slate roof',x,y,[(WING_EAVE,rx,ry),(14.50,rx*.97,ry*.97),
            (16.58,rx*.23,ry*.23),(16.73,.68,.68)],slate,32)
        frustum('Low zinc roof ventilator',x,y,[(16.71,.74,.74),(17.23,.74,.74),(17.28,.80,.80),
            (17.54,.65,.65),(17.66,.51,.51)],metal,20)
        for i in range(10):
            angle=2*pi*i/10
            box('Ventilator dark opening',(x+.73*cos(angle),y+.73*sin(angle),17.03),(.112,.112,.218),frame)
    for x in (-10.30,8.31):
        y=-12.72
        points=[(x+dx,v,z) for v in (y,y+3.78) for dx,z in ((-1.71,16.27),(1.71,16.27),
            (1.71,19.59),(0,21.02),(-1.71,19.59))]
        mapped_mesh('Standing-seam metal dormer',points,[(0,1,2,3,4),(4,3,8,9),(2,7,8,3),
            (1,6,7,2),(0,4,9,5)],metal,tile=(2.01,1.70))
        for dx in (-.68,.68):
            sash(x+dx,y-.026,16.94,1.34,2.22,'square',frame,glass,stone)
        for dx in (-1.15,-.57,0,.57,1.15):
            peak=20.96-abs(dx)*.83
            box('Raised dormer zinc standing seam',(x+dx,y-.065,(peak+19.62)/2),(.043,.059,peak-19.62),stone)
    box('Rear ridge vent stack',(-5.83,-.83,20.67),(1.88,1.27,3.26),metal)
    for i in range(5):
        box('Rear vent louver',(-5.83,-1.48,21.86+i*.08),(1.52,.06,.029),frame)


def side_access(brick,stone,glass,frame):
    before=set(bpy.context.collection.objects)
    round_arch('Accessible secondary side doorway',0,-.31,.12,2.14,3.36,.20,brick,glass)
    box('Paved landing at secondary doorway',(0,-.81,.18),(2.30,1.65,.30),stone)
    corners=[(-.91,-1.59,.29),(.91,-1.59,.29),(.91,-4.85,-.09),(-.91,-4.85,-.09)]
    vertices=corners+[(x,y,z-.18) for x,y,z in corners]
    mesh('Sloped wall-side approach',vertices,[(3,2,1,0),(4,5,6,7),(0,1,5,4),
        (1,2,6,5),(2,3,7,6),(3,0,4,7)],stone)
    for side in (-1,1):
        for station in range(3):
            box('Secondary approach handrail post',(side*.82,-1.43-station*1.62,.68-station*.18),
                (.052,.052,1.02),frame)
        beam('Continuous approach handrail',(side*.82,-1.43,1.16),(side*.82,-4.67,.79),.055,.055,frame)
    transform_new(before,Matrix.Translation((-9.98,12.1,0))@Matrix.Rotation(-pi/2,4,'Z'))


def build(ring):
    brick=patterned_material('Deep russet reddish Roman brick',(.55,.282,.190),(.407,.290,.242),27,15,1902)
    roughstone=patterned_material('Dark sandstone plinth',(.394,.345,.285),(.312,.276,.237),9,7,135)
    stone=material('Weathered warm Tenino sandstone',(.53,.471,.383))
    slate=patterned_material('Aged gray hips and shingles',(.13,.147,.145),(.091,.106,.106),11,10,823)
    zinc=material('Pale standing-seam zinc roof metal',(.41,.455,.465),.55)
    frame=material('Heavy black window frames and hardware',(.047,.044,.036),.54)
    glass=material('Reflective dark blue-gray panes',(.099,.135,.165),.24)
    oak=material('Old dark entrance timber',(.107,.061,.039))
    building_shell(ring,brick,roughstone,stone,glass,frame,frame)
    front_elevation(brick,stone,slate,zinc,frame,glass,oak)
    roofs(stone,slate,zinc,frame,glass)
    side_access(brick,stone,glass,frame)


def previews(output, scene, model, rotation):
    scene.render.engine='BLENDER_EEVEE_NEXT'
    scene.world=bpy.data.worlds.new('Seattle soft daylight');scene.world.use_nodes=True
    bg=scene.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value=(.40,.49,.61,1);bg.inputs['Strength'].default_value=.62
    for direction,power in (((.49,-.36,.25),2.50),((.63,.31,2.42),1.10)):
        bpy.ops.object.light_add(type='SUN',rotation=direction)
        bpy.context.object.data.energy=power;bpy.context.object.data.angle=.23
    bpy.ops.object.camera_add()
    camera=bpy.context.object;camera.data.type='ORTHO';scene.camera=camera
    scene.render.resolution_x,scene.render.resolution_y=1350,900
    scene.render.resolution_percentage=100;scene.eevee.taa_render_samples=24
    vertices=[model.matrix_world@v.co for v in model.data.vertices]
    for slug,eye in (('memorial-way',(35,-100,25)),('rear-and-wing',(-60,74,38))):
        position=rotation@Vector(eye)
        direction=rotation@Vector((0,0,9))-position
        orient=direction.to_track_quat('-Z','Y');inv=orient.inverted()
        projected=[inv@v for v in vertices]
        left,right=min(p.x for p in projected),max(p.x for p in projected)
        bottom,top=min(p.y for p in projected),max(p.y for p in projected)
        camera.location=orient@Vector(((left+right)/2,(bottom+top)/2,(inv@position).z))
        camera.rotation_euler=orient.to_euler();camera.data.ortho_scale=1.12*max(right-left,(top-bottom)*1.5)
        scene.render.filepath=str(output/f'parrington-hall-{slug}.png')
        bpy.ops.render.render(write_still=True)


def main(output):
    output.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene;scene.unit_settings.system='METRIC'
    center,ring=footprint(OSM_WAY)
    scene['osm_way']=str(OSM_WAY);scene['game_center']=center
    scene['references']=list(REFERENCES)
    scene['scope']='Photo-guided exterior; roof and geometry estimates'
    build([Matrix.Rotation(-BEARING,2)@v for v in ring])
    bpy.context.view_layer.update()
    rotation=Matrix.Rotation(BEARING,4,'Z')
    for obj in scene.objects:
        obj.matrix_world=rotation@obj.matrix_world
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(output/'parrington-hall.blend'),compress=True)
    bpy.context.view_layer.objects.active=bpy.context.selected_objects[0]
    bpy.ops.object.join();model=bpy.context.object;model.name='Parrington Hall'
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(output/'parrington-hall.glb'),export_format='GLB')
    previews(output,scene,model,rotation)
    print(f'Parrington Hall at {center}, peak {PEAK}m')


if __name__=='__main__':
    main(Path(sys.argv[sys.argv.index('--')+1]).resolve())
