import * as THREE from 'three';
import type { Sexo } from '../sim/juego';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Campo, campo, corta, funde, huevo, type Parte, perfil, type Pesos, pesos, type Talla, tallar, espejo, tramo } from './escultura';
import { HUESOS, LADOS, LETRA, MEDIDAS } from './cuerpo';

/**
 * La forma del personaje, hecha por código y sin fotos: un muñeco de cabeza redonda.
 * El cuerpo se modela con `escultura.ts`: partes que se funden en una sola superficie. La ropa sale de la misma forma, un poco más gorda. El pelo va mechón por mechón.
 * Las medidas salen de `src/datos/cuerpo.json`. x hacia la izquierda del personaje, y hacia arriba, z hacia adelante.
 */
type V3 = THREE.Vector3;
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
  mujer: { tela: '#b5502f', ruedo: '#7c3420', corto: '#58697f', costura: '#3f4d60', cinto: '#c9a45c', pelo: ['#4a2418', '#5a2d1d', '#6d3823'], hondo: '#2f1710', ceja: '#3a1c13' },
  hombre: { tela: '#5d6472', ruedo: '#434a5a', corto: '#83784f', costura: '#5f5637', cinto: '#7a5230', pelo: ['#2c1c14', '#38251a', '#463022'], hondo: '#1d120d', ceja: '#22150f' },
};
export interface Muneco { piel: THREE.BufferGeometry; ropa: THREE.BufferGeometry; /** El pelo que va firme en la cabeza, las cejas y los ojos. */ gorro: THREE.BufferGeometry; /** El pelo que se mueve, y los hilos que lo mueven. */ pelo: THREE.BufferGeometry; hilos: { n: number; x: Float32Array; suelto: Float32Array }; /** Las correas de lo que se cuelga, y dónde va lo colgado: su punto de abajo, con el cuerpo parado, y hacia dónde mira. */ correas: Record<'bolsa' | 'mochila', THREE.BufferGeometry>; cuelga: Record<'bolsa' | 'mochila', { p: V3; gira: number }> }
/** Un número al azar, siempre el mismo para el mismo lugar. */
const azar = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** Arma a uno de los dos. Se empieza con un pantalón corto de cuatro bolsillos, y ella con un corpiño. */
export function muneco(sexo: Sexo): Muneco {
  const M = MEDIDAS[sexo], q = M.puntos, T = COLOR[sexo], ella = sexo === 'mujer', e = M.estatura / (ella ? 1.795 : 1.817), en = (k: keyof typeof q, s = 1) => v3(q[k][0] * s, q[k][1], q[k][2]), cad = q.cadera[1], S = (l: number[]) => l.map((x) => x * e);
  // ---- El tronco: gira en la cintura y en el pecho, y arriba sigue en el cuello.
  const cu = q.cuello[1], tronco = (p: V3): Pesos => { const y = p.y, a = suave(y, cad + 0.03, cad + 0.17), b = suave(y, cad + 0.17, cad + 0.36), c = suave(y, cu - 0.03 * e, cu + 0.02 * e), d = suave(y, cu + 0.015 * e, cu + 0.065 * e); return { pelvis: 1 - a, abdomen: a * (1 - b), pecho: b * (1 - c), cuello: c * (1 - d), cabeza: d }; }, solo = (h: string) => () => ({ [h]: 1 });
  const cortes: [number, number, number, number][] = ella
    ? [[-0.07, 0.135, 0.07, 0.095], [-0.02, 0.16, 0.092, 0.118], [0.03, 0.163, 0.1, 0.115], [0.09, 0.148, 0.099, 0.09], [0.16, 0.128, 0.091, 0.076], [0.23, 0.127, 0.092, 0.08], [0.31, 0.142, 0.104, 0.09], [0.39, 0.15, 0.115, 0.095], [0.46, 0.146, 0.102, 0.093], [0.52, 0.122, 0.078, 0.082], [0.56, 0.08, 0.056, 0.068], [0.6, 0.053, 0.048, 0.055]]
    : [[-0.07, 0.14, 0.075, 0.095], [-0.02, 0.163, 0.096, 0.112], [0.03, 0.165, 0.104, 0.108], [0.09, 0.158, 0.104, 0.092], [0.16, 0.152, 0.1, 0.086], [0.24, 0.16, 0.106, 0.094], [0.32, 0.178, 0.117, 0.106], [0.4, 0.19, 0.123, 0.112], [0.47, 0.186, 0.114, 0.11], [0.53, 0.15, 0.085, 0.094], [0.57, 0.1, 0.066, 0.078], [0.61, 0.068, 0.06, 0.064]];
  const bajos: Parte[] = [], trapecios: Parte[] = [], cuerpo: Parte[] = [perfil(v3(0, cad, 0), v3(0, 1), v3(1), v3(0, 0, 1), cortes.map((c) => S(c) as typeof c), tronco, 0.03)], O = v3(0, q.ojo[1], q.ojo[2] - 0.15 * e), R = (ella ? 0.152 : 0.157) * e, cg = ella ? 0.045 : 0.057;
  cuerpo.push(tramo([v3(0, cu - 0.05 * e, -0.008), v3(0, cu + 0.03 * e, 0), v3(0, cu + 0.12 * e, 0.004)], S([cg * 1.12, cg, cg]), tronco, 0.035 * e));
  if (!ella) for (const s of LADOS) cuerpo.push(huevo(v3(s * 0.082, 0.428, 0.066).multiplyScalar(e).add(v3(0, cad)), v3(0.088, 0.062, 0.058).multiplyScalar(e), tronco, 0.022));
  // ---- Brazos, piernas, manos y pies.
  /** Las rayas entre los dedos de los pies, para sombrearlas. */ const surcos: [V3, V3][] = [], manos: Parte[][] = [], pies: Parte[][] = [], ejesP: { A: V3; D: V3; s: number }[] = [];
  LADOS.forEach((s, i) => {
    const l = LETRA[i], w = (o: Record<string, number>): Pesos => Object.fromEntries(Object.entries(o).map(([k, x]) => [k === 'pecho' || k === 'pelvis' ? k : k + l, x])), H = en('hombro', s), C = en('codo', s), W = en('muneca', s), Nu = en('nudillos', s), d1 = C.clone().sub(H), d2 = W.clone().sub(C), l1 = d1.length(), l2 = d2.length(); d1.normalize(); d2.normalize();
    /** Reparte entre dos huesos y el del medio, según a qué distancia está de la articulación. */
    const doblez = (d: number, medio: number, a: string, m: string, c: string): Pesos => { const k = THREE.MathUtils.clamp(d / medio, -1, 1), j = 1 - Math.abs(k) ** 1.3; return w({ [a]: k < 0 ? 1 - j : 0, [m]: j, [c]: k > 0 ? 1 - j : 0 }); }, V = v3();
    const brazo = (p: V3): Pesos => { const t = V.copy(p).sub(H).dot(d1); if (t < 0.09 * e) { const k = suave(t, -0.06 * e, 0.035 * e), b = suave(t, 0, 0.09 * e), h = 0.35 + 0.65 * k; return w({ pecho: 1 - h, hombro: h * (1 - b), brazo: h * b }); } const u = V.copy(p).sub(C).dot(d2), x = t < l1 ? t - l1 : Math.max(0, u); if (x < 0.056 * e) return doblez(x, 0.055 * e, 'brazo', 'codo', 'antebrazo'); const m = suave(u, 0.05 * e, l2 * 0.75), n = suave(u, l2 * 0.9, l2 * 1.04); return w({ antebrazo: (1 - m) * (1 - n), muneca: m * (1 - n), mano: n }); };
    const a1 = (t: number, x = 0, z = 0) => H.clone().addScaledVector(d1, l1 * t).add(v3(x * s, 0, z).multiplyScalar(e)), a2 = (t: number, x = 0, z = 0) => C.clone().addScaledVector(d2, l2 * t).add(v3(x * s, 0, z).multiplyScalar(e)), g = ella ? 0.76 : 1;
    cuerpo.push(tramo([a1(-0.12, -0.02), a1(0.12), a1(0.45, 0, 0.006), a1(0.8), a1(1), a2(0.22, 0.004), a2(0.55), a2(0.88), a2(1.03)], S([0.05, 0.054, ella ? 0.049 : 0.053, 0.042, 0.0405, ella ? 0.043 : 0.047, 0.039, 0.0285, 0.027].map((r) => r * g)), brazo, 0.03 * e));
    cuerpo.push(huevo(a1(0.03, -0.006, 0), v3(0.06, 0.066, 0.06).multiplyScalar(e * g), brazo, 0.045 * e));
    // El trapecio: del cuello al hombro.
    trapecios.push(tramo([v3(s * 0.02 * e, cu + 0.0 * e, -0.018 * e), H.clone().add(v3(-s * 0.03 * e, 0.012 * e, -0.012 * e))], S(ella ? [0.032, 0.026] : [0.046, 0.036]), (p) => { const k = suave(Math.abs(p.x), 0.06 * e, Math.abs(H.x)); const t = tronco(p); for (const h in t) t[h] *= 1 - k * 0.6; t[`hombro${l}`] = k * 0.6; return t; }, 0.05 * e)); cuerpo.push(trapecios[i]);
    // La mano, vista desde ella: "Y" hacia la muñeca, "Z" hacia el pulgar y "X" hacia afuera de la palma.
    const Yy = W.clone().sub(Nu).normalize(), Zz = en('indice', s).sub(en('menique', s)); Zz.addScaledVector(Yy, -Zz.dot(Yy)).normalize(); const Xx = v3().crossVectors(Yy, Zz).multiplyScalar(s), h = (ella ? 0.92 : 1.05) * e, pal = W.distanceTo(Nu), fal = Nu.distanceTo(en('falanges', s)), mano: Parte[] = [], enM = (a: number, b: number, c: number) => W.clone().addScaledVector(Xx, a * h).addScaledVector(Yy, b).addScaledVector(Zz, c * h);
    const dedos = (p: V3): Pesos => { const t = -V.copy(p).sub(Nu).dot(Yy), a = suave(t, -0.012 * h, 0.008 * h), b = suave(t, fal - 0.009 * h, fal + 0.009 * h); return w({ mano: 1 - a, dedos: a * (1 - b), falanges: a * b }); }, palma = (p: V3): Pesos => { const m = suave(-V.copy(p).sub(W).dot(Yy), -0.03 * h, 0.012 * h), r = dedos(p), o: Pesos = {}; for (const k in r) o[k] = r[k] * m; o[`muneca${l}`] = 1 - m; return o; };
    mano.push(perfil(W, Yy.clone().negate(), Zz, Xx, [[-0.02, 0.0245, 0.0225, 0.0225], [0.01, 0.027, 0.0205, 0.0205], [pal / h * 0.4, 0.0385, 0.0195, 0.018], [pal / h * 0.8, 0.044, 0.0165, 0.0165], [pal / h * 1.06, 0.0405, 0.012, 0.012]].map((c) => c.map((x) => x * h) as [number, number, number, number]), palma, 0.012 * h, 2.5));
    [[0.0325, 0.92, 0.0106, 0.06], [0.0112, 1.05, 0.011, 0.02], [-0.0103, 1.0, 0.0106, -0.02], [-0.0312, 0.8, 0.0095, -0.08]].forEach(([z, largo, r, abre], n) => { const f = (t: number) => Nu.clone().addScaledVector(Yy, -t).addScaledVector(Zz, (z + abre * Math.max(0, t / h)) * h); mano.push(tramo([f(-0.012 * h), f(fal), f(fal + 0.037 * h * largo)], [r * 1.05 * h, r * h, r * 0.86 * h], dedos, n ? 0.0025 * h : 0.006 * h)); });
    { const p1 = en('pulgar', s), p2 = en('pulgar2', s), p3 = en('pulgar3', s), u1 = p2.clone().sub(p1), u2 = p3.clone().sub(p2), pul = (p: V3): Pesos => { const t = V.copy(p).sub(p1).dot(u1) / u1.lengthSq(), a = suave(t, -0.5, 0.4), b = suave(V.copy(p).sub(p2).dot(u2) / u2.lengthSq(), -0.25, 0.25); return w({ mano: 1 - a, pulgar: a * (1 - b), pulgar2: a * b }); }; mano.push(tramo([enM(-0.004, -pal * 0.3, 0.018), p1, p2, p2.clone().addScaledVector(u2, 0.72)], [0.017, 0.0165, 0.013, 0.0105].map((r) => r * h), pul, 0.012 * h)); }
    manos.push(mano);
    // La pierna: muslo, rodilla y canilla, con la pantorrilla un poco hacia atrás.
    const A = en('cadera', s), K = en('rodilla', s), Tb = en('tobillo', s), u1 = K.clone().sub(A), u2 = Tb.clone().sub(K), mu = u1.length(), ca = u2.length(), D1 = u1.clone().normalize(), D2 = u2.clone().normalize(), P = (t: number, z = 0) => (t < 1 ? A.clone().addScaledVector(D1, mu * t) : K.clone().addScaledVector(D2, ca * (t - 1))).add(v3(0, 0, z * e)); ejesP.push({ A, D: D1, s });
    const pierna = (p: V3): Pesos => { const t = V.copy(p).sub(A).dot(D1), u = V.copy(p).sub(K).dot(D2), x = t < mu ? t - mu : Math.max(0, u); if (t < 0.1 * e) { const a = 1 - suave(t, 0, 0.1 * e); return w({ ingle: a, muslo: 1 - a }); } const n = suave(u, ca * 0.86, ca * 1.02); if (n > 0) return w({ canilla: 1 - n, pie: n }); return doblez(x, 0.075 * e, 'muslo', 'rodilla', 'canilla'); };
    bajos.push(tramo([P(0), P(0.3, 0.004), P(0.72, 0.003), P(0.93, 0.004), P(1.06, 0.004), P(1.32, -0.011), P(1.68, -0.007), P(1.9, -0.002), P(2.02)], S(ella ? [0.083, 0.08, 0.06, 0.0505, 0.0475, 0.0535, 0.0405, 0.032, 0.031] : [0.085, 0.084, 0.066, 0.0555, 0.0525, 0.0595, 0.046, 0.037, 0.036]), pierna, 0.022 * e));
    // La rótula y, atrás, el glúteo: apenas un bulto que redondea.
    cuerpo.push(bajos[bajos.length - 1]); cuerpo.push(huevo(P(0.985, 0.024), v3(0.033, 0.038, 0.03).multiplyScalar(e * (ella ? 0.9 : 1)), pierna, 0.03 * e)); bajos.push(huevo(A.clone().add(v3(-s * 0.012 * e, 0.01 * e, -0.05 * e)), v3(0.076, 0.082, 0.066).multiplyScalar(e), (p) => { const t = tronco(p), r = pierna(p), o: Pesos = {}, k = suave(p.y, cad - 0.09 * e, cad + 0.02 * e); for (const x in t) o[x] = t[x] * k; for (const x in r) o[x] = (o[x] ?? 0) + r[x] * (1 - k); return o; }, 0.05 * e)); cuerpo.push(bajos[bajos.length - 1]);
    // El pie descalzo: talón, empeine en bajada, planta y cinco dedos.
    const B = en('bola', s), rumbo = B.clone().sub(Tb).setY(0).normalize(), cx = v3().crossVectors(v3(0, 1), rumbo), bz = B.clone().sub(Tb).dot(rumbo) / e, F = ella ? 0.92 : 1, y0 = 0.03, pie: Parte[] = [], enPie = (p: V3): Pesos => { const z = V.copy(p).sub(Tb).dot(rumbo) / e, k = suave(z, bz - 0.022, bz + 0.026), n = suave(p.y, Tb.y - 0.01 * e, Tb.y + 0.055 * e) * (1 - k); return w({ pie: (1 - k) * (1 - n), punta: k, canilla: n }); };
    pie.push(tramo([Tb.clone().setY(0.17 * e).lerp(K.clone().setY(0.17 * e), 0.25), Tb.clone().setY(0.08 * e), Tb.clone().setY(0.045 * e).addScaledVector(rumbo, 0.008 * e)], S(ella ? [0.034, 0.0315, 0.036] : [0.039, 0.0365, 0.04]), enPie, 0.03 * e));
    pie.push(perfil(v3(Tb.x, y0 * e, Tb.z), rumbo, cx, v3(0, 1), ([[-0.052, 0.024, 0.02, 0.026], [-0.03, 0.034 * F, 0.034, 0.03], [0, 0.034 * F, 0.042, 0.03], [0.035, 0.037 * F, 0.034, 0.029], [bz - 0.03, 0.044 * F, 0.025, 0.03], [bz - 0.004, 0.0485 * F, 0.016, 0.03], [bz + 0.014, 0.047 * F, 0.009, 0.03]] as const).map((c) => S([...c]) as [number, number, number, number]), enPie, 0.02 * e, 2.4));
    // Cada dedo nace adentro del empeine, a su misma altura, y baja en curva hasta apoyar la yema. Ninguno se sale del borde del pie: los de afuera se cierran un poco hacia adentro.
    const DEDOS = [[-0.0305, 0.05, 0.0152, 0.0265], [-0.0088, 0.055, 0.0102, 0.0265], [0.0092, 0.049, 0.0096, 0.025], [0.0248, 0.04, 0.0088, 0.0225], [0.0374, 0.028, 0.0079, 0.0185]];
    DEDOS.forEach(([x, z, r, al], n) => { const c = (zz: number, y: number, k = 1) => v3(Tb.x, y * e, Tb.z).addScaledVector(cx, x * k * s * F * e).addScaledVector(rumbo, (bz + zz) * e); pie.push(tramo([c(z - 0.05, al, n > 2 ? 0.84 : 0.95), c(z - 0.024, al * 0.92, n > 2 ? 0.97 : 1), c(z - 0.004, r * 0.98, n > 2 ? 0.95 : 1)], [r * 0.95 * e, r * e, r * 0.98 * e], enPie, [0.012, 0.0015, 0.0015, 0.002, 0.003][n] * e));
      if (n) { const [o, , ro] = DEDOS[n - 1], m = (o + ro + x - r) / 2, en1 = (zz: number) => v3(Tb.x, 0, Tb.z).addScaledVector(cx, m * s * F * e).addScaledVector(rumbo, (bz + z + zz) * e); surcos.push([en1(-0.012), en1(0.03)]); } });
    pies.push(pie);
  });
  // ---- La cabeza: redonda, con mentón, nariz y orejas.
  const RK = v3(R, R * 1.03, R * 1.0), cabeza: Parte[] = [huevo(O, RK, solo('cabeza'), 0.02), huevo(O.clone().add(v3(0, -0.062 * e, 0.03 * e)), v3(ella ? 0.102 : 0.116, 0.092, 0.104).multiplyScalar(e), solo('cabeza'), 0.05 * e), huevo(O.clone().add(v3(0, -0.032 * e, R + 0.003 * e)), v3(0.0165, 0.0165, 0.0165).multiplyScalar(e * (ella ? 0.88 : 1.1)), solo('cabeza'), 0.02 * e), tramo([O.clone().add(v3(0, 0.012 * e, R * 0.985)), O.clone().add(v3(0, -0.026 * e, R + 0.002 * e))], S([0.006, 0.011]), solo('cabeza'), 0.02 * e)];
  for (const s of LADOS) { cabeza.push(huevo(O.clone().add(v3(s * R * 1.0, -0.018 * e, -0.008 * e)), v3(0.0125, 0.034, 0.0225).multiplyScalar(e), solo('cabeza'), 0.012 * e, new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.15, s * 0.35, 0)))); }
  const entera = campo(cabeza), hueco = LADOS.map((s) => huevo(O.clone().add(v3(s * (R + 0.013 * e), -0.014 * e, 0.0 * e)), v3(0.006, 0.02, 0.012).multiplyScalar(e), solo('cabeza'), 0)), ENTERA: Campo = (x, y, z) => { let d = entera(x, y, z); for (const h of hueco) d = corta(d, -h.d(x, y, z), 0.006); return d; };
  // Todo junto, para que el cuello siga a la cabeza, la muñeca a la mano y el tobillo al pie. Cada parte se talla con el detalle que necesita.
  const cb = campo(cuerpo), cm = manos.map(campo), cp = pies.map(campo), TODO: Campo = (x, y, z) => { let d = funde(cb(x, y, z), ENTERA(x, y, z), 0.03 * e); for (let i = 0; i < 2; i++) { if (y < 0.2) d = funde(d, cp[i](x, y, z), 0.012); if (Math.abs(x) > 0.2) d = funde(d, cm[i](x, y, z), 0.01); } return d; }, PLANO: Campo = (x, y, z) => corta(TODO(x, y, z), 0.001 - y, 0.008);
  const PC = O.y - 0.13 * e, WY = LADOS.map((s) => ({ W: en('muneca', s), D: en('muneca', s).sub(en('codo', s)).normalize() })), enMano = (x: number, y: number, z: number, m: number) => WY.some(({ W, D }) => (x - W.x) * D.x + (y - W.y) * D.y + (z - W.z) * D.z > m && Math.abs(x - W.x) < 0.2 && y > 0.3), todas = [...cuerpo, ...cabeza, ...manos.flat(), ...pies.flat()];
  /** Cuánto cielo ve un punto de la superficie: se mira cuánto lugar libre hay delante. */
  const cielo = (f: Campo, p: V3, n: V3) => { let s = 0; for (const [h, k] of [[0.02, 0.4], [0.06, 0.6]]) s += k * Math.min(1, Math.max(0, f(p.x + n.x * h, p.y + n.y * h, p.z + n.z * h) / h)); return 0.3 + 0.66 * s; };
  const color = new THREE.Color(), armar = (t: Talla, tono: (p: V3, n: V3) => THREE.Color, dato: (p: V3, n: V3) => [number, number], f: Campo, partes: Parte[], s: number): THREE.BufferGeometry => {
    const n = t.P.length / 3, C = new Float32Array(n * 3), D = new Float32Array(n * 4), W = new Float32Array(n * 4), J = new Uint8Array(n * 4), p = v3(), m = v3();
    for (let i = 0; i < n; i++) { p.fromArray(t.P, i * 3); m.fromArray(t.N, i * 3); tono(p, m).toArray(C, i * 3); D.set([cielo(f, p, m), ...dato(p, m), 1], i * 4); const l = Object.entries(pesos(partes, p, s)).filter((x) => x[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), r = l.reduce((a, x) => a + x[1], 0); l.forEach(([h, x], k) => { J[i * 4 + k] = NH[h]; W[i * 4 + k] = x / r; }); }
    const g = new THREE.BufferGeometry(), a = (k: string, l: Float32Array, z: number) => g.setAttribute(k, new THREE.BufferAttribute(l, z)); a('position', new Float32Array(t.P), 3); a('normal', new Float32Array(t.N), 3); a('color', C, 3); a('dato', D, 4); a('skinWeight', W, 4); g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); g.setIndex(t.I); return g;
  };
  // Los colores de la piel: más rosada en las mejillas, la nariz, las orejas, los codos, las rodillas, los nudillos y los talones.
  const piel = new THREE.Color(PIEL), rosa = new THREE.Color('#c9714f'), hondo = new THREE.Color('#7a4128'), labio = new THREE.Color(ella ? '#b0553f' : '#a8604a'), rubor: [V3, number, number][] = [[O.clone().add(v3(0, -0.03 * e, R)), 0.03, 0.45]]; for (const s of LADOS) rubor.push([O.clone().add(v3(s * 0.085 * e, -0.045 * e, 0.12 * e)), 0.05, ella ? 0.5 : 0.35], [O.clone().add(v3(s * R, -0.018 * e, 0)), 0.045, 0.45], [en('codo', s), 0.06, 0.28], [en('rodilla', s).add(v3(0, 0, 0.05)), 0.06, 0.25], [en('nudillos', s), 0.05, 0.2], [en('tobillo', s).add(v3(0, -0.05, -0.05)), 0.05, 0.25]);
  // El ombligo: un hoyito en la panza, apoyado justo sobre la piel, con su sombra. Va en un parche de malla más fina.
  const ombligo = v3(0, cad + 0.142 * e, 0.2 * e); for (let k = 0; k < 40; k++) ombligo.z -= TODO(0, ombligo.y, ombligo.z) * 0.8;
  const hoyito: Campo = (x, y, z) => corta(TODO(x, y, z), -(Math.hypot(x / 0.0085, (y - ombligo.y) / 0.0125, (z - ombligo.z) / 0.011) / e - 1) * 0.0085 * e, 0.007), enPanza = (x: number, y: number, z: number, r: number) => z > 0 && Math.abs(x) < r * e && Math.abs(y - ombligo.y) < r * e;
  const boca = O.clone().add(v3(0, -0.079 * e, 0)), tonoPiel = (p: V3) => { color.copy(piel); let k = 0; for (const [c, r, x] of rubor) k = Math.max(k, x * suave(r * e - p.distanceTo(c), 0, r * e)); color.lerp(rosa, k); if (p.y < 0.06 && p.z > 0.05) for (const [a, b] of surcos) { const t = Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / ((b.x - a.x) ** 2 + (b.z - a.z) ** 2))), d = Math.hypot(p.x - L(a.x, b.x, t), p.z - L(a.z, b.z, t)); color.lerp(hondo, 0.75 * suave(0.0052 - d, 0, 0.0045)); } if (enPanza(p.x, p.y, p.z, 0.03)) color.lerp(hondo, 0.7 * suave(1.35 - Math.hypot(p.x / 0.0085, (p.y - ombligo.y - 0.001) / 0.0125) / e, 0, 0.6)); if (p.z > O.z + 0.1 * e) { const dx = (p.x - boca.x) / (0.026 * e), dy = (p.y - boca.y - 0.006 * e * dx * dx) / (0.0062 * e); color.lerp(labio, suave(1.5 - Math.hypot(dx, dy), 0, 0.7) * 0.85); } return color; };
  const datoPiel = (p: V3, n: V3): [number, number] => { const fino = 1 - Math.min(1, Math.max(0, -TODO(p.x - n.x * 0.014, p.y - n.y * 0.014, p.z - n.z * 0.014) / 0.013)), sucio = Math.max(0.1, suave(0.1 - p.y, 0, 0.06), enMano(p.x, p.y, p.z, -0.02) ? 0.9 : 0, 0.75 * suave(0.075 - Math.min(...LADOS.map((s) => p.distanceTo(en('rodilla', s)))), 0, 0.03)); return [Math.min(0.6, 0.1 + fino * 0.6), sucio]; };
  /** Hasta dónde llega el pantalón: la cintura, y cuánto baja por cada pierna (negativo, tapado). "pierna": a cuánto de la ingle está. */
  const cinturaY = cad + (ella ? 0.085 : 0.088) * e, enPierna: Campo = (x, y, z) => { const { A, D } = ejesP[x < 0 ? 0 : 1]; return (x - A.x) * D.x + (y - A.y) * D.y + (z - A.z) * D.z; }, borde: Campo = (x, y, z) => enPierna(x, y, z) - 0.215 * e;
  // Lo que queda bien adentro de la ropa no se dibuja.
  const caja = (a: V3, b: V3) => new THREE.Box3().setFromPoints([a, b]), tapa: Campo = (x, y, z) => ((borde(x, y, z) < -0.032 * e && y < cinturaY - 0.028 * e && Math.abs(x) < 0.24 * e) || (ella && y > cad + 0.385 * e && y < cad + 0.41 * e && Math.abs(x) < 0.125 * e) ? 1 : 0), pelada = (x: number, y: number, z: number) => !tapa(x, y, z), l: THREE.BufferGeometry[] = [], hacer = (f: Campo, a: V3, b: V3, h: number, donde: (x: number, y: number, z: number) => boolean, s = 0.012, partes = todas, alisa = 1) => armar(tallar(f, caja(a, b), h, donde, alisa), tonoPiel, datoPiel, f, partes, s);
  const ax = en('muneca').x + 0.06;
  l.push(hacer(TODO, v3(-ax, 0.1 * e, -0.2), v3(ax, PC + 0.02, 0.2), 0.0185, (x, y, z) => y > 0.115 * e && y < PC && !enMano(x, y, z, -0.04) && pelada(x, y, z) && !enPanza(x, y, z, 0.03), 0.012, [...cuerpo, cabeza[0]], 3));
  l.push(hacer(hoyito, v3(-0.075 * e, ombligo.y - 0.075 * e, 0.02), v3(0.075 * e, ombligo.y + 0.075 * e, 0.17 * e), 0.0042, (x, y, z) => enPanza(x, y, z, 0.057), 0.012, [cuerpo[0]], 8));
  l.push(hacer(TODO, v3(-0.22 * e, PC - 0.045, -0.2 * e + O.z), v3(0.22 * e, O.y + 0.2 * e, 0.21 * e + O.z), 0.0115, (_x, y, z) => y > PC - 0.026 && y - O.y < 0.09 * e + (z - O.z) * 0.5, 0.012, [cuerpo[0], cuerpo[1], ...cabeza]));
  const mitad: Talla[] = [], par = (n: number, i: number, hace: () => Talla): Talla => (i ? espejo(mitad[n]) : (mitad[n] = hace()));
  LADOS.forEach((s, i) => {
    const W = en('muneca', s), T1 = en('tobillo', s), F = en('falanges', s), c = caja(W, F).union(caja(W, en('pulgar3', s))).expandByScalar(0.075 * e); l.push(armar(par(0, i, () => tallar(TODO, c, 0.006, (x, y, z) => enMano(x, y, z, -0.07))), tonoPiel, datoPiel, TODO, [cuerpo[0], ...cuerpo.slice(ella ? 2 : 4), ...manos[i]], 0.004));
    l.push(armar(par(1, i, () => tallar(PLANO, caja(v3(T1.x - 0.08, -0.012, -0.08), v3(T1.x + 0.08, 0.17, 0.22)), 0.0056, (_x, y) => y < 0.147 * e)), tonoPiel, datoPiel, PLANO, pies[i], 0.005));
  });
  // ---- Lo que lleva puesto: la misma forma, un poco más gorda, con sus arrugas y sus elásticos.
  const ropa: THREE.BufferGeometry[] = [], soga = new Malla(), tela = new THREE.Color(T.tela), ruedo = new THREE.Color(T.ruedo), pone = (f: Campo, a: V3, b: V3, h: number, c: THREE.Color, cuero = 0.1, alisa = 2) => ropa.push(armar(tallar(f, caja(a, b), h, /* lo que queda del lado de adentro no se ve */ (x, y, z) => TODO(x, y, z) > -0.006 - h * 0.6, alisa), () => color.copy(c), () => [cuero, 0.2], f, cuerpo, 0.012));
  const HIP = 0.24 * e, arruga: Campo = (x, y, z) => 0.0075 + 0.0011 * Math.sin(Math.atan2(x, z) * 9 + y * 90) + 0.0009 * Math.sin(y * 150 + Math.abs(x) * 60), abajo = campo([cuerpo[0], ...bajos]), TIRO = cad - 0.105 * e;
  /** El pantalón es más suelto cuanto más abajo, y entre las piernas se separa: son dos tubos. */
  const gorda = (g: number): Campo => (x, y, z) => { const d = abajo(x, y, z) - arruga(x, y, z) - 0.013 * suave(enPierna(x, y, z), 0.03 * e, 0.21 * e) - g; return corta(d, Math.min(0.004 - Math.abs(x), TIRO - y), 0.004); }, corto = new THREE.Color(T.corto), costura = new THREE.Color(T.costura);
  {
    const a = v3(-HIP - 0.02, cad - 0.3 * e, -0.21), b = v3(HIP + 0.02, cinturaY + 0.03, 0.21), y1 = cad + 0.04 * e; pone((x, y, z) => corta(corta(gorda(0)(x, y, z), y - cinturaY), borde(x, y, z)), a, b, 0.0125, corto);
    pone((x, y, z) => corta(corta(gorda(0.003)(x, y, z), -0.014 * e - borde(x, y, z), 0.004), borde(x, y, z) - 0.002, 0.004), a, v3(b.x, cad - 0.12 * e, b.z), 0.0095, costura); pone((x, y, z) => corta(corta(gorda(0.004)(x, y, z), cinturaY - 0.024 * e - y, 0.004), y - cinturaY - 0.003, 0.004), v3(a.x, cinturaY - 0.05, a.z), b, 0.01, new THREE.Color(T.cinto));
    // Los cuatro bolsillos: un parche cosido, con la boca marcada. "z": 1 adelante, -1 atrás.
    for (const [z0, dentro, fuera, baja] of [[1, 0.05, 0.128, 0.115], [-1, 0.036, 0.112, 0.092]]) {
      const parche = (g: number, m: number, sube: number): Campo => (x, y, z) => { const X = Math.abs(x), f = Math.max(X - (fuera - m) * e, (dentro + m) * e - X, cad - (baja - m) * e - y, y - sube); return corta(corta(gorda(g)(x, y, z), f, 0.006), 0.02 - z * z0, 0.002); };
      pone(parche(0.0045, 0, y1), v3(-0.14 * e, cad - 0.14 * e, z0 < 0 ? -0.21 : 0), v3(0.14 * e, y1 + 0.02, z0 < 0 ? 0 : 0.21), 0.0085, costura); pone(parche(0.0075, 0.0075, y1 - 0.016 * e), v3(-0.14 * e, cad - 0.14 * e, z0 < 0 ? -0.21 : 0), v3(0.14 * e, y1 + 0.02, z0 < 0 ? 0 : 0.21), 0.0085, corto);
    }
  }
  if (ella) {
    // El corpiño: tela lisa que cubre todo el busto y da la vuelta, con dos breteles anchos y el broche atrás.
    const y1 = cad + 0.355 * e, sinBrazos = campo([cuerpo[0]]), relleno = LADOS.map((s) => huevo(v3(s * 0.066 * e, cad + 0.425 * e, 0.07 * e), v3(0.062, 0.058, 0.052).multiplyScalar(e), solo('pecho'), 0)), forma: Campo = (x, y, z) => { let d = sinBrazos(x, y, z); if (z > 0) for (const r of relleno) d = funde(d, r.d(x, y, z), 0.04 * e); return d - 0.0085; }, escote: Campo = (x, y, z) => { const k = Math.abs(x) / e, f = suave(z, -0.03, 0.05); return y - cad - L(0.425, L(0.472, 0.515, suave(k, 0.015, 0.095)) - 0.03 * suave(k, 0.11, 0.155), f) * e; }, A = v3(-0.2 * e, y1 - 0.02, -0.17), B = v3(0.2 * e, cad + 0.55 * e, 0.18);
    pone((x, y, z) => corta(corta(forma(x, y, z), escote(x, y, z), 0.005), y1 - y, 0.005), A, B, 0.0115, tela); pone((x, y, z) => corta(corta(forma(x, y, z) - 0.005, y1 - 0.003 - y, 0.004), y - y1 - 0.016 * e, 0.004), A, v3(B.x, y1 + 0.04, B.z), 0.0095, ruedo); pone((x, y, z) => corta(corta(forma(x, y, z) - 0.0055, -0.0125 * e - escote(x, y, z), 0.004), escote(x, y, z) - 0.002, 0.004), A, B, 0.0085, ruedo, 0.1, 3);
    // Los breteles van apoyados sobre el hombro, del frente a la espalda.
    const piso = campo(cuerpo.filter((_, i) => i !== 1));
    for (const s of LADOS) { const N = 16, pts: V3[] = [], ns: V3[] = []; for (let i = 0; i <= N; i++) { const g = L(-0.12, Math.PI + 0.12, i / N), c = v3(s * L(0.094, 0.082, i / N) * e, cad + 0.44 * e, 0), d = v3(0, Math.sin(g) * 1.25 - 0.1, Math.cos(g)).normalize(); let r = 0.05; for (let k = 0; k < 30; k++) r -= piso(c.x + d.x * r, c.y + d.y * r, c.z + d.z * r) * 0.8; pts.push(c.addScaledVector(d, r + 0.0045)); ns.push(d); } soga.tubo(pts.map((c, i) => { const tg = pts[Math.min(N, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), n = ns[i].clone().addScaledVector(tg, -ns[i].dot(tg)).normalize(); return { c, a: v3().crossVectors(n, tg).multiplyScalar(0.0125 * e), b: n.multiplyScalar(0.0045 * e), w: pesos(cuerpo, c, 0.012), tono: T.ruedo, d: [0.95, 0.1, 0.1] as Dato }; }), 8); }
    soga.bola(v3(0, y1 + 0.03 * e, -0.106 * e), v3(0.014, 0.019, 0.007).multiplyScalar(e), tronco(v3(0, y1, 0)), T.ruedo, [0.9, 0.1, 0.1], undefined, 10);
  }
  // ---- Las correas de la bolsa y de la mochila: van apoyadas sobre el cuerpo, y lo colgado, contra él.
  const lomo = campo([cuerpo[0], ...(ella ? [] : [cuerpo[2], cuerpo[3]]), ...trapecios, ...bajos]), busto = ella ? LADOS.map((s) => huevo(v3(s * 0.066 * e, cad + 0.425 * e, 0.07 * e), v3(0.062, 0.058, 0.052).multiplyScalar(e), solo('pecho'), 0)) : [], pegado: Campo = (x, y, z) => { let d = lomo(x, y, z); if (z > 0) for (const r of busto) d = funde(d, r.d(x, y, z), 0.04 * e); return Math.min(d - (ella && y > cad + 0.3 * e ? 0.018 : y < cinturaY + 0.01 ? 0.014 : 0.001), TODO(x, y, z) - 0.0015); };
  /** Hasta dónde se llega desde afuera antes de tocar el cuerpo. */ const tocar = (p: V3, d: V3) => { const r = p.clone(); for (let k = 0; k < 60; k++) r.addScaledVector(d, pegado(r.x, r.y, r.z) * 0.8); return r; };
  const correa = (m: Malla, l: [number, number, number][], suelto: number) => {
    const c = new THREE.CatmullRomCurve3(l.map((p) => v3(...p))), N = 40, h = 0.002, pts = Array.from({ length: N + 1 }, (_, i) => c.getPoint(i / N)), nor: V3[] = [];
    pts.forEach((p, i) => { const g = v3(); for (let k = 0; k < 24; k++) { const f = pegado(p.x, p.y, p.z); g.set(pegado(p.x + h, p.y, p.z) - pegado(p.x - h, p.y, p.z), pegado(p.x, p.y + h, p.z) - pegado(p.x, p.y - h, p.z), pegado(p.x, p.y, p.z + h) - pegado(p.x, p.y, p.z - h)).normalize(); if ((i > suelto && i < N - suelto) || f < 0.005) p.addScaledVector(g, (0.005 - f) * 0.7); } nor.push(g.clone()); });
    m.tubo(pts.map((p, i) => { const tg = pts[Math.min(N, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), n = nor[i].clone().addScaledVector(tg, -nor[i].dot(tg)).normalize(); return { c: p, a: v3().crossVectors(n, tg).multiplyScalar(0.0165 * e), b: n.multiplyScalar(0.0055 * e), w: pesos(cuerpo, p, 0.012), tono: i % 2 ? '#ac8b50' : '#c9ab74', d: [0.95, 0.1, 0.1] as Dato }; }), 8);
  };
  const zb = tocar(v3(0.08, cad + 0.38 * e, -0.35), v3(0, 0, 1)).z, zc = tocar(v3(0.08, cad + 0.12 * e, -0.35), v3(0, 0, 1)).z, atras = Math.min(zb, zc) - 0.116, mz = atras + 0.1, my = cad + 0.07 * e, correas = { bolsa: new Malla(), mochila: new Malla() };
  for (const s of LADOS) correa(correas.mochila, [[s * 0.1, my + 0.395, mz], [s * 0.094 * e, cad + 0.52 * e, -0.05 * e], [s * 0.097 * e, cad + 0.51 * e, 0.05 * e], [s * 0.103 * e, cad + 0.41 * e, 0.13 * e], [s * 0.125 * e, cad + 0.29 * e, 0.1 * e], [s * 0.15 * e, cad + 0.21 * e, 0], [s * 0.14, my + 0.09, mz]], 4);
  const G = 1.95, fuera = v3(Math.sin(G), 0, Math.cos(G)), cadera = tocar(fuera.clone().multiplyScalar(0.4).add(v3(0, cad - 0.02 * e)), fuera.clone().negate()), colgada = cadera.clone().addScaledVector(fuera, 0.05).setY(cad + 0.045 * e - 0.27), boca1 = colgada.clone().add(v3(Math.cos(G) * -0.1, 0.262, Math.sin(G) * 0.1)), boca2 = colgada.clone().add(v3(Math.cos(G) * 0.1, 0.262, Math.sin(G) * -0.1));
  correa(correas.bolsa, [boca1.toArray(), [0.115 * e, cad + 0.17 * e, 0.1 * e], [0.035 * e, cad + 0.31 * e, 0.13 * e], [-0.045 * e, cad + 0.43 * e, 0.13 * e], [-0.088 * e, cad + 0.52 * e, 0.02], [-0.07 * e, cad + 0.46 * e, -0.1 * e], [0, cad + 0.3 * e, -0.12 * e], [0.07 * e, cad + 0.16 * e, -0.11 * e], boca2.toArray()], 3);
  // ---- La cara y el pelo.
  const PE = peinado(sexo, O, RK, e, ENTERA); const unir = (l2: THREE.BufferGeometry[]) => mergeGeometries(l2)!;
  return { piel: unir(l), ropa: unir([...ropa, soga.geo()]), gorro: unir([...PE.capas.map(([t, c]) => armar(t, () => color.set(c), () => [0, 0], ENTERA, [cabeza[0]], 0.01)), PE.firme.geo()]), pelo: PE.pelo, hilos: PE.hilos, correas: { bolsa: correas.bolsa.geo(), mochila: correas.mochila.geo() }, cuelga: { bolsa: { p: colgada, gira: G }, mochila: { p: v3(0, my, atras), gira: Math.PI } } };
}

/** Cuántos nudos tiene cada hilo del pelo largo. */
export const NUDOS = 7;
type Peinado = Pick<Muneco, 'pelo' | 'hilos'> & { firme: Malla; capas: [Talla, string][] };
/** La cara (ojos, cejas y barba) y el pelo. "RK": los radios de la cabeza. */
function peinado(sexo: Sexo, O: V3, RK: V3, e: number, cara: Campo): Peinado {
  const T = COLOR[sexo], ella = sexo === 'mujer', firme = new Malla(), capas: [Talla, string][] = [], w = { cabeza: 1 }, gr = Math.PI / 180;
  /** Una dirección desde el centro de la cabeza: "g" desde el frente hacia la izquierda, "a" hacia arriba, en grados. */
  const dir = (g: number, a: number) => v3(Math.sin(g * gr) * Math.cos(a * gr), Math.sin(a * gr), Math.cos(g * gr) * Math.cos(a * gr)), craneo = (d: V3) => 1 / Math.hypot(d.x / RK.x, d.y / RK.y, d.z / RK.z), enCara = (g: number, a: number, sale = 0) => { const d = dir(g, a); let t = RK.x * 0.8; for (let k = 0; k < 20; k++) t -= cara(O.x + d.x * t, O.y + d.y * t, O.z + d.z * t) * 0.9; return O.clone().addScaledVector(d, t + sale); };
  // Ojos chicos y oscuros, con un punto de brillo, y las cejas.
  for (const s of LADOS) {
    const c = enCara(s * 18, 1.5, -0.002 * e), n = c.clone().sub(O).normalize(); firme.bola(c, v3(ella ? 0.0135 : 0.0122, ella ? 0.021 : 0.018, 0.0078).multiplyScalar(e), w, '#1c1210', [1, 0, 0], (p) => { const d = p.clone().sub(c); p.copy(c).add(d.applyAxisAngle(v3(0, 1), s * 0.3)); }, 14); firme.bola(c.clone().addScaledVector(n, 0.0062 * e).add(v3(0.0035 * e, 0.007 * e)), v3(0.0032, 0.0038, 0.0025).multiplyScalar(e), w, '#f4ece0', [1, 0, 0], undefined, 8);
    const l = [9, 14, 20, 26].map((g, i) => ({ c: enCara(s * g, (ella ? [13.2, 15, 15, 12] : [11.4, 13.4, 13.6, 11.2])[i], 0.001 * e), r: (ella ? [0.0025, 0.0036, 0.0032, 0.0014] : [0.004, 0.0058, 0.0052, 0.0022])[i] * e })); firme.tubo(l.map(({ c: o, r }) => ({ c: o, a: v3(0, r), b: v3(0, 0, r * 0.8), w, tono: T.ceja, d: [1, 0, 0] as Dato })), 8);
    if (ella) firme.tubo([0, 0.5, 1].map((t) => ({ c: enCara(s * (20 + 6.5 * t), 7.2 + 1.5 * t, 0.002 * e), a: v3(0, 0.0024 * e * (1 - 0.7 * t)), b: v3(0, 0, 0.002 * e), w, tono: '#1c1210', d: [1, 0, 0] as Dato })), 6);
  }
  const caja = new THREE.Box3().setFromCenterAndSize(O, v3(0.42, 0.44, 0.44).multiplyScalar(e)), D = v3(), angulos = (x: number, y: number, z: number): [number, number] => { D.set(x - O.x, y - O.y, z - O.z); return [Math.atan2(D.x, D.z) / gr, Math.asin(D.y / (D.length() || 1)) / gr]; }, sigue = (g: number, l: [number, number][]) => { const a = Math.abs(g); let i = 0; while (i < l.length - 2 && a > l[i + 1][0]) i++; return L(l[i][1], l[i + 1][1], suave(a, l[i][0], l[i + 1][0])); };
  /** Desde qué altura hay pelo, según hacia dónde mira. */
  const linea: [number, number][] = ella ? [[0, 47], [35, 42], [58, 22], [78, 14], [104, 12], [122, -30], [180, -42]] : [[0, 40], [38, 40], [55, 24], [70, 12], [80, -6], [86, 12], [106, 12], [120, -16], [180, -34]];
  capas.push([tallar((x, y, z) => { const [g, a] = angulos(x, y, z); return corta(cara(x, y, z) - 0.011 * e, (sigue(g, linea) - a) * gr * RK.x, 0.008); }, caja, ella ? 0.0125 : 0.0105, (x, y, z) => cara(x, y, z) > -0.012), T.hondo]);
  /** Un mechón: una cinta gruesa que nace ancha y termina en punta, apoyada sobre la cabeza. */
  const mechon = (camino: V3[], ancho: number, gordo: number, tono: string, sale: (t: number) => number, F = 7, n = 7, anota?: (t: number) => void, m = firme) => {
    const c = new THREE.CatmullRomCurve3(camino.map((d) => d.clone().normalize())), l: Anillo[] = [];
    for (let f = 0; f <= F; f++) { const t = f / F, d = c.getPoint(t).normalize(), o = O.clone().addScaledVector(d, craneo(d) + sale(t) * e), tg = c.getTangent(t); tg.addScaledVector(d, -tg.dot(d)).normalize(); const x = v3().crossVectors(d, tg), k = Math.min(1, 0.45 + t * 2.4) * Math.max(0.06, 1 - t ** 3.2); l.push({ c: o, a: x.multiplyScalar(ancho * k * e), b: d.clone().multiplyScalar(gordo * Math.max(0.25, k) * e), w, tono, d: [L(0.72, 1, suave(t, 0, 0.4)), 0, 0] }); anota?.(t); }
    m.tubo(l, n);
  };
  const tono = (i: number) => T.pelo[Math.min(2, Math.floor(azar(i) * 3))];
  if (!ella) {
    // La barba, corta y tupida: mandíbula, mentón y bigote, con la boca libre.
    capas.push([tallar((x, y, z) => { const [g, a] = angulos(x, y, z), b = Math.abs(g), pelos = 0.0022 * Math.sin(g * 1.1 + Math.sin(a * 0.35) * 2) * Math.sin(a * 0.22 + 1), alto = sigue(g, [[0, -17], [16, -19], [30, -31], [52, -30], [74, -12], [84, 4], [120, 4]]), hoyo = 1 - Math.hypot(b / 13.5, (a + 29) / 4.6); return corta(corta(cara(x, y, z) - (0.013 + pelos) * e, Math.max(a - alto, b - 86) * gr * RK.x, 0.01), Math.max(hoyo * 0.03, -0.08 * e - (y - O.y) - 0.085 * e), 0.006); }, caja, 0.0085, (x, y, z) => cara(x, y, z) > -0.01), T.pelo[0]]);
    // El pelo corto: nace del remolino y se peina hacia adelante y a los costados, una capa sobre otra.
    const pelo = new Malla(), G: number[] = [], K: number[] = [], base: number[] = [], matas: V3[] = [], remolino = dir(165, 62), N = 215, nm = 12;
    for (let i = 0; i < nm; i++) { const a = 1 - (i + 0.5) / nm * 0.95, g = i * 2.39996; matas.push(v3(Math.sin(g) * Math.sqrt(1 - a * a), a, Math.cos(g) * Math.sqrt(1 - a * a))); const p = matas[i], r = craneo(p); base.push(...O.clone().addScaledVector(p, r - 0.02).toArray(), ...O.clone().addScaledVector(p, r + 0.02).toArray()); }
    for (let i = 0; i < N; i++) {
      const y = 1 - ((i + 0.5) / N) * 1.62, g = i * 2.39996, d = v3(Math.sin(g) * Math.sqrt(1 - y * y), y, Math.cos(g) * Math.sqrt(1 - y * y)), gg = Math.atan2(d.x, d.z) / gr, a = Math.asin(d.y) / gr, borde = sigue(gg, linea); if (a < borde + 4) continue;
      const alto = suave(a, 20, 65), frente = suave(d.z, -0.1, 0.7) * alto, tg = d.clone().sub(remolino); tg.add(v3(0.35 * alto, 0, 0.75 * frente)).addScaledVector(d, -tg.dot(d)).normalize(); tg.applyAxisAngle(d, (azar(i + 7) - 0.5) * 0.7); let largo = L(0.52, 0.64, alto) * (0.8 + 0.35 * azar(i + 31)); const gira = v3().crossVectors(d, tg), paso = (t: number) => d.clone().multiplyScalar(Math.cos(largo * t)).addScaledVector(tg, Math.sin(largo * t)).addScaledVector(gira, 0.08 * Math.sin(t * 3) * (azar(i + 3) - 0.5));
      // Ninguno cruza la cara: el que se pasa de la línea del pelo se corta antes.
      for (let v = 0; v < 8; v++) { const p = paso(1).normalize(), g2 = Math.atan2(p.x, p.z) / gr, sobra = sigue(g2, linea) - Math.asin(p.y) / gr; if (sobra > (Math.abs(g2) < 48 ? 15 : Math.abs(g2) < 112 ? 3 : 11)) largo *= 0.86; else break; }
      if (largo < 0.2) continue; let m = 0; matas.forEach((q, k) => { if (q.distanceTo(d) < matas[m].distanceTo(d)) m = k; });
      const sube = 0.009 + 0.017 * alto + 0.007 * azar(i + 90), punta = 0.004 + 0.014 * frente + 0.006 * azar(i + 55), n = 6, nota = (t: number) => { for (let j = 0; j < n; j++) { G.push(m, m, 0, 0); K.push(0, t ** 1.4); } };
      mechon([paso(-0.12), paso(0.3), paso(0.68), paso(1)], 0.0145 + 0.007 * azar(i + 12), 0.008, tono(i), (t) => 0.004 + sube * Math.sin(Math.PI * Math.min(0.62, t * 0.75 + 0.08)) + punta * t * t, 5, n, nota, pelo); G.push(m, m, 0, 0, m, m, 0, 0); K.push(0, 0, 0, 1);
    }
    const g = pelo.geo(); g.setAttribute('_guias', new THREE.Float32BufferAttribute(G, 4)); g.setAttribute('_lugar', new THREE.Float32BufferAttribute(K, 2)); return { firme, capas, pelo: g, hilos: { n: nm * 2, x: new Float32Array(base), suelto: Float32Array.from({ length: nm * 2 }, (_, i) => i % 2) } };
  }
  // Ella: raya apenas al costado. De ahí los mechones bajan rodeando la cara, pasan por detrás de las orejas y se juntan con el pelo largo.
  const raya = 9;
  for (const s of LADOS) for (let capa = 0; capa < 3; capa++) for (let i = 0; i < 24; i++) {
    const n = i + capa * 24 + (s > 0 ? 90 : 0), u = Math.min(1, (i + capa / 3 + 0.5 * azar(i + capa * 31 + s)) / 23.6), el = L(50, 116, u), a0 = v3(Math.sin(raya * gr) * 0.9, Math.sin(el * gr), Math.cos(el * gr)).normalize(); // recorre la raya, de la frente a la coronilla
    const g1 = s * L(44, 172, u ** 0.85), alto1 = L(34, 30, u) - capa * 3, g2 = s * L(82, 176, u ** 0.8), alto2 = L(6, -6, u), g3 = s * L(112, 178, u ** 0.75), alto3 = L(-24, -38, u) + 22 * (azar(n + 60) - 0.3) * suave(u, 0.2, 0.5), azz = (azar(n) - 0.5) * 9;
    mechon([a0, dir(g1 + azz, alto1 + 12), dir(g2 + azz, alto2 + 4), dir(g3 + azz, alto3)], [0.0165, 0.0115, 0.0085][capa] + 0.004 * azar(n + 5), [0.01, 0.0085, 0.007][capa], tono(n), (t) => 0.007 + capa * 0.004 + L(0.012, 0.002, suave(u, 0.2, 0.7)) * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) + 0.004 * azar(n + 9) - 0.012 * suave(t, 0.7, 1), 9, 6);
  }
  // Un mechón corto a cada lado de la cara, delante de la oreja.
  for (const s of LADOS) for (let i = 0; i < 7; i++) mechon([dir(raya + s * 3, 58 - i * 2), dir(s * (40 + i * 2.8), 37 - i * 0.6), dir(s * (57 + i * 2.8), 5 + azar(i) * 4), dir(s * (63 + i * 1.7 + 5 * azar(i + 9)), -12 - 28 * azar(i + 4 + s))], 0.0095 - i * 0.0004, 0.0068, tono(i + 77 + s * 9), (t) => 0.016 + 0.01 * Math.sin(t * Math.PI) + 0.004 * t, 9, 7);
  return { firme, capas, ...melena(O, e, tono) };
}
/** El pelo largo de ella: mechones que bajan por la espalda, colgados de siete hilos. Cada punto anota entre qué hilos está, a qué altura y cuánto se separa de ellos. */
function melena(O: V3, e: number, tono: (i: number) => string): Pick<Muneco, 'pelo' | 'hilos'> {
  const H = 7, x = new Float32Array(H * NUDOS * 3), suelto = new Float32Array(H * NUDOS), hilo = (u: number, t: number, a = v3()) => { const g = (u - 0.5) * 2.9, cae = t * 0.45, y = 0.08 - cae, r = L(0.138, 0.174, suave(t, 0, 0.22)) * (1 - 0.2 * suave(t, 0.4, 1)); return a.set(Math.sin(g) * r, y, -Math.cos(g) * r * L(1, 0.86, suave(t, 0.4, 1)) - 0.012).multiplyScalar(e).add(O); };
  for (let i = 0; i < H; i++) for (let k = 0; k < NUDOS; k++) { hilo(i / (H - 1), k / (NUDOS - 1)).toArray(x, (i * NUDOS + k) * 3); suelto[i * NUDOS + k] = suave(k, 1.2, 4.2); }
  // La misma curva que hace el dibujo: ver `pelo.ts`.
  const nudo = (g: number, k: number) => v3().fromArray(x, (g * NUDOS + k) * 3), curva = (g: number, t: number): [V3, V3] => { const w = Math.min(1, Math.max(0, t)) * (NUDOS - 1), s = Math.min(Math.floor(w), NUDOS - 2), f = w - s, h = 1 - f, b = nudo(g, s), c = nudo(g, s + 1), a = s ? nudo(g, s - 1) : b.clone().multiplyScalar(2).sub(c), d = s === NUDOS - 2 ? c.clone().multiplyScalar(2).sub(b) : nudo(g, s + 2), m = (q: number[]) => v3().addScaledVector(a, q[0]).addScaledVector(b, q[1]).addScaledVector(c, q[2]).addScaledVector(d, q[3]); return [m([h ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6]), m([-h * h / 2, (3 * f * f - 4 * f) / 2, (-3 * f * f + 2 * f + 1) / 2, (f * f) / 2])]; };
  const marco = (u: number, t: number) => { const w = u * (H - 1), g = Math.min(H - 2, Math.max(0, Math.floor(w))), k = w - g, [pa, da] = curva(g, t), [pb, db] = curva(g + 1, t), T = da.lerp(db, k).normalize(), X = pb.clone().sub(pa); X.addScaledVector(T, -X.dot(T)).normalize(); return { g, k, o: pa.lerp(pb, k), X, Y: v3().crossVectors(T, X), T }; };
  const P: number[] = [], G: number[] = [], K: number[] = [], R: number[] = [], C: number[] = [], Dd: number[] = [], I: number[] = [], c = new THREE.Color(), marcos: ReturnType<typeof marco>[] = [], n = 6, F = 12; let id = 0;
  // Cuatro capas de mechones finos, de adentro hacia afuera. Los de afuera son más finos y terminan a distinta altura.
  for (const [capa, cuantos] of [[0, 11], [1, 26], [2, 32], [3, 26]]) for (let i = 0; i < cuantos; i++) {
    id++; const u0 = 0.03 + 0.94 * ((i + 0.5 + (azar(id) - 0.5) * 0.4) / cuantos), fin = [0.93, 0.92, 0.86, 0.72][capa] + 0.16 * azar(id + 20) - 0.1 * Math.abs(u0 - 0.5), ancho = [0.07, 0.03, 0.023, 0.018][capa] * (0.85 + 0.3 * azar(id + 40)), gordo = [0.016, 0.0105, 0.0088, 0.0075][capa], lejos = [-0.002, 0.012, 0.021, 0.028][capa] + 0.008 * (azar(id + 80) - 0.5), nace = capa > 1 ? 0.02 + 0.26 * azar(id + 100) : 0.12, onda = (azar(id + 60) - 0.5) * 0.09, base = P.length / 3; c.set(tono(id)); const oscuro = [0.66, 0.84, 0.95, 1.04][capa];
    for (let f = 0; f <= F; f++) { const z = f / F, t = L(nace, fin, z), k = (capa > 1 ? Math.min(1, 0.06 + z * 4.5) : Math.min(1, 0.5 + z * 2)) * Math.max(0.05, 1 - z ** 4 * 0.97), uc = 0.5 + (u0 - 0.5) * (1 - 0.1 * z) + onda * Math.sin(z * 5 + id); for (let j = 0; j < n; j++) { const g = (j / n) * 2 * Math.PI, m = marco(Math.min(1, Math.max(0, uc + ancho * k * Math.cos(g))), t), alto = lejos * L(0.6, 1, suave(z, 0, 0.2)) * (1 - 0.35 * z) + gordo * k * Math.sin(g), p = m.o.clone().addScaledVector(m.Y, -alto * e), d = p.clone().sub(m.o); P.push(p.x, p.y, p.z); marcos.push(m); G.push(m.g, m.g + 1, 0, 0); K.push(m.k, t); R.push(d.dot(m.X), d.dot(m.Y), d.dot(m.T), 0); C.push(c.r * oscuro, c.g * oscuro, c.b * oscuro); Dd.push(L(0.7, 0.98, capa / 3) * L(0.8, 1, suave(z, 0, 0.3)), 0, 0, 1); } }
    for (let f = 0; f < F; f++) for (let j = 0; j < n; j++) { const a = base + f * n + j, b = base + f * n + ((j + 1) % n); I.push(a, b, a + n, b, b + n, a + n); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); let N = g.getAttribute('normal') as THREE.BufferAttribute; const v = v3();
  // Afuera es lejos del centro del mechón: si salió al revés, se da vuelta.
  { let s = 0; for (let j = 0; j < n; j++) { const i = 5 * n + j; v.fromArray(P, i * 3); for (let k = 0; k < n; k++) v.addScaledVector(W3.fromArray(P, (5 * n + k) * 3), -1 / n); s += v.dot(W3.fromBufferAttribute(N, i)); } if (s < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); g.computeVertexNormals(); N = g.getAttribute('normal') as THREE.BufferAttribute; } }
  const nl: number[] = []; marcos.forEach((m, i) => { v.fromBufferAttribute(N, i); nl.push(v.dot(m.X), v.dot(m.Y), v.dot(m.T), 0); });
  const f = (k: string, a: number[], t: number) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, t)); f('_guias', G, 4); f('_lugar', K, 2); f('_resto', R, 4); f('_normal', nl, 4); f('color', C, 3); f('dato', Dd, 4); return { pelo: g, hilos: { n: H * NUDOS, x, suelto } };
}
const W3 = v3();
