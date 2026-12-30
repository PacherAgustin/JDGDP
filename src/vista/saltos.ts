import * as THREE from 'three';
import type { Arriba } from '../sim/relieve';
import { type Esqueleto, LADOS, manoNueva, mezclarMano, type Postura } from './cuerpo';
import { alcanza, buscar, enRodilla } from './gestos';
import { type Lugar, suave } from './posturas';

/**
 * Las posturas de saltar, caer, treparse y bajar. Parten de cómo dejó al cuerpo `andar` y cambian lo que haga falta.
 * Al treparse, las manos y los pies van a lugares de verdad de la piedra o del techo, que salen de `relieve.ts`, y el cuerpo sube entre ellos.
 */
type Lado = 0 | 1;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), L = THREE.MathUtils.lerp, X = v3(1), EJE_Y = v3(0, 1), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), M = manoNueva(), A = v3();
/** Lo que da la pierna estirada, con el tobillo. */
const parado = (K: Esqueleto) => (K.m.pierna.muslo + K.m.pierna.canilla) * 0.985 + K.m.pierna.tobillo;

/** Dobla las rodillas con los pies donde están: al prepararse para saltar y al caer. "k" de 0 a 1. */
export function agachar(p: Postura, K: Esqueleto, k: number, corre: number, brazos: number, t = k) { // "t": cuánto se inclina el tronco, que al caer se dobla un poco después que las piernas
  if (k <= 0.001) return; const e = K.alto / 0.96; p.cadera.y -= L(0.25, 0.13, corre) * k * e; p.cadera.z -= 0.07 * k * (1 - corre) * e; p.giro.x += 0.34 * t * (1 - 0.4 * corre); p.espalda.x += 0.3 * t; p.cabeza.x -= 0.4 * t; K.tronco(p);
  // Los brazos van para atrás a tomar impulso; al caer, se abren para el equilibrio.
  LADOS.forEach((l, n) => { const i = n as Lado; K.colgar({ ...p, manos: [M, M] } as unknown as Postura, i, brazos > 0 ? -0.75 : 0.5, brazos > 0 ? 0.2 : 0.55, 0.5, 0.2); mezclarMano(p.manos[i], M, Math.min(1, t * 1.1) * (1 - 0.5 * corre)); void l; });
}

export interface Vuelo { /** De 0, recién despegado, a 1, por tocar el suelo. */ va: number; /** Cuánto venía corriendo, de 0 a 1. */ corre: number; /** Qué pierna va adelante. */ delante: Lado }
/** En el aire: estira la pierna que empujó, recoge las dos y las adelanta para caer. */
export function volar(p: Postura, K: Esqueleto, v: Vuelo) {
  const e = K.alto / 0.96, { va, corre } = v, alto = parado(K), junta = Math.sin(Math.PI * Math.min(1, Math.max(0, va))), empuja = 1 - suave(va, 0, 0.3), cae = suave(va, 0.55, 1);
  p.cadera.set(0, alto * (1 - 0.012 * junta), 0); p.giro.set(L(0.08, 0.2, corre) + 0.12 * junta - 0.06 * cae, 0, 0); p.espalda.set(L(0.02, 0.1, corre) + 0.2 * junta, 0, 0); p.cabeza.set(-p.giro.x * 0.6 - 0.05 + 0.18 * cae, 0, 0); p.rola = 0; K.tronco(p);
  p.pies.forEach((f, i) => {
    const l = LADOS[i], prima = i === v.delante, largo = K.m.pierna.muslo + K.m.pierna.canilla;
    // Parado sube las rodillas a la par. Corriendo va de una zancada: una pierna adelante y la otra atrás.
    const z = L(-0.05 * empuja + 0.1 * junta + 0.1 * cae, prima ? 0.16 + 0.34 * junta + 0.12 * cae : -0.46 * (1 - 0.35 * cae) + 0.02 * junta, corre) * e, sube = L(0.27 * junta, prima ? 0.12 + 0.2 * junta - 0.1 * cae : 0.12 + 0.2 * suave(va, 0, 0.5) * (1 - 0.2 * cae), corre) * e;
    f.p.set(l * 0.095, K.m.pierna.tobillo + sube, z); const H = K.en('pelvis', K.punto('cadera', i as Lado)), d = A.subVectors(f.p, H), m = largo * 0.995; if (d.length() > m) f.p.copy(H).addScaledVector(d.normalize(), m);
    const punta = L(0.75 * empuja + 0.3 * junta - 0.12 * cae, prima ? 0.1 * junta - 0.16 * cae : 0.95 - 0.25 * cae, corre); f.q.setFromAxisAngle(X, punta); f.punta = 0; f.rodilla.set(l * 0.14, 0.15, 1);
  });
  // Los brazos suben con el impulso y se abren al caer. Corriendo van cruzados con las piernas.
  const arriba = L(1.75 * (1 - 0.55 * suave(va, 0.35, 1)), 0.5, corre); LADOS.forEach((l, n) => { const i = n as Lado, w = i === v.delante ? -1 : 1; K.colgar(p, i, arriba + corre * w * 0.75, L(0.28 + 0.3 * cae, 0.35 + 0.15 * junta, corre), L(0.55, 1.05, corre), 0.1); p.manos[i].cierra = 0.35; void l; });
}

export interface Trepada {
  /** De 0, abajo, a 1, arriba. */ w: number; sube: boolean; /** De abajo a arriba: este, sur y altura. */ abajo: number[]; arriba: number[]; /** Lo que tiene arriba dónde agarrarse. */ piso: Arriba; /** Es una pendiente, como un techo: va de a pasos, con manos y pies. */ cuesta: boolean;
  suelo: (e: number, s: number) => number; /** Le da peso a la altura de la cadera, que se mide desde el cuerpo: sube y baja sin saltos. Va antes de poner las manos. */ pesa: (y: number) => number;
}
/** Si esa mano llega de verdad hasta ahí: de 1 a 0 en los últimos centímetros. */
const llega = (K: Esqueleto, i: Lado, m: typeof M) => 1 - suave(K.hombro(i, A).distanceTo(m.p) - (K.brazo + K.antebrazo), -0.1, 0.03);
/** Se sube apoyando las manos en el borde y después los pies, de a uno. Bajar es lo mismo al revés: de cara a la piedra. */
export function trepar(p: Postura, K: Esqueleto, en: Lugar, t: Trepada) {
  const { abajo: a, arriba: b, w } = t, dx = b[0] - a[0], ds = b[1] - a[1], largo = Math.hypot(dx, ds) || 1e-3, ux = dx / largo, us = ds / largo, e = K.alto / 0.96, pie = K.m.pierna.tobillo, alto = parado(K);
  const altura = (r: number, l: number) => { const x = a[0] + ux * r + us * l, s = a[1] + us * r - ux * l; return t.piso.apoyo(x, s); };
  /** Un punto a "r" metros del pie de la subida y "l" hacia la izquierda, a esa altura, visto desde el cuerpo. */
  const punto = (r: number, l: number, y: number, v = v3()) => en.adentro(v.set(a[0] + ux * r + us * l, y, a[1] + us * r - ux * l)), rumbo = Q2.setFromAxisAngle(EJE_Y, Math.atan2(ux, us) - en.mira).clone(), frente = v3(0, 0, 1).applyQuaternion(rumbo), izq = v3(1, 0, 0).applyQuaternion(rumbo);
  const pisa = (i: Lado, r: number, y: number, levanta: number, punta: number) => { const f = p.pies[i], l = LADOS[i] * 0.11; punto(r, l, y + pie + levanta, f.p); f.q.copy(rumbo).multiply(Q.setFromAxisAngle(X, punta)); f.punta = 0; f.rodilla.copy(frente).multiplyScalar(1).addScaledVector(izq, LADOS[i] * 0.45).setY(0.25); };
  const cuelgan = () => LADOS.forEach((_, i) => { K.colgar(p, i as Lado, 0.12, 0.14, 0.3).cierra = 0.3; });
  let r0 = Math.hypot(en.o.x - a[0], en.o.z - a[1]); const lleva = en.o.y;
  if (t.cuesta) {
    // Pasos de unos 35 centímetros: el pie de un lado va con la mano del otro.
    const Z = 0.36, u = r0 / Z, paso = (fase: number) => { const f = u + fase, n = Math.floor(f), q = f - n; const de = Math.max(0, (n - fase) * Z), a = Math.max(0, (n + 1 - fase) * Z); return { r: L(de, a, suave(q, 0.5, 1)), alza: Math.sin(Math.PI * suave(q, 0.4, 1)), de, a, sube: suave(q, 0.38, 0.86) }; }, piso = (r: number, l: number) => Math.max(altura(Math.min(r, largo), l) ?? -1e9, t.suelo(a[0] + ux * r, a[1] + us * r)), echado = suave(w, 0.02, 0.2) * (1 - suave(w, 0.82, 1)), baja = 0.17 * echado * e;
    p.cadera.copy(punto(r0 - 0.1 * echado, 0, lleva + alto - baja)); p.cadera.y = t.pesa(p.cadera.y); p.giro.set(0.3 * echado, 0, 0); p.espalda.set(0.34 * echado, 0, 0); p.cabeza.set(-0.3 * echado, 0, 0); p.rola = 0; K.tronco(p); cuelgan();
    LADOS.forEach((l, n) => {
      const i = n as Lado, f = paso(i ? 0.5 : 0), fin = suave(w, 0.88, 1), rf = L(f.r, r0, fin), y = L(L(piso(f.de, l * 0.11), piso(f.a, l * 0.11), f.sube), piso(rf, l * 0.11), fin), medio = piso(rf, l * 0.11), antes = piso(rf - 0.1, l * 0.11), empina = Math.max(0, Math.min(2, ((altura(rf + 0.1, l * 0.11) ?? 2 * medio - antes) - antes) / 0.2)); pisa(i, rf, y, 0.09 * f.alza * (1 - fin) + Math.min(0.12, Math.max(0, empina - 0.695) * 0.1), -Math.min(0.6, Math.atan(empina))); /* el pie se inclina con la pendiente hasta donde da el tobillo */ // de una pisada a la otra, sin seguir el escalón del borde
      const g = paso(i ? 0 : 0.5), donde = (r: number) => altura(r, l * 0.2) ?? altura(Math.min(r, largo), l * 0.1), da = (r: number) => { const y = donde(r); return y !== null && K.hombro(i, A).distanceTo(punto(r, l * 0.2, y + 0.04)) < (K.brazo + K.antebrazo) * 0.97; }; if (echado < 0.01) return;
      let rm = Math.min(largo + 0.12, Math.max(0.5, g.r + 0.52)); if (!da(rm)) { /* se agarra de lo más lejos que da el brazo, en vez de soltarse */ let c = Math.min(rm, r0 + 0.1); for (let q = 0, paso = rm - c; q < 7; q++) { paso /= 2; if (da(c + paso)) c += paso; } rm = c; } const ym = donde(rm); if (ym === null) return; K.agarrar(M, i, punto(rm, l * 0.2, ym + 0.04 + 0.08 * g.alza), frente.clone().setY(0.75), izq.clone().multiplyScalar(-l), 0.55); M.codo.copy(izq).multiplyScalar(l * 0.7).setY(-0.8); mezclarMano(p.manos[i], M, echado * llega(K, i, M));
    }); K.mirarA(p, punto(r0 + 0.7, 0, lleva + 1.2), 0.7); return;
  }
  // El borde de la piedra: el primer lugar firme viniendo de abajo.
  let rb = largo; for (let r = 0; r < largo; r += 0.02) if (altura(r, 0) !== null) { rb = r; break; } const hb = altura(Math.min(largo, rb + 0.08), 0) ?? b[2], h = hb - a[2], bajo = h < 0.62 * e, D = Math.min(largo, rb + 0.13);
  // Por dónde va cada pie: [desde, hasta, a cuántos metros, a qué altura].
  const camino = (i: Lado): number[][] => i ? (bajo ? [[0.4, 0.66, D, 1], [0.8, 0.98, largo, 1]] : [[0.55, 0.8, D, 1], [0.86, 0.99, largo, 1]]) : bajo ? [[0.16, 0.4, D, 1], [0.72, 0.9, largo, 1]] : [[0.16, 0.36, Math.max(0.05, rb - 0.13), 0.45], [0.4, 0.62, D, 1], [0.78, 0.93, largo, 1]];
  const pies = ([0, 1] as Lado[]).map((i) => { let r = 0, y = t.suelo(a[0] + us * LADOS[i] * 0.11, a[1] - ux * LADOS[i] * 0.11), alza = 0, dedos = 0; for (const [d, q, rr, k] of camino(i)) { const v = suave(w, d, q); if (v <= 0) break; const yy = k < 1 ? a[2] + h * k : altura(rr, LADOS[i] * 0.11) ?? altura(rr, 0) ?? b[2], pasa = Math.max(y, yy) + 0.05; alza = v < 1 ? Math.max(0, pasa - L(y, yy, v)) * Math.sin(Math.PI * v) : 0; dedos = k < 1 ? 0.45 * v : dedos * (1 - v); r = L(r, rr, v); y = L(y, yy, v); } return { r, y, alza, dedos }; });
  // La cadera va entre los pies que cargan, y nunca más arriba de lo que da la pierna.
  const alta = bajo ? 0 : suave(h, 0.5 * e, 0.7 * e), doblado = suave(w, 0.03, 0.22) * (1 - suave(w, 0.74, 1)) * L(0.45, 1, alta), // a lo bajo se sube de un paso, sin las manos
     rc = r0 - 0.05 * doblado; let yc = lleva + alto - (0.12 + 0.12 * Math.min(1, h)) * doblado * e; for (const [i, f] of pies.entries()) { const carga = i ? 1 - (bajo ? suave(w, 0.32, 0.5) : suave(w, 0.44, 0.62)) : bajo ? suave(w, 0.24, 0.42) : suave(w, 0.5, 0.64); yc = L(yc, Math.min(yc, f.y + Math.sqrt(Math.max(0.05, alto * alto - (rc - f.r) ** 2))), carga); yc = Math.max(yc, f.y + 0.42 * e); }
  p.cadera.copy(punto(rc, 0, yc)); p.cadera.y = t.pesa(p.cadera.y); p.rola = 0;
  // La espalda va lo más derecha posible: se inclina lo justo para que las manos lleguen al borde, y al hacer fuerza.
  const borde = (i: Lado) => { const l = LADOS[i], rm = Math.min(largo + 0.05, rb + 0.1); return punto(rm, l * 0.21, (altura(rm, l * 0.19) ?? altura(rm, l * 0.1) ?? hb) + 0.035); }, manos = [borde(0), borde(1)], apoya = suave(w, 0.04, 0.18) * (1 - suave(w, 0.48, 0.64)) * alta, fuerza = bajo ? suave(w, 0.26, 0.42) * (1 - suave(w, 0.56, 0.78)) : suave(w, 0.42, 0.56) * (1 - suave(w, 0.62, 0.84));
  const inclina = (x: number) => { const s = 0.1 * doblado + 0.15 * fuerza + 0.25 * x; p.giro.set(s, 0, 0); p.espalda.set(s * 1.05, 0, 0); p.cabeza.set(-0.8 * s, 0, 0); K.tronco(p); }, S = apoya > 0.01 ? buscar(inclina, () => alcanza(K, 0, manos[0], 0.97) && alcanza(K, 1, manos[1], 0.97)) : 0; inclina(S * apoya); cuelgan(); pies.forEach((f, i) => pisa(i as Lado, f.r, f.y, f.alza, f.dedos));
  // A lo bajo se sube de un paso: un pie arriba, la mano en esa rodilla, y empuja.
  if (bajo && fuerza > 0.01 && h > 0.24) { enRodilla(p, K, 0, M); M.p.y += 0.015; mezclarMano(p.manos[0], M, fuerza * suave(h, 0.24, 0.36)); K.colgar(p, 1, -0.35 * fuerza + 0.12, 0.2, 0.5).cierra = 0.4; }
  LADOS.forEach((l, n) => { const i = n as Lado; if (apoya < 0.01) return; K.agarrar(M, i, manos[i], frente.clone().setY(-0.12), izq.clone().multiplyScalar(-l), 0.16); M.codo.copy(izq).multiplyScalar(l).setY(0.1).addScaledVector(frente, -0.8); mezclarMano(p.manos[i], M, apoya * llega(K, i, M)); });
  // Con la cara hacia donde va: adelante y en diagonal para abajo, a donde va a pisar, por más que el tronco se incline. Bajando mira más hacia sus pies.
  const ojo = K.boca(); K.mirarA(p, ojo.clone().addScaledVector(frente, 1.4).add(v3(0, -1.4 * L(L(0.6, t.sube ? 0.42 : 0.85, suave(w, 0.05, 0.4)), 0.12, suave(w, 0.8, 1)))), 1);
}
