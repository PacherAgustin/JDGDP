import * as THREE from 'three';

/**
 * Para modelar cuerpos como si fueran de arcilla: se juntan partes simples que se funden unas con otras, y de ahí sale una sola superficie, sin uniones a la vista.
 * Cada parte sabe a qué distancia está un punto (negativo, adentro) y de qué huesos cuelga. Una prenda es la misma arcilla un poco más gorda, recortada: por eso nunca se atraviesa con la piel.
 */
export type V3 = THREE.Vector3; export type Pesos = Record<string, number>;
export interface Parte { d(x: number, y: number, z: number): number; w: (p: V3) => Pesos; /** En cuántos metros se funde con las demás. */ k: number; /** Una bola que la contiene entera, para no hacer cuentas de más. */ c: V3; r: number }
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Un huevo. "ejes": hacia dónde van sus tres radios. */
export function huevo(c: V3, r: V3, w: Parte['w'], k: number, ejes = new THREE.Quaternion()): Parte {
  const m = new THREE.Matrix4().makeRotationFromQuaternion(ejes).elements;
  return { c, r: Math.max(r.x, r.y, r.z), w, k, d: (x, y, z) => { x -= c.x; y -= c.y; z -= c.z; const a = (x * m[0] + y * m[1] + z * m[2]) / r.x, b = (x * m[4] + y * m[5] + z * m[6]) / r.y, e = (x * m[8] + y * m[9] + z * m[10]) / r.z, q = Math.sqrt(a * a + b * b + e * e); return q < 1e-4 ? -Math.min(r.x, r.y, r.z) : Math.sqrt(x * x + y * y + z * z) * (1 - 1 / q); } };
}
/** Un tramo redondo que pasa por esos puntos, con ese grosor en cada uno. */
export function tramo(por: V3[], gordo: number[], w: Parte['w'], k: number): Parte {
  // Entre un punto y otro el grosor cambia en curva, para que la luz no marque anillos.
  const l: V3[] = [], r: number[] = [], n = por.length; if (n < 3) { l.push(...por); r.push(...gordo); } else { const at = (i: number) => Math.min(n - 1, Math.max(0, i)), curva = (a: number, b: number, c: number, d: number, f: number) => b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); for (let i = 0; i + 1 < n; i++) for (let j = 0; j < 3 + (i === n - 2 ? 1 : 0); j++) { const f = j / 3, [a, b, c, d] = [at(i - 1), i, i + 1, at(i + 2)]; l.push(v3(...(['x', 'y', 'z'] as const).map((x) => curva(por[a][x], por[b][x], por[c][x], por[d][x], f)))); r.push(curva(gordo[a], gordo[b], gordo[c], gordo[d], f)); } }
  const caja = new THREE.Box3().setFromPoints(l), c = caja.getCenter(v3());
  const Q = new Float64Array((l.length - 1) * 9); for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1]; Q.set([a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z, 1 / a.distanceToSquared(b), r[i], r[i + 1] - r[i]], i * 9); }
  return { c, r: Math.max(...l.map((p) => p.distanceTo(c))) + Math.max(...r), w, k, d: (x, y, z) => { let m = 1e9; for (let i = 0; i < Q.length; i += 9) { const ax = x - Q[i], ay = y - Q[i + 1], az = z - Q[i + 2], dx = Q[i + 3], dy = Q[i + 4], dz = Q[i + 5]; let t = (ax * dx + ay * dy + az * dz) * Q[i + 6]; if (t < 0) t = 0; else if (t > 1) t = 1; const ex = ax - dx * t, ey = ay - dy * t, ez = az - dz * t, d = Math.sqrt(ex * ex + ey * ey + ez * ez) - Q[i + 7] - Q[i + 8] * t; if (d < m) m = d; } return m; } };
}
/** Un cuerpo hecho de cortes a lo largo de "eje": en cada altura, medio ancho y cuánto sobresale para un lado y para el otro. */
export function perfil(o: V3, eje: V3, ancho: V3, alto: V3, cortes: [en: number, ancho: number, arriba: number, abajo: number][], w: Parte['w'], k: number, cuadrado = 2.3): Parte {
  const n = cortes.length, largo = cortes[n - 1][0] - cortes[0][0], c = o.clone().addScaledVector(eje, cortes[0][0] + largo / 2), q = [0, 0, 0];
  return { c, r: largo / 2 + Math.max(...cortes.map((x) => Math.max(x[1], x[2], x[3]))), w, k, d: (x, y, z) => {
    x -= o.x; y -= o.y; z -= o.z; const t = x * eje.x + y * eje.y + z * eje.z, a = Math.abs(x * ancho.x + y * ancho.y + z * ancho.z), b = x * alto.x + y * alto.y + z * alto.z, u = Math.min(cortes[n - 1][0], Math.max(cortes[0][0], t)); let i = 0; while (i < n - 2 && u > cortes[i + 1][0]) i++;
    const p1 = cortes[i], p2 = cortes[i + 1], p0 = cortes[i - 1] ?? p1, p3 = cortes[i + 2] ?? p2, f = (u - p1[0]) / (p2[0] - p1[0]), f2 = f * f, f3 = f2 * f; for (let j = 0; j < 3; j++) { const A = p1[j + 1], B = p2[j + 1], ma = ((B - p0[j + 1]) / (p2[0] - p0[0])) * (p2[0] - p1[0]), mb = ((p3[j + 1] - A) / (p3[0] - p1[0])) * (p2[0] - p1[0]); q[j] = (2 * f3 - 3 * f2 + 1) * A + (f3 - 2 * f2 + f) * ma + (-2 * f3 + 3 * f2) * B + (f3 - f2) * mb; }
    const rb = b > 0 ? q[1] : q[2], e = ((a / q[0]) ** cuadrado + (Math.abs(b) / rb) ** cuadrado) ** (1 / cuadrado), d = e < 1e-3 ? -Math.min(q[0], rb) : Math.sqrt(a * a + b * b) * (1 - 1 / e), fuera = Math.abs(t - u); return fuera > 0 ? Math.hypot(fuera, Math.max(0, d)) : d;
  } };
}

export type Campo = (x: number, y: number, z: number) => number;
/** Junta dos distancias fundiéndolas en "k" metros. */
export const funde = (a: number, b: number, k: number) => { if (k <= 0) return Math.min(a, b); const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** Lo que está en las dos a la vez, con el canto redondeado. */
export const corta = (a: number, b: number, k = 0.006) => -funde(-a, -b, k);
export const campo = (l: Parte[]): Campo => (x, y, z) => { let d = 1e3; for (const p of l) { const a = x - p.c.x, b = y - p.c.y, c = z - p.c.z, e = d + p.k + p.r; if (e < 0 || a * a + b * b + c * c > e * e) continue; d = funde(d, p.d(x, y, z), p.k); } return d; };
/** De qué huesos cuelga un punto: de cada parte según qué tan cerca está. */
export function pesos(l: Parte[], p: V3, s: number): Pesos { const d = l.map((a) => { const q = p.distanceTo(a.c) - a.r; return q > 0.06 ? 1 + q : a.d(p.x, p.y, p.z); }), m = Math.min(...d), r: Pesos = {}; let t = 0; l.forEach((a, i) => { const k = Math.exp(-(d[i] - m) / s); if (k < 0.01) return; t += k; const w = a.w(p); for (const h in w) r[h] = (r[h] ?? 0) + w[h] * k; }); for (const h in r) r[h] /= t; return r; }

export interface Talla { P: number[]; N: number[]; I: number[] }
/** Saca la superficie de un campo, en cuadraditos de "h" metros. "donde": qué parte interesa; el resto queda sin hacer. */
export function tallar(f: Campo, caja: THREE.Box3, h: number, donde: (x: number, y: number, z: number) => boolean = () => true, alisa = 1): Talla {
  const B = 4, o = caja.min, n = caja.getSize(v3()).divideScalar(h * B).ceil().multiplyScalar(B).addScalar(1), X = n.x, Y = n.y, Z = n.z, D = new Float32Array(X * Y * Z).fill(1), en = (i: number, j: number, k: number) => (k * Y + j) * X + i, ya = new Uint8Array(X * Y * Z);
  // De a bloques: los que están lejos de la superficie no se miran por adentro.
  const m = (B * h) / 2; for (let k = 0; k + 1 < Z; k += B) for (let j = 0; j + 1 < Y; j += B) for (let i = 0; i + 1 < X; i += B) {
    const c = f(o.x + i * h + m, o.y + j * h + m, o.z + k * h + m), lejos = Math.abs(c) > m * 2.6; for (let c2 = k; c2 <= k + B; c2++) for (let b = j; b <= j + B; b++) for (let a = i; a <= i + B; a++) { const q = en(a, b, c2); if (ya[q]) continue; if (lejos) D[q] = c; else { D[q] = f(o.x + a * h, o.y + b * h, o.z + c2 * h); ya[q] = 1; } } }
  const P: number[] = [], N: number[] = [], I: number[] = [], V = new Int32Array(X * Y * Z).fill(-1), g = v3(), eps = Math.min(0.002, h * 0.35);
  /** Hacia dónde crece la distancia, mirando en cuatro puntas alrededor. */
  const sube = (x: number, y: number, z: number) => { const a = f(x + eps, y - eps, z - eps), b = f(x - eps, y - eps, z + eps), c = f(x - eps, y + eps, z - eps), d = f(x + eps, y + eps, z + eps); return g.set(a - b - c + d, -a - b + c + d, -a + b - c + d); };
  for (let k = 0; k + 1 < Z; k++) for (let j = 0; j + 1 < Y; j++) for (let i = 0; i + 1 < X; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0; const q0 = en(i, j, k), s0 = D[q0] < 0; let igual = true; for (let a = 1; a < 8 && igual; a++) if (D[en(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))] < 0 !== s0) igual = false; if (igual || !donde(o.x + (i + 0.5) * h, o.y + (j + 0.5) * h, o.z + (k + 0.5) * h)) continue;
    for (let a = 0; a < 8; a++) for (const e of [1, 2, 4]) { if (a & e) continue; const b = a | e, da = D[en(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))], db = D[en(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))]; if (da < 0 === db < 0) continue; const t = da / (da - db); sx += (a & 1) + (e === 1 ? t : 0); sy += ((a >> 1) & 1) + (e === 2 ? t : 0); sz += (a >> 2) + (e === 4 ? t : 0); c++; }
    let x = o.x + (i + sx / c) * h, y = o.y + (j + sy / c) * h, z = o.z + (k + sz / c) * h; for (let v = 0; v < 2; v++) { const d = f(x, y, z), l = sube(x, y, z).length() / (4 * eps); if (l < 0.2) break; const t = Math.max(-h * 0.45, Math.min(h * 0.45, d / l)); g.normalize(); x -= g.x * t; y -= g.y * t; z -= g.z * t; }
    V[q0] = P.length / 3; P.push(x, y, z); N.push(g.x, g.y, g.z);
  }
  const cara = (a: number, b: number, c: number, d: number, vuelta: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (vuelta) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d); };
  for (let k = 1; k + 1 < Z; k++) for (let j = 1; j + 1 < Y; j++) for (let i = 1; i + 1 < X; i++) { const s = D[en(i, j, k)] < 0;
    if (s !== D[en(i + 1, j, k)] < 0) cara(V[en(i, j - 1, k - 1)], V[en(i, j, k - 1)], V[en(i, j, k)], V[en(i, j - 1, k)], !s); if (s !== D[en(i, j + 1, k)] < 0) cara(V[en(i - 1, j, k - 1)], V[en(i - 1, j, k)], V[en(i, j, k)], V[en(i, j, k - 1)], !s); if (s !== D[en(i, j, k + 1)] < 0) cara(V[en(i - 1, j - 1, k)], V[en(i, j - 1, k)], V[en(i, j, k)], V[en(i - 1, j, k)], !s); }
  // La luz pasa de un triángulo a otro sin saltos: cada punto promedia hacia dónde mira con sus vecinos.
  for (let v = 0; v < alisa; v++) { const M = N.slice(); for (let i = 0; i < I.length; i += 3) for (let a = 0; a < 3; a++) { const p = I[i + a] * 3; for (const b of [I[i + ((a + 1) % 3)] * 3, I[i + ((a + 2) % 3)] * 3]) for (let c = 0; c < 3; c++) M[p + c] += N[b + c] * 0.25; } for (let i = 0; i < N.length; i += 3) { const l = Math.sqrt(M[i] ** 2 + M[i + 1] ** 2 + M[i + 2] ** 2) || 1; N[i] = M[i] / l; N[i + 1] = M[i + 1] / l; N[i + 2] = M[i + 2] / l; } }
  return { P, N, I };
}
/** La misma forma, dada vuelta como en un espejo: la mano y el pie del otro lado. */
export function espejo(t: Talla): Talla { const da = (l: number[]) => l.map((x, i) => (i % 3 ? x : -x)), I = t.I.slice(); for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; return { P: da(t.P), N: da(t.N), I }; }
