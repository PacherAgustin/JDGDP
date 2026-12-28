"""Arma los dos cuerpos base a partir de modelos de MakeHuman de uso libre (CC0): forma, cara, ojos, cejas, pelo, piel, prendas mínimas y con qué hueso se mueve cada punto.
Uso: python3 -I herramientas/preparar-cuerpos.py FUENTES TRABAJO src/recursos src/datos/cuerpo.json   (qué va en FUENTES: ver LEEME.md)
Después: node herramientas/empaquetar-cuerpos.mjs BASE TRABAJO src/recursos/cuerpos.glb
Todo queda en metros, con los pies en cero, x hacia la izquierda del personaje, y hacia arriba y z hacia adelante."""
import gzip, json, os, struct, sys
import numpy as np

FUENTES, TRABAJO, RECURSOS, MEDIDAS = sys.argv[1:5]; SOLO = sys.argv[5:]  # al final, opcional: qué partes hacer (mallas, fotos)
MH = os.path.join(FUENTES, 'mpfb2'); SIS = os.path.join(FUENTES, 'sistema')
# Las dos caras salen de la misma mezcla, sin rasgos marcados. 0,5 es el promedio en músculo, peso y alto.
RAZA = {'caucasian': 0.5, 'asian': 0.25, 'african': 0.25}
PERSONAS = {
    'hombre': dict(estatura=1.78, hombre=1, musculo=0.8, peso=0.5, alto=0.5, ideal=0.72, extra={'torso/torso-vshape-incr': 0.25}),
    'mujer': dict(estatura=1.70, hombre=0, musculo=0.68, peso=0.36, alto=0.5, ideal=0.72, busto=0.36, firme=0.8, extra={'stomach/stomach-tone-incr': 0.8, 'torso/measure-waist-circ-decr': 0.15}),
}

# ---------------------------------------------------------------- lectura de MakeHuman
class Base:
    def __init__(s):
        v, t, s.caras, g, grupo = [], [], [], [], ''
        for l in open(os.path.join(MH, '3dobjs/base.obj')):
            p = l.split()
            if not p: continue
            if p[0] == 'v': v.append([float(x) for x in p[1:4]])
            elif p[0] == 'vt': t.append([float(x) for x in p[1:3]])
            elif p[0] in 'go': grupo = p[1] if len(p) > 1 else ''
            elif p[0] == 'f': s.caras.append([[int(n) - 1 for n in a.split('/')[:2]] for a in p[1:]]); g.append(grupo)
        s.v, s.t, s.g = np.array(v), np.array(t), np.array(g)
        s.grupos = json.load(open(os.path.join(MH, 'mesh_metadata/basemesh_vertex_groups.json')))
        s.pesos = json.load(open(os.path.join(MH, 'rigs/standard/weights.default.json')))['weights']
    def tri(s, grupo): return triangular([c for c, g in zip(s.caras, s.g) if g == grupo])
    def puntos(s, g): return np.concatenate([np.arange(a, b + 1) for a, b in s.grupos[g]])
    def forma(s, n):
        d = np.zeros_like(s.v); f = os.path.join(MH, 'targets', n + '.target.gz')
        for l in gzip.open(f, 'rt'):
            p = l.split()
            if len(p) == 4 and p[0] != '#': d[int(p[0])] = [float(x) for x in p[1:]]
        return d
    def persona(s, estatura, hombre, musculo, peso, alto, ideal, busto=0.4, firme=0.7, extra={}):
        tres = lambda x, a, b, c: {a: max(0, 1 - 2 * x), b: 1 - abs(2 * x - 1), c: max(0, 2 * x - 1)}
        M = tres(musculo, 'minmuscle', 'averagemuscle', 'maxmuscle'); W = tres(peso, 'minweight', 'averageweight', 'maxweight'); w = dict(extra)
        def mas(n, k):
            if k > 1e-4 and os.path.exists(os.path.join(MH, 'targets', n + '.target.gz')): w[n] = w.get(n, 0) + k
        for g, kg in (('male', hombre), ('female', 1 - hombre)):
            for r, kr in RAZA.items(): mas(f'macrodetails/{r}-{g}-young', kg * kr)
            for m, km in M.items():
                for p, kp in W.items():
                    k, b = kg * km * kp, f'{g}-young-{m}-{p}'; mas('macrodetails/universal-' + b, k)
                    for q, kq in (('minheight', 1 - 2 * alto), ('maxheight', 2 * alto - 1)): mas(f'macrodetails/height/{b}-{q}', k * max(0, kq))
                    mas(f'macrodetails/proportions/{b}-idealproportions', k * max(0, 2 * ideal - 1))
                    for c, kc in tres(busto, 'mincup', 'averagecup', 'maxcup').items():
                        for f, kf in tres(firme, 'minfirmness', 'averagefirmness', 'maxfirmness').items(): mas(f'breast/{b}-{c}-{f}', k * kc * kf)
        v = s.v + sum(k * s.forma(n) for n, k in w.items())
        # A metros, a la estatura pedida y con la cadera sobre el origen.
        y = v[s.puntos('body')][:, 1]; v = v * (estatura / (y.max() - y.min())); v[:, 1] -= v[s.puntos('body')][:, 1].min(); v[:, 2] -= s.nudo(v, 'l-upper-leg')[2]; return s.juntar_dedos(v)
    def juntar_dedos(s, v):
        """MakeHuman trae los dedos muy abiertos. Se los junta casi del todo, como en una mano floja."""
        v = v.copy()
        for l, L in (('l', 'L'), ('r', 'R')):
            q = {f: (s.nudo(v, f'{l}-finger-{f}-1'), s.nudo(v, f'{l}-finger-{f}-4')) for f in (2, 3, 4, 5)}; dirs = {f: (b - a) / np.linalg.norm(b - a) for f, (a, b) in q.items()}; medio = sum(dirs.values()) / 4
            for f, (base, _) in q.items():
                d = dirs[f]; e = medio + 0.3 * (d - medio); e /= np.linalg.norm(e); x = np.cross(d, e); c = d @ e; K = np.array([[0, -x[2], x[1]], [x[2], 0, -x[0]], [-x[1], x[0], 0]]); R = np.eye(3) + K + K @ K / (1 + c); w = np.zeros(len(v))
                for k in (1, 2, 3):
                    for i, p in s.pesos[f'finger{f}-{k}.{L}']: w[int(i)] += p
                for k in (2, 3, 4): w[s.puntos(f'joint-{l}-finger-{f}-{k}')] = 1
                v = v + w[:, None] * ((v - base) @ R.T + base - v)
        return v
    def nudo(s, v, n): return v[s.puntos('joint-' + n)].mean(0)

class Prenda:
    """Una pieza suelta de MakeHuman (ojos, pestañas, pelo, cejas): cada punto se apoya en tres de la malla base."""
    def __init__(s, carpeta):
        f = [x for x in os.listdir(carpeta) if x.endswith('.mhclo')][0]; s.esc, R, t, s.caras = {}, [], [], []
        for l in open(os.path.join(carpeta, f), errors='ignore'):
            p = l.split()
            if not p: continue
            if p[0] in ('x_scale', 'y_scale', 'z_scale'): s.esc[p[0][0]] = (int(p[1]), int(p[2]), float(p[3]))
            elif p[0] == 'obj_file': obj = p[1]
            elif p[0] == 'delete_verts': break
            elif p[0].isdigit(): R.append([float(x) for x in p[:9]] if len(p) >= 9 else [int(p[0])] * 3 + [1, 0, 0, 0, 0, 0])
        for l in open(os.path.join(carpeta, obj), errors='ignore'):
            p = l.split()
            if p and p[0] == 'vt': t.append([float(x) for x in p[1:3]])
            elif p and p[0] == 'f': s.caras.append([[int(n) - 1 for n in a.split('/')[:2]] for a in p[1:]])
        R = np.array(R); s.ref, s.w, s.off, s.t = R[:, :3].astype(int), R[:, 3:6], R[:, 6:9], np.array(t)
    def poner(s, v): return (v[s.ref] * s.w[:, :, None]).sum(1) + s.off * [abs(v[a][i] - v[b][i]) / d for i, (a, b, d) in enumerate(s.esc[e] for e in 'xyz')] if s.esc else (v[s.ref] * s.w[:, :, None]).sum(1)

class Suelto:
    """Un peinado: la malla sola, como la dibujó su autor alrededor de la cabeza de MakeHuman."""
    def __init__(s, carpeta):
        v, t, s.caras = [], [], []
        for l in open(os.path.join(carpeta, [x for x in os.listdir(carpeta) if x.endswith('.obj')][0]), errors='ignore'):
            p = l.split()
            if p and p[0] == 'v': v.append([float(x) for x in p[1:4]])
            elif p and p[0] == 'vt': t.append([float(x) for x in p[1:3]])
            elif p and p[0] == 'f': s.caras.append([[int(n) - 1 for n in a.split('/')[:2]] for a in p[1:]])
        s.v, s.t = np.array(v), np.array(t)
    def poner(s, b, v, aire):
        """Lo asienta en la cabeza de esta persona: busca el tamaño y el lugar con que la capa de adentro queda pareja a "aire" metros del cuero cabelludo."""
        c = b.puntos('body'); P = v[c]; k = cuero(b, v)[c] > 0.004; Q = P[k] + normales(v, b.tri('body')[:, :, 0])[c][k] * aire; alto = lambda x: x[x[:, 1] > x[:, 1].max() - 0.07 * (1 if x is Q else 10)]
        e = np.full(3, 0.1); m = alto(Q).mean(0) - alto(s.v).mean(0) * e; m[1] = Q[:, 1].max() - s.v[:, 1].max() * e[1] + 0.015
        for i in range(60):
            H = s.v * e + m; d = ((Q[:, None] - H[None]) ** 2).sum(2); j = d.argmin(1); l = np.sqrt(d[np.arange(len(Q)), j]); w = 1 / (1 + (l / 0.012) ** 2); h = s.v[j]; mh, mq = (h * w[:, None]).sum(0) / w.sum(), (Q * w[:, None]).sum(0) / w.sum(); e = np.clip(((h - mh) * (Q - mq) * w[:, None]).sum(0) / (((h - mh) ** 2) * w[:, None]).sum(0), 0.09, 0.125); m = mq - mh * e; m[0] *= 0.3
        return despegar(s.v * e + m, P, normales(v, b.tri('body')[:, :, 0])[c], 0.0035)
# El nacimiento del pelo visto de costado, en centímetros desde el ojo (atrás, arriba): frente, sien, patilla, por encima de la oreja y nuca.
NACE = np.array([(4, 6.5), (0.5, 6.3), (-1.4, 5.3), (-2.5, 3.6), (-3.5, 1.9), (-4.7, 0.5), (-5.1, -1.2), (-5.8, -1.5), (-6.1, -0.2), (-6.7, 0.9), (-7.9, 1.2), (-9.2, 0.4), (-9.7, -1.5), (-9.9, -4.0), (-10.6, -6.2), (-12.0, -7.9), (-20, -8.4)]) / 100
def cuero(b, v):
    """A cuántos metros del borde del cuero cabelludo está cada punto: positivo donde nace pelo."""
    o = b.nudo(v, 'l-eye'); c = b.puntos('body'); q = v - o * [0, 1, 1]; e = q[c][(np.abs(q[c][:, 1] + 0.013) < 0.012)]; oreja = e[np.argsort(-np.abs(e[:, 0]))[:20], 2].mean(); z = np.where(q[:, 2] < 0, q[:, 2] * (-0.08 / oreja), q[:, 2]); p = np.stack([z, q[:, 1]], 1); d = np.full(len(p), 9.0); dentro = np.zeros(len(p), bool); borde = np.vstack([NACE, [(-0.2, 0.3), (0.04, 0.3)]])
    for a, c in zip(NACE, NACE[1:]): t = np.clip(((p - a) @ (c - a)) / ((c - a) @ (c - a)), 0, 1); d = np.minimum(d, np.linalg.norm(p - a - t[:, None] * (c - a), axis=1))
    for a, c in zip(borde, np.roll(borde, -1, 0)): dentro ^= ((a[1] > p[:, 1]) != (c[1] > p[:, 1])) & (p[:, 0] < (c[0] - a[0]) * (p[:, 1] - a[1]) / np.where(c[1] == a[1], 1e-9, c[1] - a[1]) + a[0])
    return np.where(dentro, d, -d)

def triangular(caras): return np.array([[c[0], c[i], c[i + 1]] for c in caras for i in range(1, len(c) - 1)])  # triángulos x 3 x (punto, foto)
def normales(v, I):
    n = np.zeros_like(v); c = np.cross(v[I[:, 1]] - v[I[:, 0]], v[I[:, 2]] - v[I[:, 0]])
    for i in range(3): np.add.at(n, I[:, i], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def separar(T): u, inv = np.unique(T.reshape(-1, 2), axis=0, return_inverse=True); return u[:, 0], u[:, 1], inv.reshape(-1, 3)
def usados(I): u, inv = np.unique(I.ravel(), return_inverse=True); return u, inv.reshape(I.shape)

# ---------------------------------------------------------------- huesos
LADO = ['clavicula', 'hombro', 'brazo', 'codo', 'antebrazo', 'muneca', 'mano', 'dedos', 'falanges', 'pulgar', 'pulgar2', 'ingle', 'muslo', 'rodilla', 'canilla', 'pie', 'punta']
HUESOS = ['pelvis', 'abdomen', 'pecho', 'cuello', 'cabeza', 'parpados'] + [h + l for l in 'ID' for h in LADO]; NH = {h: i for i, h in enumerate(HUESOS)}
def hueso_de(n):
    """De los 163 huesos de MakeHuman a los nuestros."""
    b, _, l = n.partition('.'); l = {'L': 'I', 'R': 'D'}.get(l, '')
    if b in ('root', 'spine05'): return {'pelvis': 1}
    if b == 'pelvis': return {'pelvis': 0.45, 'ingle' + l: 0.55}
    if b in ('spine04', 'spine03'): return {'abdomen': 1}
    if b in ('spine02', 'spine01', 'breast'): return {'pecho': 1}
    if b in ('neck01', 'neck02'): return {'cuello': 1}
    if b == 'neck03': return {'cuello': 0.4, 'cabeza': 0.6}
    if b == 'orbicularis03': return {'parpados': 1}
    if b == 'clavicle': return {'clavicula' + l: 1}
    if b == 'shoulder01': return {'hombro' + l: 1}
    if b.startswith('upperarm'): return {'brazo' + l: 1}
    if b == 'lowerarm01': return {'antebrazo' + l: 1}
    if b == 'lowerarm02': return {'muneca' + l: 1}
    if b.startswith(('wrist', 'metacarpal')): return {'mano' + l: 1}
    if b.startswith('finger1'): return {('pulgar' if b.endswith('-1') else 'pulgar2') + l: 1}
    if b.startswith('finger'): return {('dedos' if b.endswith('-1') else 'falanges') + l: 1}
    if b.startswith('upperleg'): return {'muslo' + l: 1}
    if b.startswith('lowerleg'): return {'canilla' + l: 1}
    if b == 'foot': return {'pie' + l: 1}
    if b.startswith('toe'): return {'punta' + l: 1}
    return {'cabeza': 1}
def pesos_de(b):
    W = np.zeros((len(b.v), len(HUESOS)))
    for n, l in b.pesos.items():
        i = np.array([x[0] for x in l], int); w = np.array([x[1] for x in l])
        for h, k in hueso_de(n).items(): W[i, NH[h]] += w * k
    # Donde se juntan dos huesos, la parte que comparten va con uno del medio, que gira la mitad: así la rodilla o el codo no se achican al doblarse.
    for l in 'ID':
        for a, c, m in (('muslo', 'canilla', 'rodilla'), ('brazo', 'antebrazo', 'codo'), ('pelvis', 'muslo', 'ingle'), ('clavicula', 'brazo', 'hombro'), ('pecho', 'brazo', 'hombro')):
            a, c = NH[a if a in NH else a + l], NH[c + l]; k = np.minimum(W[:, a], W[:, c]); W[:, a] -= k; W[:, c] -= k; W[:, NH[m + l]] += 2 * k
    return W / W.sum(1, keepdims=True)
def cuatro(W):
    J = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, J, 1); w[w < 0.004] = 0; return J, w / w.sum(1, keepdims=True)

def medidas(b, v):
    """Dónde queda cada articulación del lado izquierdo, y las medidas de la pierna que usan los pasos."""
    n = lambda x: b.nudo(v, x); d = lambda a, c: float(np.linalg.norm(a - c)); cad, rod, tob = n('l-upper-leg'), n('l-knee'), n('l-ankle'); pie = v[b.puntos('body')]; pie = pie[(pie[:, 1] < 0.05) & (pie[:, 0] > 0)]
    bola = np.mean([n(f'l-toe-{i}-1') for i in (1, 2, 3)], 0); bola[1] = 0.014; med = lambda k: np.mean([n(f'l-finger-{i}-{k}') for i in (2, 3, 4, 5)], 0)
    P = {'pelvis': [0, cad[1], 0], 'abdomen': n('spine-4') * [0, 1, 1], 'pecho': (n('spine-2') * 0.7 + n('spine-1') * 0.3) * [0, 1, 1], 'cuello': n('neck'), 'cabeza': n('head'), 'clavicula': n('l-clavicle'), 'hombro': n('l-shoulder'), 'codo': n('l-elbow'), 'muneca': n('l-hand'),
         'nudillos': med(1), 'falanges': med(2), 'indice': n('l-finger-2-1'), 'menique': n('l-finger-5-1'), 'pulgar': n('l-finger-1-1'), 'pulgar2': n('l-finger-1-2'), 'pulgar3': n('l-finger-1-4'), 'cadera': cad, 'rodilla': rod, 'tobillo': tob, 'bola': bola, 'ojo': n('l-eye'), 'boca': n('mouth')}
    M, C = d(cad, rod), d(rod, tob)
    return {'pierna': {'ancho': cad[0], 'alto': M + C + tob[1], 'muslo': M, 'canilla': C, 'tobillo': tob[1], 'talon': pie[:, 2].min() - tob[2] + 0.012, 'bola': bola[2] - tob[2]}, 'puntos': P}
def redondo(x): return {k: redondo(y) for k, y in x.items()} if isinstance(x, dict) else [round(float(y), 4) for y in x] if isinstance(x, (list, tuple, np.ndarray)) else round(float(x), 4) if isinstance(x, (float, np.floating)) else x

# ---------------------------------------------------------------- mallas: cortar, alisar y despegar
def cortar(A, I, d):
    """Se queda con lo que tiene d > 0. A: columnas por punto. El borde queda recto porque los triángulos que cruzan se parten."""
    n, nuevos, salida, hecho = len(d), [], [], {}
    def medio(a, c):
        k = (min(a, c), max(a, c))
        if k not in hecho: t = d[k[0]] / (d[k[0]] - d[k[1]]); hecho[k] = n + len(nuevos); nuevos.append(A[k[0]] * (1 - t) + A[k[1]] * t)
        return hecho[k]
    dentro = d[I] > 0; c = dentro.sum(1); salida += I[c == 3].tolist()
    for t, q in zip(I[(c > 0) & (c < 3)], dentro[(c > 0) & (c < 3)]):
        k = int(np.argmax(q)) if q.sum() == 1 else int(np.argmin(q)); a, x, y = t[k], t[(k + 1) % 3], t[(k + 2) % 3]
        if q.sum() == 1: salida.append([a, medio(a, x), medio(a, y)])
        else: m1, m2 = medio(a, x), medio(a, y); salida += [[m1, x, y], [m1, y, m2]]
    A = np.vstack([A, nuevos]) if nuevos else A; I = np.array(salida); u, I = usados(I); return A[u], I
def vecinos(n, I):
    """Promedio de los vecinos de cada punto, como función."""
    e = np.unique(np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1), axis=0); g = np.zeros(n); np.add.at(g, e[:, 0], 1); np.add.at(g, e[:, 1], 1)
    def f(x): s = np.zeros_like(x); np.add.at(s, e[:, 0], x[e[:, 1]]); np.add.at(s, e[:, 1], x[e[:, 0]]); return s / np.maximum(g, 1)[:, None]
    return f
def bordes(I):
    e = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); k = np.sort(e, 1); _, inv, c = np.unique(k, axis=0, return_inverse=True, return_counts=True); return e[c[inv.ravel()] == 1]
def partir(A, I):
    """Cada triángulo en cuatro."""
    hecho, nuevos, n = {}, [], len(A)
    def m(a, c):
        k = (min(a, c), max(a, c))
        if k not in hecho: hecho[k] = n + len(nuevos); nuevos.append((A[a] + A[c]) / 2)
        return hecho[k]
    S = []
    for a, x, y in I: p, q, r = m(a, x), m(x, y), m(y, a); S += [[a, p, r], [p, x, q], [r, q, y], [p, q, r]]
    return np.vstack([A, nuevos]), np.array(S)
def cerca(p, q):
    """El punto de q más cercano a cada uno de p."""
    p, q = p.astype('f4'), q.astype('f4'); c = np.where(((q > p.min(0) - 0.06) & (q < p.max(0) + 0.06)).all(1))[0]; z = q[c]; zz = (z * z).sum(1); return np.concatenate([c[(zz - 2 * p[i:i + 800] @ z.T).argmin(1)] for i in range(0, len(p), 800)])
def despegar(P, piel, npiel, deja):
    """Saca hacia afuera lo que quedó metido en la piel o más cerca de lo pedido."""
    for _ in range(3): k = cerca(P, piel); s = ((P - piel[k]) * npiel[k]).sum(1); P = P + npiel[k] * np.maximum(0, deja - s)[:, None]
    return P
def ruido(p, f, semilla=0):
    """Ondas suaves que no se repiten, de -1 a 1."""
    r = np.random.default_rng(semilla); s = 0
    for _ in range(5): d = r.normal(size=3); s = s + np.sin((p * d / np.linalg.norm(d)).sum(-1) * f * r.uniform(0.7, 1.4) + r.uniform(0, 6.3))
    return s / 2.6

def colgada(P, N, I, y0):
    """Una tela floja cuelga derecho desde lo que más sobresale: adelante, desde la panza; atrás, desde la cola. De costado a costado queda tirante."""
    P = P.copy(); paso, nx, ny = 0.01, 60, 60; ix = lambda x: np.clip(((x + nx * paso / 2) / paso).astype(int), 0, nx - 1); iy = lambda y: np.clip(((y0 - y) / paso).astype(int), 0, ny - 1)
    for s in (1, -1):
        k = N[:, 2] * s > 0.1; g = np.full((ny, nx), -9.0); np.maximum.at(g, (iy(P[k, 1]), ix(P[k, 0])), P[k, 2] * s); q = np.pad(g, 1, constant_values=-9); g = np.where(g > -9, g, np.max([np.roll(q, (a, c), (0, 1))[1:-1, 1:-1] for a in (-1, 0, 1) for c in (-1, 0, 1)], 0)); g = np.maximum.accumulate(g, 0)
        r = 7; q = np.pad(g, ((0, 0), (r, r)), constant_values=-9); g = np.max([q[:, r + c:r + c + nx] - 0.00055 * c * c for c in range(-r, r + 1)], 0); g = np.where(g > -8, g, np.nan)
        for _ in range(6): q = np.pad(g, 1, 'edge'); q = np.stack([q[1:-1, 1:-1], q[:-2, 1:-1], q[2:, 1:-1], q[1:-1, :-2], q[1:-1, 2:]]); g = np.where(np.isnan(g), g, np.nansum(q, 0) / np.maximum((~np.isnan(q)).sum(0), 1))
        fx, fy = np.clip((P[:, 0] + nx * paso / 2) / paso - 0.5, 0, nx - 1.001), np.clip((y0 - P[:, 1]) / paso - 0.5, 0, ny - 1.001); a, c = fx.astype(int), fy.astype(int); u, w = fx - a, fy - c; h = np.nan_to_num(g, nan=-9); e = (h[c, a] * (1 - u) + h[c, a + 1] * u) * (1 - w) + (h[c + 1, a] * (1 - u) + h[c + 1, a + 1] * u) * w; x = np.clip((N[:, 2] * s - 0.1) / 0.4, 0, 1); P[:, 2] = np.where(k & (e > -0.4), P[:, 2] + s * np.maximum(0, e - 0.004 - P[:, 2] * s) * x * x * (3 - 2 * x), P[:, 2])
    return P
def tela(b, v, W, hombre, m):
    """El calzón corto y la banda: salen de la malla lisa que MakeHuman trae alrededor del cuerpo, alisada y floja. Devuelve puntos, normales, pesos, color y triángulos, y una función que dice cuánto tapa cada punto de la piel."""
    T = b.tri('helper-tights')[:, :, 0]; piel = v[b.puntos('body')]; np_ = normales(v, b.tri('body')[:, :, 0])[b.puntos('body')]; Pn = m['puntos']; cad, rod = np.array(Pn['cadera']), np.array(Pn['rodilla'])
    eje = (rod - cad) / np.linalg.norm(rod - cad); espejo = lambda p: np.where(p[:, :1] < 0, -1, 1) * [1, 0, 0] + [0, 1, 1]
    cintura = lambda p: cad[1] + 0.092 - 0.1 * np.clip(p[:, 2], -0.2, 0.2) - p[:, 1]; largo = 0.19; ruedo = lambda p: largo - ((p * espejo(p) - cad) * eje).sum(1); brazos = W[:, [NH[h + l] for l in 'ID' for h in ('brazo', 'codo', 'antebrazo', 'muneca', 'mano', 'dedos', 'falanges', 'pulgar', 'pulgar2')]].sum(1)
    busto = piel[(np.abs(piel[:, 0]) < 0.16) & (piel[:, 1] > Pn['pecho'][1] - 0.06) & (piel[:, 1] < Pn['hombro'][1] - 0.02)]; yb = busto[busto[:, 2].argmax()][1]; arriba = lambda p: yb + 0.066 + 0.12 * np.clip(p[:, 2], -0.2, 0.2) - p[:, 1]; abajo = lambda p: p[:, 1] - (yb - 0.088)
    partes = [('calzon', lambda p: np.minimum(cintura(p), ruedo(p)))] + ([] if hombre else [('banda', lambda p: np.minimum(arriba(p), abajo(p)))]); sale = []
    for nombre, d in partes:
        cal = nombre == 'calzon'; q = T[((d(v)[T] > -0.1).all(1)) & ((brazos[T] < 0.3).all(1))]; u, I = usados(q); A = np.hstack([v[u], W[u]]); A, I = partir(A, I); P = A[:, :3]; f = vecinos(len(P), I); fijo = np.zeros(len(P), bool); fijo[np.unique(bordes(I))] = True
        for i in range(26 if cal else 34): P = np.where(fijo[:, None] & (i % 3 > 0), P, P + 0.55 * (f(P) - P)); P = despegar(P, piel, np_, 0.004) if i % 6 == 5 else P
        # Una tela floja salta por encima de los huecos del cuerpo: se la alisa solo hacia afuera, hasta que queda pareja.
        for i in range(90 if cal else 170):
            if i % 10 == 0: N = normales(P, I); medio = np.clip((P[:, 1] - (cad[1] - 0.115)) / 0.03, 0, 1) if cal else 1.0
            s = ((f(P) - P) * N).sum(1); P = P + N * (np.maximum(0, s) * 0.95 * medio + np.minimum(0, s) * 0.25)[:, None]
        if cal:
            P = colgada(P, normales(P, I), I, cad[1] + 0.12)
            for _ in range(14): P = P + 0.5 * (f(P) - P)
        P = despegar(P, piel, np_, 0.0055); baja = np.clip((cad[1] + 0.09 - P[:, 1]) / 0.26, 0, 1); hol = 0.0045 + 0.011 * baja ** 1.3 if cal else np.full(len(P), 0.0055); P = despegar(P, piel, np_, hol); P = P + 0.35 * (f(P) - P); N = normales(P, I)
        ang = np.arctan2(P[:, 0] - np.sign(P[:, 0]) * cad[0] * baja, P[:, 2]); plie = (0.0035 * baja * np.sin(ang * 7 + ruido(P, 14, 3) * 1.6) + 0.0022 * ruido(P * [1, 0.5, 1], 60, 4)) if cal else 0.0015 * ruido(P * [0.3, 1, 0.3] + [0, 0.12, 0] * P[:, :1] * np.sign(P[:, 2:]), 60, 5) + 0.0008 * ruido(P * [0.4, 1, 0.4], 120, 6)
        P = P + N * plie[:, None]; A = np.hstack([P, A[:, 3:]]); A, I = cortar(A, I, d(P)); P = despegar(A[:, :3], piel, np_, 0.0052); N = normales(P, I); f = vecinos(len(P), I); N = N + 0.4 * f(N); N /= np.linalg.norm(N, axis=1, keepdims=True); wt = A[:, 3:]
        if cal: # Entre una pierna y la otra la tela va tirante: se reparte el movimiento, para que al agacharse no marque el cuerpo.
            arriba_ = np.clip((P[:, 1] - (cad[1] - 0.15)) / 0.05, 0, 1)[:, None] * np.clip((cintura(P) - 0.012) / 0.05, 0, 1)[:, None] # la cintura sigue pegada al cuerpo
            for _ in range(140): wt = wt + 0.6 * arriba_ * (f(wt) - wt)
            for _ in range(70): N = N + 0.6 * arriba_ * (f(N) - N)
            N /= np.linalg.norm(N, axis=1, keepdims=True); wt /= wt.sum(1, keepdims=True)
        # El doblez del borde: la tela tiene grosor y se le ve el revés.
        e = bordes(I); br = np.unique(e); nu = {x: i for i, x in enumerate(br)}; n0, k = len(P), len(br); dn = d(P[br] + N[br] * 0) ; hacia = np.zeros((k, 3)); ady = f(P)[br] - P[br]; ady -= (ady * N[br]).sum(1)[:, None] * N[br]; hacia = ady / np.maximum(np.linalg.norm(ady, axis=1, keepdims=True), 1e-9)
        g = 0.0034; P = np.vstack([P, P[br] - hacia * 0.0015 - N[br] * g * 0.5, P[br] - N[br] * g + hacia * 0.012]); N = np.vstack([N, -hacia, -N[br]]); wt = np.vstack([wt, wt[br], wt[br]])
        for a, c in e: i, j = nu[a], nu[c]; I = np.vstack([I, [[a, n0 + i, c], [c, n0 + i, n0 + j], [n0 + i, n0 + k + i, n0 + j], [n0 + j, n0 + k + i, n0 + k + j]]])
        sale.append((nombre, P, N, wt, I))
    tapa = lambda p, w, asoma=0: np.maximum(np.minimum(cintura(p), ruedo(p) - asoma) * (w < 0.3), -1 if hombre else np.minimum(arriba(p), abajo(p)) * (w < 0.3)); return sale, tapa, brazos

# ---------------------------------------------------------------- fotos
def abrir(*r):
    from PIL import Image; Image.MAX_IMAGE_PIXELS = None; return np.asarray(Image.open(os.path.join(FUENTES, *r)).convert('RGBA'), 'f4') / 255
def guardar(a, nombre, tam, calidad=88):
    from PIL import Image; im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype('u1')); im.resize((tam, tam) if isinstance(tam, int) else tam, Image.LANCZOS).save(os.path.join(RECURSOS, nombre + '.webp'), quality=calidad, method=6, exact=a.shape[2] == 4)
def borroso(a, r):
    """Desenfoque suave: tres promedios de caja seguidos."""
    for _ in range(3):
        for e in (0, 1):
            p = np.pad(a, [(r + 1, r) if k == e else (0, 0) for k in range(a.ndim)], 'edge'); c = np.cumsum(p, e, dtype='f8'); n = a.shape[e]; a = (np.take(c, range(2 * r + 1, 2 * r + 1 + n), e) - np.take(c, range(0, n), e)) / (2 * r + 1)
    return a.astype('f4')
def rellenar(a, m):
    """Tapa lo que está fuera de la máscara con el color de alrededor."""
    niveles, x, w = [], a * m[..., None], m.astype('f4')
    while min(w.shape) > 2: niveles.append((x, w)); x = x.reshape(x.shape[0] // 2, 2, x.shape[1] // 2, 2, -1).mean((1, 3)); w = w.reshape(w.shape[0] // 2, 2, w.shape[1] // 2, 2).mean((1, 3))
    s = x / np.maximum(w, 1e-6)[..., None]
    for x, w in niveles[::-1]: s = s.repeat(2, 0).repeat(2, 1); s = (s + np.roll(s, 1, 0) + np.roll(s, 1, 1) + np.roll(s, (1, 1), (0, 1))) / 4; k = np.clip(w, 0, 1)[..., None]; s = x + s * (1 - k)
    return s
def dibujar(uv, I, tam, valor=None, encima=1):
    """Rellena triángulos en la foto. Con valor, lo reparte entre los tres puntos."""
    from PIL import Image, ImageDraw
    if valor is None:
        im = Image.new('L', (tam * encima, tam * encima)); d = ImageDraw.Draw(im); q = uv * tam * encima
        for t in I: d.polygon([tuple(q[k]) for k in t], fill=255)
        return np.asarray(im.resize((tam, tam), Image.BOX), 'f4') / 255
    s = np.zeros((tam, tam), 'f4'); q = uv * tam - 0.5
    for t in I:
        a, b, c = q[t]; x0, y0 = np.maximum(np.floor(q[t].min(0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(q[t].max(0)).astype(int) + 2, tam); D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(D) < 1e-9 or x1 <= x0 or y1 <= y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); u = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / D; w = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / D; k = (u > -0.15) & (w > -0.15) & (u + w < 1.15)
        s[y0:y1, x0:x1][k] = (valor[t[0]] * (1 - u - w) + valor[t[1]] * u + valor[t[2]] * w)[k]
    return s
def sobre_la_piel(p, v, T, uv):
    """Lleva cada punto a su lugar en la foto de la piel: el triángulo más cercano de los que hay cerca."""
    I, F = T[:, :, 0], T[:, :, 1]; c = v[I].mean(1); s = np.zeros((len(p), 2)); k = np.argsort(((p[:, None] - c[None]) ** 2).sum(2), 1)[:, :6]; mejor = np.full(len(p), 1e9)
    for j in range(6):
        t = k[:, j]; a, e1, e2 = v[I[t, 0]], v[I[t, 1]] - v[I[t, 0]], v[I[t, 2]] - v[I[t, 0]]; d = p - a; d11, d12, d22, d1, d2 = [(x * y).sum(1) for x, y in ((e1, e1), (e1, e2), (e2, e2), (d, e1), (d, e2))]; D = d11 * d22 - d12 ** 2; b = np.clip((d22 * d1 - d12 * d2) / D, 0, 1); g = np.clip((d11 * d2 - d12 * d1) / D, 0, 1 - b)
        l = ((a + e1 * b[:, None] + e2 * g[:, None] - p) ** 2).sum(1); m = l < mejor; mejor[m] = l[m]; s[m] = (uv[F[t, 0]] * (1 - b - g)[:, None] + uv[F[t, 1]] * b[:, None] + uv[F[t, 2]] * g[:, None])[m]
    return s, np.sqrt(mejor)
# Dónde va el ojo en la foto de la piel: un rincón que no usa nadie. x, y, ancho.
OJO = (0.845, 0.004, 0.15); OSCURO = np.array([0.075, 0.05, 0.036])
def foto_piel(b, v, W, sexo, tapa, brazos, m):
    """La piel en una sola imagen: la de MakeHuman sin lo que sobra, con las cejas, la raíz del pelo, la línea de las pestañas y los ojos."""
    tam = 2048; T = b.tri('body'); uv = np.stack([b.t[:, 0], 1 - b.t[:, 1]], 1); quien = {'hombre': 'male', 'mujer': 'female'}[sexo]; a = abrir('sistema/skins', f'young_caucasian_{quien}', f'young_lightskinned_{quien}_diffuse.png')[..., :3]
    cu = uv[T[:, :, 1]].mean(1); cuerpo = ~(((cu[:, 0] < 0.155) & (cu[:, 1] > 0.355) & (cu[:, 1] < 0.46)) | ((cu[:, 0] > 0.25) & (cu[:, 0] < 0.436) & (cu[:, 1] > 0.632) & (cu[:, 1] < 0.835) & (np.abs(cu[:, 0] - 0.345) < 0.095) & (np.abs(cu[:, 0] - 0.385) < 0.6 * (cu[:, 1] - 0.56))) | ((cu[:, 0] > 0.75) & (cu[:, 1] > 0.85)))
    # Lo que tapan las prendas queda de un color parejo, sin dibujo.
    d = np.maximum(tapa(v, brazos), -1); dentro = dibujar(uv, T[cuerpo][:, :, 1], tam); du = np.zeros(len(uv)); du[T[:, :, 1].ravel()] = d[T[:, :, 0].ravel()]; tapado = dibujar(uv, T[cuerpo][:, :, 1], tam, du) > 0.004
    a = rellenar(a, (dentro > 0.99) & ~tapado)
    # Las piernas, las manos y los pies vienen más rojos o más pálidos que el pecho. Se acercan todos al mismo tono, sin tocar el dibujo fino; el tono medio se busca sobre el cuerpo y no sobre la foto, para que no se marquen las costuras.
    n = len(v); chica = borroso(a, 5); q = np.clip((uv * tam).astype(int), 0, tam - 1); ip, iu = T[cuerpo][:, :, 0].ravel(), T[cuerpo][:, :, 1].ravel(); suma, cu = np.zeros((n, 3)), np.zeros(n); np.add.at(suma, ip, chica[q[iu, 1], q[iu, 0]]); np.add.at(cu, ip, 1); hay = cu > 0; medio = suma / np.maximum(cu, 1)[:, None]; f = vecinos(n, T[cuerpo][:, :, 0]); y = v[:, 1]; pn = m['puntos']; alt = lambda a_, c_: hay & (y > a_) & (y < c_) & (np.abs(v[:, 0]) < 0.17)
    for _ in range(70): medio = np.where(hay[:, None], medio + 0.6 * (f(medio) - medio), medio)
    pecho = medio[alt(pn['clavicula'][1] - 0.02, pn['clavicula'][1] + 0.05)].mean(0); corre = (pecho - medio) * 0.75; du = np.zeros((len(uv), 3)); du[iu] = corre[ip]; g = 512; d3 = np.stack([dibujar(uv, T[cuerpo][:, :, 1], g, du[:, e]) for e in range(3)], 2); d3 = rellenar(d3 + 1, np.abs(d3).sum(2) > 0) - 1; from PIL import Image; d3 = np.stack([np.asarray(Image.fromarray(d3[..., e].astype('f4')).resize((tam, tam), Image.BICUBIC)) for e in range(3)], 2); a = a + d3
    # La raíz del pelo, con el borde desparejo: debajo de un pelo que se levanta no puede verse piel.
    d = cuero(b, v); cabeza = T[cuerpo]; cabeza = cabeza[(d[cabeza[:, :, 0]] > -0.03).all(1)]; du = np.zeros(len(uv)); du[cabeza[:, :, 1].ravel()] = d[cabeza[:, :, 0].ravel()]; L = a.mean(2); Y, X = np.mgrid[0:tam, 0:tam] / tam; r = dibujar(uv, cabeza[:, :, 1], tam, du); r = np.clip((r + 0.0035 * ruido(np.stack([X, Y, X * 0], 2), 420, 9) + 0.002) / 0.005, 0, 1) * (dibujar(uv, cabeza[:, :, 1], tam) > 0.3) * (r != 0); r = borroso(r.astype('f4'), 2)[..., None] * 0.9; a = a * (1 - r) + OSCURO * (0.75 + 1.1 * L[..., None]) * r
    # Cejas, pelo por pelo, y el borde oscuro de las pestañas.
    ojo = np.array(b.nudo(v, 'l-eye')); cerca_ojo = T[(np.abs(v[T[:, :, 0]].mean(1) - ojo * [0, 1, 1]) < [0.075, 0.05, 0.06]).all(1) & cuerpo]; c = Prenda(os.path.join(FUENTES, 'cejas/eyebrows', 'mindfront_eyebrows_0' + ('4' if sexo == 'hombre' else '3'))); q, _ = sobre_la_piel(c.poner(v), v, cerca_ojo, uv); k = dibujar(q, triangular(c.caras)[:, :, 0], tam, encima=4); k = np.clip(k * 0.8 + borroso(k, 3) * 0.4, 0, 0.8)[..., None]; a = a * (1 - k) + OSCURO * 1.3 * k
    c = Prenda(os.path.join(FUENTES, 'sistema/eyelashes/eyelashes01')); q, l = sobre_la_piel(c.poner(v), v, cerca_ojo, uv); I = triangular(c.caras)[:, :, 0]; k = np.clip(borroso(dibujar(q, I[(l[I] < 0.0016).all(1)], tam, encima=2), 2) * 1.2, 0, 0.62)[..., None]; a = a * (1 - k) + OSCURO * k
    # Los ojos, de un castaño medio.
    e = abrir('sistema/eyes/materials/brown_eye.png') * 0.62 + abrir('sistema/eyes/materials/brownlight_eye.png') * 0.38; n = int(OJO[2] * tam); from PIL import Image; e = np.asarray(Image.fromarray((np.clip(e[..., :3], 0, 1) * 255).astype('u1')).resize((n, n), Image.LANCZOS), 'f4') / 255; x, y = int(OJO[0] * tam), int(OJO[1] * tam); a[y:y + n, x:x + n] = e * [0.94, 0.92, 0.9]
    return a, dentro
def foto_relieve(dentro):
    """Los músculos y tendones, en relieve. Sin la cara, que ahí viene con cicatrices, y apagándose en las costuras para que no se note el salto."""
    n = abrir('skins02/skins/mindfront_aksel_skin/Aksel_Skin_NRM.png')[..., :3] * 2 - 1; tam = len(n); Y, X = np.mgrid[0:tam, 0:tam] / tam; k = borroso(np.minimum(dentro, borroso((dentro > 0.99).astype('f4'), 10) ** 2), 6) * np.clip((0.61 - X + 0.4 * (Y > 0.8)) / 0.03, 0, 1) * np.clip((Y - 0.03) / 0.09, 0, 1); n[..., :2] *= k[..., None]; n[..., 2] = np.sqrt(np.maximum(0, 1 - (n[..., :2] ** 2).sum(2))); return n * 0.5 + 0.5

def piel(b, v, W, tapa, brazos):
    """La piel que queda a la vista, con los ojos. Lo que las prendas tapan de sobra no se dibuja: así no puede asomarse."""
    T = b.tri('body'); d = tapa(v, brazos, 0.024); T = T[~(d[T[:, :, 0]] > 0.007).all(1)]; uv = np.stack([b.t[:, 0], 1 - b.t[:, 1]], 1); n = normales(v, b.tri('body')[:, :, 0]); p, f, I = separar(T); P, N, U, w = v[p], n[p], uv[f], W[p]
    o = Prenda(os.path.join(FUENTES, 'sistema/eyes/low-poly')); q = o.poner(v); T = triangular(o.caras); u = np.stack([o.t[:, 0], 1 - o.t[:, 1]], 1); T = T[~(u[T[:, :, 1]].mean(1) > 0.87).all(1)]; n = normales(q, T[:, :, 0]); p, f, J = separar(T); we = np.zeros((len(p), len(HUESOS))); we[:, NH['cabeza']] = 1
    return np.vstack([P, q[p]]), np.vstack([N, n[p]]), np.vstack([U, u[f] * OJO[2] + OJO[:2]]), np.vstack([w, we]), np.vstack([I, J + len(P)])

def ensucia(P, N, W, m):
    """Cuánto se ensucia cada punto, de 0 a 1: las manos y los pies, que tocan todo, y las rodillas y los codos, que se apoyan."""
    s = lambda x: np.clip(x, 0, 1); suma = lambda *h: W[:, [NH[x + l] for x in h for l in 'ID']].sum(1); q = np.abs(P * [1, 0, 0]) + P * [0, 1, 1]; p = {k: np.array(v) for k, v in m['puntos'].items()}; cerca_de = lambda k, r: s(1.35 - np.linalg.norm(q - p[k], axis=1) / r)
    return np.maximum.reduce([s(suma('mano', 'dedos', 'falanges', 'pulgar', 'pulgar2') * 0.85), s(suma('pie', 'punta') * (0.6 + 0.4 * s(1 - P[:, 1] / 0.05))), cerca_de('rodilla', 0.085) * s(0.45 + 0.75 * N[:, 2]), cerca_de('codo', 0.07) * s(0.5 - 0.7 * N[:, 2]) * 0.8, 0.35 * s(1 - P[:, 1] / (p['rodilla'][1] * 0.8))])

# ---------------------------------------------------------------- pelo
PELO = {'hombre': ('hair01/hair/culturalibre_hair_02', 'male02_diffuse_black.png'), 'mujer': ('hair01/hair/sonntag78_junglebook_hair', 'Hairblackseamless2png.png')}
FILAS = 7  # nudos de cada guía, de la raíz a la punta
def grupos(n, pares):
    p = list(range(n))
    def r(i):
        while p[i] != i: p[i] = p[p[i]]; i = p[i]
        return i
    for a, c in pares: p[r(a)] = r(c)
    return np.array([r(i) for i in range(n)])
def grilla(caras):
    """Fila y columna de cada punto de una tira hecha de cuadrados."""
    lados, lugar, cola = {}, {}, [0]
    for k, c in enumerate(caras):
        for i in range(4): lados.setdefault(frozenset((c[i], c[(i + 1) % 4])), []).append(k)
    lugar.update(zip(caras[0], [(0, 0), (1, 0), (1, 1), (0, 1)])); visto = {0}
    while cola:
        for i in range(4):
            c = caras[cola[0]]
            for k in lados[frozenset((c[i], c[(i + 1) % 4]))]:
                if k in visto: continue
                q = caras[k]; visto.add(k); cola.append(k); j = next(j for j in range(4) if {q[j], q[(j + 1) % 4]} == {c[i], c[(i + 1) % 4]}); a, d = lugar[q[j]], lugar[q[(j + 1) % 4]]; g = (-(d[1] - a[1]), d[0] - a[0]); lugar.setdefault(q[(j + 2) % 4], (d[0] + g[0], d[1] + g[1])); lugar.setdefault(q[(j + 3) % 4], (a[0] + g[0], a[1] + g[1]))
        cola.pop(0)
    return lugar
def curva(G, t):
    """Una guía de nudos hecha curva suave: el punto y hacia dónde va. Igual que en `pelo.ts`."""
    n = len(G); G = np.vstack([2 * G[:1] - G[1:2], G, 2 * G[-1:] - G[-2:-1]]); x = np.clip(t, 0, 1) * (n - 1); s = np.minimum(np.floor(x).astype(int), n - 2); f = (x - s)[:, None]; a, b, c, d = G[s], G[s + 1], G[s + 2], G[s + 3]
    return ((1 - f) ** 3 * a + (3 * f ** 3 - 6 * f ** 2 + 4) * b + (-3 * f ** 3 + 3 * f ** 2 + 3 * f + 1) * c + f ** 3 * d) / 6, (-(1 - f) ** 2 * a + (3 * f ** 2 - 4 * f) * b + (-3 * f ** 2 + 2 * f + 1) * c + f ** 2 * d) / 2
def marco(A, B, u, t):
    """El lugar y los tres ejes en un punto de la tira entre dos guías."""
    (p, tp), (q, tq) = curva(A, t), curva(B, t); u = u[:, None]; T = tp + (tq - tp) * u; T /= np.linalg.norm(T, axis=1, keepdims=True); X = q - p; X -= (X * T).sum(1)[:, None] * T; X /= np.maximum(np.linalg.norm(X, axis=1, keepdims=True), 1e-9); return p + (q - p) * u, X, np.cross(T, X), T
def derecho(P, N, I):
    """Da vuelta los triángulos que miran al revés que sus normales."""
    a, c, d = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]; mal = (np.cross(c - a, d - a) * N[I].sum(1)).sum(1) < 0; I = I.copy(); I[mal] = I[mal][:, ::-1]; return I
def pelo_largo(b, v, W, m):
    """Cada tira de pelo queda agarrada a dos guías, de la raíz a la punta: moviendo las guías se dobla la tira entera."""
    p = Suelto(os.path.join(FUENTES, PELO['mujer'][0])); P = p.poner(b, v, 0.012); ojo = b.nudo(v, 'l-eye'); centro = ojo * [0, 1, 0] + [0, 0.03, 0.02]; guias, S = [], {k: [] for k in ('P', 'N', 'U', 'G', 'K', 'O', 'M', 'I')}; total = 0; NN = normales(P, triangular(p.caras)[:, :, 0])
    pieza = grupos(len(P), [(c[0][0], a[0]) for c in p.caras for a in c]); isla = grupos(len(p.t), [(c[0][1], a[1]) for c in p.caras for a in c])
    for k in np.unique(pieza):
        caras = [c for c in p.caras if pieza[c[0][0]] == k]; L = grilla([[a[0] for a in c] for c in caras]); ix = np.array(list(L)); ij = np.array([L[i] for i in ix]); ij -= ij.min(0)
        if np.ptp(ij[:, 0]) > np.ptp(ij[:, 1]): ij = ij[:, ::-1]
        nc, nf = ij.max(0) + 1; fleq = nf < 25  # columnas a lo ancho, filas a lo largo; el flequillo es más corto
        if fleq:
            alto = [[P[ix[ij[:, e] == x]][:, 1].mean() for x in (0, ij[:, e].max())] for e in (0, 1)]
            if abs(alto[0][0] - alto[0][1]) > abs(alto[1][0] - alto[1][1]): ij = ij[:, ::-1]; nc, nf = nf, nc
        if P[ix[ij[:, 1] == 0]][:, 1].mean() < P[ix[ij[:, 1] == nf - 1]][:, 1].mean(): ij[:, 1] = nf - 1 - ij[:, 1]
        donde = {tuple(x): i for x, i in zip(ij, ix)}; en = dict(zip(ix, map(tuple, ij)))
        # Lo largo se mide sobre la tira, no en filas.
        filas = np.array([P[[donde[c, f] for c in range(nc) if (c, f) in donde]].mean(0) for f in range(nf)]); t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(filas, axis=0), axis=1))]); largo = t[-1]; t /= largo
        cols = [1, nc // 2, nc - 2] if fleq else [1, nc - 2] if nc < 12 else [1, 6, nc - 7, nc - 2]; g0 = len(guias)
        for c in cols:
            hay = [f for f in range(nf) if (c, f) in donde]; q = np.array([P[donde[c, f]] for f in hay]); n = np.stack([np.interp(np.linspace(0, 1, FILAS), t[hay], q[:, e]) for e in range(3)], 1); g = n.copy()
            for _ in range(12): g += n - curva(g, np.linspace(0, 1, FILAS))[0]  # los nudos se corren para que la curva pase por el pelo
            guias.append(g)
        for z in np.unique([isla[a[1]] for c in caras for a in c]):
            par = {en[a[0]]: a for c in caras for a in c if isla[a[1]] == z}; C = sorted({x[0] for x in par}); F = sorted({x[1] for x in par}); C = C[::2] if C[-1] in C[::2] else C[::2] + C[-1:]; F = F[::2] if F[-1] in F[::2] else F[::2] + F[-1:]; num = {}
            for c in C:
                for f in F:
                    if (c, f) not in par: continue
                    i, uv = par[c, f]; h = max(0, min(len(cols) - 2, int(np.searchsorted(cols, c)) - 1)); u = (c - cols[h]) / (cols[h + 1] - cols[h]); q, X, Y, T = [x[0] for x in marco(guias[g0 + h], guias[g0 + h + 1], np.array([u]), np.array([t[f]]))]; d = P[i] - q; n = NN[i] * (1 if NN[i] @ (P[i] - centro) > 0 else -1); fuera = P[i] - centro; n = n * 0.6 + 0.4 * fuera / np.linalg.norm(fuera); n /= np.linalg.norm(n)
                    num[c, f] = total; total += 1; S['P'].append(P[i]); S['N'].append(n); S['U'].append([p.t[uv][0], 1 - p.t[uv][1]]); S['G'].append([g0 + h, g0 + h + 1]); S['K'].append([u, t[f]]); S['O'].append([d @ X, d @ Y, d @ T]); S['M'].append([n @ X, n @ Y, n @ T])
            for a, c in zip(C, C[1:]):
                for f, h in zip(F, F[1:]):
                    q = [num.get(x) for x in ((a, f), (c, f), (c, h), (a, h))]
                    if None not in q: S['I'] += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
    G = np.array(guias); y = G[:, :, 1] - ojo[1]; corta = (y[:, -1] > 0)[:, None]; f = np.linspace(0, 1, FILAS)[None]
    # Lo que apoya en la cabeza no se mueve; se va soltando a medida que cuelga.
    s = np.clip((0.075 - y) / 0.13, 0, 1); suelto = np.where(corta, 0.45 * np.clip((f - 0.45) / 0.55, 0, 1), s * s * (3 - 2 * s)); S = {k: np.array(x) for k, x in S.items()}; S['I'] = derecho(S['P'], S['N'], S['I']); return S, G, suelto
def pelo_corto(b, v, W, m, matas=9):
    """El pelo corto va pegado a la cabeza. Cada punto acompaña un poco a las dos matas más cercanas, más cuanto más se separa del cuero."""
    p = Suelto(os.path.join(FUENTES, PELO['hombre'][0])); P = p.poner(b, v, 0.008); T = triangular(p.caras); n = normales(P, T[:, :, 0]); piel_, np_ = v[b.puntos('body')], normales(v, b.tri('body')[:, :, 0])[b.puntos('body')]; k = cerca(P, piel_); alto = np.maximum(0, ((P - piel_[k]) * np_[k]).sum(1)); centro = b.nudo(v, 'l-eye') * [0, 1, 0] + [0, 0.03, 0.02]; n = np.where(((P - centro) * n).sum(1)[:, None] < 0, -n, n)
    alza = np.clip((alto - 0.006) / 0.028, 0, 1) ** 1.3; c = np.where(alto > 0.012)[0]; C = [c[P[c][:, 2].argmax()]]
    while len(C) < matas: d = ((P[c, None] - P[C][None]) ** 2).sum(2).min(1); C.append(c[d.argmax()])
    d = np.sqrt(((P[:, None] - P[C][None]) ** 2).sum(2)); o = np.argsort(d, 1)[:, :2]; w = 1 / (np.take_along_axis(d, o, 1) + 0.01) ** 2; q, u, I = separar(T); base = P[C] - n[C] * 0.045; G = np.stack([base, P[C]], 1)
    return {'P': P[q], 'N': n[q], 'U': np.stack([p.t[u][:, 0], 1 - p.t[u][:, 1]], 1), 'G': o[q], 'K': np.stack([(w[:, 1] / w.sum(1))[q], alza[q]], 1), 'I': derecho(P[q], n[q], I)}, G, np.tile([0.0, 1.0], (matas, 1))
def foto_pelo():
    """Las dos fotos de pelo en una, en gris: el color se elige en el juego. Izquierda, el largo; derecha, el corto."""
    s = []
    for q in ('mujer', 'hombre'):
        a = abrir(*PELO[q]); al = a[..., 3]; L = a[..., :3] @ [0.3, 0.6, 0.1]; L = rellenar(L[..., None], al > 0.5)[..., 0]; medio = borroso(L, 90); L = np.clip(0.5 + (L - medio) * (2.4 if q == 'mujer' else 2.2) + 0.25 * (medio - medio.mean()), 0.04, 1); s.append(np.stack([L, L, L, al], 2))
    return np.concatenate(s, 1)

# ---------------------------------------------------------------- salida
def cordon(calzon, W0, m):
    """La soga que ata el calzón: da la vuelta a la cintura y cuelga con un nudo adelante."""
    y0 = m['puntos']['cadera'][1] + 0.082; I = np.where(np.abs(calzon[:, 1] - y0) < 0.07)[0]; q = calzon[I]; ang = np.arctan2(q[:, 0], q[:, 2]); n = 40; C = []
    for a in np.arange(n) / n * 2 * np.pi:
        d = np.abs((ang - a + np.pi) % (2 * np.pi) - np.pi); alto = lambda z: y0 - 0.1 * np.clip(z, -0.2, 0.2); r = np.hypot(q[:, 0], q[:, 2]); w = np.exp(-(d / 0.11) ** 2 - ((q[:, 1] - alto(q[:, 2])) / 0.022) ** 2); R = (w * r).sum() / w.sum() + 0.0045; C.append([np.sin(a) * R, alto(np.cos(a) * R), np.cos(a) * R])
    def tubo(C, r, cerrado, lados=5):
        C = np.array(C); t = np.roll(C, -1, 0) - np.roll(C, 1, 0) if cerrado else np.gradient(C, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); up = np.where(np.abs(t[:, 1:2]) > 0.8, [[0, 0, 1.0]], [[0, 1.0, 0]]); x = np.cross(t, up); x /= np.linalg.norm(x, axis=1, keepdims=True); y = np.cross(x, t); a = np.arange(lados) / lados * 2 * np.pi; N = (x[:, None] * np.cos(a)[None, :, None] + y[:, None] * np.sin(a)[None, :, None]); P = C[:, None] + N * np.asarray(r).reshape(-1, 1, 1); k = len(C); J = []
        for i in range(k if cerrado else k - 1):
            for j in range(lados): p, q_, s, u = i * lados + j, i * lados + (j + 1) % lados, ((i + 1) % k) * lados + j, ((i + 1) % k) * lados + (j + 1) % lados; J += [[p, q_, s], [q_, u, s]]
        return P.reshape(-1, 3), N.reshape(-1, 3), np.array(J)
    f = np.array(C[0]); partes = [tubo(C, 0.0042, True)] + [tubo([f + [s * 0.004, 0.002, 0.003], f + [s * 0.014, 0.004, 0.009], f + [s * 0.02, -0.012, 0.01], f + [s * (0.02 + 0.004 * s), -0.045, 0.008], f + [s * 0.022, -0.082 - 0.01 * s, 0.007]], [0.0042, 0.0046, 0.004, 0.0036, 0.0044], False) for s in (-1, 1)] + [tubo([f + [-0.009, 0, 0.005], f + [0, 0.002, 0.008], f + [0.009, 0, 0.005]], [0.003, 0.0078, 0.003], False, 6)]
    P, N, J, k = [], [], [], 0
    for p, n_, j in partes: P.append(p); N.append(n_); J.append(j + k); k += len(p)
    P = np.vstack(P); c = cerca(P, q); return P, np.vstack(N), W0[I][c], np.vstack(J)
def juntar(partes):
    k = np.cumsum([0] + [len(p[0]) for p in partes]); return [np.vstack([p[i] for p in partes]) for i in range(3)] + [np.vstack([p[3] + n for p, n in zip(partes, k)])]
def glb(ruta, mallas):
    J = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'accessors': [], 'bufferViews': [], 'buffers': []}; B = bytearray()
    def dato(a):
        a = np.asarray(a); entero = a.dtype.kind in 'iu'; a = a.astype('<u4' if entero and a.ndim == 1 else '<u2' if entero else '<f4'); B.extend(b'\0' * (-len(B) % 4)); J['bufferViews'].append({'buffer': 0, 'byteOffset': len(B), 'byteLength': a.nbytes}); B.extend(a.tobytes())
        d = {'bufferView': len(J['bufferViews']) - 1, 'componentType': {'<u4': 5125, '<u2': 5123, '<f4': 5126}[a.dtype.str], 'count': len(a), 'type': 'SCALAR' if a.ndim == 1 else f'VEC{a.shape[1]}'}
        if a.dtype.kind == 'f' and a.ndim == 2: d['min'], d['max'] = a.min(0).tolist(), a.max(0).tolist()
        J['accessors'].append(d); return len(J['accessors']) - 1
    for n, (I, at) in mallas.items(): J['meshes'].append({'name': n, 'primitives': [{'attributes': {k: dato(x) for k, x in at.items()}, 'indices': dato(np.asarray(I, 'u4').ravel())}]}); J['nodes'].append({'name': n, 'mesh': len(J['meshes']) - 1}); J['scenes'][0]['nodes'].append(len(J['nodes']) - 1)
    B.extend(b'\0' * (-len(B) % 4)); J['buffers'].append({'byteLength': len(B)}); j = json.dumps(J).encode(); j += b' ' * (-len(j) % 4)
    with open(ruta, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(B)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(B), 0x004E4942) + B)

def persona(q):
    """Todo lo de uno de los dos: escribe su foto y sus mallas, y devuelve sus medidas."""
    b = Base(); W = pesos_de(b); v = b.persona(**PERSONAS[q]); m = medidas(b, v); sale, tapa, brazos = tela(b, v, W, q == 'hombre', m); M = {}
    if not SOLO or 'fotos' in SOLO:
        a, dentro = foto_piel(b, v, W, q, tapa, brazos, m); guardar(a, 'piel_' + q, 1024, 90)
        if q == 'hombre': guardar(foto_relieve(dentro), 'piel_n', 1024, 92)
        else:
            guardar(foto_pelo(), 'pelo', (1536, 768), 86); c = abrir('tela/rough_linen_diff_1k.jpg')[..., :3]; guardar(c / c.mean((0, 1)) * 0.6, 'lino', 512, 84); guardar(abrir('tela/rough_linen_nor_gl_1k.jpg')[..., :3], 'lino_n', 512, 90)
    P, N, U, w, I = piel(b, v, W, tapa, brazos); c = np.ones((len(P), 4)); c[:, 2] = ensucia(P, N, w, m); J, w = cuatro(w); M[q + '_piel'] = (I, {'POSITION': P, 'NORMAL': N, 'TEXCOORD_0': U, 'COLOR_0': c, 'JOINTS_0': J, 'WEIGHTS_0': w})
    soga = cordon(sale[0][1], sale[0][3], m); P, N, w, I = juntar([x[1:] for x in sale] + [soga]); J, w = cuatro(w); nc = len(soga[0]); c = np.ones((len(P), 4)); c[len(P) - nc:, 1] = 0; M[q + '_ropa'] = (I, {'POSITION': P, 'NORMAL': N, 'COLOR_0': c, 'JOINTS_0': J, 'WEIGHTS_0': w})
    A, G, suelto = (pelo_largo if q == 'mujer' else pelo_corto)(b, v, W, m); A['U'] = A['U'] * [0.5, 1] + [0 if q == 'mujer' else 0.5, 0]; at = {'POSITION': A['P'], 'NORMAL': A['N'], 'TEXCOORD_0': A['U'], '_GUIAS': A['G'], '_LUGAR': A['K']}
    if 'O' in A: at |= {'_RESTO': A['O'], '_NORMAL': A['M']}
    M[q + '_pelo'] = (A['I'], at); M[q + '_guias'] = (np.arange(G.shape[0] * G.shape[1]), {'POSITION': G.reshape(-1, 3), '_SUELTO': np.stack([suelto.ravel(), np.full(suelto.size, G.shape[1])], 1)}); glb(os.path.join(TRABAJO, q + '.glb'), M); return redondo({'estatura': PERSONAS[q]['estatura']} | m)
if __name__ == '__main__':
    from multiprocessing import Pool
    with Pool(2) as p: r = p.map(persona, list(PERSONAS))
    d = {'nota': 'Medidas de los cuerpos base, en metros, con los pies en cero: x hacia la izquierda del personaje, y hacia arriba, z hacia adelante. Lo escribe herramientas/preparar-cuerpos.py: no se cambia a mano. "puntos" es dónde queda cada articulación (del lado izquierdo) en la pose en que viene la malla.'} | dict(zip(PERSONAS, r))
    s = json.dumps(d, ensure_ascii=False, indent=2); import re; s = re.sub(r'\[\s+([^\[\]]*?)\s+\]', lambda x: '[' + re.sub(r'\s+', ' ', x[1]) + ']', s); open(MEDIDAS, 'w').write(s + '\n')
