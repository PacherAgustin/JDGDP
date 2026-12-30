/** Lado de la grilla con la que se busca el camino, en metros. */
const PASO = 0.35, LADOS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
export type Punto = [este: number, sur: number];

/** Si se puede ir derecho de un punto a otro. */
export function derecho(libre: (e: number, s: number) => boolean, a: Punto, b: Punto): boolean {
  const x = b[0] - a[0], y = b[1] - a[1], n = Math.ceil(Math.sqrt(x * x + y * y) / 0.12); for (let i = 1; i <= n; i++) if (!libre(a[0] + (x * i) / n, a[1] + (y * i) / n)) return false; return true;
}
/**
 * El camino más corto desde "de" hasta el primer lugar que sirva, rodeando lo que no se puede pisar. Devuelve por dónde doblar, o nada si no hay camino.
 * "cuesta": 1 en lo parejo, más en lo que frena, e infinito en lo que no se pisa. "hacia": para dónde conviene buscar. "tope": hasta cuántos metros se aleja.
 */
export function buscarRuta(cuesta: (e: number, s: number) => number, de: Punto, hacia: Punto, sirve: (e: number, s: number) => boolean, tope: number): Punto[] | null {
  const N = Math.ceil(tope / PASO), W = 2 * N + 1, total = new Float64Array(W * W).fill(Infinity), viene = new Int32Array(W * W).fill(-1), vale = new Float64Array(W * W), cerrada = new Uint8Array(W * W);
  const lugar = (c: number): Punto => [de[0] + ((c % W) - N) * PASO, de[1] + (Math.floor(c / W) - N) * PASO], falta = (p: Punto) => Math.sqrt((p[0] - hacia[0]) ** 2 + (p[1] - hacia[1]) ** 2);
  // Una pila ordenada: siempre sale lo que parece más corto. Con dos iguales, lo que entró primero, para que dé siempre lo mismo.
  const pila: [nota: number, orden: number, celda: number][] = []; let orden = 0; const antes = (a: number, b: number) => pila[a][0] < pila[b][0] || (pila[a][0] === pila[b][0] && pila[a][1] < pila[b][1]), cambia = (a: number, b: number) => { const t = pila[a]; pila[a] = pila[b]; pila[b] = t; };
  const meter = (nota: number, celda: number) => { pila.push([nota, orden++, celda]); for (let i = pila.length - 1; i && antes(i, (i - 1) >> 1); i = (i - 1) >> 1) cambia(i, (i - 1) >> 1); };
  const sacar = () => { const r = pila[0][2], u = pila.pop()!; if (pila.length) { pila[0] = u; for (let i = 0; ; ) { let m = i; for (const h of [2 * i + 1, 2 * i + 2]) if (h < pila.length && antes(h, m)) m = h; if (m === i) break; cambia(i, m); i = m; } } return r; };
  const inicio = N * W + N; total[inicio] = 0; vale[inicio] = 1; meter(falta(de), inicio);
  while (pila.length) {
    const c = sacar(); if (cerrada[c]) continue; cerrada[c] = 1; const p = lugar(c);
    if (sirve(p[0], p[1])) {
      const celdas: Punto[] = []; for (let k = c; k !== inicio; k = viene[k]) celdas.push(lugar(k)); celdas.reverse(); if (!celdas.length) return [];
      // Sin las vueltas que sobran: de cada esquina, derecho hasta lo más lejos que se pueda sin que cueste más.
      const pasa = (e: number, s: number) => cuesta(e, s) < 1.6, r: Punto[] = []; let a: Punto = de; for (let i = 0; i < celdas.length; ) { let j = i; while (j + 1 < celdas.length && derecho(pasa, a, celdas[j + 1])) j++; r.push((a = celdas[j])); i = j + 1; } return r;
    }
    const x = c % W, y = Math.floor(c / W);
    for (const [dx, dy, l] of LADOS) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue; const k = ny * W + nx; if (cerrada[k]) continue; const q = lugar(k), v = (vale[k] ||= cuesta(q[0], q[1])); if (v === Infinity) continue;
      const t = total[c] + l * PASO * v; if (t < total[k] - 1e-9 && cuesta((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) !== Infinity /* entre dos lugares libres puede haber un paso demasiado angosto */) { total[k] = t; viene[k] = c; meter(t + falta(q), k); }
    }
  }
  return null;
}
