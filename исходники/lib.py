"""Геометрия и материалы: общие кирпичики сцены."""
import bpy, math, warnings
import numpy as np
from mathutils import Matrix, Vector

warnings.filterwarnings("ignore")
R = np.random.default_rng(11)
TAU = 2 * math.pi


# ------------------------------------------------------------------ числа
def sm(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def _h(ix, iy, seed):
    n = (ix * 374761393 + iy * 668265263 + seed * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFFFF) / 0xFFFFFF


def vnoise(x, y, seed=0):
    x = np.asarray(x, float); y = np.asarray(y, float)
    ix = np.floor(x).astype(np.int64); iy = np.floor(y).astype(np.int64)
    fx = x - ix; fy = y - iy
    u = fx ** 3 * (fx * (fx * 6 - 15) + 10); v = fy ** 3 * (fy * (fy * 6 - 15) + 10)
    a = _h(ix, iy, seed); b = _h(ix + 1, iy, seed); c = _h(ix, iy + 1, seed); d = _h(ix + 1, iy + 1, seed)
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v


def fbm(x, y, o=5, seed=0, gain=.5, lac=2.03):
    s = 0; a = 1; t = 0
    for i in range(o):
        s = s + a * vnoise(x, y, seed + i * 17); t += a
        x = np.asarray(x) * lac + 11.3; y = np.asarray(y) * lac + 7.7; a *= gain
    return s / t


def lin(c):
    c = c.lstrip("#"); v = np.array([int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)


def L4(c):
    return (*lin(c), 1.0) if isinstance(c, str) else ((*c, 1.0) if len(c) == 3 else tuple(c))


def euler_from_axes(X, Y, Z):
    """матрицы из столбцов X,Y,Z (N,3) -> эйлеры XYZ"""
    b = np.arcsin(np.clip(-X[:, 2], -1, 1))
    a = np.arctan2(Y[:, 2], Z[:, 2]); c = np.arctan2(X[:, 1], X[:, 0])
    return np.stack([a, b, c], 1)


def nrm(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


# ------------------------------------------------------------------ сетки
class MB:
    def __init__(s):
        s.V = []; s.UV = []; s.A = []; s.C = []; s.loops = []; s.tot = []; s.mats = []; s.smo = []; s.n = 0

    def add(s, V, F, mat=0, uv=None, var=None, col=None, smooth=False, M=None):
        V = np.asarray(V, float)
        if M is not None:
            M = np.asarray(M, float); V = V @ M[:3, :3].T + M[:3, 3]
        F = np.asarray(F, int)
        k = len(V)
        s.V.append(V); s.UV.append(np.asarray(uv, float) if uv is not None else V[:, :2].copy())
        va = R.random() if var is None else var
        s.A.append(np.broadcast_to(np.asarray(va, float), (k,)).copy())
        c = np.array([1, 1, 1.]) if col is None else (lin(col) if isinstance(col, str) else np.asarray(col, float))
        s.C.append(np.broadcast_to(c, (k, 3)).copy())
        s.loops.append((F + s.n).ravel()); s.tot.append(np.full(len(F), F.shape[1]))
        s.mats.append(np.full(len(F), mat)); s.smo.append(np.full(len(F), smooth)); s.n += k

    # --- примитивы
    def box(s, c, size, mat=0, rot=None, col=None, var=None, M=None, taper=None):
        hx, hy, hz = np.asarray(size, float) / 2
        P = np.array([[-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
                      [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]])
        if taper is not None:
            P[4:, 0] *= taper; P[4:, 1] *= taper
        FF = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [3, 0, 4, 7]]
        ax = int(np.argmax(size)); off = R.random(2) * 50
        V = []; uv = []; F = []
        for f in FF:
            b = len(V)
            q = P[f]
            oth = [a for a in range(3) if a != ax and np.ptp(q[:, a]) > 1e-9]
            for p in q:
                V.append(p)
                if np.ptp(q[:, ax]) > 1e-9:
                    uv.append([p[ax] + off[0], (p[oth[0]] if oth else 0) + off[1] + b * .37])
                else:
                    uv.append([p[(ax + 1) % 3] + off[0], p[(ax + 2) % 3] + off[1]])
            F.append([b, b + 1, b + 2, b + 3])
        V = np.array(V)
        if rot is not None:
            V = V @ np.array(Matrix.Rotation(rot[2], 3, 'Z') @ Matrix.Rotation(rot[1], 3, 'Y') @ Matrix.Rotation(rot[0], 3, 'X')).T
        s.add(V + np.asarray(c, float), F, mat, uv, var, col, False, M)

    def cyl(s, p0, p1, r0, r1=None, n=10, mat=0, capmat=None, col=None, var=None, M=None, seg=1, wob=0., cap=True):
        r1 = r0 if r1 is None else r1
        p0 = np.asarray(p0, float); p1 = np.asarray(p1, float)
        t = np.linspace(0, 1, seg + 1)[:, None]
        pts = p0 * (1 - t) + p1 * t
        if wob:
            d = nrm(p1 - p0); q = R.normal(0, wob, (seg + 1, 3)); q -= (q @ d)[:, None] * d; q[0] = q[-1] = 0; pts = pts + q
        s.tube(pts, r0 + (r1 - r0) * t[:, 0], n, mat, col, var, M, cap, capmat)

    def tube(s, pts, rad, n=6, mat=0, col=None, var=None, M=None, cap=False, capmat=None, smooth=True):
        pts = np.asarray(pts, float); k = len(pts); rad = np.broadcast_to(np.asarray(rad, float), (k,))
        T = nrm(np.gradient(pts, axis=0))
        a = np.array([0, 0, 1.]) if abs(T[0][2]) < .9 else np.array([1., 0, 0])
        U = nrm(np.cross(T[0], a)); V = []; uv = []; Ls = 0; off = R.random(2) * 40
        ang = np.linspace(0, TAU, n + 1)
        for i in range(k):
            U = nrm(U - (U @ T[i]) * T[i]); W = np.cross(T[i], U)
            if i: Ls += np.linalg.norm(pts[i] - pts[i - 1])
            for g in ang:
                V.append(pts[i] + rad[i] * (math.cos(g) * U + math.sin(g) * W)); uv.append([Ls + off[0], g * max(rad.mean(), .01) + off[1]])
        m = n + 1
        F = [[i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j] for i in range(k - 1) for j in range(n)]
        var = R.random() if var is None else var
        s.add(V, F, mat, uv, var, col, smooth, M)
        if cap:
            for e, sg in ((0, 1), (k - 1, -1)):
                ring = np.array(V[e * m:e * m + n]); c = ring.mean(0)
                vv = np.vstack([c, ring]); f = [[0, 1 + (j + 1) % n, 1 + j][::sg] for j in range(n)]
                uu = np.vstack([[0, 0], np.stack([np.cos(ang[:-1]), np.sin(ang[:-1])], 1) * rad[e]]) + 0
                s.add(vv, f, mat if capmat is None else capmat, uu, var, col, False, M)

    def lathe(s, prof, n=16, mat=0, col=None, var=None, M=None, sx=1, sy=1, smooth=True):
        prof = np.asarray(prof, float); k = len(prof); ang = np.linspace(0, TAU, n + 1); m = n + 1
        V = np.array([[r * math.cos(g) * sx, r * math.sin(g) * sy, z] for r, z in prof for g in ang])
        uv = np.array([[z, g * max(prof[:, 0].mean(), .01)] for r, z in prof for g in ang])
        F = [[i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j] for i in range(k - 1) for j in range(n)]
        s.add(V, F, mat, uv, var, col, smooth, M)

    def poly(s, pts2, th, mat=0, M=None, col=None, var=None):
        """выдавленный плоский контур: точки (x,z), толщина по y"""
        p = np.asarray(pts2, float); n = len(p)
        from mathutils.geometry import tessellate_polygon
        tri = tessellate_polygon([[Vector((a, b, 0)) for a, b in p]])
        for y, flip in ((-th / 2, False), (th / 2, True)):
            V = np.stack([p[:, 0], np.full(n, y), p[:, 1]], 1)
            s.add(V, [t[::-1] if flip else t for t in tri], mat, p * 1.0, var, col, False, M)
        V = np.concatenate([np.stack([p[:, 0], np.full(n, -th / 2), p[:, 1]], 1), np.stack([p[:, 0], np.full(n, th / 2), p[:, 1]], 1)])
        s.add(V, [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], mat, V[:, [0, 2]], var, col, False, M)

    def grid(s, P, mat=0, uv=None, col=None, var=None, smooth=True, M=None, flip=False):
        a, b = P.shape[:2]; I = np.arange(a * b).reshape(a, b)
        F = np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 4)
        if flip: F = F[:, ::-1]
        s.add(P.reshape(-1, 3), F, mat, None if uv is None else uv.reshape(-1, 2), var, None if col is None else col, smooth, M)

    def merge(s, o, M=None):
        for i in range(len(o.V)):
            V = o.V[i]
            if M is not None: V = V @ np.asarray(M)[:3, :3].T + np.asarray(M)[:3, 3]
            s.V.append(V)
        s.UV += o.UV; s.A += o.A; s.C += o.C
        s.loops += [l + s.n for l in o.loops]; s.tot += o.tot; s.mats += o.mats; s.smo += o.smo; s.n += o.n

    def build(s, name, mats, coll=None, loc=None):
        me = bpy.data.meshes.new(name)
        V = np.concatenate(s.V); L = np.concatenate(s.loops); T = np.concatenate(s.tot)
        me.vertices.add(len(V)); me.vertices.foreach_set("co", V.astype("f").ravel())
        me.loops.add(len(L)); me.loops.foreach_set("vertex_index", L.astype("i"))
        me.polygons.add(len(T)); me.polygons.foreach_set("loop_start", np.concatenate([[0], np.cumsum(T)[:-1]]).astype("i"))
        me.polygons.foreach_set("material_index", np.concatenate(s.mats).astype("i"))
        me.polygons.foreach_set("use_smooth", np.concatenate(s.smo).astype(bool))
        uv = np.concatenate(s.UV); lay = me.uv_layers.new(name="UVMap"); lay.data.foreach_set("uv", uv[L].astype("f").ravel())
        a = me.attributes.new("var", "FLOAT", "POINT"); a.data.foreach_set("value", np.concatenate(s.A).astype("f"))
        c = np.concatenate(s.C); a = me.attributes.new("Col", "FLOAT_COLOR", "POINT")
        a.data.foreach_set("color", np.c_[c, np.ones(len(c))].astype("f").ravel())
        for m in mats: me.materials.append(m)
        me.update(calc_edges=True)
        ob = bpy.data.objects.new(name, me)
        (coll or bpy.context.scene.collection).objects.link(ob)
        if loc is not None: ob.matrix_world = Matrix(np.asarray(loc).tolist()) if np.shape(loc) == (4, 4) else Matrix.Translation(loc)
        return ob


def place(x, y, z=0, rz=0, sc=1.0):
    c, s = math.cos(rz) * sc, math.sin(rz) * sc
    return np.array([[c, -s, 0, x], [s, c, 0, y], [0, 0, sc, z], [0, 0, 0, 1.]])


def hidden_coll(name):
    c = bpy.data.collections.new(name)   # не линкуем в сцену: только источник инстансов
    return c


_sc = [0]


def scatter(name, pts, rot, scl, objs, idx):
    """много копий через geometry nodes"""
    pts = np.asarray(pts, float)
    if len(pts) == 0: return None
    _sc[0] += 1
    col = hidden_coll(f"src{_sc[0]}")
    for i, o in enumerate(objs):
        for c in list(o.users_collection): c.objects.unlink(o)
        o.name = f"{_sc[0]:03d}_{i:03d}"; col.objects.link(o)
    me = bpy.data.meshes.new(name); me.vertices.add(len(pts)); me.vertices.foreach_set("co", pts.astype("f").ravel())
    scl = np.asarray(scl, float)
    if scl.ndim == 1: scl = np.repeat(scl[:, None], 3, 1)
    a = me.attributes.new("rot", "FLOAT_VECTOR", "POINT"); a.data.foreach_set("vector", np.asarray(rot).astype("f").ravel())
    a = me.attributes.new("scl", "FLOAT_VECTOR", "POINT"); a.data.foreach_set("vector", scl.astype("f").ravel())
    a = me.attributes.new("idx", "INT", "POINT"); a.data.foreach_set("value", np.asarray(idx).astype("i"))
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    ng = bpy.data.node_groups.new(name, "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N = ng.nodes.new; gi = N("NodeGroupInput"); go = N("NodeGroupOutput")
    iop = N("GeometryNodeInstanceOnPoints"); ci = N("GeometryNodeCollectionInfo")
    ci.inputs["Collection"].default_value = col; ci.inputs["Separate Children"].default_value = True; ci.inputs["Reset Children"].default_value = True

    def na(nm, ty):
        n = N("GeometryNodeInputNamedAttribute"); n.data_type = ty; n.inputs["Name"].default_value = nm
        return next(o for o in n.outputs if o.name == "Attribute" and o.enabled)
    l = ng.links.new
    l(gi.outputs[0], iop.inputs["Points"]); l(ci.outputs[0], iop.inputs["Instance"]); iop.inputs["Pick Instance"].default_value = True
    l(na("idx", "INT"), iop.inputs["Instance Index"]); l(na("rot", "FLOAT_VECTOR"), iop.inputs["Rotation"]); l(na("scl", "FLOAT_VECTOR"), iop.inputs["Scale"])
    l(iop.outputs[0], go.inputs[0])
    md = ob.modifiers.new("gn", "NODES"); md.node_group = ng
    return ob


# ------------------------------------------------------------------ материалы
class NT:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.nt = s.m.node_tree; s.nt.nodes.clear()

    def n(s, t, **kw):
        nd = s.nt.nodes.new(t)
        for k, v in kw.items(): setattr(nd, k, v)
        return nd

    def st(s, sock, val):
        if val is None: return
        if isinstance(val, bpy.types.NodeSocket): s.nt.links.new(val, sock)
        elif isinstance(val, str): sock.default_value = L4(val)
        elif isinstance(val, (tuple, list, np.ndarray)) and sock.type == "RGBA": sock.default_value = L4(tuple(val))
        else: sock.default_value = val

    def tc(s, o="UV"): return s.n("ShaderNodeTexCoord").outputs[o]
    def pos(s): return s.n("ShaderNodeNewGeometry").outputs["Position"]

    def mp(s, vec, scale=(1, 1, 1), loc=(0, 0, 0)):
        nd = s.n("ShaderNodeMapping"); s.st(nd.inputs["Vector"], vec); nd.inputs["Scale"].default_value = scale; nd.inputs["Location"].default_value = loc
        return nd.outputs[0]

    def noise(s, vec, scale=5, detail=4, rough=.55, dist=0):
        nd = s.n("ShaderNodeTexNoise"); s.st(nd.inputs["Vector"], vec)
        nd.inputs["Scale"].default_value = scale; nd.inputs["Detail"].default_value = detail; nd.inputs["Roughness"].default_value = rough; nd.inputs["Distortion"].default_value = dist
        return nd.outputs[0]

    def voro(s, vec, scale=5, feature="F1", out="Distance"):
        nd = s.n("ShaderNodeTexVoronoi", feature=feature); s.st(nd.inputs["Vector"], vec); nd.inputs["Scale"].default_value = scale
        return nd.outputs[out]

    def ramp(s, fac, stops, interp="LINEAR"):
        nd = s.n("ShaderNodeValToRGB"); nd.color_ramp.interpolation = interp; e = nd.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for el, (p, c) in zip(e, stops): el.position = p; el.color = L4(c) if not isinstance(c, (int, float)) else (c, c, c, 1)
        s.st(nd.inputs[0], fac); return nd.outputs[0]

    def mix(s, f, a, b, mode="MIX"):
        nd = s.n("ShaderNodeMix", data_type="RGBA", blend_type=mode); s.st(nd.inputs[0], f); s.st(nd.inputs[6], a); s.st(nd.inputs[7], b)
        return nd.outputs[2]

    def ma(s, op, a, b=None, c=None, clamp=False):
        nd = s.n("ShaderNodeMath", operation=op, use_clamp=clamp); s.st(nd.inputs[0], a); s.st(nd.inputs[1], b)
        if c is not None: s.st(nd.inputs[2], c)
        return nd.outputs[0]

    def at(s, name, o="Fac"):
        nd = s.n("ShaderNodeAttribute"); nd.attribute_name = name
        return nd.outputs[0] if o == "Color" else next(x for x in nd.outputs if x.type == "VALUE")

    def rnd(s): return s.n("ShaderNodeObjectInfo").outputs["Random"]

    def sep(s, v, i):
        nd = s.n("ShaderNodeSeparateXYZ"); s.st(nd.inputs[0], v); return nd.outputs[i]

    def hsv(s, col, h=.5, sa=1, v=1):
        nd = s.n("ShaderNodeHueSaturation"); s.st(nd.inputs["Color"], col); s.st(nd.inputs["Hue"], h); s.st(nd.inputs["Saturation"], sa); s.st(nd.inputs["Value"], v)
        return nd.outputs[0]

    def bump(s, h, strength=.4, dist=.02, normal=None):
        nd = s.n("ShaderNodeBump"); s.st(nd.inputs["Height"], h); nd.inputs["Strength"].default_value = strength; nd.inputs["Distance"].default_value = dist
        if normal is not None: s.st(nd.inputs["Normal"], normal)
        return nd.outputs[0]

    def pb(s, col, rough=.8, normal=None, **kw):
        nd = s.n("ShaderNodeBsdfPrincipled"); s.st(nd.inputs["Base Color"], col); s.st(nd.inputs["Roughness"], rough)
        nd.inputs["Specular IOR Level"].default_value = kw.pop("spec", .3)
        if normal is not None: s.st(nd.inputs["Normal"], normal)
        for k, v in kw.items(): s.st(nd.inputs[k.replace("_", " ")], v)
        return nd.outputs[0]

    def leafy(s, col, tr=.45, rough=.6):
        """диффуз + просвечивание на просвет"""
        d = s.n("ShaderNodeBsdfDiffuse"); s.st(d.inputs[0], col); t = s.n("ShaderNodeBsdfTranslucent"); s.st(t.inputs[0], col)
        g = s.n("ShaderNodeBsdfGlossy"); g.inputs["Roughness"].default_value = rough; g.inputs[0].default_value = (1, 1, 1, 1)
        m = s.n("ShaderNodeMixShader"); m.inputs[0].default_value = tr; s.nt.links.new(d.outputs[0], m.inputs[1]); s.nt.links.new(t.outputs[0], m.inputs[2])
        m2 = s.n("ShaderNodeMixShader"); m2.inputs[0].default_value = .035; s.nt.links.new(m.outputs[0], m2.inputs[1]); s.nt.links.new(g.outputs[0], m2.inputs[2])
        return m2.outputs[0]

    def out(s, sh, vol=None):
        o = s.n("ShaderNodeOutputMaterial")
        if sh is not None: s.nt.links.new(sh, o.inputs[0])
        if vol is not None: s.nt.links.new(vol, o.inputs[1])
        return s.m


# ------------------------------------------------------------------ лепка фигур через SDF
def _rcone(P, a, b, r1, r2):
    a = np.asarray(a, float); b = np.asarray(b, float); ba = b - a; l2 = ba @ ba + 1e-9; rr = r1 - r2; a2 = l2 - rr * rr; il2 = 1 / l2
    pa = P - a; y = pa @ ba; z = y - l2; q = pa * l2 - ba * y[..., None]; x2 = (q * q).sum(-1); y2 = y * y * l2; z2 = z * z * l2
    k = np.sign(rr) * rr * rr * x2
    d = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + y * rr) * il2 - r1
    c1 = np.sign(z) * a2 * z2 > k; c2 = np.sign(y) * a2 * y2 < k
    d = np.where(c2, np.sqrt(x2 + y2) * il2 - r1, d); d = np.where(c1, np.sqrt(x2 + z2) * il2 - r2, d)
    return d


def sdf(prims, res=.02, k=.03, pad=.08):
    """prims: ('c',a,b,r1,r2,color) капсула-конус | ('e',c,(rx,ry,rz),color) эллипсоид. -> V,F,C"""
    from skimage.measure import marching_cubes
    lo = np.full(3, 1e9); hi = -lo
    for p in prims:
        if p[0] == "c":
            r = max(p[3], p[4])
            for q in (p[1], p[2]): lo = np.minimum(lo, np.asarray(q) - r); hi = np.maximum(hi, np.asarray(q) + r)
        else: lo = np.minimum(lo, np.asarray(p[1]) - p[2]); hi = np.maximum(hi, np.asarray(p[1]) + p[2])
    lo -= pad; hi += pad
    ax = [np.arange(lo[i], hi[i] + res, res) for i in range(3)]
    P = np.stack(np.meshgrid(*ax, indexing="ij"), -1)

    def dist(p, X):
        if p[0] == "c": return _rcone(X, p[1], p[2], p[3], p[4])
        rad = np.asarray(p[2], float); q = (X - np.asarray(p[1])) / rad; kk = np.linalg.norm(q, axis=-1); g = np.linalg.norm(q / rad, axis=-1)
        return kk * (kk - 1) / np.maximum(g, 1e-6)
    D = None
    for p in prims:
        d = dist(p, P)
        if D is None: D = d
        else:
            h = np.maximum(k - np.abs(D - d), 0) / k; D = np.minimum(D, d) - h * h * k * .25
    V, F, _, _ = marching_cubes(D, 0, spacing=(res,) * 3)
    V = V + lo
    ds = np.stack([dist(p, V) for p in prims], 1); who = ds.argmin(1)
    C = np.stack([lin(p[-1]) for p in prims])[who]
    return V, F[:, ::-1], C
