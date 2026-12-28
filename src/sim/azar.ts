/** Azar con semilla (mulberry32): la misma semilla da siempre la misma serie. */
export class Azar {
  constructor(public estado: number) {}
  /** Número entre 0 (incluido) y 1 (sin incluir). */
  sig(): number {
    this.estado = (this.estado + 0x6d2b79f5) | 0;
    let t = this.estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  entre(a: number, b: number): number { return a + (b - a) * this.sig(); }
  entero(n: number): number { return Math.floor(this.sig() * n); }
}

/** Un número entero que sale solo de la semilla y de un lugar, sin importar qué se pidió antes. */
export const mezclar = (semilla: number, x: number, y: number): number => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(semilla, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
};
const punto = (semilla: number, x: number, y: number): number => mezclar(semilla, x, y) / 4294967296;
/** Una serie de azar propia de cada lugar. */
export const azarEn = (semilla: number, x: number, y: number): Azar => new Azar(mezclar(semilla, x, y));

/**
 * El seno puede diferir en el último decimal entre un navegador y otro. Redondeado da lo mismo en todos,
 * y así una partida del teléfono se puede repetir en otra máquina. En la simulación no se usa Math.sin directo.
 */
export const seno = (x: number): number => Math.round(Math.sin(x) * 1e7) / 1e7;

/** Ruido suave entre 0 y 1: valores que cambian de a poco de un lugar a otro. */
export function ruido(semilla: number, x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = punto(semilla, xi, yi), b = punto(semilla, xi + 1, yi);
  const c = punto(semilla, xi, yi + 1), d = punto(semilla, xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Varias capas de ruido, de lo grande a lo chico. */
export function ruidoCapas(semilla: number, x: number, y: number, capas: number): number {
  let suma = 0, peso = 0.5, total = 0;
  for (let i = 0; i < capas; i++) {
    suma += ruido(semilla + i * 17, x, y) * peso; total += peso;
    peso *= 0.5; x *= 2.03; y *= 2.03;
  }
  return suma / total;
}
