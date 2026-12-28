import { describe, expect, it } from 'vitest';
import { claveDe, Mundo, type Zona, ZONA } from '../src/sim/mundo';

const TIPOS = ['arboles', 'arbustos', 'piedras', 'caidos', 'tocones', 'juncos', 'ramas'] as const;
const todo = (z: Zona) => JSON.stringify([z, Array.from(z.duros)]);
const cosas = (m: Mundo, x0: number, y0: number, n: number) => { const l: { tipo: string; este: number; sur: number; radio: number; escala: number; zona: string }[] = []; for (let y = y0; y < y0 + n; y++) for (let x = x0; x < x0 + n; x++) { const z = m.zona(x, y); for (const t of TIPOS) for (const c of z[t]) l.push({ ...c, tipo: t, zona: claveDe(x, y) }); } return l; };

describe('mundo por zonas', () => {
  it('cada zona sale igual sin importar en qué orden se visite, también con posiciones negativas', () => {
    const lugares = [[0, 0], [-1, -1], [5, -3], [-40, 12], [1, 0], [0, 1], [3000, -2000]], a = new Mundo(7), b = new Mundo(7);
    for (const [x, y] of lugares) a.zona(x, y); for (const [x, y] of [...lugares].reverse()) { b.zona(x + 1, y); b.zona(x, y); }
    for (const [x, y] of lugares) { expect(todo(b.zona(x, y))).toBe(todo(a.zona(x, y))); expect(todo(new Mundo(7).zona(x, y))).toBe(todo(a.zona(x, y))); }
    expect(todo(new Mundo(8).zona(0, 0))).not.toBe(todo(a.zona(0, 0)));
  });
  it('se puede olvidar y rehacer una zona, y armarla de a partes', () => {
    const m = new Mundo(3), antes = todo(m.zona(-2, 4)); m.olvidar(1e5, 1e5, 100); expect(m.enMemoria).toBe(0); expect(todo(m.zona(-2, 4))).toBe(antes);
    const g = new Mundo(3).armar(-2, 4); let partes = 0, r = g.next(); while (!r.done) { partes++; r = g.next(); } expect(partes).toBeGreaterThan(8); expect(todo(r.value)).toBe(antes);
  });
  it.each([1, 7, 54])('semilla %i: en los bordes nada se corta, se repite ni se encima', (s) => {
    const m = new Mundo(s), l = cosas(m, -4, -4, 8), donde = new Set<string>();
    for (const c of l) {
      expect(claveDe(Math.floor(c.este / ZONA), Math.floor(c.sur / ZONA))).toBe(c.zona); // cada cosa está en la zona de su centro
      const k = `${Math.floor(c.este)},${Math.floor(c.sur)}`; expect(donde.has(k)).toBe(false); donde.add(k);
    }
    // Entre dos árboles siempre pasa una persona, sean de la misma zona o de dos vecinas.
    const arboles = l.filter((c) => c.tipo === 'arboles'); let vecinos = 0;
    for (let i = 0; i < arboles.length; i++) for (let k = i + 1; k < arboles.length; k++) { const a = arboles[i], b = arboles[k], d = Math.hypot(a.este - b.este, a.sur - b.sur); if (d < 4.5 && a.zona !== b.zona) vecinos++; if (d < 2.6) throw new Error(`árboles encimados en ${a.este}, ${a.sur}`); }
    expect(vecinos).toBeGreaterThan(20);
  });
  it('el río sigue de una zona a la otra, sin escalones', () => {
    const m = new Mundo(7); let salto = 0, agua = 0;
    for (let s = -200; s < 200; s += 7) for (let e = -500; e < 500; e += 0.5) { const a = m.altura(e, s), b = m.altura(e + 0.5, s), c = m.altura(e, s + 0.5); salto = Math.max(salto, Math.abs(a - b), Math.abs(a - c)); if (a < 0) agua++; }
    expect(agua).toBeGreaterThan(500); expect(salto).toBeLessThan(1); // el lecho baja casi dos metros en tres: en ningún lado es una pared
  });
  it('nada crece en el agua, y los juncos están en la orilla', () => {
    for (const s of [1, 7, 50]) { const m = new Mundo(s); for (const c of cosas(m, -5, -5, 10)) { const d = m.orilla(c.este, c.sur); if (c.tipo === 'arboles' || c.tipo === 'arbustos') expect(d).toBeGreaterThan(2); if (c.tipo === 'juncos') expect(Math.abs(d)).toBeLessThan(2); } }
  });
  it('los arbustos crecen en manchones de una misma planta', () => {
    const m = new Mundo(7); let solos = 0, total = 0;
    for (let y = -8; y < 8; y++) for (let x = -8; x < 8; x++) { const cerca = [-1, 0, 1].flatMap((b) => [-1, 0, 1].flatMap((a) => m.zona(x + a, y + b).arbustos)); for (const p of m.zona(x, y).arbustos) { total++; if (!cerca.some((q) => q !== p && q.baya === p.baya && Math.hypot(q.este - p.este, q.sur - p.sur) < 7)) solos++; } }
    expect(total).toBeGreaterThan(400); expect(solos / total).toBeLessThan(0.05);
  });
  it('hay piedras chicas y grandes, y las grandes dan más', () => {
    const l = Array.from({ length: 200 }, (_, i) => new Mundo(7).zona(i % 20, Math.floor(i / 20)).piedras).flat(), prom = (f: (e: number) => boolean) => { const x = l.filter((p) => f(p.escala)); return x.reduce((s, p) => s + p.da, 0) / x.length; };
    expect(prom((e) => e > 1.3)).toBeGreaterThan(prom((e) => e < 0.7) * 2.5);
  });
  it('hay praderas amplias y vacías, y también bosque cerrado', () => {
    const m = new Mundo(7); let vacias = 0, cerradas = 0; const N = 24;
    for (let y = -N; y < N; y++) for (let x = -N; x < N; x++) { const n = m.zona(x, y).arboles.length; if (n < 4) vacias++; if (n > 42) cerradas++; }
    const total = (2 * N) ** 2; expect(vacias / total).toBeGreaterThan(0.12); expect(cerradas / total).toBeGreaterThan(0.12);
  });
  it('se empieza en un claro, cerca del río, con bayas y árboles a pocos pasos', () => {
    for (let s = 1; s <= 40; s++) {
      const m = new Mundo(s), { este, sur } = m.inicio(), zx = Math.floor(este / ZONA), zy = Math.floor(sur / ZONA), l = cosas(m, zx - 1, zy - 1, 3), a = (t: string, r: number) => l.filter((c) => c.tipo === t && Math.hypot(c.este - este, c.sur - sur) < r).length;
      expect(m.orilla(este, sur), `semilla ${s}`).toBeGreaterThan(8); expect(m.orilla(este, sur)).toBeLessThan(21); expect(m.cercaDeAlgo(este, sur, 1)).toBe(false); expect(a('arbustos', 32), `semilla ${s}`).toBeGreaterThan(2); expect(a('arboles', 40), `semilla ${s}`).toBeGreaterThan(8);
    }
  });
  // Las partidas guardadas no llevan el mundo: lo rehacen con la semilla. Si esta prueba falla, cambió cómo se arma y las partidas de la gente se verían distintas.
  // Antes de cambiar estos números: subir GENERADOR en src/sim/mundo.ts y decidir qué pasa con las partidas viejas.
  it('el mundo de una semilla no cambia de una versión del juego a otra', () => {
    const huella = (s: number) => { const m = new Mundo(s); let h = 2166136261, n = 0; const suma = (x: number) => { h = Math.imul(h ^ Math.round(x * 100), 16777619) >>> 0; }; for (const [x, y] of [[0, 0], [-3, 2], [7, -9], [40, 40]]) { const z = m.zona(x, y); for (const t of TIPOS) for (const c of z[t]) { n++; suma(c.id); suma(c.este); suma(c.escala); } for (let i = 0; i < ZONA; i += 3) suma(m.altura(x * ZONA + i, y * ZONA + i)); } return `${n}-${h.toString(16)}`; };
    expect([7, 54].map(huella)).toEqual(['358-217e0633', '323-66028879']);
  });
});
