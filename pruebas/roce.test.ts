import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { mataDe } from '../src/vista/bayas';
import { conVaras } from '../src/vista/roce';

/** Una hoja solo conserva su forma si todos sus puntos cuelgan del mismo lugar de la misma vara. */
describe('los arbustos se apartan por varas enteras', () => {
  it('en las cuatro plantas detalladas, los puntos de cada hoja van juntos', () => {
    for (let cual = 0; cual < 4; cual++) { const mata = mataDe(cual); expect(mata.varas.length).toBeGreaterThan(50); for (const g of mata.hojas) {
      const v = g.getAttribute('vara'), d = g.getAttribute('dato'), por = new Map<string, string>(), varas = new Set<string>(); expect(v.count).toBe(g.getAttribute('position').count);
      for (let i = 0; i < v.count; i++) { const hoja = d.getY(i).toFixed(6), suya = [v.getX(i), v.getY(i), v.getZ(i), v.getW(i)].map((x) => x.toFixed(4)).join(); expect(por.get(hoja) ?? suya).toBe(suya); por.set(hoja, suya); varas.add(v.getW(i).toFixed(4)); }
      expect(varas.size).toBeGreaterThan(10);
    } const t = mata.tallos.getAttribute('vara'); let raiz = 0, punta = 0; for (let i = 0; i < t.count; i++) { if (t.getZ(i) === 0) raiz++; if (t.getZ(i) === 1) punta++; } expect(raiz).toBeGreaterThan(0); expect(punta).toBeGreaterThan(0); }
  });
  it('en las plantas simples, cada tarjeta de hojas se mueve entera', () => {
    const g = new THREE.BufferGeometry(), p: number[] = [], idx: number[] = []; for (let h = 0; h < 40; h++) { const a = h * 0.7, r = 0.2 + (h % 5) * 0.15, y = 0.2 + (h % 7) * 0.15; for (const [x, z] of [[0, 0], [0.3, 0], [0.3, 0.3], [0, 0.3]]) p.push(Math.cos(a) * r + x, y + x * 0.3, Math.sin(a) * r + z); idx.push(...[0, 1, 2, 0, 2, 3].map((k) => h * 4 + k)); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); const v = conVaras(g, true).getAttribute('vara'); for (let h = 0; h < 40; h++) for (let k = 1; k < 4; k++) for (let c = 0; c < 4; c++) expect(v.getComponent(h * 4 + k, c)).toBe(v.getComponent(h * 4, c));
  });
});
