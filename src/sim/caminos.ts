/** Búsqueda de caminos sobre las celdas. Se camina en ocho direcciones, sin cortar esquinas. */
export interface Grilla { ancho: number; alto: number; libre(celda: number): boolean }
const VECINOS = [[0, -1, 10], [1, 0, 10], [0, 1, 10], [-1, 0, 10], [1, -1, 14], [1, 1, 14], [-1, 1, 14], [-1, -1, 14]] as const;

/** Camino más corto desde una celda hasta la primera que cumpla "meta". Devuelve las celdas sin contar la de salida, o null. */
export function buscarCamino(g: Grilla, desde: number, meta: (celda: number) => boolean): number[] | null {
  if (meta(desde)) return [];
  const n = g.ancho * g.alto, costo = new Int32Array(n).fill(0x7fffffff), previo = new Int32Array(n).fill(-1);
  // Los costos son enteros chicos: se guardan en pilas por costo, sin necesidad de ordenar.
  const pilas: number[][] = [[desde]]; costo[desde] = 0;
  for (let c = 0; c < pilas.length; c++) for (const celda of pilas[c] ?? []) {
    if (costo[celda] !== c) continue;
    if (c > 0 && meta(celda)) {
      const r: number[] = []; for (let k = celda; k !== desde; k = previo[k]) r.push(k);
      return r.reverse();
    }
    const x = celda % g.ancho, y = (celda - x) / g.ancho;
    for (const [dx, dy, p] of VECINOS) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= g.ancho || ny >= g.alto) continue;
      const v = ny * g.ancho + nx; if (!g.libre(v)) continue;
      if (dx && dy && (!g.libre(y * g.ancho + nx) || !g.libre(ny * g.ancho + x))) continue;
      if (c + p < costo[v]) { costo[v] = c + p; previo[v] = celda; (pilas[c + p] ??= []).push(v); }
    }
  }
  return null;
}

export interface Punto { este: number; sur: number }
/** Si se puede ir en línea recta sin rozar nada. */
export function rectaLibre(g: Grilla, a: Punto, b: Punto): boolean {
  const dx = b.este - a.este, dy = b.sur - a.sur, largo = Math.hypot(dx, dy), pasos = Math.ceil(largo / 0.2);
  for (let i = 0; i <= pasos; i++) {
    const x = a.este + (dx * i) / Math.max(1, pasos), y = a.sur + (dy * i) / Math.max(1, pasos);
    for (const [ex, ey] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) {
      const cx = Math.floor(x + ex), cy = Math.floor(y + ey);
      if (cx < 0 || cy < 0 || cx >= g.ancho || cy >= g.alto || !g.libre(cy * g.ancho + cx)) return false;
    }
  }
  return true;
}
/** Saca los quiebres que sobran, para que la gente no camine en zigzag. */
export function suavizar(g: Grilla, desde: Punto, celdas: number[]): Punto[] {
  const p = celdas.map((c) => ({ este: (c % g.ancho) + 0.5, sur: Math.floor(c / g.ancho) + 0.5 })), r: Punto[] = [];
  let actual = desde, i = 0;
  while (i < p.length) {
    let j = Math.min(p.length - 1, i + 24);
    while (j > i && !rectaLibre(g, actual, p[j])) j--;
    r.push(p[j]); actual = p[j]; i = j + 1;
  }
  return r;
}
