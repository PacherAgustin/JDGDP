import { describe, expect, it } from 'vitest';
import { construccion } from '../src/sim/cosas';
import { FUERZAS, Juego, type Orden, RUMBOS } from '../src/sim/juego';
import { Mundo } from '../src/sim/mundo';
import { claveDe } from '../src/sim/mundo';
import { totalPiezas } from '../src/sim/obras';
import { abrir, guardar } from '../src/sim/partida';
import { TICKS, TICKS_HORA } from '../src/sim/reloj';
import { hastaElBorde, pisable } from '../src/sim/bordes';
import { derecho } from '../src/sim/ruta';
import { leerBloque, pisar, type Senderos } from '../src/sim/senderos';
import datos from '../src/datos/juego.json';

const mundo = new Mundo(7), ir = (j: Juego, rumbo: number | null, paso: 1 | 2 | 3, ticks: number, fuerza = FUERZAS) => { j.ordenar({ tipo: 'mover', rumbo, paso, fuerza }); for (let i = 0; i < ticks; i++) j.avanzar(); };
const nuevo = (modo: 'paseo' | 'normal' = 'paseo') => new Juego(7, 'mujer', undefined, modo), saltar = (j: Juego) => j.ordenar({ tipo: 'saltar' });
/** Cuánto sube y cuánto dura en el aire. */
const salto = (j: Juego) => { saltar(j); let alto = 0, aire = 0; for (let i = 0; i < TICKS * 3; i++) { j.avanzar(); alto = Math.max(alto, j.persona.alto); if (j.persona.vuela) aire++; } return { alto, aire: aire / TICKS }; };
/** Una piedra a la que se puede subir, con el personaje al lado. */
function alLado(j: Juego, lejos = 0) {
  for (let zy = -4; zy < 4; zy++) for (let zx = -4; zx < 4; zx++) for (const c of mundo.zona(zx, zy).piedras) {
    const a = { de: 'piedras' as const, zona: claveDe(zx, zy), id: c.id, este: c.este, sur: c.sur }; if (c.escala < 1 || mundo.altura(c.este, c.sur) < 0.2 || j.lodeArriba(a)!.cima - mundo.altura(c.este, c.sur) < 0.85) continue;
    for (let g = 0; g < 8; g++) { const d = hastaElBorde(c, c.este + Math.sin(g), c.sur + Math.cos(g)) + 0.4 + lejos, e = c.este + Math.sin(g) * d, s = c.sur + Math.cos(g) * d; if (j.libre(e, s) && derecho((x, y) => j.libre(x, y) || Math.hypot(x - c.este, y - c.sur) < c.escala * 0.54 + 0.35, [e, s], [c.este, c.sur])) { Object.assign(j.persona, { este: e, sur: s, antesEste: e, antesSur: s, mira: g + Math.PI, antesMira: g + Math.PI }); return { ...a, rumbo: ((Math.round((-g / (2 * Math.PI)) * RUMBOS) % RUMBOS) + RUMBOS) % RUMBOS }; } }
  }
  throw new Error('sin piedras');
}
const hacer = (que: string, a: object): Orden => ({ tipo: 'hacer', que, a }) as unknown as Orden;

describe('saltar', () => {
  it('sube lo que salta una persona, y vuelve al suelo', () => { const j = nuevo(), { alto, aire } = salto(j); expect(alto).toBeGreaterThan(0.2); expect(alto).toBeLessThan(0.45); expect(aire).toBeGreaterThan(0.35); expect(aire).toBeLessThan(0.75); expect(j.persona.vuela).toBe(false); expect(j.persona.alto).toBe(0); });
  it('nunca salta sin que se lo pidan', () => { const j = nuevo(); for (let i = 0; i < 60; i++) { ir(j, (i * 23) % RUMBOS, 3, 1); for (let k = 0; k < 20; k++) { j.avanzar(); expect(j.persona.vuela).toBe(false); } } });
  it('cargado salta menos', () => { const j = nuevo(); j.inv.barra = j.inv.barra.map(() => ({ que: 'piedra', n: 10 })); expect(salto(j).alto).toBeLessThan(salto(nuevo()).alto * 0.9); });
  it('sin aire también salta menos, y saltar gasta aire', () => { const j = nuevo('normal'), a = j.cuerpo.aliento, lleno = salto(j).alto; expect(j.cuerpo.aliento).toBeLessThanOrEqual(a); const k = nuevo('normal'); k.cuerpo.aliento = 1; k.cuerpo.jadea = true; expect(salto(k).alto).toBeLessThan(lleno); });
  it('en el aire no salta otra vez', () => { const j = nuevo(); saltar(j); while (!j.persona.vuela) j.avanzar(); const v = j.persona.sube; saltar(j); j.avanzar(); expect(j.persona.sube).toBeLessThan(v); });
});

describe('treparse', () => {
  it('se sube a una piedra grande y baja, caminando arriba sin caerse de golpe', () => {
    const j = nuevo(), a = alLado(j); saltar(j); ir(j, null, 1, TICKS * 7); expect(j.persona.sobre?.id).toBe(a.id); expect(j.persona.alto).toBeGreaterThan(0.25);
    j.ordenar(hacer('bajar', a)); ir(j, null, 1, TICKS * 6); expect(j.persona.sobre).toBe(null); expect(j.persona.alto).toBe(0); expect(j.libre(j.persona.este, j.persona.sur)).toBe(true);
  });
  it('mientras trepa, el cuerpo nunca pega un salto de un lugar a otro', () => {
    const j = nuevo(); alLado(j); saltar(j); for (let i = 0; i < TICKS * 7; i++) { j.avanzar(); const p = j.persona; expect(Math.hypot(p.este - p.antesEste, p.sur - p.antesSur)).toBeLessThan(0.12); }
  });
  it('se guarda y se abre estando arriba', () => { const j = nuevo(), a = alLado(j); saltar(j); ir(j, null, 1, TICKS * 7); const k = abrir(guardar(j), mundo); for (let i = 0; i < 60; i++) { j.avanzar(); k.avanzar(); } expect(guardar(k)).toBe(guardar(j)); expect(k.persona.sobre?.id).toBe(a.id); });
});

describe('las piedras', () => {
  /** Va hacia la piedra a ese paso y salta apenas la alcanza. Devuelve cuánto tardó en estar arriba. */
  const subir = (paso: 1 | 3) => { const j = nuevo('normal'), a = alLado(j, paso === 3 ? 4 : 1.5); j.cuerpo.aliento = 100; const p = j.persona; ir(j, a.rumbo, paso, 0); let de = 0, trepo = false, i = 0; for (; i < TICKS * 8 && !p.sobre; i++) { if (!de && Math.hypot(p.este - a.este, p.sur - a.sur) < (paso === 3 ? 2.4 : 1.6)) { saltar(j); de = i; } j.avanzar(); trepo ||= j.accion?.que === 'trepar'; } return { j, a, trepo, tarda: (i - de) / TICKS, aire: 100 - j.cuerpo.aliento }; };
  it('a una grande se sube de un salto, sin treparse; corriendo la pasa', () => { for (const paso of [1, 3] as const) { const x = subir(paso); if (paso === 1) { expect(x.j.persona.sobre?.id).toBe(x.a.id); expect(x.tarda).toBeLessThan(1.4); } /* corriendo puede pasarla entera */ expect(x.trepo).toBe(false); expect(x.aire).toBeGreaterThan(3); expect(x.j.cuenta.trepadas ?? 0).toBe(0); expect(x.j.cuenta.saltos).toBeGreaterThan(0); } });
  it('tocándola no ofrece treparse, y sin nada adelante el salto es un salto', () => { const j = nuevo(), a = alLado(j); expect(j.posibles(a).some((x) => (x.que as string) === 'trepar')).toBe(false); j.persona.mira += Math.PI; saltar(j); expect(j.accion).toBeNull(); expect(j.persona.prepara).toBeGreaterThan(0); });
  it('las medianas se pasan de un salto, sin treparse, caminando y corriendo', () => {
    let bien = 0, n = 0; for (let zy = -3; zy < 3; zy++) for (let zx = -3; zx < 3; zx++) for (const c of mundo.zona(zx, zy).piedras) {
      if (c.escala > 1.6) continue; const j = new Juego(7, 'mujer', mundo, 'paseo'), z = claveDe(zx, zy), g = c.giro, x = Math.sin(g), y = Math.cos(g), p = j.persona, alto = j.lodeArriba({ de: 'piedras', zona: z, id: c.id })!.cima - mundo.altura(c.este, c.sur); if (pisable(c) || alto > 0.55 || mundo.zona(zx, zy).piedras.some((q) => q !== c && q.escala > 0.8 && Math.hypot(q.este - c.este, q.sur - c.sur) < 3.5)) continue;
      const en = (d: number): [number, number] => [c.este + x * d, c.sur + y * d]; if (![2, 1.6, 1.2, -1.2, -1.6, -2, -2.4].every((d) => j.libre(...en(d)) && mundo.altura(...en(d)) > 0.1)) continue; const [e, s] = en(2); Object.assign(p, { este: e, sur: s, antesEste: e, antesSur: s, mira: g + Math.PI, antesMira: g + Math.PI }); n++; let trepo = false;
      ir(j, ((Math.round((-g / 6.2832) * RUMBOS) % RUMBOS) + RUMBOS) % RUMBOS, n % 2 ? 3 : 1, 0); for (let i = 0; i < 100; i++) { if (!p.vuela && !p.prepara && Math.hypot(p.este - c.este, p.sur - c.sur) < hastaElBorde(c, p.este, p.sur) + (n % 2 ? 1 : 0.4)) saltar(j); j.avanzar(); if ((p.este - c.este) * x + (p.sur - c.sur) * y < 0) { ir(j, null, 1, 0); } trepo ||= (j.accion as { que: string } | null)?.que === 'trepar'; }
      expect(trepo, `${z} ${c.id} ${alto}`).toBe(false); if ((p.este - c.este) * x + (p.sur - c.sur) * y < -0.1) bien++;
    } if (process.env.VER) console.log('medianas', bien, n); expect(n).toBeGreaterThan(6); expect(bien / n).toBeGreaterThan(0.9);
  });
  it('de frente a cualquier piedra grande cae arriba de un salto, aunque tenga una chica al pie; y solo la más alta que el torso se trepa', () => {
    let n = 0, bien = 0, altas = 0; const j = new Juego(7, 'mujer', mundo, 'paseo'), p = j.persona; for (let zy = -3; zy < 3; zy++) for (let zx = -3; zx < 3; zx++) for (const c of mundo.zona(zx, zy).piedras) for (let g = 0; g < 6; g += 0.6) {
      if (pisable(c)) continue; const cima = j.lodeArriba({ de: 'piedras', zona: claveDe(zx, zy), id: c.id })!.cima, d = hastaElBorde(c, c.este + Math.sin(g), c.sur + Math.cos(g)) + 0.5, e = c.este + Math.sin(g) * d, s = c.sur + Math.cos(g) * d, alto = cima - mundo.altura(e, s); if (alto < 0.7 || alto > 2.4 || !j.libre(e, s) || mundo.altura(e, s) < 0) continue;
      Object.assign(p, { este: e, sur: s, antesEste: e, antesSur: s, ve: 0, vs: 0, mira: g + Math.PI, antesMira: g + Math.PI, vuela: false, prepara: 0, alto: 0, antesAlto: 0, sobre: null, salva: undefined }); j.accion = null; ir(j, null, 1, 0); saltar(j); const trepa = (j.accion as { que: string } | null)?.que === 'trepar'; if (alto > 1.32) { altas++; expect(trepa, `${zx},${zy} ${c.id} ${g}`).toBe(true); continue; } if (alto > 1.28) continue; expect(trepa, `${zx},${zy} ${c.id} ${g} ${alto}`).toBe(false); n++; for (let i = 0; i < TICKS * 2; i++) j.avanzar(); if (p.sobre) bien++;
    } if (process.env.VER) console.log('grandes', bien, n, altas); expect(n).toBeGreaterThan(20); expect(altas).toBeGreaterThan(0); expect(bien / n).toBeGreaterThan(0.93);
  });
  it('las chicas se pasan caminando derecho, sin frenarse; las medianas y las grandes frenan, y caminando nadie se sube', () => {
    let chicas = 0, otras = 0; for (let zy = -3; zy < 3; zy++) for (let zx = -3; zx < 3; zx++) for (const c of mundo.zona(zx, zy).piedras) {
      if (mundo.zona(zx, zy).piedras.some((q) => q !== c && !pisable(q) && Math.hypot(q.este - c.este, q.sur - c.sur) < 3.5)) continue; const j = new Juego(7, 'mujer', mundo, 'paseo'), g = c.giro, x = Math.sin(g), y = Math.cos(g), p = j.persona, en = (d: number): [number, number] => [c.este + x * d, c.sur + y * d]; if (![2, 1.7, 1.4, -1.4, -1.7, -2, -2.4].every((d) => j.libre(...en(d)) && mundo.altura(...en(d)) > 0.1)) continue;
      const [e, s] = en(1.8); Object.assign(p, { este: e, sur: s, antesEste: e, antesSur: s, mira: g + Math.PI, antesMira: g + Math.PI }); let cerca = 9; ir(j, ((Math.round((-g / 6.2832) * RUMBOS) % RUMBOS) + RUMBOS) % RUMBOS, 1, 0); for (let i = 0; i < TICKS * 3; i++) { j.avanzar(); cerca = Math.min(cerca, Math.hypot(p.este - c.este, p.sur - c.sur)); expect(p.alto).toBe(0); expect(j.accion).toBeNull(); }
      if (pisable(c)) { chicas++; expect(cerca, `${zx},${zy} ${c.id}`).toBeLessThan(0.12); } else { otras++; expect(cerca).toBeGreaterThan(0.25); }
    } expect(chicas).toBeGreaterThan(40); expect(otras).toBeGreaterThan(5);
  });
  it('nadie queda con el cuerpo metido en una piedra que no se pisa', () => { const j = nuevo(); for (const z of [[0, 0], [1, 0], [0, 1], [-1, -1]]) for (const c of mundo.zona(z[0], z[1]).piedras.filter((c) => !pisable(c))) for (let g = 0; g < 6; g++) { const e = c.este + Math.sin(g) * 2.2, s = c.sur + Math.cos(g) * 2.2; if (!j.libre(e, s) || mundo.altura(e, s) < 0.1) continue; Object.assign(j.persona, { este: e, sur: s, antesEste: e, antesSur: s, ve: 0, vs: 0 }); ir(j, ((Math.round((-g / 6.2832) * RUMBOS) % RUMBOS) + RUMBOS) % RUMBOS, 2, 25); const d = Math.hypot(j.persona.este - c.este, j.persona.sur - c.sur); expect(d).toBeGreaterThan(hastaElBorde(c, j.persona.este, j.persona.sur) + (c.escala < 0.8 ? 0.17 : 0.25)); } });
});

describe('construir', () => {
  it('termina el refugio subiéndose al techo, sin aparecer de golpe en otro lado', () => {
    const j = nuevo(), p = j.persona; let l: ReturnType<Juego['probarLugar']> | null = null; for (let i = 0; i < 80 && !l; i++) { ir(j, (i * 11) % RUMBOS, 1, TICKS); ir(j, null, 1, 15); const q = j.probarLugar('refugio', 'sur'); if (!q.motivo) l = q; } expect(l).not.toBe(null);
    j.obras.push({ id: 3, clave: 'refugio', este: l!.este, sur: l!.sur, orientacion: 'sur', hechas: 0 }); j.siguiente = 9; let arriba = false; const total = totalPiezas(construccion('refugio'));
    for (let i = 0; i < 400 && j.obras[0].hechas < total; i++) { j.inv.barra = j.inv.barra.map((_, k) => ({ que: k % 2 ? 'fibras' : 'ramas', n: 10 })); if (!j.accion) j.ordenar(hacer('construir', { de: 'obras', id: 3, este: l!.este, sur: l!.sur })); for (let t = 0; t < TICKS; t++) { j.avanzar(); arriba ||= p.alto > 0.4; expect(Math.hypot(p.este - p.antesEste, p.sur - p.antesSur)).toBeLessThan(0.21); } }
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
  it('saltando y trepando, las mismas órdenes dan lo mismo', () => { const jugar = () => { const j = new Juego(7, 'hombre'); alLado(j); saltar(j); ir(j, null, 1, TICKS * 6); for (let i = 0; i < 40; i++) { ir(j, (i * 37) % RUMBOS, (1 + (i % 3)) as 1 | 2 | 3, 20); saltar(j); } return guardar(j); }; expect(jugar()).toBe(jugar()); });
});
