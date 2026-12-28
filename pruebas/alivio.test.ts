import { expect, it } from 'vitest';
import { Alivio } from '../src/vista/graficos';

/** Un teléfono de mentira: cuánto tarda cada cuadro según qué tan grueso se dibuja. */
const jugar = (tarda: (grueso: number) => number, cuadros: number) => { const a = new Alivio(); let cambios = 0; for (let i = 0; i < cuadros; i++) if (a.cuadro(tarda(a.cuanto))) cambios++; return { cuanto: a.cuanto, cambios }; };
it('si sobra fuerza, no toca nada', () => expect(jugar(() => 16.7, 9000)).toEqual({ cuanto: 1, cambios: 0 }));
it('si no llega, dibuja más grueso hasta que alcanza', () => { const r = jugar((g) => Math.max(16.7, 33 / (g * g)), 1500); expect(r.cuanto).toBeGreaterThan(1.15); expect(33 / r.cuanto ** 2).toBeLessThan(23); });
it('con el ahorro de batería, que limita los cuadros, no se ve peor', () => expect(jugar(() => 33.3, 700).cuanto).toBe(1));
it('no va y viene todo el tiempo', () => expect(jugar((g) => Math.max(16.7, 27 / (g * g)), 60 * 120).cambios).toBeLessThan(12)); // dos minutos
