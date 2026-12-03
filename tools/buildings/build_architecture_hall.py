"""Build the Beaux-Arts Architecture Hall exterior from current photos and a mapped outline."""

from math import cos, pi, sin
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_gowen_hall import Elevation, Geometry, tiled_material
from build_smith_hall import footprint
from build_suzzallo_facade import material


OSM_ID = 49888203
EAVE = 12.75
PORTICO_TOP = 15.62
HACKER = 'https://www.hackerarchitects.com/home/architecture-hall'
REAR = 'https://digitalcollections.lib.washington.edu/digital/collection/buildings/id/12181'


def wall(edge, name, brick, height, depth=0):
    half = edge.length / 2
    edge.mesh(name, brick, [(-half,depth,0),(half,depth,0),(half,depth,height),(-half,depth,height)], [(0,1,2,3)])


def window(edge, x, bottom, width, height, depth, frame, glass, stone, panes=3):
    edge.box('Dark wood window casing', frame, x, depth-.025, bottom+height/2, width, .091, height)
    edge.box('Recessed blue-gray window glass', glass, x, depth-.085, bottom+height/2,
             width-.146, .034, height-.16)
    for i in range(1,panes):
        edge.box('Dark slender wood sash', frame, x+width*(i/panes-.50), depth-.107,
                 bottom+height/2, .048, .057, height-.06)
    for f in (.39,.65):
        edge.box('Dark wood transom', frame, x, depth-.105, bottom+height*f, width, .062, .058)
    edge.box('Terracotta sill', stone, x, depth-.098, bottom, width+.145, .254, .13)


def cornice(edge, stone, detail, top=EAVE, depth=0, ornate=True):
    for z,w,h in ((top-1.19,.20,.17),(top-.55,.31,.20),(top-.34,.58,.241),(top-.12,.69,.15),(top+.04,.48,.17)):
        edge.box('Continuous projecting terra-cotta cornice', stone, 0, depth-w/3, z, edge.length+.11, w, h)
    if ornate:
        n=max(2,round(edge.length/.293))
        for i in range(n):
            x=((i+.5)/n-.50)*edge.length
            edge.box('Terra-cotta cornice dentils', detail, x, depth-.272, top-.495, .117,.248,.142)


def round_profile(edge,name,surface,x,y,profile,sides=28):
    vertices=[(x+r*cos(i*2*pi/sides),y+r*sin(i*2*pi/sides),z)
              for z,r in profile for i in range(sides)]
    faces=[tuple(reversed(range(sides))),tuple(range(len(vertices)-sides,len(vertices)))]
    for ring in range(len(profile)-1):
        for i in range(sides):
            a=ring*sides+i
            b=ring*sides+(i+1)%sides
            faces.append((a,b,b+sides,a+sides))
    edge.mesh(name,surface,vertices,faces)


def scroll(edge,x,y,z,r,stone,dark):
    edge.bars('Ionic spiral wound ornament', stone, [
        (x+(r*(1-i/30)+.013)*cos(i*2.45*pi/30),z+(r*(1-i/30)+.013)*sin(i*2.45*pi/30))
        for i in range(31)
    ], y,.041)
    edge.box('Ionic scroll shadow',dark,x,y+.022,z,.17,.032,.17)


def formal_pilaster(edge,x,stone,dark,depth=0,pier=.47):
    edge.box('Broad raised pilaster',stone,x,depth-.013,7.02,pier,.29,8.28)
    edge.box('Pilaster base',stone,x,depth-.06,2.92,pier+.19,.47,.25)
    edge.box('Ionic pilaster abacus',stone,x,depth-.122,11.38,pier+.19,.45,.19)
    for side in (-1,1):
        scroll(edge,x+side*(pier/2-.068),depth-.368,11.19,.078,stone,dark)


def front_wing(edge, stone, light, dark, glass, frame):
    half=edge.length/2
    for z in (2.57,11.72):
        edge.box('Formal elevation horizontal stringcourse',stone,0,-.07,z,edge.length,.28,.185)
    margin=.44
    pitch=(edge.length-2*margin)/6
    for i in range(7):
        x=-half+margin+i*pitch
        formal_pilaster(edge,x,stone,dark)
        if i==6:
            continue
        x += pitch/2
        width=min(pitch*.61,1.51)
        window(edge,x,.60,width*.82,1.24,0,frame,glass,stone,panes=2)
        window(edge,x,3.65,width,3.35,0,frame,glass,stone)
        window(edge,x,8.49,width,2.72,0,frame,glass,stone)
        edge.box('Upper bronze vent grille',frame,x,-.041,12.04,width*.79,.089,.242)
        for j in range(10):
            edge.box('Bronze grille framing',light,x+(j-4.5)*width*.077,-.099,12.04,.017,.044,.223)
        rose=[(x-.29,7.70),(x,8.02),(x+.29,7.70),(x,7.38),(x-.29,7.70)]
        edge.bars('Diamond spandrel molding',stone,rose,-.105,.053)


def entrance(edge,brick,stone,light,dark,glass,frame):
    depth=2.73
    wall(edge,'Setback central entry wall',brick,13.55,depth)
    ratio=edge.length/16.65
    for side in (-1,1):
        width=(edge.length-4.15)/2
        x=side*(2.075+width/2)
        edge.box('Portico basement foundation',brick,x,1.31,1.16,width,2.76,2.32)
        edge.box('Portico continuous plinth edge',stone,x,1.26,2.38,width,2.85,.191)
        for offset in (-1.67,0,1.67):
            window(edge,x+offset,.63,.86,1.13,-.09,frame,glass,stone,panes=2)
    for x in (-7.48,-2.48,2.48,7.48):
        x *= ratio
        edge.box('Entrance portico square plinth',stone,x,-.05,2.52,1.44,1.42,.314)
        round_profile(edge,'Molded classical column base',stone,x,-.05,[
            (2.68,.707),(2.77,.706),(2.84,.655),(2.92,.658),(3.02,.598),(3.08,.571)])
        round_profile(edge,'Round cream brick portico shaft',brick,x,-.05,[
            (3.07,.59),(4.11,.59),(6.10,.581),(8.83,.539),(11.08,.489)])
        round_profile(edge,'Capital collars',stone,x,-.05,[
            (11.05,.491),(11.20,.495),(11.31,.566),(11.44,.600),(11.53,.61)])
        edge.box('Ionic square abacus',stone,x,-.05,11.61,1.39,1.25,.179)
        for side in (-1,1):
            scroll(edge,x+side*.443,-.695,11.41,.157,stone,dark)

    for x in (-4.95,0,4.95):
        x*=ratio
        window(edge,x,8.42,2.41,2.46,depth,frame,glass,stone)
        if x:
            window(edge,x,3.67,2.22,3.75,depth,frame,glass,stone)
            edge.box('Central bay stone lintel',light,x,depth-.112,7.58,2.65, .32,.199)

    # Door leaf and shallow segmental pediment in the central recessed bay.
    edge.box('Door surround with light terra cotta',light,0,2.54,5.44,2.56,.38,4.94)
    edge.box('Shadow behind double doors',dark,0,2.322,4.73,2.13,.075,3.75)
    for x in (-.508,.508):
        edge.box('Painted wood entrance door',frame,x,2.235,3.98,.934,.11,2.78)
        for z in (3.55,4.32):
            edge.box('Upper and lower door lights',glass,x,2.167,z,.76,.041,.58)
        edge.box('Dark metal door pull',dark,x*.33,2.127,3.82,.067,.081,.37)
    window(edge,0,5.43,2.13,1.35,2.23,frame,glass,stone)
    arc=[(1.55*cos(pi*i/24),7.60+.68*sin(pi*i/24)) for i in range(25)]
    edge.mesh('Segmental pediment fill',stone,[(x,2.32,z) for x,z in arc],
              [tuple(range(len(arc)))])
    edge.bars('Segmental pediment hood',light,arc,2.18,.181)
    edge.bars('Segmental lower hood molding',stone,[(x*.923,z-.117) for x,z in arc],2.144,.102)
    for n in range(10):
        # The real landing rises above the lower plaza on a short brick flight.
        height=(n+1)*.207
        run=3.32-n*.26
        edge.box('Brick approach stair',brick,0,1.75-run/2,height/2,4.29,run,height)
    edge.box('Entrance landing',stone,0,2.15,2.17,4.13,.90,.17)

    for z,h,w,mat in ((11.85,.21,3.18,light),(12.11,.325,3.10,stone),(12.58,.61,3.02,brick),
                      (13.02,.24,3.25,stone),(13.33,.26,3.46,light),(13.68,.269,3.64,stone),
                      (13.98,.18,3.40,light),(14.66,1.18,3.15,brick),(15.30,.195,3.28,light)):
        edge.box('Raised central entablature',mat,0,1.38,z,edge.length+.60,w,h)
    for i in range(60):
        x=(i/59-.5)*(edge.length+.3)
        edge.box('Portico terracotta dentils',stone,x,-.43,13.47,.125,.24,.181)
    for x in (-7.4,-2.48,2.48,7.4):
        x*=ratio
        edge.box('Projecting raised attic pilaster',stone,x,-.33,14.65,.49,.51,1.48)
        edge.box('Attic pilaster cap',light,x,-.38,15.54,.63,.53,.18)
    for x in (-4.94,0,4.94):
        x*=ratio
        edge.box('Raised framed attic relief',stone,x,-.272,14.63,4.08,.152,.737)
        for dx in (-1.10,0,1.10):
            u=x+dx
            edge.bars('Small parapet lozenge',light,[(u-.23,14.63),(u,14.83),(u+.23,14.63),
                       (u,14.42),(u-.23,14.63)],-.366,.066)
        edge.box('Central shadow vent',frame,x,-.258,12.57,1.76,.12,.31)


def curtain_connector(edge,glass,frame,stone):
    top=10.93
    edge.box('Rear glazed exhibition connector',glass,0,.025,top/2,edge.length,.14,top)
    for x in (-edge.length/2,-.55,0,.55,edge.length/2):
        edge.box('Curtain wall black steel mullions',frame,x,-.096,top/2,.076,.145,top)
    for z in (.19,2.53,4.14,6.01,8.01,10.14,10.96):
        edge.box('Curtain wall steel transoms',frame,0,-.11,z,edge.length,.156,.108)
    edge.box('Glazed connector concrete sill',stone,0,-.11,.072,edge.length+.06,.51,.142)
    edge.box('Connector upper flashing',frame,0,-.108,10.99,edge.length+.17,.54,.24)


def fire_stair(edge,steel):
    edge.box('Northwest steel egress landing',steel,-2.85,-.80,5.22,7.26,1.63,.203)
    for i in range(18):
        x=-6.18+(.247*i)
        z=.17+.279*i
        edge.box('Northwest exterior stair treads',steel,x,-2.36,z,.266,1.30,.083)
    for v in (-2.95,-1.74):
        z0=.115;z1=5.46;x0=-6.27;x1=-1.91
        edge.bars('Steel stair stringers',steel,[(x0,z0),(x1,z1)],v,.17)
        edge.bars('Steel stair handrails',steel,[(x0,z0+.86),(x1,z1+.86)],v,.065)
        for n in (0,.25,.5,.75,1):
            x=x0+(x1-x0)*n
            z=z0+(z1-z0)*n
            edge.box('Steel handrail uprights',steel,x,v,z+.43,.073,.079,.87)
    for x in (-6,-2.42,.55):
        edge.box('Steel balcony supports',steel,x,-1.29,2.62,.10,.10,5.26)
        edge.box('Upper balcony handrail uprights',steel,x,-1.55,5.70,.082,.09,.89)
    edge.box('Continuous balcony rail',steel,-2.85,-1.54,6.13,7.26,.073,.08)


def skylight(g,u,v,width,depth,roof,glass,steel):
    end=Elevation(g,Vector((u-width/2,v)),Vector((u+width/2,v)))
    z=EAVE+.08
    first=[(-width/2,0,z),(width/2,0,z),(width/2,depth*.5,z+.81),(-width/2,depth*.5,z+.81)]
    second=[(-width/2,depth*.5,z+.81),(width/2,depth*.5,z+.81),(width/2,depth,z),(-width/2,depth,z)]
    end.mesh('Pitched studio skylights',glass,first+second,[(0,1,2,3),(4,5,6,7)])
    end.box('Skylight ridge cap',steel,0,depth/2,z+.814,width+.06,.096,.063)
    for y in (0,depth):
        end.box('Pale studio skylight curb',roof,0,y,z,width+.07,.105,.21)


def build():
    center,points=footprint(OSM_ID)
    area=sum(a.x*b.y-a.y*b.x for a,b in zip(points,points[1:]+points[:1]))
    ring=points if area>0 else points[::-1]
    g=Geometry(Vector((1,0)),Vector((0,1)))
    brick=tiled_material('Cream Beaux-Arts brick',[
        (.49,.38,.287),(.494,.393,.301),(.53,.424,.329),(.467,.356,.267),
        (.54,.433,.339),(.441,.337,.258),(.516,.410,.317),
    ],(.415,.354,.299),8,24,(.018,.05),.87)
    stone=material('Warm terra cotta',(.603,.49,.369))
    light=material('Pale terra cotta moldings',(.718,.61,.469))
    frame=material('Nearly black painted wood and steel',(.069,.075,.072),.57)
    dark=material('Recessed terra-cotta shadows',(.28,.221,.159))
    glass=material('Muted gray-green glazing',(.132,.174,.171),.28)
    link_glass=material('Blue-gray curtain-wall glazing',(.177,.267,.288),.25)
    roof=material('Gray roof membrane',(.257,.277,.267))
    p=points
    for a,b in zip(ring,ring[1:]+ring[:1]):
        i,j=sorted((p.index(a),p.index(b)))
        edge=Elevation(g,a,b)
        if i>=8 and j<=10:
            continue
        if (i,j)==(14,15):
            curtain_connector(edge,link_glass,frame,stone)
            continue
        upper=EAVE if min(a.x,b.x)>-6.4 else 11.20
        wall(edge,'Mapped cream brick exterior',brick,upper)
        if edge.length<4.2:
            continue
        cornice(edge,stone,light,upper,ornate=upper==EAVE)
        if (i,j) in ((6,7),(11,12)):
            front_wing(edge,stone,light,dark,glass,frame)
            continue
        if (i,j) in ((0,1),(1,2),(0,16)):
            for x in (-5.54,0,5.54):
                edge.box('Blind auditorium opening',dark,x,-.045,7.30,2.28,.108,2.91)
                edge.box('Infilled auditorium opening',brick,x,-.103,7.30,2.06,.036,2.67)
                edge.box('Basement vent panel',frame,x,-.074,2.64,1.55,.106,.82)
            if (i,j)==(1,2):
                fire_stair(edge,frame)
            continue
        count=max(2,round(edge.length/3.22))
        for n in range(count):
            x=((n+.50)/count-.50)*edge.length
            window(edge,x,.80,1.18,1.49,0,frame,glass,stone,panes=2)
            window(edge,x,3.88,1.42,2.95,0,frame,glass,stone)
            window(edge,x,8.26,1.43,2.48,0,frame,glass,stone)
            if upper==EAVE:
                formal_pilaster(edge,x-edge.length/count/2,stone,dark,pier=.36)
    front=Elevation(g,p[10],p[8])
    entrance(front,brick,stone,light,dark,glass,frame)
    # Narrow rectangular stepped roof fields keep the articulation of the mapped U form.
    broad=Elevation(g,Vector((-5.56,-26.24)),Vector((14.32,-26.57)))
    broad.box('Main shallow roof field',roof,0,26.16,EAVE-.057,19.67,52.44,.13)
    hall=Elevation(g,Vector((-28.62,-9.73)),Vector((-8.21,-9.95)))
    hall.box('West auditorium roof field',roof,0,10.15,11.22,20.2,20.43,.137)
    hall.box('Connector roof cap',roof,11.65,10.31,11.10,3.03,13.38,.156)
    # A shallow pediment and small diamond vent distinguish the rear auditorium block.
    rear_edge=Elevation(g,p[1],p[0])
    profile=[(-10,11.14),(-6.7,12.47),(3.9,13.13),(10,11.15)]
    rear_edge.mesh('Rear auditorium parapet',brick,[(x,-.031,z) for x,z in profile],[(3,2,1,0)])
    rear_edge.bars('Rear parapet molded coping',stone,profile,-.077,.105)
    rear_edge.mesh('Rear diamond attic vent',frame,[(0,-.094,12.51),(.43,-.094,12.08),
                   (0,-.094,11.65),(-.43,-.094,12.08)],[(3,2,1,0)])
    for v in (-18.3,-8.7,8.4,18.1):
        skylight(g,7.0,v,4.8,2.68,light,link_glass,frame)
    g.make_objects()
    return center


def main(output):
    output.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    center=build()
    scene['osm_way']=str(OSM_ID)
    scene['game_center']=center
    scene['reference_renovation']=HACKER
    scene['reference_rear']=REAR
    bpy.ops.wm.save_as_mainfile(filepath=str(output/'architecture-hall.blend'),compress=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active=bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name='Architecture Hall'
    bpy.ops.export_scene.gltf(filepath=str(output/'architecture-hall.glb'),export_format='GLB')
    scene.render.engine='BLENDER_WORKBENCH'
    scene.render.resolution_x=1450
    scene.render.resolution_y=900
    scene.render.resolution_percentage=100
    scene.display.shading.color_type='TEXTURE'
    scene.display.shading.show_cavity=True
    scene.display.shading.cavity_type='BOTH'
    cameras=(
        ('stevens-way',(74,14,29),(0,0,7),75),
        ('rear-northwest',(-60,62,26),(-7,0,6),73),
        ('glass-court',(-45,-58,21),(-8,-4,6),69),
        ('connector-detail',(-7.10,-15.3,3.08),(-7.19,-6.33,5.32),11.3),
    )
    for name,position,target,scale in cameras:
        bpy.ops.object.camera_add(location=position)
        camera=bpy.context.object
        camera.rotation_euler=(Vector(target)-camera.location).to_track_quat('-Z','Y').to_euler()
        camera.data.type='ORTHO'
        camera.data.ortho_scale=scale
        scene.camera=camera
        scene.render.filepath=str(output/f'architecture-hall-{name}.png')
        bpy.ops.render.render(write_still=True)
    print(f'Architecture Hall manifest: {OSM_ID}, {center}, 15.8 m')


if __name__=='__main__':
    main(Path(sys.argv[sys.argv.index('--')+1]).resolve())
