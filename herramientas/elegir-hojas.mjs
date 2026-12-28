// Arma src/recursos/hojas-fondo.json: qué hojas de cada árbol se dibujan en la vista de lejos.
// Mira cada árbol desde todos los lados, con la inclinación de la cámara, y saca de a poco las que menos se ven.
// Uso: node herramientas/elegir-hojas.mjs BASE transparencia.raw src/recursos/modelos.glb salida.json [parte que queda] [cuánto se agrandan] [especie]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const [, , base, alfa, modelos, salida, queda = '0.5', agranda = '1.08', solo = ''] = process.argv;
const req = createRequire(path.join(base, 'x.js')), imp = (n) => import(req.resolve(n));
const { NodeIO } = await imp('@gltf-transform/core'), { KHRONOS_EXTENSIONS, EXTMeshoptCompression } = await imp('@gltf-transform/extensions'), { MeshoptDecoder } = await imp('meshoptimizer');
await MeshoptDecoder.ready;
const doc = await new NodeIO().registerExtensions([...KHRONOS_EXTENSIONS, EXTMeshoptCompression]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(modelos);

const INCLINACION = 0.72, LADOS = 24, PIXEL = 0.065, CAIDAS = [0.12, 0.28], PASOS = 6;
// La transparencia de las hojas, cada vez más chica, como la ve la tarjeta gráfica de lejos.
const T = 1024, niveles = [Float32Array.from(fs.readFileSync(alfa), (x) => x / 255)];
for (let n = T; n > 8; n >>= 1) {
  const a = niveles[niveles.length - 1], h = n >> 1, b = new Float32Array(h * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) b[y * h + x] = (a[2 * y * n + 2 * x] + a[2 * y * n + 2 * x + 1] + a[(2 * y + 1) * n + 2 * x] + a[(2 * y + 1) * n + 2 * x + 1]) / 4;
  niveles.push(b);
}
const resultado = { agranda: Number(agranda), arboles: {} };
for (const nodo of doc.getRoot().listNodes()) {
  const nombre = nodo.getName(); if (!nombre.endsWith('_hojas_lejos') || !nombre.startsWith(solo)) continue;
  const p = nodo.getMesh().listPrimitives()[0], M = nodo.getWorldMatrix(), P = p.getAttribute('POSITION'), UV = p.getAttribute('TEXCOORD_0'), C = p.getAttribute('COLOR_0'), I = p.getIndices().getArray(), n = P.getCount();
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), g = new Float32Array(n), e = [];
  for (let i = 0; i < n; i++) {
    P.getElement(i, e); for (let j = 0; j < 3; j++) pos[i * 3 + j] = M[j] * e[0] + M[4 + j] * e[1] + M[8 + j] * e[2] + M[12 + j];
    UV.getElement(i, e); uv[i * 2] = e[0]; uv[i * 2 + 1] = e[1]; C.getElement(i, e); g[i] = e[1];
  }
  // Cada hoja tiene sus cuatro vértices propios; se numeran según aparecen (igual que en src/vista/plantas.ts).
  const cara = new Int32Array(n).fill(-1); let caras = 0;
  for (let t = 0; t < I.length; t += 3) { const k = [I[t], I[t + 1], I[t + 2]], f = k.map((i) => cara[i]).find((x) => x >= 0) ?? caras++; for (const i of k) cara[i] = f; }
  const R = Math.ceil(15 / PIXEL), z = CAIDAS.map(() => new Float32Array(R * R)), id = CAIDAS.map(() => new Int32Array(R * R));
  // Las que quedan se agrandan un poco desde su centro, para tapar los huecos.
  const chica = pos.slice(), centro = new Float32Array(caras * 3); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) centro[cara[i] * 3 + j] += pos[i * 3 + j] / 4;
  const agrandar = (k) => { for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) pos[i * 3 + j] = centro[cara[i] * 3 + j] + (chica[i * 3 + j] - centro[cara[i] * 3 + j]) * k; };
  /** Cuántos píxeles se ven de cada hoja, sumando todos los lados, y cuántos cubre el árbol. */
  const mirar = (activa) => {
    const veces = new Float64Array(caras); let cubre = 0;
    const X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), se = Math.sin(INCLINACION), ce = Math.cos(INCLINACION);
    for (let d = 0; d < LADOS; d++) {
      const az = (d / LADOS) * 2 * Math.PI, sa = Math.sin(az), ca = Math.cos(az);
      z.forEach((a) => a.fill(-1e9)); id.forEach((a) => a.fill(-1));
      for (let i = 0; i < n; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], w = pos[i * 3 + 2]; X[i] = (x * ca - w * sa) / PIXEL + R / 2; Y[i] = (-(x * sa + w * ca) * se + y * ce) / PIXEL + R * 0.35; Z[i] = (x * sa + w * ca) * ce + y * se; }
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t], b = I[t + 1], c = I[t + 2], f = cara[a]; if (!activa[f]) continue;
        const det = (X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a]); if (Math.abs(det) < 1e-6) continue;
        const dx = (k) => ((uv[b * 2 + k] - uv[a * 2 + k]) * (Y[c] - Y[a]) - (uv[c * 2 + k] - uv[a * 2 + k]) * (Y[b] - Y[a])) / det * T, dy = (k) => ((uv[c * 2 + k] - uv[a * 2 + k]) * (X[b] - X[a]) - (uv[b * 2 + k] - uv[a * 2 + k]) * (X[c] - X[a])) / det * T;
        const lod = Math.max(0, 0.5 * Math.log2(Math.max(dx(0) ** 2 + dx(1) ** 2, dy(0) ** 2 + dy(1) ** 2))), nv = Math.min(niveles.length - 1, Math.round(lod)), tx = niveles[nv], tn = T >> nv, sube = 1 + lod * 0.28;
        const x0 = Math.max(0, Math.floor(Math.min(X[a], X[b], X[c]))), x1 = Math.min(R - 1, Math.ceil(Math.max(X[a], X[b], X[c]))), y0 = Math.max(0, Math.floor(Math.min(Y[a], Y[b], Y[c]))), y1 = Math.min(R - 1, Math.ceil(Math.max(Y[a], Y[b], Y[c])));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const w1 = ((x + 0.5 - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (y + 0.5 - Y[a])) / det, w2 = ((X[b] - X[a]) * (y + 0.5 - Y[a]) - (x + 0.5 - X[a]) * (Y[b] - Y[a])) / det, w0 = 1 - w1 - w2;
          if (w1 < 0 || w2 < 0 || w0 < 0) continue;
          const k = y * R + x, prof = w0 * Z[a] + w1 * Z[b] + w2 * Z[c]; if (z.every((q) => prof <= q[k])) continue;
          const u = Math.min(tn - 1, Math.floor((w0 * uv[a * 2] + w1 * uv[b * 2] + w2 * uv[c * 2]) * tn)), v = Math.min(tn - 1, Math.floor((w0 * uv[a * 2 + 1] + w1 * uv[b * 2 + 1] + w2 * uv[c * 2 + 1]) * tn));
          if (tx[v * tn + u] * sube < 0.42) continue;
          for (let q = 0; q < CAIDAS.length; q++) if (g[a] >= CAIDAS[q] * 1.02 && prof > z[q][k]) { z[q][k] = prof; id[q][k] = f; }
        }
      }
      for (const a of id) for (let k = 0; k < a.length; k++) if (a[k] >= 0) { veces[a[k]]++; cubre++; }
    }
    return { veces, cubre };
  };
  const activa = new Uint8Array(caras).fill(1), meta = Math.round(caras * Number(queda)); let vivas = caras; const entero = mirar(activa).cubre; agrandar(Number(agranda));
  for (let paso = 1; paso <= PASOS; paso++) {
    const { veces } = mirar(activa), sacar = vivas - Math.round(caras + ((meta - caras) * paso) / PASOS);
    [...veces.keys()].filter((f) => activa[f]).sort((a, b) => veces[a] - veces[b]).slice(0, sacar).forEach((f) => { activa[f] = 0; vivas--; });
  }
  const bits = new Uint8Array(Math.ceil(caras / 8)); activa.forEach((x, f) => { if (x) bits[f >> 3] |= 1 << (f & 7); });
  resultado.arboles[nombre.replace('_hojas_lejos', '')] = { hojas: caras, quedan: Buffer.from(bits).toString('base64') };
  console.log(nombre.padEnd(22), `${caras} → ${vivas} hojas, cubre ${((100 * mirar(activa).cubre) / entero).toFixed(1)}% de lo que cubría`);
}
fs.writeFileSync(salida, JSON.stringify(resultado, null, 1) + '\n');
