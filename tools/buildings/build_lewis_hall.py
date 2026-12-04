"""Build the restored Lewis Hall exterior on its Seattle map footprint."""

from math import cos, pi, sin
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_architecture_hall import round_profile
from build_gowen_hall import Elevation, Geometry, tiled_material
from build_smith_hall import footprint
from build_suzzallo_facade import material


OSM_ID = 56008700
EAVE = 10.76
HEIGHT = 16.65
DES = 'https://des.wa.gov/sites/default/files/2023-10/2024-013-SHKS.pdf#page=20'
HRA = 'https://facilities.uw.edu/files/media/lewis-hall-hra.pdf#page=7'


def quad(edge, name, surface, left, right, bottom, top, depth=0):
    edge.mesh(name,surface,[(left,depth,bottom),(right,depth,bottom),(right,depth,top),(left,depth,top)],[(0,1,2,3)])


def windows_and_wall(edge, openings, brick, stone, frame, glass, top=EAVE):
    half=edge.length/2
    bounds=[(x-w/2,x+w/2,z,z+h) for x,z,w,h in openings]
    cols=sorted({-half,half,*[x for box in bounds for x in box[:2]]})
    rows=sorted({0,top,*[z for box in bounds for z in box[2:]]})
    for u0,u1 in zip(cols,cols[1:]):
        for z0,z1 in zip(rows,rows[1:]):
            u=(u0+u1)/2; z=(z0+z1)/2
            if not any(l<u<r and b<z<t for l,r,b,t in bounds):
                quad(edge,'Recess-cut red brick wall',brick,u0,u1,z0,z1)
    for x,z,w,h in openings:
        window(edge,x,z,w,h,.18,brick,stone,frame,glass,lintel=z<7.0)


def window(edge,x,z,width,height,depth,brick,stone,frame,glass,lintel=True):
    lo=x-width/2; hi=x+width/2
    inset=.19 if depth else -.02
    if depth:
        verts=[(lo,0,z),(hi,0,z),(hi,0,z+height),(lo,0,z+height),
               (lo,inset,z),(hi,inset,z),(hi,inset,z+height),(lo,inset,z+height)]
        edge.mesh('Window masonry returns',brick,verts,[(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)])
    edge.box('Dark wood double-hung sash surround',frame,x,inset+.035,z+height/2,width,.09,height)
    edge.box('Gray-green window glass',glass,x,inset-.022,z+height/2,width-.137,.035,height-.15)
    for f in (.11,.56,.94):
        edge.box('Double-hung sash crossbar',frame,x,inset-.048,z+height*f,width-.075,.06,.061)
    edge.box('Projecting rough sandstone sill',stone,x,-.063,z-.047,width+.20,.29,.136)
    if lintel:
        edge.box('Rough sandstone lintel',stone,x,-.061,z+height+.081,width+.22,.28,.18)


def fascia(edge,stone,copper,top=EAVE,ornate=True):
    edge.box('Sandstone roofline frieze',stone,0,-.075,top-.60,edge.length,.34,.43)
    edge.box('Cornice and gutter bed',stone,0,-.10,top-.25,edge.length+.10,.44,.16)
    edge.box('Copper eave gutter',copper,0,-.17,top-.072,edge.length+.13,.35,.109)
    if ornate:
        n=max(1,round(edge.length/.284))
        for i in range(n):
            x=((i+.5)/n-.5)*edge.length
            edge.box('Continuous modest cornice dentils',stone,x,-.229,top-.362,.122,.214,.124)


def hip_roof(geometry,name,u0,u1,v0,v1,eave,ridge,shorten,shingles,copper):
    u=(u0+u1)/2; v=(v0+v1)/2
    # The long-axis ridge ends before the hips at the envelope corners.
    corners=[(u0,v0,eave),(u1,v0,eave),(u1,v1,eave),(u0,v1,eave)]
    if u1-u0 >= v1-v0:
        ridge_points=[(u0+shorten,v,ridge),(u1-shorten,v,ridge)]
        faces=[(0,1,5,4),(1,2,5),(2,3,4,5),(3,0,4)]
    else:
        ridge_points=[(u,v0+shorten,ridge),(u,v1-shorten,ridge)]
        faces=[(0,1,4),(1,2,5,4),(2,3,5),(3,0,4,5)]
    geometry.add(name,shingles,corners+ridge_points,faces)
    crest=Elevation(geometry,Vector(ridge_points[0][:2]),Vector(ridge_points[1][:2]))
    ridge_crest(crest,0,ridge,copper)


def ridge_crest(edge,depth,z,copper):
    edge.box('Restored copper ridge capping',copper,0,depth,z+.032,edge.length,.102,.12)
    count=max(3,round(edge.length/.55))
    for i in range(count):
        x=((i+.50)/count-.5)*edge.length
        edge.box('Restored low ridge crest',copper,x,depth,z+.113,.13,.084,.14)


def front_cross_roof(geometry,u0,u1,v0,v1,eave,ridge,brick,stone,shingles,copper,frame,glass):
    u=(u0+u1)/2
    shape=[(u0,v0,eave),(u,v0,ridge),(u1,v0,eave),(u0,v1,eave),
           (u,v1,ridge),(u1,v1,eave),(u0,v1+5.4,eave),(u1,v1+5.4,eave)]
    geometry.add('Front cross-gable and hipped rear ell',shingles,shape,
                 [(0,1,4,6,3),(1,2,5,7,4),(4,7,6)])
    edge=Elevation(geometry,Vector((u0,v0-.026)),Vector((u1,v0-.026)))
    half=edge.length/2
    edge.mesh('Central brick attic gable',brick,[(-half,0,eave-.08),(half,0,eave-.08),(0,0,ridge)],[(0,1,2)])
    edge.bars('Sandstone gable copings',stone,[(-half,eave),(0,ridge),(half,eave)],-.142,.177)
    for x,h in ((-1.37,1.41),(0,1.85),(1.37,1.41)):
        window(edge,x,eave+.41,.93,h,0,brick,stone,frame,glass)
    edge.box('Shared sandstone attic sill',stone,0,-.118,eave+.398,3.93,.298,.156)
    edge.box('Small sandstone gable finial',stone,0,-.079,ridge+.158,.39,.31,.37)
    ridge_axis=Elevation(geometry,Vector((u,v0)),Vector((u,v1)))
    ridge_crest(ridge_axis,0,ridge,copper)


def tower_cap(g,ring,center,shingles,copper,brick):
    # Front corners are mapped canted bay wall edges. Close the hidden back of each tower.
    outline=[Vector(p) for p in ring]
    area=sum(a.x*b.y-a.y*b.x for a,b in zip(outline,outline[1:]+outline[:1]))
    if area<0:
        outline.reverse()
    n=len(outline); eave=11.35
    peak=16.34
    g.add('Tall restored octagonal turrets',shingles,[(*p,eave) for p in outline]+[(*center,peak)],
          [(i,(i+1)%n,n) for i in range(n)])
    lower=[(*p,EAVE-.20) for p in outline]+[(*p,11.32) for p in outline]
    g.add('Corbelled turret brick drums',brick,lower,[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
    for a,b in zip(outline,outline[1:]+outline[:1]):
        edge=Elevation(g,a,b)
        edge.box('Copper turret flashing',copper,0,-.04,eave-.042,edge.length,.18,.15)
    axis=Elevation(g,Vector((center[0]-.50,center[1])),Vector((center[0]+.50,center[1])))
    round_profile(axis,'Copper turret cap and finial',copper,0,0,
                  [(peak-.12,.105),(peak+.012,.09),(peak+.20,.039),(HEIGHT-.005,.021)],14)


def stair_dormer(g,edge,wall_top,brick,stone,shingles,copper,glass,frame):
    width=min(edge.length,4.57)
    half=width*.50
    apex=wall_top+2.33
    points=[(-half,0,wall_top),(half,0,wall_top),(0,0,apex),
            (-half,2.77,wall_top),(half,2.77,wall_top),(0,2.77,apex)]
    edge.mesh('Brick stair-bay dormer face',brick,points[:3],[(0,1,2)])
    edge.mesh('Short stair-bay roof returns',shingles,points,[(0,2,5,3),(2,1,4,5)])
    edge.bars('Stair gable sandstone coping',stone,[(-half,wall_top),(0,apex),(half,wall_top)],-.069,.145)
    window(edge,0,wall_top+.21,.69,1.15,0,brick,stone,frame,glass,lintel=False)
    edge.box('Short metal stair ridge',copper,0,1.37,apex+.035,.087,2.76,.074)


def secondary_door(edge,stone,frame,glass):
    edge.box('Basement stair-hall entrance surround',stone,0,-.095,1.27,1.32,.23,2.36)
    edge.box('Basement stair-hall wood leaf',frame,0,-.224,1.18,1.12,.097,2.12)
    edge.box('Small recessed light in stair-hall door',glass,0,-.277,1.54,.73,.043,.61)
    edge.box('Short sandstone basement entrance tread',stone,0,-.30,.089,1.5,.69,.178)


def porch(edge, stone, bronze, wood, glass, roof):
    half=edge.length/2
    edge.box('Raised sandstone porch foundation',stone,0,-1.39,.93,edge.length,2.86,1.86)
    edge.box('Sandstone porch landing',stone,0,-1.40,1.95,edge.length+.14,3.01,.18)
    for x in (-2.36,-.80,.80,2.36):
        x*=half/2.85
        round_profile(edge,'Doric porch columns',stone,x,-2.64,[
            (2.035,.219),(2.145,.211),(2.205,.176),(4.63,.153),(4.73,.173),(4.805,.221)],18)
        edge.box('Doric square abacus',stone,x,-2.64,4.85,.504,.51,.12)
    for z,thick,width,depth in ((4.99,.18,edge.length+.25,3.1),(5.20,.31,edge.length+.13,3.02),
                                (5.48,.198,edge.length+.39,3.28),(5.64,.143,edge.length+.47,3.42)):
        edge.box('Flat stone porch entablature',stone,0,-1.38,z,width,depth,thick)
    edge.box('Porch membrane roof',roof,0,-1.36,5.721,edge.length+.34,3.21,.032)
    for x in (-.51,.51):
        edge.box('Tall warm wood entrance leaf',wood,x,-.064,3.32,.945,.14,2.57)
        edge.box('Entrance door glass',glass,x,-.145,3.60,.69,.046,1.37)
        for z in (3.38,3.78):
            edge.box('Wood door light divider',wood,x,-.18,z,.70,.05,.085)
        edge.box('Old iron door pull',bronze,x*.29,-.189,3.04,.043,.075,.22)
    edge.box('Porch header trim',stone,0,-.075,4.66,2.37,.28,.27)
    for i in range(10):
        rise=(i+1)*.196
        run=2.93-i*.27
        edge.box('Broad concrete entrance steps',stone,0,-2.92-run/2,rise/2,4.65,run,rise)
    # An arched vent remains in the visible sandstone side of the elevated porch.
    for sign in (-1,1):
        flank=Elevation(edge.geometry,edge.mid+edge.u*half*sign-edge.v*(2.79 if sign<0 else 0),
                        edge.mid+edge.u*half*sign-edge.v*(0 if sign<0 else 2.79))
        arc=[(.63*cos(pi*i/18),.29+.62*sin(pi*i/18)) for i in range(19)]
        flank.mesh('Dark arched porch foundation opening',bronze,[(x,-.021,z) for x,z in arc],[(tuple(range(len(arc))))])
        for j in range(8):
            x=(j/7-.5)*2.43
            flank.box('Wrought iron porch railing uprights',bronze,x,-.028,2.48,.029,.041,.86)
        flank.box('Wrought iron top rail',bronze,0,-.03,2.922,2.45,.052,.050)
        for j in range(4):
            x=(j-1.5)*.57
            rose=[(x+.22*cos(pi*i/11),2.50+.27*sin(pi*i/11)) for i in range(23)]
            flank.bars('Curled wrought-iron porch infill',bronze,rose,-.046,.024)


def build():
    center,world=footprint(OSM_ID)
    u=(world[7]-world[23]).normalized()
    v=Vector((-u.y,u.x))
    p=[Vector((point.dot(u),point.dot(v))) for point in world]
    g=Geometry(u,v)
    brick=tiled_material('Lewis warm-red brick',[
        (.392,.162,.109),(.334,.131,.093),(.463,.209,.142),(.358,.156,.106),
        (.398,.182,.142),(.286,.106,.072),(.465,.221,.166),
    ],(.310,.252,.212),8,25,(.026,.058),.89)
    stone=tiled_material('Rough Tenino sandstone',[
        (.429,.361,.261),(.394,.334,.252),(.459,.372,.271),(.363,.303,.228),
    ],(.297,.254,.194),4,7,(.013,.021),.93)
    slate=tiled_material('Dark gray composition shingles',[
        (.092,.115,.125),(.075,.102,.110),(.104,.128,.130),(.088,.105,.117),
    ],(.057,.075,.085),5,11,(.016,.035),.84)
    copper=material('Weathered copper cresting and flashings',(.273,.122,.065),.62)
    frame=material('Dark olive wood sash',(.107,.094,.061),.75)
    glass=material('Muted window glazing',(.095,.136,.129),.30)
    bronze=material('Wrought iron porch and window grilles',(.056,.049,.037),.69)
    wood=material('Warm stained entry wood',(.265,.115,.044),.69)
    roof=material('Porch membrane roof',(.218,.198,.163),.9)

    # The polygon includes the open porch projection. The closed masonry wall sits behind it.
    porch_indices={14,15,16}
    ring_indices=[i for i in range(len(p)) if i not in porch_indices]
    area=sum(p[a].x*p[b].y-p[a].y*p[b].x for a,b in zip(ring_indices,ring_indices[1:]+ring_indices[:1]))
    if area<0:
        ring_indices.reverse()
    for i,j in zip(ring_indices,ring_indices[1:]+ring_indices[:1]):
        a,b=p[i],p[j]
        edge=Elevation(g,a,b)
        pair=tuple(sorted((i,j)))
        if edge.length<1.12:
            quad(edge,'Short masonry returns',brick,-edge.length/2,edge.length/2,0,EAVE)
            continue
        if pair==(13,17):
            # The upper three windows align with the attic trio, while the ground bay holds the door.
            openings=[(x,6.55,.92,2.12) for x in (-1.36,0,1.36)]
        elif pair in ((3,4),(4,5),(25,26),(26,27)):
            openings=[(0,z,.79,1.49) for z in (2.1,5.2,7.64)]
        elif edge.length<1.86 and not (8<=pair[0]<=12 or 17<=pair[0]<=21):
            openings=[]
        else:
            n=3 if edge.length>7.0 else 1
            spacing=edge.length/(n+1)
            openings=[((k+1)*spacing-edge.length/2,z,min(w,edge.length*.57),h)
                      for k in range(n) for z,w,h in ((.87,1.04,1.88),(4.19,1.09,2.02),(7.80,1.09,2.13))]
        if pair==(33,34):
            openings=[opening for opening in openings if abs(opening[0])>.01 or opening[1]>2]
        windows_and_wall(edge,openings,brick,stone,frame,glass)
        edge.box('Rough sandstone foundation plinth',stone,0,-.065,.364,edge.length+.04,.22,.72)
        edge.box('Sandstone foundation bevel course',stone,0,-.102,.754,edge.length+.07,.27,.135)
        fascia(edge,stone,copper,ornate=edge.length>2.1)
        if pair in ((3,4),(26,27),(33,34)):
            secondary_door(edge,stone,frame,glass)
        if pair in ((0,1),(7,8),(22,23),(29,30)):
            side=-1 if pair in ((0,1),(22,23)) else 1
            edge.box('Copper rainwater downpipe',copper,side*(edge.length/2-.17),-.239,5.23,.111,.13,10.45)

    # The 2015 work renewed the parent hips and cross gable and restored twin turret roofs.
    hip_roof(g,'Main shingled hip roof',-19.69,20.09,-4.49,7.50,EAVE-.05,15.12,5.48,slate,copper)
    front_cross_roof(g,-5.26,5.39,-4.87,11.80,EAVE-.06,15.87,brick,stone,slate,copper,frame,glass)
    tower_cap(g,[(5.06,-4.89),(6.43,-6.27),(9.19,-6.29),(10.72,-5.11),
                 (10.66,-3.32),(9.27,-2.33),(6.45,-2.36),(5.05,-3.31)],
              (7.90,-4.27),slate,copper,brick)
    tower_cap(g,[(-9.19,-5.10),(-8.09,-6.36),(-5.49,-6.38),(-4.30,-4.85),
                 (-4.31,-3.06),(-5.70,-2.30),(-7.93,-2.33),(-9.17,-3.33)],
              (-6.77,-4.27),slate,copper,brick)
    stair_dormer(g,Elevation(g,Vector((20.98,-1.83)),Vector((20.99,2.54))),EAVE,
                 brick,stone,slate,copper,glass,frame)
    stair_dormer(g,Elevation(g,Vector((-20.44,3.70)),Vector((-20.52,-.45))),EAVE,
                 brick,stone,slate,copper,glass,frame)
    for x in (-5.18,5.36):
        front=Elevation(g,Vector((x+1.02,8.35)),Vector((x-1.02,8.35)))
        stair_dormer(g,front,EAVE-.10,brick,stone,slate,copper,glass,frame)
    porch(Elevation(g,p[17],p[13]),stone,bronze,wood,glass,roof)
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
    scene['restored_roof_evidence']=DES
    scene['historic_building_description']=HRA
    bpy.ops.wm.save_as_mainfile(filepath=str(output/'lewis-hall.blend'),compress=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active=bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name='Lewis Hall'
    bpy.ops.export_scene.gltf(filepath=str(output/'lewis-hall.glb'),export_format='GLB')
    _,world=footprint(OSM_ID)
    u=(world[7]-world[23]).normalized()
    v=Vector((-u.y,u.x))
    scene.render.engine='BLENDER_WORKBENCH'
    scene.render.resolution_x=1450
    scene.render.resolution_y=900
    scene.render.resolution_percentage=100
    scene.display.shading.color_type='TEXTURE'
    scene.display.shading.show_cavity=True
    scene.display.shading.cavity_type='BOTH'
    for name,offset,z,target_y,scale in (
        ('southwest',-v*62+u*16,25,7.8,57),
        ('north-roof',v*55-u*30,29,7.8,61),
        ('porch',-v*23-u*9,6.7,5.4,26),
    ):
        bpy.ops.object.camera_add(location=(*offset,z))
        camera=bpy.context.object
        camera.rotation_euler=(Vector((0,0,target_y))-camera.location).to_track_quat('-Z','Y').to_euler()
        camera.data.type='ORTHO'
        camera.data.ortho_scale=scale
        scene.camera=camera
        scene.render.filepath=str(output/f'lewis-hall-{name}.png')
        bpy.ops.render.render(write_still=True)
    print(f'Lewis Hall manifest: {OSM_ID}, {center}, {HEIGHT} m')


if __name__=='__main__':
    main(Path(sys.argv[sys.argv.index('--')+1]).resolve())
