"""ฉากประกอบเรื่องของคลิป ๓๓ ปาง (ภาพจำลอง ไม่ใช่ภายในตำหนัก)
  python props.py <sea|lake|moon|falls|clouds|rays|lotus|scroll|leaves|silk|basket|clam> out.png [--scale 1 --spp 48 --frame 0,.5,1 --alpha 1 --var 0]
--frame = ความคืบหน้าของช็อต 0..1 (หลายค่าได้ → out-0000.png ...)   --alpha 1 = วัตถุอย่างเดียว พื้นโปร่ง ไว้วางหน้าองค์ตอนเปิดคลิป
--var 1 = แสงอีกทิศ ใช้คู่กับ var 0 ให้แสงค่อย ๆ เคลื่อนในหน้าคลิป   เฟรมเดิมได้ภาพเดิมเสมอ"""
import sys, math, random, os, bpy
from mathutils import Vector, noise
kind, out = sys.argv[1], sys.argv[2]; HERE = os.path.dirname(os.path.abspath(__file__))
src = open(HERE + '/hall.py').read().split('# ---------- รูปทรง ----------')
_argv = sys.argv; sys.argv = ['hall', 'prop', out]; exec(src[0]); sys.argv = _argv     # วัสดุชุดเดียวกับห้อง
SC, SPP, ALPHA, VAR = opt('--scale', 1.0), opt('--spp', 48), opt('--alpha', 0), opt('--var', 0)
frames = [float(x) for x in opt('--frame', '0').split(',')]; random.seed(7)
R = S.render; HIDE = []; TICK = []

def link(name, me, m, sm=True, sub=0):
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o)
    if m: me.materials.append(m)
    if sm:
        for p in me.polygons: p.use_smooth = True
    if sub: x = o.modifiers.new('s', 'SUBSURF'); x.levels = x.render_levels = sub
    return o
def mesh(name, v, f, m, sm=True, sub=0):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); return link(name, me, m, sm, sub)
def grid(name, nu, nv, fn, m, sub=0, wrap=False):
    v = [fn(i / (nu - 1), j / (nv if wrap else nv - 1)) for i in range(nu) for j in range(nv)]
    f = [(i * nv + j, (i + 1) * nv + j, (i + 1) * nv + (j + 1) % nv, i * nv + (j + 1) % nv) for i in range(nu - 1) for j in range(nv if wrap else nv - 1)]
    o = mesh(name, v, f, m, True, sub); uv = o.data.uv_layers.new(name='uv')
    for lp in o.data.loops:
        i, j = divmod(lp.vertex_index, nv); uv.data[lp.index].uv = (j / (nv - 1), i / (nu - 1))
    return o
def tube(pts, r, m, cyc=False, res=4):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = res; c.use_fill_caps = True
    sp = c.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = cyc
    for i, p in enumerate(pts): sp.points[i].co = (*p, 1)
    o = bpy.data.objects.new('t', c); S.collection.objects.link(o); c.materials.append(m); return o
def area(loc, tgt, size, power, col):
    d = bpy.data.lights.new('a', 'AREA'); d.size = size; d.energy = power; d.color = col
    o = bpy.data.objects.new('a', d); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
def world(top, hor=None, st=1.0, *glows):
    """ท้องฟ้าไล่สี: hor = สีใกล้ขอบฟ้า, glow = (ทิศ x, z, สี, แรง, ความกว้าง)"""
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links; bg = n['Background']; bg.inputs[1].default_value = st
    if not hor: bg.inputs[0].default_value = (*top, 1); return
    tc = n.new('ShaderNodeTexCoord'); sx = n.new('ShaderNodeSeparateXYZ'); rp = n.new('ShaderNodeValToRGB'); l.new(tc.outputs['Generated'], sx.inputs[0]); l.new(sx.outputs[2], rp.inputs[0])
    e = rp.color_ramp.elements; e[0].position = 0; e[0].color = (*hor, 1); e[1].position = .55; e[1].color = (*top, 1); x = e.new(.16); x.color = (*[(a * .45 + b * .55) for a, b in zip(hor, top)], 1); last = rp.outputs[0]
    for glow in glows:
        gx, gz, gc, gs, gw = glow; vm = n.new('ShaderNodeVectorMath'); vm.operation = 'DOT_PRODUCT'; vm.inputs[1].default_value = Vector((gx, 1, gz)).normalized(); l.new(tc.outputs['Generated'], vm.inputs[0])
        mr = n.new('ShaderNodeMapRange'); pw = n.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 4 if gw > .2 else 1; mr.interpolation_type = 'LINEAR' if gw > .2 else 'SMOOTHERSTEP'; mr.inputs[1].default_value = math.cos(gw); mr.inputs[2].default_value = 1; l.new(vm.outputs['Value'], mr.inputs[0])
        mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'ADD'; mx.clamp_result = False; mx.inputs[7].default_value = (*[c * gs for c in gc], 1); l.new(mr.outputs[0], pw.inputs[0]); l.new(pw.outputs[0], mx.inputs[0]); l.new(last, mx.inputs[6]); last = mx.outputs[2]
    l.new(last, bg.inputs[0])
def camera(loc, tgt, lens, fstop=0, focus=None):
    cd = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cd); S.collection.objects.link(co); S.camera = co; cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 24; cd.lens = lens; cd.clip_end = 5000
    co.location = loc; co.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if fstop: cd.dof.use_dof = True; cd.dof.aperture_fstop = fstop; cd.dof.aperture_blades = 9; cd.dof.focus_distance = (Vector(focus or tgt) - Vector(loc)).length
    return co
def nodes(m): return m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF']
def water(name, col, rough=.03):
    m = mat(name, col, rough); b = nodes(m)[2]; b.inputs['IOR'].default_value = 1.33; b.inputs['Specular IOR Level'].default_value = .5; return m
def ramp_uv(m, axis, stops, inp='Base Color'):
    n, l, b = nodes(m); uv = n.new('ShaderNodeUVMap'); uv.uv_map = 'uv'; sx = n.new('ShaderNodeSeparateXYZ'); rp = n.new('ShaderNodeValToRGB'); l.new(uv.outputs[0], sx.inputs[0]); l.new(sx.outputs[axis], rp.inputs[0])
    e = rp.color_ramp.elements; e[0].position, e[0].color = stops[0][0], (*stops[0][1], 1); e[1].position, e[1].color = stops[-1][0], (*stops[-1][1], 1)
    for p, c in stops[1:-1]: e.new(p).color = (*c, 1)
    l.new(rp.outputs[0], b.inputs[inp]); return rp
def ring(d, a, sp=.07, amp=.0017, kf=330, w=.016):
    if a <= 0: return 0
    fr = a * sp; return amp * math.exp(-a * .6) * math.sin((d - fr) * kf) * math.exp(-((d - fr * .72) / (w + a * w)) ** 2)
def table_wall(z=0):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, .1, z)); o = bpy.context.object; o.scale = (3, 2.4, 1); o.data.materials.append(WOOD); HIDE.append(o)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 2.0, .5), rotation=(math.pi / 2, 0, 0)); o = bpy.context.object; o.scale = (8, 5, 1); o.data.materials.append(RED); HIDE.append(o)
def bez(p, t):
    q = [Vector(x) for x in p]
    while len(q) > 1: q = [q[i].lerp(q[i + 1], t) for i in range(len(q) - 1)]
    return q[0]
def stage_lights():
    a = -1 if VAR == 0 else .35
    area((.65 * a, -.35, .85), (0, 0, .06), .30, 8.5, (1, .82, .60)); area((.6, .55, .6), (0, 0, .1), .25, 5.0, (1, .66, .36)); area((0, 1.0, 1.6), (0, 2, .5), .8, 14, (1, .6, .35)); world((.06, .028, .018), st=.6)

# ================= ฉาก =================
def ocean(size, res, scale, chop, wind, tspan, m, rep=(3, 5), seed=1, t0=0, y0=0):
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.object; x = o.modifiers.new('o', 'OCEAN'); x.geometry_mode = 'GENERATE'; x.repeat_x, x.repeat_y = rep; x.resolution = x.viewport_resolution = res
    x.spatial_size = size; x.wave_scale = scale; x.choppiness = chop; x.wind_velocity = wind; x.random_seed = seed; x.wave_alignment = .3; x.wave_direction = math.radians(80); o.data.materials.append(m)
    o.location = (-size * (rep[0] - 1) / 2, y0, 0)
    for p in o.data.polygons: p.use_smooth = True
    def tick(k): x.time = t0 + k * tspan
    TICK.append(tick); return o

def ripplepond(m, z, half, n, drops, amp=.0017, sp=.07, kf=330, w=.016, base=0, cy=0):
    o = grid('pond', n, n, lambda u, v: ((v - .5) * 2 * half, cy + (u - .5) * 2 * half, z), m); me = o.data; co = [(v.co.x, v.co.y) for v in me.vertices]
    def tick(k):
        for v, (x, y) in zip(me.vertices, co):
            h = sum(ring(math.hypot(x - dx, y - dy), (k - k0) * 7, sp, amp, kf, w) for dx, dy, k0 in drops)
            if base: h += base * (noise.noise((x * 9 + k * 1.3, y * 9 - k * 1.1, k * 1.5)) + .5 * noise.noise((x * 23 - k * 2, y * 23, k * 2.4 + 5)))
            v.co.z = z + h
        me.update()
    TICK.append(tick); return o

if kind == 'sea':       # ทะเลยามเย็น คลื่นเคลื่อนช้า
    ocean(46, 15, 1.5, 1.15, 9, 5.2, water('sea', (.004, .016, .018), .06), rep=(3, 4), y0=20)
    world((.018, .009, .014), (.34, .115, .035), .9, (.09, .05, (1, .42, .14), .42, .70), (.09, .012, (1, .66, .34), 11, .034)); camera((0, -6, 2.3), (.4, 30, -.55), 30)
elif kind == 'lake':    # ทะเลสาบนิ่งเชิงเขาหิมะ
    ocean(60, 14, .10, .5, 3, 4.0, water('lake', (.003, .012, .016), .025), rep=(5, 7), seed=4, y0=12)
    SN = mat('snow', (.55, .60, .68), .7); n, l, b = nodes(SN); g = n.new('ShaderNodeNewGeometry'); sx = n.new('ShaderNodeSeparateXYZ'); rp = n.new('ShaderNodeValToRGB'); l.new(g.outputs['Normal'], sx.inputs[0]); l.new(sx.outputs[2], rp.inputs[0])
    rp.color_ramp.elements[0].position = .50; rp.color_ramp.elements[0].color = (.030, .034, .045, 1); rp.color_ramp.elements[1].position = .66; rp.color_ramp.elements[1].color = (.78, .82, .90, 1); l.new(rp.outputs[0], b.inputs['Base Color'])
    def mt(cx, cy, w, h, seed, n=620):
        def f(u, v):
            x, y = (v - .5) * 2, (u - .5) * 2; r = math.hypot(x, y * 1.1); p = Vector((x * 1.9 + seed, y * 1.9, seed * .7))
            rd = sum((1 - abs(noise.noise(p * 2 ** o)) * 2) * .5 ** o for o in range(7)) / 1.6
            return (cx + x * w, cy + y * w * .8, h * max(-.06, (1 - r) ** .95 * .50 * (.35 + 1.15 * rd) if r < 1 else -.06))
        return grid('mt', n, n, f, SN)
    mt(30, 520, 260, 190, 3.1); mt(-190, 600, 260, 165, 8.4); mt(230, 640, 270, 170, 5.7); mt(-60, 360, 120, 36, 1.9)
    sun = bpy.data.lights.new('s', 'SUN'); sun.energy = 4.2; sun.color = (1, .66, .42); sun.angle = .02; so = bpy.data.objects.new('s', sun); S.collection.objects.link(so); so.rotation_euler = (math.radians(66), 0, math.radians(-62))
    world((.012, .020, .045), (.36, .24, .22), .9); camera((0, -8, 3.0), (0, 60, 4.5), 27)
elif kind == 'moon':    # เงาจันทร์บนผิวน้ำ วงน้ำทำให้เงาแตกแล้วกลับมาเต็ม
    ripplepond(water('ink', (.002, .005, .009), .012), 0, 1.6, 520, [(.02, .02, .22)], amp=.0010, sp=.17, kf=60, w=.05, base=.00042, cy=.55)
    M = mat('moon', (0, 0, 0), 1); n, l, b = nodes(M); nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2.1; nz.inputs['Detail'].default_value = 9; tc = n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'], nz.inputs['Vector'])
    rp = n.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = .40; rp.color_ramp.elements[0].color = (.40, .36, .28, 1); rp.color_ramp.elements[1].position = .60; rp.color_ramp.elements[1].color = (1, .93, .78, 1); l.new(nz.outputs[0], rp.inputs[0]); l.new(rp.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 26
    c, tg = Vector((0, -1.45, 1.02)), Vector((0, .02, 0)); d = (tg - c).normalized(); d.z = -d.z; bpy.ops.mesh.primitive_uv_sphere_add(radius=1.75, segments=64, ring_count=32, location=tg + d * 20); o = bpy.context.object; o.data.materials.append(M); o.visible_diffuse = False
    for p in o.data.polygons: p.use_smooth = True
    world((.010, .018, .042), (.050, .060, .105), 1.0, (0, .69, (.42, .52, .80), .22, .62)); camera(c, (0, -.03, .10), 38)
elif kind == 'falls':   # น้ำตกแบบเปิดหน้ากล้องนาน สายน้ำเป็นแพรขาว
    RK = mat('rock', (.034, .031, .028), .62, coat=.06, bump=1, bscale=9, vary=.55)
    def cliff(u, v):
        x, z = (v - .5) * 5.4, 4.6 - u * 5.4; p = Vector((x * .55, z * .42, 1.3)); h = sum(noise.noise(p * 2 ** o + Vector((o, 0, 0))) * .55 ** o for o in range(7)); st_ = math.floor(z * 1.15 + h * .8) * .22
        return (x, 1.4 + h * .75 + st_ * .55 + abs(x) ** 1.6 * -.16, z)
    grid('cliff', 300, 260, cliff, RK)
    for i, (x, y, z, r) in enumerate([(-1.25, -.15, -.55, .62), (1.15, .0, -.50, .70), (-.45, -.55, -.72, .40), (.55, -.75, -.78, .42), (-1.5, -1.2, -.9, .62), (1.5, -1.25, -.9, .58), (.05, -1.5, -.98, .34)]):
        def bl(u, v, i=i, x=x, y=y, z=z, r=r):
            a, b_ = u * math.pi, v * 2 * math.pi; q = Vector((math.sin(a) * math.cos(b_), math.sin(a) * math.sin(b_), math.cos(a))); k = r * (1 + .42 * noise.noise(q * 1.3 + Vector((i * 3, 0, 0))) + .20 * (1 - 2 * abs(noise.noise(q * 2.6 + Vector((i, 9, 0))))) + sum(noise.noise(q * 5 * 2 ** o + Vector((i, o, 0))) * .09 * .6 ** o for o in range(5))); return (x + q.x * k * 1.15, y + q.y * k, z + q.z * k * .72)
        grid('b', 170, 260, bl, RK, wrap=True)
    def fall(x0, w, y, z0, z1, dens, seed, off):
        F = bpy.data.materials.new('f'); F.use_nodes = True; n, l = F.node_tree.nodes, F.node_tree.links; n.clear(); o_, mx, tr, df, tl, ad = [n.new('ShaderNode' + s) for s in ('OutputMaterial', 'MixShader', 'BsdfTransparent', 'BsdfDiffuse', 'BsdfTranslucent', 'AddShader')]
        df.inputs[0].default_value = tl.inputs[0].default_value = (.48, .53, .56, 1); uv = n.new('ShaderNodeUVMap'); uv.uv_map = 'uv'; mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (w * 13, (z0 - z1) * .55, 1); nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1; nz.inputs['Detail'].default_value = 5; nz.inputs['Distortion'].default_value = .25
        sx = n.new('ShaderNodeSeparateXYZ'); l.new(uv.outputs[0], sx.inputs[0]); l.new(uv.outputs[0], mp.inputs[0]); l.new(mp.outputs[0], nz.inputs['Vector']); ma = n.new('ShaderNodeMapRange'); ma.inputs[1].default_value = .62 - dens; ma.inputs[2].default_value = .80 - dens * .3; l.new(nz.outputs[0], ma.inputs[0])
        ed = n.new('ShaderNodeValToRGB'); ed.color_ramp.elements[0].color = (0, 0, 0, 1); ed.color_ramp.elements[1].color = (0, 0, 0, 1)
        for p in (.16, .84): ed.color_ramp.elements.new(p).color = (1, 1, 1, 1)
        l.new(sx.outputs[0], ed.inputs[0]); mu = n.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; l.new(ma.outputs[0], mu.inputs[0]); l.new(ed.outputs[0], mu.inputs[1]); l.new(mu.outputs[0], mx.inputs[0])
        l.new(df.outputs[0], ad.inputs[0]); l.new(tl.outputs[0], ad.inputs[1]); l.new(tr.outputs[0], mx.inputs[1]); l.new(ad.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], o_.inputs[0])
        grid('fall', 80, 60, lambda u, v: (x0 + (v - .5) * w * (1 + .25 * u) + .05 * noise.noise((v * 3, u * 2, seed)), y - .35 * u ** .5 + .06 * noise.noise((v * 6, u * 1.5, seed + 4)), z0 + (z1 - z0) * u), F)
        TICK.append(lambda k: setattr(mp.inputs['Location'], 'default_value', (seed * 3.7, off + k * 5.5, 0)))
    fall(.05, 1.05, .75, 4.4, -.9, .30, 1, 0); fall(-.10, .62, .60, 4.4, -.95, .24, 2, 3); fall(.62, .22, .62, 4.4, -.8, .16, 3, 6)
    ocean(9, 13, .05, .8, 3, 3.0, water('pool', (.010, .026, .028), .08), rep=(2, 2), y0=-1.5).location.z = -.92
    V = bpy.data.materials.new('mist'); V.use_nodes = True; n, l = V.node_tree.nodes, V.node_tree.links; n.clear(); mo = n.new('ShaderNodeOutputMaterial'); vs = n.new('ShaderNodeVolumeScatter'); vs.inputs['Density'].default_value = .035; vs.inputs['Anisotropy'].default_value = .4; l.new(vs.outputs[0], mo.inputs['Volume'])
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, .2, 1.5)); o = bpy.context.object; o.scale = (9, 3.4, 9); o.data.materials.append(V)
    area((-1.6, -.9, 4.6), (0, .8, .8), 1.4, 520, (1, .90, .76)); area((2.6, -1.0, 2.0), (0, .6, 0), 1.0, 120, (1, .62, .34)); world((.020, .026, .030), st=.9); camera((0, -5.6, .75), (0, 1, 1.02), 32, 1.2, (0, .6, .8))
elif kind == 'clouds':  # ทะเลเมฆยามเย็น
    V = bpy.data.materials.new('cl'); V.use_nodes = True; n, l = V.node_tree.nodes, V.node_tree.links; n.clear(); mo = n.new('ShaderNodeOutputMaterial'); vp = n.new('ShaderNodeVolumePrincipled'); vp.inputs['Color'].default_value = (.93, .90, .88, 1); vp.inputs['Anisotropy'].default_value = .45; l.new(vp.outputs[0], mo.inputs['Volume'])
    g = n.new('ShaderNodeNewGeometry'); mp = n.new('ShaderNodeMapping'); l.new(g.outputs['Position'], mp.inputs[0]); nz = n.new('ShaderNodeTexNoise'); nz.noise_dimensions = '4D'; nz.inputs['Scale'].default_value = .52; nz.inputs['Detail'].default_value = 7; nz.inputs['Roughness'].default_value = .58; l.new(mp.outputs[0], nz.inputs['Vector'])
    sx = n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'], sx.inputs[0]); zr = n.new('ShaderNodeMapRange'); zr.inputs[1].default_value = -1.6; zr.inputs[2].default_value = 1.5; zr.inputs[3].default_value = .50; zr.inputs[4].default_value = -.14; l.new(sx.outputs[2], zr.inputs[0])
    ad = n.new('ShaderNodeMath'); l.new(nz.outputs[0], ad.inputs[0]); l.new(zr.outputs[0], ad.inputs[1]); mr = n.new('ShaderNodeMapRange'); mr.inputs[1].default_value = .56; mr.inputs[2].default_value = .78; mr.inputs[4].default_value = 5.5; l.new(ad.outputs[0], mr.inputs[0]); l.new(mr.outputs[0], vp.inputs['Density'])
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 12, 0)); o = bpy.context.object; o.scale = (26, 32, 3.4); o.data.materials.append(V); S.cycles.volume_step_rate = 2.2; S.cycles.volume_max_steps = 160; S.cycles.volume_bounces = 3
    def tick(k): mp.inputs['Location'].default_value = (k * .55, k * -.25, 0); nz.inputs['W'].default_value = 3 + k * .10
    TICK.append(tick); sun = bpy.data.lights.new('s', 'SUN'); sun.energy = 6.5; sun.color = (1, .62, .34); sun.angle = .03; so = bpy.data.objects.new('s', sun); S.collection.objects.link(so); so.rotation_euler = (Vector((-1, -.75, -.42))).to_track_quat('-Z', 'Y').to_euler()
    world((.030, .014, .022), (.40, .15, .07), .9, (.13, .07, (1, .45, .17), .55, .85), (.13, .020, (1, .70, .40), 8, .036)); camera((0, -7, 3.3), (0, 6, 1.35), 26)
elif kind == 'rays':    # แสงลอดหน้าต่างฉลุลงบนพื้นไม้
    box = lambda c, s, m, bev=.004, rot=(0, 0, 0): (bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot), setattr(bpy.context.object, 'scale', s), bpy.context.object.data.materials.append(m), bpy.context.object)[-1]
    FL = wood('floor', (.020, .008, .004), (.070, .026, .012), .32, .5)
    box((0, 2, -.05), (9, 9, .1), FL); box((-1.95, 2, 1.8), (.12, 9, 4), RED); wx = 1.75
    for a in ((wx, 1.9, 3.35, .12, 9, 1.3), (wx, 1.9, .28, .12, 9, .56), (wx, -.75, 1.8, .12, 3.0, 4), (wx, 4.35, 1.8, .12, 3.2, 4), (wx, 1.78, 1.8, .14, .34, 4)): box(a[:3], a[3:], RED)
    box((0, 4.6, 1.8), (6, .12, 4), RED); box((-1.5, 2, 3.6), (6.4, 9, .1), WOOD)
    for y0 in (.76, 1.96):
        for i in range(6): box((wx, y0 + i * .172 - .0, 1.64), (.045, .024, 2.2), WOOD)
        for j in range(13): box((wx, y0 + .43, .60 + j * .172), (.045, .92, .024), WOOD)
    V = bpy.data.materials.new('air'); V.use_nodes = True; n, l = V.node_tree.nodes, V.node_tree.links; n.clear(); mo = n.new('ShaderNodeOutputMaterial'); vs = n.new('ShaderNodeVolumeScatter'); vs.inputs['Density'].default_value = .10; vs.inputs['Anisotropy'].default_value = .35; l.new(vs.outputs[0], mo.inputs['Volume'])
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 1.5, 1.7)); o = bpy.context.object; o.scale = (8, 8.6, 3.5); o.data.materials.append(V)
    sun = bpy.data.lights.new('s', 'SUN'); sun.energy = 60; sun.color = (1, .70, .40); sun.angle = .006; so = bpy.data.objects.new('s', sun); S.collection.objects.link(so); so.rotation_euler = Vector((-1, -.30 - .16 * VAR, -.80 + .06 * VAR)).to_track_quat('-Z', 'Y').to_euler()
    world((.05, .022, .014), st=.35); camera((-.75, -3.0, 1.35), (.62, 2.0, 1.12), 25, 4, (.2, 1.6, .6))
elif kind == 'lotus':   # ดอกบัวเหนือผิวน้ำ
    PT = mat('petal', (.9, .6, .6), .45); b = nodes(PT)[2]; b.inputs['Subsurface Weight'].default_value = .45; b.inputs['Subsurface Radius'].default_value = (.012, .006, .005); ramp_uv(PT, 1, [(0, (.86, .80, .55)), (.30, (.90, .78, .74)), (.72, (.86, .52, .56)), (1, (.74, .20, .30))])
    n, l, b = nodes(PT); uv = n.new('ShaderNodeUVMap'); uv.uv_map = 'uv'; wv = n.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 7; wv.inputs['Distortion'].default_value = .6; l.new(uv.outputs[0], wv.inputs['Vector']); bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .16; bp.inputs['Distance'].default_value = .001; l.new(wv.outputs[0], bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
    YE = mat('pod', (.62, .52, .10), .55, bump=.1); ST = mat('stamen', (.90, .62, .16), .5); LF = mat('pad', (.030, .115, .040), .34, coat=.25, bump=.06, bscale=12, vary=.35); GS = mat('gstem', (.10, .20, .06), .5, bump=.2, bscale=80)
    fl = bpy.data.objects.new('flower', None); S.collection.objects.link(fl)
    def flower(cx, cy, cz, s, whorls, parent):
        rnd = random.Random(int(cx * 1000) + 5)
        for wi, (cnt, L, wd, tilt, curl, r0) in enumerate(whorls):
            for i in range(cnt):
                a = 2 * math.pi * (i + (wi % 2) * .5) / cnt + rnd.uniform(-.09, .09); ti = tilt + rnd.uniform(-.07, .07); ln = L * rnd.uniform(.94, 1.06) * s; w_ = wd * rnd.uniform(.94, 1.06) * s; tw = rnd.uniform(-.10, .10)
                def pf(u, v, a=a, ti=ti, ln=ln, w_=w_, tw=tw):
                    e = (v - .5) * 2; ww = w_ * (math.sin(math.pi * min(1, .10 + u * .90) ** .82) ** .62) * (1 - .10 * u) if u < .999 else 0
                    ang = ti + curl * (u - .15) ; rr = r0 * s + ln * (math.sin(ti) * u + (math.cos(ti) * -curl * 0)) ; x = 0
                    # เดินตามเส้นโค้งของกลีบ
                    px = r0 * s; pz = 0; N = 14; m_ = int(round(u * N))
                    for q in range(m_): th = ti - curl * (q / N); px += math.sin(th) * ln / N; pz += math.cos(th) * ln / N
                    th = ti - curl * u; cup = ww * .52 * e * e; ox = -math.cos(th) * cup * -1; px2 = px - math.cos(th) * cup; pz2 = pz + math.sin(th) * cup
                    side = ww * e; X = px2 * math.cos(a) - side * math.sin(a) + tw * pz2 * -math.sin(a) * .3; Y = px2 * math.sin(a) + side * math.cos(a) + tw * pz2 * math.cos(a) * .3
                    return (cx + X, cy + Y, cz + pz2)
                o = grid('p', 15, 9, pf, PT, sub=1); o.parent = parent; so = o.modifiers.new('t', 'SOLIDIFY'); so.thickness = .0009 * s
        if len(whorls) < 4: return
        prof = [(.0001, .000), (.012, .002), (.019, .022), (.021, .030), (.019, .033), (.0001, .0325)]
        o = grid('pod', len(prof), 48, lambda u, v: (cx + s * prof[round(u * (len(prof) - 1))][0] * math.cos(2 * math.pi * v), cy + s * prof[round(u * (len(prof) - 1))][0] * math.sin(2 * math.pi * v), cz + .004 + s * prof[round(u * (len(prof) - 1))][1]), YE, 1, wrap=True); o.parent = parent
        for i in range(90):
            a = i * 2.39996; r1 = .021 + .004 * rnd.random(); L = .024 + .008 * rnd.random(); o = tube([(cx + s * r1 * math.cos(a) * (1 + .5 * q), cy + s * r1 * math.sin(a) * (1 + .5 * q), cz + s * (.004 + L * q)) for q in (0, .5, 1)], .0007 * s, ST, res=2); o.parent = parent
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.0017 * s, segments=8, ring_count=6, location=(cx + s * r1 * math.cos(a) * 1.5, cy + s * r1 * math.sin(a) * 1.5, cz + s * (.004 + L))); q = bpy.context.object; q.scale.z = 2; q.data.materials.append(ST); q.parent = parent
    FULL = [(9, .098, .034, 1.38, .55, .008), (9, .100, .034, 1.02, .55, .008), (8, .096, .033, .68, .50, .008), (7, .086, .030, .38, .42, .009)]
    BUD = [(6, .080, .030, .30, .72, .006), (5, .078, .029, .20, .66, .005), (4, .074, .027, .12, .5, .004)]
    flower(0, 0, .150, 1.15, FULL, fl); tube([bez([(.02, .02, -.1), (.02, .0, .05), (0, 0, .152)], i / 20) for i in range(21)], .0042, GS)
    b2 = bpy.data.objects.new('bud', None); S.collection.objects.link(b2); flower(-.155, .16, .215, .85, BUD, b2); tube([bez([(-.10, .16, -.1), (-.14, .17, .08), (-.155, .16, .217)], i / 20) for i in range(21)], .0034, GS)
    def pad(cx, cy, z, r, rot, cup, tilt):
        def f(u, v):
            a = rot + .10 + v * (2 * math.pi - .20); rr = r * u * (1 + .035 * math.sin(a * 7) * u); vein = .0016 * max(0, math.cos(a * 11)) ** 8 * u; zz = z + cup * u ** 2 + .008 * r / .15 * math.sin(a * 5 + cx * 9) * u ** 3 + vein; return (cx + rr * math.cos(a), cy + rr * math.sin(a), zz + tilt * rr * math.sin(a))
        o = grid('pad', 24, 160, f, LF); so = o.modifiers.new('t', 'SOLIDIFY'); so.thickness = .0016; return o
    P = [pad(.17, .13, .003, .145, 2.6, .010, 0), pad(-.20, -.02, .003, .125, .4, .010, 0), pad(.10, -.19, .003, .095, 1.2, .008, 0), pad(-.05, .40, .003, .17, 4, .012, 0), pad(.36, .42, .003, .16, 3, .012, 0), pad(-.40, .34, .003, .16, 5, .012, 0)]
    up = pad(.20, .30, .235, .13, 3.6, .045, -.25); tube([bez([(.2, .32, -.1), (.21, .32, .1), (.20, .30, .236)], i / 16) for i in range(17)], .0036, GS)
    if not ALPHA: ripplepond(water('pond', (.004, .012, .010), .025), 0, 1.5, 620, [(-.09, -.17, -.30), (-.09, -.17, .10), (-.03, -.12, .55)], amp=.0016, sp=.085, kf=200, w=.024, base=.00022, cy=.95)
    TICK.append(lambda k: (setattr(fl, 'rotation_euler', (.012 * math.sin(k * 5.2), .016 * math.sin(k * 4.1 + 1), 0)), setattr(b2, 'rotation_euler', (.010 * math.sin(k * 4.6 + 2), .012 * math.sin(k * 5 + .4), 0))))
    area((-.55, -.35, .95), (0, 0, .12), .28, 9.5, (1, .86, .68)); area((.55, .65, .55), (0, .05, .15), .25, 8, (1, .64, .36)); world((.012, .010, .014), (.030, .014, .010), .9)
    if ALPHA: camera((0, -.80, .20), (.0, 0, .165), 34, 2.0, (0, -.03, .17))
    else: camera((0, -.72, .47), (0, .035, .172), 32, 2.4, (0, -.03, .16))
elif kind == 'scroll':  # คัมภีร์พับและม้วนคัมภีร์บนโต๊ะไม้
    table_wall(); PA = mat('paper', (.66, .52, .33), .75, bump=.12, bscale=180, vary=.12); IND = mat('indigo', (.018, .030, .075), .62, bump=.35, bscale=420, vary=.2); LAB = mat('label', (.74, .62, .42), .7, bump=.1, bscale=200); INK = mat('ink', (.012, .010, .010), .6); CORD = mat('cord', (.36, .035, .025), .55, bump=.6, bscale=700)
    piv = bpy.data.objects.new('p', None); S.collection.objects.link(piv); piv.rotation_euler = (0, 0, math.radians(-13)); piv.location = (.005, -.01, 0)
    def bx(c, s, m, bev=.0008):
        bpy.ops.mesh.primitive_cube_add(size=1, location=c); o = bpy.context.object; o.scale = s; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); o.data.materials.append(m); x = o.modifiers.new('b', 'BEVEL'); x.width = bev; x.segments = 3; o.parent = piv; return o
    # สมุดพับสองเล่ม: ปกครามบนล่าง กระดาษพับเป็นชั้น
    for bz, dx, dy, n_ in ((0, .010, .012, 34), (.041, 0, 0, 30)):
        th = n_ * .00095; bx((dx, dy, bz + .0018), (.112, .262, .0036), IND)
        for i in range(n_): bx((dx + random.uniform(-.0005, .0005), dy + random.uniform(-.0004, .0004), bz + .0040 + i * .00095), (.108, .257, .00074), PA, .0002)
        bx((dx, dy, bz + .0055 + th), (.112, .262, .0036), IND); topz = bz + .0073 + th
    bx((-.030, .030, topz + .0003), (.030, .170, .0006), LAB, .0002); bx((-.030, .030, topz + .0004), (.0325, .1725, .0003), GOLD, .0001)
    fc = bpy.data.curves.new('t', 'FONT'); fc.body = '經'; fc.font = bpy.data.fonts.load(HERE + '/../../.fonts-src/NotoSerifTC[wght].ttf'); fc.size = .070; fc.align_x = 'CENTER'; fc.align_y = 'CENTER'; fc.extrude = .0001; to = bpy.data.objects.new('t', fc); S.collection.objects.link(to); to.location = (-.030, .082, topz + .0009); to.parent = piv; fc.materials.append(INK)
    # ม้วนคัมภีร์ แกนไม้หัวทอง ผูกเชือกแดง
    def roll(c, ang, L, r):
        q = bpy.data.objects.new('r', None); S.collection.objects.link(q); q.location = c; q.rotation_euler = (0, 0, ang)
        sp = lambda u, v: ((v - .5) * L, (r - .012 * u * .5 + .0004 * math.sin(v * 9)) * math.cos(u * 2 * math.pi * 7), (r - .012 * u * .5) * math.sin(u * 2 * math.pi * 7))
        o = grid('roll', 420, 14, sp, PA); o.parent = q; x = o.modifiers.new('t', 'SOLIDIFY'); x.thickness = .0006
        cv = grid('cover', 60, 14, lambda u, v: ((v - .5) * L * 1.002, (r + .0012) * math.cos(u * 2 * math.pi * .94 + 2), (r + .0012) * math.sin(u * 2 * math.pi * .94 + 2)), IND); cv.parent = q; x = cv.modifiers.new('t', 'SOLIDIFY'); x.thickness = .0008
        for sg in (-1, 1):
            for rr, xx, ln, mm in ((.0075, .012, .026, WOOD), (.0098, .026, .007, GOLD), (.0088, .032, .008, WOOD)):
                bpy.ops.mesh.primitive_cylinder_add(radius=rr, depth=ln, location=(sg * (L / 2 + xx), 0, 0), rotation=(0, math.pi / 2, 0), vertices=48); k_ = bpy.context.object; k_.data.materials.append(mm); k_.parent = q; bv = k_.modifiers.new('b', 'BEVEL'); bv.width = .0015; bv.segments = 3
                for p in k_.data.polygons: p.use_smooth = True
        for i in range(5): o = tube([(-.010 + i * .0036, (r + .0032) * math.cos(a * .15708), (r + .0032) * math.sin(a * .15708)) for a in range(40)], .0016, CORD, True); o.parent = q
        o = tube([bez([(0, -r - .003, .004), (.004, -r - .035, .01), (.030, -r - .030, -r + .003), (.052, -r - .055, -r + .002)], i / 24) for i in range(25)], .0015, CORD); o.parent = q
        o = tube([bez([(-.004, -r - .003, .004), (-.010, -r - .022, .008), (-.020, -r - .034, -r + .003), (-.012, -r - .060, -r + .002)], i / 24) for i in range(25)], .0015, CORD); o.parent = q
    roll((.02, -.205, .026), math.radians(9), .215, .0235); roll((-.17, .115, .026), math.radians(62), .235, .0235)
    stage_lights()
    if ALPHA: camera((0, -.86, .155), (.0, 0, .115), 34, 2.0, (0, -.18, .04))
    else: camera((-.03, -.58, .56), (.0, .010, .105), 32, 2.8, (-.02, -.02, .08))
elif kind == 'leaves':  # ใบไม้เขียวกับหยดน้ำ
    LF = mat('leaf', (.05, .16, .03), .34, coat=.35, vary=.3); n, l, b = nodes(LF); b.inputs['Subsurface Weight'].default_value = .35; b.inputs['Subsurface Radius'].default_value = (.004, .010, .002); ramp_uv(LF, 0, [(0, (.030, .105, .022)), (.47, (.050, .165, .030)), (.495, (.20, .34, .10)), (.505, (.20, .34, .10)), (.53, (.050, .165, .030)), (1, (.030, .105, .022))])
    uv = n.new('ShaderNodeUVMap'); uv.uv_map = 'uv'; mp = n.new('ShaderNodeSeparateXYZ'); l.new(uv.outputs[0], mp.inputs[0]); a1 = n.new('ShaderNodeMath'); a1.operation = 'SUBTRACT'; a1.inputs[1].default_value = .5; a2 = n.new('ShaderNodeMath'); a2.operation = 'ABSOLUTE'; a3 = n.new('ShaderNodeMath'); a3.operation = 'MULTIPLY_ADD'; a3.inputs[1].default_value = -.62; l.new(mp.outputs[0], a1.inputs[0]); l.new(a1.outputs[0], a2.inputs[0]); l.new(a2.outputs[0], a3.inputs[0]); l.new(mp.outputs[1], a3.inputs[2])
    a4 = n.new('ShaderNodeMath'); a4.operation = 'MULTIPLY'; a4.inputs[1].default_value = 40; l.new(a3.outputs[0], a4.inputs[0]); a5 = n.new('ShaderNodeMath'); a5.operation = 'SINE'; l.new(a4.outputs[0], a5.inputs[0]); a6 = n.new('ShaderNodeMath'); a6.operation = 'POWER'; a6.inputs[1].default_value = 8; a7 = n.new('ShaderNodeMath'); a7.operation = 'ABSOLUTE'; l.new(a5.outputs[0], a7.inputs[0]); l.new(a7.outputs[0], a6.inputs[0]); bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .16; bp.inputs['Distance'].default_value = .0012; bp.invert = True; l.new(a6.outputs[0], bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
    BK = mat('bark', (.10, .055, .028), .6, bump=.6, bscale=90); DEW = bpy.data.materials.new('dew'); DEW.use_nodes = True; dn, dl = DEW.node_tree.nodes, DEW.node_tree.links; dn.clear(); do, dm, df_, dt, dg = [dn.new('ShaderNode' + x) for x in ('OutputMaterial', 'MixShader', 'LayerWeight', 'BsdfTransparent', 'BsdfGlossy')]
    df_.inputs[0].default_value = .22; dt.inputs[0].default_value = (.93, 1, .93, 1); dg.inputs['Roughness'].default_value = .03
    for a_, b_ in ((df_.outputs['Fresnel'], dm.inputs[0]), (dt.outputs[0], dm.inputs[1]), (dg.outputs[0], dm.inputs[2]), (dm.outputs[0], do.inputs[0])): dl.new(a_, b_)
    hub = bpy.data.objects.new('h', None); S.collection.objects.link(hub); hub.location = (-.34, 0, .20)
    def leaf(P, d, up, L, wr, droop, dew):
        d = d.normalized(); sv = d.cross(up).normalized(); nn = sv.cross(d).normalized(); N = 22; pts = []; pos = P.copy(); dd = d.copy(); nr = nn.copy()
        for q in range(N + 1): pts.append((pos.copy(), nr.copy())); pos += dd * (L / N); dd = (dd + Vector((0, 0, -droop / N))).normalized(); nr = sv.cross(dd).normalized()
        W_ = L * wr
        def f(u, v):
            q = min(N, int(round(u * N))); e = (v - .5) * 2; w_ = W_ * (math.sin(math.pi * min(1, u * .97 + .02) ** .80) ** .85) * (1 - .15 * u); p, r_ = pts[q]; return p + sv * w_ * e + r_ * (abs(e) ** 1.4 * w_ * .30 + .10 * w_ * math.sin(u * 15 + e * 2) * abs(e) ** 2)
        o = grid('leaf', N + 1, 11, f, LF, 1); o.parent = hub; o.matrix_parent_inverse = hub.matrix_world.inverted() if False else __import__('mathutils').Matrix.Translation(-hub.location)
        for _ in range(dew):
            u, v = random.uniform(.25, .85), random.uniform(.22, .78); p = Vector(f(round(u * N) / N, v)); r_ = random.choice([.0016, .0022, .0032, .0048]); bpy.ops.mesh.primitive_uv_sphere_add(radius=r_, segments=24, ring_count=14, location=p + pts[int(u * N)][1] * r_ * .30, rotation=pts[int(u * N)][1].to_track_quat('Z', 'Y').to_euler()); q = bpy.context.object; q.scale = (1, 1, .62); q.data.materials.append(DEW); q.parent = hub; q.matrix_parent_inverse = __import__('mathutils').Matrix.Translation(-hub.location)
            for pp in q.data.polygons: pp.use_smooth = True
    def branch(p, r0, cnt, L0, dew):
        o = tube([bez(p, i / 40) for i in range(41)], r0, BK); o.parent = hub; o.matrix_parent_inverse = __import__('mathutils').Matrix.Translation(-hub.location)
        for i in range(cnt):
            t = .16 + .84 * i / (cnt - 1); P = bez(p, t); T = (bez(p, min(1, t + .01)) - bez(p, t - .01)).normalized(); up = Vector((random.uniform(-.2, .2), -.55, .85)).normalized(); sv = T.cross(up).normalized() * (1 if i % 2 else -1)
            leaf(P, T * random.uniform(.55, .85) + sv * random.uniform(.6, .95) + Vector((0, 0, random.uniform(-.1, .3))), up, L0 * random.uniform(.8, 1.12), random.uniform(.20, .235), random.uniform(.5, .95), dew)
    branch([(-.34, .02, .19), (-.18, .0, .30), (.02, -.03, .27), (.24, -.06, .13)], .0034, 13, .135, 6); branch([(-.34, .14, .02), (-.16, .12, .13), (.03, .10, .13), (.27, .09, .02)], .0030, 11, .125, 3)
    if not ALPHA:
        for i in range(26): branch([(random.uniform(-.9, .9), .7 + random.random() * .5, random.uniform(-.4, .8))] * 1 + [(random.uniform(-.9, .9), .8 + random.random() * .5, random.uniform(-.4, .8))] * 2, .003, 5, .17, 0)
    TICK.append(lambda k: setattr(hub, 'rotation_euler', (.020 * math.sin(k * 5.0), .028 * math.sin(k * 3.9 + .6), .012 * math.sin(k * 4.4))))
    area((-.45, .55, .85), (0, 0, .18), .22, 11, (1, .90, .66)); area((-.6, -.55, .65), (0, 0, .15), .40, 8.5, (1, .86, .66)); area((.55, .2, .3), (0, 0, .15), .25, 2.5, (1, .66, .36)); world((.012, .020, .012), st=.8)
    if ALPHA: camera((.02, -.80, .20), (.0, 0, .255), 34, 2.0, (0, -.03, .22))
    else: camera((0, -.66, .30), (0, .0, .215), 32, 2.0, (0, -.05, .20))
elif kind == 'silk':    # ผ้าขาวพลิ้ว
    SK = mat('silk', (.78, .75, .72), .42); b = nodes(SK)[2]; b.inputs['Sheen Weight'].default_value = .6; b.inputs['Subsurface Weight'].default_value = .15; b.inputs['Subsurface Radius'].default_value = (.01, .008, .006); NU, NV = 260, 340
    o = grid('silk', NU, NV, lambda u, v: (0, 0, 0), SK); me = o.data
    def tick(k):
        T = k * 2.0
        for idx, vv in enumerate(me.vertices):
            i, j = divmod(idx, NV); u, v = i / (NU - 1), j / (NV - 1); x = (v - .5) * 2.6; z = (u - .5) * 3.0; s_ = x * .82 + z * .30 + .22 * math.sin(z * 1.6 + T * .5) + .10 * noise.noise((x * .8, z * .6, T * .25))
            h = 0.100 * math.sin(s_ * 9.5 + T * .55) + .058 * math.sin(s_ * 21 + 1.3 - T * .4 + z * .7) + .020 * math.sin(s_ * 43 + z * 1.8 + T * .7) + .10 * noise.noise((s_ * 1.7, z * .45 + T * .16, 3)); sh = -abs(h) * .35
            vv.co = (x + sh * .5, h - .20 * math.sin(z * .7 + .5), z)
        me.update()
    TICK.append(tick); area((-2.0, -1.1, 1.3), (0, 0, 0), .5, 95, (1, .84, .64)); area((1.8, -.4, -.6), (0, 0, 0), .5, 16, (1, .55, .32)); world((.05, .022, .016), st=.5); camera((0, -3.0, 0), (0, 0, 0), 32, 5.6, (0, -.12, 0))
elif kind == 'basket':  # ตะกร้าไม้ไผ่สาน
    table_wall(); BB = mat('bamboo', (.52, .30, .105), .38, coat=.35, bump=.25, bscale=70, vary=.28); BD = mat('bamboo2', (.30, .145, .045), .42, coat=.3, bump=.25, bscale=70, vary=.3)
    RB = lambda z: .082 + .055 * math.sin(min(1, z / .115) * 1.45) ; n_ = 46; H = .125
    def strip(pts, nrm, wv, w_, m):   # แถบแบน
        v = []; 
        for p, a, c in zip(pts, nrm, wv): v += [p - c * w_ / 2 - a * .0007, p + c * w_ / 2 - a * .0007, p + c * w_ / 2 + a * .0007, p - c * w_ / 2 + a * .0007]
        N = len(pts); f = [(i * 4 + e, i * 4 + (e + 1) % 4, (i + 1) * 4 + (e + 1) % 4, (i + 1) * 4 + e) for i in range(N - 1) for e in range(4)]; return mesh('s', v, f, m)
    for i in range(n_):
        a = 2 * math.pi * i / n_; er = Vector((math.cos(a), math.sin(a), 0)); et = Vector((-math.sin(a), math.cos(a), 0)); P = []; A = []; C = []
        for q in range(61): z = H * q / 60; P.append(er * RB(z) + Vector((0, 0, z + .003))); A.append(er); C.append(et)
        strip(P, A, C, .0066, BD)
    rows = 17
    for j in range(rows):
        z = .004 + (H - .008) * j / (rows - 1); P = []; A = []; C = []
        for q in range(n_ * 8 + 1):
            a = 2 * math.pi * q / (n_ * 8); er = Vector((math.cos(a), math.sin(a), 0)); w_ = math.cos(a * n_ / 2 + math.pi * j) * .0024; P.append(er * (RB(z) + w_) + Vector((0, 0, z + .003))); A.append(er); C.append(Vector((0, 0, 1)))
        strip(P, A, C, .0061, BB)
    for z, r in ((H + .003, .0052), (H + .011, .0034), (.004, .0045)): tube([((RB(H if z > .05 else 0) + .001) * math.cos(t * .0628), (RB(H if z > .05 else 0) + .001) * math.sin(t * .0628), z) for t in range(100)], r, BD if r < .005 else BB, True)
    for i in range(56): a = 2 * math.pi * i / 56; r = RB(H) + .001; tube([(r * math.cos(a) + .0066 * math.cos(b_) * math.cos(a), r * math.sin(a) + .0066 * math.cos(b_) * math.sin(a), H + .005 + .0098 * math.sin(b_)) for b_ in [x * .3491 for x in range(18)]], .0011, BB, True, 2)
    for s_ in (-1, 0, 1): tube([((RB(H) + .002) * math.cos(t / 40 * math.pi), s_ * .0060, H * .55 + .02 + .175 * math.sin(t / 40 * math.pi) ** .85) for t in range(41)], .0032, BB if s_ else BD)
    for i in range(9): t = math.pi * (.32 + .36 * i / 8); x_, z_ = (RB(H) + .002) * math.cos(t), H * .55 + .02 + .175 * math.sin(t) ** .85; tube([(x_, .0105 * math.cos(b_), z_ + .0050 * math.sin(b_)) for b_ in [x * .3491 for x in range(18)]], .0016, BD, True, 2)
    # ผ้าเช็ดไม่ใส่ปลา: วางใบไม้เล็กสองใบข้างตะกร้าพอให้มีชีวิต
    stage_lights()
    if ALPHA: camera((0, -.86, .20), (.0, 0, .175), 34, 2.0, (0, -.12, .1))
    else: camera((.0, -.66, .44), (.0, .0, .165), 32, 2.4, (0, -.10, .10))

elif kind == 'clam':    # หอยกาบในจาน ตัวกลางเผยอเห็นมุกด้านใน
    table_wall(); DISH = mat('dish', (.42, .60, .52), .12, coat=1, bump=.03, bscale=5, vary=.10); SHELL = mat('shell', (.6, .45, .3), .34, coat=.45, bump=.22, bscale=120, vary=.25); PEARL = mat('pearl', (.86, .74, .66), .16, coat=.9, bump=.02, bscale=12)
    ramp_uv(SHELL, 1, [(0, (.36, .22, .13)), (.35, (.62, .46, .30)), (.52, (.46, .31, .20)), (.70, (.70, .56, .40)), (1, (.80, .70, .56))])
    prof = [(0, .006), (.05, .006), (.080, .0065), (.100, .010), (.118, .018), (.132, .028), (.138, .0315)]
    def pr_(u):
        x = u * (len(prof) - 1); i = min(int(x), len(prof) - 2); f = x - i; f = f * f * (3 - 2 * f) * .4 + f * .6; return [a + (b - a) * f for a, b in zip(prof[i], prof[i + 1])]
    o = grid('dish', 60, 160, lambda u, v: (pr_(u)[0] * 1.06 * math.cos(v * 2 * math.pi), pr_(u)[0] * 1.06 * math.sin(v * 2 * math.pi), pr_(u)[1]), DISH, wrap=True); x = o.modifiers.new('t', 'SOLIDIFY'); x.thickness = .0045; x.offset = -1
    def valve(par, up, tilt, A=.046, Bb=.042, D=.0165):       # หอยแครง/หอยกาบ: สันรัศมีแผ่จากขั้วบานพับ
        nr = 26
        def f(s, v, off=0):
            a = -math.pi * 1.14 / 2 + v * math.pi * 1.14; s = max(s, 1e-3); R_ = 2 * Bb * (1 - .10 * abs(math.sin(a)) ** 3) * (.62 + .38 * math.cos(a)); rib = 0 if off else math.cos(v * 2 * math.pi * nr) * .00085 * s ** .8 * (1 - .6 * abs(2 * v - 1) ** 4)
            edge = 1 + (.012 * math.cos(v * 2 * math.pi * nr) * s ** 6); x, y = R_ * s * edge * math.sin(a) * A / Bb * .86, -R_ * s * edge * math.cos(a)
            u_ = max(0, 1 - abs(2 * v - 1) ** 3.2); z = D * (math.sin(math.pi * min(1, s ** .62)) ** .75 if s < .33 else (1 - ((s - .306) / .694) ** 2.1) ** .60 if s < 1 else 0) * u_ ** .45
            return (x, y, up * max(0, z + rib * (1 if z > .001 else 0) + .00016 * math.sin(s * 70) * (0 if off else 1) - off))
        h = bpy.data.objects.new('h', None); S.collection.objects.link(h); h.parent = par; h.location = (0, Bb, 0); h.rotation_euler = (-tilt, 0, 0)
        for off, m in ((0, SHELL), (.0011, PEARL)):
            o = grid('v', 130, 420, lambda s, v, off=off: f(s, v, off), m); o.parent = h
    def clam(c, rz, op=0, k=1, rx=0):
        q = bpy.data.objects.new('c', None); S.collection.objects.link(q); q.location = c; q.rotation_euler = (rx, 0, rz); q.scale = (k, k, k); valve(q, 1, op); valve(q, -1, 0)
    clam((-.004, -.046, .027), math.radians(-52), math.radians(38), 1.16, .10); clam((-.070, .030, .024), .55, 0, .98, .10); clam((.066, .036, .023), -.45, 0, 1.0, .06); clam((-.004, .070, .025), .15, 0, .92, .20)
    stage_lights(); area((.02, -.50, .16), (0, -.04, .035), .10, .5, (1, .86, .68))
    if ALPHA: camera((0, -.80, .19), (.0, 0, .135), 34, 2.0, (0, -.09, .035))
    else: camera((.0, -.44, .36), (.0, .02, .095), 32, 2.6, (0, -.07, .04))

# ================= เรนเดอร์ =================
R.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'; S.cycles.max_bounces = 7; S.cycles.transparent_max_bounces = 12; S.cycles.device = 'CPU'
S.cycles.caustics_reflective = S.cycles.caustics_refractive = False; R.use_persistent_data = True; S.cycles.seed = 3
R.resolution_x, R.resolution_y = int(1080 * SC), int(1920 * SC); S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = opt('--exp', 0.0); R.image_settings.file_format = 'PNG'
if ALPHA:
    for o in HIDE: o.visible_camera = False
    R.film_transparent = True; R.image_settings.color_mode = 'RGBA'
else: R.image_settings.color_mode = 'RGB'
skip = '--resume' in sys.argv
for i, k in enumerate(frames):
    p = out if len(frames) == 1 else out.replace('.png', f'-{i:04d}.png')
    if skip and os.path.exists(p): continue
    for t in TICK: t(k)
    R.filepath = p; bpy.ops.render.render(write_still=True)
