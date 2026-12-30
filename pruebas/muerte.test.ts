import { describe, expect, it } from 'vitest';
import { construccion, LLEVAR, VIDA } from '../src/sim/cosas';
import { Juego, type Modo, type Orden } from '../src/sim/juego';
import { Mundo } from '../src/sim/mundo';
import { hastaObra, terminada, totalPiezas } from '../src/sim/obras';
import { abrir, guardar } from '../src/sim/partida';
import { TICKS, TICKS_HORA } from '../src/sim/reloj';

const mundo = new Mundo(7), nuevo = (modo: Modo = 'normal') => new Juego(7, 'mujer', mundo, modo), pasa = (j: Juego, s: number) => { for (let i = 0; i < Math.round(s * TICKS); i++) j.avanzar(); };
const matar = (j: Juego) => { j.cuerpo.agua = 0; j.cuerpo.salud = 0.001; pasa(j, 0.2); expect(j.muerto?.causa).toBe('agua'); };
/** Un refugio terminado, a unos metros al este de donde empieza. */
const refugio = (j: Juego, lejos: number) => {
  const p = j.persona, va = (e: number, s: number) => Object.assign(p, { este: e, sur: s, antesEste: e, antesSur: s }); for (let i = 0; i < 400; i++) {
    va(j.inicio.este + lejos + Math.sin(i * 2.4) * 0.4 * Math.sqrt(i), j.inicio.sur + Math.cos(i * 2.4) * 0.4 * Math.sqrt(i)); if (!j.libre(p.este, p.sur) || j.probarLugar('refugio', 'sur').motivo) continue; j.inv.barra = Array.from({ length: LLEVAR.barra.lugares }, (_, k) => ({ que: k % 2 ? 'fibras' : 'ramas', n: 10 })); j.ordenar({ tipo: 'colocar', clave: 'refugio', orientacion: 'sur' }); pasa(j, 0.2);
    const o = j.obras[j.obras.length - 1]; j.accion = null; o.hechas = totalPiezas(construccion(o.clave)); expect(terminada(o)).toBe(true); va(j.inicio.este, j.inicio.sur); return o;
  } throw new Error('no hay lugar');
};
const dormir = (j: Juego, o: { este: number; sur: number }) => { j.tick += 13 * TICKS_HORA - (j.tick % 100); j.cuerpo.energia = 30; Object.assign(j.persona, { este: o.este, sur: o.sur + 1.7, antesEste: o.este, antesSur: o.sur + 1.7 }); j.ordenar({ tipo: 'mano' }); pasa(j, 12); expect(j.dormido).toBe(true); j.ordenar({ tipo: 'mano' }); pasa(j, 6); expect(j.duerme).toBeNull(); };
const lejosDe = (j: Juego, o: { este: number; sur: number }) => Math.hypot(j.persona.este - o.este, j.persona.sur - o.sur);

describe('la muerte', () => {
  it('cae y se queda ahí: no obedece, no se mueve y el tiempo se para hasta que elige reaparecer', () => {
    const j = nuevo(), p = j.persona; matar(j); const donde = { este: p.este, sur: p.sur }; expect(j.yace).toBe(false); j.ordenar({ tipo: 'reaparecer' }); expect(j.muerto).not.toBeNull(); /* todavía está cayendo */
    pasa(j, VIDA.muerte.cartel); expect(j.yace).toBe(true); const t = j.tick; for (const o of [{ tipo: 'mover', rumbo: 3, paso: 3, fuerza: 8 }, { tipo: 'saltar' }, { tipo: 'mano' }, { tipo: 'gesto', cual: 'sentarse' }] as Orden[]) j.ordenar(o); pasa(j, 5);
    expect(j.tick).toBe(t); expect(lejosDe(j, donde)).toBeLessThan(0.01); expect(j.muerto).not.toBeNull(); expect(j.gestos()).toEqual([]); expect(j.opcion()).toBeNull();
    j.ordenar({ tipo: 'reaparecer' }); expect(j.muerto).toBeNull(); expect(j.murio?.causa).toBe('agua'); expect(j.cuerpo.salud).toBeGreaterThan(50); pasa(j, 5); expect(j.accion).toBeNull(); expect(j.duerme).toBeNull(); expect(j.tick).toBeGreaterThan(t);
  });
  it('reaparece adentro del último refugio donde durmió, no del último que hizo, y sale de ahí', () => {
    const j = nuevo(), a = refugio(j, 6), b = refugio(j, 16); expect(a.id).not.toBe(b.id); dormir(j, a); expect(j.cama).toBe(a.id); Object.assign(j.persona, { ...j.inicio, antesEste: j.inicio.este, antesSur: j.inicio.sur }); matar(j); pasa(j, 4); expect(j.dondeReaparece?.id).toBe(a.id); j.ordenar({ tipo: 'reaparecer' });
    expect(lejosDe(j, a)).toBeLessThan(0.05); expect(j.accion?.que).toBe('levantarse'); expect(j.duerme?.obra).toBe(a.id); pasa(j, 8); expect(j.accion).toBeNull(); expect(j.duerme).toBeNull(); expect(hastaObra(a, j.persona.este, j.persona.sur)).toBeGreaterThan(0); expect(j.libre(j.persona.este, j.persona.sur)).toBe(true);
  });
  it('si nunca durmió en uno, o ya no está, vuelve a donde empezó; dormir en el suelo no cuenta', () => {
    const j = nuevo(), a = refugio(j, 14); j.cuerpo.energia = 20; j.ordenar({ tipo: 'gesto', cual: 'acostarse' }); pasa(j, 10); j.ordenar({ tipo: 'gesto', cual: 'dormir' }); pasa(j, 2); expect(j.dormido).toBe(true); expect(j.cama).toBeNull(); matar(j); pasa(j, 4); expect(j.dondeReaparece).toBeUndefined(); j.ordenar({ tipo: 'reaparecer' }); expect(lejosDe(j, j.inicio)).toBeLessThan(3); pasa(j, 5); expect(j.duerme).toBeNull();
    dormir(j, a); j.obras.splice(j.obras.indexOf(a), 1); matar(j); pasa(j, 4); j.ordenar({ tipo: 'reaparecer' }); expect(lejosDe(j, j.inicio)).toBeLessThan(3);
  });
  it('de cualquier forma en que esté: sentado, acostado, saltando, nadando o trabajando', () => {
    for (const antes of [[{ tipo: 'gesto', cual: 'sentarse' }], [{ tipo: 'gesto', cual: 'acostarse' }], [{ tipo: 'saltar' }], [{ tipo: 'agachar' }], [{ tipo: 'mover', rumbo: 9, paso: 3, fuerza: 8 }]] as Orden[][]) for (const s of [0.3, 1, 2.6, 7]) {
      const j = nuevo(), p = j.persona; for (const o of antes) j.ordenar(o); pasa(j, s); matar(j); pasa(j, 4); expect(j.yace).toBe(true); expect(p.vuela).toBe(false); expect(p.antesEste).toBe(p.este); j.ordenar({ tipo: 'reaparecer' }); pasa(j, 6); expect(j.duerme).toBeNull(); expect(p.sentado).toBeUndefined(); expect(j.accion).toBeNull(); expect(p.agachado).toBeUndefined(); j.ordenar({ tipo: 'mover', rumbo: 5, paso: 1, fuerza: 4 }); const x = { este: p.este, sur: p.sur }; pasa(j, 2); expect(lejosDe(j, x)).toBeGreaterThan(0.3);
    }
  });
  it('se guarda y se abre estando muerto, y repetir las órdenes da lo mismo', () => {
    const j = nuevo(), a = refugio(j, 6); dormir(j, a); j.ordenar({ tipo: 'mover', rumbo: 9, paso: 2, fuerza: 4 }); pasa(j, 1); matar(j); pasa(j, 1); const k = abrir(guardar(j), new Mundo(7)); expect(k.muerto?.causa).toBe('agua'); for (const x of [j, k]) { pasa(x, 4); x.ordenar({ tipo: 'reaparecer' }); pasa(x, 9); } expect(guardar(k)).toBe(guardar(j)); expect(k.cama).toBe(a.id);
  });
  it('si está al lado de la puerta y no hay cómo pisarla justo, se acuesta igual, sin trabarse', () => {
    const j = nuevo(), o = refugio(j, 6), x = j as unknown as { puerta(o: unknown): { este: number; sur: number }; libre(e: number, s: number): boolean }, l = x.puerta(o), libre = j.libre.bind(j); x.puerta = () => l; x.libre = (e, s) => libre(e, s) && Math.hypot(e - l.este, s - l.sur) > 0.3;
    j.tick += 13 * TICKS_HORA; j.cuerpo.energia = 30; Object.assign(j.persona, { este: l.este, sur: l.sur + 0.6, antesEste: l.este, antesSur: l.sur + 0.6 }); j.ordenar({ tipo: 'mano' }); pasa(j, 12); expect(j.dormido).toBe(true);
  });
  it('una partida de antes reaparece en su refugio si alguna vez durmió', () => { const j = nuevo(), a = refugio(j, 6); dormir(j, a); const f = JSON.parse(guardar(j)); delete f.cama; expect(abrir(JSON.stringify(f), new Mundo(7)).cama).toBe(a.id); f.cuenta = {}; expect(abrir(JSON.stringify(f), new Mundo(7)).cama).toBeNull(); });
  it('con una sola vida cae igual, y no se puede reaparecer', () => { const j = nuevo('permanente'); matar(j); expect(j.fin).not.toBeNull(); expect(j.yace).toBe(false); pasa(j, 4); expect(j.yace).toBe(true); j.ordenar({ tipo: 'reaparecer' }); expect(j.fin).not.toBeNull(); expect(j.muerto).not.toBeNull(); });
});
