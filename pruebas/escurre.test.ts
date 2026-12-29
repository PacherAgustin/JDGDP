import { describe, expect, it } from 'vitest';
import { Escurre, secado, type Piso } from '../src/vista/escurre';

/** Sale del agua y camina a dos pasos por segundo: cuántas pisadas se llegan a ver. */
function pisadas(hondo: number, o: { nada?: boolean; piso?: Piso; seca?: number; calza?: Escurre['calzado']; corre?: number; sacude?: boolean } = {}): number {
  const x = new Escurre(); x.calzado = o.calza ?? 'descalzo'; x.meter(hondo, 1.7, !!o.nada, 'mujer'); if (o.sacude) x.sacudir(); let n = 0;
  for (let i = 0; i < 400; i++) { for (let k = 0; k < 10; k++) x.pasar(0.05, o.seca ?? 1, o.corre ?? 0); if (x.pisar(i % 2, o.piso ?? 'piedra') > 0.12) n = i + 1; } return n;
}
describe('las pisadas mojadas', () => {
  it('cuanto más cuerpo entró al agua, más largo es el rastro', () => {
    const tobillo = pisadas(0.08), rodilla = pisadas(0.45), cintura = pisadas(1), nadando = pisadas(1.4, { nada: true });
    expect(tobillo).toBeGreaterThan(5); expect(tobillo).toBeLessThan(30); expect(rodilla).toBeGreaterThan(tobillo + 5); expect(cintura).toBeGreaterThan(rodilla); expect(nadando).toBeGreaterThan(cintura + 15); expect(nadando).toBeLessThan(260);
  });
  it('el suelo que chupa, el sol, correr y escurrirse el pelo lo acortan', () => {
    const nada = { nada: true }, igual = pisadas(1.4, nada); expect(pisadas(1.4, { ...nada, piso: 'pasto' })).toBeLessThan(igual); expect(pisadas(1.4, { ...nada, seca: 3 })).toBeLessThan(igual); expect(pisadas(1.4, { ...nada, corre: 1 })).toBeLessThan(igual); expect(pisadas(1.4, { ...nada, sacude: true })).toBeLessThan(igual);
  });
  it('un calzado moja solo la suela si el agua no lo pasa, y si entra la va soltando mucho después', () => {
    expect(pisadas(0.06, { calza: 'cuero' })).toBeLessThan(pisadas(0.06)); expect(pisadas(0.3, { calza: 'cuero' })).toBeGreaterThan(pisadas(0.3));
  });
  it('seco no marca nada, y todo se seca más rápido con sol y con fuego que de noche', () => {
    const x = new Escurre(); x.pasar(1, 1, 0); expect(x.pisar(0, 'piedra')).toBe(0); expect(secado(30, 12)).toBeGreaterThan(secado(30, 0)); expect(secado(20, 0, 1)).toBeGreaterThan(secado(20, 0)); expect(secado(-10, 0)).toBeGreaterThan(0); expect(secado(20, 0)).toBeCloseTo(1, 1);
    x.meter(1.4, 1.7, true, 'hombre'); for (let i = 0; i < 6000; i++) x.pasar(0.05, 1, 0); expect(x.pies).toEqual([0, 0]); expect(x.piel + x.empapado).toBe(0);
  });
});
