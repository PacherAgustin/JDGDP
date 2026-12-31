import * as THREE from 'three';
import { material, receta } from '../sim/cosas';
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
  /** Tiene una herramienta en la mano derecha. */ ocupa: boolean; /** Está quieto: puede plantar los pies. */ quieto: boolean; /** Comiendo, cuánto tiene la mano adelante del pecho. */ sostiene?: number; /** Está trepado: no se estira en puntas de pie. */ arriba?: boolean; /** Lo que junta, come o usa. */ lleva: string[]; pieza: Pieza | null; reloj: number; /** Acompaña de a poco lo que cambia de golpe de un cuadro al otro, como cuánto se agacha. */ sigue?: (x: number) => number;
}
/** Algo en una mano. "q" y "p": cómo está puesto respecto de esa mano; sin eso, con el largo hacia el pulgar. */
export interface EnMano { que: string; mano: Lado; q?: Q4; p?: V3; k?: number; /** No está en la mano: parado en el piso, ahí. */ piso?: V3; /** Qué parte está hecha, de 0 a 1. */ hecho?: number }

/** Cómo estaba el cuerpo antes de empezar a doblarse. */
const B = { cadera: v3(), giro: v3(), espalda: v3() };
/** Baja la cadera "s" (0 parado, 1 en cuclillas) y se inclina. */
function doblar(p: Postura, K: Esqueleto, s: number, baja = 0.6, giro = 0.42, espalda = 0.62, atras = 0.14) {
  const e = K.alto / 0.96; p.cadera.set(B.cadera.x, B.cadera.y - baja * s * e, B.cadera.z - atras * Math.sin(Math.min(1, s * 1.15) * Math.PI * 0.5) * e); p.giro.set(B.giro.x + giro * s, B.giro.y, B.giro.z); p.espalda.set(B.espalda.x + espalda * s, B.espalda.y, B.espalda.z); p.cabeza.set(-0.35 * s, 0, 0); K.tronco(p);
}
/** Lo mínimo que hay que doblarse para que lleguen las manos. */
export function buscar(pone: (s: number) => void, llega: () => boolean): number { pone(0); if (llega()) return 0; let a = 0, b = 1; for (let i = 0; i < 9; i++) { const c = (a + b) / 2; pone(c); if (llega()) b = c; else a = c; } pone(b); return b; }
export const alcanza = (K: Esqueleto, i: Lado, punto: V3, k = 0.93) => K.hombro(i, A).distanceTo(punto) <= (K.alcance + K.hueco) * k;
/** El mayor de los dos, sin quiebre al pasar de uno al otro. */
const suaveMas = (a: number, b: number, r: number) => { const h = Math.max(0, r - Math.abs(a - b)) / r; return Math.max(a, b) + h * h * r * 0.25; };
const A = v3(), F = v3(), T = v3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), REPOSO = manoNueva(), MANO = manoNueva();

/** Planta un pie corrido de donde está parado. */
function plantar(p: Postura, s: Pasos, en: Lugar, i: Lado, x: number, z: number, talon = 0, abre = 0) {
  const m = p.pies[i], f = s.pies[i], k = 1; /* el paso de una pose a la otra lo hace `Enlace` */ s.plantar(f, x, z, en.mira, abre, talon, F, Q2); en.adentro(F); Q2.premultiply(en.inv); const lejos = Math.hypot(F.x - m.p.x, F.z - m.p.z); m.p.lerp(F, k); m.p.y += Math.min(0.09, lejos * 0.4) * Math.sin(Math.PI * k); /* para correrse, se levanta */ m.q.slerp(Q2, k); m.punta = L(m.punta, Math.max(0, talon), k); m.rodilla.lerp(T.set(LADOS[i] * 0.22 + Math.sin(abre), 0, 1), k);
}
/** La mano floja sobre la rodilla del mismo lado. Muy agachado, el hombro queda tan cerca que la mano cuelga por delante. */
export function enRodilla(p: Postura, K: Esqueleto, i: Lado, m: Mano) {
  const l = LADOS[i], H = K.en('pelvis', K.punto('cadera', i)), c = K.rodilla(p, i).lerp(H, 0.14).add(v3(l * 0.01, 0.055, 0.045)), falta = Math.max(0, 0.43 - c.distanceTo(K.hombro(i, A))); c.add(v3(-l * 0.1, -0.8, 0.75).multiplyScalar(falta)); K.agarrar(m, i, c, v3(-l * 0.3, -0.6 - falta * 2, 0.7), v3(-l, 0, -0.1), 0.35); m.codo.set(l, -0.25, -0.3); return m;
}
/** Ninguna mano pasa por adentro de los muslos ni de la panza: al cruzarlos, los rodea por afuera. */
export function librarManos(p: Postura, K: Esqueleto, corre: number[], dt: number) {
  K.tronco(p); const pelvis = K.en('pelvis', K.punto('pelvis', 0)), pecho = K.en('pecho', K.punto('pecho', 0)); pelvis.x = pecho.x = (pelvis.x + pecho.x) / 2;
  p.manos.forEach((m, n) => { { const h = K.hombro(n as Lado, v3()), d = m.p.distanceTo(h), tope = K.alcance * 0.995; if (d > tope) m.p.sub(h).multiplyScalar(tope / d).add(h); } const era = m.p.clone(), hueco = v3(0, -0.07, 0).applyQuaternion(m.q).add(m.p), l = LADOS[n], saca = (a: V3, b: V3, r: number, x: number, y: number, z: number) => { const d = b.clone().sub(a), u = entre(hueco.clone().sub(a).dot(d) / d.lengthSq(), 0, 1), q = hueco.clone().sub(a.clone().addScaledVector(d, u)), lejos = q.length(); if (lejos >= r) return; q.add(v3(x, y, z).multiplyScalar(0.25)).normalize().multiplyScalar(r - lejos); hueco.add(q); m.p.add(q); };
    for (let v = 0; v < 3; v++) { for (const o of [DER, IZQ]) saca(K.en('pelvis', K.punto('cadera', o)), K.rodilla(p, o), 0.1, 0, 0.16, 0.05); saca(pelvis, pecho, 0.125, l * 0.05, 0, 0.1); }
    m.p.sub(era); const c = v3().fromArray(corre, n * 3).lerp(m.p, 1 - Math.exp(-dt * 45)); c.toArray(corre, n * 3); m.p.copy(era).add(c); }); // se aparta de a poco, sin saltar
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
  else if (alto > 0.35 && g.ancho > 0) { K.agarrar(MANO, o, v3(-l * 0.2, alto + 0.12, g.punto.z + 0.05), v3(l * 0.1, -0.1, 1), v3(l * 0.2, 1, 0), 0.6); MANO.codo.set(-l, -0.5, -0.3); const llega = 1 - suave(K.hombro(o, A).distanceTo(v3(-l * 0.2, alto + 0.12, g.punto.z + 0.05)) / (K.alcance + K.hueco), 0.92, 1.08); acercarMano(n, enRodilla(p, K, o, REPOSO), MANO, llega * suave(k, 0, 0.3) * (1 - suave(k, 0.75, 1))); } // con la otra mano aparta la planta
  else enRodilla(p, K, o, n);
  K.mirarA(p, g.punto.clone().lerp(v3(l * 0.1, 0.75, 0.5), suave(k, 0.55, 0.85)), 0.9); return g.lleva[0] && k > 0.44 && k < 0.9 ? [{ que: g.lleva[0], mano: i, k: 1 - suave(k, 0.78, 0.9) * 0.6 }] : [];
}

// ---------------------------------------------------------------- talar
/**
 * El golpe, por momentos: dónde está la punta de abajo del mango, hacia dónde va el mango y hacia dónde mira el filo; y cómo acompaña el cuerpo.
 * Las posturas y los tiempos están calcados, cuadro por cuadro, de hacheros de verdad (video "An Ax to Grind", del Servicio Forestal de Estados Unidos, de dominio público):
 * el hacha descansa abajo, con una mano junto a la cabeza y la otra en la punta; sube por el costado; al bajar arrancan la cadera y las rodillas, el tronco las sigue y el hacha llega última, mientras la mano de arriba corre por el mango hasta la otra.
 */
interface Momento { /** Cuándo, y si ahí se frena de golpe. */ t: number; seco?: boolean; g: V3; q: Q4; /** Cadera: costado, alto y adelante. */ x: number; y: number; z: number; /** Cuánto gira y se inclina el torso, y cuánto se adelanta la cadera a los hombros. */ gira: number; lidera: number; cae: number; /** Dónde agarra la mano de arriba. */ corre: number }
const ejes = (d: V3, b: V3) => deEjes(d.normalize(), b.addScaledVector(d, -b.dot(d)).normalize(), new THREE.Quaternion());
const momento = (t: number, g: number[], d: number[], b: number[], [x, y, z]: number[], gira: number, lidera: number, cae: number, corre: number, seco = false): Momento => ({ t, seco, g: v3(...g), q: ejes(v3(...d), v3(...b)), x, y, z, gira, lidera, cae, corre });
/** Largo del hacha en la mano, de su punta de abajo a la cabeza, del mango al filo, y a qué altura del mango va cada mano. */
export const ESCALA_HACHA = 1.15; const MANGO = 0.33 * ESCALA_HACHA, CABEZA = 0.25 * ESCALA_HACHA, FILO = 0.235 * ESCALA_HACHA, ABAJO = 0.075;
/** Cuándo toca el tronco: tiene que ser el "pega" de `supervivencia.json`, que es cuando la simulación lo cuenta. */
export const GOLPE = 0.55;
const DESCANSO = (t: number) => momento(t, [0.06, 0.84, 0.3], [-0.72, -0.12, 0.62], [0.3, -0.85, 0.4], [-0.005, -0.045, 0.01], -0.1, 0, 0.2, 0.06);
/** El hachazo: siempre del mismo lado, de la derecha y de arriba, como corta quien ya eligió por dónde. */
const HACHAZO = [DESCANSO(0), momento(0.15, [0, 0.96, 0.27], [-0.95, 0.22, 0.05], [0.15, -0.2, 0.95], [-0.045, -0.02, -0.02], -0.46, -0.08, 0.06, 0.055), momento(0.34, [-0.26, 1.4, 0.14], [-0.42, 0.72, -0.55], [-0.1, 0.55, 0.8], [-0.075, 0.02, -0.06], -0.92, -0.14, -0.08, -0.02), momento(0.455, [-0.2, 1.13, 0.33], [-0.8, 0.55, 0.05], [0.4, 0.2, 0.85], [-0.005, -0.06, 0.015], -0.42, 0.34, 0.13, -0.09), momento(GOLPE, [0, 0, 0], [-0.33, -0.12, 0.93], [0.88, -0.32, 0.3], [0.06, -0.115, 0.08], 0.28, 0.06, 0.28, -0.17, true)];
/** Después de pegar: queda clavada un instante, hace palanca para sacarla y vuelve al descanso con la mano otra vez arriba. */
const SACA: ((pega: Momento) => Momento)[] = [(m) => ({ ...m, t: 0.66, seco: false }), (m) => ({ ...m, t: 0.75, seco: false, g: m.g.clone().add(v3(-0.015, 0.05, -0.035)), q: m.q.clone().multiply(Q.setFromAxisAngle(F.set(1, 0, 0), 0.16)), y: m.y + 0.025, z: m.z - 0.03, gira: m.gira - 0.14, cae: m.cae - 0.04, corre: -0.1 }), () => DESCANSO(1)];
/** El golpe al aire, sin nada que cortar: la misma pasada, del mismo lado, que sigue de largo a la altura del pecho. */
const AIRE = [DESCANSO(0), momento(0.15, [0, 0.96, 0.27], [-0.95, 0.22, 0.05], [0.15, -0.2, 0.95], [-0.045, -0.02, -0.02], -0.46, -0.08, 0.06, 0.055), momento(0.34, [-0.2, 1.2, 0.18], [-0.72, 0.45, -0.52], [-0.2, 0.3, 0.92], [-0.065, 0, -0.04], -0.82, -0.12, -0.02, -0.01), momento(0.5, [-0.03, 0.98, 0.37], [-0.14, 0.02, 1], [1, -0.15, 0], [0.005, -0.07, 0.05], 0, 0.2, 0.18, -0.12), momento(0.66, [0.17, 0.98, 0.25], [0.9, 0.1, 0.25], [0.3, -0.1, -0.95], [0.055, -0.035, 0], 0.78, 0.06, 0.1, -0.09), DESCANSO(1)];
/** Pasa por los momentos sin frenar en cada uno, como un movimiento seguido: solo se frena de golpe en el que es "seco". */
function recorrer(l: Momento[], t: number): Momento {
  let i = 0; while (i < l.length - 2 && t >= l[i + 1].t) i++; const a = l[i], b = l[i + 1], h = b.t - a.t, u = entre((t - a.t) / h, 0, 1), u2 = u * u, u3 = u2 * u, A0 = 2 * u3 - 3 * u2 + 1, A1 = u3 - 2 * u2 + u, B0 = 1 - A0, B1 = u3 - u2, z = l[i - 1], y = l[i + 2];
  const de = (f: (m: Momento) => number) => { const va = f(a), vb = f(b), d = (vb - va) / h, sale = !z || a.seco ? 0 : frenada((va - f(z)) / (a.t - z.t), d), entra = b.seco ? d * 1.75 : !y ? 0 : frenada(d, (f(y) - vb) / (y.t - b.t)); return A0 * va + A1 * h * sale + B0 * vb + B1 * h * entra; };
  const s = (m: Momento) => (m.q.dot(a.q) < 0 ? -1 : 1), q = new THREE.Quaternion(de((m) => m.q.x * s(m)), de((m) => m.q.y * s(m)), de((m) => m.q.z * s(m)), de((m) => m.q.w * s(m))).normalize();
  return { t, g: v3(de((m) => m.g.x), de((m) => m.g.y), de((m) => m.g.z)), q, x: de((m) => m.x), y: de((m) => m.y), z: de((m) => m.z), gira: de((m) => m.gira), lidera: de((m) => m.lidera), cae: de((m) => m.cae), corre: de((m) => m.corre) };
}
/** A qué velocidad pasa por un momento: si ahí cambia de sentido, se frena; si no, el medio de las dos, sin pasarse. */
const frenada = (a: number, b: number) => (a * b <= 0 ? 0 : (2 * a * b) / (a + b));
function talar(p: Postura, K: Esqueleto, s: Pasos, en: Lugar, g: Gesto): EnMano[] {
  const { k } = g, e = K.alto / 0.96, hay = g.ancho > 0, C = hay ? g.punto.clone().add(v3(-0.82 * g.ancho, 0, -0.57 * g.ancho)) : v3(), l = hay ? HACHAZO : AIRE, medir = (m: Momento): Momento => ({ ...m, g: m.g.clone().multiplyScalar(e) });
  let todo: Momento[], pega: Momento | null = null; if (hay) { const u = l[l.length - 1]; pega = { ...u, g: C.clone().sub(v3(0, MANGO + CABEZA, FILO - 0.035).applyQuaternion(u.q)) }; const x = pega, fin = SACA.map((f) => f(x)); fin[2] = medir(fin[2]); todo = [...l.slice(0, -1).map(medir), pega, ...fin]; } else todo = l.map(medir);
  const m = recorrer(todo, k); if (hay && k > GOLPE && k < 0.72) m.q.multiply(Q.setFromAxisAngle(F.set(1, 0, 0), 0.05 * Math.sin((k - GOLPE) * g.dura * 95) * Math.exp(-(k - GOLPE) * g.dura * 16)));
  // El peso va del pie de atrás, al levantarla, al de adelante, al pegar.
  const carga = suave(k, 0.36, GOLPE) * (1 - suave(k, 0.72, 1)), atras = suave(k, 0.08, 0.34) * (1 - suave(k, 0.36, 0.5)); if (g.quieto) { plantar(p, s, en, IZQ, 0.05, 0.18 * e, 0.14 * atras, 0.14); plantar(p, s, en, DER, -0.03, -0.3 * e, 0.08 + 0.42 * carga, -0.38); }
  const eje = v3(0, 1, 0).applyQuaternion(m.q), arriba = m.g.clone().addScaledVector(eje, MANGO + m.corre), abajo = m.g.clone().addScaledVector(eje, ABAJO);
  const poner = (x: number, y = m) => { doblar(p, K, x, 0.5, 0.62, 0.7, 0.2); p.cadera.x += y.x * e; p.cadera.z += y.z * e; p.cadera.y += (y.y - 0.035) * e; p.giro.x += y.cae * 0.45; p.espalda.x += y.cae * 0.6; p.giro.y += y.gira * 0.42 + y.lidera; p.espalda.y = y.gira * 0.58 - y.lidera; p.giro.z -= 0.6 * y.x; K.tronco(p); };
  const bajo = pega ? 1 - suave(g.punto.y, 0.45, 0.7) : 0; if (bajo > 0) { const w = suave(k, 0.1, GOLPE) * (1 - 0.75 * suave(k, 0.66, 1)), S = buscar((x) => poner(x, pega!), () => alcanza(K, DER, C, 1.55)); poner(S * bajo * L(0.25, 1, w)); } else poner(0);
  // Si el mango quedó más lejos que los brazos, viene hacia el cuerpo: las dos manos no lo sueltan nunca.
  for (let v = 0; v < 2; v++) for (const [i, q] of [[DER, arriba], [IZQ, abajo]] as [Lado, V3][]) { const h = K.hombro(i, A), d = h.distanceTo(q), sobra = d - (K.brazo + K.antebrazo + K.hueco * 0.6); if (sobra > 0) { F.copy(h).sub(q).multiplyScalar(sobra / d); arriba.add(F); abajo.add(F); } }
  empunar(K, p.manos[DER], DER, arriba, eje).codo.set(-0.75, -0.55, -0.45); empunar(K, p.manos[IZQ], IZQ, abajo, eje).codo.set(0.8, -0.7, -0.15); K.mirarA(p, hay ? C : v3(0.35 * m.gira, 0.95, 1.4), 0.75);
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
/** Cuánto más alto está el suelo donde apoya la punta de ese pie que donde está el cuerpo: en una cuesta, la cadera acompaña. */
const pendiente = (p: Postura, K: Esqueleto, i: Lado) => entre(p.pies[i].p.y - K.m.pierna.tobillo * Math.cos(1.18) - K.m.pierna.bola * Math.sin(1.18), -0.12, 0.3);
/** De rodillas: la derecha en el piso y el pie izquierdo adelante. Con "dos", las dos. "t" es cuánto se inclina. */
function arrodillar(p: Postura, K: Esqueleto, s: Pasos, en: Lugar) {
  const e = K.alto / 0.96; plantar(p, s, en, DER, -0.02, -0.52 * e, 1.18, 0); plantar(p, s, en, IZQ, 0.045, 0.27 * e, 0, 0.12); p.pies[DER].rodilla.set(-0.2, -0.15, 1); p.pies[IZQ].rodilla.set(0.3, 0, 1);
  B.cadera.set(0.01, 0.5 * e + pendiente(p, K, DER), -0.03); B.giro.set(0.06, 0, 0); B.espalda.set(0.08, 0, 0);
}
const inclinar = (p: Postura, K: Esqueleto, t: number) => { const e = K.alto / 0.96; p.cadera.set(B.cadera.x, B.cadera.y - 0.035 * t * e, B.cadera.z + 0.05 * t * e); p.giro.set(B.giro.x + 0.66 * t, B.giro.y, B.giro.z); p.espalda.set(B.espalda.x + 0.86 * t, B.espalda.y, B.espalda.z); p.cabeza.set(-0.3 * t, 0, 0); K.tronco(p); };
function beber(p: Postura, K: Esqueleto, s: Pasos, en: Lugar, g: Gesto): EnMano[] {
  const { k } = g, parado = g.punto.y > 0.28; // metido en el agua no se arrodilla: se dobla y la levanta con las manos
  if (parado) { plantar(p, s, en, DER, 0.02, -0.06, 0, 0.1); plantar(p, s, en, IZQ, 0.02, 0.1, 0, 0.1); B.cadera.copy(p.cadera); B.cadera.y -= 0.06; B.giro.set(0.04, 0, 0); B.espalda.set(0.08, 0, 0); } else arrodillar(p, K, s, en); const agua = (i: Lado, a = v3()) => a.set(LADOS[i] * 0.05, g.punto.y - 0.03, g.punto.z), S = 1.25 * buscar((t) => inclinar(p, K, t * 1.25), () => alcanza(K, DER, agua(DER), 1)), baja = suave(k, 0, 0.32) * (1 - suave(k, 0.42, 0.66)), toma = suave(k, 0.5, 0.68) * (1 - suave(k, 0.9, 1)); inclinar(p, K, L(0.25, S, baja));
  // Las dos manos juntas: entran al agua, suben sin volcar y toma.
  p.cabeza.x += 0.05 + 0.3 * toma; K.tronco(p); const boca = K.boca(), orilla = (i: Lado) => { const h = K.hombro(i, A), q = agua(i, T), d = h.distanceTo(q), tope = (K.alcance + K.hueco) * 0.98; return d > tope ? q.sub(h).multiplyScalar(tope / d).add(h) : q; };
  LADOS.forEach((l, n) => { const i = n as Lado, m = p.manos[i]; K.agarrar(MANO, i, orilla(i), v3(-l * 0.25, L(-0.75, 0.1, suave(k, 0.3, 0.42)), 0.8), v3(l, 0.15, 0.1), 0.35); MANO.codo.set(l, 0.1, -0.5); K.agarrar(REPOSO, i, boca.clone().add(v3(l * 0.042, -0.035, 0.075)), v3(-l * 0.3, L(0.05, 0.4, toma), 0.9), v3(l, 0.1, 0.1), 0.35); REPOSO.codo.set(l * 0.7, -1, 0); acercarMano(m, REPOSO, MANO, baja); });
  const mira = 0.85 * (1 - suave(k, 0.32, 0.62)); if (mira > 0) K.mirarA(p, g.punto, mira); return [];
}

// ---------------------------------------------------------------- fuego, taller y obra
/**
 * Echa leña con una pierna adelante y la otra rodilla baja, sin meter las manos en las llamas. Un palo largo lo lleva como una lanza, al costado del cuerpo: la derecha atrás empuja y la izquierda adelante lo guía.
 * Lo corto lo deja con la derecha, estirándose, y la izquierda se apoya en la rodilla. Al soltarlo retira las manos enseguida y echa la cabeza un poco para atrás, por el calor.
 */
function avivar(p: Postura, K: Esqueleto, s: Pasos, en: Lugar, g: Gesto): EnMano[] {
  const { k } = g, e = K.alto / 0.96, que = g.lleva[0], medio = que ? material(que).largo / 200 : 0.2, largo = suave(medio, 0.24, 0.42), va = suave(k, 0.02, 0.36) * (1 - suave(k, 0.7, 1)), mete = suave(k, 0.34, 0.56), suelta = suave(k, 0.57, 0.63), saca = suave(k, 0.6, 0.74);
  plantar(p, s, en, DER, -0.03, -0.2 * e, 0.62, -0.14); plantar(p, s, en, IZQ, 0.03, 0.1 * e, 0.06, 0.1);
  const fuego = v3(0, g.punto.y + 0.2, g.punto.z), eje = v3(0.2, L(-0.75, -0.52, largo), 1).normalize(), der = fuego.clone().addScaledVector(eje, -(medio + 0.12)); der.z = Math.min(der.z, 0.66 * e); if (largo > 0) { der.y = L(der.y, Math.max(der.y, 0.42 * e), largo); der.x = L(der.x, Math.min(der.x, -0.24), largo); der.z = Math.max(der.z, L(der.z, 0.1, largo)); }
  der.addScaledVector(eje, -0.16 * (1 - mete)).add(v3(-0.02, 0.1, -0.16).multiplyScalar(saca));
  const S = buscar((x) => doblar(p, K, x), () => alcanza(K, DER, der)); doblar(p, K, Math.max(S, 0.66) * va, 0.6, 0.36, 0.5); p.espalda.y += (0.12 * mete - 0.1 * largo * (1 - mete)) * va; p.espalda.x -= 0.12 * saca * va; K.tronco(p);
  const toma = (i: Lado, c: V3, cierra: number) => { empunar(K, MANO, i, c, eje, cierra); if (largo > 0) { const f = c.clone().sub(K.hombro(i, A)).normalize(); K.agarrar(MANO, i, c, f.addScaledVector(eje, -f.dot(eje) * largo).normalize(), eje, cierra); } }; toma(DER, der, 0.9); acercarMano(p.manos[DER], K.agarrar(REPOSO, DER, K.en('pecho', K.punto('pecho', DER).add(v3(-0.1, -0.34, 0.12))), v3(0.1, -1, 0.35), v3(0.3, 0, 1), 0.8), MANO, va); p.manos[DER].codo.set(-1, -0.2, L(-0.4, -0.9, largo)); p.manos[DER].cierra = L(0.88, 0.2, suelta);
  if (largo > 0.5) { const izq = der.clone().addScaledVector(eje, Math.min(0.36, medio * 0.8)); izq.y = Math.max(izq.y, 0.16); toma(IZQ, izq.add(v3(0.02, 0, 0)), 0.75); } else enRodilla(p, K, IZQ, MANO);
  acercarMano(p.manos[IZQ], K.agarrar(REPOSO, IZQ, K.en('pecho', K.punto('pecho', IZQ).add(v3(0.12, -0.36, 0.08))), v3(-0.1, -1, 0.3), v3(-0.3, 0, 1), 0.3), MANO, va); p.manos[IZQ].codo.set(1, -0.3, -0.4); /* va y vuelve sin pasar por el muslo: a la rodilla, por afuera; al palo, por arriba */ { const arco = Math.sin(Math.PI * va); if (largo > 0.5) p.manos[IZQ].p.add(v3(0, 0.15 * arco, 0.09 * arco)); else p.manos[IZQ].p.x += 0.1 * arco; } if (largo > 0.5) p.manos[IZQ].cierra = L(0.75, 0.2, suelta);
  K.mirarA(p, g.punto, 0.9 - 0.35 * saca); return k < 0.6 && que ? [{ que, mano: DER, p: v3(0, 0.13, 0) }] : [];
}
// Fabricar: cada cosa con su postura, sacadas de fotos y videos de gente que trabaja en el suelo: el que talla apoya el trabajo en el muslo de la pierna levantada, el que teje se sienta sobre los talones con el tejido en la falda, y lo grande se arma parado adelante.
/** Sentado sobre los talones, con las dos rodillas en el piso. */
function sobreTalones(p: Postura, K: Esqueleto, s: Pasos, en: Lugar) {
  const e = K.alto / 0.96; LADOS.forEach((l, n) => { const i = n as Lado; plantar(p, s, en, i, l * 0.015, -0.43 * e, 1.18, l * 0.12); p.pies[i].rodilla.set(l * 0.42, -0.2, 1); }); B.cadera.set(0, 0.32 * e + (pendiente(p, K, DER) + pendiente(p, K, IZQ)) / 2, -0.27 * e); B.giro.set(0.02, 0, 0); B.espalda.set(0.06, 0, 0);
}
/** Un golpe corto: sube frenando y cae de golpe. "u", de 0 a 1. */
const golpecito = (u: number) => (u < 0.68 ? Math.sin((u / 0.68) * Math.PI * 0.5) ** 2 : 1 - ((u - 0.68) / 0.32) ** 2);
/** Va, está y vuelve: 1 entre "b" y "c". */
const rato = (k: number, a: number, b: number, c: number, d: number) => suave(k, a, b) * (1 - suave(k, c, d));
function fabricar(p: Postura, K: Esqueleto, s: Pasos, en: Lugar, g: Gesto): EnMano[] {
  const r = receta(g.cosa!), como = r.postura ?? 'tallar', palo = g.lleva.find((q) => material(q).familia === 'rama'), fibras = g.lleva.find((q) => q !== palo && q !== 'piedra') ?? 'fibras', cose = { p, K, s, en, g, t: g.k * g.dura, e: K.alto / 0.96, palo, fibras, da: Object.keys(r.da)[0] };
  return como === 'tejer' ? tejer(cose) : como === 'armar' ? armar(cose) : tallar(cose);
}
interface Obrero { p: Postura; K: Esqueleto; s: Pasos; en: Lugar; g: Gesto; t: number; e: number; palo?: string; fibras: string; da: string }
/** La mano que da vueltas con la fibra alrededor de algo, y cada tanto tira para apretar. */
const vueltas = (t: number, eje: V3, r: number, tira: number): V3 => { const a = t * 6.4, u = v3(0, 1, 0).addScaledVector(eje, -eje.y).normalize(), w = v3().crossVectors(eje, u); return u.multiplyScalar(r * Math.cos(a) * (1 - tira) + 0.02 * tira).addScaledVector(w, r * Math.sin(a) * (1 - tira)); };
/** Una rodilla en el piso y el trabajo sobre el otro muslo: saca lascas a la piedra, la calza en el mango, la ata dando vueltas y al final la mira. */
function tallar({ p, K, s, en, g, t, e, palo, fibras, da }: Obrero): EnMano[] {
  const { k } = g, calza = suave(k, 0.38, 0.46), ata = suave(k, 0.5, 0.57), mira = suave(k, 0.88, 0.95), busca = rato(k, 0.31, 0.36, 0.365, 0.42), otra = rato(k, 0.46, 0.505, 0.51, 0.56), u = (t % 0.56) / 0.56, golpe = golpecito(u) * (1 - suave(k, 0.29, 0.33)), pega = (1 - suave(u, 0, 0.12)) * (1 - suave(k, 0.29, 0.33)), tira = rato(k, 0.78, 0.81, 0.85, 0.88);
  arrodillar(p, K, s, en); inclinar(p, K, 0.34 + 0.02 * Math.sin(t * 1.9) + 0.03 * pega + 0.3 * busca + 0.22 * otra - 0.16 * mira - 0.05 * tira); p.espalda.y = -0.1 * calza + 0.16 * busca - 0.2 * otra; K.tronco(p);
  const c = v3(0.07, 0.6, 0.4).multiplyScalar(e), eje = v3(-1, L(0.15, 0.3, calza), 0.18).lerp(v3(-0.75, 0.62, 0.2), mira).normalize();
  // La izquierda sostiene: la piedra contra el muslo, después el mango; en el medio la deja en el piso y levanta lo otro.
  const izq = c.clone().add(v3(0.035, 0, 0)).lerp(c.clone().add(v3(0.13 + 0.03 * tira, 0, -0.02)), calza).lerp(v3(0.1, 0.62, 0.46).multiplyScalar(e), mira).lerp(v3(0.3, 0.17, 0.42).multiplyScalar(e), busca); empunar(K, p.manos[IZQ], IZQ, izq, eje.clone().lerp(v3(-1, 0.2 + 0.35 * Math.sin(t * 2.1), 0.1), 1 - calza), 0.88).codo.set(0.9, -0.45, -0.4);
  const cuello = izq.clone().addScaledVector(eje, L(0.2, 0.25, ata)), der = c.clone().add(v3(-0.085 - 0.07 * golpe, 0.085 + 0.12 * golpe, 0.02 + 0.05 * golpe)).lerp(cuello.clone().add(v3(-0.02, 0.03, 0)), calza).lerp(cuello.clone().add(vueltas(t, eje, 0.062, tira)).add(v3(-0.09 * tira, 0, -0.02)), ata).lerp(cuello.clone().add(v3(-0.04, -0.055, -0.03)), mira).lerp(v3(-0.27, 0.2, 0.36).multiplyScalar(e), otra);
  empunar(K, p.manos[DER], DER, der, v3(0.55, 0.25, 0.8), L(0.85, 0.6, mira)).codo.set(-1, L(-0.1, -0.35, calza) - 0.5 * mira, -0.45);
  K.mirarA(p, c.clone().lerp(cuello, calza).lerp(v3(0.3, 0.05, 0.42), busca * 0.8).lerp(v3(-0.25, 0.05, 0.4), otra * 0.8), 0.92); const l: EnMano[] = [];
  l.push(k < 0.362 ? { que: 'piedra', mano: IZQ, k: 0.95, p: v3(0, 0.045, 0) } : k < 0.508 ? { que: palo ?? da, mano: IZQ } : { que: da, mano: IZQ, p: v3(0, -0.02, 0) }); if (k < 0.508) l.push({ que: 'piedra', mano: DER, k: k < 0.36 ? 0.75 : 0.9, p: v3(0, 0.04, 0) }); else if (mira < 0.4) l.push({ que: fibras, mano: DER, k: 0.5 }); return l;
}
/** Sobre los talones, con el tejido en la falda: una mano sostiene, la otra pasa por arriba y por abajo, tira para apretar, y cada tanto lo levanta y lo mira. */
function tejer({ p, K, s, en, g, t, e, fibras }: Obrero): EnMano[] {
  const w = (t % 2.3) / 2.3, tira = rato(w, 0.58, 0.68, 0.74, 0.86), busca = rato(w, 0.86, 0.93, 0.94, 1), a = t * 5.2, sube = rato(g.k, 0.42, 0.48, 0.55, 0.61) + suave(g.k, 0.9, 0.96); sobreTalones(p, K, s, en); inclinar(p, K, 0.34 + 0.02 * Math.sin(t * 1.7) - 0.05 * tira - 0.12 * sube); p.espalda.y = 0.07 * Math.sin(t * 0.8) - 0.06 * tira; p.giro.z = 0.02 * Math.sin(t * 0.8); K.tronco(p);
  const c = v3(0.02, 0.43 + 0.15 * sube, 0.2).multiplyScalar(e); empunar(K, p.manos[IZQ], IZQ, c.clone().add(v3(0.105 + 0.035 * tira, 0.012 * Math.sin(t * 2.6), 0)), v3(-0.9, 0.35, 0.25), 0.85).codo.set(1, -0.35, -0.35);
  const d = c.clone().add(v3(-0.1 + 0.05 * Math.cos(a) - 0.09 * tira, 0.03 + 0.055 * Math.sin(a) * (1 - tira) + 0.05 * tira, 0.02 + 0.045 * Math.cos(a) * (1 - tira))).lerp(c.clone().add(v3(-0.19, -0.1, 0.05)), busca * (1 - sube)); empunar(K, p.manos[DER], DER, d, v3(0.5, 0.3, 0.85), 0.75).codo.set(-1, -0.25, -0.35); K.mirarA(p, c, 0.95);
  return [{ que: fibras === 'corteza' ? 'tejiendo-morral' : 'tejiendo', mano: IZQ, k: L(0.45, 1.05, suave(g.k, 0, 0.9)) }, ...(sube < 0.5 ? [{ que: fibras, mano: DER, k: 0.45 } as EnMano] : [])];
}
/** Lo grande se arma parado en el piso, adelante: primero junta las varas y las ata, después va de nudo en nudo sosteniéndolo de arriba, y al final lo sacude para ver si aguanta. */
const NUDOS: [number, number][] = [[-0.13, 0.42], [0.02, 0.3], [-0.14, 0.2], [0.05, 0.4], [-0.1, 0.32], [-0.02, 0.16]];
function armar({ p, K, s, en, g, t, e, palo, fibras, da }: Obrero): EnMano[] {
  const { k } = g, arma = suave(k, 0.24, 0.32), fin = suave(k, 0.88, 0.93), DUR = 1.35, n = Math.floor(t / DUR), w = (t % DUR) / DUR, va = suave(w, 0, 0.26), tira = rato(w, 0.76, 0.84, 0.88, 0.99), A0 = NUDOS[(n + NUDOS.length - 1) % NUDOS.length], B0 = NUDOS[n % NUDOS.length], x = L(A0[0], B0[0], va), y = L(A0[1], B0[1], va), sacude = fin * Math.sin(t * 13) * 0.018;
  arrodillar(p, K, s, en); inclinar(p, K, 0.42 + 0.28 * suave(0.45 - y, 0, 0.3) * arma + 0.02 * Math.sin(t * 1.8) - 0.03 * tira); p.espalda.y = 0.35 * x; K.tronco(p); const z = 0.56 * e;
  const izq = v3(0.1, 0.56, z - 0.04).lerp(v3(0.137 + sacude, 0.475, z - 0.04), arma); empunar(K, p.manos[IZQ], IZQ, izq, v3(-0.25, 1, 0.1).lerp(v3(-1, 0.1, 0), arma), 0.9).codo.set(1, -0.7, -0.3);
  const nudo = v3(x, y, z - 0.13).lerp(v3(0.04, 0.42, z - 0.04), 1 - arma), der = nudo.add(vueltas(t, arma > 0.5 ? v3(0.3, 0.2, 1).normalize() : v3(-0.2, 1, 0).normalize(), 0.045, tira)).add(v3(-0.07 * tira, 0.03 * tira, -0.05 * tira)).lerp(v3(-0.15 + sacude, 0.5, z - 0.04), fin); empunar(K, p.manos[DER], DER, der, v3(0.6, 0.45, 0.6), 0.75).codo.set(-1, -0.15, -0.4); K.mirarA(p, v3(x * 0.6, L(0.42, y, arma), z), 0.9);
  const l: EnMano[] = [k < 0.29 ? { que: palo ?? da, mano: IZQ, k: 0.6 } : fin > 0 ? { que: da, mano: IZQ, piso: v3(sacude, 0, z + 0.06) } : { que: `armando-${da}`, mano: IZQ, piso: v3(0, 0, z + 0.06), hecho: suave(k, 0.27, 0.88) }]; if (k > 0.29) return fin < 0.5 ? [...l, { que: fibras, mano: DER, k: 0.45 }] : l; return [...l, { que: fibras, mano: DER, k: 0.45 }];
}
/** Por dónde va lo colgado cuando se lo saca: de donde estaba, por el costado derecho, hasta el suelo de adelante. "w" de 0 a 1. Devuelve hacia dónde mira. */
export function caminoBolsa(w: number, de: V3, piso: number, sale: V3): number { const a0 = Math.atan2(de.x, de.z), g0 = a0 > 0 && a0 > 2.6 ? a0 - 2 * Math.PI : a0, g = g0 * (1 - w), r = L(Math.hypot(de.x, de.z), 0.5, suave(w, 0.3, 1)) + 0.2 * Math.sin(Math.PI * Math.min(1, w * 1.1)); sale.set(Math.sin(g) * r, L(de.y, piso, suave(w, 0.25, 1)) + 0.05 * Math.sin(Math.PI * w), Math.cos(g) * r); return g; }
/** Cuánto del camino hizo la bolsa en ese momento de sacársela. */ export const viajeBolsa = (k: number): number => suave(k, 0.14, 0.72);
/** Se la saca, la apoya adelante y la abre; para ponérsela, lo mismo al revés. "de": dónde la lleva puesta; "alto": lo que mide. */
export function sacarBolsa(p: Postura, K: Esqueleto, s: Pasos, en: Lugar, k: number, de: V3, alto: number, espalda: boolean, reloj: number) {
  B.cadera.copy(p.cadera); B.giro.copy(p.giro); B.espalda.copy(p.espalda); const e = K.alto / 0.96, w = viajeBolsa(k), baja = k > DE_RODILLAS, abre = suave(k, 0.7, 0.96), q = v3(); caminoBolsa(w, de, 0, q);
  if (baja) { arrodillar(p, K, s, en); inclinar(p, K, 0.3 + 0.12 * abre); p.espalda.y = -0.12 * (1 - abre); } else { p.giro.y -= 0.2 * suave(k, 0, 0.3); p.espalda.x += 0.12 * suave(k, 0, 0.4); p.espalda.y -= 0.2 * suave(k, 0.05, 0.35); } K.tronco(p);
  caminoBolsa(w, K.en(espalda ? 'pecho' : 'pelvis', de.clone()), 0, q); // la lleva puesta: al agacharse, baja con el cuerpo
  // Las manos van primero a la correa; la derecha acompaña a la bolsa por el costado y al final las dos abren la boca.
  const boca = q.clone().setY(q.y + alto * 0.93); LADOS.forEach((l, n) => { const i = n as Lado, toma = suave(k, 0, 0.22), /* cuánto pasó de la correa a la boca, dando la vuelta por afuera del hombro */ va = suave(k, i === DER ? 0.24 : 0.42, i === DER ? 0.5 : 0.72), hombro = K.hombro(espalda || i === DER ? i : DER, v3()).add(v3(l * 0.02, -0.16 * e, 0.23 * e)), a = hombro.lerp(boca.clone().add(v3(l * 0.03, 0, -0.03)), va).add(v3(l * 0.24, -0.1, 0.12).multiplyScalar(Math.sin(Math.PI * va))).lerp(boca.clone().add(v3(l * 0.13, 0.01 - (i === DER ? 0.1 * abre * (0.6 + 0.4 * Math.sin(reloj * 7)) : 0), -0.02)), abre);
    empunar(K, MANO, i, a, v3(-l * 0.8, 0.3, 0.4), 0.75).codo.set(l * 1.4, -0.35, 0.1 - 0.3 * abre); mezclarMano(p.manos[i], MANO, toma); });
  K.mirarA(p, boca.setZ(Math.max(0.25, boca.z)), 0.5 + 0.4 * abre);
}
/** Desde ahí se arrodilla. */ export const DE_RODILLAS = 0.34;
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
  if (x.clase === 'hoja') { // del borde que le va a quedar más cerca al ponerla: si lo eligiera en cada momento, las manos saltarían de un borde al otro
    const Z = v3().setFromMatrixColumn(m, 2), Y = v3().setFromMatrixColumn(m, 1), hz = (x.caja.max.z - x.caja.min.z) / 2, hy = (x.caja.max.y - x.caja.min.y) / 2, W = hz * Z.length() > hy * Y.length() ? Z.multiplyScalar(hz * 0.85) : Y.multiplyScalar(hy * 0.85); const porZ = W === Z, wf = v3().setFromMatrixColumn(x.fin, porZ ? 2 : 1); if (wf.dot(F.copy(cerca).sub(x.caja.getCenter(v3()).applyMatrix4(x.fin))) < 0) W.negate(); punto.add(W);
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
  const P: [V3, V3] = [v3(), v3()], U: [V3, V3] = [v3(), v3()], clase = agarres(x, x.m, DER, P[0], U[0], cerca); agarres(x, x.m, IZQ, P[1], U[1], cerca); /* lo que recién saca lo tiene adelante, nunca metido en la panza */ for (const q of P) if (Math.abs(q.x) < 0.34) q.z = suaveMas(q.z, 0.2, 0.08); const medio = P[0].clone().add(P[1]).multiplyScalar(0.5), arriba = suave(medio.y, 0.8, 1.25), pone = (t: number) => (bajo ? inclinar(p, K, t) : doblar(p, K, t, 0.42 * (1 - arriba), L(0.62, 0.42, arriba), L(0.62, 0.26, arriba)));
  // A lo que está alto se estira sin agacharse. Si ni así llega, lo empuja desde lo más cerca que puede.
  const llega = () => alcanza(K, DER, P[0], 0.9) && alcanza(K, IZQ, P[1], 0.9), lejos = () => K.hombro(DER, A).distanceTo(P[0]) + K.hombro(IZQ, A).distanceTo(P[1]); let dobla = buscar(pone, llega); if (!llega()) { let d = 1e9; for (let t = 0; t <= 10; t++) { pone(t / 10); const x = lejos(); if (x < d - 0.004) { d = x; dobla = t / 10; } } } pone(g.sigue ? g.sigue(dobla) : dobla);
  if (!bajo) { const falta = suave(medio.y, 1.5, 1.95) * 0.055; if (falta > 0 && g.quieto && !g.arriba) { p.cadera.y += falta; for (const i of [DER, IZQ]) plantar(p, s, en, i, LADOS[i] * 0.04, i ? 0.12 : -0.12, 0.42 * (falta / 0.055), LADOS[i] * 0.15); K.tronco(p); } }
  for (const i of [DER, IZQ]) { const h = K.hombro(i, A), d = h.distanceTo(P[i]), tope = K.alcance + K.hueco * 0.6; if (d > tope) P[i].sub(h).multiplyScalar(tope / d).add(h); } // lo que queda más lejos que el brazo lo empuja desde donde llega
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
