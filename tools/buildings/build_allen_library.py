"""Rebuild the Allen Library exterior and covered Spokane Lane arcade."""

from math import atan2, cos, pi, sin
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from build_denny_hall import mapped_mesh, patterned_material
from build_odegaard_library import box
from build_smith_hall import footprint, material, mesh


OSM_ID = 222831554
BASE = -4.4
EAVE = 15.1
RIDGE = 23.8
WALK = ((47.71, -102.44), (55.53, -100.92))
REFERENCES = (
    'https://magazine.washington.edu/feature/get-to-know-the-new-allen-library/',
    'https://commons.wikimedia.org/wiki/File:University_of_Washington_-_Allen_Library_01.jpg',
    'https://commons.wikimedia.org/wiki/File:Allen_Library_breezeway_01.jpg',
    'https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/',
)


def prism(name, ring, low, high, surface):
    count = len(ring)
    coords = [(p.x,p.y,z) for z in (low,high) for p in ring]
    faces = [tuple(reversed(range(count))),tuple(range(count,2*count))]
    faces.extend((i,(i+1)%count,(i+1)%count+count,i+count) for i in range(count))
    return mapped_mesh(name,coords,faces,surface)


def counterclockwise(ring):
    total = sum(a.cross(b) for a,b in zip(ring,ring[1:]+ring[:1]))
    return ring if total>0 else list(reversed(ring))


def clip(ring, side, limit, sign):
    result=[]
    for a,b in zip(ring,ring[1:]+ring[:1]):
        da,db=(side(a)-limit)*sign,(side(b)-limit)*sign
        if da>=0:
            result.append(a)
        if (da>=0)!=(db>=0):
            result.append(a.lerp(b,da/(da-db)))
    return result


def frame(a,b):
    tangent=(b-a).normalized()
    outward=Vector((tangent.y,-tangent.x))
    def xyz(u,v,z):
        p=a+tangent*u+outward*v
        return p.x,p.y,z
    return xyz,tangent,outward


def block(name, xyz, u, v, z, w, d, h, surface, textured=False):
    coords=[xyz(u+sx*w/2,v+sy*d/2,z+sz*h/2) for sz in (-1,1)
            for sx,sy in ((-1,-1),(1,-1),(1,1),(-1,1))]
    faces=[(0,1,2,3),(7,6,5,4),(4,5,1,0),(5,6,2,1),(6,7,3,2),(7,4,0,3)]
    return (mapped_mesh if textured else mesh)(name,coords,faces,surface)


def narrow_pinnacle(xyz,u,v,z,stone):
    block('Stone pinnacle shaft',xyz,u,v,z+.36,.49,.46,.72,stone)
    coords=[xyz(u+x,v+y,z+.66) for x,y in ((-.25,-.23),(.25,-.23),(.25,.23),(-.25,.23))]
    coords.append(xyz(u,v,z+1.22))
    mesh('Pinnacle pointed cap',coords,[(3,2,1,0),(1,0,4),(2,1,4),(3,2,4),(0,3,4)],stone)


def diamond_band(xyz,left,width,z,metal,shadow):
    count=max(2,round(width/.61))
    size=width/count
    block('Recessed spandrel back',xyz,left+width*.5,.075,z,width,.12,.72,shadow)
    for index in range(count):
        x=left+(index+.5)*size
        points=[xyz(x-size*.5,.145,z),xyz(x,.145,z-.34),xyz(x+size*.5,.145,z),
                xyz(x,.145,z+.34),xyz(x,.211,z)]
        mesh('Faceted diamond spandrel',points,[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],metal)


def library_frontage(a,b,south,materials):
    brick,stone,glass,metal,shadow=materials
    xyz,_,_=frame(a,b)
    length=(b-a).length
    roof=EAVE
    block('Cast-stone foundation course',xyz,length/2,.035,.67,length,.19,.33,stone)
    block('Cast-stone coping beneath parapet',xyz,length/2,.14,roof-.56,length,.33,.25,stone)
    block('Parapet cap',xyz,length/2,.10,roof+.10,length,.27,.18,stone)
    if length<10:
        if length>3.6:
            block('Tall slate-toned stair landing window',xyz,length/2,.026,6.53,.83,.09,6.7,glass)
            for z in (4.3,6.6,8.9):
                block('Stair-window transom',xyz,length/2,.092,z,.89,.12,.09,metal)
        return
    bays=max(2,round(length/(7.8 if south else 6.75)))
    span=length/bays
    for i in range(bays+1):
        x=max(.22,min(length-.22,i*span))
        block('Full-height brick pilaster',xyz,x,.18,roof*.49,.59,.37,roof*.98,brick,True)
        if i<bays:
            narrow_pinnacle(xyz,x,.09,roof+.13,stone)
    for i in range(bays):
        x=(i+.5)*span
        width=span-1.18
        block('Recess around stacked windows',xyz,x,.024,7.43,width+.21,.075,12.80,shadow)
        for sign in (-1,1):
            block('Full-height stone frame',xyz,x+sign*width*.5,.105,7.43,.145,.20,12.88,stone)
        levels=(2.50,5.81,9.12,12.43)
        for level,z in enumerate(levels):
            block('Insulated green-gray window glass',xyz,x,.061,z,width-.16,.074,2.57,glass)
            for mult in (-1/3,-1/6,0,1/6,1/3):
                block('Vertical anodized glazing mullion',xyz,x+width*mult,.144,z,.062,.12,2.66,metal)
            if level<3:
                diamond_band(xyz,x-width*.49,width*.98,z+1.64,metal,shadow)


def gabled_portal(name,origin,forward,width,length,eave,peak,stone,brick,slate,glass,metal):
    side=Vector((-forward.y,forward.x))
    def p(u,v,z):
        q=origin+forward*u+side*v
        return q.x,q.y,z
    half=width*.5
    coords=[p(u,v,z) for u in (0,length) for v,z in ((-half,eave),(0,peak),(half,eave))]
    mesh(name+' roof with slate seams',coords,[(0,3,4,1),(1,4,5,2)],slate)
    for u in (0,length):
        outward=-1 if u==0 else 1
        mapped_mesh(name+' brick gable', [p(u,v,z) for v,z in ((-half,eave),(half,eave),(0,peak))],
                    [(2,1,0)] if u==0 else [(0,1,2)],brick)
        if glass is None:
            continue
        back,front=u+outward*.22,u+outward*.29
        radius=1.77
        middle=eave+2.20
        for i in range(40):
            a,b=[j*2*pi/40 for j in (i,i+1)]
            outline=[p(front,r*cos(t),middle+r*sin(t)) for r,t in
                     ((radius,a),(radius,b),(radius-.21,b),(radius-.21,a))]
            mesh('Circular oculus stone ring',outline,[(0,1,2,3)] if outward>0 else [(3,2,1,0)],stone)
            mesh('Oculus glazing', [p(back,0,middle),p(back,radius*cos(a),middle+radius*sin(a)),
                  p(back,radius*cos(b),middle+radius*sin(b))],[(0,1,2)] if outward>0 else [(2,1,0)],glass)
        xform=lambda u,v,z:p(back+outward*v,u,z)
        block('Vertical oculus mullion',xform,0,.05,middle,.13,.11,2*radius-.30,metal)


def build(center, authored_ring):
    brick=patterned_material('Variegated Allen terracotta brick',(.42,.231,.145),(.41,.33,.27),25,16,552)
    stone=material('Pale gray limestone trim',(.47,.435,.375),.81)
    glass=material('Blue-green Allen glass',(.111,.203,.222),.25)
    metal=material('Weathered gray spandrels',(.235,.257,.26),.64)
    shade=material('Deep bronze window reveals',(.07,.077,.075),.86)
    roof=material('Slate roof',(.168,.190,.207),.87)
    membrane=material('Terrace gravel roof',(.209,.206,.194),.95)
    mats=(brick,stone,glass,metal,shade)
    ring=counterclockwise(authored_ring)
    walk_start,walk_end=(Vector((x-center[0],center[1]-z)) for x,z in WALK)
    forward=(walk_end-walk_start).normalized()
    cross=Vector((-forward.y,forward.x))
    side=lambda p:(p-walk_start).dot(cross)
    # The mapped passage pierces the small northwest bridge projection.
    opening=1.90
    for sign in (-1,1):
        piece=clip(ring,side,sign*opening,sign)
        prism('Brick core outside the through passage',piece,BASE,5.16,brick)
    prism('Continuous upper library mass',ring,5.16,EAVE,brick)
    prism('Flat roof surface',ring,EAVE-.04,EAVE+.045,membrane)
    for i,(a,b) in enumerate(zip(ring,ring[1:]+ring[:1])):
        mid=(a+b)*.5
        # The passage portals have their own frames. Avoid covering the opening with trim.
        if min(abs(side(a)),abs(side(b)),abs(side(mid)))<opening+1.15 and (mid-walk_start).dot(forward)>-5 and (mid-walk_end).dot(forward)<5:
            continue
        library_frontage(a,b,(mid.y<-17),mats)

    hall_length=(walk_end-walk_start).length
    portal_width=8.05
    gabled_portal('Spokane Lane gates',walk_start-forward*.12,forward,portal_width,hall_length+.24,
                  15.0,RIDGE,stone,brick,roof,glass,metal)
    for origin,direction in ((walk_start,-forward),(walk_end,forward)):
        a=origin-cross*portal_width*.50+direction*.095
        b=origin+cross*portal_width*.50+direction*.095
        xyz,_,_=frame(a,b)
        if direction.dot(Vector((xyz(0,1,0)[0]-a.x,xyz(0,1,0)[1]-a.y)))<0:
            xyz,_,_=frame(b,a)
        for u in (1.30,portal_width-1.30):
            block('Portal brick pier',xyz,u,.07,2.60,1.93,.70,5.20,brick,True)
            block('Portal stone pier base',xyz,u,.148,.55,2.01,.77,1.06,stone)
            narrow_pinnacle(xyz,u,.09,15.20,stone)
        block('Portal soldier-course header',xyz,portal_width/2,.17,5.47,portal_width,.34,.61,brick,True)
        for level in (7.15,10.51,13.18):
            block('Glazing above arcade deck',xyz,portal_width/2,.16,level,5.25,.25,2.78,glass)
            for i in range(7):
                block('Glazed arcade vertical mullion',xyz,portal_width/2+(i-3)*.82,.33,level,.08,.13,2.84,metal)
            diamond_band(xyz,portal_width/2-2.62,5.24,level-1.43,metal,shade)
    # The south wing is flat-topped. The tall double-gabled reading-room end sits on its own step.
    base=authored_ring[7]
    inward=(authored_ring[8]-base).normalized()
    front=(authored_ring[6]-base).normalized()
    origin=base+front*1.35+inward*1.1
    gabled_portal('Paired roof of east reading room',origin,front,7.0,12.0,EAVE,23.05,stone,brick,roof,None,metal)
    gabled_portal('Adjacent east reading-room gable',origin+inward*5.95,front,6.2,11.5,
                 EAVE,22.2,stone,brick,roof,None,metal)
    # Back-of-house and roof fixtures, placed below the skyline except the brick stack.
    box('Brick roof stack',(19.3,-2.2,18.02),(1.39,1.68,4.19),brick,True)
    box('Stack stone cap',(19.3,-2.2,20.17),(1.58,1.88,.19),stone)
    for x,y in ((7,-15),(15,-23),(23,-28)):
        box('Setback mechanical screened box',(x,y,EAVE+.69),(4.4,3.2,1.22),metal)
    for i in range(5):
        a=walk_start.lerp(walk_end,(i+.5)/5)
        box('Arcade underside ceiling light',(a.x,a.y,5.02),(.62,.29,.08),stone)


def render(scene,path,position,target,scale):
    if scene.camera is None:
        bpy.ops.object.camera_add()
        scene.camera=bpy.context.object
    camera=scene.camera
    camera.location=position
    camera.rotation_euler=(Vector(target)-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.type='ORTHO'
    camera.data.ortho_scale=scale
    scene.render.engine='BLENDER_WORKBENCH'
    scene.display.shading.color_type='TEXTURE'
    scene.display.shading.show_cavity=True
    scene.display.shading.cavity_type='BOTH'
    scene.display.shading.background_type='WORLD'
    if scene.world is None:
        scene.world=bpy.data.worlds.new('Review backdrop')
    scene.world.color=(.21,.24,.30)
    scene.render.resolution_x=1300
    scene.render.resolution_y=840
    scene.render.filepath=str(path)
    bpy.ops.render.render(write_still=True)


def main(out,review):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    center,ring=footprint(OSM_ID)
    scene['campus_model']='Allen Library'
    scene['osm_way']=str(OSM_ID)
    scene['map_center']=center
    scene['reference_urls']='\n'.join(REFERENCES)
    build(center,ring)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'allen-library.blend'),compress=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active=bpy.context.selected_objects[0]
    bpy.ops.object.join()
    bpy.context.object.name='Allen Library original exterior'
    bpy.ops.export_scene.gltf(filepath=str(out/'allen-library.glb'),export_format='GLB')
    review.mkdir(parents=True,exist_ok=True)
    render(scene,review/'allen-library-hub-yard.png',(106,-31,37),(0,-11,8),122)
    render(scene,review/'allen-library-west-arcade.png',(-97,34,29),(0,-12,9),122)
    render(scene,review/'allen-library-spokane-lane.png',(-27,30,4.0),(-11,25,5.2),33)
    print('Allen Library:',center)


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    main(*(Path(arg).resolve() for arg in args))
