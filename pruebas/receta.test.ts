import { describe, expect, it } from 'vitest';
import { CONSTRUCCIONES, sirven } from '../src/sim/cosas';
import { etapaDe, gastaPieza } from '../src/sim/obras';
import { piezasALaVista, varianteDe } from '../src/vista/obras';
import { MATERIAL_DE } from '../src/vista/piezas';

/** Lo que se ve puesto es lo que cuesta: ni una pieza de más ni una de menos, en ninguna de las diez variantes. */
describe('las piezas a la vista son las de la receta', () => {
  it('hay diez variantes distintas', () => expect(new Set(Array.from({ length: 10 }, (_, i) => varianteDe(i))).size).toBe(10));
  for (const t of CONSTRUCCIONES) it(t.nombre, () => {
    for (let id = 0; id < 10; id++) {
      const pasos = piezasALaVista(t.clave, id), porEtapa = t.etapas.map(() => ({}) as Record<string, number>);
      pasos.forEach((l, p) => {
        const { etapa } = etapaDe(t, p), pide = gastaPieza(t, p);
        expect(l.length, `${t.clave} ${id}, paso ${p}`).toBe(pide ? 1 : 0); // cada paso que gasta material pone una pieza
        for (const g of l) { const m = MATERIAL_DE.get(g); expect(sirven(pide!), `${t.clave} ${id}, paso ${p}`).toContain(m); porEtapa[etapa][pide!] = (porEtapa[etapa][pide!] ?? 0) + 1; }
      });
      expect(porEtapa).toEqual(t.etapas.map((e) => e.costo));
    }
  });
});
