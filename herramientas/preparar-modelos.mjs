// Arma src/recursos/modelos.glb: árboles generados y rocas de Poly Haven reducidas para el teléfono.
// Se corre a mano y solo si cambian los modelos. Ver herramientas/LEEME.md.
import { createRequire } from 'node:module';
import path from 'node:path';
const base = process.argv[2], salida = process.argv[3];
const req = createRequire(path.join(base, 'x.js'));
const imp = (n) => import(req.resolve(n));

// ez-tree carga sus imágenes al importarse; acá no hacen falta.
const falso = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : falso), set: () => true, apply: () => falso, construct: () => falso });
globalThis.document = { createElementNS: () => falso, createElement: () => falso };
globalThis.window = globalThis; globalThis.self = globalThis;

const { Tree } = await import(path.join(base, 'node_modules/@dgreenheck/ez-tree/build/ez-tree.es.js'));
const { Document, NodeIO } = await imp('@gltf-transform/core');
const { KHRONOS_EXTENSIONS, EXTMeshoptCompression } = await imp('@gltf-transform/extensions');
const { quantize, reorder, weld, dedup, prune } = await imp('@gltf-transform/functions');
const { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } = await imp('meshoptimizer');
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;

const io = new NodeIO().registerExtensions([...KHRONOS_EXTENSIONS, EXTMeshoptCompression]);
const doc = new Document(); const buf = doc.createBuffer(); const escena = doc.createScene();
let s = 1;
const azar = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function malla(nombre, { pos, nor, uv, col, idx }) {
  const ac = (a, t) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
  const p = doc.createPrimitive().setAttribute('POSITION', ac(new Float32Array(pos), 'VEC3'))
    .setAttribute('NORMAL', ac(new Float32Array(nor), 'VEC3')).setAttribute('TEXCOORD_0', ac(new Float32Array(uv), 'VEC2'));
  if (col) p.setAttribute('COLOR_0', ac(new Float32Array(col), 'VEC3'));
  p.setIndices(ac(new Uint32Array(idx), 'SCALAR'));
  escena.addChild(doc.createNode(nombre).setMesh(doc.createMesh(nombre).addPrimitive(p)));
  console.log(nombre.padEnd(24), idx.length / 3, 'triángulos');
}
function simplificar(idx, pos, objetivo, error = 1, opciones = []) {
  const [r] = MeshoptSimplifier.simplify(new Uint32Array(idx), new Float32Array(pos), 3, Math.max(3, Math.floor(objetivo) * 3), error, opciones);
  return r;
}
function compactar(idx, attrs) {
  const mapa = new Map(), nuevo = [], sal = attrs.map(() => []);
  for (const i of idx) {
    if (!mapa.has(i)) { mapa.set(i, mapa.size); attrs.forEach(([a, n], k) => { for (let j = 0; j < n; j++) sal[k].push(a[i * n + j]); }); }
    nuevo.push(mapa.get(i));
  }
  return [nuevo, ...sal];
}

// --- Árboles ---
const ATLAS = { oak: [0, 0], ash: [1, 0], aspen: [0, 1], pine: [1, 1] };
// Medidas de árboles adultos de monte: 'alto' en metros, 'pecho' es el radio del tronco a 1,3 m del suelo y 'ramita' lo que mide cada racimo de hojas, también en metros.
const ESPECIES = {
  roble: { base: 'Oak Medium', alto: 13.5, pecho: 0.215, ramita: 1.55, semillas: [35729, 1207, 88], hoja: 'oak',
    cambia: { branch: { levels: 2, children: { 0: 13, 1: 5 }, length: { 0: 40, 1: 11, 2: 7.5 }, start: { 1: 0.36, 2: 0.18 }, radius: { 1: 0.62, 2: 0.6 }, sections: { 0: 9, 1: 5, 2: 3 }, segments: { 0: 8, 1: 4, 2: 3 }, angle: { 1: 56, 2: 45 }, gnarliness: { 0: 0.04, 1: -0.12, 2: 0.12 } },
      leaves: { count: 9, sizeVariance: 0.4, start: 0.1, angle: 45 } } },
  fresno: { base: 'Ash Medium', alto: 14, pecho: 0.19, ramita: 1.5, semillas: [36330, 911], hoja: 'ash',
    cambia: { branch: { levels: 2, children: { 0: 14, 1: 4 }, length: { 0: 46, 1: 12, 2: 8 }, sections: { 0: 9, 1: 5, 2: 3 }, segments: { 0: 8, 1: 4, 2: 3 }, start: { 1: 0.34, 2: 0.2 }, angle: { 1: 45, 2: 50 }, gnarliness: { 0: 0.03, 1: 0.12, 2: 0.12 } },
      leaves: { count: 10, sizeVariance: 0.4 } } },
  alamo: { base: 'Aspen Medium', alto: 14, pecho: 0.17, ramita: 1.3, semillas: [18020, 77], hoja: 'aspen',
    cambia: { branch: { levels: 2, children: { 0: 18, 1: 3 }, length: { 0: 50, 1: 5.5, 2: 5 }, sections: { 0: 9, 1: 4, 2: 2 }, segments: { 0: 8, 1: 3, 2: 3 }, start: { 1: 0.36, 2: 0.2 }, angle: { 1: 60, 2: 40 }, radius: { 1: 0.4, 2: 0.6 }, taper: { 0: 0.62 } },
      leaves: { count: 7, sizeVariance: 0.4 } } },
  pino: { base: 'Pine Medium', alto: 15, pecho: 0.19, ramita: 1.55, semillas: [13977, 501], hoja: 'pine',
    cambia: { branch: { children: { 0: 72 }, sections: { 0: 8, 1: 3 }, segments: { 0: 8, 1: 3 }, start: { 1: 0.2 }, length: { 0: 52, 1: 11.5 }, angle: { 1: 108 } },
      leaves: { count: 6, sizeVariance: 0.25, angle: 34, start: 0.12 } } },
  arbusto: { base: 'Bush 1', alto: 0.92, semillas: [45590, 12], hoja: 'ash',
    cambia: { branch: { levels: 2, children: { 0: 8, 1: 3 }, sections: { 0: 2, 1: 3, 2: 2 }, segments: { 0: 3, 1: 3, 2: 3 } },
      leaves: { count: 9, size: 4.2, sizeVariance: 0.4 } } },
};
/** Radio del tronco a cierta altura: dónde lo corta un plano. */
function radioEn(b, k, alto) {
  const c = []; for (let t = 0; t < b.indices.length; t += 3) for (let j = 0; j < 3; j++) { const p = b.indices[t + j] * 3, q = b.indices[t + (j + 1) % 3] * 3, y0 = b.verts[p + 1] * k - alto, y1 = b.verts[q + 1] * k - alto; if (y0 * y1 < 0) { const f = y0 / (y0 - y1); c.push([(b.verts[p] + (b.verts[q] - b.verts[p]) * f) * k, (b.verts[p + 2] + (b.verts[q + 2] - b.verts[p + 2]) * f) * k]); } }
  const m = [0, 1].map((j) => c.reduce((a, x) => a + x[j], 0) / c.length); return c.reduce((a, x) => a + Math.hypot(x[0] - m[0], x[1] - m[1]), 0) / c.length;
}
const mezclar = (o, c) => { for (const k in c) if (c[k] && typeof c[k] === 'object') mezclar(o[k] ??= {}, c[k]); else o[k] = c[k]; };

for (const [especie, e] of Object.entries(ESPECIES)) e.semillas.forEach((semilla, v) => {
  const t = new Tree(); t.loadPreset(e.base); mezclar(t.options, e.cambia); t.options.seed = semilla; let b, h, k;
  // El grosor y las hojas se ajustan hasta dar en metros lo pedido: cambiarlos mueve un poco la altura.
  for (let vuelta = 0; vuelta < (e.pecho ? 6 : 1); vuelta++) {
    t.options.seed = semilla; t.generate(); b = t.branches; h = t.leaves; k = e.alto / Math.max(...h.verts.filter((_, i) => i % 3 === 1), 1);
    if (e.pecho && vuelta < 5) { t.options.branch.radius[0] *= e.pecho / radioEn(b, k, 1.3); t.options.leaves.size = e.ramita / k; }
  }
  s = semilla;
  if (e.pecho) console.log(especie, 'radio a la altura del pecho', radioEn(b, k, 1.3).toFixed(3), 'ancho de copa', (Math.max(...h.verts.filter((_, i) => i % 3 === 0)) * k * 2).toFixed(1));
  const piso = e.alto * 0.012;
  const pos = b.verts.map((x, i) => x * k - (i % 3 === 1 ? piso : 0));
  const uv = b.uvs.map((x, i) => (i % 2 ? x * 1.0 : x));
  const color = pos.filter((_, i) => i % 3 === 0).map(() => 0);
  const colT = color.flatMap((_, i) => { const y = pos[i * 3 + 1] / e.alto; return [0.45 + 0.55 * Math.min(1, Math.abs(1 - y * 1.1) + 0.05), 0, y * y]; });
  const cerca = compactar(simplificar(b.indices, pos, b.indices.length / 3 * 0.62, 0.02, ['LockBorder']), [[pos, 3], [b.normals, 3], [uv, 2], [colT, 3]]);
  malla(`${especie}${v}_tronco`, { idx: cerca[0], pos: cerca[1], nor: cerca[2], uv: cerca[3], col: cerca[4] });
  const lejos = compactar(simplificar(b.indices, pos, b.indices.length / 3 * 0.22, 0.2), [[pos, 3], [b.normals, 3], [uv, 2], [colT, 3]]);
  malla(`${especie}${v}_tronco_lejos`, { idx: lejos[0], pos: lejos[1], nor: lejos[2], uv: lejos[3], col: lejos[4] });

  const sombra = compactar(simplificar(b.indices, pos, 90, 1), [[pos, 3], [b.normals, 3], [uv, 2], [colT, 3]]);
  malla(`${especie}${v}_tronco_sombra`, { idx: sombra[0], pos: sombra[1], nor: sombra[2], uv: sombra[3], col: sombra[4] });

  // Hojas: cada tarjeta es una ramita. La luz se calcula como si la copa fuera un volumen redondeado.
  const tarjetas = []; const [ax, ay] = ATLAS[e.hoja];
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (let i = 0; i < h.verts.length; i++) { const x = h.verts[i] * k; min[i % 3] = Math.min(min[i % 3], x); max[i % 3] = Math.max(max[i % 3], x); }
  const c = min.map((m, i) => (m + max[i]) / 2), r = min.map((m, i) => (max[i] - m) / 2);
  for (let q = 0; q < h.verts.length / 12; q += 2) {
    const v2 = []; for (let i = q * 4; i < q * 4 + 8; i++) v2.push([0, 1, 2].map((j) => h.verts[i * 3 + j] * k));
    const u2 = []; for (let i = q * 4; i < q * 4 + 8; i++) u2.push([h.uvs[i * 2], h.uvs[i * 2 + 1]]);
    tarjetas.push({ v: v2, u: u2, i: Array.from(h.indices.slice(q * 6, q * 6 + 12), (x) => x - q * 4), azar: azar() });
  }
  const hojas = (lista, agranda, una) => {
    const o = { pos: [], nor: [], uv: [], col: [], idx: [] };
    for (const tj of lista) {
      const n0 = o.pos.length / 3, m = [0, 1, 2].map((j) => tj.v.reduce((a, p) => a + p[j], 0) / 8), total = una ? 4 : 8;
      for (let i = 0; i < total; i++) {
        const p = tj.v[i].map((x, j) => m[j] + (x - m[j]) * agranda);
        const d = p.map((x, j) => (x - c[j]) / r[j]); const fuera = Math.min(1, Math.hypot(...d));
        const yEje = especie === 'pino' ? 0.55 : d[1] + 0.35;
        let n = especie === 'pino' ? [p[0], Math.hypot(p[0], p[2]) * 0.8 + 0.3, p[2]] : [d[0], yEje, d[2]];
        const L = Math.hypot(...n) || 1; n = n.map((x) => x / L);
        const radial = especie === 'pino' ? Math.min(1, Math.hypot(p[0], p[2]) / Math.max(0.3, r[0] * (1.05 - p[1] / e.alto))) : fuera;
        const oscuro = 0.28 + 0.72 * Math.pow(radial, 1.5) * (0.72 + 0.28 * Math.max(0, Math.min(1, (d[1] + 1) / 1.5)));
        o.pos.push(...p); o.nor.push(...n); o.col.push(oscuro, tj.azar, Math.min(1, Math.max(0, p[1] / e.alto)) * 0.7 + 0.3 * fuera);
        o.uv.push((ax + 0.012 + tj.u[i][0] * 0.976) / 2, (ay + 0.012 + (1 - tj.u[i][1]) * 0.976) / 2);
      }
      for (const x of tj.i.slice(0, una ? 6 : 12)) o.idx.push(n0 + x);
    }
    return o;
  };
  malla(`${especie}${v}_hojas`, hojas(tarjetas, 1, false));
  malla(`${especie}${v}_hojas_lejos`, hojas(tarjetas.filter((_, i) => i % 5 < 2), 1.5, false));
  malla(`${especie}${v}_hojas_sombra`, hojas(tarjetas.filter((_, i) => i % 5 === 0), 1.85, true));
});

// --- Rocas y troncos caídos ---
async function reducir(id, nombre, triangulos, alto) {
  const d = await io.read(path.join(base, 'src', id, `${id}.gltf`));
  let n = 0;
  for (const nodo of d.getRoot().listNodes()) {
    const m = nodo.getMesh(); if (!m) continue;
    const p = m.listPrimitives()[0];
    let pos = Array.from(p.getAttribute('POSITION').getArray());
    const nor = Array.from(p.getAttribute('NORMAL').getArray()), uv = Array.from(p.getAttribute('TEXCOORD_0').getArray());
    const lim = [0, 1, 2].map((j) => { let a = 1e9, z = -1e9; for (let i = j; i < pos.length; i += 3) { a = Math.min(a, pos[i]); z = Math.max(z, pos[i]); } return [a, z]; });
    const esc = alto ? alto / Math.max(lim[0][1] - lim[0][0], lim[2][1] - lim[2][0]) : 1;
    pos = pos.map((x, i) => (x - (i % 3 === 1 ? lim[1][0] : (lim[i % 3][0] + lim[i % 3][1]) / 2)) * esc);
    const [idx, a, b2, c2] = compactar(simplificar(p.getIndices().getArray(), pos, triangulos, 1), [[pos, 3], [nor, 3], [uv, 2]]);
    malla(`${nombre}${n++}`, { idx, pos: a, nor: b2, uv: c2 });
  }
}
await reducir('rock_moss_set_02', 'roca', 320, 1);
await reducir('dead_tree_trunk', 'caido', 420, 4.8);
await reducir('tree_stump_01', 'tocon', 380, 0.95);

await doc.transform(dedup(), prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizeColor: 8, quantizeTexcoord: 13 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
io.registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
await io.write(salida, doc);
