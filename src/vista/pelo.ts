import * as THREE from 'three';
import type { Esqueleto } from './cuerpo';
import type { Lugar } from './posturas';
import { esSuyo } from './piel';
import { type Muneco, NUDOS } from './muneco';

/**
 * El pelo, que se mueve con el cuerpo, con el aire y en el agua. Es solo de la vista: no toca la partida.
 * El largo va colgado de unos hilos invisibles que se mueven como sogas: tiran hacia el peinado, pesan, chocan con el cuerpo y no se estiran. Cada mechón se dibuja entre dos de esos hilos.
 * El corto tiene unas pocas matas que apenas se levantan y vuelven.
 * Las mallas y los hilos los arma `muneco.ts`. La cuenta de la curva es la misma allá que acá.
 */
export interface Aire { /** Velocidad del viento, en metros por segundo. */ e: number; s: number; /** Cuánto está mojado, de 0 a 1. */ mojado: number; /** Si hay agua a la altura cero del mundo. */ agua: boolean; reloj: number; /** Las manos lo juntan: entre qué dos puntos del mundo, y cuánto. */ junta: { a: THREE.Vector3; b: THREE.Vector3; k: number } | null }
/** Lo que necesita cualquier material para dibujar el pelo en su lugar. */
export interface Peinado { uniforms: Record<string, { value: unknown }>; declara: string; pone: string }
export interface Pelo { readonly geo: THREE.BufferGeometry; readonly peinado: Peinado; /** Si la malla va pegada a la cabeza (y se mueve con ella) o ya viene ubicada en el cuerpo. */ readonly pegado: boolean; /** Si tiene la mochila puesta. */ mochila?: boolean; actualizar(dt: number, K: Esqueleto, en: Lugar, a: Aire): void; /** Una punta al azar: dónde está y a qué velocidad va, en el mundo. */ punta(p: V3, v: V3): void }

const PASO = 1 / 60, G = 9.8;
type V3 = THREE.Vector3; const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Lo que el pelo no atraviesa: tramos redondos que van con un hueso. */
interface Tramo { hueso: string; hasta: string; a: V3; b: V3; r: number; pa: V3; pb: V3 }
function tramosDe(K: Esqueleto): Tramo[] {
  const P = K.m.puntos, t = (hueso: string, a: number[], b: number[], r: number, hasta = hueso): Tramo => ({ hueso, hasta, a: v3(...a), b: v3(...b), r, pa: v3(), pb: v3() }), l: Tramo[] = [], o = P.ojo;
  l.push(t('cabeza', [0, o[1] + 0.045, o[2] - 0.075], [0, o[1] - 0.02, o[2] - 0.08], 0.088), t('cuello', [0, P.cuello[1] - 0.02, P.cuello[2]], [0, P.cabeza[1], P.cabeza[2] - 0.02], 0.056));
  l.push(t('pecho', [P.hombro[0] * 0.92, P.hombro[1] - 0.02, P.hombro[2] - 0.012], [-P.hombro[0] * 0.92, P.hombro[1] - 0.02, P.hombro[2] - 0.012], 0.062)); for (const s of [1, -1]) l.push(t('pecho', [s * 0.065, P.hombro[1] - 0.05, -0.01], [s * 0.06, P.pecho[1] - 0.05, -0.005], 0.1));
  for (const [s, k] of [[1, 'I'], [-1, 'D']] as const) l.push(t(`brazo${k}`, [s * P.hombro[0], P.hombro[1], P.hombro[2]], [s * P.codo[0], P.codo[1], P.codo[2]], 0.045)); return l;
}
const cercano = (p: V3, a: V3, b: V3, q: V3) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, k = Math.min(1, Math.max(0, ((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / (x * x + y * y + z * z || 1))); return q.set(a.x + x * k, a.y + y * k, a.z + z * k); };

/** Pasa el pelo del peinado (como viene la malla) al lugar en que está la cabeza ahora, en el mundo. */
function enLaCabeza(K: Esqueleto, en: Lugar, de: Float32Array, a: Float64Array) { const n = K.nudos.cabeza, r = K.restos.cabeza, q = Q.copy(en.giro).multiply(n.q).multiply(Q2.copy(r.q).invert()), o = en.afuera(V.copy(n.p)); for (let i = 0; i < de.length; i += 3) { W.set(de[i], de[i + 1], de[i + 2]).sub(r.p).applyQuaternion(q); a[i] = W.x + o.x; a[i + 1] = W.y + o.y; a[i + 2] = W.z + o.z; } return q; }
const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = v3(), W = v3(), A = v3(), B = v3();

export class PeloLargo implements Pelo {
  readonly pegado = false; readonly geo: THREE.BufferGeometry; readonly peinado: Peinado; private h: Muneco['hilos']; private guias: number;
  /** Dónde está cada nudo, dónde estaba y dónde lo quiere el peinado, en el mundo. */ private x: Float64Array; private antes: Float64Array; private quiere: Float64Array; private previo: Float64Array; private listo = false; private resto = 0;
  /** Largo de cada tramo, y los hilos vecinos con lo que los separa. */ private largo: Float32Array; private pares: { a: number; b: number; d: number }[] = []; private tramos: Tramo[]; private radio: Float32Array;
  private datos: Float32Array; private tex: THREE.DataTexture;
  constructor(m0: Muneco, K: Esqueleto) {
    this.geo = m0.pelo; const h = (this.h = m0.hilos), n = h.n; this.guias = n / NUDOS; this.x = new Float64Array(n * 3); this.antes = new Float64Array(n * 3); this.quiere = new Float64Array(n * 3); this.previo = new Float64Array(n * 3); this.largo = new Float32Array(n);
    const en = (i: number, v: V3) => v.set(h.x[i * 3], h.x[i * 3 + 1], h.x[i * 3 + 2]); for (let i = 0; i < n; i++) if (i % NUDOS) this.largo[i] = en(i, A).distanceTo(en(i - 1, B));
    const g = this.geo.getAttribute('_guias'), ya = new Set<number>(); for (let i = 0; i < g.count; i++) { const a = Math.min(g.getX(i), g.getY(i)), b = Math.max(g.getX(i), g.getY(i)); if (a === b || ya.has(a * 256 + b)) continue; ya.add(a * 256 + b); for (let k = 1; k < NUDOS; k++) this.pares.push({ a: a * NUDOS + k, b: b * NUDOS + k, d: en(a * NUDOS + k, A).distanceTo(en(b * NUDOS + k, B)) }); }
    // Cada nudo respeta la distancia que ya tiene al cuerpo en el peinado: así nada lo empuja cuando está quieto.
    this.tramos = tramosDe(K);
    // La mochila, si la tiene puesta: el pelo cae por afuera.
    const c = m0.cuelga.mochila.p; for (const s of [1, -1]) this.tramos.push({ hueso: 'pecho', hasta: 'pecho', a: v3(s * 0.075, c.y + 0.31, c.z), b: v3(s * 0.075, c.y + 0.1, c.z), r: 0.112, pa: v3(), pb: v3() }); this.radio = new Float32Array(n * this.tramos.length); const T0 = this.tramos.length - 2; this.tramos.forEach((t, j) => { for (let i = 0; i < n; i++) this.radio[i * this.tramos.length + j] = j >= T0 ? 0 : Math.min(t.r + 0.012, en(i, A).distanceTo(cercano(A, t.a, t.b, B)) - 0.002); });
    this.datos = new Float32Array(n * 4); this.tex = new THREE.DataTexture(this.datos, NUDOS, this.guias, THREE.RGBAFormat, THREE.FloatType); for (let i = 0; i < n; i++) this.datos.set([h.x[i * 3], h.x[i * 3 + 1], h.x[i * 3 + 2], 1], i * 4); this.tex.needsUpdate = true;
    this.peinado = { uniforms: { tGuias: { value: this.tex } }, pone: 'transformed = peinar(); peloN = peloE*normalize(_normal.xyz); peloT = peloE[2];', declara: /* glsl */ `
      attribute vec4 _guias; attribute vec2 _lugar; attribute vec4 _resto; attribute vec4 _normal; uniform highp sampler2D tGuias; vec3 peloN, peloT; mat3 peloE;
      vec3 nudo(int g, int k){ return texelFetch(tGuias, ivec2(k, g), 0).xyz; }
      void curva(int g, float t, out vec3 p, out vec3 d){
        float x = clamp(t, 0.0, 1.0)*${(NUDOS - 1).toFixed(1)}; int s = int(min(floor(x), ${(NUDOS - 2).toFixed(1)})); float f = x - float(s), h = 1.0 - f, f2 = f*f, f3 = f2*f;
        vec3 b = nudo(g, s), c = nudo(g, s + 1), a = s == 0 ? 2.0*b - c : nudo(g, s - 1), e = s == ${NUDOS - 2} ? 2.0*c - b : nudo(g, s + 2);
        p = (h*h*h*a + (3.0*f3 - 6.0*f2 + 4.0)*b + (-3.0*f3 + 3.0*f2 + 3.0*f + 1.0)*c + f3*e)/6.0; d = (-h*h*a + (3.0*f2 - 4.0*f)*b + (-3.0*f2 + 2.0*f + 1.0)*c + f2*e)*0.5;
      }
      vec3 peinar(){
        vec3 pa, da, pb, db; vec2 l = _lugar; curva(int(_guias.x + 0.5), l.y, pa, da); curva(int(_guias.y + 0.5), l.y, pb, db);
        vec3 T = normalize(mix(da, db, l.x)), X = pb - pa; X = normalize(X - T*dot(X, T)); peloE = mat3(X, cross(T, X), T); return mix(pa, pb, l.x) + peloE*_resto.xyz;
      }` };
  }
  /** Se puso o se sacó la mochila. */
  set mochila(si: boolean) { if (si === this.conMochila) return; this.conMochila = si; const m = this.tramos.length; for (let i = 0; i < this.radio.length; i += m) for (const j of [m - 2, m - 1]) this.radio[i + j] = si ? this.tramos[j].r : 0; } private conMochila = false;
  actualizar(dt: number, K: Esqueleto, en: Lugar, a: Aire) {
    const { x, antes, quiere, previo, h } = this, q = enLaCabeza(K, en, h.x, quiere).clone();
    // Si apareció en otro lado, empieza peinada.
    if (!this.listo || Math.hypot(quiere[0] - previo[0], quiere[1] - previo[1], quiere[2] - previo[2]) > 1.2) { x.set(quiere); antes.set(quiere); previo.set(quiere); this.listo = true; }
    for (const t of this.tramos) { en.afuera(K.en(t.hueso, t.pa.copy(t.a))); en.afuera(K.en(t.hasta, t.pb.copy(t.b))); }
    this.resto = Math.min(this.resto + dt, 0.1); const pasos = Math.floor(this.resto / PASO); this.resto -= pasos * PASO; const caeE = v3(0, -G).applyQuaternion(q).negate(); caeE.y -= G; for (let i = 1; i <= pasos; i++) this.paso(i / pasos, a, caeE, 1 / pasos);
    if (pasos) previo.set(quiere); for (let i = 0; i < h.n; i++) { en.adentro(V.set(x[i * 3], x[i * 3 + 1], x[i * 3 + 2])); this.datos[i * 4] = V.x; this.datos[i * 4 + 1] = V.y; this.datos[i * 4 + 2] = V.z; } this.tex.needsUpdate = true;
  }
  punta(p: V3, v: V3) { const i = (Math.floor(Math.random() * this.guias) * NUDOS + NUDOS - 1) * 3, { x, antes } = this; p.set(x[i], x[i + 1], x[i + 2]); v.set(x[i] - antes[i], x[i + 1] - antes[i + 1], x[i + 2] - antes[i + 2]).divideScalar(PASO); }
  /** Un sesentavo de segundo. "k": por dónde va entre el cuadro anterior y este. "cae": para dónde tira el peso; con la cabeza derecha es nada, porque el peinado ya viene colgando. */
  private paso(k: number, a: Aire, cae: V3, parte: number) {
    const { x, antes, quiere, previo, h, largo, tramos, radio } = this, n = h.n, m = tramos.length, seco = 1 - 0.62 * a.mojado;
    for (let i = 0; i < n; i++) {
      const j = i * 3, s = h.suelto[i], tx = previo[j] + (quiere[j] - previo[j]) * k, ty = previo[j + 1] + (quiere[j + 1] - previo[j + 1]) * k, tz = previo[j + 2] + (quiere[j + 2] - previo[j + 2]) * k;
      if (i % NUDOS === 0) { antes[j] = x[j]; antes[j + 1] = x[j + 1]; antes[j + 2] = x[j + 2]; x[j] = tx; x[j + 1] = ty; x[j + 2] = tz; continue; }
      // Parte del movimiento de la cabeza lo lleva consigo: al agacharse cae con ella en vez de quedar en el aire.
      const lx = (quiere[j] - previo[j]) * parte * 0.3, ly = (quiere[j + 1] - previo[j + 1]) * parte * 0.72, lz = (quiere[j + 2] - previo[j + 2]) * parte * 0.3; x[j] += lx; antes[j] += lx; x[j + 1] += ly; antes[j + 1] += ly; x[j + 2] += lz; antes[j + 2] += lz;
      const vx = x[j] - antes[j], vz = x[j + 2] - antes[j + 2], sube = x[j + 1] - ty; let vy = x[j + 1] - antes[j + 1]; const hondo = a.agua ? Math.min(1, Math.max(0, 0.01 - x[j + 1]) * 40) : 0; let ax: number, ay: number, az: number, frena: number, tira: number;
      // El aire empuja más cuanto más rápido va; mojado pesa y casi no se levanta. Abajo del agua flota, se abre y todo pasa más despacio.
      const f = i * 1.7, rx = a.e * (0.8 + 0.35 * Math.sin(a.reloj * 2.3 + f)) - vx / PASO, ry = 0.25 * Math.sin(a.reloj * 3.1 + f * 1.3) - vy / PASO, rz = a.s * (0.8 + 0.35 * Math.sin(a.reloj * 1.9 + f * 0.7)) - vz / PASO, c = Math.min(0.13 * Math.hypot(rx, ry, rz), 0.8) * seco * s;
      ax = rx * c + cae.x * s; ay = ry * c + cae.y * s; az = rz * c + cae.z * s; frena = 0.955 - 0.012 * a.mojado; /* las hebras se rozan entre sí: el pelo no sigue de largo como un látigo */ tira = 0.5 * Math.pow(0.012 + 0.01 * a.mojado, s);
      if (sube > 0 && !hondo) { ay -= G * s * Math.min(1, sube * 16); if (vy > 0) vy *= Math.max(0, 1 - sube * 8); } // lo que queda en el aire, cae
      if (hondo) { ax += (Math.sin(a.reloj * 0.9 + f) * 1.4 - ax) * hondo; ay += (4.5 * s + Math.sin(a.reloj * 1.1 + f * 2) * 0.8 - ay) * hondo; az += (Math.cos(a.reloj * 0.8 + f * 1.4) * 1.4 - az) * hondo; frena += (0.86 - frena) * hondo; tira *= 1 - 0.75 * hondo; }
      antes[j] = x[j]; antes[j + 1] = x[j + 1]; antes[j + 2] = x[j + 2]; x[j] += vx * frena + ax * PASO * PASO; x[j + 1] += vy * frena + ay * PASO * PASO; x[j + 2] += vz * frena + az * PASO * PASO;
      x[j] += (tx - x[j]) * tira; x[j + 1] += (ty - x[j + 1]) * tira; x[j + 2] += (tz - x[j + 2]) * tira;
    }
    for (let v = 0; v < 3; v++) {
      for (let i = 0; i < n; i++) { if (i % NUDOS === 0) continue; const j = i * 3, o = j - 3, dx = x[j] - x[o], dy = x[j + 1] - x[o + 1], dz = x[j + 2] - x[o + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, e = (d - largo[i]) / d, w = i % NUDOS === 1 ? 1 : 0.62; x[j] -= dx * e * w; x[j + 1] -= dy * e * w; x[j + 2] -= dz * e * w; if (w < 1) { x[o] += dx * e * 0.38; x[o + 1] += dy * e * 0.38; x[o + 2] += dz * e * 0.38; } }
      // Dos hilos vecinos no se abren tanto como para mostrar el hueco, ni se pisan. Mojados, se juntan.
      for (const p of this.pares) { const j = p.a * 3, o = p.b * 3, dx = x[o] - x[j], dy = x[o + 1] - x[j + 1], dz = x[o + 2] - x[j + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, max = p.d * (1.22 - 0.3 * a.mojado) + 0.004, min = p.d * (0.7 - 0.2 * a.mojado), e = d > max ? (d - max) / d : d < min ? (d - min) / d : 0; if (e) { const w = e * 0.22; x[j] += dx * w; x[j + 1] += dy * w; x[j + 2] += dz * w; x[o] -= dx * w; x[o + 1] -= dy * w; x[o + 2] -= dz * w; } }
      if (a.junta) { // apretado con las manos: de la nuca para abajo queda hecho un solo mechón
        const { a: de, b: hasta, k: fuerza } = a.junta, dy = hasta.y - de.y; for (let i = 0; i < n; i++) { if (i % NUDOS === 0) continue; const j = i * 3; if (x[j + 1] > de.y) continue; const q = dy < -0.02 ? Math.min(1, (x[j + 1] - de.y) / dy) : 1, cx = de.x + (hasta.x - de.x) * q - x[j], cz = de.z + (hasta.z - de.z) * q - x[j + 2], d = Math.sqrt(cx * cx + cz * cz); if (d < 0.024 || d > 0.24) continue; const w = ((d - 0.024) / d) * 0.3 * fuerza; x[j] += cx * w; x[j + 2] += cz * w; }
      }
      if (v < 2) for (let i = 0; i < n; i++) { if (i % NUDOS === 0) continue; const j = i * 3; V.set(x[j], x[j + 1], x[j + 2]); for (let t = 0; t < m; t++) { const r = radio[i * m + t]; if (r <= 0.004) continue; const c = cercano(V, tramos[t].pa, tramos[t].pb, W), dx = V.x - c.x, dy = V.y - c.y, dz = V.z - c.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= r * r) continue; const d = Math.sqrt(d2) || 1e-6, e = (r - d) / d; V.x += dx * e; V.y += dy * e; V.z += dz * e; /* apoyado sobre la piel, se frena */ for (let q = 0; q < 3; q++) antes[j + q] += (x[j + q] - antes[j + q]) * 0.12; } x[j] = V.x; x[j + 1] = V.y; x[j + 2] = V.z; }
    }
  }
}

/** Pelo corto: cada mata es un resorte que se corre a lo sumo un par de centímetros. */
export class PeloCorto implements Pelo {
  readonly pegado = true; readonly geo: THREE.BufferGeometry; readonly peinado: Peinado; private h: Muneco['hilos']; private matas: number; private x: Float64Array; private v: Float64Array; private quiere: Float64Array; private previo: Float64Array; private corre: V3[]; private afuera: V3[]; private listo = false; private resto = 0;
  punta(p: V3, w: V3) { const i = Math.floor(Math.random() * this.matas) * 3, { x, v } = this; p.set(x[i], x[i + 1], x[i + 2]); w.set(v[i], v[i + 1], v[i + 2]); }
  constructor(m0: Muneco) {
    this.geo = m0.pelo; const h = (this.h = m0.hilos); this.matas = h.n / 2; this.x = new Float64Array(this.matas * 3); this.v = new Float64Array(this.matas * 3); this.quiere = new Float64Array(h.n * 3); this.previo = new Float64Array(h.n * 3);
    this.corre = Array.from({ length: this.matas }, () => v3()); this.afuera = this.corre.map((_, i) => v3(h.x[i * 6 + 3] - h.x[i * 6], h.x[i * 6 + 4] - h.x[i * 6 + 1], h.x[i * 6 + 5] - h.x[i * 6 + 2]).normalize());
    this.peinado = { uniforms: { uMatas: { value: this.corre } }, declara: `attribute vec4 _guias; attribute vec2 _lugar; uniform vec3 uMatas[${this.matas}]; vec3 peloN, peloT;`, pone: 'transformed += mix(uMatas[int(_guias.x + 0.5)], uMatas[int(_guias.y + 0.5)], _lugar.x)*_lugar.y; peloN = normal; peloT = vec3(0.0);' };
  }
  actualizar(dt: number, K: Esqueleto, en: Lugar, a: Aire) {
    const { x, v, quiere, previo, h } = this, q = enLaCabeza(K, en, h.x, quiere).clone(), inv = q.clone().invert(); if (!this.listo || Math.hypot(quiere[0] - previo[0], quiere[1] - previo[1], quiere[2] - previo[2]) > 1.2) { for (let i = 0; i < this.matas; i++) for (let k = 0; k < 3; k++) { x[i * 3 + k] = quiere[i * 6 + 3 + k]; v[i * 3 + k] = 0; } previo.set(quiere); this.listo = true; }
    this.resto = Math.min(this.resto + dt, 0.1); const pasos = Math.floor(this.resto / PASO); this.resto -= pasos * PASO; const cae = v3(0, -G).applyQuaternion(q).negate(); cae.y -= G;
    for (let p = 1; p <= pasos; p++) for (let i = 0; i < this.matas; i++) {
      const j = i * 3, o = i * 6 + 3, f = i * 1.9, hondo = a.agua && x[j + 1] < 0 ? 1 : 0, viento = [a.e * (0.8 + 0.5 * Math.sin(a.reloj * 5.3 + f)), 0.3 * Math.sin(a.reloj * 6.1 + f), a.s * (0.8 + 0.5 * Math.sin(a.reloj * 4.7 + f))], c = 1.1 * (1 - 0.8 * a.mojado);
      for (let k = 0; k < 3; k++) { const t = previo[o + k] + ((quiere[o + k] - previo[o + k]) * p) / pasos, vt = (quiere[o + k] - previo[o + k]) / (pasos * PASO), rel = viento[k] - v[j + k]; v[j + k] += (-(x[j + k] - t) * (hondo ? 160 : 420) - (v[j + k] - vt) * (hondo ? 16 : 13) + rel * Math.min(3.2, Math.abs(rel)) * c * (hondo ? 0 : 1) + cae.getComponent(k) * 0.35) * PASO; x[j + k] += v[j + k] * PASO; }
    }
    if (pasos) previo.set(quiere);
    this.corre.forEach((d, i) => { const o = i * 6 + 3; d.set(x[i * 3] - quiere[o], x[i * 3 + 1] - quiere[o + 1], x[i * 3 + 2] - quiere[o + 2]).applyQuaternion(inv); const n = this.afuera[i], s = d.dot(n), min = -0.002 - 0.006 * a.mojado; if (s < min) d.addScaledVector(n, min - s); d.addScaledVector(n, -0.005 * a.mojado); d.clampLength(0, 0.017); });
  }
}

/** Le enseña a un material a dibujar el pelo donde está. */
export function conPeinado(m: THREE.Material, p: Peinado, clave: string, mas?: (s: THREE.WebGLProgramParametersWithUniforms) => void): void {
  m.customProgramCacheKey = () => clave;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, p.uniforms); const conNormal = s.vertexShader.includes('#include <normal_vertex>');
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${p.declara} varying vec3 vHebra;`);
    if (conNormal) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `vec3 transformed = position; ${p.pone} vec3 objectNormal = peloN; vHebra = normalMatrix*peloT;`).replace('#include <begin_vertex>', ''); else s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${p.pone} vHebra = peloT;`);
    mas?.(s);
  };
}
/** La luz corre por el pelo a lo largo de cada hebra: dos brillos, uno blanco y angosto y otro ancho, del color del pelo. */
const BRILLO = /* glsl */ `
  uniform vec2 uPelo; vec3 hebra;
  void RE_Direct_Pelo(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 nc, const in PhysicalMaterial m, inout ReflectedLight r) {
    float nl = dot(n, l.direction), da = smoothstep(-0.45, 0.8, nl); r.directDiffuse += l.color*BRDF_Lambert(m.diffuseColor)*da;
    vec3 h = normalize(l.direction + v), t1 = normalize(hebra - n*0.10), t2 = normalize(hebra + n*0.16); float a = dot(t1, h), b = dot(t2, h), k = max(nl + 0.25, 0.0);
    r.directSpecular += 0.45*l.color*k*((0.030 + 0.10*uPelo.x)*pow(sqrt(max(0.0, 1.0 - a*a)), mix(70.0, 160.0, uPelo.x)) + m.diffuseColor*0.55*pow(sqrt(max(0.0, 1.0 - b*b)), 18.0));
  }
  #undef RE_Direct
  #define RE_Direct RE_Direct_Pelo`;
/** El material del pelo. Sin "p", el que va firme en la cabeza. "estado": cuánto está mojado y cuánto polvo tiene. */
export function materialPelo(p: Peinado | null, clave: string, estado: THREE.Vector2): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  conPeinado(m, p ?? { uniforms: {}, declara: 'vec3 peloN, peloT;', pone: 'peloN = normal; peloT = vec3(0.0, -1.0, 0.001);' }, `pelo${clave}`, (s) => {
    esSuyo(s, 2); s.uniforms.uPelo = { value: estado }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 dato; varying float vCielo;').replace('#include <project_vertex>', '#include <project_vertex>\n vCielo = dato.r;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHebra; varying float vCielo;').replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${BRILLO}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(1.0, 0.5, uPelo.x); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.24, 0.17), uPelo.y*0.35);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n hebra = normalize(vHebra + 1e-5);')
      .replace('#include <aomap_fragment>', '{ float o = mix(0.62, 1.0, vCielo); reflectedLight.indirectDiffuse *= o; reflectedLight.directDiffuse *= mix(0.6, 1.0, o); reflectedLight.directSpecular *= o; }');
  });
  return m;
}
