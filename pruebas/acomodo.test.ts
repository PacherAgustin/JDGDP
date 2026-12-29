import { describe, expect, it } from 'vitest';
import { anclar, desanclar, limpiar } from '../src/vista/acomodo';

describe('acomodar los botones', () => {
  it('vuelve al mismo punto, y si la pantalla cambia de medida sigue en su rincón', () => {
    for (const [x, y] of [[60, 380], [463, 20], [880, 60], [700, 300], [300, 200]] as const) expect(desanclar(anclar(x, y, 926, 428), 926, 428)).toEqual([x, y]);
    expect(desanclar(anclar(880, 400, 926, 428), 844, 390)).toEqual([798, 362]); expect(desanclar(anclar(463, 20, 926, 428), 844, 390)).toEqual([422, 20]);
  });
  it('siempre queda entero en la pantalla', () => {
    for (let x = -50; x < 1000; x += 37) for (let y = -50; y < 500; y += 29) { const [a, b] = desanclar(anclar(x, y, 926, 428), 667, 375, 120, 90); expect(a).toBeGreaterThanOrEqual(60); expect(a).toBeLessThanOrEqual(607); expect(b).toBeGreaterThanOrEqual(45); expect(b).toBeLessThanOrEqual(330); }
  });
  it('lo guardado roto o desconocido no rompe nada, y opciones no puede desaparecer', () => {
    expect(limpiar(null)).toEqual({}); expect(limpiar('{mal')).toEqual({}); expect(limpiar('[1,2]')).toEqual({});
    const r = limpiar(JSON.stringify({ saltar: { k: 99, o: -3, lugar: { h: 'der', v: 'abajo', x: 10, y: 20 } }, abrir: { o: 0 }, correr: { lugar: { h: 'x', v: 'abajo', x: 1, y: 1 }, k: 'a' }, otro: { k: 1 } })); expect(r.saltar).toEqual({ k: 1.8, o: 0.1, lugar: { h: 'der', v: 'abajo', x: 10, y: 20 } }); expect(r.abrir!.o).toBeGreaterThan(0.3); expect(r.correr).toBeUndefined(); expect(Object.keys(r)).toEqual(['saltar', 'abrir']);
  });
});
