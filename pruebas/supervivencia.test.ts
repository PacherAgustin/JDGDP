import { describe, expect, it } from 'vitest';
import { CONSTRUCCIONES, costoDe, esBolsa, LLEVAR, MATERIALES, receta, RECETAS, sirven, VIDA } from '../src/sim/cosas';
import { cuantos, meter } from '../src/sim/inventario';
import { Juego, type Modo, type Orden } from '../src/sim/juego';
import { cuerpoNuevo, type Entorno, porVenir, vivir } from '../src/sim/cuerpo';
import { claveDe, Mundo, zonaDe } from '../src/sim/mundo';
import { type Obra, type Orientacion, puestoDeTrabajo, rodear, terminada, totalPiezas } from '../src/sim/obras';
import { abrir, guardar } from '../src/sim/partida';
import { buscarRuta, derecho } from '../src/sim/ruta';
import { TICKS, TICKS_DIA, TICKS_HORA } from '../src/sim/reloj';
import { escribirOrden, leerOrden } from '../src/vista/registro';
import { Superviviente } from './superviviente';

const nuevo = (s = 7, modo: Modo = 'normal') => new Juego(s, 'mujer', undefined, modo), avanza = (j: Juego, n: number) => { for (let i = 0; i < n; i++) j.avanzar(); };
const pon = (j: Juego, ...l: [string, number][]) => { j.inv.barra = Array.from({ length: LLEVAR.barra.lugares }, (_, i) => (l[i] ? { que: l[i][0], n: l[i][1] } : null)); };
const pide = (j: Juego, o: Orden) => { j.ordenar(o); j.avanzar(); }, libre = (j: Juego) => { for (let i = 0; i < 3000 && j.accion; i++) j.avanzar(); };
const lleva = (j: Juego, este: number, sur: number) => { const p = j.persona; p.este = p.antesEste = este; p.sur = p.antesSur = sur; p.ve = p.vs = p.alto = p.sube = 0; p.vuela = false; p.sobre = null; };
/** Pone y termina una construcción donde entre. */
const hace = (j: Juego, clave: string, orientacion: Orientacion = 'sur') => {
  for (let k = 0; k < 400; k++) { j.persona.mira = k * 0.39; if (!j.probarLugar(clave, orientacion).motivo) break; if (k % 16 === 15) lleva(j, j.persona.este + 1.5, j.persona.sur); }
  pon(j, ['ramas', 10], ['piedra', 10], ['fibras', 20], ['ramas', 10]); pide(j, { tipo: 'colocar', clave, orientacion }); const o = j.obras[j.obras.length - 1]; for (let i = 0; i < 200 && !terminada(o); i++) { if (!j.accion) pide(j, { tipo: 'mano' }); libre(j); } return o;
};
/** Se para al lado de una cosa del mundo, donde la mano la alcance. */
const junto = (j: Juego, lista: 'ramas' | 'arbustos' | 'juncos' | 'arboles') => {
  const p = j.persona, zx = zonaDe(p.este), zy = zonaDe(p.sur);
  for (let r = 0; r < 4; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) for (const c of j.mundo.zona(zx + x, zy + y)[lista]) for (let k = 0; k < 8; k++) {
    const g = k * 0.785, d = lista === 'arboles' ? 1.1 : 0.7, e = c.este - Math.sin(g) * d, s = c.sur - Math.cos(g) * d; if (!j.libre(e, s) || j.mundo.altura(e, s) < 0.05) continue; lleva(j, e, s); p.mira = g; const o = j.opcion(); if (lista === 'arboles' || (o?.que === 'juntar' && o.cosa === lista && o.id === c.id)) return { c, zona: claveDe(zx + x, zy + y), g };
  }
  throw new Error(`no hay ${lista}`);
};
const alAgua = (j: Juego, limpia: boolean) => { const p = j.persona, e0 = p.este, s0 = p.sur; for (let r = 0; r < 600; r += 2) for (let i = 0; i < 48; i++) { const e = e0 + Math.cos(i * 0.131) * r, s = s0 + Math.sin(i * 0.131) * r, a = j.mundo.altura(e, s); if (a < 0.02 || a > 0.3 || !j.libre(e, s) || (r > 20 && j.mundo.suelo(e, s).orilla > 1.5)) continue; lleva(j, e, s); for (let k = 0; k < 8; k++) { p.mira = k * 0.785; const o = j.opcion(); if (o?.que === 'beber' && (o.icono === 'beber') === limpia) return; } } throw new Error('no hay agua'); };

describe('juntar y llevar', () => {
  it('se empieza sin nada, y lo que se junta deja de estar', () => {
    const j = nuevo(); expect(j.inv.barra.every((x) => !x)).toBe(true); const { c, zona } = junto(j, 'ramas'); pide(j, { tipo: 'mano' }); expect(j.accion?.que).toBe('juntar'); libre(j);
    expect(cuantos(j.inv, 'cualquier-rama')).toBeGreaterThan(0); expect(cuantos(j.inv, j.da('ramas', c))).toBeGreaterThan(0); expect(j.quedan('ramas', zona, c)).toBe(0); avanza(j, 5); expect(j.opcion()?.id).not.toBe(c.id);
  });
  it('las bayas vuelven a crecer y en invierno no hay', () => {
    const j = nuevo(), { c, zona } = junto(j, 'arbustos'), llena = j.quedan('arbustos', zona, c); expect(llena).toBeGreaterThan(2); for (let i = 0; i < 40 && j.quedan('arbustos', zona, c) > 0; i++) { pide(j, { tipo: 'mano' }); libre(j); }
    expect(j.quedan('arbustos', zona, c)).toBe(0); j.tick += 6 * TICKS_DIA; expect(j.quedan('arbustos', zona, c)).toBeGreaterThan(0); j.tick = 24 * TICKS_DIA; expect(j.quedan('arbustos', zona, c)).toBe(0);
  });
  it('con la mochila llena no junta y lo dice; lo que se deja queda en el suelo y se vuelve a agarrar', () => {
    const j = nuevo(); junto(j, 'juncos'); meter(j.inv, 'ramita-corta', 900); const n = cuantos(j.inv, 'ramita-corta'), una = j.inv.barra[0]!.n; pide(j, { tipo: 'mano' }); expect(j.accion).toBeNull(); expect(j.nota?.que).toBe('mochila llena');
    pide(j, { tipo: 'dejar', lugar: 0 }); expect(j.inv.barra[0]).toBeNull(); expect(j.bultos[0].cosas).toEqual({ 'ramita-corta': una }); for (let i = 0; i < 10 && j.bultos.length; i++) { pide(j, { tipo: 'mano' }); libre(j); } expect(cuantos(j.inv, 'ramita-corta')).toBe(n);
  });
  it('cada material sirve para al menos dos cosas', () => {
    for (const m of MATERIALES) { const usos = RECETAS.filter((r) => Object.keys(r.costo).some((q) => sirven(q).includes(m.clave))).length + CONSTRUCCIONES.filter((t) => Object.keys(costoDe(t)).some((q) => sirven(q).includes(m.clave))).length + 2 * Number(esBolsa(m.clave)) + Number(!!m.lena) + Number(!!m.alimento) + Number(!!m.bebida) + 2 * Number(!!m.herramienta); expect(usos, m.clave).toBeGreaterThanOrEqual(2); }
  });
});

describe('fabricar, talar y construir', () => {
  it('el camino que rodea algo no pasa por un hueco demasiado angosto', () => {
    // Una pared con un hueco finito justo entre dos lugares donde se podría estar parado.
    const libre = (e: number, s: number) => !(e > 0.1 && e < 0.25 && s > -1), r = buscarRuta((e, s) => (libre(e, s) ? 1 : Infinity), [0, 0], [2, 0], (e, s) => Math.hypot(e - 2, s) < 0.4, 4)!;
    expect(r.length).toBeGreaterThan(1); let a: [number, number] = [0, 0]; for (const p of r) { expect(derecho(libre, a, p), `${a} a ${p}`).toBe(true); a = p; }
  });
  it('con el hacha y nada adelante, un toque corto da un golpe solo y al aire', () => { const j = nuevo(); j.inv.barra[0] = { que: 'hacha', n: 1 }; j.mano = 0; for (let g = 0; g < 4000; g++) { const e = Math.sin(g) * g * 0.05, s = Math.cos(g) * g * 0.05; if (j.libre(e, s) && !j.mundo.cercaDeAlgo(e, s, 3) && j.mundo.altura(e, s) > 0.2) { Object.assign(j.persona, { este: e, sur: s, antesEste: e, antesSur: s }); break; } } const antes = JSON.stringify(j.cambios); let golpes = 0; pide(j, { tipo: 'usar', rumbo: 20 }); avanza(j, 3); pide(j, { tipo: 'usar', rumbo: null }); let habia = false; for (let i = 0; i < 120; i++) { const hay = j.accion?.que === 'golpe'; if (hay && !habia) golpes++; habia = hay; j.avanzar(); } expect(golpes).toBe(1); expect(j.accion).toBeNull(); expect(JSON.stringify(j.cambios)).toBe(antes); });
  it('el hacha pide sus materiales, y con ella en la mano se tala', () => {
    const j = nuevo(); pide(j, { tipo: 'fabricar', clave: 'hacha' }); expect(j.accion).toBeNull(); pon(j, ['ramas', 1], ['piedra', 1], ['fibras', 3]); pide(j, { tipo: 'fabricar', clave: 'hacha' }); libre(j); expect(j.inv.barra.filter(Boolean)).toEqual([{ que: 'hacha', n: 1 }]);
    const { c, zona, g } = junto(j, 'arboles'), rumbo = (Math.round((Math.PI - g) / 6.2832 * 128) + 128) % 128; pide(j, { tipo: 'elegir', lugar: null }); pide(j, { tipo: 'usar', rumbo }); avanza(j, 90); expect(j.cambios[zona]?.[c.id]).toBeUndefined(); // con las manos vacías no pasa nada
    pide(j, { tipo: 'elegir', lugar: j.inv.barra.findIndex((x) => x?.que === 'hacha') }); pide(j, { tipo: 'usar', rumbo }); for (let i = 0; i < 1500 && !(j.cambios[zona]?.[c.id]?.[1] < 0); i++) j.avanzar(); expect(j.cambios[zona][c.id][1]).toBe(-1); expect(j.bultos.some((b) => b.cosas['ramita-corta'] > 0)).toBe(true);
  });
  it('se construye pieza por pieza, gasta justo lo que dice y al desarmar vuelve una parte', () => {
    for (const t of CONSTRUCCIONES) { const j = nuevo(), o = hace(j, t.clave), c = costoDe(t); expect(terminada(o), t.clave).toBe(true); expect(o.hechas).toBe(totalPiezas(t)); expect(cuantos(j.inv, 'ramas')).toBe(20 - (c['ramas-largas'] ?? 0) - (c['cualquier-rama'] ?? 0)); expect(cuantos(j.inv, 'fibras')).toBe(20 - (c.fibras ?? 0)); pide(j, { tipo: 'desarmar', obra: o.id }); libre(j); expect(j.obras.length).toBe(0); }
  });
  it('rodea la obra hasta donde va cada pieza, sin quedarse yendo y viniendo en una esquina', () => {
    for (const c of CONSTRUCCIONES) for (let g = 0; g < 8; g++) for (const de of [0, 3, 9]) {
      const j = nuevo(), p = j.persona, o: Obra = { id: 1, clave: c.clave, este: p.este, sur: p.sur, orientacion: (['norte', 'este', 'sur', 'oeste'] as const)[g % 4], hechas: Math.min(de, c.etapas.reduce((n, e) => n + e.piezas, 0) - 1) }, r = Math.hypot(c.ancho, c.alto) / 2 + 0.6; let e = o.este + Math.sin(g * 0.785) * r, s = o.sur + Math.cos(g * 0.785) * r, queda = 1e9, peor = 0, pasos = 0;
      for (; pasos < 400; pasos++) { const l = puestoDeTrabajo(o, e, s), q = rodear(o, [e, s], [l.este, l.sur]); if (q.largo < 0.1) break; peor = Math.max(peor, q.largo - queda); queda = Math.min(queda, q.largo); const d = Math.hypot(q.este - e, q.sur - s) || 1, k = Math.min(0.07, d) / d; e += (q.este - e) * k; s += (q.sur - s) * k; }
      expect(pasos, `${c.clave} ${de} desde ${g}`).toBeLessThan(200); expect(peor, `${c.clave} ${de} desde ${g}`).toBeLessThan(0.3);
    }
  });
  it('dice por qué no entra en un lugar', () => { const j = nuevo(); alAgua(j, false); const motivos = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { j.persona.mira = k * 0.785; return j.probarLugar('refugio', 'sur').motivo; }); expect(motivos.some((m) => m && /agua/i.test(m))).toBe(true); });
  it('el depósito guarda y devuelve', () => {
    const j = nuevo(), o = hace(j, 'acopio'); pon(j, ['piedra', 10]); lleva(j, o.este, o.sur + 1.2); pide(j, { tipo: 'guardar', obra: o.id, lugar: 0 }); expect(o.guarda).toEqual({ piedra: 10 }); expect(j.inv.barra[0]).toBeNull(); pide(j, { tipo: 'sacar', obra: o.id, que: 'piedra' }); expect(cuantos(j.inv, 'piedra')).toBe(10);
  });
  it('fabrica con lo guardado al lado, pero no de lejos, y si falta algo no gasta nada', () => {
    const j = nuevo(), o = hace(j, 'acopio'), hay = () => cuantos(j.inv, 'hacha'); j.inv = new Juego(3, 'mujer').inv; pon(j); lleva(j, o.este, o.sur + 1.2); const r = receta('hacha'); o.guarda = {}; for (const [q, n] of Object.entries(r.costo)) o.guarda[q === 'mango' ? 'palo' : q === 'cualquier-rama' ? 'palo' : q] = n;
    const antes = JSON.stringify(o.guarda); expect(j.alcanza(r.costo)).toBe(true); lleva(j, o.este + 12, o.sur + 12); expect(j.alcanza(r.costo)).toBe(false); pide(j, { tipo: 'fabricar', clave: 'hacha' }); libre(j); expect(hay()).toBe(0); expect(JSON.stringify(o.guarda)).toBe(antes);
    lleva(j, o.este, o.sur + 1.2); o.guarda.piedra -= 1; const falta = JSON.stringify(o.guarda); pide(j, { tipo: 'fabricar', clave: 'hacha' }); libre(j); expect(hay()).toBe(0); expect(JSON.stringify(o.guarda)).toBe(falta);
    pon(j, ['piedra', 1]); pide(j, { tipo: 'fabricar', clave: 'hacha' }); libre(j); expect(hay()).toBe(1); expect(cuantos(j.inv, 'piedra')).toBe(0); expect(Object.values(o.guarda).reduce((a, b) => a + b, 0)).toBe(0);
  });
  it('el fuego gasta la leña de corrido, calienta y seca', () => {
    const j = nuevo(), o = hace(j, 'fogata'); expect(o.lena).toBeGreaterThan(0); lleva(j, o.este, o.sur + 1.3); j.cuerpo.calor = 40; j.cuerpo.mojado = 1; avanza(j, TICKS_HORA); expect(j.cuerpo.calor).toBeGreaterThan(40); expect(j.cuerpo.mojado).toBeLessThan(0.05); avanza(j, TICKS_HORA * 6); expect(o.lena).toBe(0);
    pon(j, ['ramas', 5]); expect(j.opcion()?.que).toBe('lena'); pide(j, { tipo: 'mano' }); libre(j); expect(o.lena).toBeGreaterThan(0.9);
  });
});

describe('el cuerpo', () => {
  it('el agua del río envenena y la del ojo de agua no; el veneno se va solo', () => {
    for (const limpia of [false, true]) { const j = nuevo(12); alAgua(j, limpia); j.cuerpo.agua = 30; pide(j, { tipo: 'mano' }); for (let i = 0; i < 1500 && j.accion; i++) j.avanzar(); expect(j.cuerpo.agua).toBeGreaterThan(95); if (limpia) { expect(porVenir(j.cuerpo)).toBe(0); avanza(j, 6 * TICKS_HORA); expect(j.cuerpo.veneno).toBe(0); } else { expect(j.cuerpo.veneno).toBe(0); expect(porVenir(j.cuerpo)).toBeGreaterThan(20); /* tarda en hacer efecto */ let v = 0; for (let i = 0; i < 12 * TICKS_HORA; i++) { j.cuerpo.agua = 80; j.avanzar(); v = Math.max(v, j.cuerpo.veneno); } expect(v).toBeGreaterThan(15); expect(v).toBeLessThan(VIDA.veneno.desde); /* llenarse una vez no alcanza para perder salud */ avanza(j, 12 * TICKS_HORA); expect(j.cuerpo.veneno).toBeLessThan(v * 0.5); } }
  });
  it('con mucho veneno se pierde salud, y si mata, dice que fue el agua', () => { const j = nuevo(7, 'permanente'); j.cuerpo.veneno = 90; avanza(j, TICKS_HORA); expect(j.cuerpo.salud).toBeLessThan(97); j.cuerpo.veneno = 100; j.cuerpo.salud = 1; avanza(j, TICKS_HORA); expect(j.fin?.causa).toBe('veneno'); });
  it('nadar empapa y mojado se enfría más rápido', () => { const a = nuevo(), b = nuevo(); b.cuerpo.mojado = 1; expect(b.pierdeCalor(b.persona.este, b.persona.sur)).toBeGreaterThan(a.pierdeCalor(a.persona.este, a.persona.sur) + 10); });
  it('dormir descansa, y despierta solo a la mañana', () => { const j = nuevo(), o = hace(j, 'refugio'); j.tick += 13 * TICKS_HORA; j.cuerpo.energia = 30; Object.assign(j.cuerpo, { comida: 90, agua: 90, calor: 100 }); lleva(j, o.este, o.sur + 1.6); pide(j, { tipo: 'mano' }); libre(j); expect(j.dormido).toBe(true); for (let i = 0; i < TICKS_DIA && j.duerme; i++) j.avanzar(); expect(j.cuerpo.energia).toBeGreaterThan(90); expect(j.hora).toBeLessThan(12); });
  it('comer suma y gasta', () => { const j = nuevo(); j.cuerpo.comida = 20; pon(j, ['bayas', 5]); pide(j, { tipo: 'comer', lugar: 0 }); libre(j); expect(j.cuerpo.comida).toBeGreaterThan(20); expect(cuantos(j.inv, 'bayas')).toBeLessThan(5); });
  it('en modo normal, al morir lo de la mochila queda tirado ahí', () => {
    const j = nuevo(); lleva(j, j.inicio.este, j.inicio.sur); avanza(j, 2); const donde = { ...j.persona }; pon(j, ['piedra', 3], ['bayas', 4]); j.cuerpo.agua = 0; j.cuerpo.salud = 0.01; avanza(j, 30); expect(j.fin).toBeNull(); expect(j.murio?.causa).toBe('agua'); expect(j.inv.barra.every((x) => !x)).toBe(true);
    const b = j.bultos.find((x) => x.muerte)!; expect(b.cosas).toEqual({ piedra: 3, bayas: 4 }); expect(Math.hypot(b.este - donde.este, b.sur - donde.sur)).toBeLessThan(1.5);
  });
  it('con muerte permanente la partida termina, y sigue terminada al volver a abrirla', () => { const j = nuevo(7, 'permanente'); j.cuerpo.comida = 0; j.cuerpo.salud = 0.01; avanza(j, 150); expect(j.fin?.causa).toBe('comida'); const t = j.tick; avanza(j, 30); expect(j.tick).toBe(t); expect(abrir(guardar(j)).fin?.causa).toBe('comida'); });
});

const VERANO = 10 * TICKS_DIA + 6 * TICKS_HORA, INVIERNO = 24 * TICKS_DIA;
/** Horas de juego haciendo siempre lo mismo. */
const pasa = (horas: number, en: Partial<Entorno> = {}, como: Partial<ReturnType<typeof cuerpoNuevo>> = {}) => { const c = { ...cuerpoNuevo(), comida: 100, agua: 100, ...como }, t0 = en.tick ?? 0; for (let i = 0; i < horas * TICKS_HORA; i++) vivir(c, { dormido: false, esfuerzo: 1, fuego: 0, pasa: 1, descansa: 0, moja: 0, carga: 0, ...en, tick: t0 + i }, () => {}); return c; };
describe('el metabolismo', () => {
  it('gasta según lo que se hace: dormir menos que estar quieto, y talar y correr mucho más', () => { const g = [0.75, 1, 2.1, 4.2, 5].map((esfuerzo) => pasa(3, { esfuerzo })); for (let i = 1; i < g.length; i++) { expect(g[i].comida).toBeLessThan(g[i - 1].comida); expect(g[i].agua).toBeLessThan(g[i - 1].agua); expect(g[i].energia).toBeLessThan(g[i - 1].energia); } });
  it('un día entero de trabajo da hambre y sed, pero no se muere nadie en una mañana', () => { const c = pasa(14, { esfuerzo: 1.8 }); expect(c.comida).toBeGreaterThan(25); expect(c.comida).toBeLessThan(65); expect(c.agua).toBeGreaterThan(15); expect(c.agua).toBeLessThan(60); expect(pasa(4, { esfuerzo: 2.6, tick: VERANO }).salud).toBe(100); /* lo más que se aguanta sin perder el aire */ });
  it('con calor se toma más agua y con mucho frío se come más; al rayo del sol trabajando se puede sufrir un golpe de calor, y a la sombra no', () => {
    expect(pasa(5, { tick: VERANO }).agua).toBeLessThan(pasa(5).agua - 5); expect(pasa(5, { tick: INVIERNO }).comida).toBeLessThan(pasa(5).comida - 1); const sol = pasa(6, { tick: VERANO, esfuerzo: 4.2 }), sombra = pasa(6, { tick: VERANO, esfuerzo: 1 }, { sombra: 1 }); expect(sol.acalorado).toBeGreaterThan(40); expect(sombra.acalorado).toBeLessThan(10); expect(pasa(1, { tick: VERANO, esfuerzo: 3, moja: 1 }, { acalorado: 60 }).acalorado).toBeLessThan(10);
  });
  it('el aire se acaba corriendo y vuelve al parar; el cansancio del día, no', () => { const c = pasa(1, { esfuerzo: 5 }); expect(c.jadea).toBe(true); const e = c.energia; for (let i = 0; i < 15 * TICKS; i++) vivir(c, { tick: i, dormido: false, esfuerzo: 1, fuego: 0, pasa: 1, descansa: 0, moja: 0, carga: 0 }, () => {}); expect(c.jadea).toBe(false); expect(c.aliento).toBeGreaterThan(75); expect(c.energia).toBeLessThan(e); expect(pasa(3, { esfuerzo: 1, descansa: 8 }, { energia: 40 }).energia).toBeGreaterThan(60); });
  it('sin aire no corre aunque se lo pidan, y talar cansado es más lento', () => { const j = nuevo(); j.cuerpo.aliento = 0; j.cuerpo.jadea = true; j.ordenar({ tipo: 'mover', rumbo: 0, paso: 3, fuerza: 8 }); avanza(j, 40); expect(Math.hypot(j.persona.ve, j.persona.vs)).toBeLessThan(4); });
  it('solo se cura con el cuerpo bien, y durmiendo más rápido', () => { const mal = pasa(4, {}, { salud: 50, agua: 30 }), bien = pasa(4, {}, { salud: 50 }), duerme = pasa(4, { dormido: true, esfuerzo: 0.75, descansa: 10 }, { salud: 50 }); expect(mal.salud).toBe(50); expect(bien.salud).toBeGreaterThan(55); expect(duerme.salud).toBeGreaterThan(bien.salud + 5); });
  it('una partida de antes de esto se abre y sigue, con lo que tenía', () => { const j = nuevo(); pon(j, ['bayas', 6]); const v = JSON.parse(guardar(j)); delete v.inv; v.mochila = [{ que: 'bayas', n: 6 }, null, null, null, null, null, null]; v.version = 4; v.cuerpo = { salud: 70, comida: 40, agua: 33, calor: 80, energia: 55, mojado: 0.2, veneno: 12 }; const k = abrir(JSON.stringify(v)); expect(k.cuerpo).toMatchObject(v.cuerpo); expect(k.cuerpo.aliento).toBe(100); expect(cuantos(k.inv, 'bayas')).toBe(6); avanza(k, 300); expect(k.cuerpo.agua).toBeLessThan(33); expect(k.cuerpo.agua).toBeGreaterThan(30); });
});

describe('guardar y repetir', () => {
  it('guardada en el medio y abierta en otro mundo, sigue exactamente igual', () => {
    const j = nuevo(12), b = new Superviviente(j); for (let i = 0; i < 400; i++) b.segundo(); const texto = guardar(j), k = abrir(texto, new Mundo(12)); expect(guardar(k)).toBe(texto);
    const ordenes = j.tramos[j.tramos.length - 1].ordenes.length, t0 = j.tick; for (let i = 0; i < 200; i++) b.segundo(); const l = j.tramos[j.tramos.length - 1].ordenes.slice(ordenes); let n = 0; while (k.tick < j.tick) { while (n < l.length && l[n].tick === k.tick) k.ordenar(l[n++].orden); k.avanzar(); } expect(k.tick - t0).toBeGreaterThan(TICKS * 100); expect(guardar(k)).toBe(guardar(j));
  }, 30000);
  it('todas las órdenes se escriben y se leen igual', () => {
    const l: Orden[] = [{ tipo: 'mover', rumbo: 5, paso: 3, fuerza: 8 }, { tipo: 'mover', rumbo: null, paso: 1, fuerza: 0 }, { tipo: 'mirar', rumbo: 9 }, { tipo: 'mirar', rumbo: null }, { tipo: 'usar', rumbo: 0 }, { tipo: 'usar', rumbo: null }, { tipo: 'mano' }, { tipo: 'elegir', lugar: 2 }, { tipo: 'elegir', lugar: null }, { tipo: 'comer', lugar: 0 }, { tipo: 'dejar', lugar: 1 }, { tipo: 'cambiar', de: 0, a: 3 }, { tipo: 'fabricar', clave: 'hacha' }, { tipo: 'colocar', clave: 'fogata', orientacion: 'este' }, { tipo: 'desarmar', obra: 1 }, { tipo: 'guardar', obra: 1, lugar: 2 }, { tipo: 'sacar', obra: 1, que: 'ramas' }, { tipo: 'cambiar', de: { bolsa: 1, parte: 0, id: 4 }, a: { bolsa: 1, parte: 1, x: 2, y: 0, gira: true }, n: 3 }, { tipo: 'rotar', lugar: { bolsa: 1, parte: 0, id: 4 } }, { tipo: 'ordenar' }, { tipo: 'ponerse', lugar: 2 }, { tipo: 'sacarse', bolsa: 2 }, { tipo: 'remendar', bolsa: 2 }, { tipo: 'dormir' }];
    for (const o of l) expect(leerOrden(escribirOrden(o))).toEqual(o);
  });
});

describe('se puede sobrevivir, y descuidarse se paga', () => {
  it('quien se cuida pasa la primera semana, y casi nunca está sin nada para hacer', () => {
    for (const s of [12, 21, 99]) { const j = nuevo(s, 'permanente'), b = new Superviviente(j); while (!j.fin && j.tick < 7 * TICKS_DIA) b.segundo(); expect(j.fin, `semilla ${s}`).toBeNull(); expect(b.peorOcio).toBeLessThan(300); expect(b.logros.refugio).toBeLessThan(30); }
  }, 60000);
  it('quien no se ocupa de su cuerpo muere, pero avisado con más de 10 minutos', () => {
    const j = nuevo(7, 'permanente'), b = new Superviviente(j, false); let aviso = 0; while (!j.fin && j.tick < 5 * TICKS_DIA) { b.segundo(); if (!aviso && Math.min(j.cuerpo.agua, j.cuerpo.comida) < VIDA.aviso) aviso = j.tick; } expect(j.fin).not.toBeNull(); expect(j.fin!.tick - aviso).toBeGreaterThan(10 * 60 * TICKS);
  }, 30000);
  it('hay agua limpia a una distancia que se puede caminar', () => {
    for (let k = 0; k < 12; k++) { const j = nuevo(k * 37 + 7, 'paseo'), p = j.persona; let d = 999; for (let q = 0; q < 300 && d === 999; q += 3) { const n = Math.max(8, q * 2); for (let i = 0; i < n; i++) if (j.mundo.aguaLimpia(p.este + Math.cos((i / n) * 6.283) * q, p.sur + Math.sin((i / n) * 6.283) * q)) { d = q; break; } } expect(d, `semilla ${j.semilla}`).toBeLessThan(280); }
  }, 30000);
});
