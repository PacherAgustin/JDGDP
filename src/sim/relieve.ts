import datos from '../datos/juego.json';
import formas from '../datos/piedras.json';
import { construccion } from './cosas';
import { hastaElBorde, pisable } from './bordes';
import { claveDe, type Mundo, type Piedra, zonaDe } from './mundo';
import { seno } from './azar';
import { enElMundo, enLaObra, etapaDe, lugarEnElPiso, type Obra, terminada } from './obras';

/**
 * Lo que tiene arriba dónde pararse: las piedras grandes y lo construido con techo. Todo sale de los datos, igual que lo que se dibuja, pero sin mirar el dibujo.
 * Las alturas de acá son de verdad, no desde el suelo de ese punto: quien las use les resta la del suelo.
 */
export interface Arriba {
  /** De qué es. */ de: 'piedras' | 'obras'; zona?: string; id: number; este: number; sur: number;
  /** La altura de lo más alto. */ cima: number;
  /** A qué altura se apoya un pie en ese punto, o nada si ahí no hay dónde. */ apoyo: (e: number, s: number) => number | null;
  /** El lugar firme más cercano a ese punto. */ firme: (e: number, s: number) => [number, number];
  /** Los círculos con los que no deja pasar: este, sur y radio, de a tres. */ choca: number[]; /** Si es una piedra, cuál: no deja pasar con su forma. */ piedra?: Piedra;
}
const T = datos.trepar, N = formas.puntos, PASO = (2 * formas.lado) / (N - 1), CIMAS = formas.modelos.map((l) => Math.max(...l) / 100);
/** La altura de un modelo de tamaño 1 en un punto suyo. Nada, si está muy al borde o en un costado: ahí se resbala. */
function deModelo(modelo: number, x: number, z: number): number | null {
  const l = formas.modelos[modelo], u = (x + formas.lado) / PASO, v = (z + formas.lado) / PASO, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return null;
  const a = l[j * N + i], b = l[j * N + i + 1], c = l[j * N + N + i], d = l[j * N + N + i + 1], fu = u - i, fv = v - j; if (Math.min(a, b, c, d) < CIMAS[modelo] * 100 * T.firme) return null;
  return ((a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv) / 100;
}
/** El medio de la parte firme de cada modelo. */
const MEDIOS = formas.modelos.map((_, m) => { let x = 0, z = 0, n = 0; for (let j = 0; j < N * 2; j++) for (let i = 0; i < N * 2; i++) { const a = -formas.lado + (i * PASO) / 2, b = -formas.lado + (j * PASO) / 2; if (deModelo(m, a, b) !== null) { x += a; z += b; n++; } } return [x / n, z / n]; });
/** Lo de arriba de una piedra. La piedra se acuesta con la pendiente del suelo, igual que al dibujarla. */
export function deLaPiedra(mundo: Mundo, zona: string, c: Piedra): Arriba {
  const d = 0.5 * c.escala, h = (a: number, b: number) => mundo.altura(c.este + a, c.sur + b), base = h(0, 0) - formas.hundida * c.escala, pe = (h(d, 0) - h(-d, 0)) / (2 * d), ps = (h(0, d) - h(0, -d)) / (2 * d), co = seno(c.giro + Math.PI / 2), si = seno(c.giro), k = c.escala, alto = CIMAS[c.modelo] * k;
  const apoyo = (e: number, s: number) => { const x = e - c.este + pe * alto, z = s - c.sur + ps * alto, y = deModelo(c.modelo, (x * co - z * si) / k, (x * si + z * co) / k); return y === null ? null : base + y * k + pe * (e - c.este) + ps * (s - c.sur); };
  const [mx, mz] = MEDIOS[c.modelo], me = c.este - pe * alto + (mx * co + mz * si) * k, ms = c.sur - ps * alto + (mz * co - mx * si) * k;
  return { de: 'piedras', zona, id: c.id, este: me, sur: ms, cima: base + alto, apoyo, firme: haciaElMedio(apoyo, me, ms), choca: [], piedra: c };
}
/** Lo de arriba de las piedras chicas, que se calcula una vez por piedra. */ const CHICAS = new WeakMap<Piedra, Arriba>();
/** Recorre las piedras chicas que están a menos de "margen" de un punto: las que se pasan caminando. "borde": cuánto falta para tocarla; negativo, si el punto está encima. */
export function piedrasBajas(mundo: Mundo, e: number, s: number, margen: number, hacer: (a: Arriba, borde: number) => void) {
  const m = margen + 1; for (let zy = zonaDe(s - m); zy <= zonaDe(s + m); zy++) for (let zx = zonaDe(e - m); zx <= zonaDe(e + m); zx++) for (const c of mundo.zona(zx, zy).cantos) {
    const x = e - c.este, y = s - c.sur, tope = margen + 0.65 * c.escala; if (x * x + y * y > tope * tope || !pisable(c)) continue; const borde = Math.sqrt(x * x + y * y) - hastaElBorde(c, e, s); if (borde > margen) continue;
    let a = CHICAS.get(c); if (!a) CHICAS.set(c, (a = deLaPiedra(mundo, claveDe(zx, zy), c))); hacer(a, borde);
  }
}
const haciaElMedio = (apoyo: Arriba['apoyo'], me: number, ms: number) => (e: number, s: number): [number, number] => { for (let i = 0; i <= 12; i++) { const k = i / 12, x = e + (me - e) * k, y = s + (ms - s) * k; if (apoyo(x, y) !== null) return [x, y]; } return [me, ms]; };

/** Cuál de los diez ejemplares de su tipo es una obra: cambia cómo se ve y sus medidas, no lo que cuesta. */
export const varianteDe = (id: number): number => (Math.abs(id) * 7) % 10;
/** Una medida repartida entre las diez variantes, para que ninguna repita: "orden" (1, 3, 7 o 9) cambia a cuál le toca cada una. */
export const repartida = (variante: number, orden: number, desde: number, hasta: number, corre = 0): number => desde + ((hasta - desde) * ((variante * orden + corre) % 10)) / 9;
/** El refugio: a cuánto del medio apoyan los costados, a cuánto están el fondo y la entrada, y la altura de la cumbre atrás y adelante. */
export function formaDelRefugio(id: number, ancho: number, alto: number) { const v = varianteDe(id), atras = repartida(v, 3, 1.6, 2.1); return { x: (ancho / 2 - 0.05) * repartida(v, 7, 0.86, 1), z: alto / 2 - 0.1, atras, adelante: atras * repartida(v, 9, 0.96, 1.16, 4) }; }
/** La altura del techo del refugio desde su piso, en un punto suyo mirando al sur. */
export function techoEn(id: number, ancho: number, alto: number, x: number, z: number): number { const f = formaDelRefugio(id, ancho, alto); return (f.atras + (f.adelante - f.atras) * ((z / f.z + 1) / 2)) * Math.max(0, 1 - Math.abs(x) / f.x) + T.techo; }
/** Lo de arriba de una construcción, si tiene. Hasta que está terminada solo se le sube para trabajar. */
export function deLaObra(mundo: Mundo, o: Obra, aMedias = false): Arriba | null {
  const t = construccion(o.clave); if (!t.techo || !(aMedias || terminada(o))) return null; const base = mundo.altura(o.este, o.sur), f = formaDelRefugio(o.id, t.ancho, t.alto), dentro = (e: number, s: number): [number, number, boolean] => { const [x, z] = enLaObra(o, e, s); return [x, z, Math.abs(x) <= f.x + 1e-6 && Math.abs(z) <= f.z + 1e-6]; };
  const choca: number[] = []; for (const [x, z, r] of t.paredes) choca.push(...enElMundo(o, x, z), r);
  return { de: 'obras', id: o.id, este: o.este, sur: o.sur, cima: base + f.adelante + T.techo, choca,
    apoyo: (e, s) => { const [x, z, si] = dentro(e, s); return si ? base + techoEn(o.id, t.ancho, t.alto, x, z) : null; },
    firme: (e, s) => { const [x, z] = dentro(e, s); return enElMundo(o, Math.max(-f.x, Math.min(f.x, x)), Math.max(-f.z, Math.min(f.z, z))); } };
}
/** Para poner la pieza que sigue, dónde hay que treparse y a qué altura desde el piso de la obra. Nada, si se llega desde el suelo. */
export function subidaDeTrabajo(o: Obra): { este: number; sur: number; alto: number } | null {
  const t = construccion(o.clave); if (terminada(o)) return null; const { etapa, k } = etapaDe(t, o.hechas), e = t.etapas[etapa], alto = e.sube?.[k] ?? 0; if (!alto) return null;
  const f = formaDelRefugio(o.id, t.ancho, t.alto), [u, v] = lugarEnElPiso(e, k), z = (v * t.alto) / 2, cumbre = f.atras + (f.adelante - f.atras) * ((z / f.z + 1) / 2), [este, sur] = enElMundo(o, Math.sign(u) * f.x * (1 - alto / cumbre), z); return { este, sur, alto };
}
