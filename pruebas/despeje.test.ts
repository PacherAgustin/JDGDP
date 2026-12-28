import { describe, expect, it } from 'vitest';
import { Despeje, type Tapado } from '../src/vista/despeje';

const DT = 1 / 60, nada: Tapado = { delante: 0, encima: 0, cerca: 0 }, uno: Tapado = { delante: 1, encima: 0, cerca: 1 }, bosque: Tapado = { delante: 9, encima: 5, cerca: 40 };
const pasar = (d: Despeje, t: Tapado, segundos: number) => { let salto = 0; for (let i = 0; i < segundos / DT; i++) { const a = [d.cuerpo, d.bosque]; d.actualizar(DT, t, 30); salto = Math.max(salto, Math.abs(d.cuerpo - a[0]), Math.abs(d.bosque - a[1])); } return salto; };

describe('despejar lo que tapa al personaje', () => {
  it('detrás de un árbol suelto se abre solo alrededor del cuerpo, y al salir se cierra', () => { const d = new Despeje(); pasar(d, uno, 1); expect(d.cuerpo).toBeGreaterThan(0.99); expect(d.bosque).toBe(0); pasar(d, nada, 3); expect(d.cuerpo).toBe(0); });
  it('en el bosque el claro crece de a poco, y es más grande cuantos más árboles hay', () => { const d = new Despeje(), chico = new Despeje(); expect(pasar(d, bosque, 3)).toBeLessThan(0.16); pasar(chico, { delante: 1, encima: 1, cerca: 2 }, 3); expect(d.bosque).toBe(1); expect(d.radio).toBeGreaterThan(chico.radio + 4); expect(pasar(d, nada, 5)).toBeLessThan(0.1); expect(d.bosque).toBe(0); });
  it('no parpadea al caminar por el borde de una copa', () => { const d = new Despeje(); pasar(d, bosque, 3); let menos = 1; for (let i = 0; i < 20; i++) { pasar(d, nada, 0.25); pasar(d, bosque, 0.1); menos = Math.min(menos, d.cuerpo, d.bosque); } expect(menos).toBeGreaterThan(0.95); });
});
