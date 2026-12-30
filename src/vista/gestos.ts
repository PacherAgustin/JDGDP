import * as THREE from 'three';
import { material } from '../sim/cosas';
import type { Accion } from '../sim/juego';
import { deEjes, type Esqueleto, LADOS, type Mano, manoNueva, mezclarMano, type Postura } from './cuerpo';
import type { Pasos } from './pasos';
import { type Lugar, suave } from './posturas';

/**
 * Las posturas de trabajar: juntar del suelo, talar a dos manos, construir de rodillas, beber, comer, avivar el fuego.
 * Parten de cómo dejó al cuerpo `andar` y lo llevan hasta donde haga falta para que las manos lleguen de verdad: se busca cuánto doblar rodillas y espalda, nunca se estiran los brazos.
 * Todo va visto desde el cuerpo: x hacia su izquierda, y arriba desde el piso, z adelante. "k" es por dónde va el trabajo, de 0 a 1.
 */
type V3 = THREE.Vector3; type Q4 = THREE.Quaternion; type Lado = 0 | 1;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), L = THREE.MathUtils.lerp, entre = THREE.MathUtils.clamp, IZQ = 1 as Lado, DER = 0 as Lado;

/** La pieza de una obra que está poniendo. */
export interface Pieza { /** Dónde está ahora y dónde va a quedar. */ m: THREE.Matrix4; fin: THREE.Matrix4; /** Su tamaño, sin girar ni estirar. */ caja: THREE.Box3; clase: 'palo' | 'piedra' | 'hoja' }
export interface Gesto {
  que: Accion['que']; cosa?: string; k: number; /** Cuánto dura, en segundos. */ dura: number; /** Lo que tiene adelante, y qué tan alto y ancho es. */ punto: V3; alto: number; ancho: number;
  /** Tiene una herramienta en la mano derecha. */ ocupa: boolean; /** Está quieto: puede plantar los pies. */ quieto: boolean; /** Comiendo, cuánto tiene la mano adelante del pecho. */ sostiene?: number; /** Cuántas veces ya lo repitió: los golpes al aire van una vez para cada lado. */ tanda?: number; /** Está trepado: no se estira en puntas de pie. */ arriba?: boolean; /** Lo que junta, come o usa. */ lleva: string[]; pieza: Pieza | null; reloj: number; /** Acompaña de a poco lo que cambia de golpe de un cuadro al otro, como cuánto se agacha. */ sigue?: (x: number) => number;
}
/** Algo en una mano. "q" y "p": cómo está puesto respecto de esa mano; sin eso, con el largo hacia el pulgar. */
export interface EnMano { que: string; mano: Lado; q?: Q4; p?: V3; k?: number }

/** Cómo estaba el cuerpo antes de empezar a doblarse. */
const B = { cadera: v3(), giro: v3(), espalda: v3() };
/** Baja la cadera "s" (0 parado, 1 en cuclillas) y se inclina. */
function doblar(p: Postura, K: Esqueleto, s: number, baja = 0.6, giro = 0.42, espalda = 0.62, atras = 0.14) {
  const e = K.alto / 0.96; p.cadera.set(B.cadera.x, B.cadera.y - baja * s * e, B.cadera.z - atras * Math.sin(Math.min(1, s * 1.15) * Math.PI * 0.5) * e); p.giro.set(B.giro.x + giro * s, B.giro.y, B.giro.z); p.espalda.set(B.espalda.x + espalda * s, B.espalda.y, B.espalda.z); p.cabeza.set(-0.35 * s, 0, 0); K.tronco(p);
}
/** Lo mínimo que hay que doblarse para que lleguen las manos. */
export function buscar(pone: (s: number) => void, llega: () => boolean): number { pone(0); if (llega()) return 0; let a = 0, b = 1; for (let i = 0; i < 9; i++) { const c = (a + b) / 2; pone(c); if (llega()) b = c; else a = c; } pone(b); return b; }
export const alcanza = (K: Esqueleto, i: Lado, punto: V3, k = 0.93) => K.hombro(i, A).distanceTo(punto) <= (K.alcance + K.hueco) * k;
const A = v3(), F = v3(), T = v3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), REPOSO = manoNueva(), MANO = manoNueva();

/** Planta un pie corrido de donde está parado. */
function plantar(p: Postura, s: Pasos, en: Lugar, i: Lado, x: number, z: number, talon = 0, abre = 0) {
  const m = p.pies[i], f = s.pies[i], k = 1; /* el paso de una pose a la otra lo hace `Enlace` */ s.plantar(f, x, z, en.mira, abre, talon, F, Q2); en.adentro(F); Q2.premultiply(en.inv); const lejos = Math.hypot(F.x - m.p.x, F.z - m.p.z); m.p.lerp(F, k); m.p.y += Math.min(0.09, lejos * 0.4) * Math.sin(Math.PI * k); /* para correrse, se levanta */ m.q.slerp(Q2, k); m.punta = L(m.punta, Math.max(0, talon), k); m.rodilla.lerp(T.set(LADOS[i] * 0.22 + Math.sin(abre), 0, 1), k);
}
/** La mano floja sobre la rodilla del mismo lado. Muy agachado, el hombro queda tan cerca que la mano cuelga por delante. */
export function enRodilla(p: Postura, K: Esqueleto, i: Lado, m: Mano) {
  const l = LADOS[i], H = K.en('pelvis', K.punto('cadera', i)), c = K.rodilla(p, i).lerp(H, 0.14).add(v3(l * 0.01, 0.055, 0.045)), falta = Math.max(0, 0.43 - c.distanceTo(K.hombro(i, A))); c.add(v3(-l * 0.1, -0.8, 0.75).multiplyScalar(falta)); K.agarrar(m, i, c, v3(-l * 0.3, -0.6 - falta * 2, 0.7), v3(-l, 0, -0.1), 0.35); m.codo.set(l, -0.25, -0.3); return m;
}
/** La mano junto a la cintura, donde se guarda lo que se junta. */
function enCintura(K: Esqueleto, i: Lado, m: Mano) { const l = LADOS[i], c = K.en('pelvis', K.punto('pelvis', i).add(v3(l * 0.17, 0.07, 0.15))); K.agarrar(m, i, c, v3(-l * 0.75, -0.35, 0.45), v3(0, 0.6, 1), 0.7); m.codo.set(l * 0.8, -0.1, -1); return m; }
/** Una mano que agarra un mango: los dedos siguen al brazo, para que la muñeca no se quiebre. */
function empunar(K: Esqueleto, m: Mano, i: Lado, punto: V3, eje: V3, cierra = 0.95) { const f = punto.clone().sub(K.hombro(i, A)).normalize(), z = eje.clone().normalize(); f.y -= 0.8 * suave(Math.abs(z.dot(f)), 0.6, 0.95); f.normalize(); /* si la pieza apunta para donde va el brazo, la mano la toma desde arriba: si no, la muñeca se daría vuelta de golpe */ z.addScaledVector(f, -z.dot(f) * 0.5).normalize(); return K.agarrar(m, i, punto, f, z, cierra); }
const acercarMano = (m: Mano, a: Mano, b: Mano, k: number) => { m.p.copy(a.p); m.q.copy(a.q); m.codo.copy(a.codo); m.cierra = a.cierra; return mezclarMano(m, b, k); };

/** Pone al cuerpo a hacer eso. Devuelve lo que se le ve en las manos. */
export function trabajar(p: Postura, K: Esqueleto, s: Pasos, en: Lugar, g: Gesto): EnMano[] {
  B.cadera.copy(p.cadera); B.giro.copy(p.giro); B.espalda.copy(p.espalda);
  switch (g.que) {
    case 'juntar': case 'agarrar': return juntar(p, K, s, en, g);
    case 'golpe': return talar(p, K, s, en, g);
    case 'comer': return comer(p, K, g);
    case 'beber': return beber(p, K, s, en, g);
    case 'lena': return avivar(p, K, s, en, g);
    case 'fabricar': return fabricar(p, K, s, en, g);
    case 'construir': return construir(p, K, s, en, g);
    case 'desarmar': return tirar(p, K, s, en, g);
    default: return [];
  }
}

/** Se agacha, agarra con una mano y se la lleva a la cintura. Si hay más, no termina de pararse. */
function juntar(p: Postura, K: Esqueleto, s: Pasos, en: Lugar, g: Gesto): EnMano[] {
  const i: Lado = g.ocupa || (g.punto.x > 0.12 && g.que === 'juntar') ? IZQ : DER, o = (1 - i) as Lado, l = LADOS[i], { k } = g, alto = g.punto.y, bajo = 1 - suave(alto, 0.35, 0.8), dos = g.que === 'agarrar', e = K.alto / 0.96;
  if (g.quieto) { plantar(p, s, en, i, l * 0.03, -0.17 * bajo * e, 0.62 * bajo, l * 0.12); plantar(p, s, en, o, -l * 0.03, 0.1 * bajo * e, 0.12 * bajo, -l * 0.08); }
  const punto = g.punto.clone(), otro = g.punto.clone(); if (dos) { punto.x += l * 0.1; otro.x -= l * 0.1; } else punto.x += l * 0.02;
  const S = buscar((x) => doblar(p, K, x, L(0.3, 0.57, bajo)), () => alcanza(K, i, punto)), baja = L(0.35, 1, suave(k, 0, 0.4)) * (1 - 0.65 * suave(k, 0.52, 0.98)); doblar(p, K, S * baja, L(0.3, 0.57, bajo)); p.giro.y = B.giro.y - l * 0.16 * baja; p.espalda.y = -l * 0.2 * baja; p.giro.z = l * -0.05 * baja; K.tronco(p);
  // Va por arriba, baja sobre lo que agarra, y vuelve pegada al cuerpo.
  const m = p.manos[i], va = suave(k, 0, 0.4) * (1 - suave(k, 0.5, 0.85)), cierra = suave(k, 0.38, 0.46) * (1 - suave(k, 0.86, 0.97)); enCintura(K, i, REPOSO); if (alto > 0.35) K.agarrar(MANO, i, punto, v3(-l * 0.15, -0.35, 1), v3(-l * 0.35, 1, 0), 1); else K.agarrar(MANO, i, punto, v3(-l * 0.12, -1, 0.35), v3(-l * 0.85, 0.1, 0.5), 1); MANO.codo.set(l * 0.9, 0.25, -0.6);
  acercarMano(m, REPOSO, MANO, va); m.p.y += Math.sin(va * Math.PI) * 0.05; m.cierra = L(0.16, 0.72, cierra);
  const n = p.manos[o]; if (dos) { enCintura(K, o, REPOSO); K.agarrar(MANO, o, otro, v3(l * 0.12, -1, 0.35), v3(l * 0.85, 0.1, 0.5), 1); MANO.codo.set(-l * 0.9, 0.25, -0.6); acercarMano(n, REPOSO, MANO, va); n.cierra = m.cierra; }
  else if (g.ocupa) { K.colgar(p, o, 0.5 + 0.75 * S * baja, 0.22, 0.75, 0.1, 0.1); n.cierra = 0.95; } // la herramienta queda a un costado
  else if (alto > 0.35 && g.ancho > 0) { K.agarrar(MANO, o, v3(-l * 0.2, alto + 0.12, g.punto.z + 0.05), v3(l * 0.1, -0.1, 1), v3(l * 0.2, 1, 0), 0.6); MANO.codo.set(-l, -0.5, -0.3); if (alcanza(K, o, v3(-l * 0.2, alto + 0.12, g.punto.z + 0.05), 1)) acercarMano(n, enRodilla(p, K, o, REPOSO), MANO, suave(k, 0, 0.3) * (1 - suave(k, 0.75, 1))); else enRodilla(p, K, o, n); } // con la otra mano aparta la planta
  else enRodilla(p, K, o, n);
  K.mirarA(p, g.punto.clone().lerp(v3(l * 0.1, 0.75, 0.5), suave(k, 0.55, 0.85)), 0.9); return g.lleva[0] && k > 0.44 && k < 0.9 ? [{ que: g.lleva[0], mano: i, k: 1 - suave(k, 0.78, 0.9) * 0.6 }] : [];
}

// ---------------------------------------------------------------- talar
/** El golpe, por momentos: dónde está la punta de abajo del mango, hacia dónde va el mango y hacia dónde mira el filo; y cómo acompaña el cuerpo. */
interface Momento { g: V3; q: Q4; /** Cadera: costado y adelante. */ x: number; z: number; /** Cuánto gira y se inclina el torso. */ gira: number; lidera: number; cae: number; /** Dónde agarra la mano de arriba. */ corre: number }
const ejes = (d: V3, b: V3) => deEjes(d.normalize(), b.addScaledVector(d, -b.dot(d)).normalize(), new THREE.Quaternion());
const momento = (g: number[], d: number[], b: number[], x: number, z: number, gira: number, lidera: number, cae: number, corre: number): Momento => ({ g: v3(...g), q: ejes(v3(...d), v3(...b)), x, z, gira, lidera, cae, corre });
const LISTO = momento([-0.04, 0.93, 0.3], [-0.42, 0.62, 0.5], [0.45, -0.35, 0.8], -0.01, 0, -0.18, 0, 0.1, 0.04), ATRAS = momento([-0.2, 1.24, 0.2], [-0.62, 0.42, -0.42], [-0.35, 0.2, 0.75], -0.055, -0.05, -0.72, -0.1, 0.0, 0.05), MEDIO = momento([-0.22, 1.06, 0.36], [-0.86, 0.2, 0.36], [0.35, -0.3, 0.85], 0.0, 0.02, -0.28, 0.25, 0.14, -0.02), PEGA = momento([0, 0, 0], [-0.33, -0.12, 0.93], [0.88, -0.32, 0.3], 0.05, 0.075, 0.24, 0.08, 0.27, -0.13);
/** El golpe al aire, sin nada que cortar: una pasada a la altura del pecho, de derecha a izquierda o al revés, con el filo por delante. */
const AIRE = ([1, -1] as const).map((s) => [momento([-0.2, 1, 0.2], [-0.92, 0.2, -0.12], [0.1 * s, 0, s], -0.05, -0.02, -0.72, -0.08 * s, 0.05, 0), momento([-0.02, 0.96, 0.36], [-0.12, 0.06, 1], [s, 0, 0], 0, 0.05, 0, 0.12 * s, 0.14, -0.05), momento([0.2, 1, 0.22], [0.9, 0.16, 0.12], [0.1 * s, 0, -s], 0.05, -0.01, 0.72, 0.06 * s, 0.07, 0)]).map((l, i) => (i ? l.reverse() : l));
/** Largo del hacha en la mano, de su punta de abajo a la cabeza, del mango al filo, y a qué altura del mango va cada mano. */
export const ESCALA_HACHA = 1.15; const MANGO = 0.33 * ESCALA_HACHA, CABEZA = 0.25 * ESCALA_HACHA, FILO = 0.235 * ESCALA_HACHA, ABAJO = 0.075;
const mezclarMomento = (a: Momento, b: Momento, k: number): Momento => ({ g: a.g.clone().lerp(b.g, k), q: a.q.clone().slerp(b.q, k), x: L(a.x, b.x, k), z: L(a.z, b.z, k), gira: L(a.gira, b.gira, k), lidera: L(a.lidera, b.lidera, k), cae: L(a.cae, b.cae, k), corre: L(a.corre, b.corre, k) });
/** Cuándo toca el tronco: tiene que ser el "pega" de `supervivencia.json`, que es cuando la simulación lo cuenta. */
export const GOLPE = 0.55;
function talar(p: Postura, K: Esqueleto, s: Pasos, en: Lugar, g: Gesto): EnMano[] {
  const { k } = g, e = K.alto / 0.96, hay = g.ancho > 0, blanco = hay ? g.punto : v3(0, 0.8, 0.95), C = blanco.clone().add(v3(-0.82 * g.ancho, 0, -0.57 * g.ancho)), pega: Momento = { ...PEGA, g: C.clone().sub(v3(0, MANGO + CABEZA, FILO - 0.035).applyQuaternion(PEGA.q)) }, G = (m: Momento) => (m === pega ? m : { ...m, g: m.g.clone().multiplyScalar(e) });
  // Levanta el hacha tranquilo, la baja cada vez más rápido y la frena el tronco: queda clavada, tiembla y la saca de un tirón.
  let m: Momento; if (!hay) { const [de, medio, a] = AIRE[(g.tanda ?? 0) % 2], w = ((k - 0.32) / 0.32) * 2; m = k < 0.32 ? mezclarMomento(G(LISTO), G(de), suave(k, 0, 0.32)) : w < 1 ? mezclarMomento(G(de), G(medio), w ** 1.6) : w < 2 ? mezclarMomento(G(medio), G(a), 1 - (2 - w) ** 1.6) : mezclarMomento(G(a), G(LISTO), suave(k, 0.68, 1)); }
  else if (k < 0.34) m = mezclarMomento(G(LISTO), G(ATRAS), suave(k, 0, 0.34)); else if (k < GOLPE) { const w = ((k - 0.34) / (GOLPE - 0.34)) ** 1.9; m = w < 0.45 ? mezclarMomento(G(ATRAS), G(MEDIO), w / 0.45) : mezclarMomento(G(MEDIO), pega, (w - 0.45) / 0.55); } else m = mezclarMomento(pega, G(LISTO), suave(k, 0.66, 1));
  if (hay && k > GOLPE && k < 0.7) m.q.multiply(Q.setFromAxisAngle(F.set(1, 0, 0), 0.05 * Math.sin((k - GOLPE) * g.dura * 95) * Math.exp(-(k - GOLPE) * g.dura * 16)));
  const carga = suave(k, 0.3, GOLPE) * (1 - suave(k, 0.68, 1)), atras = suave(k, 0, 0.34) * (1 - suave(k, 0.38, GOLPE)); if (g.quieto) { plantar(p, s, en, IZQ, 0.05, 0.17 * e, 0.16 * atras, 0.12); plantar(p, s, en, DER, 0, -0.33 * e, 0.10 + 0.34 * carga, -0.35); }
  const eje = v3(0, 1, 0).applyQuaternion(m.q), arriba = m.g.clone().addScaledVector(eje, MANGO + m.corre), abajo = m.g.clone().addScaledVector(eje, ABAJO);
  const poner = (x: number) => { doblar(p, K, x, 0.5, 0.62, 0.7, 0.2); p.cadera.x += m.x * e; p.cadera.z += m.z * e; p.cadera.y -= 0.045 * e; p.giro.x += m.cae * 0.45; p.espalda.x += m.cae * 0.55; p.giro.y += m.gira * 0.42 + m.lidera; p.espalda.y = m.gira * 0.58 - m.lidera; p.giro.z -= 0.035 * (m.x / 0.05); K.tronco(p); };
  const bajo = hay ? 1 - suave(g.punto.y, 0.45, 0.7) : 0; if (bajo > 0) { const w = suave(k, 0.1, GOLPE) * (1 - 0.75 * suave(k, 0.66, 1)), a = m; m = pega; const S = buscar(poner, () => alcanza(K, DER, C, 1.55)); m = a; poner(S * bajo * L(0.25, 1, w)); } else poner(0);
  // Si el mango quedó más lejos que los brazos, viene hacia el cuerpo: las dos manos no lo sueltan nunca.
  for (let v = 0; v < 2; v++) for (const [i, q] of [[DER, arriba], [IZQ, abajo]] as [Lado, V3][]) { const h = K.hombro(i, A), d = h.distanceTo(q), sobra = d - (K.brazo + K.antebrazo + K.hueco * 0.6); if (sobra > 0) { F.copy(h).sub(q).multiplyScalar(sobra / d); arriba.add(F); abajo.add(F); } }
  empunar(K, p.manos[DER], DER, arriba, eje).codo.set(-0.75, -0.55, -0.45); empunar(K, p.manos[IZQ], IZQ, abajo, eje).codo.set(0.8, -0.7, -0.15); K.mirarA(p, hay ? C : v3(0.35 * m.gira, 0.95, 1.4), 0.9);
  return [{ que: 'hacha', mano: DER, q: p.manos[DER].q.clone().invert().multiply(m.q), p: v3(0, -m.corre, 0), k: 1 }];
}

// ---------------------------------------------------------------- comer y beber
/** Mientras come, la mano no vuelve a balancearse: espera adelante del pecho el bocado que sigue. "cuanto": de 0, donde la lleva el cuerpo, a 1. */
export function sostener(p: Postura, K: Esqueleto, cuanto: number): void {
  K.agarrar(MANO, DER, K.boca().add(v3(-0.055, -0.27, 0.11)), v3(0.75, 0.3, 0.35), v3(0.15, 1, 0.3), 0.7); MANO.codo.set(-0.7, -1, -0.1); mezclarMano(p.manos[DER], MANO, cuanto); p.manos[DER].cierra = L(p.manos[DER].cierra, 0.75, cuanto);
}
function comer(p: Postura, K: Esqueleto, g: Gesto): EnMano[] {
  const { k } = g, sube = suave(k, 0, 0.32) * (1 - suave(k, 0.78, 1)), muerde = Math.sin(k * g.dura * 17) * suave(k, 0.3, 0.4) * (1 - suave(k, 0.7, 0.8)); p.cabeza.x += 0.1 * sube + 0.035 * muerde; K.tronco(p);
  sostener(p, K, g.sostiene ?? 0); const m = p.manos[DER], c = K.boca().add(v3(-0.015, -0.03, 0.045)); K.agarrar(MANO, DER, c, v3(0.8, 0.35, -0.12), v3(0.1, 1, 0.25), 0.7); MANO.codo.set(-0.7, -1, 0.15); mezclarMano(m, MANO, sube); m.cierra = 0.75; return g.lleva[0] && k < 0.72 ? [{ que: g.lleva[0], mano: DER, k: 1 - 0.65 * suave(k, 0.35, 0.72) }] : [];
}
/** De rodillas: la derecha en el piso y el pie izquierdo adelante. Con "dos", las dos. "t" es cuánto se inclina. */
function arrodillar(p: Postura, K: Esqueleto, s: Pasos, en: Lugar) {
  const e = K.alto / 0.96; plantar(p, s, en, DER, -0.02, -0.52 * e, 1.18, 0); plantar(p, s, en, IZQ, 0.045, 0.27 * e, 0, 0.12); p.pies[DER].rodilla.set(-0.2, -0.15, 1); p.pies[IZQ].rodilla.set(0.3, 0, 1);
  B.cadera.set(0.01, 0.5 * e, -0.03); B.giro.set(0.06, 0, 0); B.espalda.set(0.08, 0, 0);
}
const inclinar = (p: Postura, K: Esqueleto, t: number) => { const e = K.alto / 0.96; p.cadera.set(B.cadera.x, B.cadera.y - 0.035 * t * e, B.cadera.z + 0.05 * t * e); p.giro.set(B.giro.x + 0.66 * t, B.giro.y, B.giro.z); p.espalda.set(B.espalda.x + 0.86 * t, B.espalda.y, B.espalda.z); p.cabeza.set(-0.3 * t, 0, 0); K.tronco(p); };
function beber(p: Postura, K: Esqueleto, s: Pasos, en: Lugar, g: Gesto): EnMano[] {
  const { k } = g; arrodillar(p, K, s, en); const agua = (i: Lado, a = v3()) => a.set(LADOS[i] * 0.05, g.punto.y - 0.03, g.punto.z), S = buscar((t) => inclinar(p, K, t), () => alcanza(K, DER, agua(DER), 1)), baja = suave(k, 0, 0.32) * (1 - suave(k, 0.42, 0.66)), toma = suave(k, 0.5, 0.68) * (1 - suave(k, 0.9, 1)); inclinar(p, K, L(0.25, S, baja));
  // Las dos manos juntas: entran al agua, suben sin volcar y toma.
  p.cabeza.x += 0.05 + 0.3 * toma; K.tronco(p); const boca = K.boca();
  LADOS.forEach((l, n) => { const i = n as Lado, m = p.manos[i]; K.agarrar(MANO, i, agua(i, T), v3(-l * 0.25, L(-0.75, 0.1, suave(k, 0.3, 0.42)), 0.8), v3(l, 0.15, 0.1), 0.35); MANO.codo.set(l, 0.1, -0.5); K.agarrar(REPOSO, i, boca.clone().add(v3(l * 0.042, -0.035, 0.075)), v3(-l * 0.3, L(0.05, 0.4, toma), 0.9), v3(l, 0.1, 0.1), 0.35); REPOSO.codo.set(l * 0.7, -1, 0); acercarMano(m, REPOSO, MANO, baja); });
  if (!toma) K.mirarA(p, g.punto, 0.85 * (1 - suave(k, 0.42, 0.55))); return [];
}

// ---------------------------------------------------------------- fuego, taller y obra
/** Deja un palo en el fuego sin meter las manos. */
function avivar(p: Postura, K: Esqueleto, s: Pasos, en: Lugar, g: Gesto): EnMano[] {
  const { k } = g; plantar(p, s, en, DER, -0.03, -0.18, 0.6, -0.1); plantar(p, s, en, IZQ, 0.03, 0.08, 0.1, 0.08); const punto = v3(0, g.punto.y + 0.24, Math.min(0.66, g.punto.z - 0.24)), S = buscar((x) => doblar(p, K, x), () => alcanza(K, DER, punto)), va = suave(k, 0.05, 0.5) * (1 - suave(k, 0.64, 1)); doblar(p, K, S * L(0.3, 1, va));
  LADOS.forEach((l, n) => { const i = n as Lado, c = K.en('pecho', K.punto('pecho', i).add(v3(l * 0.12, -0.12, 0.3))); empunar(K, REPOSO, i, c, v3(-l, 0.1, 0), 0.8); empunar(K, MANO, i, punto.clone().add(v3(l * 0.13, 0, l * 0.03)), v3(-l, 0, 0), 0.8); acercarMano(p.manos[i], REPOSO, MANO, va); p.manos[i].codo.set(l, -0.35, -0.5); p.manos[i].cierra = L(0.8, 0.2, suave(k, 0.56, 0.64)); });
  K.mirarA(p, g.punto, 0.9); return k < 0.6 && g.lleva[0] ? [{ que: g.lleva[0], mano: DER, p: v3(0, 0.13, 0) }] : [];
}
/** De rodillas: una mano sostiene y la otra pega y ata. Lo que es solo de fibras, o de varas y fibras, se teje: la derecha pasa por arriba y por abajo, y cada tanto tira para apretar. */
function fabricar(p: Postura, K: Esqueleto, s: Pasos, en: Lugar, g: Gesto): EnMano[] {
  const teje = !g.lleva.includes('piedra'), palo = g.lleva.find((q) => material(q).familia === 'rama'), otra = g.lleva.find((q) => q !== palo) ?? 'fibras', largo = palo ? material(palo).largo / 100 : 0;
  arrodillar(p, K, s, en); const t = g.k * g.dura, w = (t % 2.4) / 2.4, ata = teje ? 1 : suave(w, 0.5, 0.56) * (1 - suave(w, 0.94, 1)), pega = Math.abs(Math.sin(t * 7.8)) * (1 - ata), vuelta = t * (teje ? 5.2 : 8.5), tira = teje ? suave(w, 0.7, 0.82) * (1 - suave(w, 0.86, 1)) : 0; inclinar(p, K, 0.36 + 0.03 * Math.sin(t * 2)); const c = v3(0.04, 0.5, 0.42);
  empunar(K, p.manos[IZQ], IZQ, c.clone().add(v3(0.1 + 0.03 * tira, 0, 0)), v3(-1, 0.25, 0.1), 0.9).codo.set(1, -0.4, -0.4); const d = c.clone().add(v3(-0.13 - 0.06 * tira + 0.05 * ata * Math.cos(vuelta) * (1 - tira), L(0.05 + 0.13 * pega, 0.07 * Math.sin(vuelta) * (1 - tira) + 0.03 * tira, ata), 0.0 + 0.06 * ata * Math.cos(vuelta) * (1 - tira))); empunar(K, p.manos[DER], DER, d, v3(0.5, 0.2, 0.9), 0.8).codo.set(-1, 0.1, -0.4); K.mirarA(p, c, 0.9);
  const r: EnMano[] = [palo ? { que: palo, mano: IZQ, k: Math.min(1, 1.15 / largo) } : { que: teje ? 'tejiendo' : otra, mano: IZQ, k: teje ? 1 : 0.8 }]; if (teje) r.push({ que: otra, mano: DER, k: 0.55 }); else if (ata < 0.5) r.push({ que: 'piedra', mano: DER }); return r;
}
/** Tironea con las dos manos para sacar las piezas. */
function tirar(p: Postura, K: Esqueleto, s: Pasos, en: Lugar, g: Gesto): EnMano[] {
  const w = (g.k * g.dura * 1.1) % 1, tira = suave(w, 0.35, 0.6) * (1 - suave(w, 0.75, 1)); plantar(p, s, en, IZQ, 0.04, 0.2, 0, 0.1); plantar(p, s, en, DER, -0.04, -0.16, 0.2 * (1 - tira), -0.2); doblar(p, K, 0.3 - 0.06 * tira, 0.5, 0.75, 0.7, 0.2 + 0.4 * tira);
  LADOS.forEach((l, n) => { const i = n as Lado; empunar(K, p.manos[i], i, v3(l * 0.17, 0.72 + 0.1 * tira, 0.62 - 0.22 * tira), v3(-l, 0.2, 0), 0.9).codo.set(l, -0.4, -0.6); }); K.mirarA(p, v3(0, 0.6, 0.8), 0.9); return [];
}

/** Dónde se agarra una pieza con cada mano, y hacia dónde va el pulgar. Siempre las dos manos en el mismo lugar de la pieza, para que no salten mientras la mueve. */
function agarres(x: Pieza, m: THREE.Matrix4, i: Lado, punto: V3, pulgar: V3, cerca: V3): 'mango' | 'costado' {
  const X = v3().setFromMatrixColumn(m, 0), ancho = X.length(), l = LADOS[i]; X.divideScalar(ancho); const s = Math.sign(v3().setFromMatrixColumn(x.fin, 0).x || 1), c = x.caja.getCenter(v3()).applyMatrix4(m);
  if (x.clase === 'piedra') { const r = (x.caja.max.x - x.caja.min.x) * ancho * 0.5; punto.copy(c).add(v3(l * (r - 0.02), 0, 0)); pulgar.set(0, 0.9, 0.35); return 'costado'; }
  const medio = ((x.caja.max.x - x.caja.min.x) * ancho) / 2, corre = entre(cerca.clone().sub(c).dot(X), -Math.max(0, medio - 0.32), Math.max(0, medio - 0.32)); punto.copy(c).addScaledVector(X, corre + l * s * Math.min(0.23, medio * 0.8)); pulgar.copy(X).multiplyScalar(-l * s);
  if (x.clase === 'hoja') { // del borde que le queda más cerca
    const Z = v3().setFromMatrixColumn(m, 2), Y = v3().setFromMatrixColumn(m, 1), hz = (x.caja.max.z - x.caja.min.z) / 2, hy = (x.caja.max.y - x.caja.min.y) / 2, W = hz * Z.length() > hy * Y.length() ? Z.multiplyScalar(hz * 0.85) : Y.multiplyScalar(hy * 0.85); if (W.dot(F.copy(cerca).sub(c)) < 0) W.negate(); punto.add(W);
  }
  return 'mango';
}
/** Lleva la pieza con las dos manos hasta su lugar, y la calza, la golpea o la ata. Lo bajo se hace de rodillas. */
function construir(p: Postura, K: Esqueleto, s: Pasos, en: Lugar, g: Gesto): EnMano[] {
  const { k, pieza: x } = g, que = g.cosa, r: EnMano[] = [], final = v3(), dedo = v3(), cerca = v3(0, 1.15, 0.35);
  if (!x) { // sin pieza: preparar el suelo o encender
    arrodillar(p, K, s, en);
    if (que === 'encender') {
      const t = k * g.dura, sopla = suave(k, 0.68, 0.78), c = v3(0, L(0.36, 0.17, (t * 0.9) % 1), Math.min(0.82, g.punto.z)); inclinar(p, K, L(0.72, 1, sopla)); LADOS.forEach((l, n) => { const i = n as Lado, m = p.manos[i], f = Math.sin(t * 24) * 0.055 * l; K.agarrar(MANO, i, v3(l * 0.012, c.y + 0.1, c.z + f), v3(0, -0.15, 1), v3(0, 1, 0.1), 0.06); MANO.codo.set(l, -0.3, -0.3); K.agarrar(REPOSO, i, v3(l * 0.15, 0.12, c.z - 0.06), v3(-l * 0.4, -0.2, 0.9), v3(0, 1, 0), 0.3); REPOSO.codo.set(l, 0.2, -0.3); acercarMano(m, MANO, REPOSO, sopla); });
      K.mirarA(p, v3(0, 0.08, c.z), 0.95); return sopla < 0.5 ? [{ que: 'ramita-larga', mano: DER, q: Q2.copy(p.manos[DER].q).invert().clone(), p: v3(0, -0.06, 0), k: 0.55 }] : [];
    }
    const w = g.reloj * 1.5, c = v3(0, 0.04, Math.min(0.62, g.punto.z)), S = buscar((t) => inclinar(p, K, t), () => alcanza(K, DER, c)); inclinar(p, K, S * (0.92 + 0.08 * Math.sin(w * 6.283)));
    LADOS.forEach((l, n) => { const i = n as Lado, f = (w + i * 0.5) * 6.283; K.agarrar(p.manos[i], i, v3(l * (0.1 + 0.05 * Math.sin(f)), 0.045 + 0.07 * Math.max(0, Math.sin(f)), c.z + 0.04 + 0.13 * Math.cos(f)), v3(-l * 0.1, -0.8, 0.45), v3(-l, 0, 0.3), 0.5); p.manos[i].codo.set(l, 0.3, -0.5); }); K.mirarA(p, c, 0.95); return r;
  }
  agarres(x, x.fin, DER, final, dedo, cerca); const bajo = final.y < 0.62 && !g.arriba, puesta = que === 'apoyar' ? 0.64 : 0.56, suelta = suave(k, que === 'apoyar' ? 0.74 : puesta, que === 'apoyar' ? 0.92 : puesta + 0.08); const cerca2 = g.arriba ? 0.4 : 1; /* sobre la pendiente del techo no separa los pies: el de atrás no llegaría */ if (bajo) arrodillar(p, K, s, en); else if (g.quieto) { plantar(p, s, en, IZQ, 0.04, 0.12 * cerca2, 0, 0.1); plantar(p, s, en, DER, -0.04, -0.12 * cerca2, 0.12 * cerca2, -0.2); }
  const P: [V3, V3] = [v3(), v3()], U: [V3, V3] = [v3(), v3()], clase = agarres(x, x.m, DER, P[0], U[0], cerca); agarres(x, x.m, IZQ, P[1], U[1], cerca); const medio = P[0].clone().add(P[1]).multiplyScalar(0.5), arriba = suave(medio.y, 0.8, 1.25), pone = (t: number) => (bajo ? inclinar(p, K, t) : doblar(p, K, t, 0.42 * (1 - arriba), L(0.62, 0.42, arriba), L(0.62, 0.26, arriba)));
  // A lo que está alto se estira sin agacharse. Si ni así llega, lo empuja desde lo más cerca que puede.
  const llega = () => alcanza(K, DER, P[0], 0.9) && alcanza(K, IZQ, P[1], 0.9), lejos = () => K.hombro(DER, A).distanceTo(P[0]) + K.hombro(IZQ, A).distanceTo(P[1]); let dobla = buscar(pone, llega); if (!llega()) { let d = 1e9; for (let t = 0; t <= 10; t++) { pone(t / 10); const x = lejos(); if (x < d - 0.004) { d = x; dobla = t / 10; } } } pone(g.sigue ? g.sigue(dobla) : dobla);
  if (!bajo) { const falta = suave(medio.y, 1.5, 1.95) * 0.055; if (falta > 0 && g.quieto && !g.arriba) { p.cadera.y += falta; for (const i of [DER, IZQ]) plantar(p, s, en, i, LADOS[i] * 0.04, i ? 0.12 : -0.12, 0.42 * (falta / 0.055), LADOS[i] * 0.15); K.tronco(p); } }
  LADOS.forEach((l, n) => { const i = n as Lado, m = p.manos[i]; if (clase === 'costado') K.agarrar(m, i, P[i], v3(-l * 0.15, -0.4, 0.9), U[i], 0.3); else empunar(K, m, i, P[i], U[i], x.clase === 'hoja' ? 0.72 : 0.88); m.codo.set(l, bajo ? -0.15 : -0.6, -0.45); });
  if (que === 'martillar' || que === 'atar') {
    // Una mano la sostiene; la otra le pega con una piedra o le da vueltas a la atadura.
    const veces = Math.max(1, Math.round(g.dura * 0.4 * 2.2)), t = suave(k, puesta - 0.06, puesta + 0.12), c = P[0].clone().lerp(P[1], 0.35); if (c.distanceTo(K.hombro(DER, A)) > K.alcance * 0.95) c.sub(A).setLength(K.alcance * 0.95).add(A);
    if (t > 0) { const w = (k - puesta) / (0.96 - puesta); if (que === 'martillar') { const golpe = Math.max(0, Math.sin((w * veces - 0.06) * Math.PI * 2)); empunar(K, MANO, DER, c.clone().add(v3(-0.05, 0.1 + 0.17 * golpe, -0.07 - 0.07 * golpe)), v3(0.7, 0.35, 0.4), 0.8); if (t > 0.5) r.push({ que: 'piedra', mano: DER, k: 0.5 }); } else { const f = w * 6.283 * veces; empunar(K, MANO, DER, c.clone().add(v3(0.02 * Math.sin(f), 0.085 * Math.cos(f), -0.05 - 0.05 * Math.sin(f))), v3(0.4, 0.8, 0.3), 0.75); } MANO.codo.set(-1, -0.15, -0.4); mezclarMano(p.manos[DER], MANO, t); }
  } else if (suelta > 0) LADOS.forEach((_, n) => { const i = n as Lado; if (bajo) enRodilla(p, K, i, MANO); else enCintura(K, i, MANO); mezclarMano(p.manos[i], MANO, suelta * 0.8); p.manos[i].cierra = 0.3; });
  K.mirarA(p, medio, 0.9); return r;
}
/** De qué forma se agarra una pieza. */
export const claseDe = (palo: boolean, piedra: boolean, fondo: number): Pieza['clase'] => (piedra ? 'piedra' : palo && fondo < 3 ? 'palo' : 'hoja');
