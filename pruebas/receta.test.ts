import { describe, expect, it } from 'vitest';
import { EDIFICIOS } from '../src/sim/aldea';
import { etapaDe } from '../src/sim/obras';
import { piezasALaVista, varianteDe } from '../src/vista/edificios';
import { MATERIAL_DE } from '../src/vista/piezas';

/** Lo que se ve puesto es lo que cuesta: ni una pieza de más ni una de menos, en ninguna de las diez variantes. */
describe('las piezas a la vista son las de la receta', () => {
  it('hay diez variantes distintas', () => expect(new Set(Array.from({ length: 10 }, (_, i) => varianteDe(i))).size).toBe(10));
  for (const t of EDIFICIOS.filter((x) => x.etapas.length)) it(t.nombre, () => {
    for (let id = 0; id < 10; id++) {
      const pasos = piezasALaVista(t.clave, id), porEtapa = t.etapas.map(() => ({}) as Record<string, number>);
      pasos.forEach((l, p) => {
        const { etapa } = etapaDe(t, p), pide = Object.values(t.etapas[etapa].costo).length > 0;
        expect(l.length, `${t.clave} ${id}, paso ${p}`).toBe(pide ? 1 : 0); // cada paso que gasta material pone una pieza
        for (const g of l) { const m = MATERIAL_DE.get(g); expect(m, `${t.clave} ${id}, paso ${p}: pieza sin material`).toBeDefined(); porEtapa[etapa][m!] = (porEtapa[etapa][m!] ?? 0) + 1; }
      });
      expect(porEtapa).toEqual(t.etapas.map((e) => e.costo));
    }
  });
});
