"""Build UW Communications with the mapped envelope and photographed entries."""

from math import atan2, pi
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from build_denny_hall import mapped_mesh, patterned_material, roof_prism
from build_odegaard_library import box
from build_parrington_hall import beam, transform_new
from build_smith_hall import footprint, material, mesh
from build_suzzallo_facade import arch, arch_path, molding, rosette


OSM_WAY=30896763
BEARING=pi/4
EAVE=16.00
PEAK=23.10
REFERENCES=(
    'https://www.stemperac.com/projects/uw-communications-building-masonry',
    'https://artsci.washington.edu/contact',
    'https://commons.wikimedia.org/wiki/File:Communications_Building,_University_of_Washington.jpg',
)


def glazed_bay(name,x,y,z,w,h,lights,stone,glass,lead):
    box(name+' stone surround',(x,y-.084,z+h/2),(w,.31,h),stone)
    box(name+' glass',(x,y-.262,z+h/2),(w-.23,.065,h-.27),glass)
    for i in range(1,lights):
        u=x+(w-.23)*(i/lights-.5)
        box('Deep mullion',(u,y-.305,z+h/2),(.12,.14,h),stone)
    for i in range(lights):
        u=x+(w-.23)*((i+.5)/lights-.5)
        box('Thin steel glazing bar',(u,y-.312,z+h/2),(.039,.052,h-.26),lead)
    for split in (.19,.37,.55,.73,.88):
        box('Thin horizontal glazing rail',(x,y-.316,z+h*split),(w-.24,.059,.043),lead)
    box('Projecting glazed terra-cotta sill',(x,y-.194,z),(w+.18,.46,.14),stone)


def building_envelope(ring,brick,stone,concrete,glasses,lead):
    if sum(a.cross(b) for a,b in zip(ring,ring[1:]+ring[:1]))<0:
        ring.reverse()
    mesh('Mapped roof and courtyard-facing wing envelope',[(p.x,p.y,EAVE-.10) for p in ring],
         [tuple(range(len(ring)))],lead)
    for a,b in zip(ring,ring[1:]+ring[:1]):
        edge=b-a;length=edge.length;mid=(a+b)/2
        before=set(bpy.context.collection.objects)
        rear_twin=mid.y<-20.5 and length>14
        north_inset=mid.y>5.9 and abs(mid.x)<23.9 and length>10
        if rear_twin:
            lower=-1.12
        else:
            lower=-1.12 if mid.y<-6 else -.25
        for lo,hi,surface in ((lower,.73,concrete),(.73,EAVE,brick)):
            mapped_mesh('Mapped russet brick shell', [(-length/2,0,lo),(length/2,0,lo),
                 (length/2,0,hi),(-length/2,0,hi)],[(0,1,2,3)],surface,tile=(4.24,2.14))
        for z,h in ((.75,.20),(4.76,.13),(9.35,.15),(13.42,.25),(EAVE,.27)):
            box('Pale continuous facing band',(0,-.09,z),(length,.38,h),stone)
        if not rear_twin and length>3.75:
            count=max(1,round(length/4.85));spacing=length/count
            for i in range(count):
                x=(i+.5)*spacing-length/2
                fx=(mid+edge.normalized()*x).x
                for floor,z in enumerate((1.0,5.32,9.68,13.72)):
                    if north_inset and abs(fx-11.27)<3.68 and floor<2:
                        continue
                    window_height=(2.93,3.50,3.55,2.05)[floor]
                    glazed_bay('Recessed mullioned sash',x,0,z,min(spacing*.765,3.53),window_height,
                               3 if spacing>=4.2 else 2,stone,glasses[(i+floor)%len(glasses)],lead)
        if length>=3:
            for i in range(9):
                w=.39 if i%2 else .29
                box('Stepped corner quoin',(length/2-w/2,-.075,1.20+i*1.57),(w,.23,.44),stone)
        transform_new(before,Matrix.Translation(mid.to_3d())@Matrix.Rotation(atan2(edge.y,edge.x),4,'Z'))


def gable_front(x,y,span,bottom,peak,depth,brick,stone,roof):
    points=[(x+u,v,z) for v in (y,y+depth) for u,z in ((-span/2,bottom),(span/2,bottom),(0,peak))]
    mapped_mesh('Terracotta-coped brick gable',points,[(0,1,2)],brick,tile=(4.24,2.14))
    mapped_mesh('Bluish slate cross-gable slopes',points,[(0,2,5,3),(1,4,5,2)],roof,tile=(2.35,1.48))
    for sign in (-1,1):
        for i in range(5):
            t=(i+.5)/5
            u=x+sign*span*.50*(1-t)
            z=bottom+(peak-bottom)*t
            box('Stepped terracotta coping block',(u,y-.055,z),(.50,.32,.235),stone)
        beam('Weatherproof diagonal gable coping',(x+sign*span/2,y-.1,bottom),
             (x,y-.10,peak-.04),.153,.31,stone)


def roofs(brick,stone,roof,lead,glasses):
    # The long classroom ridge connects two transverse book-end wings.
    roof_prism('Main ridge and stepped eaves',-23.02,24.22,-10.82,6.99,EAVE-.07,21.80,4.50,roof)
    roof_prism('Broad east wing roof',-22.23,13.66,23.35,42.01,EAVE-.10,22.30,3.2,roof,north_south=True)
    roof_prism('West transverse wing roof',-9.95,13.98,-33.25,-22.05,EAVE-.10,22.11,3.0,roof,north_south=True)
    roof_prism('West L-shaped return roof',-44.73,-31.97,1.90,13.08,EAVE-.10,20.12,2.1,roof)
    for x,y,span,height,depth,angle in ((31.9,13.57,14.0,22.8,9.5,pi),
                                       (-29.0,13.75,13.2,PEAK,9.2,pi),
                                       (31.55,-22.04,10.1,21.11,6.4,0)):
        before=set(bpy.context.collection.objects)
        gable_front(0,-.06,span,EAVE-.13,height,depth,brick,stone,roof)
        if angle==pi:
            glazed_bay('Gable attic slit',0,-.08,16.86,1.72,2.68,2,stone,glasses[0],lead)
        transform_new(before,Matrix.Translation((x,y,0))@Matrix.Rotation(angle,4,'Z'))
    for x in (-15.8,-5.72,4.4,17.02):
        before=set(bpy.context.collection.objects)
        gable_front(0,-.42,4.77,15.0,18.86,3.4,brick,stone,roof)
        glazed_bay('Tall stepped-gable daylight opening',0,-.42,13.13,2.59,3.30,2,stone,glasses[1],lead)
        transform_new(before,Matrix.Translation((x,6.60,0))@Matrix.Rotation(pi,4,'Z'))
    for x,y,w,d in ((-15,-1.7,2.65,1.57),(34.74,-11.80,2.68,1.40)):
        box('Muted metal roof exhaust housing',(x,y,21.06),(w,d,1.39),lead)
        box('Weatherproof exhaust housing cap',(x,y,21.80),(w+.14,d+.14,.14),stone)


def shield(name,x,y,z,w,h,stone):
    points=[(x-w/2,z+h*.48),(x+w/2,z+h*.48),(x+w*.44,z-h*.11),(x,z-h*.54),(x-w*.44,z-h*.11)]
    mesh(name,[(u,y,v) for u,v in points],[tuple(reversed(range(5)))],stone)


def projected_oriel(x,y,z,width,height,angle,stone,glass,lead):
    before=set(bpy.context.collection.objects)
    profile=[(-width/2,-.02),(-width/2,-.49),(-width*.35,-.94),(width*.35,-.94),
            (width/2,-.49),(width/2,-.02)]
    n=len(profile)
    p=[(u,v,t) for t in (z,z+height) for u,v in profile]
    mapped_mesh('Faceted carved stone oriel',p,[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)] +
                [tuple(range(n,2*n))],stone)
    for level in (.07,.56):
        glazed_bay('Oriel recessed center light',0,-.94,z+height*level,width*.68,height*.35,3,stone,glass,lead)
    for sign in (-1,1):
        wing=set(bpy.context.collection.objects)
        for level in (.07,.56):
            glazed_bay('Oriel narrow angled return',0,0,z+height*level,.74,height*.35,1,stone,glass,lead)
        transform_new(wing,Matrix.Translation((sign*width*.426,-.715,0))@
                      Matrix.Rotation(sign*.92,4,'Z'))
    for u in (-.30,0,.30):
        xx=width*u
        zz=z+height*.49
        molding('Oriel diamond relief',[(xx-.46,zz),(xx,zz+.32),(xx+.46,zz),(xx,zz-.32),(xx-.46,zz)],
                -.979,.095,.105,stone)
        rosette(xx,-1.01,zz,.175,.065,stone)
    transform_new(before,Matrix.Translation((x,y,0))@Matrix.Rotation(angle,4,'Z'))


def entrance_wordmark(stone):
    data=bpy.data.curves.new('Entrance lettering','FONT')
    data.body='Communications';data.align_x='CENTER';data.align_y='CENTER'
    data.size=.41;data.extrude=.018;data.bevel_depth=.008;data.resolution_u=4
    obj=bpy.data.objects.new('Raised portal inscription',data)
    bpy.context.collection.objects.link(obj);data.materials.append(stone)
    obj.location=(0,-1.32,5.26);obj.rotation_euler.x=pi/2
    bpy.context.view_layer.objects.active=obj;obj.select_set(True)
    bpy.ops.object.convert(target='MESH');bpy.context.object.select_set(False)


def north_portal(brick,stone,glass,lead,light):
    before=set(bpy.context.collection.objects)
    # Layer the arched reveal in front of the actual recessed door grid.
    arch('Deep pointed doorway lining',0,-1.47,.96,4.11,3.89,.28,stone,lead)
    for width,height,y in ((4.67,4.22,-1.39),(4.47,4.08,-1.43),(4.25,3.94,-1.46)):
        molding('Carved terra-cotta arch molding',arch_path(0,.96,width,height),y,.135,.19,stone)
    for sign in (-1,1):
        box('Substantial entrance pier',(sign*2.45,-.78,3.12),(.78,1.52,4.94),stone,textured=True)
        box('Stone buttress plinth',(sign*2.45,-.83,1.24),(.97,1.67,.41),stone)
        box('Portal cornice on pier',(sign*2.45,-.89,4.91),(.96,1.78,.22),stone)
        beam('Stone shoulder of pier hood',(sign*2.86,-1.28,5.51),(sign*2.46,-1.27,5.98),.175,.27,stone)
        beam('Stone shoulder of pier hood',(sign*2.04,-1.28,5.51),(sign*2.46,-1.27,5.98),.175,.27,stone)
        shield('Cast escutcheon on portal pier',sign*2.45,-1.56,3.91,.39,.45,stone)
        box('Brick porch cheek',(sign*2.59,-2.69,.54),(.52,2.69,1.08),brick,textured=True)
        box('Stone porch cheek coping',(sign*2.59,-2.69,1.12),(.66,2.74,.16),stone)
    box('Raised carved inscription panel',(0,-1.19,5.23),(4.33,.24,.59),stone)
    box('Portal frieze and cap',(0,-1.06,5.62),(4.81,.42,.20),stone)
    for index in range(5):
        shield('Small decorative frieze escutcheon',(index-2)*.71,-1.40,4.79,.42,.38,stone)
    entrance_wordmark(stone)
    glazed_bay('Main entrance double-glazed door',0,-1.28,1.02,2.86,2.53,2,stone,glass,lead)
    for i in range(6):
        depth=3.08-.39*i
        rise=(i+1)*.161
        box('Shallow broad stair tread',(0,-1.39-depth/2,rise/2),(5.52,depth,rise),stone)
    for x in (-1.72,1.72):
        for row in range(3):
            box('Entrance black steel rail post',(x,-4.26+row*1.27,.56+row*.317),(.073,.073,1.02),lead)
        beam('Entrance black steel handrail',(x,-4.27,1.08),(x,-1.73,1.71),.073,.073,lead)
    box('Warm vestibule lantern glazing',(0,-1.61,3.37),(.21,.23,.36),light)
    for x in (-.112,.112):
        box('Lantern black iron frame',(x,-1.62,3.38),(.046,.27,.43),lead)
    box('Lantern peaked hat',(0,-1.61,3.64),(.31,.33,.10),lead)
    transform_new(before,Matrix.Translation((11.27,6.53,0))@Matrix.Rotation(pi,4,'Z'))


def stevens_way_end(brick,stone,glass,lead,light):
    x=31.55;y=-22.02
    # Photo georeferenced from Stevens Way. The stepped upper windows sit above two arches.
    box('Projecting Stevens Way brick entry bay',(x,y-.075,8.25),(7.95,.29,16.51),brick,textured=True)
    for offset in (-1.99,1.99):
        for z in (5.02,9.38,13.55):
            glazed_bay('Street end paired stone window',x+offset,y-.23,z,3.03,3.17,2,stone,glass,lead)
        arch('Stevens Way access arch',x+offset,y-.65,-.03,3.49,3.91,.25,stone,lead)
        glazed_bay('Stevens Way individual glazed entry',x+offset,y-.56,.041,2.84,2.93,2,stone,glass,lead)
        box('Stone hood with beveled shoulder',(x+offset,y-.44,4.21),(3.33,.58,.41),stone)
    for offset in (-4.02,0,4.02):
        box('Thin tall Stevens Way end buttress',(x+offset,y-.48,2.21),(.46,.74,4.23),stone)
        box('Small pale stone buttress cap',(x+offset,y-.50,4.46),(.61,.82,.31),stone)
    for offset in (-3.91,3.91):
        box('Small warm street lantern',(x+offset,y-.93,2.85),(.19,.21,.34),light)
    box('Stevens Way connected entry step',(x,y-.90,.10),(8.9,1.6,.20),stone)


def build(ring):
    brick=patterned_material('Mottled russet-and-brown 1951 brick',(.49,.339,.267),(.369,.306,.272),25,15,1951)
    stone=patterned_material('Restored limestone and warm terracotta',(.62,.592,.548),(.50,.485,.45),7,5,2094)
    concrete=material('Quiet grey foundation',(0.43,0.435,.412))
    roof=patterned_material('Green-grey slate tiles',(.22,.295,.283),(.155,.215,.207),11,10,2243)
    lead=material('Dull bronze-gray steel and weathered glazing trim',(.066,.073,.064),.56)
    light=material('Warm lantern glass',(.82,.64,.30),.37)
    glasses=[material(f'Leaded glass tone {i}',tone,.24) for i,tone in enumerate((
        (.083,.127,.143),(.126,.170,.177),(.154,.191,.200)))]
    building_envelope(ring,brick,stone,concrete,glasses,lead)
    roofs(brick,stone,roof,lead,glasses)
    projected_oriel(11.22,6.72,5.41,5.30,10.38,pi,stone,glasses[1],lead)
    projected_oriel(31.86,13.68,5.03,6.68,11.03,pi,stone,glasses[2],lead)
    north_portal(brick,stone,glasses[0],lead,light)
    stevens_way_end(brick,stone,glasses[0],lead,light)


def previews(output,scene,model,rotation):
    scene.render.engine='BLENDER_EEVEE_NEXT'
    scene.world=bpy.data.worlds.new('Seattle daylight');scene.world.use_nodes=True
    bg=scene.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value=(.39,.46,.59,1);bg.inputs['Strength'].default_value=.66
    for direction,power in (((.44,-.37,2.54),2.35),((.56,.34,-.18),1.17)):
        bpy.ops.object.light_add(type='SUN',rotation=direction)
        bpy.context.object.data.energy=power;bpy.context.object.data.angle=.24
    bpy.ops.object.camera_add();camera=bpy.context.object;camera.data.type='ORTHO';scene.camera=camera
    scene.render.resolution_x,scene.render.resolution_y=1425,900
    scene.render.resolution_percentage=100;scene.eevee.taa_render_samples=23
    vertices=[model.matrix_world@v.co for v in model.data.vertices]
    for slug,eye in (('entrance-court',(48,116,29)),('stevens-way',(55,-100,31))):
        position=rotation@Vector(eye)
        orient=(rotation@Vector((0,0,9))-position).to_track_quat('-Z','Y');inv=orient.inverted()
        projected=[inv@v for v in vertices]
        left,right=min(p.x for p in projected),max(p.x for p in projected)
        bottom,top=min(p.y for p in projected),max(p.y for p in projected)
        camera.location=orient@Vector(((left+right)/2,(bottom+top)/2,(inv@position).z))
        camera.rotation_euler=orient.to_euler();camera.data.ortho_scale=1.085*max(right-left,(top-bottom)*1425/900)
        scene.render.filepath=str(output/f'communications-building-{slug}.png')
        bpy.ops.render.render(write_still=True)


def main(output):
    output.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene;scene.unit_settings.system='METRIC'
    center,ring=footprint(OSM_WAY)
    scene['osm_way']=str(OSM_WAY);scene['game_center']=center;scene['references']=list(REFERENCES)
    scene['scope']='Photo-guided exterior; grade and roof heights are estimated'
    build([Matrix.Rotation(-BEARING,2)@p for p in ring])
    bpy.context.view_layer.update()
    rotation=Matrix.Rotation(BEARING,4,'Z')
    for obj in scene.objects:
        obj.matrix_world=rotation@obj.matrix_world
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(output/'communications-building.blend'),compress=True)
    bpy.context.view_layer.objects.active=bpy.context.selected_objects[0]
    bpy.ops.object.join();model=bpy.context.object;model.name='Communications Building'
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(output/'communications-building.glb'),export_format='GLB')
    previews(output,scene,model,rotation)
    print(f'Communications Building at {center}, nominal peak {PEAK} m')


if __name__=='__main__':
    main(Path(sys.argv[sys.argv.index('--')+1]).resolve())
