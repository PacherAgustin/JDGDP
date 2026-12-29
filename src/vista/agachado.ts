import * as THREE from 'three';
import { type Esqueleto, LADOS, manoNueva, mezclarMano, type Postura } from './cuerpo';
import type { Pasos } from './pasos';
import { suave } from './posturas';

const L = THREE.MathUtils.lerp, M = manoNueva(), v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Cómo está agachado. */
export interface Bajo { /** De 0, parado, a 1. */ k: number; /** Cuánto se quedó quieto: ahí se sienta más sobre los talones. */ quieto: number; reloj: number; /** Lleva algo en la mano derecha. */ lleva: boolean; /** Sin aire, de 0 a 1. */ agitado: number; pulmon: number; dt: number; /** Cuánto corrió cada mano para que no toque las piernas: cambia de a poco. */ aparta: number[] }
const A = v3(), B = v3(), C = v3(), D = v3(), HUECO = v3();
/** Si la mano queda metida en un muslo o en una canilla, la corre para afuera y para adelante lo justo. */
function despegar(p: Postura, K: Esqueleto, i: 0 | 1, k: number, b: Bajo) {
  const m = p.manos[i], l = LADOS[i], x = m.p.x, y = m.p.y, z = m.p.z, q = b.aparta, va = Math.min(1, b.dt * 22); for (let vez = 0; vez < 2; vez++) for (const j of [0, 1] as const) { K.rodilla(p, j, A); for (const punta of [B.copy(K.en('pelvis', K.punto('cadera', j))), p.pies[j].p]) { K.dentro(m, i, HUECO); C.copy(punta).sub(A); const t = THREE.MathUtils.clamp(D.copy(HUECO).sub(A).dot(C) / C.lengthSq(), 0, 1); D.copy(HUECO).sub(A).addScaledVector(C, -t); D.x += l * 0.02; D.z += 0.015; const d = D.length(), falta = 0.098 - d; if (falta > 0) m.p.addScaledVector(D.divideScalar(Math.max(d, 0.01)), falta * k); } }
  [m.p.x - x, m.p.y - y, m.p.z - z].forEach((d, n) => { q[i * 3 + n] += (d - q[i * 3 + n]) * va; }); m.p.set(x + q[i * 3], y + q[i * 3 + 1], z + q[i * 3 + 2]);
}
/**
 * Anda agachado. Los pies siguen pisando donde dice `pasos.ts`; acá baja la cadera, se inclina el tronco para que el peso quede sobre los pies, y la cabeza se levanta para mirar adelante.
 * Caminando lleva los brazos adelante, listos; cuanto más corre, más se tumba y más bombea. Quieto baja más, abre las rodillas y apoya los antebrazos en los muslos.
 */
export function agazapar(p: Postura, K: Esqueleto, s: Pasos, b: Bajo) {
  const { k } = b; if (k <= 0.001) return; const e = K.alto / 0.8, q = b.quieto, corre = suave(s.rapidez, 1.3, 3.2), va = Math.max(0, s.frente), aire = Math.sin(b.pulmon), w0 = s.tijera * (0.35 + 0.65 * Math.abs(s.frente));
  p.cadera.y -= (L(L(0.24, 0.15, corre), 0.43, q) + 0.008 * aire * (1 + b.agitado) * q) * e * k; p.cadera.z -= L(L(0.1, 0.07, corre), 0.15, q) * e * k;
  const giro = L(L(0.34, 0.5, corre) * L(0.6, 1, va), 0.42, q), espalda = L(L(0.36, 0.4, corre), 0.4, q); p.giro.x = L(p.giro.x, giro, k); p.espalda.x = L(p.espalda.x, espalda + 0.03 * aire * b.agitado, k); p.giro.y *= 1 - 0.3 * k; p.espalda.y *= 1 - 0.3 * k;
  p.giro.z += s.peso * s.anda * 0.05 * k * (1 - corre); p.cabeza.x = L(p.cabeza.x, -(giro + espalda) * 0.86, k); K.tronco(p);
  LADOS.forEach((l, n) => {
    const i = n as 0 | 1, w = l * w0, lleva = b.lleva && !i; p.pies[i].rodilla.x += l * L(0.16, 0.42, q) * k;
    // En marcha: codos doblados y manos adelante de las rodillas; corriendo, bombean cerca del cuerpo.
    K.colgar({ ...p, manos: [M, M] } as unknown as Postura, i, L(0.36, 0.3, corre) + w * L(0.34, 0.66, corre), L(0.2, 0.16, corre), L(0.95, 1.6, corre) + 0.25 * w, 0.15, 0.2 + 0.15 * corre); M.cierra = lleva ? 0.95 : L(0.4, 0.75, corre); mezclarMano(p.manos[i], M, k);
    // Quieto: el antebrazo descansa en el muslo y la mano cuelga adelante de la rodilla.
    if (q > 0.01) { const r = K.rodilla(p, i); K.agarrar(M, i, v3(r.x - l * 0.035, r.y + 0.015, r.z + 0.085), v3(-l * 0.5, -0.7, 0.5), v3(-l * 0.4, 0.35, 0.8), lleva ? 0.95 : 0.35); M.codo.set(l * 0.75, -0.35, -0.6); mezclarMano(p.manos[i], M, suave(q) * k); }
    despegar(p, K, i, k * (1 - q), b);
  });
}
