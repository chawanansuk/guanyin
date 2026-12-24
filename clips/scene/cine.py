"""คลิปแบบภาพยนตร์: องค์เป็นรูปทรงสามมิติ (นูนจากภาพถ่าย) ในห้องจำลอง กล้องเคลื่อนจริง มีระยะชัดจริง
ภาพประกอบ ไม่ใช่ภายในตำหนักจริง · ไม่มีธูปเทียนในฉาก · ผิวองค์มาจากภาพถ่าย ไม่ได้วาดใหม่

  python cine.py prep  <ตอน>                 คำนวณความนูนจาก assets/statue.webp → .out/height.npy, .out/detail.png
  python cine.py still <ตอน> t1,t2,...       ภาพลองที่เวลา t (วินาที) → .out/cg-still/
  python cine.py anim  <ตอน> f0 f1 [step]    เรนเดอร์เฟรม f0..f1-1 → .out/cg/00000.jpg
  ตัวเลือก: --w 720 --spp 48
ช็อตและกล้องอยู่ใน <ตอน>/shots.json (ไฟล์เดียวกับที่หน้าเว็บของคลิปใช้วางตัวหนังสือ)
"""
import sys, os, json, math, numpy as np
mode, ep = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__)); EP = os.path.join(HERE, '..', ep); OUT = os.path.join(EP, '.out')
def opt(k, d):
    return type(d)(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
STEP = 5            # ระยะตาข่าย (พิกเซลของภาพองค์)
DEPTH = .105        # ความหนาด้านหน้าสูงสุด เทียบความสูงองค์ 1.0

if mode == 'prep':
    from PIL import Image
    from scipy.ndimage import gaussian_filter as G, zoom, binary_erosion
    im = np.asarray(Image.open(os.path.join(EP, 'assets', 'statue.webp')).convert('RGBA')).astype(np.float32) / 255
    A, L = im[..., 3], im[..., :3].mean(-1); H, W = A.shape
    q = 6; pad = 4
    a = np.pad(zoom(A, 1 / q, order=1) > .5, pad); u = np.zeros(a.shape, np.float32)
    for _ in range(3000):
        u = np.where(a, (np.roll(u, 1, 0) + np.roll(u, -1, 0) + np.roll(u, 1, 1) + np.roll(u, -1, 1)) / 4 + 1, 0)
    base = np.sqrt(u)[pad:-pad, pad:-pad]
    base = zoom(base, (H / base.shape[0], W / base.shape[1]), order=3)[:H, :W]; base = G(np.clip(base, 0, None), 9)
    base /= base.max()
    m = A > .9; w = G(m.astype(np.float32), 14) + 1e-4; fill = G(np.where(m, L, 0), 14) / w; Lf = np.where(m, L, fill)
    ref = G(Lf, 9); Lf = np.minimum(Lf, ref + .035)                       # จุดสะท้อนแสงไม่ใช่ส่วนนูน
    mid = sum(k * (G(Lf, s) - G(Lf, s * 3)) for s, k in ((6, .9), (14, 1.2), (30, 1.0)))     # รอยพับใหญ่: ขยับรูปทรงจริง
    fine = sum(k * (G(Lf, s) - G(Lf, s * 3)) for s, k in ((1.4, 1.0), (3.2, 1.6)))           # รายละเอียดเล็ก: ใช้เป็นผิวนูน (bump)
    yy, xx = np.mgrid[0:H, 0:W]; fu, fv = json.load(open(os.path.join(EP, 'shots.json'))).get('face', [.5, .1])
    fk = np.exp(-(((xx - fu * W) / (.05 * H)) ** 2 + ((yy - fv * H) / (.06 * H)) ** 2) ** 2)
    h = base + np.clip(mid, -.25, .25) * .13 * np.clip(base * 3, 0, 1) * (1 - .6 * fk); fine = fine * (1 - .7 * fk)
    h = np.clip(h, 0, None) * (A > .5)
    np.save(os.path.join(OUT, 'height.npy'), h[::STEP, ::STEP].astype(np.float32))
    d = np.clip(fine * 2.2 + .5, 0, 1); Image.fromarray((d * 65535).astype(np.uint16)).save(os.path.join(OUT, 'detail.png'))
    from scipy.ndimage import distance_transform_edt, binary_erosion as BE
    # ขอบภาพถ่ายคล้ำกว่าเนื้อองค์ พอมองจากด้านข้างจะยืดเป็นเส้นดำ: ใช้สีจากด้านในถัดเข้ามา 8 พิกเซลแทน
    solid = BE(A > .98, iterations=18); idx = distance_transform_edt(~solid, return_distances=False, return_indices=True)
    rgb = im[..., :3][idx[0], idx[1]]; al = G(BE(A > .6, iterations=2).astype(np.float32), 1.0)
    # ภาพถ่ายแสงแบน: เพิ่มความต่างเฉพาะที่ ให้พระพักตร์และรอยพับชัดขึ้น (ไม่แก้รูปทรง)
    lum = rgb.mean(-1, keepdims=True); loc = sum(k * (lum - G(lum, (sg, sg, 0))) for sg, k in ((5, .7), (16, .5), (45, .2)))
    rgb = np.clip(rgb + loc, 0, 1)
    Image.fromarray((np.dstack([rgb, al]) * 255).astype(np.uint8)).save(os.path.join(OUT, 'tex.png'))
    ys, xs = np.where(A > .5); json.dump({'W': W, 'H': H, 'bbox': [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]}, open(os.path.join(OUT, 'statue.json'), 'w'))
    Image.fromarray((np.dstack([h / h.max()] * 3) * 255).astype(np.uint8)).resize((W // 4, H // 4)).save(os.path.join(OUT, 'height-preview.png'))
    print('prep ok', h.shape, h.max()); sys.exit(0)

import bpy
from mathutils import Vector
SH = json.load(open(os.path.join(EP, 'shots.json'))); FPS = SH['fps']
RW, SPP = opt('--w', 720), opt('--spp', 48)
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
RED = mat('plaster', (.11, .010, .008), .7, bump=.4, bscale=22, vary=.25)
LACQ = mat('lacquer', (.055, .006, .005), .16, coat=1, bump=.03, bscale=7, vary=.25)
GOLD = mat('gold', (.83, .55, .20), .34, .9, bump=.2, bscale=60)
WOOD = mat('wood', (.035, .010, .006), .32, coat=.5, bump=.12, bscale=14, vary=.4)
GLOW = mat('glow', (0, 0, 0), 1, emit=(1, .42, .10), es=SH.get('glow', 2.2))
def _glow():   # แสงหลังหน้าต่างสว่างกลาง จางออกขอบ
    N, Lk = GLOW.node_tree.nodes, GLOW.node_tree.links; b = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord'); gr = N.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'; mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.5, .5, .5)
    mr = N.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = .12; mr.inputs['To Max'].default_value = SH.get('glow', 2.2) * 2.2
    Lk.new(tc.outputs['Object'], mp.inputs[0]); Lk.new(mp.outputs[0], gr.inputs[0]); Lk.new(gr.outputs['Fac'], mr.inputs['Value']); Lk.new(mr.outputs[0], b.inputs['Emission Strength'])
_glow()

def add(o, m, bev=0, smooth=False):
    o.data.materials.append(m)
    if bev: x = o.modifiers.new('b', 'BEVEL'); x.width = bev; x.segments = 3
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    return o
def box(c, s, m, bev=.004, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot); o = bpy.context.object; o.scale = s
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return add(o, m, bev)
def cyl(c, r, h, m, rot=(0, 0, 0), v=96):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=c, rotation=rot, vertices=v); return add(bpy.context.object, m, 0, True)
def torus(c, R, r, m, rot=(math.pi / 2, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(location=c, rotation=rot, major_radius=R, minor_radius=r, major_segments=160, minor_segments=24); return add(bpy.context.object, m, 0, True)

# ---------- องค์: ตาข่ายนูนจากภาพถ่าย ----------
def statue():
    h = np.load(os.path.join(OUT, 'height.npy')); meta = json.load(open(os.path.join(OUT, 'statue.json')))
    W, H = meta['W'], meta['H']; x0, y0, x1, y1 = meta['bbox']; sc = 1.0 / (y1 - y0)          # 1 พิกเซล = sc เมตร
    ny, nx = h.shape; cxp = (x0 + x1) / 2
    jj, ii = np.meshgrid(np.arange(nx), np.arange(ny))
    X = (jj * STEP - cxp) * sc; Z = (y1 - ii * STEP) * sc; D = h * DEPTH / h.max()
    U = (jj * STEP + .5) / W; V = 1 - (ii * STEP + .5) / H
    from scipy.ndimage import binary_dilation
    keep = binary_dilation(h > 0, iterations=2)
    quad = keep[:-1, :-1] | keep[1:, :-1] | keep[:-1, 1:] | keep[1:, 1:]
    qi, qj = np.where(quad); idx = lambda i, j: i * nx + j
    f = np.stack([idx(qi, qj), idx(qi + 1, qj), idx(qi + 1, qj + 1), idx(qi, qj + 1)], 1)
    n = nx * ny
    co = np.concatenate([np.stack([X, -D, Z], -1).reshape(-1, 3), np.stack([X, D * .7 + .002, Z], -1).reshape(-1, 3)])
    faces = np.concatenate([f, f[:, ::-1] + n])
    me = bpy.data.meshes.new('statue'); me.vertices.add(2 * n); me.vertices.foreach_set('co', co.astype(np.float32).ravel())
    me.loops.add(faces.size); me.loops.foreach_set('vertex_index', faces.ravel().astype(np.int32))
    me.polygons.add(len(faces)); me.polygons.foreach_set('loop_start', np.arange(0, faces.size, 4, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(faces), 4, np.int32))
    me.polygons.foreach_set('use_smooth', np.ones(len(faces), bool))
    uv = me.uv_layers.new(name='uv'); UV = np.concatenate([np.stack([U, V], -1).reshape(-1, 2)] * 2)
    uv.data.foreach_set('uv', UV[faces.ravel()].astype(np.float32).ravel()); me.update(); me.validate()
    o = bpy.data.objects.new('statue', me); S.collection.objects.link(o)
    m = bpy.data.materials.new('porcelain'); m.use_nodes = True; N, Lk = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']
    tex = N.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(os.path.join(OUT, 'tex.png')); tex.extension = 'CLIP'
    det = N.new('ShaderNodeTexImage'); det.image = bpy.data.images.load(os.path.join(OUT, 'detail.png')); det.image.colorspace_settings.name = 'Non-Color'; det.extension = 'EXTEND'
    P = SH.get('porcelain', {})
    hsv = N.new('ShaderNodeHueSaturation'); hsv.inputs['Saturation'].default_value = P.get('sat', .4); hsv.inputs['Value'].default_value = P.get('value', 1.12)
    gam = N.new('ShaderNodeGamma'); gam.inputs['Gamma'].default_value = P.get('gamma', 1.45)
    Lk.new(tex.outputs['Color'], gam.inputs['Color']); Lk.new(gam.outputs[0], hsv.inputs['Color']); Lk.new(hsv.outputs[0], b.inputs['Base Color'])
    ramp = N.new('ShaderNodeMapRange'); ramp.inputs['From Min'].default_value = .35; ramp.inputs['From Max'].default_value = .65
    Lk.new(tex.outputs['Alpha'], ramp.inputs['Value'])
    if '--opaque' not in sys.argv: Lk.new(ramp.outputs[0], b.inputs['Alpha'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = P.get('bump', .12); bp.inputs['Distance'].default_value = .006
    Lk.new(det.outputs['Color'], bp.inputs['Height']); Lk.new(bp.outputs[0], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = P.get('rough', .42); b.inputs['Coat Weight'].default_value = P.get('coat', .3); b.inputs['Coat Roughness'].default_value = P.get('coat_rough', .2)
    Lk.new(hsv.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = P.get('self', .12)
    b.inputs['Subsurface Weight'].default_value = P.get('sss', .0); b.inputs['Subsurface Radius'].default_value = (.03, .02, .015); b.inputs['Subsurface Scale'].default_value = 1
    o.data.materials.append(m); return o
ST = statue()

# ---------- ห้อง ----------
T = SH.get('set', {})
WY = T.get('wall_y', 2.6); WZ = T.get('win_z', .78); WR = T.get('win_r', .95)
wall = box((0, WY + .1, 1.2), (12, .2, 8), RED, 0)
cut = cyl((0, WY, WZ), WR, 1.2, RED, (math.pi / 2, 0, 0)); cut.hide_render = True
bm = wall.modifiers.new('hole', 'BOOLEAN'); bm.object = cut; bm.operation = 'DIFFERENCE'
torus((0, WY - .02, WZ), WR + .02, .05, GOLD); torus((0, WY - .02, WZ), WR + .16, .015, GOLD)
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, WY + .8, WZ + .1), rotation=(math.pi / 2, 0, 0)); gp = bpy.context.object; gp.scale = (2.6, 2.6, 1); gp.data.materials.append(GLOW)
g = .24                                                            # ลายฉลุไม้ตารางขัดแตะ
for k in range(-4, 5):
    box((k * g, WY + .05, WZ), (.022, .03, 2 * WR + .1), WOOD, .002); box((0, WY + .06, WZ + k * g), (2 * WR + .1, .03, .022), WOOD, .002)
# แท่นไม้ลงรัก ขอบทอง
box((0, .05, -.035), (1.9, 1.1, .07), LACQ, .008); box((0, .05, -.085), (1.84, 1.04, .03), GOLD, .004)
box((0, .05, -.45), (1.78, .98, .7), LACQ, .006)
box((0, -.445, -.3), (1.2, .012, .34), GOLD, .003); box((0, -.452, -.3), (1.14, .012, .28), LACQ, .003)
# เสาไม้สองข้าง ลึกเข้าไปด้านหลัง ให้เห็นระยะเมื่อกล้องเคลื่อน
for sx in (-1, 1):
    cyl((sx * 1.55, 1.25, 1.2), .11, 6, LACQ, v=48); cyl((sx * 1.55, 1.25, -.2), .125, .08, GOLD, v=48); cyl((sx * 1.55, 1.25, 1.75), .118, .05, GOLD, v=48)
# พื้นห้อง
box((0, 1, -.82), (14, 9, .04), WOOD, 0)
# ป้ายชื่อที่ฐาน (ตัวย่อตามป้ายจริงในตำหนัก)
plate_img = os.path.join(EP, 'assets', 'plate-name.png')
if os.path.exists(plate_img):
    pm = bpy.data.materials.new('plate'); pm.use_nodes = True; N, Lk = pm.node_tree.nodes, pm.node_tree.links; b = N['Principled BSDF']
    tx = N.new('ShaderNodeTexImage'); tx.image = bpy.data.images.load(plate_img)
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (.09, .008, .006, 1); mx.inputs[7].default_value = (.92, .66, .26, 1)
    Lk.new(tx.outputs['Color'], mx.inputs[0]); Lk.new(mx.outputs[2], b.inputs['Base Color']); Lk.new(tx.outputs['Color'], b.inputs['Metallic'])
    b.inputs['Roughness'].default_value = .3; b.inputs['Coat Weight'].default_value = .4
    px, py, pz, pw, ph = T.get('plate', [0, -.36, .052, .30, .085])
    bpy.ops.mesh.primitive_plane_add(size=1, location=(px, py - .0065, pz), rotation=(math.radians(90 - 12), 0, 0)); p = bpy.context.object; p.scale = (pw, ph, 1); p.data.materials.append(pm)
    box((px, py, pz), (pw + .02, .012, ph + .016), GOLD, .003, (math.radians(-12), 0, 0))

# ตัวปรับรูปทรง (ขอบมน ช่องเจาะ) แปลงเป็นตาข่ายจริงครั้งเดียว จะได้ไม่คำนวณซ้ำทุกเฟรม
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
for o in [o for o in S.collection.objects if o.type == 'MESH' and o.modifiers]:
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
bpy.data.objects.remove(cut)

# ---------- แสง ----------
def area(name, loc, target, size, color, power, spread=180):
    d = bpy.data.lights.new(name, 'AREA'); d.shape = 'RECTANGLE'; d.size = size[0]; d.size_y = size[1]; d.color = color; d.energy = power; d.spread = math.radians(spread)
    o = bpy.data.objects.new(name, d); S.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
KEY = area('key', (-1.5, -2.2, 1.9), (0, 0, .6), (1.3, 1.6), (1, .82, .62), 1, 80)       # แสงอุ่นจากหน้าต่างสูงด้านซ้าย
RIM = area('rim', (1.3, 2.0, 1.5), (0, 0, .6), (.4, 1.2), (.50, .68, 1), 1, 50)            # แสงเย็นจากด้านหลังขวา ตัดขอบองค์
FILL = area('fill', (1.2, -2.6, .5), (0, 0, .5), (2, 2), (1, .62, .45), 1)
TOP = area('top', (0, 1.2, 3.2), (0, 2.6, .3), (3, .5), (1, .45, .22), 1, 90)              # ไล้ผนังหลัง
world = bpy.data.worlds.new('w'); world.use_nodes = True; world.node_tree.nodes['Background'].inputs[0].default_value = (.010, .004, .004, 1); S.world = world

# ---------- กล้อง ----------
cd = bpy.data.cameras.new('cam'); CAM = bpy.data.objects.new('cam', cd); S.collection.objects.link(CAM); S.camera = CAM
cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 36; cd.dof.use_dof = True; cd.dof.aperture_blades = 0; cd.clip_start = .02
GLOW.cycles.emission_sampling = 'NONE'
def ease(k, kind):
    k = min(1, max(0, k))
    if kind == 'linear': return k
    if kind == 'out': return 1 - (1 - k) ** 2.2
    if kind == 'in': return k ** 2
    return k * k * (3 - 2 * k)
def lerp(a, b, k):
    return [x + (y - x) * k for x, y in zip(a, b)] if isinstance(a, list) else a + (b - a) * k
def state(t):
    sh = next((s for s in SH['shots'] if s['t0'] <= t < s['t1']), SH['shots'][-1])
    if 'cam' not in sh: return None
    a, b = sh['cam']; k = ease((t - sh['t0']) / (sh['t1'] - sh['t0']), sh.get('ease', 'smooth'))
    st = {key: lerp(a[key], b.get(key, a[key]), k) for key in a}
    kf = ease((t - sh['t0'] - sh.get('rack', [0, 0])[0]) / max(.01, sh.get('rack', [0, 1e9])[1]), 'smooth') if 'focus2' in a else 0   # เลื่อนจุดชัดกลางช็อต
    st['focus'] = lerp(a['focus'], a.get('focus2', a['focus']), kf) if 'focus2' in a else st['focus']
    L = sh.get('light', {}); st['L'] = {n: lerp(v[0], v[1], k) if isinstance(v, list) else v for n, v in L.items()}
    return st
BASE = SH['light']
def apply(t):
    st = state(t)
    if st is None: return False
    CAM.location = st['pos']; CAM.rotation_euler = (Vector(st['look']) - Vector(st['pos'])).to_track_quat('-Z', 'Y').to_euler()
    cd.lens = st['lens']; cd.dof.focus_distance = (Vector(st['focus']) - Vector(st['pos'])).length; cd.dof.aperture_fstop = st['fstop']
    for n, o in (('key', KEY), ('rim', RIM), ('fill', FILL), ('top', TOP)):
        o.data.energy = BASE[n] * st['L'].get(n, 1)
    if 'key_pos' in st['L']:
        KEY.location = st['L']['key_pos']; KEY.rotation_euler = (Vector((0, 0, .55)) - KEY.location).to_track_quat('-Z', 'Y').to_euler()
    return True

# ---------- เรนเดอร์ ----------
S.render.engine = 'CYCLES'; C = S.cycles; C.device = 'CPU'; C.samples = SPP; C.use_adaptive_sampling = True; C.adaptive_threshold = opt('--noise', .05); C.adaptive_min_samples = 8
C.use_denoising = '--nodn' not in sys.argv; C.denoiser = 'OPENIMAGEDENOISE'; C.denoising_prefilter = opt('--pre', 'FAST'); C.denoising_quality = opt('--dq', 'BALANCED'); C.max_bounces = 3; C.diffuse_bounces = 1; C.glossy_bounces = 2; C.transparent_max_bounces = 4; C.transmission_bounces = 2
C.use_light_tree = '--nolt' not in sys.argv; C.sample_clamp_indirect = 4; C.caustics_reflective = False; C.caustics_refractive = False; C.seed = 3
S.render.use_persistent_data = True; S.render.threads_mode = 'AUTO'
S.render.resolution_x = RW; S.render.resolution_y = RW * 16 // 9; S.render.resolution_percentage = 100
S.view_settings.view_transform = 'AgX'; S.view_settings.look = SH.get('look', 'AgX - Medium High Contrast'); S.view_settings.exposure = SH.get('exposure', 0)
S.render.image_settings.file_format = 'JPEG'; S.render.image_settings.quality = 95
import time
def bake(frames):   # ลงคีย์เฟรมทุกเฟรม ให้ Blender เรนเดอร์ต่อเนื่องโดยไม่ต้องเตรียมฉากใหม่
    for f in frames:
        if not apply(f / FPS): continue
        for o, paths in ((CAM, ('location', 'rotation_euler')), (cd, ('lens',)), (cd.dof, ('focus_distance', 'aperture_fstop')), (KEY, ('location', 'rotation_euler')),
                         (KEY.data, ('energy',)), (RIM.data, ('energy',)), (FILL.data, ('energy',)), (TOP.data, ('energy',))):
            for pth in paths: o.keyframe_insert(pth, frame=f)
S.render.use_overwrite = False
if mode == 'still':
    os.makedirs(os.path.join(OUT, 'cg-still'), exist_ok=True)
    for ts in sys.argv[3].split(','):
        t = float(ts); t0 = time.time()
        if not apply(t): continue
        S.render.use_overwrite = True; S.render.filepath = os.path.join(OUT, 'cg-still', f'{t:06.2f}.jpg'); bpy.ops.render.render(write_still=True); print(f'still {t} {time.time() - t0:.1f}s', flush=True)
else:
    f0, f1 = int(sys.argv[3]), int(sys.argv[4])
    os.makedirs(os.path.join(OUT, 'cg'), exist_ok=True)
    todo = [f for f in range(f0, f1) if state(f / FPS) is not None and not os.path.exists(os.path.join(OUT, 'cg', f'{f:05d}.jpg'))]
    bake(todo); T0 = [time.time()]
    def post(scene, *a):
        print(f'frame {scene.frame_current} {time.time() - T0[0]:.1f}s', flush=True); T0[0] = time.time()
    bpy.app.handlers.render_post.append(post)
    S.render.filepath = os.path.join(OUT, 'cg', '#####')
    # เรนเดอร์เป็นช่วงต่อเนื่อง ข้ามเฟรมที่ไม่ใช่ภาพสามมิติ (เช่น ภาพหน้าอาคาร)
    runs = []
    for f in todo:
        if runs and f == runs[-1][1] + 1: runs[-1][1] = f
        else: runs.append([f, f])
    for a, b in runs:
        S.frame_start, S.frame_end = a, b; bpy.ops.render.render(animation=True)
