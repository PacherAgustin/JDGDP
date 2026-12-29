import { describe, expect, it } from 'vitest';
import { VIDA } from '../src/sim/cosas';
import { FUERZAS, Juego, type Orden, type Tocado } from '../src/sim/juego';
import { claveDe, Mundo } from '../src/sim/mundo';
import { abrir, guardar } from '../src/sim/partida';
import { TICKS, TICKS_HORA } from '../src/sim/reloj';

const mundo = new Mundo(7), nuevo = (modo: 'paseo' | 'normal' = 'paseo') => new Juego(7, 'mujer', mundo, modo);
const pasa = (j: Juego, segundos: number) => { for (let i = 0; i < segundos * TICKS; i++) j.avanzar(); }, mover = (j: Juego, rumbo: number | null) => j.ordenar({ tipo: 'mover', rumbo, paso: 1, fuerza: FUERZAS });
const hacer = (que: string, a: Tocado): Orden => ({ tipo: 'hacer', que, a }) as Orden, aca = (j: Juego): Tocado => ({ de: 'suelo', este: j.persona.este, sur: j.persona.sur });
const poner = (j: Juego, este: number, sur: number) => Object.assign(j.persona, { este, sur, antesEste: este, antesSur: sur });
/** Asientos de esa clase, con el personaje a unos pasos. */
function* asientos(j: Juego, de: 'caidos' | 'tocones' | 'piedras', corre = 0): Generator<Tocado> {
  for (let zy = -4; zy < 4; zy++) for (let zx = -4; zx < 4; zx++) for (const c of mundo.zona(zx, zy)[de]) for (let g = 0; g < 7; g++) {
    const e = c.este + Math.sin(g + c.id) * 2.6, s = c.sur + Math.cos(g + c.id) * 2.6, a: Tocado = { de, zona: claveDe(zx, zy), id: c.id, este: c.este + corre, sur: c.sur }; if (!j.libre(e, s) || mundo.altura(e, s) < 0.1) continue; poner(j, e, s); if (j.posibles(a).some((x) => x.que === 'sentarse' && x.cerca)) { yield a; break; }
  }
}
const fogata = (j: Juego, este: number, sur: number) => { j.obras.push({ id: 50, clave: 'fogata', este, sur, orientacion: 'sur', hechas: 99, lena: 5 }); };

describe('sentarse', () => {
  it('se sienta donde está, sin darse vuelta, y con el joystick se para y sigue', () => {
    const j = nuevo(), p = j.persona, antes = { ...p }; j.ordenar(hacer('sentarse', aca(j))); pasa(j, 3); expect(p.sentado?.de).toBe('suelo'); expect(Math.hypot(p.este - antes.este, p.sur - antes.sur)).toBeLessThan(0.02); expect(j.accion).toBeNull();
    pasa(j, 20); expect(p.sentado).toBeTruthy(); mover(j, 10); j.avanzar(); expect(j.accion?.que).toBe('pararse'); pasa(j, 3); expect(p.sentado).toBeUndefined(); expect(Math.hypot(p.este - antes.este, p.sur - antes.sur)).toBeGreaterThan(1);
  });
  it('camina hasta el lugar que se tocó', () => {
    const j = nuevo(), p = j.persona; let a: Tocado | null = null; for (let g = 0; g < 9 && !a; g++) { const q: Tocado = { de: 'suelo', este: p.este + Math.sin(g) * 4, sur: p.sur + Math.cos(g) * 4 }; if (j.posibles(q)[0]?.cerca) a = q; }
    j.ordenar(hacer('sentarse', a!)); pasa(j, 8); expect(p.sentado).toBeTruthy(); expect(Math.hypot(p.este - a!.este, p.sur - a!.sur)).toBeLessThan(0.55);
  });
  for (const de of ['caidos', 'tocones', 'piedras'] as const) it(`en ${de}: llega, queda de espaldas al asiento y no pisa nada`, () => {
    const j = nuevo(); let n = 0; for (const a of asientos(j, de, de === 'caidos' ? 0.7 : 0)) {
      const p = j.persona; j.ordenar(hacer('sentarse', a)); for (let i = 0; i < 9 * TICKS && !p.sentado; i++) { j.avanzar(); expect(Math.hypot(p.este - p.antesEste, p.sur - p.antesSur)).toBeLessThan(0.12); }
      const y = p.sentado; expect(y, JSON.stringify(a)).toBeTruthy(); expect(y!.id).toBe(a.id); expect(j.libre(p.este, p.sur)).toBe(true); expect(Math.abs(Math.atan2(Math.sin(p.mira - y!.mira), Math.cos(p.mira - y!.mira)))).toBeLessThan(0.25); expect(y!.alto - mundo.altura(p.este, p.sur)).toBeGreaterThan(0.15);
      j.ordenar(hacer('pararse', a)); pasa(j, 2); expect(p.sentado).toBeUndefined(); if (++n >= 12) break;
    } expect(n).toBeGreaterThan(5);
  });
  it('junto al fuego se sienta mirándolo, y descansa más', () => {
    const j = nuevo('normal'), p = j.persona; fogata(j, p.este + 3, p.sur); const a: Tocado = { de: 'obras', id: 50, este: p.este + 3, sur: p.sur }; expect(j.posibles(a).map((x) => x.que)).toContain('sentarse'); j.ordenar(hacer('sentarse', a)); pasa(j, 8); expect(p.sentado).toBeTruthy();
    const x = a.este - p.este, z = a.sur - p.sur, d = Math.hypot(x, z); expect(d).toBeLessThan(1.6); expect((x * Math.sin(p.mira) + z * Math.cos(p.mira)) / d).toBeGreaterThan(0.6); expect(j.alFuego(p.este, p.sur)).toBeGreaterThan(0.7);
  });
  it('recupera el aire y el cansancio mejor que parado', () => {
    const prueba = (sienta: boolean) => { const j = nuevo('normal'); if (sienta) { j.ordenar(hacer('sentarse', aca(j))); pasa(j, 2); } j.cuerpo.energia = 50; j.cuerpo.aliento = 10; pasa(j, 3); const aire = j.cuerpo.aliento; for (let i = 0; i < TICKS_HORA; i++) j.avanzar(); return { aire, energia: j.cuerpo.energia }; };
    const si = prueba(true), no = prueba(false); expect(si.aire).toBeGreaterThan(no.aire * 1.25); expect(si.energia).toBeGreaterThan(50); expect(no.energia).toBeLessThan(50); expect(si.energia - 50).toBeLessThan(VIDA.energia.enElSuelo);
  });
  it('lo que se pide sentado lo hace después de pararse, y comer lo hace sentado', () => {
    const j = nuevo('normal'); j.cuerpo.comida = 40; j.cuerpo.energia = 20; j.mochila[0] = { que: 'bayas', n: 5 }; j.ordenar(hacer('sentarse', aca(j))); pasa(j, 3); j.ordenar({ tipo: 'comer', lugar: 0 }); pasa(j, 1.5); expect(j.cuerpo.comida).toBeGreaterThan(40); expect(j.persona.sentado).toBeTruthy();
    j.ordenar({ tipo: 'dormir' }); expect(j.accion?.que).toBe('pararse'); pasa(j, 4); expect(j.persona.sentado).toBeUndefined(); expect(j.duerme).toBeTruthy();
  });
  it('si se arrepiente a mitad de camino, vuelve a pararse desde ahí', () => {
    const j = nuevo(); j.ordenar(hacer('sentarse', aca(j))); pasa(j, 0.7); const a = j.accion!, va = 1 - a.falta / a.total; expect(a.que).toBe('sentarse'); mover(j, 0); j.avanzar(); j.avanzar(); expect(j.accion!.que).toBe('pararse'); expect(Math.abs(j.accion!.falta / j.accion!.total - va)).toBeLessThan(0.12); pasa(j, 2); expect(j.accion).toBeNull(); expect(j.persona.sentado).toBeUndefined();
  });
  it('se guarda y se abre sentado', () => { const j = nuevo('normal'); j.ordenar(hacer('sentarse', aca(j))); pasa(j, 1); const k = abrir(guardar(j), mundo); for (let i = 0; i < 90; i++) { j.avanzar(); k.avanzar(); } expect(k.persona.sentado).toBeTruthy(); expect(guardar(k)).toBe(guardar(j)); });
  it('en el agua no', () => { const j = nuevo(); for (let g = 0; g < 400; g++) { const e = Math.sin(g) * g * 0.3, s = Math.cos(g) * g * 0.3; if (mundo.altura(e, s) < 0) expect(j.posibles({ de: 'suelo', este: e, sur: s })).toEqual([]); } });
});

describe('sacudirse al salir del agua', () => {
  const salir = (hondo: number) => { const j = nuevo('normal'), p = j.persona, tierra = { ...p }; let q: [number, number] | null = null; for (let r = 1; r < 90 && !q; r += 0.3) for (let g = 0; g < 6.28; g += 0.2) { const e = p.este + Math.sin(g) * r, s = p.sur + Math.cos(g) * r, h = -mundo.altura(e, s); if (h > hondo && h < hondo + 0.25) { q = [e, s]; break; } } poner(j, ...q!); pasa(j, 3); poner(j, tierra.este, tierra.sur); return j; };
  it('nadando se le moja el pelo: tres sacudidas, y queda menos mojado', () => { const j = salir(1.6); j.avanzar(); expect(j.persona.chorrea).toMatchObject({ pelo: true, paso: 0 }); const antes = j.cuerpo.mojado; pasa(j, 2); expect(j.persona.chorrea?.paso).toBe(1); pasa(j, 4); expect(j.persona.chorrea).toBeUndefined(); expect(j.cuerpo.mojado).toBeLessThan(antes - 0.1); });
  it('con el agua a la cintura, solo las manos', () => { const j = salir(0.8); j.avanzar(); expect(j.persona.chorrea?.pelo).toBe(false); pasa(j, 3); expect(j.persona.chorrea).toBeUndefined(); });
  it('caminando no se sacude, y si pasa mucho se olvida', () => { const j = salir(1.6); for (let i = 0; i < VIDA.sacudirse.vence + 1; i++) { mover(j, (i % 2) * 64); pasa(j, 1); if (i < 20 && mundo.altura(j.persona.este, j.persona.sur) > 0.05) expect(j.persona.chorrea?.paso ?? 0).toBe(0); } expect(j.persona.chorrea).toBeUndefined(); });
});
