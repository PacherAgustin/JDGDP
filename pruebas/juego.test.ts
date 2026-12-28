import { describe, expect, it } from 'vitest';
import { Juego, RUMBOS } from '../src/sim/juego';
import { Mundo } from '../src/sim/mundo';
import { abrir, guardar, VERSION } from '../src/sim/partida';
import { TICKS } from '../src/sim/reloj';
import { Azar } from '../src/sim/azar';
import { Caminante } from './caminante';

const ir = (j: Juego, rumbo: number | null, paso: 1 | 2 | 3, ticks: number) => { j.ordenar({ tipo: 'mover', rumbo, paso }); for (let i = 0; i < ticks; i++) j.avanzar(); };

describe('el personaje', () => {
  it('va hacia donde se le pide: 0 es el norte y un cuarto de vuelta, el este', () => {
    for (const [rumbo, e, s] of [[0, 0, -1], [RUMBOS / 4, 1, 0], [RUMBOS / 2, 0, 1], [(RUMBOS * 3) / 4, -1, 0]]) { const j = new Juego(7, 'mujer'), a = { ...j.persona }; ir(j, rumbo, 2, TICKS); const p = j.persona; expect(Math.sign(Math.round(p.este - a.este))).toBe(e); expect(Math.sign(Math.round(p.sur - a.sur))).toBe(s); }
  });
  it('corriendo va más rápido, y al soltar frena enseguida', () => {
    const recorre = (paso: 1 | 2 | 3) => { const j = new Juego(7, 'hombre'); ir(j, 0, paso, TICKS); return j.persona.andado; }; expect(recorre(1)).toBeLessThan(recorre(2)); expect(recorre(2) * 1.6).toBeLessThan(recorre(3));
    const j = new Juego(7, 'hombre'); ir(j, 0, 3, TICKS); ir(j, null, 2, Math.round(TICKS * 0.35)); const a = j.persona.andado; ir(j, null, 2, TICKS); expect(j.persona.andado - a).toBeLessThan(0.02);
  });
  it('se da vuelta enseguida, aunque venga corriendo para el otro lado', () => {
    const j = new Juego(7, 'mujer'); ir(j, 0, 3, TICKS); ir(j, RUMBOS / 2, 3, Math.round(TICKS * 0.25)); expect(Math.abs(Math.sin(j.persona.mira / 2))).toBeLessThan(0.05); expect(j.persona.vs).toBeGreaterThan(0);
  });
  it('mira hacia donde se le pide aunque camine para otro lado, y de espaldas va más lento', () => {
    const j = new Juego(7, 'mujer'), k = new Juego(7, 'mujer'); j.ordenar({ tipo: 'mirar', rumbo: RUMBOS / 2 }); ir(j, 0, 2, TICKS); ir(k, 0, 2, TICKS);
    expect(Math.abs(Math.sin(j.persona.mira / 2))).toBeLessThan(0.05); expect(j.persona.vs).toBeLessThan(0); expect(j.persona.andado).toBeLessThan(k.persona.andado * 0.8);
    j.ordenar({ tipo: 'mirar', rumbo: null }); ir(j, 0, 2, 10); expect(Math.cos(j.persona.mira)).toBeLessThan(-0.99);
  });
  it('con las mismas órdenes termina en el mismo lugar', () => {
    const jugar = () => { const j = new Juego(3, 'mujer'), az = new Azar(5); for (let i = 0; i < 200; i++) { if (i % 3 === 0) j.ordenar({ tipo: 'mirar', rumbo: i % 2 ? null : az.entero(RUMBOS) }); ir(j, az.entero(RUMBOS), (1 + az.entero(3)) as 1, 12); } return guardar(j); }; expect(jugar()).toBe(jugar());
  });
  it('nunca queda adentro de algo ni en lo hondo, y siempre puede salir', () => {
    for (const s of [1, 7, 54]) {
      const j = new Juego(s, 'mujer'), az = new Azar(s);
      for (let i = 0; i < 1500; i++) {
        ir(j, az.entero(RUMBOS), 3, 20); const p = j.persona; if (!j.libre(p.este, p.sur)) throw new Error(`semilla ${s}: adentro de algo en ${p.este}, ${p.sur}`);
        if (i % 25) continue;
        // Desde cualquier lugar, probando para todos lados, se aleja.
        const foto = j.foto(); let lejos = 0; for (let k = 0; k < 16; k++) { const c = Juego.deFoto(foto, j.mundo), a = { ...c.persona }; ir(c, k * 8, 2, TICKS); lejos = Math.max(lejos, Math.hypot(c.persona.este - a.este, c.persona.sur - a.sur)); } expect(lejos, `semilla ${s} en ${p.este}, ${p.sur}`).toBeGreaterThan(0.9);
      }
    }
  });
  it('de frente contra un árbol, lo rodea sin quedarse pegado', () => {
    const j = new Juego(7, 'mujer'); let probados = 0, trabados = 0;
    for (let zy = 0; zy < 4; zy++) for (let zx = 0; zx < 4; zx++) for (const a of j.mundo.zona(zx, zy).arboles) {
      const f = j.foto(); Object.assign(f.persona, { este: a.este, sur: a.sur + 1.5, ve: 0, vs: 0 }); const c = Juego.deFoto(f, j.mundo); if (!c.libre(a.este, a.sur + 1.5)) continue; probados++; ir(c, 0, 2, TICKS * 3); if (c.persona.sur > a.sur) trabados++;
    }
    expect(probados).toBeGreaterThan(100); expect(trabados / probados).toBeLessThan(0.04);
  });
  it('se camina varios kilómetros para el mismo lado: los ríos se cruzan por los vados y la memoria no crece', () => {
    for (const [s, rumbo] of [[7, 32], [3, 96], [50, 40]]) { const j = new Juego(s, 'hombre'), c = new Caminante(j, rumbo), x0 = j.persona.este, m = j.mundo; let zonas = 0; for (let i = 0; i < 900; i++) { c.segundo(); zonas = Math.max(zonas, m.enMemoria); } expect(Math.abs(j.persona.este - x0), `semilla ${s}`).toBeGreaterThan(900); expect(zonas).toBeLessThan(230); expect(c.peorTrabado).toBeLessThan(40); }
  }, 60000);
  it('a cientos de kilómetros se sigue moviendo igual', () => { const j = new Juego(7, 'mujer'), f = j.foto(); f.persona.este = -300000.5; f.persona.sur = 400000.5; const c = Juego.deFoto(f); let max = 0; for (let k = 0; k < 8; k++) { const a = { ...c.persona }; ir(c, k * 16, 2, TICKS); max = Math.max(max, Math.hypot(c.persona.este - a.este, c.persona.sur - a.sur)); } expect(max).toBeGreaterThan(1.7); });
});

describe('guardar y seguir', () => {
  it('al abrir la partida sigue exactamente igual que si nunca se hubiera cerrado', () => {
    const a = new Juego(7, 'mujer'), c = new Caminante(a, 20); for (let i = 0; i < 60; i++) c.segundo();
    const b = abrir(guardar(a)); expect(guardar(b)).toBe(guardar(a)); for (const j of [a, b]) { ir(j, 100, 3, 400); ir(j, null, 2, 30); } expect(guardar(b)).toBe(guardar(a));
  });
  it('guarda poco: el mundo sale de la semilla', () => { const j = new Juego(7, 'mujer'), c = new Caminante(j, 60); for (let i = 0; i < 200; i++) c.segundo(); expect(guardar(j).length).toBeLessThan(600); expect(JSON.parse(guardar(j)).version).toBe(VERSION); });
  it('una partida de un mundo que se armaba distinto no se abre como si nada', () => { const v = JSON.parse(guardar(new Juego(7, 'mujer'))); expect(() => abrir(JSON.stringify({ ...v, generador: 0 }))).toThrow(); expect(() => abrir(JSON.stringify({ ...v, version: 99 }))).toThrow(); });
  it('abre las partidas de la primera versión, que no guardaban hacia dónde se mira', () => { const v = JSON.parse(guardar(new Juego(7, 'mujer'))); delete v.apunta; const j = abrir(JSON.stringify({ ...v, version: 1 })); expect(j.apunta).toBe(null); ir(j, 10, 3, 30); expect(Number.isFinite(j.persona.mira + j.persona.este)).toBe(true); });
  it('las migraciones pasan de una versión a la siguiente', () => { const v = JSON.parse(guardar(new Juego(7, 'mujer'))); delete v.persona; const j = abrir(JSON.stringify(v), new Mundo(7), { [VERSION]: (x) => ({ ...x, version: VERSION + 1, persona: new Juego(7, 'hombre').persona }) }, VERSION + 1); expect(j.persona.sexo).toBe('hombre'); });
  it('con el registro de órdenes se repite lo que pasó', () => {
    const j = new Juego(9, 'mujer'), az = new Azar(2); for (let i = 0; i < 1300; i++) ir(j, i % 9 ? az.entero(RUMBOS) : null, 3, 7); expect(j.tramos.length).toBe(2);
    const t = j.tramos[0], b = Juego.deFoto(t.foto); for (const { tick, orden } of j.tramos.flatMap((x) => x.ordenes)) { while (b.tick < tick) b.avanzar(); b.ordenar(orden); } while (b.tick < j.tick) b.avanzar(); expect(guardar(b)).toBe(guardar(j));
  });
});
