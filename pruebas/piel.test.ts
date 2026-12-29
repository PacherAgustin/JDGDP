import { describe, expect, it } from 'vitest';
import { Juego } from '../src/sim/juego';
import { type AlSol, andarSucio, arde, asolear, type Piel, pielNueva, quemada, solEn, solEnPiel, trabajoSucio, ZONAS } from '../src/sim/piel';
import { abrir, guardar } from '../src/sim/partida';
import { estacionDe, ESTACIONES, horaDe, TICKS_DIA, TICKS_HORA } from '../src/sim/reloj';

/** El verano, por la mitad. */
const VERANO = (() => { const l: number[] = []; for (let d = 0; d < 200; d++) if (/verano/i.test(ESTACIONES[estacionDe(d * TICKS_DIA)].nombre)) l.push(d); else if (l.length) break; return l[l.length >> 1]; })();
const deHora = (h: number, dia = VERANO) => Math.round((dia + 1) * TICKS_DIA + (h - horaDe(0)) * TICKS_HORA);
/** Pasa un rato al sol desde esa hora. */
const pasa = (p: Piel, desde: number, horas: number, como: Partial<AlSol> = {}, dia = VERANO) => { let avisos = 0; for (let t = 0; t < horas; t += 0.05) if (asolear(p, { tick: Math.round(deHora(desde + t, dia)), mira: Math.PI / 2, inclina: 0.3, sombra: 0, techo: false, hondo: 0, mojado: 0, descansa: false, ...como }, 0.05)) avisos++; return avisos; };
const z = (c: string) => ZONAS.findIndex((x) => x.clave === c);

describe('el sol en la piel', () => {
  it('sale por el este, está alto al mediodía, se pone por el oeste y de noche no hay', () => { const m = solEn(deHora(8.5)), d = solEn(deHora(13)), t = solEn(deHora(18)); expect(m[0]).toBeGreaterThan(0.2); expect(t[0]).toBeLessThan(-0.2); expect(d[1]).toBeGreaterThan(Math.max(m[1], t[1])); expect(solEn(deHora(1))[1]).toBe(0); for (const s of [m, d, t]) expect(Math.hypot(...s)).toBeCloseTo(1, 3); });
  it('un rato no quema; un día entero al rayo del sol, sí, y aparece después', () => {
    const p = pielNueva(); pasa(p, 11, 0.7, {}, VERANO); expect(quemada(p) + p.viene.reduce((a, b) => a + b)).toBeLessThan(0.02);
    const q = pielNueva(), avisos = pasa(q, 9, 5, {}, VERANO), ya = q.rojo[z('hombros')]; expect(avisos).toBe(1); pasa(q, 14, 5, { techo: true }, VERANO); expect(q.rojo[z('hombros')]).toBeGreaterThan(ya); expect(q.rojo[z('hombros')]).toBeGreaterThan(0.15);
  });
  it('se quema sin ropa de por medio, más donde da de frente, y casi nada a la sombra o bajo techo', () => {
    const sol = pielNueva(), sombra = pielNueva(), techo = pielNueva(); pasa(sol, 9, 7); pasa(sombra, 9, 7, { sombra: 1 }); pasa(techo, 9, 7, { techo: true }); expect(sol.dosis[z('hombros')]).toBeGreaterThan(sol.dosis[z('piernas atrás')]); expect(sombra.dosis[z('hombros')]).toBeLessThan(sol.dosis[z('hombros')] * 0.35); expect(quemada(techo)).toBe(0);
    const agachado = solEnPiel({ tick: deHora(13), mira: 0, inclina: 0.75, sombra: 0, techo: false, hondo: 0, mojado: 0, descansa: false }), parado = solEnPiel({ tick: deHora(13), mira: 0, inclina: 0, sombra: 0, techo: false, hondo: 0, mojado: 0, descansa: false }); expect(agachado[z('espalda')]).toBeGreaterThan(parado[z('espalda')]);
  });
  it('bronceada aguanta más, y el bronceado se va muy de a poco', () => { const a = pielNueva(), b = pielNueva(); b.bronce.fill(0.8); pasa(a, 9, 6); pasa(b, 9, 6); expect(quemada(b)).toBeLessThan(quemada(a) * 0.5); const antes = b.bronce[2]; for (let i = 0; i < 24; i++) asolear(b, { tick: deHora(1), mira: 0, inclina: 0, sombra: 0, techo: true, hondo: 0, mojado: 0, descansa: true }, 1); expect(b.bronce[2]).toBeLessThan(antes); expect(b.bronce[2]).toBeGreaterThan(antes - 0.12); });
  it('se cura con sombra, agua y descanso, da calor y sed, y sola no mata', () => {
    const quieta = pielNueva(), cuidada = pielNueva(); for (const p of [quieta, cuidada]) p.rojo.fill(0.6); const s = arde(quieta, 90); expect(s.grados).toBeGreaterThan(1); expect(s.agua).toBeGreaterThan(0.3); expect(s.dano).toBeGreaterThan(0); expect(arde(quieta, 30).dano).toBe(0);
    for (let i = 0; i < 10; i++) { asolear(quieta, { tick: deHora(1), mira: 0, inclina: 0, sombra: 0, techo: false, hondo: 0, mojado: 0, descansa: false }, 1); asolear(cuidada, { tick: deHora(1), mira: 0, inclina: 0, sombra: 1, techo: true, hondo: 0, mojado: 1, descansa: true }, 1); } expect(quemada(cuidada)).toBeLessThan(quemada(quieta) - 0.1); expect(cuidada.pela[2]).toBeGreaterThan(0.1);
  });
});
describe('la mugre', () => {
  it('solo se embarra donde hay barro, solo los pies, y nunca los dos igual', () => {
    const p = pielNueva(), seco = pielNueva(); for (let i = 0; i < 40; i++) andarSucio(seco, 0.5, 0, [0.5, 0.5], 0, false, 0.2); expect(seco.barro).toEqual([0, 0]); expect(seco.hasta).toEqual([0, 0]);
    for (let i = 0; i < 12; i++) andarSucio(p, 0.5, 0.9, [0.75, 0.35], 0, false, 0.2); expect(p.barro[0]).toBeGreaterThan(p.barro[1] + 0.1); expect(p.barro[1]).toBeGreaterThan(0.2); expect(p.hasta[0]).toBeGreaterThan(p.hasta[1] + 0.02); expect(Math.max(...p.hasta)).toBeLessThan(0.1);
    // Con poco barro, solo la planta. Y en lo seco se va cayendo.
    const poco = pielNueva(); for (let i = 0; i < 12; i++) andarSucio(poco, 0.5, 0.3, [0.5, 0.5], 0, false, 0.2); expect(poco.hasta[0]).toBeLessThan(0.022); const antes = p.barro[0]; for (let i = 0; i < 60; i++) andarSucio(p, 0.5, 0, [0.5, 0.5], 0, false, 0.2); expect(p.barro[0]).toBeLessThan(antes - 0.2); expect(p.barro[0]).toBeGreaterThan(0);
  });
  it('junta polvo trabajando, y el agua limpia hasta donde llega', () => {
    const p = pielNueva(); for (let i = 0; i < 12; i++) andarSucio(p, 0.5, 1, [0.7, 0.7], 0, false, 0.2); for (let i = 0; i < 8; i++) trabajoSucio(p, 'cavar'); expect(p.polvo).toBeGreaterThan(0.3);
    const polvo = p.polvo; for (let i = 0; i < 40; i++) andarSucio(p, 0.3, 0, [0.5, 0.5], 0.7, false, 0.2); expect(p.barro).toEqual([0, 0]); expect(p.polvo).toBeGreaterThan(polvo * 0.3); for (let i = 0; i < 60; i++) andarSucio(p, 0.3, 0, [0.5, 0.5], 2, true, 0.2); expect(p.polvo).toBe(0);
  });
  it('el barro del mundo está en manchones cerca del agua, no en toda la orilla', () => {
    const m = new Juego(7, 'mujer').mundo; let orilla = 0, con = 0; for (let e = -200; e < 200; e += 1.5) for (let s = -200; s < 200; s += 1.5) { const d = m.orilla(e, s), b = m.barro(e, s); expect(m.suelo(e, s).barro).toBe(b); if (d > 5) expect(b).toBe(0); else if (d > 0.2 && d < 2) { orilla++; if (b > 0.4) con++; } } expect(orilla).toBeGreaterThan(200); if (process.env.VER) console.log('orilla con barro', con / orilla); expect(con / orilla).toBeGreaterThan(0.2); expect(con / orilla).toBeLessThan(0.65);
  });
  it('se guarda, y una partida de antes de esto se abre con la piel limpia', () => {
    const j = new Juego(7, 'mujer', undefined, 'normal'); j.cuerpo.piel.barro = [0.4, 0.1]; j.cuerpo.piel.rojo[2] = 0.3; const v = JSON.parse(guardar(j)); expect(abrir(JSON.stringify(v)).cuerpo.piel).toEqual(j.cuerpo.piel);
    v.version = 5; delete v.cuerpo.piel; v.accion = { que: 'levantarse' }; v.duerme = { obra: null }; const k = abrir(JSON.stringify(v)); expect(k.cuerpo.piel).toEqual(pielNueva()); expect(k.accion).toBeNull(); expect(k.duerme).toBeNull();
  });
});
