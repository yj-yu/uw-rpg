"""Build PACCAR Hall's brick wings, glazed atrium, and timber canopy in Blender."""

from math import atan2,pi
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from build_allen_library import block, clip, counterclockwise, frame, prism, render
from build_denny_hall import patterned_material
from build_odegaard_library import box
from build_smith_hall import footprint, material


OSM_ID=135677815
TOP=23.64
REFERENCES=(
    'https://lmnarchitects.com/project/paccar-hall-foster-school-of-business-university-of-washington',
    'https://commons.wikimedia.org/wiki/Category:Paccar_Hall,_University_of_Washington',
    'https://facilities.uw.edu/files/media/2019-10-28-uw-architectural-commission-foster-school-of-business.pdf#page=28',
)


def backdrop(name,base,roughness):
    mat=material(name,base,roughness)
    mat.diffuse_color=(*base,1)
    return mat


def glass_material(name,color,alpha=1):
    glass=backdrop(name,color,.17)
    bsdf=glass.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Metallic'].default_value=.28
    bsdf.inputs['Alpha'].default_value=alpha
    if alpha<1:
        glass.diffuse_color=(*color,alpha)
        glass.surface_render_method='DITHERED'
    return glass


def glazing(a,b,z0,z1,width,levels,panes,metal,dark):
    xyz,_,_=frame(a,b)
    length=(b-a).length
    horizontal=max(1,round(length/width))
    dx=length/horizontal
    dz=(z1-z0)/levels
    for row in range(levels):
        z=z0+(row+.5)*dz
        for col in range(horizontal):
            pane=panes[(row*7+col*11+col//3)%len(panes)]
            block('Glazing panel',xyz,(col+.5)*dx,.063,z,dx-.045,.095,dz-.058,pane)
        block('Horizontal glazing support',xyz,length*.5,.168,z0+row*dz,length,.175,.115,metal)
        if levels>=6 and row%3==1:
            block('Dark solid glass spandrel',xyz,length*.5,.153,z,length,.14,dz*.51,dark)
    block('Glazing head',xyz,length*.5,.168,z1,length,.175,.115,metal)
    for col in range(horizontal+1):
        block('Aluminum vertical mullions',xyz,col*dx,.16,(z0+z1)/2,.095,.17,z1-z0,metal)


def brick_wings(outline,brick,stone,glass,steel,shade):
    for low,high,roof in ((-32,-6.7,18.90),(4.0,17,22.09)):
        region=clip(clip(outline,lambda p:p.y,low,1),lambda p:p.y,high,-1)
        prism('Brick wing on mapped walls',region,-4.0,roof,brick)
        prism('Raised wing roof line',region,roof-.04,roof+.16,shade)
        facing=counterclockwise(region)
        for a,b in zip(facing,facing[1:]+facing[:1]):
            xform,_,_=frame(a,b)
            length=(b-a).length
            if length<2.4:
                continue
            if abs(a.y-b.y)<.08 and (abs(a.y-low)<.08 or abs(a.y-high)<.08):
                continue
            block('Low concrete foundation band',xform,length*.5,.048,.08,length,.16,.36,stone)
            block('Steel parapet coping',xform,length*.5,.082,roof+.15,length,.24,.16,steel)
            if length<5:
                block('Recessed service window',xform,length*.5,.058,8.9,length*.39,.09,3.45,glass[1])
                continue
            bays=max(1,round(length/6.85))
            spacing=length/bays
            for i in range(bays):
                u=(i+.5)*spacing
                for level,z in enumerate((2.78,6.30,9.80,13.36,16.92,20.0)):
                    if z+1.24>roof or i==0 and level==0 and length<15:
                        continue
                    offset=(.20 if level%2 else -.16)
                    width=min(spacing-.83,3.65) if length>=8 else length*.56
                    block('Shadowed ribbon window reveal',xform,u+offset,.051,z,width+.14,.097,2.30,shade)
                    block('Blue-gray inset strip window',xform,u+offset,.11,z,width,.12,2.16,glass[(i+level)%len(glass)])
                    for t in (-.24,.19):
                        block('Window mullion',xform,u+offset+width*t,.20,z,.069,.098,2.21,steel)
                    block('Rolled window sill',xform,u+offset,.21,z-1.115,width+.14,.27,.105,steel)


def canopy(x0,x1,y0,y1,z,steel,cedar,glass):
    span=x1-x0
    width=y1-y0
    box('Timber canopy soffit',(x0+span*.5,y0+width*.5,z-.14),(span,width-.16,.22),cedar)
    box('Canopy cap',(x0+span*.5,y0+width*.5,z+.018),(span+.08,width,.16),steel)
    for step in range(1,18):
        y=y0+width*step/18
        box('Timber soffit reveal',(x0+span*.5,y,z-.264),(span,.031,.025),steel)
    y=y0-.70
    box('Glazed canopy cantilever edge',(x0+span*.5,y,z-.04),(span,1.5,.08),glass)
    for i in range(12):
        x=x0+i*span/11
        box('Exposed canopy outrigger',(x,y,z-.20),(.115,1.78,.16),steel)
    for side in (y0-1.46,y0-.07,y1+.02):
        box('Steel canopy perimeter channel',(x0+span*.5,side,z-.02),(span+.25,.16,.25),steel)


def entrance(x,front,brick,stone,glass,steel,wood,dark):
    y=-.75
    grade=.85 if front>0 else 4.58
    face=[Vector((x,y-5.21)),Vector((x,y+5.21))]
    if front<0:
        face.reverse()
    xyz,_,_=frame(*face)
    glazing(*face,grade+.19,17.52,1.35,11 if front>0 else 8,glass,steel,dark)
    glazing(*face,17.52,23.08,1.74,3,glass,steel,dark)
    for i in range(3):
        u=(i-1)*2.20+5.21
        block('Recessed main door airlock',xyz,u,.244,grade+1.60,1.98,.26,2.94,glass[1])
        for offset in (-.98,0,.98):
            block('Brushed steel door frame',xyz,u+offset,.408,grade+1.62,.072,.17,2.98,steel)
        block('Entry door rail',xyz,u,.418,grade+1.12,1.98,.071,.091,steel)
    block('Continuous canopy across entry',xyz,5.21,1.0,grade+4.66,10.60,2.27,.27,steel)
    block('Entrance canopy soffit',xyz,5.21,1.05,grade+4.49,10.54,2.22,.11,wood)
    bpy.ops.object.text_add(location=(x+front*2.151,y,grade+4.612),rotation=(pi/2,0,front*pi/2))
    letters=bpy.context.object
    letters.data.body='PACCAR HALL'
    letters.data.align_x='CENTER'
    letters.data.size=.25
    letters.data.resolution_u=4
    bpy.ops.object.convert(target='MESH')
    bpy.context.object.data.materials.append(stone)
    for u in (0.65,9.78):
        block('Steel canopy column',xyz,u,1.91,grade+2.15,.19,.20,4.35,steel)
    block('Concrete landing',xyz,5.12,1.26,grade-.065,10.8,2.63,.16,stone)
    if front>0:
        for i in range(8):
            depth=.33*(i+1)
            block('Wide courtyard stair',xyz,5.10,2.26+depth*.5,grade-.208-i*.146,
                  10.54,depth+.42,.157,stone)
        for u in (2.28,5.13,8.10):
            for at in (2.1,3.37,4.95):
                block('Courtyard stair rail post',xyz,u,at,grade+.89-(at-2.1)*.39,.054,.054,.96,steel)
            rail=block('Sloped stainless handrail',xyz,u,3.48,grade+1.33,.075,3.02,.078,steel)
            # Rails are oriented along the axial stair run.
            for vertex in rail.data.vertices:
                vertex.co.z-=(vertex.co.x-x-front*3.48)*front*.33
    else:
        block('Accessible Memorial Way landing',xyz,5.20,2.61,grade-.08,9.18,4.41,.20,stone)
    for u in (0,10.42):
        block('Brick atrium jamb',xyz,u,-.30,9.10,.84,.58,18.8,brick,True)


def build(outline):
    brick=patterned_material('PACCAR warm terracotta running bond',(.49,.237,.119),(.47,.365,.277),29,15,761)
    brick.diffuse_color=(.57,.29,.16,1)
    stone=backdrop('Cast concrete plinth',(.46,.455,.425),.85)
    dark=backdrop('Dark steel and opaque shadowboxes',(.073,.084,.088),.6)
    steel=backdrop('Dark anodized aluminum',(.115,.133,.146),.52)
    wood=patterned_material('Honey-toned timber soffit',(.53,.306,.118),(.38,.211,.091),24,1,416)
    wood.diffuse_color=(.56,.33,.14,1)
    facade=[glass_material('Cool façade light',(.17,.30,.37)),glass_material('Cool façade mid',(.10,.20,.25)),
            glass_material('Cool façade reflective',(.123,.238,.315)),glass_material('Muted glass panel',(.080,.152,.190))]
    atrium=[glass_material('Lightly smoked atrium glass',(.125,.29,.35),.36),glass_material('Cool atrium glass',(.163,.310,.345),.52)]
    brick_wings(outline,brick,stone,facade,steel,dark)

    box('Recessed atrium floor',(-5.5,-1.28,-.12),(89.7,10.8,.23),stone)
    for z in (4.45,8.39,12.18,16.02):
        for y in (-5.7,3.37):
            box('Atrium internal circulation bridge',(-5.5,y,z),(87.1,1.1,.27),dark)
            box('Warm lit interior fascia',(-5.5,y+(1 if y<0 else -1)*.54,z+.12),(87.1,.072,.27),wood)
    for x in (-42,-32,-21,-10,1,12,23,33):
        for y in (-6.14,3.63):
            box('Exposed steel atrium column',(x,y,8.9),(.22,.24,17.8),steel)
    entrance(40.07,1,brick,stone,atrium,steel,wood,dark)
    entrance(-51.45,-1,brick,stone,atrium,steel,wood,dark)

    box('Courtyard cantilever brick pier',(41.08,-2.56,11.50),(1.40,1.46,23.37),brick,True)
    box('Memorial Way canopy brick pier',(-52.54,1.51,11.48),(1.09,1.44,23.09),brick,True)
    canopy(22.6,44.0,-2.60,3.88,TOP-.12,steel,wood,facade[0])
    canopy(-54.0,-32.7,-2.65,3.88,TOP-.26,steel,wood,facade[0])
    box('Continuous atrium center roof',(-4.95,-1.30,21.13),(59.4,10.9,.56),dark)
    for x in (-33.0,23.2):
        box('Atrium canopy bearing beam',(x,.37,22.16),(.37,7.1,2.15),steel)
    for x,w,y0,y1,z0,z1 in ((33.69,14.05,3.95,10.035,10.27,21.95),
                            (-44.65,15.0,-12.87,-6.6,10.2,21.81)):
        x0,x1=x-w*.5,x+w*.5
        box('Upper cantilever underside',(x,(y0+y1)/2,z0-.52),(w+.07,y1-y0+.14,1.02),stone)
        box('Upper cantilever roof',(x,(y0+y1)/2,z1+.10),(w+.12,y1-y0+.14,.30),steel)
        for a,b in zip((Vector((x0,y0)),Vector((x1,y0)),Vector((x1,y1)),Vector((x0,y1))),
                       (Vector((x1,y0)),Vector((x1,y1)),Vector((x0,y1)),Vector((x0,y0)))):
            glazing(a,b,z0,z1,1.62,9,facade,steel,dark)
    for x,y in ((-21,8),(0,7.2),(19,-19)):
        box('Roof screen for setback equipment',(x,y,19.48),(7.1,3.16,1.23),dark)


def main(out,review):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    center,outline=footprint(OSM_ID)
    axis=(outline[7]-outline[6]).normalized()
    transform=Matrix.Rotation(atan2(axis.y,axis.x),4,'Z')
    ring=counterclockwise([(transform.inverted() @ p.to_3d()).to_2d() for p in outline])
    build(ring)
    for obj in bpy.context.scene.objects:
        obj.matrix_world=transform @ obj.matrix_world
    scene['osm_way']=str(OSM_ID)
    scene['map_center']=center
    scene['reference_urls']='\n'.join(REFERENCES)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'paccar-hall.blend'),compress=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active=bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name='PACCAR Hall mapped exterior'
    bpy.ops.export_scene.gltf(filepath=str(out/'paccar-hall.glb'),export_format='GLB')
    box('Grade reference for previews',(0,0,-2.10),(152,104,.12),backdrop('Neutral ground',(.28,.30,.28),.95))
    review.mkdir(parents=True,exist_ok=True)
    for name,position,target,scale in (
        ('courtyard',(118,-10,12),(30,-1,9.5),67),
        ('memorial-way',(-120,-27,19),(-33,1,10),75),
        ('overview',(104,98,58),(-4,-2,9),119),
    ):
        render(scene,review/f'paccar-hall-{name}.png',transform@Vector(position),transform@Vector(target),scale)
    print('PACCAR Hall:',center)


if __name__=='__main__':
    main(*(Path(x).resolve() for x in sys.argv[sys.argv.index('--')+1:]))
