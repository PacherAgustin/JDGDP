// Juega años enteros con cada forma de jugar y los resume. Uso: npm run balance -- [partidas] [días]
import { ESTILOS, jugar } from './jugador';

const [n, cual, dias] = [Number(process.argv[2] ?? 8), Number(process.argv[3]), Number(process.argv[4] ?? 28)], st = ESTILOS[cual];
const r = Array.from({ length: n }, (_, i) => jugar(i * 37 + 7, st, dias)), pct = (f: (x: (typeof r)[0]) => boolean) => `${Math.round((100 * r.filter(f).length) / n)}%`, prom = (f: (x: (typeof r)[0]) => number) => r.reduce((s, x) => s + f(x), 0) / n;
const causas: Record<string, number> = {}; for (const x of r) for (const m of x.a.muertes) causas[m.causa] = (causas[m.causa] ?? 0) + 1;
console.log([st.nombre.padEnd(28), pct((x) => x.vivos === 2).padStart(5), pct((x) => x.vivos === 1).padStart(5), pct((x) => !x.vivos).padStart(5), prom((x) => x.j.caidas).toFixed(1).padStart(7), prom((x) => x.j.salvados).toFixed(1).padStart(7),
  [0, 1, 2, 3].map((e) => (r.some((x) => x.ritmo[e] !== undefined) ? (r.reduce((s, x) => s + (x.ritmo[e] ?? 0), 0) / r.filter((x) => x.ritmo[e] !== undefined).length).toFixed(0) : '-').padStart(3)).join(' '), ` ${Object.entries(causas).map(([k, v]) => `${k} ${v}`).join(', ')}`, r.some((x) => x.mal.length) ? ` ERRORES: ${r.flatMap((x) => x.mal).slice(0, 3).join('; ')}` : ''].join(' '));
