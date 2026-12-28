import { describe, expect, it } from 'vitest';
import datos from '../src/datos/mapa.json';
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
});
