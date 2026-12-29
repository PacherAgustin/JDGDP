import * as THREE from 'three';
import type { Sexo } from '../sim/juego';
import { HUESOS, LADOS, LETRA, MEDIDAS } from './cuerpo';

/**
 * La forma del personaje: el muñeco de cabeza redonda, hecho por código y sin fotos.
 * Todo son tubos: anillos puestos uno detrás de otro, y cada uno dice de qué hueso cuelga. Donde hay una articulación, los anillos van juntos y se reparten entre los dos huesos: así dobla sin quebrarse ni achicarse.
 * La piel y la ropa son mallas aparte sobre los mismos huesos: una prenda nueva es una lista más de anillos.
 * Las medidas salen de `src/datos/cuerpo.json`. x hacia la izquierda del personaje, y hacia arriba, z hacia adelante.
 */
type V3 = THREE.Vector3; type Pesos = Record<string, number>;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), suave = THREE.MathUtils.smoothstep, L = THREE.MathUtils.lerp, NH = Object.fromEntries(HUESOS.map((h, i) => [h, i]));
/** Lo que trae cada punto además del lugar: cuánto cielo ve, qué tan fina es la carne (o si es cuero, en la ropa) y cuánto se ensucia. */
type Dato = [cielo: number, fino: number, sucio: number];
interface Anillo { c: V3; /** Los dos radios, con su dirección. */ a: V3; b: V3; w: Pesos | ((p: V3) => Pesos); tono: string; d?: Dato; /** Retoque de cada punto: recibe el lugar y el ángulo. */ corre?: (p: V3, g: number) => void }

class Malla {
  private P: number[] = []; private C: number[] = []; private D: number[] = []; private J: number[] = []; private W: number[] = []; private I: number[] = []; private col = new THREE.Color();
  private punto(p: V3, w: Pesos, tono: string, d: Dato): number {
    this.P.push(p.x, p.y, p.z); this.col.set(tono); this.C.push(this.col.r, this.col.g, this.col.b); this.D.push(...d, 1);
    const l = Object.entries(w).filter((x) => x[1] > 0.004).sort((x, y) => y[1] - x[1]).slice(0, 4), t = l.reduce((n, x) => n + x[1], 0); for (let i = 0; i < 4; i++) { this.J.push(l[i] ? NH[l[i][0]] : 0); this.W.push(l[i] ? l[i][1] / t : 0); } return this.P.length / 3 - 1;
  }
  /** Une los anillos en un tubo. "punta": si cierra cada extremo. */
  tubo(l: Anillo[], n = 16, abre = true, cierra = true): this {
    const base: number[] = []; for (const r of l) { base.push(this.P.length / 3); for (let i = 0; i < n; i++) { const g = (i / n) * 2 * Math.PI, p = r.c.clone().addScaledVector(r.a, Math.cos(g)).addScaledVector(r.b, Math.sin(g)); r.corre?.(p, g); this.punto(p, typeof r.w === 'function' ? r.w(p) : r.w, r.tono, r.d ?? [0.95, 0.1, 0]); } }
    // De qué lado queda afuera depende de cómo giran los ejes respecto del largo.
    const largo = l[l.length - 1].c.clone().sub(l[0].c), al = v3().crossVectors(l[0].a, l[0].b).dot(largo) > 0, cara = (a: number, b: number, c: number) => (al ? this.I.push(a, b, c) : this.I.push(a, c, b));
    for (let k = 0; k + 1 < l.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = base[k], b = base[k + 1]; cara(a + i, a + j, b + i); cara(a + j, b + j, b + i); }
    for (const [si, k] of [[abre, 0], [cierra, l.length - 1]] as [boolean, number][]) if (si) { const r = l[k], m = this.punto(r.c, typeof r.w === 'function' ? r.w(r.c) : r.w, r.tono, r.d ?? [0.95, 0.1, 0]); for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (k) cara(base[k] + i, base[k] + j, m); else cara(base[k] + j, base[k] + i, m); } }
    return this;
  }
  /** Una bola, achatada si hace falta. */
  bola(c: V3, r: V3, w: Pesos, tono: string, d?: Dato, corre?: (p: V3, g: number) => void, n = 24): this {
    const l: Anillo[] = [], m = Math.round(n * 0.6); for (let i = 1; i < m; i++) { const f = (i / m) * Math.PI; l.push({ c: c.clone().add(v3(0, -Math.cos(f) * r.y)), a: v3(Math.sin(f) * r.x), b: v3(0, 0, Math.sin(f) * r.z), w, tono, d, corre }); }
    const a = l[0].c.clone(), z = l[l.length - 1].c.clone(); a.y = c.y - r.y; z.y = c.y + r.y; const p = (o: V3): Anillo => ({ c: o, a: v3(1e-4), b: v3(0, 0, 1e-4), w, tono, d, corre }); return this.tubo([p(a), ...l, p(z)], n);
  }
  /** Las normales se suavizan entre caras que casi siguen de largo, aunque cambie el color; los bordes de verdad quedan marcados. */
  geo(): THREE.BufferGeometry {
    const { P, I } = this, n = P.length / 3, N = new Float32Array(P.length), caras: V3[] = [], de = new Map<string, number[]>(), clave = (i: number) => `${Math.round(P[i * 3] * 5e3)},${Math.round(P[i * 3 + 1] * 5e3)},${Math.round(P[i * 3 + 2] * 5e3)}`, A = v3(), B = v3(), C = v3();
    for (let t = 0; t < I.length; t += 3) { A.fromArray(P, I[t] * 3); B.fromArray(P, I[t + 1] * 3); C.fromArray(P, I[t + 2] * 3); caras.push(B.sub(A).cross(C.sub(A)).clone()); for (let k = 0; k < 3; k++) { const q = clave(I[t + k]); (de.get(q) ?? de.set(q, []).get(q)!).push(t / 3); } }
    const mia = Array.from({ length: n }, () => v3()); for (let t = 0; t < I.length; t++) mia[I[t]].add(caras[Math.floor(t / 3)]);
    for (let i = 0; i < n; i++) { const m = mia[i].clone().normalize(), s = v3(); for (const f of de.get(clave(i)) ?? []) { const c = caras[f]; if (c.lengthSq() > 1e-16 && c.dot(m) > 0.55 * c.length()) s.add(c); } (s.lengthSq() > 0 ? s : m).normalize().toArray(N, i * 3); }
    const g = new THREE.BufferGeometry(), f = (k: string, a: number[] | Float32Array, t: number) => g.setAttribute(k, new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), t));
    f('position', P, 3); f('normal', N, 3); f('color', this.C, 3); f('dato', this.D, 4); f('skinWeight', this.W, 4); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(this.J), 4)); g.setIndex(I); return g;
  }
}

/** Los colores de siempre. */
const PIEL = '#d59a6c', COLOR = {
  mujer: { tela: '#b5502f', manga: '#c9653c', ruedo: '#7c3420', cinto: '#e0b45a', parche: '#dcc08a', bota: '#4b3020', suela: '#2e1c13', pelo: '#4a2418', abajo: '#5e2a1c', raya: '#7c3420' },
  hombre: { tela: '#d8c493', manga: '#d8c493', ruedo: '#bda671', cinto: '#5a3a22', parche: '#a98a55', bota: '#3a2618', suela: '#241710', pelo: '#2c1c14', abajo: '#5d6472', raya: '#434a5a' },
};
export const TONOS = COLOR;
export interface Muneco { piel: THREE.BufferGeometry; ropa: THREE.BufferGeometry; /** El pelo que va firme en la cabeza. */ gorro: THREE.BufferGeometry; /** El pelo que se mueve, y los hilos que lo mueven. */ pelo: THREE.BufferGeometry; hilos: { n: number; x: Float32Array; suelto: Float32Array } }

/** Arma a uno de los dos. Se empieza con lo mínimo puesto: un calzón corto, y ella además una banda. Con "vestido" lleva la ropa entera (vestido o túnica, pantalón y botas), guardada para cuando se pueda fabricar, en la S3. */
export function muneco(sexo: Sexo, vestido = false): Muneco {
  const M = MEDIDAS[sexo], q = M.puntos, T = COLOR[sexo], ella = sexo === 'mujer', corto = ella ? T.tela : T.abajo, e = M.estatura / (ella ? 1.795 : 1.817), piel = new Malla(), ropa = new Malla(), en = (k: keyof typeof q, s = 1) => v3(q[k][0] * s, q[k][1], q[k][2]), cad = q.cadera[1];
  // ---- El tronco: gira en la cintura y en el pecho.
  const tronco = (y: number): Pesos => { const a = suave(y, cad + 0.03, cad + 0.17), b = suave(y, cad + 0.17, cad + 0.36); return { pelvis: 1 - a, abdomen: a * (1 - b), pecho: b }; };
  const plano = (y: number, rx: number, rz: number, tono: string, w?: Anillo['w'], d?: Dato, corre?: Anillo['corre']): Anillo => ({ c: v3(0, cad + y * e, 0), a: v3(rx * e), b: v3(0, 0, -rz * e), w: w ?? tronco(cad + y * e), tono, d, corre });
  /** La parte de abajo de la prenda cuelga de la cadera y la empujan los muslos, cada uno de su lado. */
  const cuelga = (hasta: number, cuanto: number) => (p: V3): Pesos => { const k = cuanto * suave(cad + 0.02 - p.y, 0, hasta * e), i = suave(p.x, -0.13 * e, 0.13 * e), t = tronco(p.y), r: Pesos = {}; for (const h in t) r[h] = t[h] * (1 - k); r.musloI = k * i; r.musloD = k * (1 - i); return r; };
  const Z = 0.74;
  if (!vestido) {
    // El torso, con la cintura apenas marcada, y encima lo mínimo. El calzón cubre la cadera entera y se junta con sus dos piernas, más abajo.
    const c: Dato = [0.95, 0.12, 0.12], t = (y: number, rx: number, rz: number) => plano(y, rx, rz, PIEL, undefined, c), aro = (y: number, rx: number, rz: number, tono: string, d?: Dato) => plano(y, rx, rz, tono, undefined, d);
    if (ella) {
      piel.tubo([t(0.606, 0.075, 0.066), t(0.596, 0.108, 0.088), t(0.572, 0.143, 0.106), t(0.535, 0.163, 0.117), t(0.46, 0.168, 0.123), t(0.38, 0.165, 0.123), t(0.3, 0.158, 0.118), t(0.22, 0.156, 0.116), t(0.14, 0.163, 0.121), t(0.05, 0.172, 0.127)], 28, true, false);
      ropa.tubo([aro(0.535, 0.15, 0.105, T.ruedo), aro(0.533, 0.171, 0.124, T.ruedo), aro(0.515, 0.175, 0.128, T.ruedo), aro(0.515, 0.175, 0.128, T.tela), aro(0.45, 0.179, 0.133, T.tela), aro(0.375, 0.175, 0.132, T.tela), aro(0.375, 0.175, 0.132, T.ruedo), aro(0.355, 0.172, 0.129, T.ruedo), aro(0.352, 0.15, 0.11, T.ruedo)], 28, false, false);
    } else piel.tubo([t(0.61, 0.09, 0.076), t(0.602, 0.13, 0.104), t(0.58, 0.17, 0.127), t(0.54, 0.198, 0.143), t(0.46, 0.205, 0.149), t(0.38, 0.2, 0.147), t(0.3, 0.191, 0.141), t(0.22, 0.184, 0.136), t(0.14, 0.185, 0.137), t(0.05, 0.19, 0.14)], 32, true, false);
    const w = cuelga(0.2, 0.7), k = ella ? 1 : 1.09, cu: Dato = [0.95, ella ? 0.1 : 0.4, 0], cadera = (y: number, rx: number, rz: number) => plano(y, rx * k, rz * k, corto, w);
    ropa.tubo([cadera(0.105, 0.15, 0.11), cadera(0.1, 0.176, 0.13), cadera(0.05, 0.184, 0.136), cadera(0, 0.186, 0.13), cadera(-0.04, 0.18, 0.108), cadera(-0.08, 0.166, 0.08), cadera(-0.11, 0.14, 0.06)], 30, false, true);
    ropa.tubo([aro(0.11, 0.15 * k, 0.11 * k, T.cinto, cu), aro(0.108, 0.18 * k, 0.134 * k, T.cinto, cu), aro(0.098, 0.184 * k, 0.138 * k, T.cinto, cu), aro(0.075, 0.187 * k, 0.14 * k, T.cinto, cu), aro(0.066, 0.184 * k, 0.137 * k, T.cinto, cu), aro(0.064, 0.16 * k, 0.12 * k, T.cinto, cu)], 28, false, false);
  } else if (ella) {
    ropa.tubo([plano(0.608, 0.085, 0.075, T.ruedo), plano(0.6, 0.115, 0.095, T.tela), plano(0.575, 0.15, 0.112, T.tela), plano(0.535, 0.172, 0.123, T.tela), plano(0.46, 0.178, 0.13, T.tela), plano(0.38, 0.178, 0.132, T.tela), plano(0.3, 0.176, 0.13, T.tela), plano(0.24, 0.178, 0.131, T.tela), plano(0.18, 0.186, 0.137, T.tela), plano(0.12, 0.196, 0.145, T.tela)], 28, true, false);
    // La falda: ancha abajo, con sus tablas, y el ruedo oscuro.
    const w = cuelga(0.2, 0.92), tabla = (k: number) => (p: V3, g: number) => { const s = 1 + 0.028 * k * Math.cos(g * 9); p.x *= s; p.z *= s; }, f = (y: number, k: number, tono = T.tela, mas = 0): Anillo => { const r = L(0.196, 0.325, k) + 0.012 * Math.sin(k * Math.PI) + mas; return plano(y, r, r * Z, tono, w, [L(0.95, 0.85, k), 0.1, 0.25 * k], tabla(k)); };
    ropa.tubo([f(0.12, 0), f(0.07, 0.13), f(0.01, 0.28), f(-0.05, 0.43), f(-0.11, 0.58), f(-0.17, 0.72), f(-0.23, 0.86), f(-0.285, 0.99), f(-0.285, 0.99, T.ruedo, 0.008), f(-0.32, 1.03, T.ruedo, 0.012), f(-0.35, 1.04, T.ruedo, 0.008), f(-0.355, 1.03, T.ruedo, -0.006), f(-0.33, 1.0, T.ruedo, -0.014), f(-0.2, 0.78, T.abajo, -0.012), f(-0.05, 0.42, T.abajo, -0.01)], 54, false, false);
    ropa.tubo([plano(0.185, 0.18, 0.13, T.cinto), plano(0.183, 0.2, 0.149, T.cinto), plano(0.172, 0.206, 0.154, T.cinto), plano(0.138, 0.211, 0.158, T.cinto), plano(0.126, 0.207, 0.155, T.cinto), plano(0.123, 0.18, 0.13, T.cinto)], 28, false, false);
  } else {
    const w = cuelga(0.11, 0.94);
    ropa.tubo([plano(0.612, 0.1, 0.085, T.ruedo), plano(0.604, 0.14, 0.112, T.tela), plano(0.58, 0.18, 0.135, T.tela), plano(0.54, 0.208, 0.15, T.tela), plano(0.46, 0.215, 0.156, T.tela), plano(0.38, 0.211, 0.155, T.tela), plano(0.3, 0.206, 0.152, T.tela), plano(0.23, 0.202, 0.149, T.tela), plano(0.17, 0.202, 0.149, T.tela), plano(0.11, 0.206, 0.152, T.tela), plano(0.05, 0.217, 0.16, T.tela, w), plano(-0.01, 0.228, 0.168, T.tela, w), plano(-0.07, 0.238, 0.175, T.tela, w), plano(-0.12, 0.245, 0.181, T.tela, w), plano(-0.12, 0.248, 0.184, T.ruedo, w), plano(-0.148, 0.25, 0.186, T.ruedo, w), plano(-0.152, 0.24, 0.177, T.ruedo, w), plano(-0.1, 0.228, 0.165, T.ruedo, w), plano(0, 0.21, 0.15, T.ruedo, w)], 32, true, false);
    ropa.tubo([plano(0.175, 0.19, 0.14, T.cinto, undefined, [0.95, 0.4, 0]), plano(0.172, 0.213, 0.158, T.cinto, undefined, [0.95, 0.4, 0]), plano(0.162, 0.217, 0.161, T.cinto, undefined, [0.95, 0.4, 0]), plano(0.122, 0.219, 0.163, T.cinto, undefined, [0.95, 0.4, 0]), plano(0.112, 0.215, 0.16, T.cinto, undefined, [0.95, 0.4, 0]), plano(0.109, 0.19, 0.14, T.cinto, undefined, [0.95, 0.4, 0])], 28, false, false);
  }
  if (vestido) { // El bolsillo va cosido: sigue la curva de la tela y se mueve con ella.
    const x0 = (ella ? 0.09 : -0.07) * e, medio = (ella ? 0.055 : 0.07) * e, y0 = cad + (ella ? -0.12 : -0.045) * e, alto = (ella ? 0.062 : 0.045) * e, w = ella ? cuelga(0.2, 0.92) : cuelga(0.11, 0.94), radio = (y: number) => (ella ? L(0.196, 0.325, (cad / e + 0.12 - y / e) / 0.405) + 0.012 : L(0.217, 0.25, (cad / e + 0.05 - y / e) / 0.2) + 0.002) * e;
    const sobre = (g: number, k: number) => (p: V3) => { const x = p.x, r = radio(p.y) + g * k, c = Math.min(0.95, x / r); p.z = Math.sqrt(1 - c * c) * r * Z; };
    const m = (k: number, g: number, tono: string): Anillo => ({ c: v3(x0, y0, 0), a: v3(medio * k), b: v3(0, alto * k), w, tono, d: [0.95, 0.1, 0.3], corre: (p, a) => { const s = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.8; p.x = x0 + (p.x - x0) * s; p.y = y0 + (p.y - y0) * s; sobre(g, 1)(p); } });
    // Va hacia adelante: el largo del tubo es el grosor.
    const l = [m(1.02, -0.012, T.ruedo), m(1.0, 0.012, T.parche), m(0.9, 0.017, T.parche), m(0.45, 0.018, T.parche)], tapa = m(0.02, 0.018, T.parche); l[0].c.z = 0; l.forEach((x, i) => (x.c.z = i * 1e-4)); ropa.tubo([...l, { ...tapa, c: v3(x0, y0, 0.01), corre: (p, a) => tapa.corre!(p, a) }], 24, false, false);
  }
  // ---- La cabeza redonda, con un cuello corto que se pierde en la ropa.
  const nuca = en('cuello'), O = v3(0, q.ojo[1], q.ojo[2] - 0.15 * e), R = (ella ? 0.155 : 0.16) * e;
  piel.tubo([{ c: nuca.clone().add(v3(0, -0.09 * e, -0.005)), a: v3(0.066 * e), b: v3(0, 0, -0.062 * e), w: { pecho: 1 }, tono: PIEL, d: [0.4, 0.1, 0] }, { c: nuca.clone().add(v3(0, -0.02 * e)), a: v3(0.058 * e), b: v3(0, 0, -0.056 * e), w: { cuello: 0.6, pecho: 0.4 }, tono: PIEL, d: [0.4, 0.1, 0] }, { c: nuca.clone().add(v3(0, 0.06 * e, 0.005)), a: v3(0.058 * e), b: v3(0, 0, -0.058 * e), w: { cabeza: 1 }, tono: PIEL, d: [0.4, 0.1, 0] }], 18, false, false);
  piel.bola(O, v3(R, R, R), { cabeza: 1 }, PIEL, [0.95, 0.12, 0.1], undefined, 32);
  const gorro = new Malla();
  // El borde del flequillo sale de que la bola del pelo tiene ondas y la de la cara no.
  { const c = O.clone().add(ella ? v3(0, 0.04 * e, -0.055 * e) : v3(0, 0.055 * e, -0.045 * e)), r = (ella ? 0.175 : 0.172) * e, mechon = (p: V3) => { const d = p.clone().sub(c), g = Math.atan2(d.x, d.z), y = d.y / r, k = 1 + (0.024 * Math.abs(Math.sin(g * 4.5 + 0.6)) - 0.012 + 0.008 * Math.sin(g * 9 + 1)) * (1 - 0.7 * Math.max(0, y)); p.copy(c).addScaledVector(d, k); }; gorro.bola(c, v3(r, r, r), { cabeza: 1 }, T.pelo, [0.95, 0, 0], mechon, 44); }
  if (!ella) gorro.bola(O.clone().add(v3(0, -0.092 * e, 0.056 * e)), v3(0.114, 0.083, 0.094).multiplyScalar(e), { cabeza: 1 }, T.pelo, [0.8, 0, 0], undefined, 24);
  // ---- Brazos y piernas.
  LADOS.forEach((s, i) => {
    const l = LETRA[i], w = (o: Record<string, number>): Pesos => Object.fromEntries(Object.entries(o).map(([k, x]) => [k === 'pecho' || k === 'pelvis' ? k : k + l, x])), H = en('hombro', s), C = en('codo', s), W = en('muneca', s), Nu = en('nudillos', s), b1 = C.clone().sub(H), b2 = W.clone().sub(C), dir1 = b1.clone().normalize(), dir2 = b2.clone().normalize();
    /** Reparte entre dos huesos y el del medio, según a qué distancia está de la articulación. */
    const doblez = (d: number, medio: number, a: string, m: string, c: string): Pesos => { const k = THREE.MathUtils.clamp(d / medio, -1, 1), j = 1 - Math.abs(k) ** 1.3; return w({ [a]: k < 0 ? 1 - j : 0, [m]: j, [c]: k > 0 ? 1 - j : 0 }); };
    const lado = (d: V3) => { const b = v3(0, 0, 1).addScaledVector(d, -d.z).normalize(); return [v3().crossVectors(b, d).normalize(), b]; };
    const m = ella ? 0.05 : 0.06, medida = b1.length(), ante = b2.length();
    const brazo = (t: number, r: number, tono: string, d: Dato = [0.9, 0.1, 0]): Anillo => { const [x, z] = lado(dir1), k = suave(t, -0.05 * e, 0.035 * e); return { c: H.clone().addScaledVector(dir1, t), a: x.multiplyScalar(r * e), b: z.multiplyScalar(r * e), tono, d, w: t < 0.08 * e ? w({ pecho: 0.55 * (1 - k), hombro: 0.45 + 0.55 * k - suave(t, 0.01, 0.08 * e) * (0.45 + 0.55 * k), brazo: suave(t, 0.01, 0.08 * e) }) : doblez(t - medida, 0.055 * e, 'brazo', 'codo', 'antebrazo') }; };
    const codo = (t: number, r: number, d: Dato = [0.92, 0.15, 0.2]): Anillo => { const k = THREE.MathUtils.clamp((t - medida + 0.02 * e) / (0.04 * e), 0, 1), dir = dir1.clone().lerp(dir2, k).normalize(), [x, z] = lado(dir); return { c: t < medida ? H.clone().addScaledVector(dir1, t) : C.clone().addScaledVector(dir2, t - medida), a: x.multiplyScalar(r * e), b: z.multiplyScalar(r * e), tono: PIEL, d, w: t - medida < 0.056 * e ? doblez(t - medida, 0.055 * e, 'brazo', 'codo', 'antebrazo') : ((u: number) => w({ antebrazo: 1 - u, muneca: u }))(suave(t - medida, 0.05 * e, ante * 0.7)) }; };
    if (vestido) ropa.tubo([brazo(-0.085 * e, m * 0.7, T.manga), brazo(-0.055 * e, m * 1.08, T.manga), brazo(-0.025 * e, m * 1.22, T.manga), brazo(0.005 * e, m * 1.28, T.manga), brazo(0.04 * e, m * 1.27, T.manga), brazo(0.09 * e, m * 1.25, T.manga), brazo(0.14 * e, m * 1.2, T.manga), brazo(medida - 0.075 * e, m * 1.17, T.manga), brazo(medida - 0.05 * e, m * 1.17, T.manga), brazo(medida - 0.05 * e, m * 1.21, T.ruedo), brazo(medida - 0.024 * e, m * 1.2, T.ruedo), brazo(medida - 0.022 * e, m * 1.08, T.ruedo), brazo(medida - 0.07 * e, m * 0.98, T.ruedo)], 18, true, false);
    // Del hombro (o del borde de la manga) a la muñeca, el codo se dobla en siete anillos.
    const hombro = [[-0.085, 0.6], [-0.055, 0.97], [-0.025, 1.12], [0.005, 1.17], [0.04, 1.15], [0.09, 1.09], [0.14, 1.03]].map(([t, r]) => brazo(t * e, m * r, PIEL, [0.93, 0.12, 0.1]));
    piel.tubo([...(vestido ? [] : hombro), codo(medida - 0.09 * e, m * 0.98), codo(medida - 0.05 * e, m), codo(medida - 0.03 * e, m), codo(medida - 0.012 * e, m), codo(medida + 0.004 * e, m), codo(medida + 0.02 * e, m * 0.99), codo(medida + 0.04 * e, m * 0.98), codo(medida + 0.065 * e, m * 0.97), codo(medida + ante * 0.5, m * 0.85), codo(medida + ante * 0.78, m * 0.71), { ...codo(medida + ante * 0.94, m * 0.66, [0.92, 0.2, 0.5]), w: w({ muneca: 0.7, mano: 0.3 }) }, { ...codo(medida + ante * 1.03, m * 0.66, [0.92, 0.2, 0.7]), w: w({ muneca: 0.15, mano: 0.85 }) }], 18, !vestido, true);
    // La mano, vista desde ella: "y" hacia la muñeca, "z" hacia el pulgar y "x" hacia afuera de la palma.
    const y = W.clone().sub(Nu).normalize(), z = en('indice', s).sub(en('menique', s)); z.addScaledVector(y, -z.dot(y)).normalize(); const x = v3().crossVectors(y, z).multiplyScalar(s), h = (ella ? 0.9 : 1.04) * e, pal = W.distanceTo(Nu);
    const enMano = (a: number, b: number, c: number) => W.clone().addScaledVector(x, a * h).addScaledVector(y, b).addScaledVector(z, c * h), corte = (c: V3, gx: number, gz: number, ww: Pesos, fino = 0.25): Anillo => ({ c, a: x.clone().multiplyScalar(gx * h), b: z.clone().multiplyScalar(gz * h), w: ww, tono: PIEL, d: [0.92, fino, 0.9] });
    piel.tubo([corte(enMano(0, 0.012, 0), 0.02, 0.024, w({ mano: 1 })), corte(enMano(0, -0.012, 0.001), 0.024, 0.031, w({ mano: 1 })), corte(enMano(0, -pal * 0.42, 0.003), 0.0245, 0.041, w({ mano: 1 })), corte(enMano(0, -pal * 0.8, 0.002), 0.0215, 0.0435, w({ mano: 1 })), corte(enMano(0, -pal * 1.0, 0.001), 0.018, 0.042, w({ mano: 0.6, dedos: 0.4 })), corte(enMano(0, -pal * 1.12, 0), 0.011, 0.035, w({ dedos: 1 }))], 16);
    const fal = Nu.distanceTo(en('falanges', s));
    [[0.0315, 0.92, 0.0122], [0.0108, 1.05, 0.0126], [-0.0102, 1.0, 0.0122], [-0.0305, 0.82, 0.0112]].forEach(([dz, largo, r]) => {
      const f = (t: number, g: number, ww: Pesos): Anillo => { const c = Nu.clone().addScaledVector(y, -t).addScaledVector(z, dz * h * (1 - 0.1 * Math.max(0, t) / 0.07)); return { c, a: x.clone().multiplyScalar(r * g * h), b: z.clone().multiplyScalar(r * g * h), w: ww, tono: PIEL, d: [0.9, 0.5, 1] }; }, a = fal, b = fal + 0.036 * h * largo;
      piel.tubo([f(-0.012 * h, 0.9, w({ mano: 1 })), f(0.002, 1.02, w({ dedos: 0.6, mano: 0.4 })), f(a * 0.6, 1, w({ dedos: 1 })), f(a - 0.004, 1, w({ dedos: 0.7, falanges: 0.3 })), f(a + 0.005, 0.99, w({ dedos: 0.3, falanges: 0.7 })), f(L(a, b, 0.6), 0.94, w({ falanges: 1 })), f(b, 0.8, w({ falanges: 1 })), f(b + 0.007 * h, 0.42, w({ falanges: 1 }))], 9);
    });
    { const p1 = en('pulgar', s), p2 = en('pulgar2', s), p3 = en('pulgar3', s), r = 0.0148 * h, f = (c: V3, d: V3, g: number, ww: Pesos): Anillo => { const n = d.clone().normalize(), a = x.clone().addScaledVector(n, -x.dot(n)).normalize(); return { c, a: a.clone().multiplyScalar(r * g), b: v3().crossVectors(n, a).multiplyScalar(r * g), w: ww, tono: PIEL, d: [0.9, 0.45, 1] }; }, d1 = p2.clone().sub(p1), d2 = p3.clone().sub(p2), P = (k: number) => p1.clone().addScaledVector(d1, k), Q = (k: number) => p2.clone().addScaledVector(d2, k); piel.tubo([f(P(-0.25), d1, 1.05, w({ mano: 1 })), f(P(0.1), d1, 1.15, w({ mano: 0.45, pulgar: 0.55 })), f(P(0.6), d1, 1.08, w({ pulgar: 1 })), f(P(0.92), d1, 1.0, w({ pulgar: 0.6, pulgar2: 0.4 })), f(Q(0.25), d2, 0.98, w({ pulgar2: 1 })), f(Q(0.75), d2, 0.9, w({ pulgar2: 1 })), f(Q(0.95), d2, 0.55, w({ pulgar2: 1 }))], 9); }
    // La pierna: muslo, rodilla y canilla de un solo tubo, de piel o de pantalón. Descalza, sigue hasta el tobillo.
    const A = en('cadera', s), K = en('rodilla', s), Tb = en('tobillo', s), g = ella ? 0.068 : 0.082, u1 = K.clone().sub(A), u2 = Tb.clone().sub(K), D1 = u1.clone().normalize(), D2 = u2.clone().normalize(), mu = u1.length(), ca = u2.length(), desnuda = ella || !vestido, malla = desnuda ? piel : ropa, tono = desnuda ? PIEL : T.abajo;
    const pierna = (t: number, r: number, color = tono, d: Dato = [0.85, 0.05, 0.1], adel = 0): Anillo => { const k = THREE.MathUtils.clamp((t - mu + 0.03 * e) / (0.06 * e), 0, 1), dir = D1.clone().lerp(D2, k).normalize(), z2 = v3(0, 0, 1).addScaledVector(dir, -dir.z).normalize(), x2 = v3().crossVectors(z2, dir).normalize(), arriba = 1 - suave(t, 0.0, 0.1 * e); return { c: (t < mu ? A.clone().addScaledVector(D1, t) : K.clone().addScaledVector(D2, t - mu)).addScaledVector(z2, adel * e), a: x2.multiplyScalar(r * e), b: z2.multiplyScalar(r * e), tono: color, d, w: t < 0.1 * e ? w({ ingle: arriba, muslo: 1 - arriba }) : t < mu + ca * 0.85 ? doblez(t - mu, 0.075 * e, 'muslo', 'rodilla', 'canilla') : w({ canilla: 1 }) }; };
    const rod: Dato = [0.9, 0.05, 0.75];
    const cu: Dato = [0.88, 0.4, 0.9], F = ella ? 0.93 : 1, bo = (yy: number, r: number, k: number, color = T.bota, adel = 0): Anillo => ({ c: v3(Tb.x, yy * e, Tb.z + adel * e).lerp(v3(L(Tb.x, K.x, (yy * e - Tb.y) / ca), yy * e, L(Tb.z, K.z, (yy * e - Tb.y) / ca) + adel * e), suave(yy, 0.08, 0.16)), a: v3(r * F * e), b: v3(0, 0, -r * F * 1.06 * e), w: w({ canilla: k, pie: 1 - k }), tono: color, d: cu });
    const pata = vestido ? [] : ([[0.1, 0.046, 0.6], [0.082, 0.045, 0.3], [0.062, 0.046, 0.05], [0.04, 0.044, 0]] as const).map(([y, r, k]): Anillo => { const o = bo(y, r, k, PIEL); o.b.negate(); return { ...o, d: [0.88, 0.25, 0.9] }; });
    malla.tubo([pierna(-0.03 * e, g * 0.9), pierna(0.03 * e, g * 1.14), pierna(0.1 * e, g * 1.12), pierna(0.18 * e, g * 1.05), pierna(mu - 0.11 * e, g * 0.96), pierna(mu - 0.06 * e, g * 0.92, tono, rod), pierna(mu - 0.03 * e, g * 0.93, tono, rod, 0.003), pierna(mu - 0.008 * e, g * 0.94, tono, rod, 0.005), pierna(mu + 0.014 * e, g * 0.92, tono, rod, 0.004), pierna(mu + 0.04 * e, g * 0.88, tono, rod), pierna(mu + 0.08 * e, g * 0.88, tono, [0.9, 0.05, 0.3], -0.006), pierna(mu + ca * 0.45, g * 0.84, tono, [0.9, 0.05, 0.3], -0.006), pierna(mu + ca * 0.7, g * 0.72, tono, [0.9, 0.05, 0.4]), pierna(mu + ca * 0.86, g * 0.64, tono, [0.9, 0.05, 0.5]), ...pata], 20, true, false);
    if (!vestido) ropa.tubo([pierna(-0.045 * e, g * 1.0, corto), pierna(0.03 * e, g * 1.24, corto), pierna(0.1 * e, g * 1.25, corto), pierna(0.165 * e, g * 1.24, corto), pierna(0.165 * e, g * 1.27, (ella ? T.ruedo : T.raya)), pierna(0.19 * e, g * 1.27, (ella ? T.ruedo : T.raya)), pierna(0.192 * e, g * 1.1, (ella ? T.ruedo : T.raya)), pierna(0.12 * e, g * 1.08, (ella ? T.ruedo : T.raya))], 20, true, false);
    else if (ella) ropa.tubo([pierna(-0.045 * e, g * 1.0, T.abajo, [0.6, 0.1, 0]), pierna(0.03 * e, g * 1.24, T.abajo, [0.6, 0.1, 0]), pierna(0.1 * e, g * 1.23, T.abajo, [0.6, 0.1, 0]), pierna(0.18 * e, g * 1.18, T.abajo, [0.6, 0.1, 0]), pierna(0.185 * e, g * 1.02, T.abajo, [0.6, 0.1, 0])], 20, true, false);
    // La bota: la caña va con la canilla; el pie, con el tobillo; y la punta se dobla al despegar.
    if (vestido) ropa.tubo([bo(0.225, 0.055, 1, T.suela), bo(0.23, 0.068, 1), bo(0.222, 0.074, 1), bo(0.2, 0.0745, 1), bo(0.194, 0.069, 1), bo(0.16, 0.064, 1), bo(0.125, 0.061, 0.85), bo(0.1, 0.06, 0.55, T.bota, 0.002), bo(0.078, 0.059, 0.25, T.bota, 0.004), bo(0.05, 0.055, 0, T.bota, 0.004), bo(0.03, 0.045, 0, T.bota, 0.004)], 20, false, true);
    const B = en('bola', s), rumbo = B.clone().sub(Tb).setY(0).normalize(), cx = v3().crossVectors(v3(0, 1, 0), rumbo), pie = (zz: number, an: number, al: number, desde: number, k: number, color: string): Anillo => ({ c: v3(Tb.x, (desde + al / 2) * e, Tb.z).addScaledVector(rumbo, zz * e), a: cx.clone().multiplyScalar(an * F * e), b: v3(0, (al / 2) * e), w: w({ pie: 1 - k, punta: k }), tono: color, d: cu, corre: (p) => { p.y = Math.max(p.y, (desde + 0.004) * e); } }), bz = B.clone().sub(Tb).dot(rumbo) / e;
    const contorno: [number, number, number, number][] = [[-0.066, 0.02, 0.04, 0], [-0.058, 0.036, 0.068, 0], [-0.035, 0.046, 0.088, 0], [0, 0.05, 0.1, 0], [0.035, 0.05, 0.094, 0], [bz - 0.032, 0.051, 0.078, 0.1], [bz - 0.01, 0.053, 0.07, 0.4], [bz + 0.012, 0.054, 0.065, 0.75], [bz + 0.035, 0.052, 0.06, 1], [bz + 0.058, 0.043, 0.052, 1], [bz + 0.072, 0.026, 0.038, 1], [bz + 0.077, 0.008, 0.02, 1]];
    if (!vestido) {
      // El pie descalzo: más angosto y bajo que la bota, con el empeine en bajada y los cinco dedos.
      const f = (o: Anillo): Anillo => ({ ...o, d: [0.88, 0.3, 1] });
      piel.tubo(([[-0.06, 0.016, 0.03, 0], [-0.053, 0.03, 0.055, 0], [-0.034, 0.038, 0.074, 0], [0, 0.041, 0.084, 0], [0.035, 0.043, 0.072, 0], [bz - 0.032, 0.046, 0.055, 0.1], [bz - 0.01, 0.048, 0.044, 0.4], [bz + 0.012, 0.048, 0.036, 0.75], [bz + 0.028, 0.045, 0.029, 1], [bz + 0.036, 0.036, 0.018, 1]] as const).map(([zz, an, al, k]) => f(pie(zz, an, al, 0, k, PIEL))), 18);
      [[-0.032, 0.036, 0.0155, 1.6], [-0.0105, 0.04, 0.0112, 1.7], [0.0075, 0.036, 0.0104, 1.6], [0.024, 0.029, 0.0098, 1.5], [0.0385, 0.019, 0.0094, 1.4]].forEach(([x, z, r, largo]) => piel.bola(v3(Tb.x, r * 0.95 * e, Tb.z).addScaledVector(cx, x * s * F * e).addScaledVector(rumbo, (bz + z) * e), v3(r, r * 0.95, r * largo).multiplyScalar(e), w({ punta: 1 }), PIEL, [0.86, 0.4, 1], undefined, 10));
      return;
    }
    ropa.tubo(contorno.map(([zz, an, al, k]) => pie(zz, an, al, 0.012, k, T.bota)), 18); ropa.tubo(contorno.map(([zz, an, , k]) => pie(zz * 1.03, an * 1.07, 0.022, -0.002, k, T.suela)), 18);
  });
  // Lo que queda entre las piernas, debajo de la prenda.
  ropa.bola(v3(0, cad - 0.005 * e, 0), v3(ella ? 0.158 : 0.172, 0.105, vestido ? (ella ? 0.112 : 0.124) : 0.096).multiplyScalar(e), { pelvis: 1 }, vestido ? T.abajo : corto, [0.6, 0.1, 0]);
  return { piel: piel.geo(), ropa: ropa.geo(), gorro: gorro.geo(), ...(ella ? melena(O, e, T.pelo) : matas(O, e, T.pelo)) };
}

/** Cuántos nudos tiene cada hilo del pelo largo. */
export const NUDOS = 7;
/** El pelo de ella: una melena gruesa que baja por la espalda, colgada de siete hilos. Cada punto anota entre qué hilos está, a qué altura y cuánto se separa de ellos. */
function melena(O: V3, e: number, tono: string): Pick<Muneco, 'pelo' | 'hilos'> {
  const H = 7, x = new Float32Array(H * NUDOS * 3), suelto = new Float32Array(H * NUDOS), hilo = (u: number, t: number, a = v3()) => { const g = (u - 0.5) * 2.75, cae = t * 0.43, y = 0.1 - cae, r = L(0.135, 0.172, suave(t, 0, 0.3)) * (1 - 0.16 * suave(t, 0.45, 1)); return a.set(Math.sin(g) * r * 1.0, y, -Math.cos(g) * r * L(1, 0.9, suave(t, 0.4, 1)) - 0.035).multiplyScalar(e).add(O); };
  for (let i = 0; i < H; i++) for (let k = 0; k < NUDOS; k++) { hilo(i / (H - 1), k / (NUDOS - 1)).toArray(x, (i * NUDOS + k) * 3); suelto[i * NUDOS + k] = suave(k, 1.2, 4.2); }
  // La misma curva que hace el dibujo: ver `pelo.ts`.
  const nudo = (g: number, k: number) => v3().fromArray(x, (g * NUDOS + k) * 3), curva = (g: number, t: number): [V3, V3] => { const w = Math.min(1, Math.max(0, t)) * (NUDOS - 1), s = Math.min(Math.floor(w), NUDOS - 2), f = w - s, h = 1 - f, b = nudo(g, s), c = nudo(g, s + 1), a = s ? nudo(g, s - 1) : b.clone().multiplyScalar(2).sub(c), d = s === NUDOS - 2 ? c.clone().multiplyScalar(2).sub(b) : nudo(g, s + 2), m = (q: number[]) => v3().addScaledVector(a, q[0]).addScaledVector(b, q[1]).addScaledVector(c, q[2]).addScaledVector(d, q[3]); return [m([h ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6]), m([-h * h / 2, (3 * f * f - 4 * f) / 2, (-3 * f * f + 2 * f + 1) / 2, (f * f) / 2])]; };
  const marco = (u: number, t: number) => { const w = u * (H - 1), g = Math.min(H - 2, Math.max(0, Math.floor(w))), k = w - g, [pa, da] = curva(g, t), [pb, db] = curva(g + 1, t), T = da.lerp(db, k).normalize(), X = pb.clone().sub(pa); X.addScaledVector(T, -X.dot(T)).normalize(); return { g, k, o: pa.lerp(pb, k), X, Y: v3().crossVectors(T, X), T }; };
  // Un corte de la melena es un óvalo largo y curvo; cada mechón es un bulto del borde, y las puntas terminan desparejas.
  const N = 56, F = 15, P: number[] = [], G: number[] = [], K: number[] = [], R: number[] = [], C: number[] = [], D: number[] = [], I: number[] = [], M = 6, c = new THREE.Color(tono), donde: V3[] = [], marcos: ReturnType<typeof marco>[] = [];
  const punto = (j: number, f: number) => { const g = (j / N) * 2 * Math.PI, s = Math.sin(g), u0 = 0.5 - 0.5 * Math.sign(Math.cos(g)) * Math.abs(Math.cos(g)) ** 0.8, u = 0.5 + (u0 - 0.5) * (1 - 0.06 * f), onda = Math.abs(Math.sin(u * M * Math.PI)), fin = 0.9 + 0.1 * onda, t = f * fin, borde = 1 - Math.max(0, (f - 0.9) / 0.1) ** 2 * 0.75, gordo = (s > 0 ? 0.03 + 0.012 * onda : 0.022) * L(0.7, 1, suave(f, 0, 0.25)) * (1 - 0.25 * f) * borde; return { u, t, n: s * gordo * e }; };
  const mete = (u: number, t: number, n: number) => { const m = marco(u, t), p = m.o.clone().addScaledVector(m.Y, -n); donde.push(p); marcos.push(m); P.push(p.x, p.y, p.z); G.push(m.g, m.g + 1, 0, 0); K.push(m.k, t); const d = p.clone().sub(m.o); R.push(d.dot(m.X), d.dot(m.Y), d.dot(m.T), 0); C.push(c.r, c.g, c.b); D.push(L(0.95, 0.8, t), 0, 0, 1); return donde.length - 1; };
  for (let i = 0; i <= F; i++) for (let j = 0; j < N; j++) { const q = punto(j, i / F); mete(q.u, q.t, q.n); }
  for (let i = 0; i < F; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + ((j + 1) % N); I.push(a, b, a + N, b, b + N, a + N); }
  // La punta se cierra juntando cada punto con el de enfrente.
  for (let j = 0; j < N / 2; j++) { const a = F * N + j, b = F * N + j + 1, c2 = F * N + ((N - j) % N), d = F * N + ((N - j - 1) % N); I.push(a, b, c2, b, d, c2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const n = g.getAttribute('normal') as THREE.BufferAttribute;
  // Afuera es lejos del centro: si salió al revés, se da vuelta.
  { let s = 0; const v = v3(); for (let j = 0; j < N; j++) { const i = 7 * N + j, m = marcos[i]; s += v.fromBufferAttribute(n, i).dot(donde[i].clone().sub(m.o)); } if (s < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); g.computeVertexNormals(); } }
  const nl: number[] = [], v = v3(), nn = g.getAttribute('normal') as THREE.BufferAttribute; marcos.forEach((m, i) => { v.fromBufferAttribute(nn, i); nl.push(v.dot(m.X), v.dot(m.Y), v.dot(m.T), 0); });
  const f = (k: string, a: number[], t: number) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, t)); f('_guias', G, 4); f('_lugar', K, 2); f('_resto', R, 4); f('_normal', nl, 4); f('color', C, 3); f('dato', D, 4); return { pelo: g, hilos: { n: H * NUDOS, x, suelto } };
}
/** El pelo de él: unos mechones cortos arriba y al frente, que apenas se levantan y vuelven. */
function matas(O: V3, e: number, tono: string): Pick<Muneco, 'pelo' | 'hilos'> {
  const m = new Malla(), c = O.clone().add(v3(0, 0.055 * e, -0.045 * e)), r = 0.172 * e, G: number[] = [], K: number[] = [], base: number[] = [];
  const lugares: [number, number, number][] = [[-0.75, 0.62, 0.9], [-0.32, 0.72, 1], [0.12, 0.7, 1.05], [0.55, 0.66, 0.95], [-0.5, 1.15, 0.9], [0.35, 1.2, 1], [0, 1.62, 0.9], [2.4, 1.05, 0.85], [-2.5, 1.0, 0.85]];
  lugares.forEach(([g, y, k], i) => {
    const n = v3(Math.sin(g) * Math.cos(y), Math.sin(y), Math.cos(g) * Math.cos(y)), peina = v3(0.35, 0.1, 0.9).applyAxisAngle(v3(0, 1, 0), g * 0.35); peina.addScaledVector(n, -peina.dot(n)).normalize(); const x = v3().crossVectors(n, peina), b = c.clone().addScaledVector(n, r * 0.93), l: Anillo[] = [], F = 7;
    for (let f = 0; f <= F; f++) { const t = f / F, q = b.clone().addScaledVector(peina, (t - 0.35) * 0.105 * k * e).addScaledVector(n, (0.018 * Math.sin(Math.PI * Math.min(1, t * 1.1)) + 0.006) * k * e), w = Math.sin(Math.PI * (0.12 + 0.8 * t)) * (1 - 0.35 * t); l.push({ c: q, a: x.clone().multiplyScalar(0.034 * k * w * e), b: n.clone().multiplyScalar(0.014 * k * w * e), w: { cabeza: 1 }, tono, d: [0.95, 0, 0] }); for (let j = 0; j < 9; j++) { G.push(i, i, 0, 0); K.push(0, t ** 1.4); } }
    m.tubo(l, 9); G.push(i, i, 0, 0, i, i, 0, 0); K.push(0, 0, 0, 1); const p = b.clone().addScaledVector(peina, 0.06 * k * e).addScaledVector(n, 0.012 * e); base.push(...p.clone().addScaledVector(n, -0.045).toArray(), ...p.toArray());
  });
  const g = m.geo(); g.setAttribute('_guias', new THREE.Float32BufferAttribute(G, 4)); g.setAttribute('_lugar', new THREE.Float32BufferAttribute(K, 2)); return { pelo: g, hilos: { n: lugares.length * 2, x: new Float32Array(base), suelto: Float32Array.from({ length: lugares.length * 2 }, (_, i) => i % 2) } };
}
