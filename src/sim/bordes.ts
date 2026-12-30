import datos from '../datos/juego.json';
import formas from '../datos/piedras.json';
import { seno } from './azar';

/**
 * Hasta dónde llega cada piedra a la altura de las piernas, para no atravesarla. Sale de su forma de verdad (`piedras.json`), que es la misma que se dibuja.
 * El borde es una vuelta sin entrantes: contra algo así se resbala siempre para adelante, y nadie se queda trabado en un hueco.
 */
const N = formas.puntos, PASO = (2 * formas.lado) / (N - 1), GIROS = 32, /** Lo que apenas asoma del suelo no molesta. */ ASOMA = (formas.hundida + 0.04) * 100, /** Radio de los círculos con que se tocan los lados. */ REDONDO = 0.22;
const coseno = (g: number) => seno(g + Math.PI / 2);
const altura = (m: number, x: number, z: number): number => {
  const u = (x + formas.lado) / PASO, v = (z + formas.lado) / PASO, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return 0; const l = formas.modelos[m], h = (a: number, b: number) => Math.max(0, l[b * N + a]), fu = u - i, fv = v - j;
  return (h(i, j) * (1 - fu) + h(i + 1, j) * fu) * (1 - fv) + (h(i, j + 1) * (1 - fu) + h(i + 1, j + 1) * fu) * fv;
};
type P = [number, number]; const cruz = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
/** La vuelta de cada modelo de tamaño 1. */
const VUELTAS = formas.modelos.map((_, m) => {
  const l = Array.from({ length: GIROS }, (_, k): P => { const g = (k / GIROS) * 2 * Math.PI; let r = 0.62; while (r > 0.1 && altura(m, seno(g) * r, coseno(g) * r) <= ASOMA) r -= 0.01; return [seno(g) * r, coseno(g) * r]; }).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const media = (q: P[]) => { const r: P[] = []; for (const p of q) { while (r.length > 1 && cruz(r[r.length - 2], r[r.length - 1], p) <= 1e-6) r.pop(); r.push(p); } r.pop(); return r; }; return [...media(l), ...media([...l].reverse())];
});
/** Lo más lejos que llega una piedra de tamaño 1 desde su medio. */
export const LEJOS = VUELTAS.map((l) => l.reduce((m, [x, z]) => Math.max(m, Math.sqrt(x * x + z * z)), 0));
export interface Puesta { este: number; sur: number; giro: number; escala: number; modelo: number }
const CIMAS = formas.modelos.map((l) => Math.max(...l) / 100);
/** Cuánto asoma una piedra del suelo, en metros. */
export const altoDe = (c: Puesta): number => (CIMAS[c.modelo] - formas.hundida) * c.escala;
/** Es chica: se pasa caminando por arriba, con un pie encima, y no frena. */
export const pisable = (c: Puesta): boolean => altoDe(c) < datos.trepar.pisa;
/** El círculo que toca a la piedra justo en el punto de su borde más cercano a ese lugar, si está a menos de "radio". */
export function toqueDe(c: Puesta, e: number, s: number, radio: number, hacer: (este: number, sur: number, r: number, de: Puesta) => void, /** Cuánto menos lugar hay que dejarle. */ angosto = 0) {
  radio -= angosto; const k = c.escala, a = e - c.este, b = s - c.sur, tope = LEJOS[c.modelo] * k + radio; if (a * a + b * b >= tope * tope) return;
  const co = coseno(c.giro), si = seno(c.giro), x = (a * co - b * si) / k, z = (a * si + b * co) / k, l = VUELTAS[c.modelo]; let fuera = Infinity, dentro = -Infinity, nx = 0, nz = 0, px = 0, pz = 0;
  for (let i = 0; i < l.length; i++) {
    const [x0, z0] = l[i], [x1, z1] = l[(i + 1) % l.length], dx = x1 - x0, dz = z1 - z0, largo = Math.sqrt(dx * dx + dz * dz), ux = dz / largo, uz = -dx / largo, d = (x - x0) * ux + (z - z0) * uz;
    if (d <= 0) { if (fuera === Infinity && d > dentro) { dentro = d; nx = ux; nz = uz; px = x - ux * d; pz = z - uz * d; } continue; }
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (largo * largo))), qx = x0 + dx * t, qz = z0 + dz * t, w = (x - qx) * (x - qx) + (z - qz) * (z - qz); if (w < fuera) { fuera = w; px = qx; pz = qz; const n = Math.sqrt(w); nx = n > 1e-6 ? (x - qx) / n : ux; nz = n > 1e-6 ? (z - qz) / n : uz; }
  }
  if (fuera !== Infinity && Math.sqrt(fuera) * k >= radio) return; const mx = px - nx * REDONDO, mz = pz - nz * REDONDO; hacer(c.este + (mx * co + mz * si) * k, c.sur + (mz * co - mx * si) * k, REDONDO * k - angosto, c);
}
/** Cuánto mide desde su medio hacia ese punto. */
export function hastaElBorde(c: Puesta, e: number, s: number): number { const x = e - c.este, y = s - c.sur, d = Math.sqrt(x * x + y * y); return d < 1e-6 ? LEJOS[c.modelo] * c.escala : 3 - (alToque(c, c.este + (x / d) * 3, c.sur + (y / d) * 3, -x / d, -y / d, 3) ?? 3); }
/** Yendo derecho desde un punto hacia (x, y), a cuántos metros toca la piedra; nada, si no la toca antes de "tope". */
export function alToque(c: Puesta, e: number, s: number, x: number, y: number, tope: number): number | null {
  const k = c.escala, a = e - c.este, b = s - c.sur, co = coseno(c.giro), si = seno(c.giro), ox = (a * co - b * si) / k, oz = (a * si + b * co) / k, dx = (x * co - y * si) / k, dz = (x * si + y * co) / k, l = VUELTAS[c.modelo]; let entra = 0, sale = tope;
  for (let i = 0; i < l.length; i++) { const [x0, z0] = l[i], [x1, z1] = l[(i + 1) % l.length], ux = z1 - z0, uz = x0 - x1, d = (ox - x0) * ux + (oz - z0) * uz, v = dx * ux + dz * uz; if (Math.abs(v) < 1e-9) { if (d > 0) return null; continue; } const t = -d / v; if (v < 0) entra = Math.max(entra, t); else sale = Math.min(sale, t); }
  return entra <= sale ? entra : null;
}
