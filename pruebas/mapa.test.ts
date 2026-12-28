import { describe, expect, it } from 'vitest';
import datos from '../src/datos/mapa.json';
import { Aldea } from '../src/sim/aldea';
import { buscarCamino } from '../src/sim/caminos';
import { CELDA, celdaEn, crearMapa, sePuedePisar } from '../src/sim/mapa';

const resumen = (s: number) => { const { celdas, arboles, arbustos, piedras, caidos, tocones, fondo } = crearMapa(s); return JSON.stringify([Array.from(celdas), arboles, arbustos, piedras, caidos, tocones, fondo]); };

describe('mapa', () => {
  it('con la misma semilla sale siempre igual, y con otra sale distinto', () => {
    expect(resumen(7)).toBe(resumen(7));
    expect(resumen(7)).not.toBe(resumen(8));
  });
  it.each([1, 2, 3, 7, 50, 999])('semilla %i: hay río, bosque, piedra y lugar para empezar', (s) => {
    const m = crearMapa(s), cuenta = (t: number) => m.celdas.filter((c) => c === t).length;
    for (let y = 0; y < m.alto; y++) expect(m.celdas.subarray(y * m.ancho, (y + 1) * m.ancho).includes(CELDA.agua)).toBe(true);
    expect(cuenta(CELDA.arbol)).toBe(m.arboles.length);
    expect(m.arboles.length).toBeGreaterThan(150);
    expect(cuenta(CELDA.piedra)).toBeGreaterThan(25);
    const { este, sur } = datos.claro; let libres = 0, total = 0;
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { total++; if (sePuedePisar(celdaEn(m, este + x, sur + y))) libres++; }
    expect(libres / total).toBeGreaterThan(0.75);
  });
  it('el agua queda más baja que la tierra y nada crece adentro del río', () => {
    const m = crearMapa(7);
    for (let y = 0; y < m.alto; y++) for (let x = 0; x < m.ancho; x++) if (m.celdas[y * m.ancho + x] === CELDA.pasto) expect(m.altura(x + 0.5, y + 0.5)).toBeGreaterThan(0);
    for (const a of [...m.arboles, ...m.arbustos, ...m.fondo]) expect(m.orilla(a.este, a.sur)).toBeGreaterThan(2);
  });
  it('fuera del mapa no se puede pisar', () => { const m = crearMapa(7); expect(sePuedePisar(celdaEn(m, -1, 5))).toBe(false); expect(sePuedePisar(celdaEn(m, 5, m.alto))).toBe(false); });
  it.each([1, 2, 3, 7, 50, 999, 38, 54])('semilla %i: cerca del claro siempre hay bayas y juncos', (s) => {
    const m = crearMapa(s), { este, sur } = datos.claro, cerca = (l: { este: number; sur: number }[], d: number) => l.filter((p) => Math.hypot(p.este - este, p.sur - sur) < d).length;
    expect(cerca(m.arbustos, 24)).toBeGreaterThan(11); expect(cerca(m.juncos, 32)).toBeGreaterThan(3); expect(m.juncos.length).toBeGreaterThan(18);
    for (const j of m.juncos) { const o = m.orilla(j.este, j.sur); expect(Math.abs(o)).toBeLessThan(3); }
  });
  it('siempre hay 6 lugares de pesca, en el agua y a los que se llega caminando', () => {
    for (let s = 1; s <= 60; s++) {
      const a = new Aldea(s), l = a.fuentes.filter((f) => f.tipo === 'pesquero'), g = a.gente[0]; expect(l.length, `semilla ${s}`).toBe(6); expect(l.map((f) => f.id)).toEqual(a.fuentes.slice(-6).map((f) => f.id)); expect(new Set(l.map((f) => f.celda)).size).toBe(6);
      for (const f of l) { expect(a.celdas[f.celda]).toBe(CELDA.agua); const c = buscarCamino(a, a.celdaDe(g), (x) => Math.abs((x % a.ancho) - (f.celda % a.ancho)) <= 1 && Math.abs(Math.floor(x / a.ancho) - Math.floor(f.celda / a.ancho)) <= 1); expect(c, `semilla ${s}, lugar ${f.indice}`).not.toBeNull(); }
    }
  });
  // Las partidas guardadas no llevan el mapa: lo rehacen con la semilla. Si esta prueba falla, cambió cómo se arma, y las partidas de la gente dejarían de abrir.
  // Antes de cambiar estos números: subir VERSION en src/sim/partida.ts y guardar en la migración lo que haga falta del mapa viejo.
  it('el mapa de una semilla no cambia de una versión del juego a otra', () => {
    const huella = (s: number) => { const a = new Aldea(s); let h = 2166136261; const suma = (n: number) => { h = Math.imul(h ^ n, 16777619) >>> 0; }; a.celdas.forEach(suma); const l = a.fuentes.filter((f) => f.tipo !== 'pesquero'); for (const f of l) { suma(f.celda); suma(f.total); suma(f.rinde); for (const c of f.tipo) suma(c.charCodeAt(0)); } return `${l.length}-${h.toString(16)}`; };
    expect([7, 54].map(huella)).toEqual(['591-8c7a195d', '483-b1bf0301']);
  });
});
