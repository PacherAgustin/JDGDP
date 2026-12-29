import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FUERZAS, Juego, RUMBOS } from '../src/sim/juego';
import { TICKS } from '../src/sim/reloj';
import { Camara } from '../src/vista/camara';

describe('la cámara', () => {
  it('nunca pierde de vista al personaje: corriendo, asomada para cualquier lado y a cualquier distancia', () => {
    const j = new Juego(7, 'mujer'), cam = new Camara((e, s) => j.mundo.altura(e, s)), punto = new THREE.Vector3(); let peor = 0;
    for (const forma of [2.16, 1.6]) for (const zoom of [14, 30, 48]) for (let k = 0; k < 16; k++) {
      cam.tamano(321 * forma, 321); cam.fijarZoom(zoom); cam.irA(j.persona.este, j.persona.sur); const g = (k / 16) * Math.PI * 2; j.ordenar({ tipo: 'mover', rumbo: ((k * 5) % 16) * (RUMBOS / 16), paso: 3, fuerza: FUERZAS });
      for (let i = 0; i < TICKS * 2; i++) {
        j.avanzar(); const p = j.persona; cam.arrastrar({ x: -Math.cos(g) * 3, y: -Math.sin(g) * 3 }); cam.actualizar(1 / TICKS, p.este, p.sur, p.ve, p.vs); cam.colocar();
        for (const alto of [0, 2]) { punto.set(p.este, Math.max(0, j.mundo.altura(p.este, p.sur)) + alto, p.sur).project(cam.cam); peor = Math.max(peor, Math.abs(punto.x), Math.abs(punto.y)); }
      }
    }
    expect(peor).toBeLessThan(0.8); // 1 es el borde de la pantalla
  });
  it('arrastrada, el suelo va con el dedo, y al soltar vuelve al personaje', () => {
    const cam = new Camara(() => 0), p = new THREE.Vector3(), mira = () => { cam.colocar(); p.set(0, 0, 0).project(cam.cam); return [(p.x * 2.16) / 2, -p.y / 2]; }; cam.tamano(321 * 2.16, 321); cam.fijarZoom(24); cam.irA(0, 0);
    for (let i = 0; i < 60; i++) { cam.arrastrar({ x: 0.3, y: -0.15 }); cam.actualizar(1 / 60, 0, 0, 0, 0); } const [x, y] = mira(); expect(x).toBeCloseTo(0.3, 1); expect(y).toBeCloseTo(-0.15, 1);
    for (let i = 0; i < 90; i++) { cam.arrastrar(null); cam.actualizar(1 / 60, 0, 0, 0, 0); } expect(Math.hypot(...mira())).toBeLessThan(0.01);
  });
});
