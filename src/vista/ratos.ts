import * as THREE from 'three';
import { type Esqueleto, LADOS, type Mano, manoNueva, mezclar, mezclarMano, Postura } from './cuerpo';
import { enRodilla } from './gestos';
import { enLaPanza, suave } from './posturas';

/**
 * Lo que hace el cuerpo mientras no hace nada: rascarse, estirarse, cambiar de pierna, apoyarse en las manos, ponerse los brazos de almohada.
 * Son nada más que dibujo, salen al azar y se cortan enseguida si se ordena algo. Cada uno dice estando cómo puede salir y qué manos usa.
 * Para sumar uno, alcanza con agregarlo a la lista: "hace" recibe la postura en que ya está y la cambia; entrar y salir de a poco lo hace `Ratos`.
 */
type V3 = THREE.Vector3; export type Lado = 0 | 1; export type Como = 'parado' | 'piso' | 'asiento' | 'echado';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), L = THREE.MathUtils.lerp, M = manoNueva(), A = v3(), QP = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ');
/** Pone la mano en un punto con la palma hacia un lado. */
export function palma(K: Esqueleto, m: Mano, i: Lado, punto: V3, dedos: V3, haciaDonde: V3, cierra: number): Mano { const p = v3().crossVectors(haciaDonde, dedos); if (!i) p.negate(); return K.agarrar(m, i, punto, dedos, p, cierra); }
/** Si un punto queda más lejos de lo que da el brazo, lo acerca al hombro. */
export function alAlcance(K: Esqueleto, i: Lado, m: Mano) { const H = K.hombro(i, A), d = m.p.distanceTo(H), tope = K.alcance * 0.97; if (d > tope) m.p.lerp(H, 1 - tope / d); return m; }
/** Una mano apoyada en el pelo: "f" es por dónde de la cabeza, desde la frente (0) por arriba hasta la nuca (1) y siguiendo el pelo hacia abajo (2). */
export function enElPelo(K: Esqueleto, m: Mano, i: Lado, f: number, afuera: number, cierra: number): Mano {
  const l = LADOS[i], o = K.punto('ojo'), g = L(0.55, 3.45, Math.min(1, f)), b = Math.max(0, f - 1), n = v3(0, Math.sin(g), Math.cos(g)), c = v3(l * afuera, o.y + 0.03 + 0.138 * n.y, o.z - 0.085 + 0.142 * n.z), d = v3(-l * 0.35, Math.cos(g), -Math.sin(g)); if (b) { c.y -= 0.27 * b; c.z -= 0.05 * b; n.set(0, 0.1, -1); d.set(-l * 0.9, -0.45, 0); }
  // Hasta la nuca va con la cabeza; más abajo, con la espalda.
  const h = b > 0 ? 'cuello' : 'cabeza', q = K.nudos[h].q; palma(K, m, i, K.en(h, c), d.applyQuaternion(q), n.negate().applyQuaternion(q), cierra); m.codo.set(l * 0.9, L(0.1, 0.75, Math.min(1, f)), 0.35); return m;
}

export interface Ahora { /** Segundos desde que empezó, y cuántos dura. */ t: number; dura: number; /** Con qué lado lo hace, y un número al azar de 0 a 1 que no cambia mientras dura. */ lado: Lado; az: number; /** Tiene algo en la mano derecha. */ lleva: boolean; /** A qué altura está el suelo en un punto visto desde el cuerpo. */ piso: (x: number, z: number) => number }
interface Rato { clave: string; como: Como[]; dura: [number, number]; /** Segundos que tarda en llegar y en volver. */ pasa: number; /** Qué manos usa: ninguna, una cualquiera o las dos. */ manos: 0 | 1 | 2; /** Cuánto se abren las manos en el camino, para no atravesar el cuerpo. */ abre?: number; hace: (p: Postura, K: Esqueleto, x: Ahora) => void }

const pon = (p: Postura, K: Esqueleto, i: Lado) => { mezclarMano(p.manos[i], alAlcance(K, i, M), 1); };
/** Un vaivén corto que va y viene por tandas: así se rasca alguien, no de corrido. */
const rasca = (t: number, v = 21) => Math.sin(t * v) * (0.35 + 0.65 * suave(Math.sin(t * 2.6), -0.1, 0.5));
/** Mira para un lado, se queda, y para el otro. */
const recorre = (x: Ahora) => { const u = x.t / x.dura, s = x.lado ? 1 : -1; return s * (suave(u, 0.03, 0.2) - 2 * suave(u, 0.42, 0.62) + suave(u, 0.84, 1)); };
/** Una mano apoyada en el piso, atrás y al costado. */
const atras = (p: Postura, K: Esqueleto, x: Ahora, i: Lado, z = -0.31, abre = 0.28) => { const l = LADOS[i], e = K.alto / 0.8, a = l * abre * e, b = p.cadera.z + z * e; palma(K, M, i, v3(a, x.piso(a, b) + 0.035, b), v3(l * 0.9, 0, -0.45), v3(0, -1, 0), 0.05); M.codo.set(l * 0.5, 0.1, -1); pon(p, K, i); };
/** Una pierna estirada en el piso, y flexionada con la planta apoyada. "cruza": el tobillo arriba del otro. */
const estirada = (p: Postura, K: Esqueleto, x: Ahora, i: Lado, k = 1, cruza = 0) => { const l = LADOS[i], f = p.pies[i], z = p.cadera.z + K.alto * 0.9, a = l * L(0.11, -0.02, cruza); f.p.lerp(A.set(a, x.piso(a, z) + 0.055 + 0.085 * cruza, z - 0.03 * cruza), k); f.rodilla.lerp(A.set(l * L(0.3, 0.1, cruza), 1, 0), k); f.punta *= 1 - k; f.q.slerp(QP.setFromEuler(E.set(-1.2, l * 0.3, 0, 'YXZ')), k); };
const doblada = (p: Postura, K: Esqueleto, x: Ahora, i: Lado, lejos = 0.46, abre = 0.13) => { const l = LADOS[i], f = p.pies[i], z = p.cadera.z + lejos * (K.alto / 0.8), a = l * abre; f.p.set(a, x.piso(a, z) + K.m.pierna.tobillo, z); f.rodilla.set(l * 0.14, 1, 0.35); f.punta = 0; f.q.setFromEuler(E.set(0, l * 0.12, 0, 'YXZ')); };
/** Acostado, las piernas también cambian: una flexionada, las dos, los tobillos cruzados o estiradas. */
const piernas = (p: Postura, K: Esqueleto, x: Ahora) => { const q = Math.floor(x.az * 997) % 5, i = (x.lado ? 1 : 0) as Lado; if (q === 1) doblada(p, K, x, i); else if (q === 2) { doblada(p, K, x, 0, 0.44); doblada(p, K, x, 1, 0.5); } else if (q === 3) estirada(p, K, x, i, 1, 1); };
/** Una mano debajo de la cabeza, con el codo afuera. */
const almohada = (p: Postura, K: Esqueleto, i: Lado, x = 0.035) => { const l = LADOS[i], o = K.punto('ojo'), q = K.nudos.cabeza.q; palma(K, M, i, K.enCabeza(v3(l * x, o.y - 0.015, o.z - 0.262)), v3(-l * 0.95, 0.3, -0.1).applyQuaternion(q), v3(0, 0, 1).applyQuaternion(q), 0.12); M.codo.set(l, 0.12, -0.25); pon(p, K, i); };
/** Sentado, dónde quedan las rodillas, y una mano floja sobre la suya. */
const enLaRodilla = (p: Postura, K: Esqueleto, i: Lado) => { enRodilla(p, K, i, M).p.y += 0.02; pon(p, K, i); };

export const RATOS: Rato[] = [
  // --- Parado, y algunos también sentado ---
  { clave: 'rascarse la cabeza', como: ['parado', 'piso', 'asiento'], dura: [2.2, 3.4], pasa: 0.55, manos: 1, abre: 0.16, hace: (p, K, x) => { const l = LADOS[x.lado]; p.cabeza.z += l * 0.14; p.cabeza.x += 0.1; K.tronco(p); enElPelo(K, M, x.lado, 0.5 + 0.045 * rasca(x.t), 0.075, 0.42 + 0.1 * rasca(x.t)); pon(p, K, x.lado); } },
  { clave: 'frotarse la nuca', como: ['parado', 'piso', 'asiento'], dura: [2.6, 3.8], pasa: 0.6, manos: 1, abre: 0.18, hace: (p, K, x) => { const l = LADOS[x.lado], q = K.nudos.cuello.q; p.cabeza.x += 0.26; p.cabeza.z -= l * 0.08 * Math.sin(x.t * 2.1); K.tronco(p); palma(K, M, x.lado, K.en('cuello', v3(l * (0.03 + 0.022 * Math.sin(x.t * 5)), K.m.puntos.cuello[1] + 0.045, -0.085)), v3(-l, 0.12, -0.1).applyQuaternion(q), v3(0, 0, 1).applyQuaternion(q), 0.25); M.codo.set(l, 0.5, 0.25); pon(p, K, x.lado); } },
  { clave: 'rascarse el brazo', como: ['parado', 'asiento'], dura: [2, 3], pasa: 0.45, manos: 2, hace: (p, K, x) => { const l = LADOS[x.lado], o = (1 - x.lado) as Lado; p.cabeza.y -= l * 0.22; p.cabeza.x += 0.14; p.espalda.y -= l * 0.06; K.tronco(p); const P = K.m.puntos, c = K.hombro(o, v3()).lerp(p.manos[o].p, 0.32).add(v3(0, 0.02 * rasca(x.t), 0.05)); palma(K, M, x.lado, c, v3(-l, 0.15, 0.1), v3(-l * 0.15, 0, -1), 0.4); M.codo.set(l * 0.5, -1, 0.3); pon(p, K, x.lado); void P; } },
  { clave: 'rascarse la panza', como: ['parado', 'echado'], dura: [1.8, 2.8], pasa: 0.45, manos: 1, hace: (p, K, x) => { const l = LADOS[x.lado]; K.tronco(p); palma(K, M, x.lado, enLaPanza(K, l * 0.045, 0.05 + 0.022 * rasca(x.t, 17)), v3(-l, -0.2, 0.15).applyQuaternion(K.nudos.abdomen.q), v3(0, 0, -1).applyQuaternion(K.nudos.abdomen.q), 0.4); M.codo.set(l, -0.25, -0.35); pon(p, K, x.lado); } },
  { clave: 'manos en la cintura', como: ['parado'], dura: [6, 10], pasa: 0.6, manos: 2, abre: 0.14, hace: (p, K, x) => { const s = LADOS[x.lado]; p.cadera.x += s * 0.026; p.giro.z += s * 0.04; p.espalda.z -= s * 0.07; p.espalda.x -= 0.05; p.cabeza.y += 0.32 * recorre(x); K.tronco(p); const P = K.m.puntos; LADOS.forEach((l, n) => { const i = n as Lado, q = K.nudos.pelvis.q; palma(K, M, i, K.en('pelvis', v3(l * (P.cadera[0] + 0.085), P.pelvis[1] + 0.085, 0.03)), v3(-l * 0.35, -0.35, 1).applyQuaternion(q), v3(-l, 0, -0.1).applyQuaternion(q), 0.3); M.codo.set(l, 0.05, -0.75); pon(p, K, i); }); } },
  { clave: 'cruzarse de brazos', como: ['parado'], dura: [7, 11], pasa: 0.7, manos: 2, abre: 0.05, hace: (p, K, x) => { const s = LADOS[x.lado], P = K.m.puntos.hombro; p.cadera.x += s * 0.02; p.giro.z += s * 0.03; p.espalda.z -= s * 0.05; p.cabeza.y += 0.35 * recorre(x); K.tronco(p); LADOS.forEach((l, n) => { const i = n as Lado, arriba = i === x.lado; K.agarrar(M, i, K.enPecho(v3(-l * (Math.abs(P[0]) - 0.035), P[1] - (arriba ? 0.19 : 0.235), P[2] + (arriba ? 0.15 : 0.115))), v3(-l, 0.12, -0.35), v3(0, 1, 0.1), 0.4); M.codo.set(l * 0.7, -1, 0.35); pon(p, K, i); }); } },
  { clave: 'manos atrás', como: ['parado'], dura: [6, 10], pasa: 0.7, manos: 2, abre: 0.2, hace: (p, K, x) => { p.espalda.x -= 0.06; p.cabeza.y += 0.4 * recorre(x); K.tronco(p); const q = K.nudos.pelvis.q; LADOS.forEach((l, n) => { const i = n as Lado; palma(K, M, i, K.en('pelvis', v3(l * 0.02, K.m.puntos.pelvis[1] + 0.06 - 0.03 * i, -0.17 - 0.03 * i)), v3(-l * 0.8, -0.75, 0).applyQuaternion(q), v3(0, 0, i ? 1 : -1).applyQuaternion(q), 0.35); M.codo.set(l, 0, -0.8); pon(p, K, i); }); } },
  { clave: 'estirarse', como: ['parado', 'piso', 'asiento'], dura: [3, 3.8], pasa: 0.95, manos: 2, abre: 0.3, hace: (p, K, x) => { const s = suave(x.t, 0.6, 1.5) * (1 - suave(x.t, x.dura - 1.2, x.dura - 0.4)), w = Math.sin(x.t * 1.9) * 0.09; p.espalda.x -= 0.16 * s; p.giro.x -= 0.04 * s; p.espalda.z += w * s; p.cabeza.x -= 0.22 * s; p.infla += 0.05 * s; K.tronco(p); const q = K.nudos.pecho.q; LADOS.forEach((l, n) => { const i = n as Lado; palma(K, M, i, K.enPecho(v3(l * 0.035, K.m.puntos.hombro[1] + K.alcance * L(0.72, 0.985, s), 0.05 - 0.07 * s)), v3(-l, 0.25, -0.1).applyQuaternion(q), v3(0, 1, 0).applyQuaternion(q), 0.25); M.codo.set(l, 0.1, -0.3); pon(p, K, i); }); } },
  { clave: 'mover el cuello', como: ['parado', 'piso', 'asiento'], dura: [3, 4], pasa: 0.5, manos: 0, hace: (p, _K, x) => { const g = (x.t / x.dura) * 4 * Math.PI * (x.lado ? 1 : -1); p.cabeza.x += 0.22 - 0.2 * Math.cos(g); p.cabeza.z += 0.3 * Math.sin(g); p.espalda.x += 0.04; } },
  { clave: 'mirar alrededor', como: ['parado', 'piso', 'asiento'], dura: [4, 6], pasa: 0.5, manos: 0, hace: (p, _K, x) => { const r = recorre(x); p.cabeza.y += 0.72 * r; p.espalda.y += 0.24 * r; p.cabeza.x -= 0.08 * Math.abs(r); } },
  { clave: 'cambiar de pierna', como: ['parado'], dura: [5, 9], pasa: 0.8, manos: 0, hace: (p, _K, x) => { const l = LADOS[x.lado]; p.cadera.x += l * 0.045; p.cadera.y -= 0.012; p.giro.z += l * 0.075; p.espalda.z -= l * 0.13; p.cabeza.z += l * 0.06; } },
  // --- Sentado en el piso ---
  { clave: 'apoyarse atrás', como: ['piso'], dura: [9, 16], pasa: 0.9, manos: 2, abre: 0.16, hace: (p, K, x) => { p.giro.x = -0.34 + 0.012 * Math.sin(x.t * 1.4); p.espalda.x = 0.2; p.cabeza.set(0.04, 0.4 * recorre(x), 0); if (x.az > 0.45) estirada(p, K, x, x.lado); if (x.az > 0.75) estirada(p, K, x, (1 - x.lado) as Lado, 1, 1); K.tronco(p); for (const i of [0, 1] as Lado[]) atras(p, K, x, i); } },
  { clave: 'apoyarse en una mano', como: ['piso'], dura: [8, 14], pasa: 0.8, manos: 2, abre: 0.14, hace: (p, K, x) => { const l = LADOS[x.lado], o = (1 - x.lado) as Lado; p.giro.x = -0.2; p.giro.z = -l * 0.07; p.espalda.set(0.24, -l * 0.1, -l * 0.04); p.cabeza.set(-0.02, 0.35 * recorre(x), l * 0.06); if (x.az > 0.5) estirada(p, K, x, x.lado); K.tronco(p); atras(p, K, x, x.lado, -0.24, 0.31); enLaRodilla(p, K, o); } },
  { clave: 'abrazarse las piernas', como: ['piso'], dura: [8, 13], pasa: 0.7, manos: 2, hace: (p, K, x) => { p.giro.x = 0.12; p.espalda.x = 0.66; p.cabeza.set(-0.32, 0.25 * recorre(x), 0.05 * Math.sin(x.t * 0.7)); K.tronco(p); LADOS.forEach((l, n) => { const i = n as Lado, r = K.rodilla(p, i), c = r.clone().lerp(p.pies[i].p, 0.42); c.x = -l * 0.03; c.z += 0.095; c.y += i ? 0.02 : -0.02; K.agarrar(M, i, c, v3(-l, -0.12, -0.1), v3(0, 1, 0.2), 0.45); M.codo.set(l, -0.35, 0); pon(p, K, i); }); } },
  { clave: 'tocar el pasto', como: ['piso'], dura: [3.6, 5.4], pasa: 0.6, manos: 1, hace: (p, K, x) => { const l = LADOS[x.lado], a = l * 0.33 + 0.05 * Math.sin(x.t * 1.7), b = p.cadera.z + 0.18 + 0.06 * Math.cos(x.t * 1.2); p.espalda.z -= l * 0.1; p.espalda.x += 0.06; p.espalda.y += l * 0.14; K.tronco(p); const c = v3(a, x.piso(a, b) + 0.06 + 0.035 * Math.max(0, Math.sin(x.t * 3.1)), b); K.mirarA(p, c, 0.7); K.agarrar(M, x.lado, c, v3(l * 0.2, -1, 0.35), v3(-l * 0.4, 0.1, 1), 0.35 + 0.25 * Math.sin(x.t * 3.1)); M.codo.set(l, 0.1, -0.5); pon(p, K, x.lado); } },
  // --- Sentado en algo ---
  { clave: 'codos en las rodillas', como: ['asiento'], dura: [8, 14], pasa: 0.75, manos: 2, hace: (p, K, x) => { p.giro.x = 0.44; p.espalda.x = 0.42; p.cabeza.set(-0.5, 0.35 * recorre(x), 0); K.tronco(p); const r = K.rodilla(p, 0).add(K.rodilla(p, 1)).multiplyScalar(0.5); LADOS.forEach((l, n) => { const i = n as Lado; K.agarrar(M, i, r.clone().add(v3(l * 0.025, 0.045 - 0.03 * i, 0.12)), v3(-l * 0.7, -0.55, 0.45), v3(0, 0.75, 0.6), 0.5); M.codo.set(l, -0.5, -0.35); pon(p, K, i); }); } },
  { clave: 'apoyarse en el asiento', como: ['asiento'], dura: [7, 12], pasa: 0.7, manos: 2, abre: 0.1, hace: (p, K, x) => { p.giro.x = -0.1; p.espalda.x = 0.1; p.cabeza.set(-0.02, 0.45 * recorre(x), 0); K.tronco(p); const y = p.cadera.y - 0.06 * (K.alto / 0.8); LADOS.forEach((l, n) => { const i = n as Lado; palma(K, M, i, v3(l * 0.23, y, p.cadera.z - 0.04), v3(l * 0.75, -0.3, 0.45), v3(0, -1, 0), 0.2); M.codo.set(l * 0.4, 0.1, -1); pon(p, K, i); }); } },
  { clave: 'mentón en la mano', como: ['asiento'], dura: [7, 11], pasa: 0.8, manos: 2, hace: (p, K, x) => { const l = LADOS[x.lado], o = (1 - x.lado) as Lado; p.giro.x = 0.4; p.espalda.set(0.52, 0, l * 0.05); p.cabeza.set(-0.42, 0.12 * recorre(x), 0); K.tronco(p); const b = K.boca().add(v3(l * 0.012, -0.06, 0.004)); K.agarrar(M, x.lado, b, v3(-l * 0.5, 0.75, -0.2), v3(-l * 0.5, 0.2, -0.75), 0.75); M.codo.set(l * 0.35, -1, 0.35); pon(p, K, x.lado); enLaRodilla(p, K, o); } },
  { clave: 'estirar las piernas', como: ['asiento'], dura: [8, 13], pasa: 0.8, manos: 0, hace: (p, K, x) => { const o = (1 - x.lado) as Lado; p.giro.x -= 0.14; p.cabeza.y += 0.3 * recorre(x); for (const i of [o, x.lado] as Lado[]) { const l = LADOS[i], f = p.pies[i], cruza = i === x.lado && x.az > 0.4 ? 1 : 0, largo = K.m.pierna.muslo + K.m.pierna.canilla, baja = Math.max(0, p.cadera.y - x.piso(0, p.cadera.z + 0.7) - 0.06), z = p.cadera.z + Math.sqrt(Math.max(0.2, (largo * 0.965) ** 2 - baja * baja)), a = l * L(0.11, -0.015, cruza); f.p.set(a, x.piso(a, z) + 0.065 + 0.085 * cruza, z - 0.02 * cruza); f.rodilla.set(l * 0.2, 1, 0.4); f.punta = 0; f.q.setFromEuler(E.set(-0.75, l * 0.25, 0, 'YXZ')); } } },
  // --- Acostado ---
  { clave: 'dos brazos de almohada', como: ['echado'], dura: [14, 26], pasa: 1.1, manos: 2, abre: 0.3, hace: (p, K, x) => { p.cabeza.set(0.34, 0.12 * recorre(x), 0); piernas(p, K, x); K.tronco(p); almohada(p, K, 0); almohada(p, K, 1); } },
  { clave: 'un brazo de almohada', como: ['echado'], dura: [12, 24], pasa: 1, manos: 1, abre: 0.3, hace: (p, K, x) => { p.cabeza.set(0.3, LADOS[1 - x.lado] * 0.22 + 0.1 * recorre(x), 0); piernas(p, K, x); K.tronco(p); almohada(p, K, x.lado, 0.02); const o = (1 - x.lado) as Lado, l = LADOS[o]; if (x.az < 0.6) { K.agarrar(M, o, enLaPanza(K, l * 0.03), v3(-l, 0.05, 0.25), v3(0, 0.1, -1), 0.2); M.codo.set(l, 0.15, 0.3); pon(p, K, o); } } },
  { clave: 'manos en la panza', como: ['echado'], dura: [10, 20], pasa: 0.9, manos: 2, abre: 0.12, hace: (p, K, x) => { p.cabeza.set(0.14, 0.3 * recorre(x), 0); piernas(p, K, x); K.tronco(p); LADOS.forEach((l, n) => { const i = n as Lado; K.agarrar(M, i, enLaPanza(K, l * 0.02, 0.05 + 0.035 * i).add(v3(0, 0.012 * i, 0)), v3(-l, 0.05, 0.2), v3(0, 0.1, -1), 0.3); M.codo.set(l, 0.12, 0.25); pon(p, K, i); }); } },
  { clave: 'flexionar las piernas', como: ['echado'], dura: [9, 18], pasa: 0.9, manos: 0, hace: (p, K, x) => { p.cabeza.y += 0.25 * recorre(x); if (x.az < 0.5) doblada(p, K, x, x.lado); else { doblada(p, K, x, 0, 0.44); doblada(p, K, x, 1, 0.5); const w = 0.06 * Math.sin(x.t * 0.8); for (const f of p.pies) f.rodilla.x += w; } } },
  { clave: 'desperezarse', como: ['echado'], dura: [3.2, 4.4], pasa: 1, manos: 2, abre: 0.36, hace: (p, K, x) => { const s = suave(x.t, 0.7, 1.6) * (1 - suave(x.t, x.dura - 1.3, x.dura - 0.5)); p.espalda.x -= 0.07 * s; p.infla += 0.06 * s; p.cabeza.set(-0.05 * s, 0.2 * Math.sin(x.t), 0); K.tronco(p); LADOS.forEach((l, n) => { const i = n as Lado, a = l * (0.2 + 0.12 * (1 - s)), b = K.hombro(i, v3()).z - K.alcance * L(0.62, 0.94, s); palma(K, M, i, v3(a, x.piso(a, b) + 0.07, b), v3(l * 0.12, 0, -1), v3(0, 1, 0), 0.3 - 0.2 * s); M.codo.set(l, -0.1, 0.2); pon(p, K, i); }); } },
];

/** Segundos quieto entre un rato y el siguiente, según cómo está: que pase un buen tiempo. */
const ENTRE: Record<Como, [number, number]> = { parado: [30, 70], piso: [30, 65], asiento: [30, 65], echado: [30, 60] };
const Q = new Postura();
/** Elige qué hacer y lo lleva de a poco a la postura que ya tiene. */
export class Ratos {
  private cual: Rato | null = null; private ultimo = ''; private t = 0; private dura = 0; private lado: Lado = 0; private az = 0; private espera = 20; /** Para el revisor y las fotos: el que tiene que hacer sí o sí. */ fuerza: { clave: string; lado: Lado; az: number } | null = null;
  get clave(): string { return this.cual?.clave ?? ''; }
  /** Ya está en eso: nada más puede empezar hasta que termine. */ get ocupado(): boolean { return !!this.cual; }
  /** Si le toca hacer algo, lo empieza. */
  toca(dt: number, como: Como, lleva: boolean): boolean {
    if (this.fuerza) { if (this.cual?.clave !== this.fuerza.clave) { this.cual = RATOS.find((r) => r.clave === this.fuerza!.clave) ?? null; this.lado = this.fuerza.lado; this.az = this.fuerza.az; this.t = 0; this.dura = 60; } return !!this.cual; }
    if ((this.espera -= dt) > 0) return false; const l = RATOS.filter((r) => r.como.includes(como) && r.clave !== this.ultimo && !(lleva && r.manos === 2)); if (!l.length) return false;
    const r = l[Math.floor(Math.random() * l.length)]; this.cual = r; this.ultimo = r.clave; this.t = 0; this.dura = L(r.dura[0], r.dura[1], Math.random()); this.lado = lleva && r.manos ? 1 : Math.random() < 0.5 ? 0 : 1; this.az = Math.random(); return true;
  }
  /** Si ese rato se puede seguir haciendo estando así. */ sigue(como: Como): boolean { return !!this.cual && this.cual.como.includes(como) && this.t < this.dura; }
  /** Lo terminó o lo cortaron: hasta el próximo pasa un rato. */
  dejar(como: Como, seguido = true) { this.cual = null; const [a, b] = ENTRE[como]; this.espera = seguido ? L(a, b, Math.random()) : a; }
  /** "k": cuánto se nota, porque lo están cortando. */
  sumar(p: Postura, K: Esqueleto, dt: number, k: number, lleva: boolean, piso: Ahora['piso']): number {
    const r = this.cual; if (!r) return 0; this.t += dt; const w = k * suave(this.t, 0, r.pasa) * (1 - suave(this.t, this.dura - r.pasa, this.dura)); if (w <= 0) return 0;
    mezclar(Q, p, 1); r.hace(Q, K, { t: this.t, dura: this.dura, lado: this.lado, az: this.az, lleva, piso }); const antes = p.manos.map((m) => m.p.clone()), pies = p.pies.map((f) => f.p.clone()); mezclar(p, Q, w); const s = Math.sin(Math.PI * w);
    LADOS.forEach((l, i) => { const lejos = Math.min(1, antes[i].distanceTo(Q.manos[i].p) / 0.4); p.manos[i].p.x += l * (r.abre ?? 0.08) * s * lejos; p.manos[i].p.z += (r.abre ?? 0) * 0.15 * s * lejos; p.pies[i].p.y += Math.min(0.07, pies[i].distanceTo(Q.pies[i].p) * 0.2) * s; });
    K.tronco(p); LADOS.forEach((_, i) => alAlcance(K, i as Lado, p.manos[i])); return w;
  }
}
