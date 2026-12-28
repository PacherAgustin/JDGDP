// Aligera los cuerpos que arma preparar-cuerpos.py y los guarda en un solo archivo.
// Uso: node herramientas/empaquetar-cuerpos.mjs BASE TRABAJO src/recursos/cuerpos.glb   (BASE: la carpeta con los paquetes, ver LEEME.md)
import { createRequire } from 'node:module';
import path from 'node:path';
const [base, trabajo, salida] = process.argv.slice(2), req = createRequire(path.join(path.resolve(base), 'x.js')), imp = (n) => import(req.resolve(n));
const { Document, NodeIO } = await imp('@gltf-transform/core'), { ALL_EXTENSIONS, EXTMeshoptCompression } = await imp('@gltf-transform/extensions'), { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = await imp('meshoptimizer'), esm = (n) => import(path.resolve(base, 'node_modules', n)), THREE = await esm('three/build/three.module.js'), { MeshBVH } = await esm('three-mesh-bvh/build/index.module.js');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
/** Triángulos que quedan de cada cosa. Lo demás va entero. */
const META = { piel: 11000, ropa: 1900 }, RAYOS = 160;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const leer = async (q) => { const M = {}; for (const m of (await io.read(path.join(trabajo, q + '.glb'))).getRoot().listMeshes()) { const p = m.listPrimitives()[0], A = {}; for (const s of p.listSemantics()) { const a = p.getAttribute(s); A[s] = { d: Float32Array.from(a.getArray()), n: a.getElementSize() }; } M[m.getName().split('_')[1]] = { I: Uint32Array.from(p.getIndices().getArray()), A }; } return M; };
/** Deja solo los puntos que se usan. */
const compactar = (m) => { const nuevo = new Map(), I = m.I.map((i) => { if (!nuevo.has(i)) nuevo.set(i, nuevo.size); return nuevo.get(i); }), viejos = [...nuevo.keys()], A = {}; for (const [k, a] of Object.entries(m.A)) { A[k] = { n: a.n, d: new Float32Array(viejos.length * a.n) }; viejos.forEach((v, i) => { for (let j = 0; j < a.n; j++) A[k].d[i * a.n + j] = a.d[v * a.n + j]; }); } return { I, A }; };
/** La cara, las manos y los pies se achican menos: se agrandan para medir el error. */
function achicar(m, meta, fino) {
  const P = m.A.POSITION.d, n = P.length / 3, N = m.A.NORMAL.d, U = m.A.TEXCOORD_0?.d, S = new Float32Array(P.length), at = new Float32Array(n * 5);
  for (let i = 0; i < n; i++) { const k = fino(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); for (let j = 0; j < 3; j++) { S[i * 3 + j] = P[i * 3 + j] * k; at[i * 5 + j] = N[i * 3 + j]; } if (U) { at[i * 5 + 3] = U[i * 2]; at[i * 5 + 4] = U[i * 2 + 1]; } }
  const [I] = MeshoptSimplifier.simplifyWithAttributes(m.I, S, 3, at, 5, [0.4, 0.4, 0.4, 0.6, 0.6], null, meta * 3, 0.02, []); return compactar({ I, A: m.A });
}
const direcciones = (n) => Array.from({ length: n }, (_, i) => { const y = 1 - (2 * i + 1) / n, a = i * 2.399963, r = Math.sqrt(1 - y * y); return new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a)); }), TODAS = direcciones(RAYOS);
const arbol = (ms) => { const g = new THREE.BufferGeometry(), P = [], I = []; for (const m of ms) { const k = P.length / 3; for (const x of m.A.POSITION.d) P.push(x); for (const i of m.I) I.push(i + k); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return new MeshBVH(g); };
/** Cuánto cielo ve cada punto, de 0 a 1; y cuánta carne hay detrás: las orejas y los dedos dejan pasar luz. */
function mirar(m, tapan, solo, dir = TODAS) {
  const P = m.A.POSITION.d, N = m.A.NORMAL.d, n = P.length / 3, cielo = new Float32Array(n), fino = new Float32Array(n), ray = new THREE.Ray(), v = new THREE.Vector3(), k = new THREE.Vector3(), aire = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    v.fromArray(P, i * 3); k.fromArray(N, i * 3).normalize(); ray.origin.copy(v).addScaledVector(k, 0.0025); let s = 0, t = 0, libres = 0;
    for (const d of dir) { const c = d.dot(k); if (c <= 0.02) continue; ray.direction.copy(d); const h = tapan.raycastFirst(ray, THREE.DoubleSide), a = h ? Math.min(1, h.distance / 0.55) ** 2 : 1; s += c * a; t += c; if (!h) libres++; } cielo[i] = s / t; aire[i] = libres;
    if (solo) { ray.origin.copy(v).addScaledVector(k, -0.001); ray.direction.copy(k).negate(); const h = solo.raycastFirst(ray, THREE.DoubleSide); fino[i] = h ? Math.exp(-h.distance / 0.011) : 0; }
  }
  return { cielo, fino, aire };
}
const doc = new Document(), buf = doc.createBuffer(), escena = doc.createScene(); doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
const TIPO = { 1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4' }, comprimir = { POSITION: ['i16', 1 / 32767], NORMAL: ['i8', 1 / 127], _NORMAL: ['i8', 1 / 127], TEXCOORD_0: ['u16', 1 / 65535], COLOR_0: ['u8', 1 / 255], WEIGHTS_0: ['u8', 1 / 255], JOINTS_0: ['u8', 0], _GUIAS: ['u8', 0], _LUGAR: ['i16', 1 / 16384], _RESTO: ['i16', 1 / 65536], _SUELTO: ['f32', 0] };
const CLASE = { i16: Int16Array, i8: Int8Array, u16: Uint16Array, u8: Uint8Array, f32: Float32Array };
function poner(nombre, m) {
  // Primero el orden que más le conviene a la placa de video y después los puntos en ese orden.
  const [orden, cuantos] = nombre.endsWith('guias') ? [null, 0] : MeshoptEncoder.reorderMesh(m.I, true, true); if (orden) { const A = {}; for (const [k, a] of Object.entries(m.A)) { A[k] = { n: a.n, d: new Float32Array(cuantos * a.n) }; orden.forEach((a2, viejo) => { if (a2 < cuantos) for (let j = 0; j < a.n; j++) A[k].d[a2 * a.n + j] = a.d[viejo * a.n + j]; }); } m = { I: m.I, A }; }
  const p = doc.createPrimitive(), nodo = doc.createNode(nombre); if (orden) p.setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint16Array.from(m.I)).setBuffer(buf)); else p.setMode(0);
  for (const [k, a] of Object.entries(m.A)) {
    let [t, e] = comprimir[k], d = a.d, n = a.n; if (nombre.endsWith('guias')) { t = 'f32'; e = 0; }
    // Las posiciones caben en 2,1 metros; el tamaño de verdad queda anotado en el nodo.
    if (k === 'POSITION' && t === 'i16') { d = d.map((x) => x / 2.1); nodo.setScale([2.1, 2.1, 2.1]); } if (k === 'WEIGHTS_0') { d = d.slice(); for (let i = 0; i < d.length; i += 4) { const q = [0, 1, 2, 3].map((j) => Math.round(d[i + j] * 255)); q[0] += 255 - q[0] - q[1] - q[2] - q[3]; for (let j = 0; j < 4; j++) d[i + j] = q[j] / 255; } }
    // La placa de video lee de a cuatro bytes: lo que mide otra cosa se completa.
    const lleno = (t === 'i16' || t === 'u16') && n === 3 ? 4 : (t === 'i8' || t === 'u8') && n < 4 ? 4 : n; if (k.startsWith('_') && lleno !== n) { const x = new Float32Array((d.length / n) * lleno); for (let i = 0; i < d.length / n; i++) for (let j = 0; j < n; j++) x[i * lleno + j] = d[i * n + j]; d = x; n = lleno; }
    const C = CLASE[t], s = C.from(d, (x) => (e ? Math.max(t[0] === 'i' ? -1e9 : 0, Math.round(x / e)) : x)); if (e && t !== 'f32') for (const x of s) if (!Number.isFinite(x)) throw Error(k); p.setAttribute(k, doc.createAccessor().setType(TIPO[n]).setArray(s).setNormalized(!!e && ['POSITION', 'NORMAL', '_NORMAL', 'TEXCOORD_0', 'COLOR_0', 'WEIGHTS_0'].includes(k)).setBuffer(buf));
  }
  escena.addChild(nodo.setMesh(doc.createMesh(nombre).addPrimitive(p))); console.log(nombre, m.A.POSITION.d.length / 3, 'puntos', m.I.length / 3, 'triángulos');
}
for (const q of ['hombre', 'mujer']) {
  const M = await leer(q), solo = arbol([M.piel]), todo = arbol([M.piel, M.ropa, M.pelo]), alto = Math.max(...M.piel.A.POSITION.d.filter((_, i) => i % 3 === 1));
  // Lo que no se ve desde afuera (la boca por dentro, detrás de los ojos) no hace falta.
  const v0 = mirar(M.piel, solo, null, direcciones(70)), I = []; for (let i = 0; i < M.piel.I.length; i += 3) { const t = M.piel.I.subarray(i, i + 3); if (v0.aire[t[0]] + v0.aire[t[1]] + v0.aire[t[2]] > 0) I.push(...t); } M.piel = compactar({ I: Uint32Array.from(I), A: M.piel.A });
  M.piel = achicar(M.piel, META.piel, (x, y, z) => { const cara = y > alto - 0.27 && z > 0.03, pie = y < 0.09, mano = Math.abs(x) > 0.43 && y < alto - 0.55; return cara ? 2.6 : mano ? 1.5 : pie ? 1.35 : y > alto - 0.27 ? 0.8 : 1; }); M.ropa = achicar(M.ropa, META.ropa, () => 1);
  { const { cielo, fino } = mirar(M.piel, todo, solo), c = M.piel.A.COLOR_0.d; for (let i = 0; i < cielo.length; i++) { c[i * 4] = cielo[i]; c[i * 4 + 1] = fino[i]; } } // el azul, cuánto se ensucia, ya viene puesto
  { const { cielo } = mirar(M.ropa, todo, null), c = M.ropa.A.COLOR_0.d; for (let i = 0; i < cielo.length; i++) c[i * 4] = cielo[i]; }
  { const { cielo } = mirar(M.pelo, todo, null), n = cielo.length, c = new Float32Array(n * 4); for (let i = 0; i < n; i++) c.set([cielo[i], 0, 0, 1], i * 4); M.pelo.A.COLOR_0 = { d: c, n: 4 }; }
  for (const k of ['piel', 'ropa', 'pelo', 'guias']) poner(`${q}_${k}`, M[k]);
}
await io.write(salida, doc);
