"""Generate original, stylized UW preview assets in Blender. Run with --background --python."""
import bpy
import math
import random
from pathlib import Path
from mathutils import Vector

OUT=Path("assets/generated")
OUT.mkdir(parents=True,exist_ok=True)
rng=random.Random(42)

def material(name,color,roughness=.8):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*color,1)
    m.use_nodes=True
    bs=m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value=(*color,1)
    bs.inputs["Roughness"].default_value=roughness
    return m

def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)

def finish(name,mat):
    ob=bpy.context.object
    ob.name=name
    ob.data.materials.append(mat)
    return ob

def box(name,loc,size,mat,bevel=.0,angle=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    ob=finish(name,mat);ob.dimensions=size;ob.rotation_euler[2]=angle
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bevel:
        mod=ob.modifiers.new("Soft masonry edges","BEVEL");mod.width=bevel;mod.segments=2
        ob.modifiers.new("Weighted normals","WEIGHTED_NORMAL")
    return ob

def branch(a,b,r1,r2,mat):
    v=Vector(b)-Vector(a)
    bpy.ops.mesh.primitive_cone_add(vertices=10,radius1=r1,radius2=r2,depth=v.length,location=(Vector(a)+Vector(b))/2)
    ob=finish("Branch",mat)
    ob.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    return ob

def export(name):
    bpy.ops.object.select_all(action='DESELECT')
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    if meshes:
        for ob in meshes:ob.select_set(True)
        bpy.context.view_layer.objects.active=meshes[0]
        if len(meshes)>1:bpy.ops.object.join()
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+".glb")),export_format='GLB',use_selection=True,export_apply=True)

def tree():
    clear()
    bark=material("Warm gray bark",(.21,.12,.085))
    petals=[material("Blossom "+str(i),c) for i,c in enumerate([(.96,.55,.67),(1,.76,.82),(.98,.88,.88),(.83,.33,.48)])]
    branch((0,0,0),(.15,.05,3.2),.32,.19,bark)
    for i in range(9):
        angle=i*2.39996
        end=(math.cos(angle)*rng.uniform(1.3,2.8),math.sin(angle)*rng.uniform(1.3,2.8),rng.uniform(4.0,5.5))
        branch((.12,.02,2.0+i*.12),end,.12,.035,bark)
        for j in range(7):
            p=tuple(end[k]+rng.uniform(-.9,.9) for k in range(3))
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=rng.uniform(.65,1.15),location=p)
            ob=finish("Blossom cluster",petals[(i+j)%4])
            ob.scale=(1.1,.95,.72)
            for poly in ob.data.polygons: poly.use_smooth=True
    export("cherry-tree")

def arch(name,x,y,z,w,h,depth,mat):
    # Pointed arch silhouette, local X/Z plane, extruded along Y.
    pts=[(-w/2,0),(w/2,0),(w/2,h*.62),(w*.38,h*.79),(w*.20,h*.91),(0,h),(-w*.20,h*.91),(-w*.38,h*.79),(-w/2,h*.62)]
    n=len(pts)
    verts=[(x+px,y+dy,z+pz) for dy in (-depth/2,depth/2) for px,pz in pts]
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
    ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob);ob.data.materials.append(mat)

def hall():
    clear()
    stone=material("Warm sandstone",(.57,.46,.34))
    trim=material("Pale limestone",(.83,.75,.61))
    glass=material("Blue gray glass",(.075,.16,.22),.26)
    roof=material("Slate roof",(.12,.17,.22))
    box("Hall masonry",(0,0,4),(16,7,8),stone,.07)
    for side in (-1,1):
        y=side*3.54
        for x in (-6,-3,0,3,6):
            arch("Limestone surround",x,y,1.2,1.9,4.9,.22,trim)
            arch("Pointed window",x,y+side*.13,1.46,1.48,4.39,.15,glass)
            box("Stone mullion",(x,y+side*.23,3.3),(.10,.12,3.7),trim)
        for x in (-7.5,-4.5,-1.5,1.5,4.5,7.5):
            box("Buttress",(x,y+side*.19,3.7),(.37,.65,7.4),trim,.04)
        box("Cornice",(0,y,7.8),(16.3,.45,.35),trim,.04)
    verts=[(-8,-3.8,8),(8,-3.8,8),(8,3.8,8),(-8,3.8,8),(-8,0,11),(8,0,11)]
    mesh=bpy.data.meshes.new("Gable");mesh.from_pydata(verts,[],[(0,1,5,4),(3,4,5,2),(0,4,3),(1,2,5),(0,3,2,1)]);mesh.update()
    ob=bpy.data.objects.new("Slate gabled roof",mesh);bpy.context.collection.objects.link(ob);ob.data.materials.append(roof)
    export("gothic-hall")

tree()
hall()

def shell_mesh(name,points,z0,height,wallmat,roofmat):
    n=len(points);verts=[(x,y,z0) for x,y in points]+[(x,y,z0+height) for x,y in points]
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    for i in range(n):
        j=(i+1)%n;faces.append((i,j,j+n,i+n))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.materials.append(wallmat);mesh.materials.append(roofmat);mesh.update()
    for idx,poly in enumerate(mesh.polygons):poly.material_index=1 if idx==1 else 0
    ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob);return ob

def arch_wall(name,cx,cy,z0,w,h,depth,angle,offset,mat):
    pts=[(-w/2,0),(w/2,0),(w/2,h*.64),(w*.42,h*.82),(0,h),(-w*.42,h*.82),(-w/2,h*.64)]
    co,si=math.cos(angle),math.sin(angle);verts=[]
    for side in (-depth/2,depth/2):
        for px,pz in pts:
            py=offset+side;verts.append((cx+px*co-py*si,cy+px*si+py*co,z0+pz))
    n=len(pts);faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    for i in range(n):j=(i+1)%n;faces.append((i,j,j+n,i+n))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.materials.append(mat);mesh.update()
    ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob);return ob

def roof_cap(points,z,height,mat,scale=1.04):
    cx=sum(x for x,y in points)/len(points);cy=sum(y for x,y in points)/len(points)
    pts=[(cx+(x-cx)*scale,cy+(y-cy)*scale) for x,y in points]
    n=len(pts);verts=[(x,y,z) for x,y in pts]+[(x,y,z+height) for x,y in pts]
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    for i in range(n):j=(i+1)%n;faces.append((i,j,j+n,i+n))
    mesh=bpy.data.meshes.new("Roof overhang");mesh.from_pydata(verts,[],faces);mesh.materials.append(mat);mesh.update()
    ob=bpy.data.objects.new("Roof overhang",mesh);bpy.context.collection.objects.link(ob);return ob

def landmark_geometry(building):
    meta=building["landmark"];kind=meta["type"];name=meta["name"]
    raw=building["points"]
    if len(raw)>3 and raw[0]==raw[-1]:raw=raw[:-1]
    cx=sum(p[0] for p in raw)/len(raw);cy=sum(p[1] for p in raw)/len(raw)
    pts=[(p[0]-cx,cy-p[1]) for p in raw]
    area=sum(pts[i][0]*pts[(i+1)%len(pts)][1]-pts[(i+1)%len(pts)][0]*pts[i][1] for i in range(len(pts)))
    if area<0:pts.reverse()
    tags=building.get("tags",{});levels=float(str(tags.get("building:levels",0) or 0).replace("m","").strip() or 0);tagged=float(str(tags.get("height",0) or 0).replace("m","").strip() or 0)
    if kind=="suzzallo":height=tagged if tagged>0 else max(26,levels*4.6)
    elif kind=="timber":height=tagged if tagged>0 else max(19,levels*3.9)
    else:height=tagged if tagged>0 else max(16,levels*4)
    if kind=="suzzallo":
        brick=material("Suzzallo warm brown brick",(.34,.22,.16))
        stone=material("Suzzallo pale limestone",(.72,.65,.53))
        glass=material("Suzzallo dark blue glazing",(.055,.12,.18),.24)
        roof=material("Suzzallo slate",(.12,.16,.20))
        shell_mesh("Suzzallo masonry shell",pts,0,height,brick,roof)
        longest=max(range(len(pts)),key=lambda i:math.dist(pts[i],pts[(i+1)%len(pts)]))
        for i in range(len(pts)):
            a=pts[i];b=pts[(i+1)%len(pts)];dx=b[0]-a[0];dy=b[1]-a[1];length=math.hypot(dx,dy)
            if length<3:continue
            angle=math.atan2(dy,dx);nx=math.sin(angle);ny=-math.cos(angle)
            bays=max(1,int(length/5.3));bay=length/bays;floors=max(3,int(height/5.0))
            box("Limestone belt course",((a[0]+b[0])/2-nx*.16,(a[1]+b[1])/2-ny*.16,height*.36),(length,.28,.30),stone,angle=angle)
            box("Limestone cornice",((a[0]+b[0])/2-nx*.2,(a[1]+b[1])/2-ny*.2,height-.45),(length,.42,.55),stone,angle=angle)
            for j in range(bays):
                t=(j+.5)*bay;px=a[0]+dx*t/length;py=a[1]+dy*t/length
                for f in range(floors):
                    z0=1.2+f*(height-3.0)/floors;wh=min(4.5,(height-4.0)/floors*.9);ww=min(3.4,bay*.62)
                    arch_wall("Pointed limestone window surround",px,py,z0,ww+.42,wh+.35,.20,angle,-.24,stone)
                    arch_wall("Deep blue arched glazing",px,py,z0+.12,ww,wh,.08,angle,-.37,glass)
                    box("Window mullion",(px-nx*.44,py-ny*.44,z0+wh*.47),(.09,.12,wh*.78),stone,angle=angle)
                    box("Window transom",(px-nx*.45,py-ny*.45,z0+wh*.58),(ww*.72,.12,.09),stone,angle=angle)
                # Deep stone piers / buttresses at bay divisions.
                if j%2==0:
                    qx=a[0]+dx*j*bay/length;qy=a[1]+dy*j*bay/length
                    box("Gothic buttress",(qx-nx*.32,qy-ny*.32,height*.43),(.62,.82,height*.82),stone,bevel=.04,angle=angle)
        # Main covered arched entry on the longest street-facing facade.
        a=pts[longest];b=pts[(longest+1)%len(pts)];dx=b[0]-a[0];dy=b[1]-a[1];length=math.hypot(dx,dy);angle=math.atan2(dy,dx);nx=math.sin(angle);ny=-math.cos(angle);x=(a[0]+b[0])/2;y=(a[1]+b[1])/2
        arch_wall("Suzzallo monumental entry stone arch",x,y,.15,5.0,5.8,.28,angle,-.34,stone)
        arch_wall("Suzzallo glazed entry",x,y,.28,3.8,5.2,.10,angle,-.52,glass)
        box("Entry stone lintel",(x-nx*.55,y-ny*.55,6.0),(5.4,.5,.42),stone,angle=angle)
        roof_cap(pts,height-.12,.34,roof,1.015)
        for x,y in pts:
            box("Roofline pinnacle",(x,y,height+.65),(.65,.65,1.3),stone,bevel=.05)
    elif kind=="timber":
        concrete=material("Northlake concrete podium",(.48,.49,.47))
        panel=material("Northlake warm timber",(.52,.32,.17))
        glass=material("Northlake blue neutral glass",(.12,.22,.27),.20)
        metal=material("Northlake dark steel",(.12,.15,.17),.34)
        cladding=material("Northlake gray fiber cement",(.48,.49,.48))
        podium=4.0;floors=5;fh=(height-podium)/floors
        shell_mesh("Northlake shared concrete podium",pts,0,podium,concrete,concrete)
        shell_mesh("Northlake upper timber and glass volume",pts,podium,height-podium,cladding,metal)
        for i in range(len(pts)):
            a=pts[i];b=pts[(i+1)%len(pts)];dx=b[0]-a[0];dy=b[1]-a[1];length=math.hypot(dx,dy)
            if length<3:continue
            angle=math.atan2(dy,dx);nx=math.sin(angle);ny=-math.cos(angle)
            bays=max(1,int(length/3.2));bay=length/bays
            for j in range(bays):
                t=(j+.5)*bay;x=a[0]+dx*t/length;y=a[1]+dy*t/length
                for f in range(floors):
                    z0=podium+f*fh
                    box("Floor timber beam",(x-nx*.16,y-ny*.16,z0+.18),(bay,.34,.34),panel,angle=angle)
                    box("Glazed facade",(x-nx*.12,y-ny*.12,z0+fh*.54),(bay*.83,.12,fh*.72),glass,angle=angle)
                    box("Dark metal mullion",(x-nx*.23,y-ny*.23,z0+fh*.53),(.09,.15,fh*.78),metal,angle=angle)
                    if j%3==0:
                        box("Exposed glulam column",(x-nx*.24,y-ny*.24,z0+fh*.5),(.24,.34,fh*.95),panel,angle=angle)
                    if j%4==1:
                        p1=(x-dx/length*bay*.32-nx*.28,y-dy/length*bay*.32-ny*.28,z0+.30)
                        p2=(x+dx/length*bay*.32-nx*.28,y+dy/length*bay*.32-ny*.28,z0+fh-.25)
                        branch(p1,p2,.065,.065,metal);branch((p1[0],p1[1],p2[2]),(p2[0],p2[1],p1[2]),.065,.065,metal)
                    if f in (1,3) and j%3==1:
                        box("Terrace glass guard",(x-nx*.32,y-ny*.32,z0+.68),(bay*.72,.08,.95),glass,angle=angle)
                box("Podium storefront glazing",(x-nx*.16,y-ny*.16,2.2),(bay*.82,.13,3.0),glass,angle=angle)
        roof_cap(pts,height-.12,.48,panel,1.045)
    else:
        wall=material("UW stone",(.56,.52,.45));glass=material("UW glass",(.08,.18,.22),.25);roof=material("UW roof",(.18,.21,.24))
        shell_mesh(name+" shell",pts,0,height,wall,roof)
        for i in range(len(pts)):
            a=pts[i];b=pts[(i+1)%len(pts)];dx=b[0]-a[0];dy=b[1]-a[1];length=math.hypot(dx,dy)
            if length<3:continue
            angle=math.atan2(dy,dx);nx=math.sin(angle);ny=-math.cos(angle);bays=max(1,int(length/4));bay=length/bays
            for j in range(bays):
                x=a[0]+dx*(j+.5)*bay/length;y=a[1]+dy*(j+.5)*bay/length
                for f in range(max(2,int(height/4))):
                    z0=1+f*height/max(2,int(height/4));box("Window",(x-nx*.12,y-ny*.12,z0+1.2),(bay*.55,.1,2.4),glass,angle=angle)
    return {'osm_id':building['id'],'name':name,'type':kind,'file':('suzzallo-library.glb' if kind=='suzzallo' else 'northlake-commons.glb' if kind=='timber' else 'uw-landmark-'+str(building['id'])+'.glb'),'center':[round(cx,3),round(cy,3)],'height':round(height,2)}

def build_landmarks():
    import json
    source=Path('data/world.json')
    if not source.exists():raise RuntimeError('Real OSM world.json is required to build landmark GLBs')
    world=json.loads(source.read_text());models=[]
    for building in world.get('buildings',[]):
        if not building.get('landmark'):continue
        clear();models.append(landmark_geometry(building));export(Path(models[-1]['file']).stem)
    if not models:raise RuntimeError('No matched landmark footprints; run tools/match_landmarks.py first')
    (OUT/'landmarks.json').write_text(json.dumps({'models':models,'coordinateSystem':'UW local metres','source':'OSM building footprints + Mapillary photo evidence; model geometry is photo-guided approximation'},indent=2)+'\n')
    print('Generated footprint-specific landmark GLBs:',models)

build_landmarks()
print("Generated original preview GLB and landmark assets:",OUT)
