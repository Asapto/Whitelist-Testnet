"""Usage: python3 render.py <shot> <mode beauty|wire> <percent> <samples> [suffix]
shots: hero, hero-m, dessus, ing:<name>"""
import sys, os, math, random, json
import bpy, bmesh
from mathutils import Vector, Euler
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
bpy.ops.wm.read_factory_settings(use_empty=True)
import lib
from lib import *

OUT = os.path.join(HERE, 'renders')
shot, mode = sys.argv[1], sys.argv[2]
pct = int(sys.argv[3]); samples = int(sys.argv[4])
suffix = sys.argv[5] if len(sys.argv) > 5 else ''
WIRE = mode == 'wire'
ING = shot.startswith('ing:')

sc = bpy.context.scene
sc.render.engine = 'CYCLES'
cy = sc.cycles
cy.device = 'CPU'
cy.samples = samples
cy.use_adaptive_sampling = True
cy.adaptive_threshold = 0.015
cy.use_denoising = not WIRE
try:
    cy.denoiser = 'OPENIMAGEDENOISE'
except Exception as e:
    print('denoiser', e)
cy.max_bounces = 6; cy.diffuse_bounces = 3; cy.glossy_bounces = 3; cy.transparent_max_bounces = 24
cy.caustics_reflective = False; cy.caustics_refractive = False
cy.sample_clamp_indirect = 4.0
sc.render.threads_mode = 'FIXED'; sc.render.threads = 4
sc.render.resolution_percentage = pct
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
sc.render.film_transparent = ING
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']


def srgb2lin(c):
    return tuple(((x / 255) / 12.92 if x / 255 <= 0.04045 else ((x / 255 + 0.055) / 1.055) ** 2.4) for x in c)


WIRE_BG = (3, 18, 14)
PALE = (0.80, 0.95, 0.88)
RED = (1.0, 0.07, 0.03)


def look_at(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler()


def camera(loc, target, lens, fstop=None, focus=None):
    cd = bpy.data.cameras.new('cam'); c = bpy.data.objects.new('cam', cd)
    sc.collection.objects.link(c); sc.camera = c
    c.location = loc; look_at(c, target); cd.lens = lens; cd.sensor_width = 36
    cd.clip_start = 0.01; cd.clip_end = 50
    if fstop and not WIRE:
        cd.dof.use_dof = True; cd.dof.aperture_fstop = fstop
        cd.dof.focus_distance = (Vector(focus if focus else target) - Vector(loc)).length
    return c


def sun(vec, strength, color=(1.0, 0.60, 0.33), angle=2.5):
    d = bpy.data.lights.new('sun', 'SUN'); o = bpy.data.objects.new('sun', d)
    sc.collection.objects.link(o)
    d.energy = strength; d.color = color; d.angle = math.radians(angle)
    o.rotation_euler = (-Vector(vec)).to_track_quat('-Z', 'Y').to_euler()
    return o


def area(loc, target, size, power, color=(1, 1, 1)):
    d = bpy.data.lights.new('area', 'AREA'); o = bpy.data.objects.new('area', d)
    sc.collection.objects.link(o)
    d.energy = power; d.size = size; d.color = color
    o.location = loc; look_at(o, target)
    return o


def table(size=6.0):
    G = 60
    verts, faces = [], []
    for j in range(G + 1):
        for i in range(G + 1):
            verts.append(Vector(((i / G - 0.5) * size, (j / G - 0.5) * size, 0)))
    for j in range(G):
        for i in range(G):
            a = j * (G + 1) + i
            faces.append([a, a + 1, a + G + 2, a + G + 1])
    o = mkobj('table', verts, faces, 'table', sub=0, wire_lv=0)
    o['floor'] = 1
    return o


def scatter_scene(top=False):
    """Hero / top scene: peel + pizza + loose ingredients on a dark table."""
    table()
    grp = empty('group')
    pl = peel(grp); pl.location.z = 0.014
    pz = pizza('pizza', 3, grp); pz.location.z = 0.014
    grp.rotation_euler.z = math.radians(0 if top else 24)
    rnd = random.Random(11)
    if top:
        items = [('tomato', (-0.235, 0.165), 0.030), ('tomato', (-0.215, 0.105), 0.021), ('tomato', (0.245, -0.215), 0.026),
                 ('sprig', (0.24, 0.20), 1.0), ('mush', (-0.24, -0.20), 0.024), ('mush', (-0.215, -0.262), 0.019),
                 ('olive', (0.225, 0.02), 1), ('olive', (0.25, 0.045), 1), ('olive', (0.236, -0.02), 1),
                 ('olive', (-0.24, -0.02), 1), ('olive', (-0.222, 0.012), 1),
                 ('leafs', (-0.08, 0.235), 1), ('leafs', (0.10, -0.245), 2), ('chili', (0.03, 0.245), 1),
                 ('mozza', (-0.262, 0.27), 1), ('pepper', (0.275, -0.085), 1)]
    else:
        items = [('tomato', (-0.275, 0.0), 0.031), ('tomato', (-0.225, -0.085), 0.021), ('tomato', (0.295, 0.09), 0.029),
                 ('tomato', (0.21, -0.19), 0.018),
                 ('sprig', (0.275, -0.05), 1.0), ('mush', (-0.165, -0.205), 0.024), ('mush', (-0.235, -0.165), 0.019),
                 ('olive', (0.13, -0.24), 1), ('olive', (0.165, -0.222), 1), ('olive', (0.10, -0.268), 1),
                 ('olive', (-0.105, -0.255), 1), ('olive', (0.245, -0.125), 1),
                 ('leafs', (0.235, 0.01), 2), ('chili', (-0.125, 0.305), 1),
                 ('mozza', (-0.31, 0.17), 1), ('pepper', (0.32, 0.25), 1), ('tomato', (-0.215, 0.275), 0.033),
                 ('onion', (0.205, 0.31), 1)]
    k = 0
    for kind, (x, y), s in items:
        k += 1
        if kind == 'tomato':
            o = tomato('tom%d' % k, s, k, accent=True)
            place(o, (x, y, 0), (rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), rnd.uniform(0, 6)))
            o.location.z = 0.002
        elif kind == 'sprig':
            o = basil_sprig('sprig%d' % k, k)
            place(o, (x, y, 0.016), (math.radians(78), 0, math.radians(200 if not top else 130)))
        elif kind == 'mush':
            o = mushroom('mush%d' % k, s, k)
            if k % 2:
                place(o, (x, y, s * 0.85 * 1.25), (0, 0, rnd.uniform(0, 6)))
            else:
                place(o, (x, y, s * 0.95), (math.radians(100), 0, rnd.uniform(0, 6)))
        elif kind == 'olive':
            o = olive('ol%d' % k, k, 'olive' if k % 3 else 'olive_green')
            place(o, (x, y, 0.0093), (PI / 2, 0, rnd.uniform(0, 6)))
        elif kind == 'leafs':
            l = leaf('lf%d' % k, L=0.056, W=0.022, seed=k * 3)
            place(l, (x, y, 0.002), (0.0, 0.0, rnd.uniform(0, 6)))
        elif kind == 'chili':
            o = chili('chili%d' % k, seed=k, accent=True)
            place(o, (x, y, 0.0095), (PI / 2, 0, math.radians(200 if not top else 100)))
        elif kind == 'mozza':
            place(mozza_ball('moz%d' % k, 0.027, k), (x, y, 0.0225))
        elif kind == 'pepper':
            o = pepper('pep%d' % k, mat='pepper_y', seed=k)
            place(o, (x, y, 0.036), (math.radians(96), 0.2, rnd.uniform(0, 6)))
        elif kind == 'pepper2':
            o = pepper('pep%d' % k, mat='pepper_r', seed=k + 3)
            place(o, (x, y, 0.0425), (0.05, 0.05, 1.0))
        elif kind == 'onion':
            place(onion('on%d' % k, 0.034, k), (x, y, 0.033), (0.1, 0.1, 0))


# ---------------------------------------------------------------- shots
if shot in ('hero', 'hero-m'):
    scatter_scene()
    if shot == 'hero':
        sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
        camera((0.0, -0.82, 0.385), (0.0, -0.005, 0.0), 50, 3.2, (0, -0.08, 0.02))
    else:
        sc.render.resolution_x, sc.render.resolution_y = 1080, 1620
        camera((0.0, -0.86, 0.78), (0.0, -0.035, 0.0), 52, 3.2, (0, -0.05, 0.02))
    sun((-0.62, 0.78, 0.29), 7.0)
    area((0.3, -0.9, 0.8), (0, 0, 0), 1.2, 4.5, (1.0, 0.9, 0.8))
    bg.inputs[0].default_value = (0.012, 0.008, 0.006, 1); bg.inputs[1].default_value = 1.0
elif shot == 'dessus':
    scatter_scene(top=True)
    sc.render.resolution_x, sc.render.resolution_y = 1400, 1400
    camera((0.0, 0.0, 1.55), (0.0, 0.0, 0.0), 100)
    sun((-0.60, 0.62, 0.50), 4.2, angle=3.0)
    area((0.4, -0.5, 1.0), (0, 0, 0), 1.5, 14, (0.8, 0.88, 1.0))
    bg.inputs[0].default_value = (0.014, 0.010, 0.008, 1)
elif ING:
    name = shot[4:]
    rnd = random.Random(5)
    if name == 'tomate':
        place(tomato('t1', 0.034, 21, accent=True), (0.0, 0.0, 0.0), (0.12, -0.1, 0.4))
        place(tomato('t2', 0.022, 22, accent=True), (0.052, -0.030, 0.0), (-0.25, 0.2, 2.0))
    elif name == 'basilic':
        place(basil_top('s1', 4, accent=True), (0, 0, 0.019), (math.radians(38), 0, math.radians(-25)))
    elif name == 'olive':
        place(olive('o1', 1, 'olive', s=1.5), (-0.014, 0.004, 0.014), (PI / 2, 0, 0.5))
        place(olive('o2', 2, 'olive_green', s=1.4), (0.016, -0.012, 0.0133), (PI / 2, 0, 2.2))
        place(olive('o3', 3, 'olive', s=1.3), (0.012, 0.022, 0.0123), (PI / 2 - 0.5, 0, 4.0))
        l = leaf('ol_leaf', L=0.062, W=0.0085, nu=4, nv=10, cup=0.5, arch=0.12, pucker=0.0, shp=0.85, seed=3, mat='green')
        place(l, (-0.036, -0.03, 0.002), (0, 0, -1.2))
    elif name == 'champignon':
        place(mushroom('m1', 0.030, 31, accent=True), (0.0, 0.0, 0.030 * 0.85 * 1.25), (0.05, 0.08, 0.3))
        place(mushroom('m2', 0.022, 32, accent=True), (0.050, -0.022, 0.0215), (math.radians(104), 0, 2.4))
    elif name == 'poivron':
        place(pepper('p1', mat='pepper_y', seed=2), (0, 0, 0.0425), (0.08, 0.06, 0.4))
        place(pepper('p2', R=0.034, H=0.075, mat='pepper_r', seed=6), (0.072, -0.030, 0.031), (math.radians(98), 0.3, -0.9))
    elif name == 'mozzarella':
        place(mozza_ball('b1', 0.030, 3), (-0.012, 0.008, 0.026))
        place(mozza_slice('sl1', seed=1), (0.040, -0.022, 0.0045), (0.0, 0.0, 0))
        place(mozza_slice('sl2', seed=2), (0.060, 0.004, 0.0095), (0.20, -0.25, 1))
        l = leaf('mz_leaf', L=0.045, W=0.018, seed=8)
        place(l, (0.012, -0.060, 0.002), (0.0, 0, 1.9))
    elif name == 'oignon':
        place(onion('on1', 0.036, 2), (0, 0, 0.035), (0.08, 0.1, 0))
        place(onion_ring('r1', 0.025, 1), (0.058, -0.028, 0.006), (0, 0, 0))
        place(onion_ring('r2', 0.018, 2), (0.070, -0.012, 0.0085), (0.35, 0.1, 1))
    elif name == 'piment':
        place(chili('c1', L=0.12, seed=1, accent=True), (-0.03, 0.03, 0.0095), (PI / 2, 0, math.radians(-50)))
        place(chili('c2', L=0.10, R=0.0085, seed=4, accent=True), (-0.02, 0.012, 0.0085), (PI / 2, 0, math.radians(-28)))
    # shadow catcher
    bpy.ops.mesh.primitive_plane_add(size=4)
    pl = bpy.context.active_object; pl.name = 'catcher'; pl.is_shadow_catcher = True; pl['floor'] = 1; pl['catcher'] = 1
    if os.environ.get('NOCATCH'):
        pl.hide_render = True
    FIT = {'piment': 0.80, 'basilic': 0.88}
    # frame: bounding sphere of all mesh objects
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in sc.objects:
        if o.type == 'MESH' and not o.get('floor'):
            oe = o.evaluated_get(dg)
            pts += [oe.matrix_world @ Vector(c) for c in oe.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    ctr = (mn + mx) / 2; rad = (mx - mn).length / 2
    sc.render.resolution_x = sc.render.resolution_y = 1200
    lens = 85
    dist = rad / math.tan(math.atan(18 / lens)) * FIT.get(name, 0.86)
    d = Vector((0.0, -math.cos(math.radians(38)), math.sin(math.radians(38))))
    camera(ctr + d * dist, ctr, lens)
    sun((-0.50, 0.40, 1.0), 2.6, (1.0, 0.90, 0.78), 18.0)
    area(ctr + Vector((0.35, -0.5, 0.45)), ctr, 0.8, 5 * (dist / 0.5) ** 2, (0.92, 0.96, 1.0))
    area(ctr + Vector((-0.5, 0.1, 0.25)), ctr, 0.6, 2 * (dist / 0.5) ** 2, (1.0, 0.9, 0.8))
    bg.inputs[0].default_value = (0.10, 0.095, 0.09, 1)

sc.view_settings.view_transform = 'AgX'
try:
    sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception as e:
    print('look', e)
if ING:
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'

# ---------------------------------------------------------------- wire conversion
if WIRE:
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    bgc = srgb2lin(WIRE_BG)
    bg.inputs[0].default_value = (*bgc, 1)
    for o in list(sc.objects):
        if o.type == 'LIGHT':
            bpy.data.objects.remove(o)

    def emis(name, col, strength):
        m = bpy.data.materials.new(name); m.use_nodes = True
        nt = m.node_tree
        for n in list(nt.nodes):
            nt.nodes.remove(n)
        out = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission')
        e.inputs[0].default_value = (*col, 1); e.inputs[1].default_value = strength
        nt.links.new(e.outputs[0], out.inputs[0])
        return m

    def shell(name, col, glow, dim):
        m = bpy.data.materials.new(name); m.use_nodes = True
        nt = m.node_tree
        for n in list(nt.nodes):
            nt.nodes.remove(n)
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        tr = nt.nodes.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (dim, dim, dim, 1)
        e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*col, 1)
        lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = 0.12
        mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = glow
        nt.links.new(lw.outputs['Facing'], mu.inputs[0]); nt.links.new(mu.outputs[0], e.inputs[1])
        ad = nt.nodes.new('ShaderNodeAddShader')
        nt.links.new(tr.outputs[0], ad.inputs[0]); nt.links.new(e.outputs[0], ad.inputs[1])
        nt.links.new(ad.outputs[0], out.inputs[0])
        return m

    line_pale = emis('line_pale', PALE, 0.95)
    line_dim = emis('line_dim', PALE, 0.32)
    line_mid = emis('line_mid', PALE, 0.50)
    line_red = emis('line_red', RED, 1.6)
    line_floor = emis('line_floor', PALE, 0.045)
    sh_pale = shell('sh_pale', PALE, 0.10, 0.42)
    sh_red = shell('sh_red', RED, 0.16, 0.42)
    sh_floor = shell('sh_floor', PALE, 0.0, 1.0)
    sh_board = shell('sh_board', PALE, 0.0, 0.55)
    pt_pale = emis('pt_pale', (1, 1, 1), 6.0)
    pt_red = emis('pt_red', RED, 8.0)

    cam = sc.camera
    # line thickness: aim ~1.5 px at the object's distance
    fpx = cam.data.lens / 36 * max(sc.render.resolution_x, sc.render.resolution_y)

    def px_size(o):
        d = (o.matrix_world.translation - cam.matrix_world.translation).length
        return d / fpx

    bpy.context.view_layer.update()
    rnd = random.Random(2)
    point_list = []
    for o in list(sc.objects):
        if o.type != 'MESH':
            continue
        if o.get('catcher'):
            bpy.data.objects.remove(o); continue
        for m in list(o.modifiers):
            if m.type == 'SOLIDIFY':
                o.modifiers.remove(m)
            elif m.type == 'SUBSURF':
                m.levels = m.render_levels = int(o.get('wire_lv', 1))
            elif m.type == 'BEVEL':
                m.segments = 1
        th = px_size(o) * (1.35 if not ING else 2.0)
        w = o.modifiers.new('wire', 'WIREFRAME')
        w.thickness = th; w.use_replace = False; w.material_offset = 1; w.use_even_offset = False; w.use_boundary = True
        o.data.materials.clear()
        if o.get('floor'):
            o.data.materials.append(sh_floor); o.data.materials.append(line_floor)
        elif o.get('board'):
            o.data.materials.append(sh_board); o.data.materials.append(line_dim)
        elif o.get('is_pizza'):
            o.data.materials.append(sh_pale); o.data.materials.append(line_mid)
        elif o.get('accent'):
            o.data.materials.append(sh_red); o.data.materials.append(line_red)
        else:
            o.data.materials.append(sh_pale); o.data.materials.append(line_pale)
        frac = float(o.get('pts', 0.0))
        if frac > 0:
            mw = o.matrix_world
            # points on the cage vertices
            for v in o.data.vertices:
                if rnd.random() < frac:
                    point_list.append((mw @ v.co, bool(o.get('accent')) or rnd.random() < 0.18, th))
    # glowing points
    for red in (False, True):
        bm = bmesh.new()
        for co, r, th in point_list:
            if r != red:
                continue
            res = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=th * 1.9)
            bmesh.ops.translate(bm, verts=res['verts'], vec=co)
        me = bpy.data.meshes.new('pts'); bm.to_mesh(me); bm.free()
        po = bpy.data.objects.new('pts', me); sc.collection.objects.link(po)
        me.materials.append(pt_red if red else pt_pale)
    print('points', len(point_list))

fn = os.path.join(OUT, '%s_%s%s.png' % (shot.replace(':', '_'), mode, suffix))
sc.render.filepath = fn
if os.environ.get('SAVE_BLEND'):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, '%s_%s.blend' % (shot.replace(':', '_'), mode)))
import time
t = time.time()
bpy.ops.render.render(write_still=True)
print('RENDERED', fn, round(time.time() - t, 1), 's')
