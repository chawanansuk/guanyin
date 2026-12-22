"""ฉากวัตถุ: กิ่งหลิวกับชามน้ำใส (ปาง ๑) — ภาพประกอบเรื่องเล่า ไม่ใช่เครื่องบูชาในตำหนัก
  python prop_willow.py out.png [--scale .5 --spp 64 --frame 0..1 --alpha 1]
--frame = ความคืบหน้าของช็อต (กล้องเลื่อน วงน้ำขยาย)  เฟรมเดิมได้ภาพเดิมเสมอ"""
import sys, math, random, bpy
from mathutils import Vector
out = sys.argv[1]
src = open(__file__.replace('prop_willow.py', 'hall.py')).read().split('# ---------- รูปทรง ----------')
_argv = sys.argv; sys.argv = ['hall', 'prop', out]; exec(src[0]); sys.argv = _argv      # ใช้วัสดุชุดเดียวกับห้อง
SC, SPP = opt('--scale', 1.0), opt('--spp', 64)
frames = [float(x) for x in opt('--frame', '0').split(',')]
random.seed(7)
def link(name, me, m, sm=True):
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o); me.materials.append(m)
    if sm:
        for p in me.polygons: p.use_smooth = True
    return o
def lathe(name, prof, m, n=128):
    v = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for r, z in prof for i in range(n)]
    f = [(a * n + i, a * n + (i + 1) % n, (a + 1) * n + (i + 1) % n, (a + 1) * n + i) for a in range(len(prof) - 1) for i in range(n)]
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); o = link(name, me, m)
    x = o.modifiers.new('s', 'SUBSURF'); x.levels = 1; x.render_levels = 2; return o
CELADON = mat('celadon', (.42, .60, .52), .12, coat=1, bump=.03, bscale=5, vary=.10)
prof = [(.001, .010), (.045, .010), (.048, 0), (.054, 0), (.055, .014), (.078, .030), (.104, .062), (.118, .100), (.1205, .106), (.118, .108), (.1145, .104), (.100, .066), (.074, .036), (.04, .024), (.001, .022)]
lathe('bowl', prof, CELADON)
# น้ำ + วงน้ำ
WATER = bpy.data.materials.new('water'); WATER.use_nodes = True; wn, wl_ = WATER.node_tree.nodes, WATER.node_tree.links; wn.clear()
# น้ำใส: แสงผ่านตรงถึงก้นชาม บวกเงาสะท้อนที่ผิว (ไม่ใช้การหักเห เพราะแสงจะลงไม่ถึงก้นจนน้ำดูดำ)
wo, wmx, wf, wt, wg = [wn.new('ShaderNode' + x) for x in ('OutputMaterial', 'MixShader', 'Fresnel', 'BsdfTransparent', 'BsdfGlossy')]
wf.inputs['IOR'].default_value = 1.33; wt.inputs[0].default_value = (.86, .97, .95, 1); wg.inputs['Roughness'].default_value = .02
for a_, b_ in ((wf.outputs[0], wmx.inputs[0]), (wt.outputs[0], wmx.inputs[1]), (wg.outputs[0], wmx.inputs[2]), (wmx.outputs[0], wo.inputs[0])): wl_.new(a_, b_)
NR, NA, RW = 150, 160, .1075
fcs = [(i * NA + j, (i + 1) * NA + j, (i + 1) * NA + (j + 1) % NA, i * NA + (j + 1) % NA) for i in range(NR - 1) for j in range(NA)]
wm = bpy.data.meshes.new('water'); wm.from_pydata([((i + .2) / NR * RW * math.cos(2 * math.pi * j / NA), (i + .2) / NR * RW * math.sin(2 * math.pi * j / NA), .084) for i in range(NR) for j in range(NA)], [], fcs); link('water', wm, WATER)
DROPX, DROPY = .028, -.022
def ripple(k):
    # หยดน้ำตกสองครั้งในช็อต (ที่ k = .12 และ .58)
    for v in wm.vertices:
        z = 0; d = math.hypot(v.co.x - DROPX, v.co.y - DROPY)
        for k0 in (-.35, .12, .58):
            a = (k - k0) * 7.0          # วินาทีหลังหยด
            if a > 0:
                fr = a * .070; z += .0017 * math.exp(-a * .75) * math.sin((d - fr) * 330) * math.exp(-((d - fr * .72) / (.016 + a * .016)) ** 2)
        v.co.z = .084 + z
# กิ่งหลิว: ก้านโค้งพาดขอบชาม ใบเรียวยาวห้อยตามแรงโน้มถ่วง
LEAF = mat('leaf', (.105, .235, .035), .42, bump=.05, bscale=30, vary=.35); LEAF.node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value = .25
LEAF.node_tree.nodes['Principled BSDF'].inputs['Subsurface Radius'].default_value = (.004, .008, .002)
STEM = mat('stem', (.16, .13, .035), .5, bump=.1, bscale=60)
def bez(p, t):
    q = [Vector(x) for x in p]
    while len(q) > 1: q = [q[i].lerp(q[i + 1], t) for i in range(len(q) - 1)]
    return q[0]
def twig(p, r0, nleaf, L0):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; c.bevel_resolution = 5; sp = c.splines.new('POLY'); N = 50; sp.points.add(N)
    for i in range(N + 1): sp.points[i].co = (*bez(p, i / N), 1); sp.points[i].radius = r0 * (1 - .72 * i / N)
    o = bpy.data.objects.new('t', c); S.collection.objects.link(o); c.materials.append(STEM)
    for i in range(nleaf):
        t = .10 + .90 * i / (nleaf - 1); P = bez(p, t); T = (bez(p, min(1, t + .01)) - bez(p, t - .01)).normalized()
        side = 1 if i % 2 else -1; up = Vector((0, 0, 1)); sv = T.cross(up).normalized() * side
        d = (T * random.uniform(.75, 1.0) + sv * random.uniform(.45, .8) + up * random.uniform(-.25, .25)).normalized()
        ln = L0 * random.uniform(.75, 1.1) * (1 - .35 * abs(t - .5)); wd = ln * random.uniform(.052, .066); vs, fs = [], []; pos = P.copy(); M = 14
        nrm = d.cross(sv).normalized(); wv = d.cross(nrm).normalized()
        if nrm.z < 0: nrm = -nrm
        tw = random.uniform(-.5, .5)
        for k in range(M + 1):
            u = k / M; ww = wd * math.sin(math.pi * min(1, u * .96 + .035)) ** .8 * (1.15 - .5 * u)
            wv2 = (wv * math.cos(tw * u) + nrm * math.sin(tw * u))
            for e in (-1, 0, 1): vs.append(pos + wv2 * ww * e + nrm * (abs(e) * ww * .30))
            pos += d * (ln / M); d = (d + Vector((0, 0, -.062))).normalized()
        for k in range(M):
            for e in (0, 1): a = k * 3 + e; fs.append((a, a + 1, a + 4, a + 3))
        me = bpy.data.meshes.new('l'); me.from_pydata(vs, [], fs); lo = link('l', me, LEAF)
        x = lo.modifiers.new('s', 'SUBSURF'); x.levels = 1; x.render_levels = 1
twig([(-.20, -.02, .004), (-.13, .0, .11), (.02, .02, .175), (.17, .0, .165), (.27, -.05, .075)], .0021, 40, .066)
twig([(-.19, .03, .004), (-.11, .07, .13), (.0, .09, .215), (.12, .10, .235), (.23, .07, .175)], .0019, 36, .062)
# โต๊ะ ผนังเบลอ แสง
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, .1, 0)); o = bpy.context.object; o.scale = (1.4, 1.1, 1); o.data.materials.append(WOOD); table = o
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 2.0, .5), rotation=(math.pi / 2, 0, 0)); o = bpy.context.object; o.scale = (6, 4, 1); o.data.materials.append(RED); wl = o
for x, z in () if opt('--alpha', 0) else ((-.42, .56), (.30, .70), (.62, .40), (-.08, .84), (-.70, .30)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.030, location=(x, 1.7, z)); bpy.context.object.data.materials.append(LAMP)
def area(loc, tgt, size, power, col):
    d = bpy.data.lights.new('a', 'AREA'); d.size = size; d.energy = power; d.color = col
    o = bpy.data.objects.new('a', d); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area((-.65, -.35, .85), (0, 0, .08), .30, 7.5, (1, .82, .60)); area((.6, .55, .6), (0, 0, .1), .25, 5.0, (1, .66, .36)); area((0, 1.0, 1.6), (0, 2, .5), .8, 14, (1, .6, .35))
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.06, .028, .018, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .6
cd = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cd); S.collection.objects.link(co); S.camera = co
cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 24; cd.lens = 34; cd.dof.use_dof = True; cd.dof.aperture_fstop = 2.0; cd.dof.aperture_blades = 9
R = S.render; R.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'; S.cycles.max_bounces = 8; S.cycles.device = 'CPU'
S.cycles.caustics_reflective = S.cycles.caustics_refractive = False; R.use_persistent_data = True
R.resolution_x, R.resolution_y = int(1080 * SC), int(1920 * SC); S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
R.image_settings.file_format = 'PNG'
if opt('--alpha', 0): table.visible_camera = wl.visible_camera = False; R.film_transparent = True; R.image_settings.color_mode = 'RGBA'
else: R.image_settings.color_mode = 'RGB'
if '--crop' in sys.argv:
    x0, y0, x1, y1 = map(float, opt('--crop', '').split(',')); R.use_border = R.use_crop_to_border = True
    R.border_min_x, R.border_max_x, R.border_min_y, R.border_max_y = x0, x1, 1 - y1, 1 - y0
for i, k in enumerate(frames):
    e = k * k * (3 - 2 * k) * .35 + k * .65
    co.location = (-.03, -.66, .47); tgt = Vector((.012, 0, .150))
    if opt('--low', 0): co.location = (.0, -.74, .235); tgt = Vector((.012, 0, .165))   # มุมต่ำ สำหรับวางหน้าองค์
    co.rotation_euler = (tgt - co.location).to_track_quat('-Z', 'Y').to_euler(); cd.dof.focus_distance = (Vector((.01, -.02, .11)) - co.location).length
    ripple(k); wm.update()
    R.filepath = out if len(frames) == 1 else out.replace('.png', f'-{i:04d}.png'); bpy.ops.render.render(write_still=True)
