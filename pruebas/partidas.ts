import { describe, expect, it } from 'vitest';
import { ESTRATEGIAS, jugar } from './bots';

// Repartidas en tres archivos para que corran a la vez.
export function partidas(parte: number) {
  describe(`partidas automáticas, parte ${parte + 1}`, () => {
  for (const s of ESTRATEGIAS.filter((_, i) => i % 3 === parte)) it(`${s.nombre}: 25 partidas de 10 años sin valores imposibles`, () => {
    for (let i = 1; i <= 25; i++) {
      const e = jugar(i * 37, s, 80);
      for (const [m, n] of Object.entries(e.materiales)) { expect(Number.isInteger(n), m).toBe(true); expect(n).toBeGreaterThanOrEqual(0); }
      for (const p of e.gente) { expect(p.salud).toBeGreaterThan(0); expect(p.salud).toBeLessThanOrEqual(100); }
      expect(new Set(e.gente.map((p) => p.id)).size).toBe(e.gente.length);
      expect(e.fin || e.registro.length === 80).toBeTruthy();
    }
  });
});
}
