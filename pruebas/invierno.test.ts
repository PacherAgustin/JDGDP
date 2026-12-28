import { describe, expect, it } from 'vitest';
import { Aldea, FAENAS, TICKS, tipoEdificio } from '../src/sim/aldea';
import { frioDe } from '../src/sim/frio';
import { crearMapa } from '../src/sim/mapa';
import { abrir, guardar } from '../src/sim/partida';
import { fechaDe, TICKS_DIA, TICKS_HORA } from '../src/sim/reloj';
import { ESTILOS, jugar, Jugador, revisar } from './jugador';

const mapa = crearMapa(7), otono = () => new Aldea(7, mapa, 'otono');
const correr = (a: Aldea, segundos: number, cada?: () => void) => { for (let i = 0; i < segundos * TICKS; i++) { a.avanzar(); cada?.(); } };
const hasta = (a: Aldea, listo: () => boolean, tope: number) => { for (let i = 0; i <= tope * TICKS; i++) { if (listo()) return i / TICKS; a.avanzar(); } return -1; };
/** La misma aldea del atajo, ya en el medio del invierno y a las 7 de la mañana. */
const invierno = () => { const a = otono(); a.tick = 24 * TICKS_DIA; a.frio = frioDe(a.tick); return a; };
const clave = (a: Aldea, c: string) => a.problemas().filter((p) => p.clave === c);

describe('frío', () => {
  it('el invierno es lo más frío, el verano no enfría y la noche es peor que el día', () => {
    const en = (dia: number, hora: number) => frioDe(dia * TICKS_DIA + (hora - 7) * TICKS_HORA);
    expect(en(24, 14)).toBeCloseTo(9); expect(en(24, 26)).toBeCloseTo(15, 1); expect(en(10, 14)).toBe(0); expect(en(10, 2)).toBe(0); expect(en(17, 26)).toBeGreaterThan(en(17, 14) + 5);
    let peor = 0; for (let d = 1; d < 28; d += 1 / 24) peor = Math.max(peor, Math.abs(en(d, 7) - en(d + 1 / 24, 7))); expect(peor).toBeLessThan(2); // nunca de golpe
  });
  it('trabajando afuera se enfrían, van solos a calentarse y después siguen con su trabajo', () => {
    const a = invierno(), g = a.gente[0]; a.edificios[a.edificios.length - 1].guarda.madera = 40; a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'piedra' }); g.calor = 30;
    expect(hasta(a, () => g.accion.tipo === 'abrigarse', 300)).toBeGreaterThan(0); const e = a.fuegos()[0]; correr(a, 2); expect(e.prendido).toBe(true);
    expect(hasta(a, () => g.rutina === 'trabajar', 300)).toBeGreaterThan(0); expect(g.calor).toBeGreaterThan(70); expect(g.trabajo).toBe('piedra');
  });
  it('sin fogata avisa, y el frío frena el trabajo', () => {
    const a = invierno(), g = a.gente[0]; a.ordenar({ tipo: 'derribar', edificio: a.fuegos()[0].id }); const bien = a.rapidez(g, 'madera'); g.calor = 0; expect(a.rapidez(g, 'madera')).toBeLessThan(bien * 0.7);
    expect(clave(a, 'frio')).toMatchObject([{ aldeano: 0, grave: true }]);
    for (const e of a.edificios) e.guarda.madera = 0; for (const f of a.fuentes) if (f.tipo === 'pila' && f.material === 'madera') { f.fuera = true; } expect(clave(a, 'lena').length).toBe(1);
  });
  it('una noche de invierno: con el refugio cerca del fuego no pasan frío; sin fuego, sí', () => {
    const noche = (conFuego: boolean) => { const a = invierno(), alm = a.edificios.find((e) => e.clave === 'almacen')!; alm.guarda.madera = 50; alm.guarda.bayas = 50; const [f, r] = [a.fuegos()[0], a.edificios.find((e) => e.clave === 'refugio')!]; Object.assign(r, { este: f.este + 4, sur: f.sur }); if (!conFuego) a.edificios.splice(a.edificios.indexOf(f), 1); hasta(a, () => Math.abs(a.hora - 23) < 0.01, 1500); for (const g of a.gente) g.calor = 60; hasta(a, () => Math.abs(a.hora - 5) < 0.01, 1500); return Math.min(...a.gente.map((g) => g.calor)); };
    expect(noche(true)).toBeGreaterThan(90); expect(noche(false)).toBeLessThan(40);
  });
});

describe('leña', () => {
  it('el fuego arde aunque no haya nadie, gasta más cuando hace más frío, y se apaga al acabarse la leña', () => {
    const gasto = (a: Aldea) => { const e = a.fuegos()[0], g = a.gente[0]; for (const x of a.edificios) x.guarda.madera = 0; a.gente[1].este = 70; e.lena = 12; Object.assign(g, { este: e.este + 2, sur: e.sur, calor: 100 }); correr(a, 120, () => { g.este = e.este + 2; g.sur = e.sur; }); return 12 - e.lena; };
    const v = otono(); v.tick = 10 * TICKS_DIA; v.frio = 0; const verano = gasto(v), frio = gasto(invierno()); expect(verano).toBeGreaterThan(0); expect(frio).toBeGreaterThan(verano * 2.5);
    const a = invierno(), e = a.fuegos()[0]; for (const g of a.gente) { g.este = e.este + 8; g.sur = e.sur; g.saciedad = 100; } e.lena = 1; correr(a, 5); expect(e.lena).toBeLessThan(1); expect(e.prendido).toBe(true);
    for (const x of a.edificios) x.guarda.madera = 0; for (const f of a.fuentes) if (f.tipo === 'pila' && f.material === 'madera') f.fuera = true; correr(a, 120); expect(e.lena).toBe(0); expect(e.prendido).toBe(false);
  });
  it('al terminar el día cargan el fuego con leña guardada, sin inventar ni perder ninguna', () => {
    const a = invierno(), e = a.fuegos()[0]; e.lena = 0; a.edificios.find((x) => x.clave === 'almacen')!.guarda.madera = 60; let puesta = 0, antes = 0; const total = () => a.guardado('madera') + a.gente.reduce((n, g) => n + (g.lleva?.material === 'madera' ? g.lleva.cantidad : 0), 0), habia = total();
    hasta(a, () => { if (e.lena > antes + 0.2) puesta += Math.round((e.lena - antes) / 0.5); antes = e.lena; return a.hora > 23 && a.hora < 23.1; }, 1500); expect(puesta).toBeGreaterThan(10); expect(total() + puesta).toBe(habia);
  });
});

describe('de noche en la aldea de prueba', () => {
  for (const s of [1, 2, 7]) it(`semilla ${s}: el fuego dura toda la noche, los dos duermen adentro y nadie va y viene`, () => {
    let a = new Aldea(s, undefined, 'otono'); expect(a.edificios.every((e) => e.firme)).toBe(true); a.edificios[a.edificios.length - 1].guarda.madera = 60; a.edificios[a.edificios.length - 1].guarda.bayas = 60;
    a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'pesca' }); a.ordenar({ tipo: 'trabajo', aldeano: 1, trabajo: 'madera' });
    // También quien abre una partida guardada con el refugio a medio ocupar, como quedaban antes.
    const v = JSON.parse(guardar(a)); v.version = 4; for (const e of v.edificios) if (e.clave === 'refugio') { e.firme = false; Object.assign(v.gente[0], { este: e.este, sur: e.sur }); } a = abrir(JSON.stringify(v)); expect(a.edificios.every((e) => e.firme)).toBe(true);
    hasta(a, () => a.hora > 23 && a.hora < 23.1, 3000); const antes = a.gente.map((g) => g.andado);
    hasta(a, () => { expect(a.fuegos()[0].prendido).toBe(true); expect(a.gente.every((g) => g.adentro !== null && g.accion.tipo === 'dormir')).toBe(true); return a.hora > 5 && a.hora < 5.1; }, 1500); expect(a.gente.map((g) => g.andado)).toEqual(antes);
  });
});

describe('salud', () => {
  it('baja de a poco solo con hambre o frío en cero, avisa antes, y se recupera', () => {
    const a = new Aldea(7, mapa), g = a.gente[0]; g.saciedad = 0; const arbustos = a.fuentes.filter((f) => f.tipo === 'arbusto'); correr(a, 60 * 5, () => { for (const f of arbustos) f.queda = 0; }); expect(g.salud).toBeCloseTo(90, 0); expect(a.gente[1].salud).toBe(100);
    g.salud = 50; expect(clave(a, 'salud')).toMatchObject([{ aldeano: 0, grave: true }]); expect(a.rapidez(g, 'madera')).toBeLessThan(0.6);
    g.saciedad = 90; correr(a, 60 * 4); expect(g.salud).toBeGreaterThan(54);
  });
  it('sin nada guardado, quien pierde salud come del arbusto; con hambre común sigue trabajando', () => {
    const a = new Aldea(7, mapa), [g, h] = a.gente; for (const id of [0, 1]) a.ordenar({ tipo: 'trabajo', aldeano: id, trabajo: 'piedra' }); g.saciedad = 0; h.saciedad = 25; let comio = false;
    correr(a, 60 * 4, () => { if (h.rutina === 'comer') comio = true; }); expect(comio).toBe(false); expect(g.saciedad).toBeGreaterThan(20); expect(g.salud).toBeGreaterThan(90); expect(g.trabajo).toBe('piedra'); expect(a.guardado('bayas')).toBe(0);
  });
  for (const causa of ['hambre', 'frio'] as const) it(`por ${causa} cae, alguien lo salva y vuelve a su trabajo`, () => {
    const a = invierno(), [g, h] = a.gente; a.ordenar({ tipo: 'trabajo', aldeano: 1, trabajo: 'madera' }); a.edificios.find((x) => x.clave === 'almacen')!.guarda.bayas = 40; a.edificios[0].guarda.pescado = 8;
    g.salud = 0.01; if (causa === 'hambre') { g.saciedad = 0; g.calor = 80; } else { g.saciedad = 80; g.calor = 0; } correr(a, 2); expect(g.caido?.causa).toBe(causa); expect(clave(a, 'caido')).toMatchObject([{ aldeano: 0, grave: true }]); expect(a.avisos.some((v) => v.clave === 'caido' && v.importante)).toBe(true);
    expect(a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera' })).toBe(false); expect(a.ordenar({ tipo: 'socorrer', aldeano: 0, caido: 0 })).toBe(false); // caído no puede hacer nada
    expect(a.ordenar({ tipo: 'socorrer', aldeano: 1, caido: 0 })).toBe(true); expect(hasta(a, () => !g.caido, 400)).toBeGreaterThan(5); expect(g.salud).toBeGreaterThan(25); expect(h.socorre).toBeNull(); expect(h.trabajo).toBe('madera'); expect(hasta(a, () => h.rutina === 'trabajar' && h.accion.tipo === 'juntar', 400)).toBeGreaterThan(0);
  });
  it('si no hay nada guardado, quien ayuda lo junta', () => {
    const a = new Aldea(7, mapa), [g] = a.gente; g.saciedad = 0; g.salud = 0.01; correr(a, 2); a.ordenar({ tipo: 'socorrer', aldeano: 1, caido: 0 }); expect(hasta(a, () => !g.caido, 400)).toBeGreaterThan(10); expect(a.guardado('bayas')).toBe(0);
  });
  it('si nadie ayuda muere al otro día; si es por hambre y frío a la vez, enseguida; y sin nadie, la partida termina', () => {
    const a = invierno(), [g, h] = a.gente; g.salud = 0.01; g.calor = 0; g.saciedad = 50; correr(a, 2); const cayo = a.tick; expect(hasta(a, () => a.gente.length === 1, 1500)).toBeGreaterThan(0); expect(a.tick - cayo).toBeGreaterThan(23.8 * TICKS_HORA); expect(a.muertes).toMatchObject([{ nombre: g.nombre, causa: 'frío' }]); expect(a.terminada).toBe(false);
    h.salud = 0.01; h.calor = 0; h.saciedad = 0; correr(a, 2); expect(a.muertes[1]).toMatchObject({ causa: 'hambre y frío' }); expect(a.terminada).toBe(true); const t = a.tick; correr(a, 5); expect(a.tick).toBe(t); expect(abrir(guardar(a), mapa).terminada).toBe(true);
  });
});

describe('pesca', () => {
  it('se pesca desde la orilla, y en invierno se tarda más', () => {
    const cuanto = (a: Aldea) => { for (const e of a.edificios) e.guarda = {}; for (const g of a.gente) Object.assign(g, { saciedad: 100, habilidades: { ...g.habilidades, pesca: 0 } }); a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'pesca' }); const g = a.gente[0]; hasta(a, () => g.accion.tipo === 'juntar', 100); expect(a.describir(g)).toBe('Pesca'); const t = g.accion.total; expect(hasta(a, () => a.guardado('pescado') === 4, 500)).toBeGreaterThan(20); return t; };
    const v = otono(); v.tick = 10 * TICKS_DIA; v.frio = 0; expect(cuanto(invierno())).toBeGreaterThan(cuanto(v) * 1.5);
  });
  it('con frío la comida dura más', () => {
    const queda = (dia: number) => { const a = new Aldea(7, mapa); a.tick = dia * TICKS_DIA; a.gente.length = 0; a.edificios[0].guarda.bayas = 30; correr(a, 1440 * 3); return a.guardado('bayas'); }; expect(queda(23)).toBeGreaterThan(queda(9) + 6);
  });
});

describe('partidas', () => {
  it('el atajo empieza en otoño con la aldea hecha, y se guarda y se repite igual', () => {
    const a = otono(); expect(fechaDe(a.tick)).toMatchObject({ estacion: 2, hora: 7 }); expect(a.edificios.map((e) => e.clave).sort()).toEqual(['acopio', 'almacen', 'fogata', 'refugio']); expect(a.edificios.every((e) => e.terminado)).toBe(true); expect(a.guardado('madera')).toBe(24);
    for (const e of a.edificios) for (const [m, n] of Object.entries(tipoEdificio(e.clave).costo)) expect(e.puesto[m]).toBe(n);
    const j = new Jugador(a, ESTILOS[1], 3); for (let s = 0; s < 1440 * 6; s++) { j.segundo(); if (s % 700 === 0) { const b = abrir(guardar(a), mapa); for (let i = 0; i < 700; i++) b.avanzar(); expect(revisar(b)).toEqual([]); } }
    const b = new Aldea(7, mapa, 'otono'); let k = 0; while (b.tick < a.tick) { while (k < a.registro.length && a.registro[k].tick === b.tick) b.ordenar(a.registro[k++].orden); b.avanzar(); } expect(guardar(b)).toBe(guardar(a));
  });
  it('un año entero: quien prepara el invierno llega con los dos, y quien deja sola la aldea la pierde', () => {
    const bien = jugar(7, ESTILOS[1]), mal = jugar(7, ESTILOS.find((e) => e.hasta !== undefined)!); expect(bien.mal).toEqual([]); expect(mal.mal).toEqual([]); expect(bien.vivos).toBe(2); expect(mal.vivos).toBe(0); expect(mal.dia).toBeGreaterThan(19); expect(FAENAS.some((f) => f.clave === 'pesca')).toBe(true);
  });
});
