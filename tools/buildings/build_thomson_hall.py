"""Build Thomson Hall from its mapped footprint and facade photographs."""

from math import cos, pi, sin
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_gowen_hall import Elevation, Geometry, gabled_roof, tiled_material
from build_guggenheim_hall import rose
from build_smith_hall import footprint
from build_suzzallo_facade import material


OSM_ID = 30896795
EAVE = 15.06
RIDGE = 20.63
ADA = 'https://www.washington.edu/admin/ada/thomson.htm'
SURVEY = ('https://seattle.gov/Documents/Departments/Neighborhoods/HistoricPreservation/'
          'Landmarks/CurrentNominations/LPBCurrentNom_UW%20Mechanical%20Eng.pdf#page=66')


def segmental(width, height, spring):
    return [(-width/2,0),*((width*t/2,spring+(height-spring)*(1-abs(t)**1.38)**.62)
             for t in (i/12-1 for i in range(25))),(width/2,0)]


def sash_window(e,x,bottom,w,h,stone,frame,glass,light_count=2,depth=0):
    e.box('Deep cast-stone window opening',stone,x,depth-.154,bottom+h*.5,w,.40,h)
    minor=w-.36
    e.box('Inset window glazing',glass,x,depth-.361,bottom+h*.5,minor,.040,h-.36)
    for s in (-1,1):
        e.box('Deep return casing',stone,x+s*(w*.5-.089),depth-.48,bottom+h*.5,.179,.30,h)
    for z in (bottom+.094,bottom+h-.094):
        e.box('Projecting stone window sill and head',stone,x,depth-.464,z,w+.115,.32,.188)
    for n in range(1,light_count):
        e.box('Stone mullion between window lights',stone,x+w*(n/light_count-.5),depth-.457,bottom+h*.5,
              .135,.229,h-.16)
    for n in range(1,light_count*3):
        if n%3:
            e.box('Fine dark vertical glazing bar',frame,x+minor*(n/(light_count*3)-.5),depth-.397,
                  bottom+h*.5,.030,.039,h-.35)
    for k in (1,2,3,4):
        e.box('Fine transom glazing bars',frame,x,depth-.412,bottom+h*k/5,minor,.060,.032)


def belt(e,stone,top=EAVE):
    for z,w,h in ((.64,.37,.28),(4.56,.27,.18),(8.08,.38,.19),(8.27,.29,.10),
                  (11.71,.41,.20),(11.91,.30,.11),(top-.42,.46,.19),(top-.21,.59,.20)):
        e.box('Continuous pale projecting belt course',stone,0,-w/3,z,e.length+.075,w,h)


def quoins(e,stone,levels=EAVE):
    for s in (-1,1):
        for n in range(int((levels-.56)/.53)):
            width=.32 if n%2 else .44
            e.box('Alternating cast-stone quoin blocks',stone,s*(e.length/2-width*.5-.03),-.086,
                  .84+n*.53,width,.258,.35)


def trim_panel(e,x,y,z,w,h,stone,dark):
    e.box('Recessed stone relief panel',dark,x,y,z,w,.105,h)
    for s in (-1,1):
        e.box('Relief perimeter strip',stone,x+s*w*.50,y-.074,z,.077,.075,h+.058)
        e.box('Relief horizontal edge',stone,x,y-.074,z+s*h*.50,w,.075,.071)
    for i in range(3):
        u=x+(i-1)*w*.26
        e.bars('Raised relief lozenges',stone,[(u-w*.097,z),(u,z+h*.41),(u+w*.097,z),
               (u,z-h*.41),(u-w*.097,z)],y-.082,.052)
        rose(e,u,y-.132,z,min(h*.22,w*.072),stone,.026)


def stair_tower(e,x,width,brick,stone,frame,glass,edge_top,has_name_tablet):
    d=-.27
    e.box('Projecting vertical stair bay',brick,x,d,edge_top/2,width,.65,edge_top)
    for z,h in ((.41,.41),(edge_top-.38,.24),(edge_top-.68,.14)):
        e.box('Tall stair bay border molding',stone,x,d-.29,z,width+.18,.39,h)
    for i in range(int((edge_top-1.0)/.57)):
        for s in (-1,1):
            w=.32 if i%2 else .44
            e.box('Stair bay stone quoins',stone,x+s*(width*.5-w*.50),d-.39,.79+i*.57,w,.227,.36)
    window_bases=(9.04,12.61) if has_name_tablet else (5.47,9.04,12.61)
    for z in window_bases:
        sash_window(e,x,z,1.72,2.50,stone,frame,glass,light_count=1,depth=d-.32)


def add_inscription(e,content,x,y,z,width,height,stone):
    data=bpy.data.curves.new(content,'FONT')
    data.body=content
    data.align_x='CENTER'
    data.align_y='CENTER'
    data.extrude=.006
    obj=bpy.data.objects.new(content,data)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(stone)
    a=e.geometry.axis_u*e.u.x+e.geometry.axis_v*e.u.y
    b=e.geometry.axis_u*e.v.x+e.geometry.axis_v*e.v.y
    ed=e.mid+e.u*x+e.v*y
    point=e.geometry.axis_u*ed.x+e.geometry.axis_v*ed.y
    bpy.context.view_layer.update()
    scale=min(width/max(obj.dimensions.x,.001),height/max(obj.dimensions.y,.001))
    obj.matrix_world=Matrix(((a.x*scale,0,-b.x*scale,point.x),(a.y*scale,0,-b.y*scale,point.y),
                             (0,scale,0,z),(0,0,0,1)))
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.convert(target='MESH')
    mesh=bpy.context.object.data
    for uv_layer in list(mesh.uv_layers):
        mesh.uv_layers.remove(uv_layer)


def entrance(e,x,named,stone,shade,glass,frame):
    w=3.47 if named else 3.14
    door_top=2.87
    base=.57
    depth=-.83 if named else -.72
    arch_top=4.72
    rings=[]
    for n in range(5):
        width=w-n*.128
        roof=arch_top-n*.096
        y=depth-.33+n*.071
        profile=[(x+u,z+base) for u,z in segmental(width,roof,3.12)]
        e.bars('Nested cast-stone Tudor arch molding',stone,profile,y,.117)
        rings.extend((u,y,z) for u,z in profile)
    k=len(rings)//5
    e.mesh('Segmental stone portal reveal',shade,rings,[(a*k+b,a*k+b+1,(a+1)*k+b+1,(a+1)*k+b)
                                                          for a in range(4) for b in range(k-1)])
    profile=[(x+u,depth+.10,z+base) for u,z in segmental(w-.50,4.34,3.09)]
    e.mesh('Stone tympanum behind entrance opening',shade,profile,[tuple(reversed(range(len(profile))))])
    for s in (-1,1):
        u=x+s*(w*.50+.16)
        e.box('Stone side jamb molding',stone,u,depth-.16,base+2.48,.229,.47,4.93)
        if named:
            e.box('Tudor polygonal entry finial shaft',stone,u,depth-.18,5.64,.49,.42,2.01)
            e.box('Upper finial crown',stone,u,depth-.22,6.76,.69,.57,.19)
            e.bars('Gabled stone finial cap',stone,[(u-.29,6.82),(u,7.23),(u+.29,6.82)],depth-.27,.085)
    for i in range(2):
        u=x+(i-.5)*1.09
        e.box('Double entrance door leaf',frame,u,depth+.04,base+door_top*.5,1.042,.12,door_top)
        glazed=[(u+v,depth-.045,z+base+.21) for v,z in segmental(.82,door_top-.42,door_top-.82)]
        e.mesh('Arched divided light door pane',glass,glazed,[tuple(reversed(range(len(glazed))))])
        for h in (.65,1.12,1.57,2.05):
            e.box('Glazed door mullion rails',frame,u,depth-.089,base+h,.83,.034,.046)
        for t in (-.223,0,.223):
            e.box('Glazed door vertical muntins',frame,u+t,depth-.084,base+1.28,.034,.042,2.15)
        e.box('Dark metal door handle',frame,u+(.24 if i==0 else -.24),depth-.134,base+1.3,.043,.10,.28)
    trim_panel(e,x,depth+.01,base+3.40,w-.47,.58,stone,shade)
    rose(e,x,depth-.061,base+4.16,.295,stone,.035)
    e.box('Rectangular head cornice above portal',stone,x,depth-.147,base+arch_top+.14,w+.63,.58,.19)
    if named:
        e.box('Stone name tablet background',shade,x,depth-.113,6.02,3.45,.279,.56)
        add_inscription(e,'THOMSON HALL',x,depth-.286,6.03,2.94,.31,stone)
        e.box('Framed university seal field',stone,x,depth-.117,7.20,1.46,.27,1.43)
        ring=[(x+.51*cos(i*pi/20),7.20+.51*sin(i*pi/20)) for i in range(41)]
        e.bars('Circular university seal relief border',shade,ring,depth-.276,.067)
        rose(e,x,depth-.284,7.24,.31,shade,.044)
    for n in range(4):
        rise=(n+1)*.143
        run=1.55-.27*n
        e.box('Garden entrance stone stair',stone,x,depth-.25-run/2,rise/2,w+.62,run,rise)


def cross_gable(g,u0,u1,outer,inner,top,apex,brick,slate,stone,glass,frame,window=True):
    sign=1 if inner>outer else -1
    u=(u0+u1)/2
    edge=Elevation(g,Vector((u0,outer)),Vector((u1,outer)))
    if sign<0:
        edge=Elevation(g,Vector((u1,outer)),Vector((u0,outer)))
    pts=[(u0,outer,top),(u,outer,apex),(u1,outer,top),
         (u0,inner,top),(u,inner,apex),(u1,inner,top)]
    faces=[(0,1,4,3),(1,2,5,4)]
    g.add('Intersecting gray-green slate gable',slate,pts,[f if sign>0 else f[::-1] for f in faces])
    h=(u1-u0)/2
    edge.mesh('Brick at attic gable face',brick,[(-h,0,top),(h,0,top),(0,0,apex)],[(0,1,2)])
    edge.bars('Pale stepped rake molding',stone,[(-h,top),(0,apex),(h,top)],-.12,.23)
    if window:
        sash_window(edge,0,top+.31,min(2.10,h*.8),min(2.18,(apex-top)*.59),stone,frame,glass,light_count=2)
    for i in range(6):
        z=top+(apex-top)*(i+.34)/6
        x=h*(1-(i+.34)/6)
        for s in (-1,1):
            edge.box('Stepped stone gable edges',stone,s*x,-.041,z,.30,.285,.165)


def build():
    center,world=footprint(OSM_ID)
    u=(world[0]-world[20]).normalized()
    v=Vector((-u.y,u.x))
    p=[Vector((q.dot(u),q.dot(v))) for q in world]
    g=Geometry(u,v)
    brick=tiled_material('Warm buff and red wirecut brick',[
        (.36,.177,.099),(.255,.124,.074),(.329,.163,.093),(.424,.208,.122),
        (.304,.129,.081),(.371,.207,.147),(.273,.164,.113),(.397,.230,.151),
    ],(.382,.326,.269),8,25,(.027,.058),.88)
    slate=tiled_material('Green-gray shingled roof',[
        (.119,.188,.154),(.117,.170,.152),(.137,.201,.174),(.110,.158,.147),(.111,.169,.155),
    ],(.090,.135,.113),5,12,(.007,.021),.77)
    stone=material('Light beige cast stone',(.602,.528,.438),.86)
    shade=material('Cast-stone recess shadows',(.351,.292,.240),.88)
    frame=material('Blackened and gray-green sash',(.104,.119,.104),.68)
    glazed=material('Blue-green window reflections',(.173,.248,.221),.26)
    dark_glass=material('Shaded windows',(.074,.114,.111),.25)
    metal=material('Gray-green flashing metal',(.199,.248,.230),.62)
    indices=list(range(len(p)))
    orientation=sum(a.x*b.y-a.y*b.x for a,b in zip(p,p[1:]+p[:1]))
    if orientation<0: indices.reverse()

    for a,b in zip(indices,indices[1:]+indices[:1]):
        edge=Elevation(g,p[a],p[b])
        half=edge.length/2
        pair=tuple(sorted((a,b)))
        if edge.length<1.0:
            edge.mesh('Mapped short masonry returns',brick,[(-half,0,0),(half,0,0),(half,0,EAVE),(-half,0,EAVE)],[(0,1,2,3)])
            continue
        edge.mesh('Mapped red-brown walls',brick,[(-half,0,0),(half,0,0),(half,0,EAVE),(-half,0,EAVE)],[(0,1,2,3)])
        if edge.length<2.7:
            continue
        belt(edge,stone)
        if edge.length<8.1 or pair in ((8,9),(0,20)):
            quoins(edge,stone)
        if pair in ((5,6),(15,16)):
            # The two principal doorways have distinct stonework and a raised stair bay above.
            named=pair==(15,16)
            stair_tower(edge,0,min(5.5,edge.length-.19),brick,stone,frame,glazed,16.90,named)
            entrance(edge,0,named,stone,shade,dark_glass,frame)
            for z in (8.47,12.01):
                trim_panel(edge,0,-.564,z,1.64,.54,stone,shade)
            if named:
                trim_panel(edge,0,-.627,16.01,3.27,1.01,stone,shade)
            continue
        n=max(1,round(edge.length/(3.75 if pair==(8,9) else 3.40)))
        pitch=edge.length/n
        for i in range(n):
            x=((i+.5)/n-.5)*edge.length
            w=min(2.46,pitch*.74)
            for floor,z in enumerate((1.08,5.12,8.52,12.11)):
                if floor==0 and pair in ((0,1),(2,3)) and i%3==0:
                    continue
                sash_window(edge,x,z,w,2.80 if floor else 2.65,stone,frame,
                            glazed if (i+floor)%5 else dark_glass,light_count=3 if i%4==1 else 2)

    # Main gable, projected end dormers and the distinct King Lane roof silhouettes.
    gabled_roof(g,'Steep main gray-green gable',-24.68,28.64,-6.71,11.48,EAVE-.08,RIDGE,slate)
    # Short projecting wings remain under the larger roof; small eaves close their seams.
    lid=Elevation(g,Vector((-25.2,-7.65)),Vector((28.78,-7.1)))
    lid.box('Recessed eave under projecting masonry',metal,0,1.01,EAVE-.046,54.01,2.0,.082)
    for u0,u1,end,inside in ((-24.81,-11.60,-7.85,4.09),(18.12,29.16,-7.16,1.62),
                             (-3.8,3.0,-4.90,0.96),(7.51,14.10,-4.91,0.85),
                             (-20.11,-12.96,11.47,4.32),(16.04,22.33,11.45,3.25)):
        height=RIDGE + (.086 if u0 in (-24.81,18.12) else -.76)
        cross_gable(g,u0,u1,end,inside,EAVE-.05,height,brick,slate,stone,glazed,frame)
    # Molded vertical elevation under each end gable.
    cross_gable(g,27.62,29.63,-2.3,4.33,EAVE-.03,EAVE+1.75,brick,slate,stone,glazed,frame,False)
    g.make_objects()
    return center,u,v


def main(output):
    output.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    center,u,v=build()
    scene['osm_way']=str(OSM_ID)
    scene['game_center']=center
    scene['access_photographs']=ADA
    scene['historic_survey']=SURVEY
    bpy.ops.wm.save_as_mainfile(filepath=str(output/'thomson-hall.blend'),compress=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active=next(obj for obj in bpy.context.selected_objects if obj.data.uv_layers)
    bpy.ops.object.join()
    bpy.context.object.name='Thomson Hall'
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.export_scene.gltf(filepath=str(output/'thomson-hall.glb'),export_format='GLB')
    scene.render.engine='CYCLES'
    scene.cycles.samples=12
    scene.cycles.use_denoising=True
    scene.render.film_transparent=True
    scene.world=bpy.data.worlds.new('Overcast ambient')
    scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.66,.75,.86,1)
    scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.63
    bpy.ops.object.light_add(type='SUN',location=(*(u*24-v*33),45))
    sun=bpy.context.object
    sun.rotation_euler=(-sun.location).to_track_quat('-Z','Y').to_euler()
    sun.data.energy=1.24
    sun.data.angle=.18
    scene.render.resolution_x=1300
    scene.render.resolution_y=810
    scene.render.resolution_percentage=100
    for name,position,z,target,scale in (
        ('king-lane',-v*79+u*34,28,(0,0,10),71),
        ('grieg-garden',-v*57-u*60,27,(0,0,10),74),
        ('garden-portal',-u*42+v*1.8,7.7,(*(u*-25+v*3),7.0),22),
    ):
        bpy.ops.object.camera_add(location=(*position,z))
        camera=bpy.context.object
        camera.rotation_euler=(Vector(target)-camera.location).to_track_quat('-Z','Y').to_euler()
        camera.data.type='ORTHO'
        camera.data.ortho_scale=scale
        scene.camera=camera
        scene.render.filepath=str(output/f'thomson-hall-{name}.png')
        bpy.ops.render.render(write_still=True)
    print(f'Thomson Hall manifest: {OSM_ID}, {center}, estimated 20.8 m')


if __name__=='__main__':
    main(Path(sys.argv[sys.argv.index('--')+1]).resolve())
