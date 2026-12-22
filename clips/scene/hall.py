"""ฉากห้องจำลองของคลิป ๓๓ ปาง (Blender / Cycles) — ภาพประกอบ ไม่ใช่ภายในตำหนักจริง

  python hall.py bg    out.png            ฉากหลังเบลอ ใช้ร่วมกันทุกปาง
  python hall.py table out.png statue.webp แท่นพร้อมเงาและเงาสะท้อนขององค์ (พื้นหลังโปร่ง) ทำต่อปาง
  ตัวเลือก: --scale 1.0  --spp 96

หน่วยเป็นเมตร องค์สูง 1.0 ม. ตั้งที่ (0,0,0)  กล้องอยู่ (0,-3,.85) มองขนานพื้น
ภาพครอบคลุมที่ระนาบองค์: แท่น 1.575×2.8 ม.  ฉากหลัง 1.969×3.5 ม. กลางภาพอยู่ที่ z=0 (real.js ใช้เลขชุดนี้)
"""
import bpy, sys, math, random
from mathutils import Vector
mode, out = sys.argv[1], sys.argv[2]
def opt(k, d):
    return type(d)(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
SC, SPP = opt('--scale', 1.0), opt('--spp', 96)
CAM = (0, -3.0, .85); COVER = 3.5 if mode == 'bg' else 2.8
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

# ---------- วัสดุ ----------
def mat(name, color, rough=.5, metal=0, coat=0, bump=0, bscale=40, vary=0, emit=None, es=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .08
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = es
    if bump or vary:
        tc = n.new('ShaderNodeTexCoord'); nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = bscale; nz.inputs['Detail'].default_value = 8
        l.new(tc.outputs['Object'], nz.inputs['Vector'])
        if bump:
            bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .004
            l.new(nz.outputs[0], bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
        if vary:
            mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'
            mx.inputs[6].default_value = (*[c * (1 - vary) for c in color], 1); mx.inputs[7].default_value = (*[min(1, c * (1 + vary)) for c in color], 1)
            l.new(nz.outputs[0], mx.inputs[0]); l.new(mx.outputs[2], b.inputs['Base Color'])
    return m

def wood(name, dark, light, rough=.25, coat=.6):
    m = mat(name, dark, rough, 0, coat); n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.2, 14, 14)
    nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3; nz.inputs['Detail'].default_value = 10; nz.inputs['Distortion'].default_value = 1.2
    rp = n.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = .35; rp.color_ramp.elements[1].position = .7
    rp.color_ramp.elements[0].color = (*dark, 1); rp.color_ramp.elements[1].color = (*light, 1)
    l.new(tc.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], nz.inputs['Vector']); l.new(nz.outputs[0], rp.inputs[0]); l.new(rp.outputs[0], b.inputs['Base Color'])
    bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .08; bp.inputs['Distance'].default_value = .002
    l.new(nz.outputs[0], bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
    return m

RED = mat('plaster', (.23, .018, .014), .62, bump=.35, bscale=26, vary=.22)
LACQ = mat('lacquer', (.10, .010, .008), .28, coat=.8, bump=.05, bscale=9, vary=.2)
GOLD = mat('gold', (.80, .50, .17), .42, .55, bump=.25, bscale=60)
WOOD = wood('wood', (.020, .007, .004), (.075, .026, .012))
STONE = mat('stone', (.05, .035, .03), .22, coat=.3, bump=.05, bscale=6, vary=.4)
GLOW = mat('glow', (0, 0, 0), 1, emit=(1, .42, .11), es=.30)
LAMP = mat('lamp', (0, 0, 0), 1, emit=(1, .45, .13), es=2.2)

# ---------- รูปทรง ----------
BG, TB = [], []
def add(o, m, grp, bev=0, smooth=False):
    o.data.materials.append(m) if hasattr(o.data, 'materials') else None
    if bev: x = o.modifiers.new('b', 'BEVEL'); x.width = bev; x.segments = 4
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    grp.append(o); return o
def box(c, s, m, grp, bev=.004, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot); o = bpy.context.object; o.scale = s
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return add(o, m, grp, bev)
def cyl(c, r, h, m, grp, rot=(0, 0, 0), bev=0, v=96):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=c, rotation=rot, vertices=v); return add(bpy.context.object, m, grp, bev, True)
def torus(c, R, r, m, grp, rot=(math.pi / 2, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(location=c, rotation=rot, major_radius=R, minor_radius=r, major_segments=160, minor_segments=24); return add(bpy.context.object, m, grp, 0, True)

# ผนังมีช่องหน้าต่างกลม ลายฉลุไม้ แสงอุ่นจากด้านหลัง
WY, WZ, WR = 2.3, .80, .82
box((0, WY + .1, .6), (9, .2, 6), RED, BG, 0); wall = BG[-1]
cut = cyl((0, WY, WZ), WR, 1.2, RED, [], (math.pi / 2, 0, 0)); cut.hide_render = True; cut.hide_set(True)
bm = wall.modifiers.new('hole', 'BOOLEAN'); bm.object = cut; bm.operation = 'DIFFERENCE'
torus((0, WY - .02, WZ), WR + .015, .045, GOLD, BG); torus((0, WY - .02, WZ), WR + .13, .014, GOLD, BG)
box((0, WY + .75, WZ), (3, .02, 3), GLOW, BG, 0)
st = .205
for i in range(-4, 5):
    h = math.sqrt(max(0, WR**2 - (i * st)**2)) * 2
    if h < .1: continue
    box((i * st, WY + .08, WZ), (.030, .04, h), WOOD, BG); box((0, WY + .10, WZ + i * st), (h, .04, .030), WOOD, BG)
for i in range(-4, 5):
    for j in range(-4, 5):
        if (i + j) % 2 == 0 and math.hypot(i, j) * st < WR - .12:
            box((i * st, WY + .06, WZ + j * st), (.10, .03, .10), WOOD, BG, .003, (0, math.pi / 4, 0))
# เสาลงรักคาดทอง สองข้าง และคานบน
for sx in (-1, 1):
    cyl((sx * 1.28, 1.35, .6), .15, 6, LACQ, BG)
    for z in (-.55, -.45, 1.95, 2.05): torus((sx * 1.28, 1.35, z), .152, .012, GOLD, BG, (0, 0, 0))
    # โคมไฟฟ้าทรงกลมแขวน (ตำหนักไม่จุดธูปเทียน จึงไม่มีเทียนในฉาก)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.085, location=(sx * .80, 1.75, 1.45), segments=48, ring_count=24); add(bpy.context.object, LAMP, BG, 0, True)
    torus((sx * .80, 1.75, 1.45), .088, .008, GOLD, BG, (0, 0, 0)); cyl((sx * .80, 1.75, 2.33), .005, 1.6, GOLD, BG)
box((0, 1.4, 2.35), (5, .22, .3), LACQ, BG, .01); box((0, 1.285, 2.23), (5, .02, .03), GOLD, BG)
box((0, 1, -1.6), (9, 9, .1), STONE, BG, 0)

# แท่น: ไม้ลงรักเงา ขอบทอง แผงหน้ามีกรอบทอง
TW, TF, TBk = 1.24, -.36, .42
box((0, (TF + TBk) / 2, -.03), (TW, TBk - TF, .06), WOOD, TB, .012)
box((0, TF + .012, -.085), (TW - .06, .02, .03), GOLD, TB, .006)
box((0, TF + .06, -.85), (TW - .10, .06, 1.5), LACQ, TB, .006)
for z in (-.165, -1.30): box((0, TF + .022, z), (TW - .24, .014, .010), GOLD, TB, .003)
for sx in (-1, 1): box((sx * (TW / 2 - .12), TF + .022, -.7325), (.010, .014, 1.145), GOLD, TB, .003)
for sx in (-1, 1): box((sx * (TW / 2 - .035), TF + .035, -.85), (.07, .07, 1.5), WOOD, TB, .01)

# ---------- แสง: ไฟหลักอุ่นจากซ้ายบน ไฟขอบจากขวาหลัง ----------
def area(loc, tgt, size, power, col):
    d = bpy.data.lights.new('a', 'AREA'); d.size = size; d.energy = power; d.color = col
    o = bpy.data.objects.new('a', d); S.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_glossy = False; return o
area((-1.5, -1.7, 2.3), (0, 0, .35), .55, 62, (1, .80, .58))
area((1.7, .9, 1.7), (0, 0, .5), .5, 24, (1, .62, .32))
area((-.9, -2.6, .2), (0, -.3, -.8), 1.2, 20, (1, .74, .52))
area((-1.0, .9, 2.2), (-.7, 2.3, .8), .8, 16, (1, .55, .28)); area((1.0, .9, 2.2), (.7, 2.3, .8), .8, 16, (1, .55, .28))
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .02, .014, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .5

# ---------- องค์ (เฉพาะเงาและเงาสะท้อนบนแท่น ตัวองค์วาดจากภาพถ่ายในหน้าคลิป) ----------
if mode == 'table':
    from PIL import Image
    src = sys.argv[3]; im = Image.open(src).convert('RGBA'); png = out + '.statue.png'; im.save(png)
    ar = im.width / im.height; a = im.getchannel('A').crop((0, int(im.height * .93), im.width, int(im.height * .96))).getbbox()
    br = (a[2] - a[0]) / im.height / 2; bx = ((a[0] + a[2]) / 2 / im.width - .5) * ar
    drop = .85 * 3 / (3 - br) - .85       # ขอบหน้าของฐานอยู่ใกล้กล้องกว่าแกนองค์
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, .5 - drop), rotation=(math.pi / 2, 0, 0)); o = bpy.context.object; o.scale = (ar, 1, 1)
    m = mat('photo', (.8, .8, .8), .5); n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(png); l.new(t.outputs[0], b.inputs['Base Color']); l.new(t.outputs[1], b.inputs['Alpha'])
    o.data.materials.append(m); o.visible_camera = False
    POR = mat('porcelain', (.75, .72, .68), .3)
    c = cyl((bx, 0, .035), br * .985, .07, POR, []); c.visible_camera = False
    c2 = cyl((bx, 0, .12), br * .93, .12, POR, []); c2.visible_camera = False
    c3 = cyl((bx, 0, .55), br * .45, .75, POR, []); c3.visible_camera = False; c3.visible_glossy = False
    for x in BG: x.visible_camera = False
else:
    for x in TB: x.hide_render = True

# ---------- กล้อง ----------
cd = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cd); S.collection.objects.link(co); S.camera = co
co.location = CAM; co.rotation_euler = (math.pi / 2, 0, 0)
cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 24; cd.lens = 24 * 3 / COVER; cd.shift_y = -.85 / COVER
if mode == 'bg': cd.dof.use_dof = True; cd.dof.focus_distance = 3; cd.dof.aperture_fstop = .32; cd.dof.aperture_blades = 9
R = S.render; R.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'
S.cycles.max_bounces = 6; S.cycles.device = 'CPU'
R.resolution_x, R.resolution_y = int(1512 * SC), int(2688 * SC); R.resolution_percentage = 100
R.film_transparent = mode == 'table'
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = opt('--exp', 0.0)
R.image_settings.file_format = 'PNG'; R.image_settings.color_mode = 'RGBA' if mode == 'table' else 'RGB'; R.filepath = out
bpy.ops.render.render(write_still=True)
