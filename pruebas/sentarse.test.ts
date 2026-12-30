import { describe, expect, it } from 'vitest';
import { hastaElBorde } from '../src/sim/bordes';
import { VIDA } from '../src/sim/cosas';
import { FUERZAS, type Gesto, Juego, type Orden, type Tocado } from '../src/sim/juego';
import { claveDe, Mundo } from '../src/sim/mundo';
import { abrir, guardar } from '../src/sim/partida';
import { TICKS, TICKS_HORA } from '../src/sim/reloj';

const mundo = new Mundo(7), nuevo = (modo: 'paseo' | 'normal' = 'paseo') => new Juego(7, 'mujer', mundo, modo);
const pasa = (j: Juego, segundos: number) => { for (let i = 0; i < segundos * TICKS; i++) j.avanzar(); }, mover = (j: Juego, rumbo: number | null) => j.ordenar({ tipo: 'mover', rumbo, paso: 1, fuerza: FUERZAS });
const hacer = (que: string, a: Tocado): Orden => ({ tipo: 'hacer', que, a }) as Orden, gesto = (cual: Gesto): Orden => ({ tipo: 'gesto', cual }), ofrece = (j: Juego) => j.gestos().map((g) => g.clave);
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
    const j = nuevo(), p = j.persona, antes = { ...p }; j.ordenar(gesto('sentarse')); pasa(j, 3); expect(p.sentado?.de).toBe('suelo'); expect(Math.hypot(p.este - antes.este, p.sur - antes.sur)).toBeLessThan(0.02); expect(j.accion).toBeNull();
    pasa(j, 20); expect(p.sentado).toBeTruthy(); mover(j, 10); j.avanzar(); expect(j.accion?.que).toBe('pararse'); pasa(j, 3); expect(p.sentado).toBeUndefined(); expect(Math.hypot(p.este - antes.este, p.sur - antes.sur)).toBeGreaterThan(1);
  });
  for (const de of ['caidos', 'tocones', 'piedras'] as const) it(`en ${de}: llega, queda de espaldas al asiento y no pisa nada`, () => {
    const j = nuevo(); let n = 0; for (const a of asientos(j, de, de === 'caidos' ? 0.7 : 0)) {
      const p = j.persona; j.ordenar(hacer('sentarse', a)); for (let i = 0; i < 9 * TICKS && !p.sentado; i++) { j.avanzar(); expect(Math.hypot(p.este - p.antesEste, p.sur - p.antesSur)).toBeLessThan(0.12); }
      const y = p.sentado; expect(y, JSON.stringify(a)).toBeTruthy(); expect(y!.id).toBe(a.id); if (de !== 'piedras') expect(j.libre(p.este, p.sur)).toBe(true); else { const c = mundo.zona(...(a.zona!.split(',').map(Number) as [number, number])).piedras.find((x) => x.id === a.id)!; expect(Math.hypot(p.este - c.este, p.sur - c.sur)).toBeGreaterThan(hastaElBorde(c, p.este, p.sur) + 0.08); } expect(Math.abs(Math.atan2(Math.sin(p.mira - y!.mira), Math.cos(p.mira - y!.mira)))).toBeLessThan(0.25); expect(y!.alto - mundo.altura(p.este, p.sur)).toBeGreaterThan(0.15);
      j.ordenar(hacer('pararse', a)); pasa(j, 2); expect(p.sentado).toBeUndefined(); if (++n >= 12) break;
    } expect(n).toBeGreaterThan(5);
  });
  it('junto al fuego se sienta mirándolo, y descansa más', () => {
    const j = nuevo('normal'), p = j.persona; fogata(j, p.este + 3, p.sur); const a: Tocado = { de: 'obras', id: 50, este: p.este + 3, sur: p.sur }; expect(j.posibles(a).map((x) => x.que)).toContain('sentarse'); j.ordenar(hacer('sentarse', a)); pasa(j, 8); expect(p.sentado).toBeTruthy();
    const x = a.este - p.este, z = a.sur - p.sur, d = Math.hypot(x, z); expect(d).toBeLessThan(1.6); expect((x * Math.sin(p.mira) + z * Math.cos(p.mira)) / d).toBeGreaterThan(0.6); expect(j.alFuego(p.este, p.sur)).toBeGreaterThan(0.7);
  });
  it('recupera el aire y el cansancio mejor que parado', () => {
    const prueba = (sienta: boolean) => { const j = nuevo('normal'); if (sienta) { j.ordenar(gesto('sentarse')); pasa(j, 2); } j.cuerpo.energia = 50; j.cuerpo.aliento = 10; pasa(j, 3); const aire = j.cuerpo.aliento; for (let i = 0; i < TICKS_HORA; i++) j.avanzar(); return { aire, energia: j.cuerpo.energia }; };
    const si = prueba(true), no = prueba(false); expect(si.aire).toBeGreaterThan(no.aire * 1.25); expect(si.energia).toBeGreaterThan(50); expect(no.energia).toBeLessThan(50); expect(si.energia - 50).toBeLessThan(VIDA.energia.enElSuelo);
  });
  it('lo que se pide sentado lo hace después de pararse, y comer lo hace sentado', () => {
    const j = nuevo('normal'); j.cuerpo.comida = 40; j.cuerpo.energia = 20; j.inv.barra[0] = { que: 'bayas', n: 5 }; j.ordenar(gesto('sentarse')); pasa(j, 3); j.ordenar({ tipo: 'comer', lugar: 0 }); pasa(j, 1.5); expect(j.cuerpo.comida).toBeGreaterThan(40); expect(j.persona.sentado).toBeTruthy();
    j.ordenar({ tipo: 'dormir' }); expect(j.accion?.que).toBe('acostarse'); /* desde el piso se acuesta sin pararse */ pasa(j, 5); expect(j.persona.sentado).toBeUndefined(); expect(j.dormido).toBe(true);
  });
  it('si se arrepiente a mitad de camino, vuelve a pararse desde ahí', () => {
    const j = nuevo(); j.ordenar(gesto('sentarse')); pasa(j, 0.7); const a = j.accion!, va = 1 - a.falta / a.total; expect(a.que).toBe('sentarse'); mover(j, 0); j.avanzar(); j.avanzar(); expect(j.accion!.que).toBe('pararse'); expect(Math.abs(j.accion!.falta / j.accion!.total - va)).toBeLessThan(0.12); pasa(j, 2); expect(j.accion).toBeNull(); expect(j.persona.sentado).toBeUndefined();
  });
  it('se guarda y se abre sentado', () => { const j = nuevo('normal'); j.ordenar(gesto('sentarse')); pasa(j, 1); const k = abrir(guardar(j), mundo); for (let i = 0; i < 90; i++) { j.avanzar(); k.avanzar(); } expect(k.persona.sentado).toBeTruthy(); expect(guardar(k)).toBe(guardar(j)); });
  it('el gesto dice en qué se sienta: el tronco, la piedra o el tocón que tiene al lado, y si no hay nada, el suelo', () => {
    const cuenta: Record<string, number> = {}; for (const de of ['caidos', 'piedras', 'tocones'] as const) for (let zy = -3; zy < 3; zy++) for (let zx = -3; zx < 3; zx++) for (const c of mundo.zona(zx, zy)[de]) {
      if ((cuenta[de] ?? 0) > 12) continue; const j = nuevo(), p = j.persona, d = de === 'caidos' ? 0.8 : c.radio + 0.7, g = c.giro, e = c.este + Math.sin(g) * d, s = c.sur + Math.cos(g) * d; if (!j.libre(e, s) || mundo.altura(e, s) < 0.2) continue; Object.assign(p, { este: e, sur: s, antesEste: e, antesSur: s });
      const q = j.gestos().find((x) => x.clave === 'sentarse')!; if (!q.en) continue; j.ordenar(gesto('sentarse')); pasa(j, 7); expect(p.sentado?.de, `${zx},${zy} ${de} ${c.id}`).toBe(q.en); cuenta[q.en] = (cuenta[q.en] ?? 0) + 1;
    } expect(cuenta.caidos).toBeGreaterThan(4); expect(cuenta.piedras).toBeGreaterThan(4); if (process.env.VER) console.log(cuenta);
    const j = nuevo(); let suelo = 0; for (let g = 1; g < 90; g++) { const e = Math.sin(g * 2.4) * g * 0.35, s = Math.cos(g * 2.4) * g * 0.35; if (!j.libre(e, s) || mundo.altura(e, s) < 0.1) continue; Object.assign(j.persona, { este: e, sur: s, antesEste: e, antesSur: s }); const q = j.gestos().find((x) => x.clave === 'sentarse')!; if (q.en || q.porque) continue; suelo++; j.ordenar(gesto('sentarse')); pasa(j, 4); expect(j.persona.sentado?.de).toBe('suelo'); j.ordenar(gesto('pararse')); pasa(j, 2); } expect(suelo).toBeGreaterThan(20);
  });
  it('en el agua no', () => { const j = nuevo(); let n = 0; for (let g = 0; g < 4000 && n < 40; g++) { const e = Math.sin(g) * g * 0.05, s = Math.cos(g) * g * 0.05, h = mundo.altura(e, s); if (h > -0.05 || h < -0.7) continue; n++; poner(j, e, s); expect(j.gestos().every((x) => x.porque === 'en el agua')).toBe(true); j.ordenar(gesto(n % 2 ? 'sentarse' : 'acostarse')); expect(j.accion).toBeNull(); } expect(n).toBeGreaterThan(5); });
});

describe('acostarse en el suelo', () => {
  /** Lugares al azar en tierra, bien y mal puestos. */
  const lugares = function* (j: Juego, cuantos: number) { let n = 0; for (let g = 1; n < cuantos; g++) { const e = Math.sin(g * 2.4) * g * 0.35, s = Math.cos(g * 2.4) * g * 0.35; if (!j.libre(e, s) || mundo.altura(e, s) < 0.1) continue; poner(j, e, s); j.persona.mira = j.persona.antesMira = g; n++; yield g; } };
  it('se acuesta despierto: el tiempo no corre, no cuenta como noche, y recién ahí ofrece dormir', () => {
    const j = nuevo('normal'); j.cuerpo.energia = 50; expect(ofrece(j)).toEqual(['sentarse', 'acostarse']); j.ordenar(gesto('acostarse')); pasa(j, 7); expect(j.echado).toBe(true); expect(j.dormido).toBe(false); expect(j.accion).toBeNull(); expect(j.cuenta.suenos ?? 0).toBe(0); expect(ofrece(j)).toEqual(['dormir', 'sentarse', 'pararse']);
    j.ordenar(gesto('dormir')); expect(j.dormido).toBe(true); expect(j.cuenta.suenos).toBe(1); expect(ofrece(j)).toEqual([]); pasa(j, 5); expect(j.dormido).toBe(true); j.ordenar({ tipo: 'mano' }); pasa(j, 3); expect(j.duerme).toBeNull(); expect(ofrece(j)).toEqual(['sentarse', 'acostarse']);
  });
  it('sentado en el piso se acuesta a dormir sin pararse', () => { const j = nuevo('normal'); j.cuerpo.energia = 30; j.ordenar(gesto('sentarse')); pasa(j, 4); expect(j.persona.sentado).toBeTruthy(); const vio = new Set<string>(); j.ordenar({ tipo: 'dormir' } as unknown as Orden); for (let i = 0; i < 30 * 8; i++) { j.avanzar(); if (j.accion) vio.add(j.accion.que); } expect(j.dormido).toBe(true); expect(vio.has('pararse')).toBe(false); });
  it('descansado y de día no se duerme, y lo dice', () => { const j = nuevo('normal'); j.tick = Math.round(TICKS_HORA * 4); j.cuerpo.energia = 100; j.ordenar(gesto('acostarse')); pasa(j, 5); j.cuerpo.energia = 100; const g = j.gestos().find((x) => x.clave === 'dormir')!; expect(g.porque).toBe('sin sueño'); j.ordenar(gesto('dormir')); expect(j.dormido).toBe(false); expect(j.echado).toBe(true); });
  it('se levanta con el joystick, saltando, tocando algo o con el gesto', () => {
    for (const o of [{ tipo: 'mover', rumbo: 10, paso: 1, fuerza: FUERZAS }, { tipo: 'saltar' }, gesto('pararse'), { tipo: 'mano' }] as Orden[]) { const j = nuevo(); j.ordenar(gesto('acostarse')); pasa(j, 7); expect(j.echado).toBe(true); j.ordenar(o); expect(j.accion?.que).toBe('levantarse'); pasa(j, VIDA.acostarse.levanta + 0.1); expect(j.duerme).toBeNull(); }
    const j = nuevo(); let n = 0; for (const a of asientos(j, 'tocones')) { j.ordenar(gesto('acostarse')); pasa(j, 7); if (!j.echado) continue; j.ordenar(hacer('sentarse', a)); expect(j.accion?.que).toBe('levantarse'); pasa(j, 12); expect(j.persona.sentado?.de).toBe('tocones'); expect(j.duerme).toBeNull(); j.ordenar(gesto('pararse')); pasa(j, 2); if (++n > 3) break; } expect(n).toBeGreaterThan(2);
  });
  it('de sentado pasa a acostado y de acostado a sentado sin pararse, y la cadera casi no se mueve', () => {
    const j = nuevo(), p = j.persona, cadera = () => [p.este - Math.sin(p.mira) * p.sentado!.atras, p.sur - Math.cos(p.mira) * p.sentado!.atras]; let n = 0, si = 0, todas = 0;
    for (const _ of lugares(j, 60)) { j.ordenar(gesto('sentarse')); pasa(j, 4); if (!p.sentado) continue; if (p.sentado.de !== 'suelo') { j.ordenar(gesto('pararse')); pasa(j, 3); continue; } /* tenía un asiento al lado */ todas++; const a = cadera(); j.ordenar(gesto('acostarse')); if (!j.accion!.pasa) { pasa(j, 11); j.ordenar(gesto('pararse')); pasa(j, 3); continue; } si++; pasa(j, 3); expect(j.echado).toBe(true); expect(p.sentado).toBeUndefined(); expect(Math.hypot(p.este - a[0], p.sur - a[1])).toBeLessThan(0.1); j.ordenar(gesto('sentarse')); if (j.accion!.pasa) { n++; pasa(j, 3); expect(p.sentado).toBeTruthy(); expect(j.duerme).toBeNull(); const b = cadera(); expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeLessThan(0.1); } else pasa(j, 6); j.ordenar(gesto('pararse')); pasa(j, 3); expect(p.sentado).toBeUndefined(); }
    expect(n).toBeGreaterThan(15); expect(si / todas).toBeGreaterThan(0.9);
  });
  it('queda en un lugar donde entra entero, y si no entra lo dice', () => {
    const j = nuevo(), p = j.persona; let si = 0, no = 0; for (const _ of lugares(j, 250)) { const g = j.gestos().find((x) => x.clave === 'acostarse')!; j.ordenar(gesto('acostarse')); if (g.porque) { no++; expect(g.porque).toBe('sin lugar'); expect(j.accion).toBeNull(); continue; } si++; pasa(j, 7); expect(j.echado).toBe(true); expect(Math.abs(Math.atan2(Math.sin(p.mira - j.duerme!.mira!), Math.cos(p.mira - j.duerme!.mira!)))).toBeLessThan(0.1); for (const d of VIDA.acostarse.cuerpo) expect(mundo.cercaDeAlgo(p.este + Math.sin(p.mira) * d, p.sur + Math.cos(p.mira) * d, 0.1)).toBe(false); j.duerme = null; } expect(si).toBeGreaterThan(150); expect(no).toBeLessThan(60);
  });
  it('acostado descansa más que sentado y menos que durmiendo', () => { const prueba = (l: Gesto[]) => { const j = nuevo('normal'); for (const g of l) { j.ordenar(gesto(g)); pasa(j, 4); } j.cuerpo.energia = 50; for (let i = 0; i < TICKS_HORA; i++) j.avanzar(); return j.cuerpo.energia; }, s = prueba(['sentarse']), a = prueba(['acostarse']); expect(a).toBeGreaterThan(s + 1); expect(a - 50).toBeLessThan(VIDA.energia.enElSuelo); });
  it('si se arrepiente a mitad de camino vuelve desde ahí, y no queda acostado', () => { const j = nuevo(); j.ordenar(gesto('acostarse')); while (j.accion!.que !== 'acostarse' || j.accion!.falta > j.accion!.total * 0.5) j.avanzar(); mover(j, 0); j.avanzar(); expect(j.accion!.que).toBe('levantarse'); expect(j.accion!.falta / j.accion!.total).toBeGreaterThan(0.6); expect(j.accion!.falta / j.accion!.total).toBeLessThan(0.8); pasa(j, 2); expect(j.duerme).toBeNull(); });
  it('se guarda y se abre acostado', () => { const j = nuevo('normal'); j.ordenar(gesto('acostarse')); pasa(j, 1); const k = abrir(guardar(j), mundo); for (let i = 0; i < 210; i++) { j.avanzar(); k.avanzar(); } expect(k.echado).toBe(true); expect(guardar(k)).toBe(guardar(j)); });
  it('en las pruebas de moverse también duerme, y se despierta de día', () => { const j = nuevo(); j.tick = Math.round(TICKS_HORA * 22); let n = 0; while (j.gestos().length && !j.echado && n++ < 9) { j.ordenar(gesto('acostarse')); pasa(j, 7); } j.ordenar(gesto('dormir')); expect(j.dormido).toBe(true); for (let i = 0; i < TICKS_HORA * 14 && j.duerme; i++) j.avanzar(); expect(j.duerme).toBeNull(); expect(j.hora).toBeLessThan(12); });
  it('sobre una piedra o en el aire no', () => { const j = nuevo(); j.ordenar({ tipo: 'saltar' }); expect(j.gestos()).toEqual([]); pasa(j, 2); j.persona.alto = 1; expect(j.gestos().every((g) => g.porque === 'primero bajate')).toBe(true); });
});

describe('sacudirse al salir del agua', () => {
  const salir = (hondo: number) => { const j = nuevo('normal'), p = j.persona, tierra = { ...p }; let q: [number, number] | null = null; for (let r = 1; r < 90 && !q; r += 0.3) for (let g = 0; g < 6.28; g += 0.2) { const e = p.este + Math.sin(g) * r, s = p.sur + Math.cos(g) * r, h = -mundo.altura(e, s); if (h > hondo && h < hondo + 0.25) { q = [e, s]; break; } } poner(j, ...q!); pasa(j, 3); poner(j, tierra.este, tierra.sur); return j; };
  it('nadando se le moja el pelo: se lo sacude una vez, y queda menos mojado', () => { const j = salir(1.6); j.avanzar(); expect(j.persona.chorrea).toBeTruthy(); const antes = j.cuerpo.mojado; pasa(j, 2); expect(j.persona.chorrea).toBeTruthy(); pasa(j, 2); expect(j.persona.chorrea).toBeUndefined(); expect(j.cuerpo.mojado).toBeLessThan(antes - 0.1); });
  it('con el agua a la cintura, el pelo no se moja y no se sacude', () => { const j = salir(0.8); j.avanzar(); expect(j.persona.chorrea).toBeUndefined(); });
  it('caminando también se lo escurre; corriendo no, y si pasa mucho se olvida', () => { const c = salir(1.6); for (let i = 0; i < 5; i++) { c.ordenar({ tipo: 'mover', rumbo: (i % 2) * 64, paso: 1, fuerza: FUERZAS }); pasa(c, 1); } expect(c.persona.chorrea).toBeUndefined();
    const j = salir(1.6); for (let i = 0; i < VIDA.sacudirse.vence + 1; i++) { j.cuerpo.aliento = 100; j.ordenar({ tipo: 'mover', rumbo: (i % 2) * 64, paso: 3, fuerza: FUERZAS }); pasa(j, 1); if (i < 20 && mundo.altura(j.persona.este, j.persona.sur) > 0.05) expect(j.persona.chorrea).toBeTruthy(); } expect(j.persona.chorrea).toBeUndefined(); });
});
