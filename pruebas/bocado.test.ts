import { describe, expect, it } from 'vitest';
import { cuantos } from '../src/sim/inventario';
import { Juego, type Tocado } from '../src/sim/juego';
import { claveDe, type Cosa, Mundo } from '../src/sim/mundo';
import { TICKS } from '../src/sim/reloj';

const m = new Mundo(7);
const poner = (j: Juego, e: number, s: number) => { const p = j.persona; p.este = p.antesEste = e; p.sur = p.antesSur = s; p.ve = p.vs = 0; p.nada = false; };
const libre = (j: Juego, s = 200, hasta = () => false) => { for (let i = 0; i < TICKS * s && (j.accion || i < 3) && !hasta(); i++) j.avanzar(); };
type Mata = { a: Tocado; c: Cosa };
const matas = (j: Juego): Mata[] => { const l: Mata[] = []; for (let y = -6; y < 6; y++) for (let x = -6; x < 6; x++) for (const c of m.zona(x, y).arbustos) if (j.quedan('arbustos', claveDe(x, y), c) > 0) l.push({ a: { de: 'arbustos', zona: claveDe(x, y), id: c.id, este: c.este, sur: c.sur }, c }); return l; };
const dist = (a: Mata, b: Mata) => Math.hypot(a.c.este - b.c.este, a.c.sur - b.c.sur), nuevo = () => { const j = new Juego(7, 'mujer', m); j.inv.barra = j.inv.barra.map(() => null); return j; };
/** Parado al lado de una mata que tenga otras cerca. */
const conVecinas = (j: Juego, n: number, salta = 0) => { const l = matas(j); for (const x of l) { const v = l.filter((y) => y !== x && dist(x, y) < 9.9); if (v.length < n || m.altura(x.c.este, x.c.sur) < 0.2) continue; for (let g = 0; g < 6.28; g += 0.4) { const e = x.c.este + Math.sin(g) * 1.4, s = x.c.sur + Math.cos(g) * 1.4; if (j.libre(e, s) && m.altura(e, s) > 0.1 && !salta--) { poner(j, e, s); return { x, v }; } if (salta < 0) break; } } throw new Error('no hay matas juntas'); };
const come = (j: Juego, si: boolean, que: 'comer' | 'beber' = 'comer') => j.ordenar(si ? { tipo: 'consumir', que, sigue: true } : { tipo: 'consumir', que: null });
const orilla = (j: Juego) => { for (let i = 0; i < 40000; i++) { const e = (i % 200) - 100, s = Math.floor(i / 200) - 100; if (m.altura(e, s) > 0.08 && m.altura(e, s) < 0.35 && j.libre(e, s)) { poner(j, e, s); if (j.bocado('beber')) return; } } throw new Error('sin agua'); };

describe('recoger uno o todos', () => {
  it('uno: deja vacía esa mata y no toca las demás', () => { const j = nuevo(), { x, v } = conVecinas(j, 2), antes = v.map((y) => j.quedan('arbustos', y.a.zona!, y.c)); j.ordenar({ tipo: 'hacer', que: 'juntar', a: x.a }); libre(j); expect(j.quedan('arbustos', x.a.zona!, x.c)).toBe(0); expect(v.map((y) => j.quedan('arbustos', y.a.zona!, y.c))).toEqual(antes); });
  it('todos: va caminando de una en una y las vacía a todas', () => {
    let hechos = 0, quedaron = 0, total = 0; for (let k = 0; k < 6; k++) {
      const j = nuevo(), { x, v } = conVecinas(j, 2, k * 3); expect(j.hayMas(x.a)).toBe(true); const suma = [x, ...v].reduce((n, y) => n + j.quedan('arbustos', y.a.zona!, y.c), 0); j.ordenar({ tipo: 'hacer', que: 'juntar', a: x.a, todos: true });
      const juntas = new Set<string>(); let paso = 0; for (let i = 0; i < TICKS * 400 && (j.accion || i < 3); i++) { const p = j.persona, e = p.este, s = p.sur; j.avanzar(); paso = Math.max(paso, Math.hypot(p.este - e, p.sur - s)); if (j.accion?.que === 'juntar' && !j.accion.va) { juntas.add(`${j.accion.zona}/${j.accion.id}`); expect(Math.hypot(j.accion.este - p.este, j.accion.sur - p.sur)).toBeLessThan(2.2); } }
      expect(paso).toBeLessThan(0.1); expect(j.persona.andado).toBeGreaterThan(1.5); total += v.length + 1; quedaron += [x, ...v].filter((y) => j.quedan('arbustos', y.a.zona!, y.c) > 0).length; if (juntas.size >= v.length + 1) hechos++; expect(cuantos(j.inv, 'bayas')).toBeLessThanOrEqual(suma);
    }
    if (process.env.VER) console.log({ hechos, quedaron, total }); expect(hechos).toBeGreaterThanOrEqual(5); expect(quedaron).toBeLessThanOrEqual(1);
  });
  it('todos: para si se mueve el joystick, si la mochila se llena o si se elige uno solo', () => {
    let j = nuevo(), q = conVecinas(j, 2); j.ordenar({ tipo: 'hacer', que: 'juntar', a: q.x.a, todos: true }); for (let i = 0; i < 40; i++) j.avanzar(); j.ordenar({ tipo: 'mover', rumbo: 3, paso: 1, fuerza: 8 }); for (let i = 0; i < 60; i++) j.avanzar(); j.ordenar({ tipo: 'mover', rumbo: null, paso: 1, fuerza: 0 }); for (let i = 0; i < 60; i++) j.avanzar(); expect(j.accion).toBeNull();
    j = nuevo(); q = conVecinas(j, 2); j.inv.barra = j.inv.barra.map((_, i) => ({ que: i ? 'hacha' : 'bayas', n: i ? 1 : 18 })); j.inv.puestas = []; j.ordenar({ tipo: 'hacer', que: 'juntar', a: q.x.a, todos: true }); libre(j); expect(cuantos(j.inv, 'bayas')).toBe(20); expect(j.nota?.que).toBe('mochila llena');
    j = nuevo(); q = conVecinas(j, 2); j.ordenar({ tipo: 'hacer', que: 'juntar', a: q.x.a, todos: true }); libre(j, 20, () => !!j.accion?.lleva); j.ordenar({ tipo: 'hacer', que: 'juntar', a: q.x.a }); libre(j); expect(q.v.some((y) => j.quedan('arbustos', y.a.zona!, y.c) > 0)).toBe(true);
  });
});

describe('comer y tomar con el botón', () => {
  it('solo se ofrece con algo en la mano o al lado', () => {
    const j = nuevo(); let solo = false; for (let i = 0; i < 400 && !solo; i++) { poner(j, (i % 20) * 4 - 40, Math.floor(i / 20) * 4 - 40); solo = m.altura(j.persona.este, j.persona.sur) > 0.8 && !j.bocado('comer') && !j.bocado('beber'); } expect(solo).toBe(true); come(j, true); expect(j.accion).toBeNull(); expect(j.consume).toBeNull();
    j.inv.barra[0] = { que: 'bayas', n: 5 }; expect(j.bocado('comer')).toBeNull(); j.ordenar({ tipo: 'elegir', lugar: 0 }); expect(j.bocado('comer')?.de).toBe('mano'); conVecinas(j, 0); j.mano = null; expect(j.bocado('comer')?.de).toBe('arbustos'); orilla(j); expect(j.bocado('beber')?.de).toBe('agua');
  });
  it('un toque es un bocado; apretado, hasta quedar satisfecho o que se acabe', () => {
    const j = nuevo(), lleno = (n: number, comida: number) => { j.inv.barra[0] = { que: 'bayas', n }; j.mano = 0; j.cuerpo.comida = comida; }; const p = j.persona; void p;
    lleno(10, 50); come(j, true); come(j, false); libre(j); expect(cuantos(j.inv, 'bayas')).toBe(9); lleno(20, 80); come(j, true); libre(j); expect(j.cuerpo.comida).toBeGreaterThan(97); expect(cuantos(j.inv, 'bayas')).toBeGreaterThan(10); expect(j.consume).toBeNull();
    lleno(3, 20); j.persona.este += 0; come(j, true); for (let i = 0; i < TICKS * 3.4; i++) j.avanzar(); expect(cuantos(j.inv, 'bayas')).toBe(0); lleno(4, 100); come(j, true); expect(j.nota?.que).toBe('sin hambre'); expect(cuantos(j.inv, 'bayas')).toBe(4);
  });
  it('de la mata a la boca, sin pasar por la mochila, y al soltar para', () => {
    const j = nuevo(), { x } = conVecinas(j, 0), hay = j.quedan('arbustos', x.a.zona!, x.c); j.cuerpo.comida = 40; come(j, true); come(j, false); libre(j); expect(j.quedan('arbustos', x.a.zona!, x.c)).toBe(hay - 1); expect(j.cuenta.comidas).toBe(1); expect(cuantos(j.inv, 'bayas')).toBe(0);
    come(j, true); libre(j, 60, () => j.cuenta.comidas === hay); expect(j.quedan('arbustos', x.a.zona!, x.c)).toBe(0); expect(j.cuenta.comidas).toBe(hay); come(j, false); libre(j); expect(cuantos(j.inv, 'bayas')).toBe(0);
  });
  it('del suelo y de lo guardado también', () => { const j = nuevo(); j.cuerpo.comida = 40; const p = j.persona; for (let i = 0; i < 400; i++) { poner(j, (i % 20) * 4 - 40, Math.floor(i / 20) * 4 - 40); if (m.altura(p.este, p.sur) > 0.5 && j.libre(p.este, p.sur) && !j.bocado('comer')) break; } j.inv.barra[0] = { que: 'bayas', n: 2 }; j.ordenar({ tipo: 'dejar', lugar: 0 }); expect(j.bocado('comer')?.de).toBe('bultos'); come(j, true); libre(j, 12); expect(j.cuenta.comidas).toBe(2); expect(j.bultos.length).toBe(0); });
  it('un toque es un trago; apretado toma hasta que no tiene más sed, aunque el agua sea mala', () => {
    const j = nuevo(); orilla(j); j.cuerpo.agua = 30; come(j, true, 'beber'); come(j, false); libre(j); expect(j.cuerpo.agua).toBeGreaterThan(40); expect(j.cuerpo.agua).toBeLessThan(46); come(j, true, 'beber'); libre(j); j.avanzar(); expect(j.cuerpo.agua).toBeGreaterThan(95); expect(j.consume).toBeNull();
    j.cuerpo.agua = 30; come(j, true, 'beber'); for (let i = 0; i < 50; i++) j.avanzar(); come(j, false); libre(j); expect(j.cuerpo.agua).toBeLessThan(75);
  });
  it('sentado come lo de la mano, y para lo del costado se para; mismas órdenes, mismo resultado', () => {
    const j = nuevo(); conVecinas(j, 0); j.cuerpo.comida = 40; j.ordenar({ tipo: 'gesto', cual: 'sentarse' }); libre(j, 8); expect(j.persona.sentado).toBeTruthy(); j.inv.barra[0] = { que: 'bayas', n: 1 }; j.mano = 0; come(j, true); come(j, false); libre(j, 8); expect(j.persona.sentado).toBeTruthy(); expect(j.cuenta.comidas).toBe(1);
    come(j, true); come(j, false); libre(j, 15); expect(j.persona.sentado).toBeFalsy(); expect(j.cuenta.comidas).toBe(2); come(j, true); for (let i = 0; i < 70; i++) j.avanzar(); const k = Juego.deFoto(j.foto(), new Mundo(7)); for (let i = 0; i < 150; i++) { j.avanzar(); k.avanzar(); } expect(k.foto()).toEqual(j.foto());
  });
});
