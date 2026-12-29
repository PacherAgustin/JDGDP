import { describe, expect, it } from 'vitest';
import { construccion } from '../src/sim/cosas';
import { FUERZAS, Juego, type Orden, RUMBOS } from '../src/sim/juego';
import { Mundo } from '../src/sim/mundo';
import { claveDe } from '../src/sim/mundo';
import { totalPiezas } from '../src/sim/obras';
import { abrir, guardar } from '../src/sim/partida';
import { TICKS, TICKS_HORA } from '../src/sim/reloj';
import { leerBloque, pisar, type Senderos } from '../src/sim/senderos';
import datos from '../src/datos/juego.json';

const mundo = new Mundo(7), ir = (j: Juego, rumbo: number | null, paso: 1 | 2 | 3, ticks: number, fuerza = FUERZAS) => { j.ordenar({ tipo: 'mover', rumbo, paso, fuerza }); for (let i = 0; i < ticks; i++) j.avanzar(); };
const nuevo = (modo: 'paseo' | 'normal' = 'paseo') => new Juego(7, 'mujer', undefined, modo), saltar = (j: Juego) => j.ordenar({ tipo: 'saltar' });
/** Cuánto sube y cuánto dura en el aire. */
const salto = (j: Juego) => { saltar(j); let alto = 0, aire = 0; for (let i = 0; i < TICKS * 3; i++) { j.avanzar(); alto = Math.max(alto, j.persona.alto); if (j.persona.vuela) aire++; } return { alto, aire: aire / TICKS }; };
/** Una piedra a la que se puede subir, con el personaje al lado. */
function alLado(j: Juego) {
  for (let zy = -4; zy < 4; zy++) for (let zx = -4; zx < 4; zx++) for (const c of mundo.zona(zx, zy).piedras) {
    const a = { de: 'piedras' as const, zona: claveDe(zx, zy), id: c.id, este: c.este, sur: c.sur }; if (c.escala < 1 || mundo.altura(c.este, c.sur) < 0.2 || !j.posibles(a).some((x) => x.que === 'trepar')) continue;
    for (let g = 0; g < 8; g++) { const e = c.este + Math.sin(g) * (c.radio + 0.9), s = c.sur + Math.cos(g) * (c.radio + 0.9); if (j.libre(e, s)) { Object.assign(j.persona, { este: e, sur: s, antesEste: e, antesSur: s }); return a; } }
  }
  throw new Error('sin piedras');
}
const hacer = (que: string, a: object): Orden => ({ tipo: 'hacer', que, a }) as unknown as Orden;

describe('saltar', () => {
  it('sube lo que salta una persona, y vuelve al suelo', () => { const j = nuevo(), { alto, aire } = salto(j); expect(alto).toBeGreaterThan(0.2); expect(alto).toBeLessThan(0.45); expect(aire).toBeGreaterThan(0.35); expect(aire).toBeLessThan(0.75); expect(j.persona.vuela).toBe(false); expect(j.persona.alto).toBe(0); });
  it('nunca salta sin que se lo pidan', () => { const j = nuevo(); for (let i = 0; i < 60; i++) { ir(j, (i * 23) % RUMBOS, 3, 1); for (let k = 0; k < 20; k++) { j.avanzar(); expect(j.persona.vuela).toBe(false); } } });
  it('cargado salta menos', () => { const j = nuevo(); j.mochila = j.mochila.map(() => ({ que: 'piedra', n: 10 })); expect(salto(j).alto).toBeLessThan(salto(nuevo()).alto * 0.9); });
  it('sin aire también salta menos, y saltar gasta aire', () => { const j = nuevo('normal'), a = j.cuerpo.aliento, lleno = salto(j).alto; expect(j.cuerpo.aliento).toBeLessThanOrEqual(a); const k = nuevo('normal'); k.cuerpo.aliento = 1; k.cuerpo.jadea = true; expect(salto(k).alto).toBeLessThan(lleno); });
  it('en el aire no salta otra vez', () => { const j = nuevo(); saltar(j); while (!j.persona.vuela) j.avanzar(); const v = j.persona.sube; saltar(j); j.avanzar(); expect(j.persona.sube).toBeLessThan(v); });
});

describe('treparse', () => {
  it('se sube a una piedra grande y baja, caminando arriba sin caerse de golpe', () => {
    const j = nuevo(), a = alLado(j); j.ordenar(hacer('trepar', a)); ir(j, null, 1, TICKS * 7); expect(j.persona.sobre?.id).toBe(a.id); expect(j.persona.alto).toBeGreaterThan(0.25);
    j.ordenar(hacer('bajar', a)); ir(j, null, 1, TICKS * 6); expect(j.persona.sobre).toBe(null); expect(j.persona.alto).toBe(0); expect(j.libre(j.persona.este, j.persona.sur)).toBe(true);
  });
  it('mientras trepa, el cuerpo nunca pega un salto de un lugar a otro', () => {
    const j = nuevo(), a = alLado(j); j.ordenar(hacer('trepar', a)); for (let i = 0; i < TICKS * 7; i++) { j.avanzar(); const p = j.persona; expect(Math.hypot(p.este - p.antesEste, p.sur - p.antesSur)).toBeLessThan(0.12); }
  });
  it('se guarda y se abre estando arriba', () => { const j = nuevo(), a = alLado(j); j.ordenar(hacer('trepar', a)); ir(j, null, 1, TICKS * 7); const k = abrir(guardar(j), mundo); for (let i = 0; i < 60; i++) { j.avanzar(); k.avanzar(); } expect(guardar(k)).toBe(guardar(j)); expect(k.persona.sobre?.id).toBe(a.id); });
});

describe('construir', () => {
  it('termina el refugio subiéndose al techo, sin aparecer de golpe en otro lado', () => {
    const j = nuevo(), p = j.persona; let l: ReturnType<Juego['probarLugar']> | null = null; for (let i = 0; i < 80 && !l; i++) { ir(j, (i * 11) % RUMBOS, 1, TICKS); ir(j, null, 1, 15); const q = j.probarLugar('refugio', 'sur'); if (!q.motivo) l = q; } expect(l).not.toBe(null);
    j.obras.push({ id: 3, clave: 'refugio', este: l!.este, sur: l!.sur, orientacion: 'sur', hechas: 0 }); j.siguiente = 9; let arriba = false; const total = totalPiezas(construccion('refugio'));
    for (let i = 0; i < 400 && j.obras[0].hechas < total; i++) { j.mochila = j.mochila.map((_, k) => ({ que: k % 2 ? 'fibras' : 'ramas', n: 10 })); if (!j.accion) j.ordenar(hacer('construir', { de: 'obras', id: 3, este: l!.este, sur: l!.sur })); for (let t = 0; t < TICKS; t++) { j.avanzar(); arriba ||= p.alto > 0.4; expect(Math.hypot(p.este - p.antesEste, p.sur - p.antesSur)).toBeLessThan(0.21); } }
    expect(j.obras[0].hechas).toBe(total); expect(arriba).toBe(true); for (let t = 0; t < TICKS * 6; t++) j.avanzar(); if (!p.alto) expect(j.libre(p.este, p.sur)).toBe(true);
  }, 20000);
});

describe('senderos', () => {
  const G = datos.senderos, peor = (l: Senderos) => Math.max(0, ...l.flatMap((b) => leerBloque(b[3])));
  it('una pasada no deja nada a la vista, y muchísimas por el mismo lugar sí', () => {
    const l: Senderos = [], pasar = () => { for (let d = 0; d < 6; d += G.paso) pisar(l, 10 + d, 10, 1, 0, 100, 1); }; pasar(); expect(peor(l)).toBeLessThan(G.desde); for (let i = 0; i < 30; i++) pasar(); expect(peor(l)).toBeGreaterThanOrEqual(G.hasta);
  });
  it('por al lado no cuenta', () => { const l: Senderos = []; for (let i = 0; i < 20; i++) pisar(l, 10 + i * 0.5, 10 + i * 0.5, 1, 0, 100, 1); expect(peor(l)).toBeLessThan(G.desde); });
  it('sin usarse, el pasto vuelve', () => { const l: Senderos = []; for (let i = 0; i < 20; i++) pisar(l, 10.01, 10.01, 1, 0, 0, 1); const antes = peor(l); pisar(l, 10.01, 10.01, 1, 0, TICKS_HORA * G.horas * 10, 1); expect(peor(l)).toBeLessThan(antes); });
  it('tiene un tope: la partida no crece sin fin', () => { const l: Senderos = []; for (let i = 0; i < 1500; i++) pisar(l, i * 1.1, -i * 0.7, 1, 0, 0, 1); expect(l.length).toBeLessThanOrEqual(G.maximo); });
});

describe('partidas viejas y repetición', () => {
  it('abre las de antes de saltar y de los senderos', () => { const v = JSON.parse(guardar(nuevo())); delete v.senderos; for (const k of ['alto', 'antesAlto', 'sube', 'vuela', 'prepara', 'sobre']) delete v.persona[k]; const j = abrir(JSON.stringify({ ...v, version: 8 })); expect(j.senderos).toEqual([]); expect(salto(j).alto).toBeGreaterThan(0.2); expect(Number.isFinite(j.persona.este + j.persona.alto)).toBe(true); });
  it('saltando y trepando, las mismas órdenes dan lo mismo', () => { const jugar = () => { const j = new Juego(7, 'hombre'), a = alLado(j); j.ordenar(hacer('trepar', a)); ir(j, null, 1, TICKS * 6); for (let i = 0; i < 40; i++) { ir(j, (i * 37) % RUMBOS, (1 + (i % 3)) as 1 | 2 | 3, 20); saltar(j); } return guardar(j); }; expect(jugar()).toBe(jugar()); });
});
