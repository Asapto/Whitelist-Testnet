"""O'Cadre v6 - procedural food library (Blender 5.x, Cycles). Everything is modelled here, no external assets."""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler, noise

PI = math.pi


def nz(p, s=1.0, off=0.0):
    v = Vector(p) * s + Vector((off, off * 1.7 + 3.1, off * 0.3 + 7.7))
    return noise.noise(v)


# ---------------------------------------------------------------- node helpers
def setin(nt, sock, val):
    if isinstance(val, bpy.types.NodeSocket):
        nt.links.new(val, sock)
    elif isinstance(val, (tuple, list)) and len(val) == 3 and sock.type == 'RGBA':
        sock.default_value = (*val, 1.0)
    else:
        sock.default_value = val


def N(nt, kind, **kw):
    n = nt.nodes.new(kind)
    for k, v in kw.items():
        if hasattr(n, k) and not isinstance(v, bpy.types.NodeSocket) and k in ('data_type', 'interpolation_type', 'operation', 'blend_type', 'feature', 'noise_dimensions'):
            setattr(n, k, v)
    for k, v in kw.items():
        if k in ('data_type', 'interpolation_type', 'operation', 'blend_type', 'feature', 'noise_dimensions'):
            continue
        setin(nt, n.inputs[k] if not isinstance(k, int) else n.inputs[k], v)
    return n


def mixc(nt, fac, a, b):
    n = nt.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'
    setin(nt, n.inputs[0], fac); setin(nt, n.inputs[6], a); setin(nt, n.inputs[7], b)
    return n.outputs[2]


def mixf(nt, fac, a, b):
    n = nt.nodes.new('ShaderNodeMix'); n.data_type = 'FLOAT'
    setin(nt, n.inputs[0], fac); setin(nt, n.inputs[2], a); setin(nt, n.inputs[3], b)
    return n.outputs[0]


def maprange(nt, v, a, b, c=0.0, d=1.0):
    n = nt.nodes.new('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'
    setin(nt, n.inputs[0], v)
    n.inputs[1].default_value = a; n.inputs[2].default_value = b
    n.inputs[3].default_value = c; n.inputs[4].default_value = d
    return n.outputs[0]


def math_(nt, op, a, b=None):
    n = nt.nodes.new('ShaderNodeMath'); n.operation = op
    setin(nt, n.inputs[0], a)
    if b is not None:
        setin(nt, n.inputs[1], b)
    return n.outputs[0]


def noisetex(nt, vec, scale, detail=3.0, rough=0.55, dist=0.0):
    n = nt.nodes.new('ShaderNodeTexNoise')
    if vec is not None:
        nt.links.new(vec, n.inputs['Vector'])
    n.inputs['Scale'].default_value = scale
    n.inputs['Detail'].default_value = detail
    n.inputs['Roughness'].default_value = rough
    n.inputs['Distortion'].default_value = dist
    return n.outputs[0]


def newmat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(b.outputs[0], out.inputs[0])
    tc = nt.nodes.new('ShaderNodeTexCoord')
    return m, nt, b, out, tc


def bump(nt, height, strength=0.5, dist=0.001):
    n = nt.nodes.new('ShaderNodeBump')
    setin(nt, n.inputs['Height'], height)
    n.inputs['Strength'].default_value = strength
    n.inputs['Distance'].default_value = dist
    return n.outputs[0]


_MATS = {}


def mat_food(name, c1, c2, nscale=30.0, rough=0.4, sss=0.0, sss_rad=(1.0, 0.3, 0.1), sss_scale=0.008,
             coat=0.0, bscale=120.0, bstr=0.2, bdist=0.0005, spec=0.5, lo=0.35, hi=0.65):
    if name in _MATS:
        return _MATS[name]
    m, nt, b, out, tc = newmat(name)
    co = tc.outputs['Object']
    f = maprange(nt, noisetex(nt, co, nscale, 4.0), lo, hi)
    setin(nt, b.inputs['Base Color'], mixc(nt, f, c1, c2))
    b.inputs['Roughness'].default_value = rough
    b.inputs['Subsurface Weight'].default_value = sss
    b.inputs['Subsurface Radius'].default_value = sss_rad
    b.inputs['Subsurface Scale'].default_value = sss_scale
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.08
    b.inputs['Specular IOR Level'].default_value = spec
    if bstr > 0:
        setin(nt, b.inputs['Normal'], bump(nt, noisetex(nt, co, bscale, 3.0), bstr, bdist))
    _MATS[name] = m
    return m


def mat_pizza():
    if 'pizza' in _MATS:
        return _MATS['pizza']
    m, nt, b, out, tc = newmat('pizza')
    co = tc.outputs['Object']
    uv = nt.nodes.new('ShaderNodeUVMap').outputs[0]
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(uv, sep.inputs[0])
    mm = math_(nt, 'MAXIMUM', math_(nt, 'ABSOLUTE', sep.outputs[0]), math_(nt, 'ABSOLUTE', sep.outputs[1]))
    n1 = noisetex(nt, co, 45.0, 3.0)
    m2 = math_(nt, 'ADD', mm, math_(nt, 'MULTIPLY', math_(nt, 'SUBTRACT', n1, 0.5), 0.07))
    sauce_mask = maprange(nt, m2, 0.795, 0.835, 1.0, 0.0)
    n2 = noisetex(nt, co, 26.0, 4.0, 0.6, 0.6)
    cheese_mask = maprange(nt, n2, 0.47, 0.57)
    n3 = noisetex(nt, co, 85.0, 3.0, 0.6)
    brown = maprange(nt, n3, 0.56, 0.74)
    cheese = mixc(nt, brown, (0.92, 0.70, 0.36), (0.50, 0.19, 0.04))
    n5 = noisetex(nt, co, 260.0, 1.0)
    herb = maprange(nt, n5, 0.70, 0.74)
    sauce = mixc(nt, maprange(nt, n3, 0.3, 0.7), (0.52, 0.035, 0.012), (0.30, 0.018, 0.008))
    sauce = mixc(nt, math_(nt, 'MULTIPLY', herb, 0.8), sauce, (0.03, 0.07, 0.012))
    n4 = noisetex(nt, co, 30.0, 5.0, 0.65)
    ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(n4, ramp.inputs[0])
    e = ramp.color_ramp.elements
    e[0].position = 0.30; e[0].color = (0.76, 0.47, 0.17, 1)
    e[1].position = 0.70; e[1].color = (0.10, 0.04, 0.013, 1)
    e2 = ramp.color_ramp.elements.new(0.52); e2.color = (0.50, 0.23, 0.06, 1)
    crust = ramp.outputs[0]
    # flour dusting on the rim: fine pale speckle
    fl = maprange(nt, noisetex(nt, co, 400.0, 2.0), 0.62, 0.75)
    crust = mixc(nt, math_(nt, 'MULTIPLY', fl, 0.35), crust, (0.85, 0.74, 0.58))
    top = mixc(nt, cheese_mask, sauce, cheese)
    setin(nt, b.inputs['Base Color'], mixc(nt, sauce_mask, crust, top))
    rgh = mixf(nt, sauce_mask, 0.78, mixf(nt, cheese_mask, 0.22, 0.34))
    setin(nt, b.inputs['Roughness'], rgh)
    setin(nt, b.inputs['Subsurface Weight'], math_(nt, 'MULTIPLY', math_(nt, 'MULTIPLY', sauce_mask, cheese_mask), 0.5))
    b.inputs['Subsurface Radius'].default_value = (1.0, 0.55, 0.25)
    b.inputs['Subsurface Scale'].default_value = 0.004
    b.inputs['Coat Weight'].default_value = 0.0
    hin = math_(nt, 'MULTIPLY', sauce_mask, math_(nt, 'ADD', math_(nt, 'MULTIPLY', cheese_mask, 0.8), math_(nt, 'MULTIPLY', n3, 0.25)))
    hout = math_(nt, 'MULTIPLY', math_(nt, 'SUBTRACT', 1.0, sauce_mask),
                 math_(nt, 'ADD', math_(nt, 'MULTIPLY', n4, 1.2), math_(nt, 'MULTIPLY', noisetex(nt, co, 150.0, 3.0), 0.5)))
    setin(nt, b.inputs['Normal'], bump(nt, math_(nt, 'ADD', hin, hout), 0.55, 0.0016))
    _MATS['pizza'] = m
    return m


def mat_wood():
    if 'wood' in _MATS:
        return _MATS['wood']
    m, nt, b, out, tc = newmat('wood')
    mp = nt.nodes.new('ShaderNodeMapping'); nt.links.new(tc.outputs['Object'], mp.inputs[0])
    mp.inputs['Scale'].default_value = (38.0, 2.2, 14.0)
    n = noisetex(nt, mp.outputs[0], 1.0, 5.0, 0.6, 1.2)
    n2 = noisetex(nt, mp.outputs[0], 6.0, 2.0, 0.5, 0.0)
    f = maprange(nt, n, 0.3, 0.7)
    col = mixc(nt, f, (0.30, 0.15, 0.06), (0.14, 0.06, 0.024))
    col = mixc(nt, math_(nt, 'MULTIPLY', maprange(nt, n2, 0.45, 0.6), 0.35), col, (0.08, 0.033, 0.013))
    setin(nt, b.inputs['Base Color'], col)
    setin(nt, b.inputs['Roughness'], mixf(nt, f, 0.42, 0.58))
    setin(nt, b.inputs['Normal'], bump(nt, math_(nt, 'ADD', n, math_(nt, 'MULTIPLY', n2, 0.4)), 0.35, 0.0006))
    _MATS['wood'] = m
    return m


def mat_table():
    if 'table' in _MATS:
        return _MATS['table']
    m, nt, b, out, tc = newmat('table')
    co = tc.outputs['Object']
    n = noisetex(nt, co, 3.5, 7.0, 0.72, 0.4)
    n2 = noisetex(nt, co, 140.0, 4.0, 0.65)
    col = mixc(nt, maprange(nt, n, 0.3, 0.75), (0.006, 0.005, 0.0045), (0.014, 0.012, 0.010))
    ln = nt.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; nt.links.new(co, ln.inputs[0])
    vg = maprange(nt, ln.outputs['Value'], 0.25, 0.85, 1.0, 0.0)
    setin(nt, b.inputs['Base Color'], mixc(nt, vg, (0.001, 0.001, 0.001), col))
    setin(nt, b.inputs['Roughness'], mixf(nt, maprange(nt, n, 0.35, 0.7), 0.44, 0.62))
    setin(nt, b.inputs['Specular IOR Level'], math_(nt, 'MULTIPLY', vg, 0.5))
    setin(nt, b.inputs['Normal'], bump(nt, math_(nt, 'ADD', math_(nt, 'MULTIPLY', n, 0.5), n2), 0.25, 0.0005))
    _MATS['table'] = m
    return m


def mat_basil():
    if 'basil' in _MATS:
        return _MATS['basil']
    m, nt, b, out, tc = newmat('basil')
    co = tc.outputs['Object']
    uv = nt.nodes.new('ShaderNodeUVMap').outputs[0]
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(uv, sep.inputs[0])
    mid = maprange(nt, math_(nt, 'ABSOLUTE', math_(nt, 'SUBTRACT', sep.outputs[0], 0.5)), 0.0, 0.035, 1.0, 0.0)
    n = noisetex(nt, co, 60.0, 3.0)
    col = mixc(nt, maprange(nt, n, 0.3, 0.7), (0.045, 0.19, 0.02), (0.10, 0.30, 0.035))
    col = mixc(nt, math_(nt, 'MULTIPLY', mid, 0.7), col, (0.28, 0.45, 0.10))
    setin(nt, b.inputs['Base Color'], col)
    b.inputs['Roughness'].default_value = 0.32
    b.inputs['Specular IOR Level'].default_value = 0.6
    setin(nt, b.inputs['Normal'], bump(nt, noisetex(nt, co, 500.0, 2.0), 0.15, 0.0003))
    tr = nt.nodes.new('ShaderNodeBsdfTranslucent'); tr.inputs[0].default_value = (0.30, 0.62, 0.05, 1)
    mx = nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = 0.38
    nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0])
    _MATS['basil'] = m
    return m


def mat_mushroom(baked=False):
    key = 'mushroom_baked' if baked else 'mushroom'
    if key in _MATS:
        return _MATS[key]
    m, nt, b, out, tc = newmat(key)
    co = tc.outputs['Object']
    n = noisetex(nt, co, 55.0, 4.0)
    col = mixc(nt, maprange(nt, n, 0.35, 0.72), (0.86, 0.74, 0.56), (0.62, 0.42, 0.24)) if not baked else mixc(nt, maprange(nt, n, 0.3, 0.7), (0.46, 0.27, 0.12), (0.22, 0.10, 0.04))
    gills = maprange(nt, nt.nodes.new('ShaderNodeVertexColor').outputs[0], 0.2, 0.8)
    col = mixc(nt, gills, col, (0.16, 0.085, 0.05))
    setin(nt, b.inputs['Base Color'], col)
    b.inputs['Roughness'].default_value = 0.6
    b.inputs['Subsurface Weight'].default_value = 0.12 if baked else 0.35
    b.inputs['Subsurface Radius'].default_value = (1.0, 0.7, 0.5)
    b.inputs['Subsurface Scale'].default_value = 0.004
    setin(nt, b.inputs['Normal'], bump(nt, noisetex(nt, co, 300.0, 3.0), 0.2, 0.0004))
    _MATS[key] = m
    return m


def mat_onion():
    if 'onion' in _MATS:
        return _MATS['onion']
    m, nt, b, out, tc = newmat('onion')
    co = tc.outputs['Object']
    uv = nt.nodes.new('ShaderNodeUVMap').outputs[0]
    mp = nt.nodes.new('ShaderNodeMapping'); nt.links.new(uv, mp.inputs[0])
    mp.inputs['Scale'].default_value = (60.0, 1.2, 1.0)
    n = noisetex(nt, mp.outputs[0], 1.0, 3.0, 0.6, 0.3)
    col = mixc(nt, maprange(nt, n, 0.3, 0.72), (0.20, 0.018, 0.075), (0.48, 0.09, 0.22))
    setin(nt, b.inputs['Base Color'], col)
    b.inputs['Roughness'].default_value = 0.28
    b.inputs['Coat Weight'].default_value = 0.25
    b.inputs['Subsurface Weight'].default_value = 0.2
    b.inputs['Subsurface Radius'].default_value = (1.0, 0.3, 0.5)
    b.inputs['Subsurface Scale'].default_value = 0.004
    setin(nt, b.inputs['Normal'], bump(nt, n, 0.25, 0.0004))
    _MATS['onion'] = m
    return m


def M(key):
    f = {
        'tomato': lambda: mat_food('tomato', (0.62, 0.022, 0.012), (0.74, 0.07, 0.015), 18, 0.16, 0.35, (1.0, 0.25, 0.08), 0.008, 0.35, 240, 0.05),
        'green': lambda: mat_food('green', (0.05, 0.16, 0.02), (0.10, 0.25, 0.04), 60, 0.45, 0.1, (0.4, 1.0, 0.2), 0.002, 0.0, 200, 0.2),
        'olive': lambda: mat_food('olive', (0.014, 0.009, 0.012), (0.045, 0.02, 0.03), 90, 0.17, 0.0, (1, 1, 1), 0.001, 0.4, 260, 0.08),
        'olive_green': lambda: mat_food('olive_green', (0.30, 0.33, 0.045), (0.40, 0.40, 0.08), 70, 0.2, 0.3, (0.7, 1.0, 0.2), 0.004, 0.3, 260, 0.06),
        'mozza': lambda: mat_food('mozza', (0.93, 0.90, 0.80), (0.90, 0.84, 0.68), 40, 0.30, 0.9, (1.0, 0.8, 0.55), 0.006, 0.15, 90, 0.18, 0.0008),
        'mozza_melt': lambda: mat_food('mozza_melt', (0.96, 0.88, 0.68), (0.78, 0.46, 0.14), 60, 0.30, 0.7, (1.0, 0.7, 0.4), 0.004, 0.1, 70, 0.3, 0.001, 0.5, 0.5, 0.78),
        'pepper_y': lambda: mat_food('pepper_y', (0.85, 0.42, 0.012), (0.90, 0.55, 0.03), 14, 0.14, 0.25, (1.0, 0.6, 0.1), 0.006, 0.4, 200, 0.04),
        'pepper_r': lambda: mat_food('pepper_r', (0.60, 0.02, 0.012), (0.72, 0.06, 0.015), 14, 0.14, 0.25, (1.0, 0.2, 0.08), 0.006, 0.4, 200, 0.04),
        'chili': lambda: mat_food('chili', (0.58, 0.012, 0.008), (0.70, 0.04, 0.012), 25, 0.15, 0.2, (1.0, 0.2, 0.08), 0.004, 0.4, 200, 0.05),
        'onion_in': lambda: mat_food('onion_in', (0.88, 0.80, 0.82), (0.75, 0.50, 0.62), 50, 0.3, 0.6, (1.0, 0.6, 0.8), 0.004, 0.2, 200, 0.05),
        'pizza': mat_pizza, 'wood': mat_wood, 'table': mat_table, 'basil': mat_basil,
        'mushroom': mat_mushroom, 'mushroom_baked': lambda: mat_mushroom(True), 'onion': mat_onion,
    }
    return f[key]()


# ---------------------------------------------------------------- mesh helpers
def mkobj(name, verts, faces, mat, sub=2, wire_lv=1, uvs=None, cols=None, parent=None, solid=0.0, accent=False, pts=0.0):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if uvs is not None:
        l = bm.loops.layers.uv.new('UVMap')
        for f in bm.faces:
            for lp in f.loops:
                lp[l].uv = uvs[lp.vert.index]
    if cols is not None:
        cl = bm.loops.layers.color.new('Col')
        for f in bm.faces:
            for lp in f.loops:
                c = cols[lp.vert.index]
                lp[cl] = (c, c, c, 1)
    bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(M(mat) if isinstance(mat, str) else mat)
    if solid:
        s = o.modifiers.new('solid', 'SOLIDIFY'); s.thickness = solid; s.offset = -1
    if sub:
        s = o.modifiers.new('sub', 'SUBSURF'); s.levels = sub; s.render_levels = sub
    o['wire_lv'] = wire_lv
    o['accent'] = 1 if accent else 0
    o['pts'] = pts
    if parent:
        o.parent = parent
    return o


def lathe(profile, segs, fn=None, close_top=True, close_bot=True):
    """profile: list of (r, z) top to bottom. Poles (r==0) become single verts. fn(theta, i, r, z)->(r, z, dtheta)."""
    verts, faces, uvs, rings = [], [], [], []
    n = len(profile)
    for i, (r, z) in enumerate(profile):
        if r <= 1e-9:
            rings.append([len(verts)]); verts.append(Vector((0, 0, z))); uvs.append((0.5, i / (n - 1)))
            continue
        ring = []
        for s in range(segs):
            th = 2 * PI * s / segs
            rr, zz, dth = (r, z, 0.0) if fn is None else fn(th, i, r, z)
            ring.append(len(verts))
            verts.append(Vector((rr * math.cos(th + dth), rr * math.sin(th + dth), zz)))
            uvs.append((s / segs, i / (n - 1)))
        rings.append(ring)
    for i in range(n - 1):
        a, b = rings[i], rings[i + 1]
        for s in range(segs):
            s2 = (s + 1) % segs
            if len(a) == 1 and len(b) > 1:
                faces.append([a[0], b[s], b[s2]])
            elif len(b) == 1 and len(a) > 1:
                faces.append([a[s], b[0], a[s2]])
            elif len(a) > 1 and len(b) > 1:
                faces.append([a[s], b[s], b[s2], a[s2]])
    return verts, faces, uvs


def quadsphere(n):
    verts, idx, faces = [], {}, []

    def vid(p):
        k = tuple(round(c, 5) for c in p)
        if k not in idx:
            idx[k] = len(verts); verts.append(Vector(p).normalized())
        return idx[k]
    axes = [((1, 0, 0), (0, 1, 0), (0, 0, 1)), ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), ((0, 1, 0), (0, 0, 1), (1, 0, 0)),
            ((0, -1, 0), (1, 0, 0), (0, 0, 1)), ((0, 0, 1), (1, 0, 0), (0, 1, 0)), ((0, 0, -1), (0, 1, 0), (1, 0, 0))]
    for nrm, a, b in axes:
        nrm, a, b = Vector(nrm), Vector(a), Vector(b)

        def P(i, j):
            s = math.tan((i / n * 2 - 1) * PI / 4); t = math.tan((j / n * 2 - 1) * PI / 4)
            return nrm + a * s + b * t
        for i in range(n):
            for j in range(n):
                faces.append([vid(P(i, j)), vid(P(i + 1, j)), vid(P(i + 1, j + 1)), vid(P(i, j + 1))])
    return verts, faces


def torus(R, r, seg=14, mseg=6, zs=1.0, wob=0.0, seed=0):
    verts, faces = [], []
    for i in range(seg):
        a = 2 * PI * i / seg
        Rw = R * (1 + wob * nz((math.cos(a), math.sin(a), seed), 1.3))
        for j in range(mseg):
            b = 2 * PI * j / mseg
            rr = Rw + r * math.cos(b)
            verts.append(Vector((rr * math.cos(a), rr * math.sin(a), r * zs * math.sin(b))))
    for i in range(seg):
        for j in range(mseg):
            i2, j2 = (i + 1) % seg, (j + 1) % mseg
            faces.append([i * mseg + j, i2 * mseg + j, i2 * mseg + j2, i * mseg + j2])
    return verts, faces


def place(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    o.location = loc
    o.rotation_euler = rot
    o.scale = (scale,) * 3 if not isinstance(scale, (tuple, list)) else scale
    return o


def empty(name, parent=None):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    if parent:
        e.parent = parent
    return e


# ---------------------------------------------------------------- ingredients
def leaf(name, L=0.055, W=0.019, nu=8, nv=16, cup=0.28, arch=0.18, pucker=1.0, shp=0.62, seed=0, mat='basil', parent=None, accent=False, pts=0.0, sub=2):
    rnd = random.Random(seed)
    verts, faces, uvs = [], [], []
    twist = rnd.uniform(-0.25, 0.25); side = rnd.uniform(-0.12, 0.12)
    for j in range(nv + 1):
        t = j / nv
        w = W * max(0.06, (math.sin(PI * t ** 0.70)) ** shp * (1 - 0.22 * t))
        if j == nv:
            w = W * 0.015
        for i in range(nu + 1):
            s = i / nu * 2 - 1
            x = s * w + side * L * t * t
            y = L * t
            z = cup * W * abs(s) ** 1.4 * (w / W) - arch * L * (2 * t - 1) ** 2 + arch * L
            pk = math.sin((t * 6.0 - abs(s) * 0.9) * 2 * PI)
            z += pucker * 0.0011 * (L / 0.055) * pk * (1 - abs(s) ** 3) * min(1, abs(s) * 3) * math.sin(PI * t)
            z += 0.0012 * (L / 0.055) * nz((x, y, seed), 90)
            z += twist * x * t
            verts.append(Vector((x, y, z))); uvs.append((i / nu, t))
    for j in range(nv):
        for i in range(nu):
            a = j * (nu + 1) + i
            faces.append([a, a + 1, a + nu + 2, a + nu + 1])
    return mkobj(name, verts, faces, mat, sub=sub, wire_lv=0, uvs=uvs, parent=parent, solid=0.0005, accent=accent, pts=pts)


def tomato(name, R=0.03, seed=0, parent=None, calyx=True, accent=False):
    rnd = random.Random(seed)
    nl = rnd.choice([5, 5, 6]); ph = rnd.uniform(0, 6)
    prof = []
    K = 9
    for i in range(K + 1):
        p = PI * i / K
        r = R * math.sin(p) ** 0.92
        z = R * 0.86 * math.cos(p) - 0.30 * R * math.exp(-(p / 0.42) ** 2) + 0.06 * R * math.exp(-((PI - p) / 0.3) ** 2)
        prof.append((0.0 if i in (0, K) else r, z))

    def fn(th, i, r, z):
        p = PI * i / K
        lob = 1 + 0.035 * math.cos(nl * th + ph) * (1 - p / PI) + 0.03 * nz((math.cos(th), math.sin(th), i * 0.3), 1.1, seed)
        return r * lob, z + 0.02 * R * nz((math.cos(th), math.sin(th), i * 0.3), 1.5, seed + 5), 0.0
    v, f, uv = lathe(prof, 12, fn)
    root = empty(name + '_root', parent)
    o = mkobj(name, v, f, 'tomato', sub=2, wire_lv=1, uvs=uv, parent=root, accent=accent, pts=0.06)
    o.location.z = R * 0.86
    if calyx:
        ztop = R * 0.86 * 2 - 0.30 * R + 0.0005
        for k in range(5):
            a = 2 * PI * k / 5 + rnd.uniform(-0.2, 0.2)
            l = leaf(name + '_sep%d' % k, L=R * rnd.uniform(0.60, 0.80), W=R * 0.15, nu=2, nv=5, cup=0.3, arch=0.24, shp=0.85, pucker=0, seed=seed * 7 + k, mat='green', parent=root, accent=accent, sub=1)
            place(l, (0, 0, ztop), (rnd.uniform(0.04, 0.24), 0, a))
        prof = [(0, 0.5 * R), (0.035 * R, 0.5 * R), (0.03 * R, 0.25 * R), (0.045 * R, 0), (0, 0)]
        v, f, uv = lathe(prof, 6)
        st = mkobj(name + '_stem', v, f, 'green', sub=1, wire_lv=0, parent=root, accent=accent)
        place(st, (0, 0, ztop - 0.02 * R), (rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), 0))
    return root


def olive(name, seed=0, mat='olive', parent=None, s=1.0, accent=False):
    K = 8; R = 0.0095 * s; H = 0.0135 * s
    prof = []
    for i in range(K + 1):
        p = PI * i / K
        r = R * math.sin(p) ** 0.9
        z = H * math.cos(p) - (0.0025 * s * math.exp(-(p / 0.25) ** 2))
        prof.append((0.0 if i in (0, K) else r, z))

    def fn(th, i, r, z):
        return r * (1 + 0.04 * nz((math.cos(th), math.sin(th), i * 0.4), 1.2, seed)), z, 0.0
    v, f, uv = lathe(prof, 10, fn)
    return mkobj(name, v, f, mat, sub=2, wire_lv=0 if s < 1.2 else 1, parent=parent, accent=accent, pts=0.05)


def olive_ring(name, seed=0, parent=None):
    rnd = random.Random(seed)
    v, f = torus(0.0068 * rnd.uniform(0.9, 1.1), 0.0034, 12, 6, 0.75, 0.10, seed)
    return mkobj(name, v, f, 'olive', sub=2, wire_lv=0, parent=parent)


def mushroom(name, R=0.024, seed=0, parent=None, accent=False, slice_=False):
    rnd = random.Random(seed)
    H = R * 0.85
    prof = [(0, H), (0.35 * R, 0.97 * H), (0.68 * R, 0.80 * H), (0.92 * R, 0.50 * H), (1.0 * R, 0.20 * H),
            (0.93 * R, 0.02 * H), (0.74 * R, -0.02 * H), (0.50 * R, 0.10 * H), (0.34 * R, 0.14 * H),
            (0.33 * R, -0.30 * H), (0.34 * R, -0.75 * H), (0.36 * R, -1.05 * H), (0.24 * R, -1.22 * H), (0, -1.25 * H)]
    gl = [0, 0, 0, 0, 0, 0.3, 1, 1, 0.6, 0, 0, 0, 0.5, 0.7]

    def fn(th, i, r, z):
        k = 1 + 0.05 * nz((math.cos(th), math.sin(th), i * 0.25), 1.2, seed)
        return r * k, z + 0.03 * R * nz((math.cos(th), math.sin(th), i * 0.2), 1.0, seed + 3), 0.0
    v, f, uv = lathe(prof, 12, fn)
    cols = []
    for vv_i, vv in enumerate(v):
        pass
    # per-vertex gill weight from ring index (uv.y encodes ring)
    cols = [gl[int(round(u[1] * (len(prof) - 1)))] for u in uv]
    if slice_:
        v = [Vector((p.x * 0.11, p.y, p.z)) for p in v]
        cols = [min(1.0, c + (0.0 if abs(p.y) > 0.0 else 0)) for c, p in zip(cols, v)]
    o = mkobj(name, v, f, 'mushroom_baked' if slice_ else 'mushroom', sub=2, wire_lv=0 if slice_ else 1, uvs=uv, cols=cols, parent=parent, accent=accent, pts=0.05)
    return o


def pepper(name, R=0.04, H=0.098, mat='pepper_y', seed=0, parent=None, accent=False):
    rnd = random.Random(seed)
    nl = rnd.choice([3, 4]); ph = rnd.uniform(0, 6)
    K = 11
    prof = []
    for i in range(K + 1):
        t = i / K
        r = R * math.sin(PI * t) ** 0.42 * (1 - 0.36 * t)
        z = H * (0.5 - t) - 0.16 * H * math.exp(-(t / 0.13) ** 2) + 0.10 * H * math.exp(-((1 - t) / 0.12) ** 2)
        prof.append((0.0 if i in (0, K) else r, z))

    def fn(th, i, r, z):
        t = i / K
        lob = 1 + 0.12 * math.cos(nl * th + ph) * (0.55 + 0.7 * abs(2 * t - 1)) + 0.03 * nz((math.cos(th), math.sin(th), t * 2), 1.2, seed)
        return r * lob, z + 0.03 * H * math.cos(nl * th + ph) * (t - 0.5) * 2 * (1 if t > 0.5 else 0.6), 0.0
    v, f, uv = lathe(prof, 16, fn)
    root = empty(name + '_root', parent)
    o = mkobj(name, v, f, mat, sub=2, wire_lv=1, parent=root, accent=accent, pts=0.05)
    prof = [(0, 0.34 * H), (0.085 * R, 0.335 * H), (0.075 * R, 0.15 * H), (0.11 * R, 0.02 * H), (0.30 * R, -0.03 * H), (0, -0.04 * H)]

    def fs(th, i, r, z):
        return r, z, 0.0
    v, f, uv = lathe(prof, 8, fs)
    v = [Vector((p.x + 0.25 * R * max(0, p.z / (0.34 * H)) ** 2, p.y, p.z)) for p in v]
    st = mkobj(name + '_stem', v, f, 'green', sub=2, wire_lv=1, parent=root, accent=accent)
    st.location.z = H * 0.5 - 0.16 * H + 0.012 * H
    return root


def mozza_ball(name, R=0.026, seed=0, parent=None):
    v, f = quadsphere(4)
    vv = []
    for p in v:
        k = 1 + 0.06 * nz(p, 1.3, seed) + 0.025 * nz(p, 3.5, seed + 2)
        q = p * R * k
        q.z *= 0.88
        vv.append(q)
    return mkobj(name, vv, f, 'mozza', sub=2, wire_lv=1, parent=parent, pts=0.05)


def mozza_slice(name, R=0.027, T=0.0075, seed=0, parent=None):
    K = [(0, T / 2), (0.6 * R, T / 2), (0.93 * R, T * 0.42), (R, 0), (0.93 * R, -T * 0.42), (0.6 * R, -T / 2), (0, -T / 2)]

    def fn(th, i, r, z):
        return r * (1 + 0.05 * nz((math.cos(th), math.sin(th), 0), 1.3, seed)), z + 0.06 * T * nz((math.cos(th) * r / R, math.sin(th) * r / R, 0), 3, seed), 0.0
    v, f, uv = lathe(K, 14, fn)
    return mkobj(name, v, f, 'mozza', sub=2, wire_lv=1, parent=parent, pts=0.04)


def mozza_melt(name, r=0.026, seed=0, parent=None):
    v, f = quadsphere(4)
    vv = []
    for p in v:
        ang = math.atan2(p.y, p.x)
        k = 1 + 0.42 * nz((math.cos(ang), math.sin(ang), 0.0), 1.2, seed) + 0.18 * nz((math.cos(ang), math.sin(ang), 0.0), 2.9, seed + 4)
        h = 0.0038 * (1 + 0.5 * nz((p.x, p.y, 0), 1.6, seed + 9))
        z = p.z * h if p.z > 0 else p.z * 0.0008
        vv.append(Vector((p.x * r * k, p.y * r * k, z)))
    return mkobj(name, vv, f, 'mozza_melt', sub=2, wire_lv=1, parent=parent, pts=0.0)


def onion(name, R=0.034, seed=0, parent=None):
    K = 10
    prof = []
    for i in range(K + 1):
        t = i / K
        r = R * math.sin(PI * t) ** 0.8
        z = R * 0.95 * math.cos(PI * t) + 0.45 * R * math.exp(-(t / 0.16) ** 2) - 0.05 * R * math.exp(-((1 - t) / 0.1) ** 2)
        if i == 1:
            r = 0.10 * R
        prof.append((0.0 if i in (0, K) else r, z))

    def fn(th, i, r, z):
        return r * (1 + 0.035 * nz((math.cos(th), math.sin(th), i * 0.3), 1.0, seed)), z, 0.0
    v, f, uv = lathe(prof, 14, fn)
    o = mkobj(name, v, f, 'onion', sub=2, wire_lv=1, uvs=uv, parent=parent, pts=0.05)
    return o


def onion_ring(name, R=0.024, seed=0, parent=None):
    v, f = torus(R, 0.0028, 16, 6, 2.1, 0.04, seed)
    return mkobj(name, v, f, 'onion_in', sub=2, wire_lv=0, parent=parent)


def chili(name, L=0.11, R=0.0095, seed=0, parent=None, accent=False):
    K = 12
    prof = []
    for i in range(K + 1):
        t = i / K
        r = R * min(1.0, (t / 0.10) ** 0.5) * (1 - t) ** 0.55 * (1 + 0.08 * math.sin(t * 9 + seed))
        prof.append((0.0 if i in (0, K) else max(r, 0.0006), -L * t))
    v, f, uv = lathe(prof, 8)
    curv = 7.0  # 1/m

    def bend(p):
        s = -p.z
        a = curv * s * (0.5 + s / L)
        cx = math.sin(a) / curv if abs(a) > 1e-6 else s
        cz = (1 - math.cos(a)) / curv
        return Vector((cz + p.x * math.cos(a), p.y, -(s * (math.sin(a) / a) if abs(a) > 1e-6 else s) + p.x * math.sin(a) * 0.0))
    root = empty(name + '_root', parent)
    o = mkobj(name, [bend(p) for p in v], f, 'chili', sub=2, wire_lv=1, parent=root, accent=accent, pts=0.08)
    prof = [(0, 0.022), (0.0016, 0.0218), (0.0015, 0.006), (0.004, 0.001), (0.0085, -0.003), (0, -0.0035)]
    v, f, uv = lathe(prof, 8)
    v = [Vector((p.x - 0.006 * max(0, p.z / 0.022) ** 2, p.y, p.z)) for p in v]
    mkobj(name + '_stem', v, f, 'green', sub=2, wire_lv=1, parent=root, accent=accent)
    return root


def basil_sprig(name, seed=0, parent=None, accent=False):
    rnd = random.Random(seed)
    root = empty(name + '_root', parent)
    prof = [(0, 0.05), (0.0014, 0.05), (0.0017, 0.03), (0.002, 0.0), (0.0022, -0.035), (0, -0.036)]
    v, f, uv = lathe(prof, 6)
    v = [Vector((p.x + 0.004 * math.sin(p.z * 40), p.y, p.z)) for p in v]
    mkobj(name + '_stem', v, f, 'green', sub=1, wire_lv=0, parent=root, accent=accent)
    specs = [(0.0, 0.066, 0.027, 0.0, -1.05), (0.0, 0.062, 0.026, PI, -1.0),
             (0.022, 0.050, 0.021, PI / 2, -0.8), (0.022, 0.052, 0.022, -PI / 2, -0.85),
             (0.040, 0.034, 0.015, 0.3, -0.5), (0.040, 0.032, 0.014, PI + 0.3, -0.45),
             (0.049, 0.020, 0.009, PI / 2 + 0.2, -0.2), (0.049, 0.019, 0.009, -PI / 2 + 0.2, -0.2)]
    for k, (z, L, W, az, tilt) in enumerate(specs):
        l = leaf('%s_l%d' % (name, k), L=L, W=W, seed=seed * 11 + k, parent=root, accent=accent, pts=0.03, cup=0.4, arch=0.22, pucker=1.8)
        # leaf grows along +Y; tilt about X (negative = droop less), then spin around Z
        l.rotation_euler = Euler((tilt + PI / 2 + rnd.uniform(-0.1, 0.1), 0, az + rnd.uniform(-0.15, 0.15)), 'XYZ')
        l.location = (0.004 * math.sin(z * 40), 0, z)
    return root


# ---------------------------------------------------------------- pizza
PZ_S = 0.15       # half side
PZ_TOP = 0.0095   # z of sauce surface in pizza space


def sq_map(u, v, n=7.0):
    m = max(abs(u), abs(v))
    if m < 1e-9:
        return 0.0, 0.0
    r = (abs(u) ** n + abs(v) ** n) ** (1.0 / n)
    k = m / r
    return u * k, v * k


def pizza(name='pizza', seed=3, parent=None, G=28):
    rnd = random.Random(seed)
    root = empty(name + '_root', parent)
    verts, faces, uvs = [], [], []
    for j in range(G + 1):
        for i in range(G + 1):
            u = i / G * 2 - 1; v = j / G * 2 - 1
            m = max(abs(u), abs(v))
            x, y = sq_map(u, v)
            ang = math.atan2(v, u)
            wob = 1 + 0.018 * nz((math.cos(ang), math.sin(ang), 0), 1.6, seed) * m ** 3
            x *= PZ_S * wob; y *= PZ_S * wob
            z = 0.0050 + 0.0012 * nz((x, y, 0), 22, seed)
            t = (m - 0.80) / 0.20
            if t > 0:
                rimh = 0.0150 * (1 + 0.38 * nz((x, y, 0), 14, seed + 1) + 0.2 * nz((x, y, 0), 38, seed + 2))
                z = 0.0050 + rimh * math.sin(PI * min(1.0, t) ** 0.85) ** 0.8
            verts.append(Vector((x, y, z + 0.0045))); uvs.append((u, v))
    for j in range(G):
        for i in range(G):
            a = j * (G + 1) + i
            faces.append([a, a + 1, a + G + 2, a + G + 1])
    base = mkobj(name, verts, faces, 'pizza', sub=2, wire_lv=1, uvs=uvs, parent=root, solid=0.009, pts=0.02)
    base['is_pizza'] = 1

    # toppings ---------------------------------------------------
    placed = []

    def spot(rad, lim=0.70, tries=300, clear=1.0):
        for _ in range(tries):
            u = rnd.uniform(-lim, lim); v = rnd.uniform(-lim, lim)
            x, y = sq_map(u, v); x *= PZ_S; y *= PZ_S
            if all((x - px) ** 2 + (y - py) ** 2 > ((rad + pr) * clear) ** 2 for px, py, pr in placed):
                placed.append((x, y, rad))
                return x, y
        return None

    k = 0
    for r in [0.030, 0.027, 0.025, 0.023, 0.021, 0.019]:
        p = spot(r, 0.62, clear=0.92)
        if p:
            o = mozza_melt('melt%d' % k, r, seed * 13 + k, root)
            place(o, (p[0], p[1], PZ_TOP - 0.0003), (0, 0, rnd.uniform(0, 6))); k += 1
    for k in range(7):
        p = spot(0.017, 0.68)
        if p:
            o = mushroom('mslice%d' % k, 0.019 * rnd.uniform(0.9, 1.1), seed * 17 + k, root, slice_=True)
            place(o, (p[0], p[1], PZ_TOP + 0.0022), (rnd.uniform(-0.08, 0.08), PI / 2 + rnd.uniform(-0.06, 0.06), rnd.uniform(0, 6)))
    for k in range(13):
        p = spot(0.0105, 0.70)
        if p:
            o = olive_ring('oring%d' % k, seed * 19 + k, root)
            place(o, (p[0], p[1], PZ_TOP + 0.0024), (rnd.uniform(-0.15, 0.15), rnd.uniform(-0.15, 0.15), rnd.uniform(0, 6)))
    # basil leaves, laid on top (may overlap everything)
    for k, (bx, by, bz) in enumerate([(-0.045, -0.035, 0.6), (0.05, 0.04, 2.6), (0.02, -0.075, -1.2), (-0.07, 0.065, 1.9), (0.085, -0.03, 4.0)]):
        L = rnd.uniform(0.046, 0.058)
        l = leaf('pbasil%d' % k, L=L, W=L * 0.38, seed=seed * 23 + k, parent=root, accent=True, pts=0.03, cup=0.22, arch=0.10)
        place(l, (bx, by, PZ_TOP + 0.0062), (rnd.uniform(-0.05, 0.05), rnd.uniform(-0.12, 0.12), bz))
    return root


def peel(parent=None, size=0.37, th=0.014):
    root = empty('peel_root', parent)
    bpy.ops.mesh.primitive_cube_add(size=1)
    b = bpy.context.active_object; b.name = 'peel'
    b.scale = (size, size, th); b.location = (0, 0, -th / 2)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bv = b.modifiers.new('bev', 'BEVEL'); bv.width = 0.006; bv.segments = 3
    b.data.materials.append(M('wood'))
    for p in b.data.polygons:
        p.use_smooth = True
    b.parent = root; b['wire_lv'] = 0; b['accent'] = 0; b['pts'] = 0.0; b['board'] = 1
    bpy.ops.mesh.primitive_cube_add(size=1)
    h = bpy.context.active_object; h.name = 'peel_handle'
    h.scale = (0.045, 0.16, th); h.location = (0, -size / 2 - 0.075, -th / 2)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bv = h.modifiers.new('bev', 'BEVEL'); bv.width = 0.006; bv.segments = 3
    h.data.materials.append(M('wood'))
    for p in h.data.polygons:
        p.use_smooth = True
    h.parent = root; h['wire_lv'] = 0; h['accent'] = 0; h['pts'] = 0.0; h['board'] = 1
    return root


def basil_top(name, seed=0, parent=None, accent=False):
    """Picked basil top for the cut-out: rosette of 6 cupped leaves on a short stem (separate from basil_sprig used in the scenes)."""
    rnd = random.Random(seed)
    root = empty(name + '_root', parent)
    prof = [(0, 0.012), (0.0015, 0.012), (0.0018, 0.0), (0.0021, -0.045), (0, -0.046)]
    v, f, uv = lathe(prof, 6)
    v = [Vector((p.x + 0.003 * math.sin(p.z * 45), p.y, p.z)) for p in v]
    mkobj(name + '_stem', v, f, 'green', sub=1, wire_lv=0, parent=root, accent=accent)
    specs = [(0.000, 0.064, 0.0, 0.30), (0.000, 0.060, PI, 0.34),
             (0.006, 0.050, PI / 2, 0.55), (0.006, 0.048, -PI / 2, 0.60),
             (0.011, 0.030, 0.35, 0.95), (0.011, 0.028, PI + 0.35, 1.0)]
    for k, (z, L, az, el) in enumerate(specs):
        l = leaf('%s_l%d' % (name, k), L=L, W=L * 0.34, seed=seed * 11 + k, parent=root, accent=accent, pts=0.03,
                 cup=0.30, arch=0.16, pucker=1.3, shp=0.58)
        l.rotation_euler = Euler((el + rnd.uniform(-0.06, 0.06), 0, az - PI / 2 + rnd.uniform(-0.12, 0.12)), 'XYZ')
        l.location = (0, 0, z)
    return root
