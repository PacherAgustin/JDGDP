import * as THREE from 'three';
import { type Esqueleto, LADOS, manoNueva, mezclar, mezclarMano, Postura } from './cuerpo';
import type { Pasos } from './pasos';

/**
 * Las posturas de andar por el mundo: parado, caminando, corriendo, con el agua a la cintura, nadando y acostado.
 * Los pies salen de dónde pisan de verdad (`pasos.ts`) y el resto del cuerpo los acompaña. Las de trabajar están en `gestos.ts`.
 */
type V3 = THREE.Vector3; const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), L = THREE.MathUtils.lerp, entre = THREE.MathUtils.clamp, PI2 = Math.PI * 2;
export const suave = (x: number, a = 0, b = 1) => { const t = entre((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const E = new THREE.Euler(0, 0, 0, 'YXZ'), EJE_Y = v3(0, 1);
/** Dónde está parado el cuerpo: el piso bajo su cadera y hacia dónde mira. */
export class Lugar {
  readonly o = v3(); mira = 0; private q = new THREE.Quaternion(); readonly inv = new THREE.Quaternion();
  poner(x: number, y: number, z: number, mira: number) { this.o.set(x, y, z); this.mira = mira; this.q.setFromAxisAngle(EJE_Y, mira); this.inv.copy(this.q).invert(); }
  /** Pasa un punto del mundo a como lo ve el cuerpo, y al revés. */
  adentro(v: V3): V3 { return v.sub(this.o).applyQuaternion(this.inv); }
  afuera(v: V3): V3 { return v.applyQuaternion(this.q).add(this.o); }
  get giro() { return this.q; }
}
/** Lo que se le nota de cómo está, y lo que tiene alrededor. */
export interface Animo {
  reloj: number; /** Por dónde va la respiración. */ pulmon: number; agitado: number; tiembla: number; encorva: number; mareo: number; /** Cuánto se apoya en las rodillas para tomar aire. */ rodillas: number;
  /** Cuánto se tumba hacia adentro de la curva. */ ladea: number; /** Cuánta planta aparta, y metros de agua. */ traba: number; hondo: number; /** Lleva algo pesado en la mano derecha. */ lleva: boolean; /** Tiene las manos ocupadas en otra cosa. */ ocupado: number;
}
const OTRA = manoNueva();

/** De pie, caminando, corriendo o cruzando el agua. */
export function andar(p: Postura, K: Esqueleto, s: Pasos, en: Lugar, a: Animo) {
  const { anda, tijera: t, peso, frente, costado } = s, corre = suave(s.brio, 2.1, 4.9), trota = suave(s.brio, 2.1, 3), pica = suave(s.brio, 4.5, 5.8), quieto = 1 - anda, aire = Math.sin(a.pulmon), vado = suave(a.hondo, 0.3, 0.95), libre = 1 - a.ocupado;
  // Parado nunca está del todo quieto: pasa el peso de una pierna a la otra.
  const va = (Math.sin(a.reloj * 0.41) + 0.5 * Math.sin(a.reloj * 0.67 + 1)) * 0.6 * quieto, tirita = a.tiembla * (0.6 + 0.4 * Math.sin(a.reloj * 1.3)) * Math.sin(a.reloj * 41) * libre, frio = a.tiembla * (1 - 0.6 * corre) * 0.9 * libre, r = a.rodillas * libre;
  const inclina = ((L(L(0.04, 0.1, trota), 0.19, corre) + 0.09 * pica) * frente + (0.14 * a.traba + 0.1 * vado)) * anda + 0.3 * a.encorva + 0.14 * frio + a.agitado * aire * 0.03, gira = t * L(0.1, 0.17, corre) * frente * (1 + 0.6 * vado), mareo = Math.sin(a.reloj * 1.15) * 0.07 * a.mareo;
  p.cadera.set(0.017 * va, s.cadera.y - en.o.y - 0.02 * a.encorva - 0.03 * frio - 0.075 * r - 0.012 * vado * anda, -0.13 * r); p.rola = 0;
  p.giro.set(inclina * 0.4 + 0.4 * r, gira, 0.045 * peso * anda * (1 - 0.4 * corre) + va * 0.028 + a.ladea * 0.55 - costado * inclina * 0.3);
  p.espalda.set(inclina * 0.6 + 0.42 * r, -gira * L(1.85, 2.1, corre) + tirita * 0.03, -p.giro.z * 0.9 + a.ladea * 0.9 + mareo + tirita * 0.01);
  p.cabeza.set(-(p.giro.x + p.espalda.x) * L(0.8, 0.5, r) + 0.12 * a.encorva, -(p.giro.y + p.espalda.y) + 0.05 * Math.sin(a.reloj * 0.31) * quieto, -(p.giro.z + p.espalda.z) * 0.75 + mareo * 0.5);
  p.infla = aire * (0.011 + 0.03 * a.agitado) * (1 - 0.5 * corre) + 0.02 * a.agitado;
  s.pies.forEach((f, i) => {
    const m = p.pies[i]; en.adentro(m.p.copy(f.tobillo)); m.q.copy(en.inv).multiply(f.giro); m.punta = Math.max(0, f.cabeceo) * (f.apoyado ? 1 : 1 - f.vuelo);
    m.rodilla.set(0, 0, 1).applyQuaternion(m.q).setY(0).normalize(); m.rodilla.x += LADOS[i] * 0.1; m.rodilla.z += 1;
  });
  K.tronco(p);
  const cerca = 0.35 + 0.65 * Math.abs(frente);
  LADOS.forEach((lado, n) => {
    // Despacio, los brazos cuelgan; al trotar, los codos se doblan en ángulo recto y los puños pasan cerca de la cadera.
    const i = n as 0 | 1, w = lado * t * cerca, planta = a.traba * (1 - vado), br = trota * (1 - 0.7 * vado), m = K.colgar(p, i, 0.03 * lado * va - 0.03 * quieto + w * (L(L(0.42 + 0.14 * suave(s.brio, 1.4, 2), 0.55, br), 0.72, corre) + 0.16 * pica * br) - 0.2 * br + 0.45 * planta + (0.3 + 0.22 * w) * vado + tirita * lado * 0.03, L(0.085, 0.1, anda) + 0.1 * planta + 0.42 * vado, L(0.13 + 0.015 * aire, L(0.28 + 0.24 * Math.max(0, w), 1.5 + 0.28 * w, br), anda) + 0.55 * planta + 0.55 * vado, L(0.5, 0.1, br) - 0.9 * vado, br * (0.3 + 0.24 * w) - 0.25 * vado);
    m.cierra = L(0.34, 0.78, br) * (1 - 0.6 * vado);
    if (a.lleva && !i) { const k = 1 - 0.35 * corre; K.colgar({ ...p, manos: [OTRA, OTRA] } as unknown as Postura, 0, 0.16 + 0.12 * w, 0.16, 1.02 + 0.1 * w, 0.05, 0.1); mezclarMano(m, OTRA, k); m.cierra = 0.95; }
    // Con frío se abraza: cada mano agarra el otro brazo.
    if (frio > 0.01) { const c = K.enPecho(v3(-lado * (Math.abs(K.m.puntos.hombro[0]) - 0.03), K.m.puntos.hombro[1] - 0.17 - (i ? 0.045 : 0), K.m.puntos.hombro[2] + (i ? 0.125 : 0.155))); K.agarrar(OTRA, i, c, v3(-lado, 0.12, -0.35), v3(0, 1, 0.1), 0.45); OTRA.codo.set(lado * 0.7, -1, 0.35); mezclarMano(m, OTRA, suave(frio)); }
    // Sin aire, se apoya con las manos en las rodillas.
    if (r > 0.01) { const c = K.rodilla(p, i).add(v3(0, 0.075, -0.035)); K.agarrar(OTRA, i, c, v3(-lado * 0.35, -0.75, 0.6), v3(-lado, 0, -0.1), 0.35); OTRA.codo.set(lado, 0.1, -0.5); mezclarMano(m, OTRA, suave(r)); }
  });
}

/** Un recorrido cerrado: puntos [cuándo, afuera, arriba, adelante], por los que pasa de corrido. */
type Vuelta = number[][];
function enVuelta(l: Vuelta, w: number, a: V3): V3 {
  w -= Math.floor(w); const n = l.length; let i = 0; while (i < n - 1 && w >= l[i + 1][0]) i++; const p = [l[(i + n - 1) % n], l[i], l[(i + 1) % n], l[(i + 2) % n]], t1 = p[2][0] > p[1][0] ? p[2][0] : 1, u = (w - p[1][0]) / (t1 - p[1][0]);
  const f = (k: number) => 0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * u + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * u * u + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * u * u * u); return a.set(f(1), f(2), f(3));
}
/** Crol: la mano entra adelante, tira por abajo del cuerpo, sale al lado de la cadera y vuelve por el aire con el codo alto. */
const CROL: Vuelta = [[0, 0.17, -0.02, 1.0], [0.1, 0.17, -0.13, 1.04], [0.22, 0.2, -0.4, 0.8], [0.34, 0.16, -0.52, 0.42], [0.46, 0.2, -0.36, 0.05], [0.56, 0.28, 0.01, -0.07], [0.68, 0.43, 0.2, 0.17], [0.8, 0.38, 0.25, 0.56], [0.91, 0.23, 0.12, 0.9]];
/** Pecho: tira hacia los costados, junta las manos bajo el pecho y las estira otra vez. */
const PECHO: Vuelta = [[0, 0.07, -0.08, 1.02], [0.14, 0.2, -0.1, 0.98], [0.26, 0.42, -0.2, 0.78], [0.37, 0.36, -0.36, 0.48], [0.46, 0.11, -0.26, 0.5], [0.56, 0.06, -0.12, 0.8], [0.68, 0.06, -0.08, 1.02], [0.85, 0.06, -0.08, 1.03]];
/** La patada de pecho, en largos de pierna: talones a la cola, afuera, y cierra de golpe. */
const PATADA: Vuelta = [[0, 0.09, -0.05, -0.97], [0.26, 0.1, -0.05, -0.96], [0.4, 0.17, 0.0, -0.62], [0.5, 0.26, -0.02, -0.5], [0.58, 0.42, -0.08, -0.6], [0.7, 0.24, -0.08, -0.93], [0.8, 0.08, -0.05, -0.97]];

export interface Nado { /** Por dónde va la brazada, de 0 a 1. */ brazada: number; /** Cuánto avanza estirado en vez de flotar parado, y cuánto de eso va en crol. */ estira: number; crol: number; /** Mirando al frente: cuánto va de costado, de -1 a 1, y cuánto para atrás, de 0 a 1. */ lado: number; atras: number }
const A1 = new Postura(), A2 = new Postura(), A3 = new Postura();
/** Flotando, nadando pecho o crol. "agua": a qué altura está la superficie, vista desde el cuerpo. "cuanto": de 0, caminando, a 1. */
export function nadar(p: Postura, K: Esqueleto, agua: number, n: Nado, reloj: number, cuanto: number) {
  const f = cuanto < 1 ? A3 : p; flotar(f, K, agua, n.brazada, reloj, n.lado, n.atras);
  if (n.estira > 0) { if (n.crol < 1) pecho(A1, K, agua, n.brazada); if (n.crol > 0) { crol(A2, K, agua, n.brazada); if (n.crol >= 1) mezclar(A1, A2, 1); else mezclar(A1, A2, n.crol); } mezclar(f, A1, suave(n.estira)); }
  if (f !== p) mezclar(p, f, cuanto);
}
const A4 = new Postura();
/** Derecho en el agua, mirando al frente: quieto, yendo de costado o para atrás. */
function flotar(p: Postura, K: Esqueleto, agua: number, w: number, reloj: number, lado: number, atras: number) {
  parado(p, K, agua, w, reloj); if (Math.abs(lado) > 0.01) { deCostado(A4, K, agua, w, Math.sign(lado)); mezclar(p, A4, suave(Math.abs(lado)) * (1 - 0.6 * atras)); } if (atras > 0.01) { deEspalda(A4, K, agua, w); mezclar(p, A4, suave(atras) * (1 - 0.5 * Math.abs(lado))); }
}
/** De costado: el cuerpo se inclina hacia donde va, un brazo se estira y tira, el otro empuja el agua hacia atrás y las piernas hacen tijera. */
function deCostado(p: Postura, K: Esqueleto, agua: number, w: number, l: number) {
  const P = K.m.puntos, tronco = P.hombro[1] - P.pelvis[1], pierna = K.m.pierna.muslo + K.m.pierna.canilla, c = 0.78, alto = agua - tronco * Math.cos(c) + 0.01 + 0.015 * Math.cos(w * PI2), k = w - Math.floor(w), tira = suave(k, 0.1, 0.5) * (1 - suave(k, 0.6, 1));
  p.cadera.set(-l * tronco * 0.45, alto, -0.04); p.giro.set(0.12, 0, -l * c); p.espalda.set(0.05, -l * 0.18 * tira, l * 0.12); p.cabeza.set(-0.12, 0, l * 0.5); p.infla = 0.02; p.rola = 0; K.tronco(p);
  LADOS.forEach((s, n) => {
    const i = n as 0 | 1, m = p.manos[i], H = K.hombro(i), f = p.pies[i];
    // El de adelante va estirado bajo la superficie y barre hasta el pecho; el otro empuja desde el pecho hasta la cadera.
    if (s === l) { m.p.set(H.x + l * L(0.5, 0.12, tira), Math.min(agua - 0.05, H.y - L(0.04, 0.36, tira)), H.z + L(0.12, 0.3, tira)); m.codo.set(l * 0.3, -0.6, -0.6); mano(m, i, v3(l * L(1, 0.35, tira), L(-0.12, -0.9, tira), 0.25), v3(0, 0.3, 1)); }
    else { m.p.set(H.x + l * L(-0.3, 0.1, tira), H.y - L(0.42, 0.24, tira), H.z + L(0.14, 0.32, tira)); m.codo.set(s, -0.5, -0.5); mano(m, i, v3(-l * 0.5, -0.8, 0.45), v3(l, 0, 0.4)); } m.cierra = 0.08;
    const abre = Math.sin(k * PI2), z = (i ? 1 : -1) * 0.24 * abre * Math.abs(abre), a = c * 0.95; f.p.set(p.cadera.x + s * 0.09 - l * Math.sin(a) * pierna * 0.86, alto - Math.cos(a) * pierna * (0.9 - 0.1 * Math.abs(abre)), -0.02 + z); f.rodilla.set(s * 0.2 - l * 0.2, 0, 1); f.punta = 0; f.q.setFromEuler(E.set(0.8 - z, 0, -l * a, 'YXZ'));
  });
}
/** Para atrás sin dejar de mirar al frente: recostado, con la cabeza afuera, patalea hacia adelante y rema con las manos al lado de la cadera. */
function deEspalda(p: Postura, K: Esqueleto, agua: number, w: number) {
  const P = K.m.puntos, tronco = P.hombro[1] - P.pelvis[1], pierna = K.m.pierna.muslo + K.m.pierna.canilla, c = 0.8, alto = agua - tronco * Math.cos(c) + 0.03, r = w * PI2 * 2;
  p.cadera.set(0, alto, tronco * 0.4); p.giro.set(-c, 0.04 * Math.sin(r), 0); p.espalda.set(0.12, -0.05 * Math.sin(r), 0); p.cabeza.set(0.55, 0, 0); p.infla = 0.02; p.rola = 0; K.tronco(p);
  LADOS.forEach((s, n) => {
    const i = n as 0 | 1, m = p.manos[i], H = K.hombro(i), f = p.pies[i], rema = Math.sin(r + i * 0.4); m.p.set(H.x + s * (0.2 + 0.1 * rema), H.y - 0.36, H.z + 0.26 + 0.07 * Math.cos(r + i * 0.4)); m.codo.set(s, -0.3, -0.6); m.cierra = 0.06; mano(m, i, v3(s * 0.3, -0.35, 1), v3(-s, 0.5 * rema * s, 0));
    const g = Math.sin((w * 3 + i * 0.5) * PI2), a = 1.12 + 0.12 * g; f.p.set(s * 0.09, alto - Math.cos(a) * pierna * 0.92, p.cadera.z + Math.sin(a) * pierna * (0.92 - 0.03 * g)); f.rodilla.set(s * 0.15, 1, 0.5); f.punta = -0.1; f.q.setFromEuler(E.set(-0.35 - 0.2 * g, 0, 0, 'YXZ'));
  });
}
/** Quieto donde no hace pie. */
function parado(p: Postura, K: Esqueleto, agua: number, w: number, reloj: number) {
  const o = Math.sin(w * PI2), P = K.m.puntos, alto = agua - (P.hombro[1] - P.pelvis[1]) + 0.02 + 0.015 * Math.sin(reloj * 1.9); p.cadera.set(0, alto, -0.1); p.giro.set(0.16, 0.05 * o, 0); p.espalda.set(0.06, -0.08 * o, 0); p.cabeza.set(-0.2, 0.04 * o, 0); p.infla = 0.02; p.rola = 0; K.tronco(p);
  LADOS.forEach((s, n) => {
    // Las manos barren el agua de un lado al otro, y las piernas pedalean abiertas.
    const i = n as 0 | 1, m = p.manos[i], c = Math.cos(w * PI2 * 2 + i * 0.6), H = K.hombro(i); m.p.set(H.x + s * (0.27 + 0.13 * c), H.y - 0.3 + 0.03 * Math.sin(w * PI2 * 2), H.z + 0.3 - 0.05 * c); m.codo.set(s, -0.35, -0.5); m.cierra = 0.08; mano(m, i, v3(s * 0.25, -0.12, 1), v3(-s, 0.45 * Math.sin(w * PI2 * 2) * s, 0));
    const g = w * PI2 + i * Math.PI, f = p.pies[i]; f.p.set(s * (0.16 + 0.05 * Math.sin(g)), alto - K.alto * 0.74 + 0.1 * Math.sin(g), 0.02 + 0.17 * Math.cos(g)); f.rodilla.set(s * 0.45, 0, 1); f.punta = 0; f.q.setFromEuler(E.set(0.55 + 0.25 * Math.sin(g), s * 0.35, 0, 'YXZ'));
  });
}
/** La mano abierta contra el agua: hacia dónde van los dedos y el pulgar. */
function mano(m: { q: THREE.Quaternion }, _i: number, dedos: V3, pulgar: V3) { const y = dedos.negate().normalize(), z = pulgar.addScaledVector(y, -pulgar.dot(y)).normalize(), x = v3().crossVectors(y, z); m.q.setFromRotationMatrix(M4.makeBasis(x, y, z)); }
const M4 = new THREE.Matrix4();
function crol(p: Postura, K: Esqueleto, agua: number, w: number) {
  const pierna = K.m.pierna.muslo + K.m.pierna.canilla, ts = (K.alcance + 0.45) / 0.985, rola = 0.52 * Math.cos((w - 0.13) * PI2), alto = agua - 0.13;
  p.cadera.set(0, alto, -0.35); p.giro.set(1.4, 0, 0); p.rola = rola * 0.55; p.espalda.set(-0.06, rola * 0.6, 0); p.infla = 0.015;
  // Mira adelante y abajo, y saca la cara para respirar una vez por vuelta.
  const respira = suave(Math.cos((w - 0.72) * PI2), 0.35, 0.9); p.cabeza.set(-0.55 + 0.15 * respira, -rola * 0.9 + 0.85 * respira, 0); K.tronco(p);
  LADOS.forEach((s, n) => {
    const i = n as 0 | 1, m = p.manos[i], f = w + i * 0.5, k = f - Math.floor(f), aire = suave(k, 0.52, 0.6) * (1 - suave(k, 0.9, 1)), tira = suave(k, 0.12, 0.24) * (1 - suave(k, 0.5, 0.58)); enVuelta(CROL, f, m.p); m.p.set(s * m.p.x, agua + m.p.y, -0.35 + m.p.z * ts); m.codo.set(s * L(0.9, 0.55, aire), L(0.4, 1.1, aire), 0.15); m.cierra = 0.1;
    mano(m, i, v3(-s * 0.05, L(-0.25, L(-0.75, -1, tira), Math.max(aire, tira)), L(1, L(0.35, 0.1, tira), Math.max(aire, tira))), v3(-s, 0.15 * s * 0, 0.12 * tira));
    const g = Math.sin((w * 3 + i * 0.5) * PI2), q = p.pies[i]; q.p.set(s * 0.085 - 0.02 * rola * s, alto - 0.03 + 0.12 * g, -0.35 - pierna * (0.965 - 0.02 * g)); q.rodilla.set(s * 0.15, -1, 0); q.punta = -0.2; q.q.setFromEuler(E.set(2.75 + 0.22 * Math.cos((w * 3 + i * 0.5) * PI2), 0, 0, 'YXZ'));
  });
}
function pecho(p: Postura, K: Esqueleto, agua: number, w: number) {
  const pierna = K.m.pierna.muslo + K.m.pierna.canilla, ts = (K.alcance + 0.45) / 0.985, sube = suave(Math.cos((w - 0.42) * PI2), 0.1, 1), alto = agua - 0.2 - 0.05 * sube + 0.02 * Math.sin(w * PI2);
  p.cadera.set(0, alto, -0.35); p.giro.set(1.36 - 0.2 * sube, 0, 0); p.rola = 0; p.espalda.set(-0.12 - 0.22 * sube, 0, 0); p.cabeza.set(-0.75 - 0.12 * sube, 0, 0); p.infla = 0.02 * sube; K.tronco(p);
  LADOS.forEach((s, n) => {
    const i = n as 0 | 1, m = p.manos[i], q = p.pies[i], k = w - Math.floor(w), junta = suave(k, 0.3, 0.44) * (1 - suave(k, 0.48, 0.66)); enVuelta(PECHO, w, m.p); m.p.set(s * m.p.x, agua + m.p.y - 0.03, -0.35 + m.p.z * ts); m.codo.set(s, L(0.15, -0.5, junta), -0.1); m.cierra = 0.08; const tira = suave(k, 0.12, 0.28) * (1 - suave(k, 0.42, 0.55));
    mano(m, i, v3(L(0, s * 0.35, tira), L(-0.05, -0.75, tira), 1), v3(-s, L(0, 0.2, tira), L(0, 0.5, tira)));
    enVuelta(PATADA, w, q.p); const dobla = suave(-q.p.z, 0.95, 0.55); q.p.set(s * q.p.x * 0.88, alto + q.p.y * pierna - 0.03, -0.35 + q.p.z * pierna); q.rodilla.set(s * 0.8, -1, 0.25); const abre = suave(k, 0.42, 0.54) * (1 - suave(k, 0.6, 0.74)); q.punta = -0.15 * (1 - abre); q.q.setFromEuler(E.set(2.8 - 0.75 * dobla - 0.35 * abre, -s * 0.9 * abre, 0, 'YXZ'));
  });
}

/** Una pose entera de trabajo. */ const nueva = (cadera: V3, giro: number, espalda: number, cabeza: number) => { const s = CLAVE; s.cadera.copy(cadera); s.giro.set(giro, 0, 0); s.espalda.set(espalda, 0, 0); s.cabeza.set(cabeza, 0, 0); s.infla = 0; s.rola = 0; return s; }, CLAVE = new Postura();
/** Lleva el tronco hacia el de otra pose, sin tocar manos ni pies. */
function tronco(p: Postura, a: Postura, k: number) { for (const q of ['cadera', 'giro', 'espalda', 'cabeza'] as const) p[q].lerp(a[q], k); p.infla = L(p.infla, a.infla, k); p.rola = L(p.rola, a.rola, k); }

/** Camina agachado, como para pasar por debajo de algo bajo. Los pies siguen pisando donde pisaban. "k" de 0 a 1. */
export function enCuclillas(p: Postura, K: Esqueleto, k: number) {
  if (k <= 0.001) return; const e = K.alto / 0.8; p.cadera.y -= 0.37 * e * k; p.cadera.z -= 0.1 * e * k; p.giro.x = L(p.giro.x, 0.46, k); p.giro.y *= 1 - 0.5 * k; p.espalda.x = L(p.espalda.x, 0.42, k); p.cabeza.x = L(p.cabeza.x, -0.62, k); K.tronco(p);
  LADOS.forEach((l, n) => { const i = n as 0 | 1, m = p.pies[i]; m.rodilla.x += l * 0.35 * k; const r = K.rodilla(p, i); K.agarrar(OTRA, i, v3(l * 0.17, Math.max(0.2, r.y - 0.06), r.z + 0.1), v3(-l * 0.25, -0.55, 0.8), v3(-l, 0.1, 0.1), 0.35); OTRA.codo.set(l * 0.8, -0.2, -0.6); mezclarMano(p.manos[i], OTRA, k * (p.manos[i].cierra > 0.9 ? 0.4 : 1)); });
}

export interface Tendido {
  reloj: number; /** Lo que sube el suelo por metro hacia los pies. */ cuesta: number; /** Viene de estar sentado en el piso, o vuelve a quedar así. Si no, es de parado (o en cuclillas) a acostado. */ pasa: boolean;
}
/** Hasta dónde, de parado a acostado, es sentarse. */ const SENTADO = 0.42, /** Cuánto se corre el cuerpo respecto de la cadera al pasar de sentado a acostado. */ CORRE = 0.42;
/**
 * Se acuesta boca arriba de a partes, y se levanta por el mismo camino al revés: se sienta, apoya las manos atrás, baja a los codos, recién ahí la espalda, y estira las piernas de a una.
 * "k" va de 0 a 1. Los pies quedan hacia donde mira.
 */
export function acostar(p: Postura, K: Esqueleto, k: number, o: Tendido) {
  const e = K.alto / 0.8, tob = K.m.pierna.tobillo, aire = Math.sin(o.reloj * 1.25), z0 = -0.06, u = o.pasa ? k : entre((k - SENTADO) / (1 - SENTADO), 0, 1), v = o.pasa ? 1 : entre(k / SENTADO, 0, 1), lejos = z0 + 0.45 * e;
  const planta = (i: 0 | 1, x: number, z: number, m: number) => { const f = p.pies[i], l = LADOS[i]; f.p.lerp(A0.set(l * x, tob, z), m); f.p.y += 0.05 * Math.sin(Math.PI * m); f.rodilla.lerp(A0.set(l * 0.22, 0.75, 1), m); f.punta *= 1 - m; f.q.slerp(QP.setFromEuler(E.set(0, l * 0.12, 0, 'YXZ')), m); };
  if (o.pasa) { const d = CORRE * k; p.cadera.z += d; for (const m of [...p.manos, ...p.pies]) m.p.z += d; } // la cadera no se mueve de donde se sentó
  else {
    // De parado: se agacha, lleva una mano atrás y baja la cola al piso, y recién ahí adelanta los pies.
    const baja = suave(v, 0, 0.5), cola = suave(v, 0.46, 1); if (p.cadera.y > 0.55 * e) { tronco(p, nueva(v3(0, 0.4 * e, -0.17 * e), 0.5, 0.45, -0.55), baja); K.tronco(p); LADOS.forEach((l, i) => { const m = p.manos[i]; K.agarrar(OTRA, i as 0 | 1, v3(l * 0.2, 0.3 * e, 0.22 * e), v3(-l * 0.2, -0.5, 0.8), v3(-l, 0.1, 0), 0.3); OTRA.codo.set(l * 0.8, -0.2, -0.6); mezclarMano(m, OTRA, baja); }); }
    tronco(p, nueva(v3(0, 0.1 * e, z0), 0.08, 0.36, -0.2), cola); planta(0, 0.12, lejos, suave(v, 0.5, 0.78)); planta(1, 0.12, lejos, suave(v, 0.68, 0.98)); K.tronco(p);
  }
  // Las manos van atrás por afuera del cuerpo y se apoyan; los brazos quedan casi estirados y el tronco se recuesta sobre ellos.
  const apoya = o.pasa ? suave(u, 0, 0.24) : suave(v, 0.42, 0.95), recuesta = suave(u, 0.02, 0.3), codos = suave(u, 0.27, 0.62), espalda = suave(u, 0.58, 0.95), antes = p.manos.map((m) => mezclarMano(manoNueva(), m, 1)), giro = -Math.atan(o.cuesta);
  tronco(p, nueva(v3(0, 0.1 * e, z0), -0.36, 0.24, -0.02), recuesta); tronco(p, nueva(v3(0, 0.1 * e, z0), -0.98, 0.2, 0.42), codos); const fin = nueva(v3(0, 0.1, z0), -1.52 + giro, -0.02, 0.16); fin.espalda.z = 0.03; fin.cabeza.y = 0.42; fin.infla = 0.014 * aire; tronco(p, fin, espalda); K.tronco(p);
  LADOS.forEach((l, n) => {
    const i = n as 0 | 1, m = p.manos[i], w = Math.sin(Math.PI * apoya); m.p.copy(antes[i].p); m.q.copy(antes[i].q); m.codo.copy(antes[i].codo); m.cierra = antes[i].cierra;
    B0.p.set(l * 0.3 * e, 0.045, z0 - 0.3 * e); B0.codo.set(l * 0.55, 0.15, -1); B0.cierra = 0.04; mano(B0, i, v3(l, -0.12, -0.35), v3(l * -0.3, 0, 1)); mezclarMano(m, B0, apoya); m.p.x += l * 0.16 * w; m.p.y += 0.05 * w;
    // Baja a los codos: los antebrazos quedan apoyados, uno de cada lado de la cintura.
    B0.p.set(l * 0.27 * e, 0.05, z0 - 0.17 * e); B0.codo.set(l * 0.35, -0.6, -0.9); B0.cierra = 0.2; mano(B0, i, v3(l * 0.45, -0.05, 1), v3(-l, 0, 0.45)); mezclarMano(m, B0, codos);
    const q = suave(u, i ? 0.66 : 0.74, i ? 0.94 : 1); if (q > 0) { if (i) { K.colgar(QUIETA, i, 0.05, 0.3, 0.35, 0.9); B0.p.copy(QUIETA.manos[i].p); B0.q.copy(QUIETA.manos[i].q); B0.p.y = 0.05; B0.codo.set(l, -0.2, 0); } else { K.agarrar(B0, i, enLaPanza(K, 0.03), v3(1, 0.05, 0.25), v3(0, 0.1, -1), 0.2); B0.codo.set(l, 0.15, 0.3); } B0.cierra = 0.25; mezclarMano(m, B0, q); m.p.y += (i ? 0 : 0.07) * Math.sin(Math.PI * q); }
    // Las piernas se estiran de a una, con el talón apoyado.
    const f = p.pies[i], s = suave(u, i ? 0.62 : 0.4, i ? 1 : 0.8); f.p.lerp(A0.set(l * (i ? 0.1 : 0.15), 0.055, K.alto * 0.905 - 0.06), s); f.rodilla.lerp(A0.set(l * 0.35, 1, 0), s); f.punta *= 1 - s; f.q.slerp(QP.setFromEuler(E.set(-1.2, l * 0.35, 0, 'YXZ')), s);
  });
  if (o.cuesta) { p.cadera.y += p.cadera.z * o.cuesta * u; for (const m of [...p.manos, ...p.pies]) m.p.y += m.p.z * o.cuesta * u; } // sigue la pendiente del suelo
  K.tronco(p); LADOS.forEach((_, i) => { const m = p.manos[i], h = K.hombro(i as 0 | 1, A0), d = m.p.distanceTo(h), tope = K.alcance * 0.985; if (d > tope) m.p.lerp(h, 1 - tope / d); }); // ninguna mano más lejos de lo que da el brazo
}
/** El medio de la panza, un poco hacia un costado. */ export const enLaPanza = (K: Esqueleto, x: number, y = 0.07) => K.en('abdomen', v3(x, K.m.puntos.abdomen[1] + y, K.m.puntos.abdomen[2] + 0.165));
const A0 = v3(), QP = new THREE.Quaternion(), B0 = manoNueva(), QUIETA = new Postura();
