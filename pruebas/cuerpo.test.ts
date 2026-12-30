import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import supervivencia from '../src/datos/supervivencia.json';
import type { Sexo } from '../src/sim/juego';
import { Enlace, Esqueleto, HUESOS, LETRA, MEDIDAS, Postura } from '../src/vista/cuerpo';
import { type EnMano, type Gesto, GOLPE, trabajar } from '../src/vista/gestos';
import { Pasos } from '../src/vista/pasos';
import { andar, Lugar, nadar } from '../src/vista/posturas';

type Lado = 0 | 1; const SEXOS: Sexo[] = ['hombre', 'mujer'], v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Alguien parado en un piso llano, con todo lo que hace falta para ponerlo a trabajar. */
function alguien(sexo: Sexo) {
  const K = new Esqueleto(sexo), s = new Pasos({ altura: () => 0, duros: () => {} }, MEDIDAS[sexo].pierna), en = new Lugar(), p = new Postura(); en.poner(0, 0, 0, 0); for (let i = 0; i < 60; i++) s.actualizar(1 / 60, 0, 0, 0, 0, 0);
  const pone = (g: Partial<Gesto> & { que: Gesto['que']; k: number }): EnMano[] => { andar(p, K, s, en, { reloj: 0, pulmon: 0, agitado: 0, tiembla: 0, encorva: 0, mareo: 0, rodillas: 0, ladea: 0, traba: 0, hondo: 0, lleva: false, ocupado: 0 }); const r = trabajar(p, K, s, en, { dura: 1.5, punto: v3(0, 0.06, 0.5), alto: 0, ancho: 0, ocupa: false, quieto: true, lleva: ['ramas'], pieza: null, reloj: 0, ...g }); K.resolver(p); return r; };
  /** El hueco de la mano, donde de verdad quedó el hueso. */
  const mano = (i: Lado) => { const n = K.nudos[`mano${LETRA[i]}`]; return K.dentro({ p: n.p, q: n.q, codo: v3(), cierra: 1 }, i); };
  return { K, s, en, p, pone, mano };
}
const sano = (K: Esqueleto) => { for (const h of HUESOS) { const n = K.nudos[h]; expect(Number.isFinite(n.p.x + n.p.y + n.p.z + n.q.x + n.q.w), h).toBe(true); expect(n.p.y, h).toBeGreaterThan(-0.06); } };

describe.each(SEXOS)('el cuerpo: %s', (sexo) => {
  it('mide lo que mide una persona', () => {
    const m = MEDIDAS[sexo], P = m.puntos; expect(m.estatura).toBeGreaterThanOrEqual(1.7); expect(m.estatura).toBeLessThanOrEqual(1.8); /* es un muñeco: la cabeza es más grande y las piernas algo más cortas que las de una persona */ expect(P.ojo[1] / m.estatura).toBeGreaterThan(0.86); expect(m.pierna.alto / m.estatura).toBeGreaterThan(0.44); expect(m.pierna.alto / m.estatura).toBeLessThan(0.56);
    const K = new Esqueleto(sexo); expect((K.alcance + K.hueco) / m.estatura).toBeGreaterThan(0.32); expect((K.alcance + K.hueco) / m.estatura).toBeLessThan(0.42); expect(P.hombro[0] * 2).toBeGreaterThan(0.3); expect(P.hombro[0] * 2).toBeLessThan(0.53);
  });
  it('la mano llega de verdad a lo que junta, del piso y de un arbusto, doblándose y sin estirar huesos', () => {
    const a = alguien(sexo); a.pone({ que: 'comer', k: 0 }); const parado = a.p.cadera.y;
    for (const [alto, z] of [[0.06, 0.5], [0.12, 0.45], [0.42, 0.5], [0.55, 0.45], [0.7, 0.55]] as const) {
      const punto = v3(0, alto, z); a.pone({ que: 'juntar', k: 0.44, punto }); expect(a.mano(0).distanceTo(punto), `a ${alto} m`).toBeLessThan(0.05); expect(a.p.cadera.y).toBeLessThan(parado - (alto < 0.2 ? 0.25 : 0.02)); sano(a.K);
      const n = a.K.nudos; expect(n.hombroD.p.distanceTo(n.codoD.p)).toBeCloseTo(a.K.brazo, 2); expect(n.codoD.p.distanceTo(n.manoD.p)).toBeCloseTo(a.K.antebrazo, 2);
    }
    // Y termina guardándolo a la altura de la cintura.
    a.pone({ que: 'juntar', k: 0.86, punto: v3(0, 0.06, 0.5) }); expect(a.mano(0).y).toBeGreaterThan(a.p.cadera.y - 0.15);
  });
  it('tala con las dos manos en el mango, y el filo toca el tronco justo cuando la simulación cuenta el golpe', () => {
    expect(GOLPE).toBe(supervivencia.hacha.pega); const a = alguien(sexo), punto = v3(0, 0.72, 0.85);
    for (let k = 0; k <= 1; k += 0.05) { const [h] = a.pone({ que: 'golpe', k, ancho: 0.2, punto, dura: 1 }), d = a.mano(0).distanceTo(a.mano(1)), eje = v3(0, 1, 0).applyQuaternion(a.p.manos[0].q.clone().multiply(h.q!)); expect(h.que).toBe('hacha'); expect(d, `${k}`).toBeGreaterThan(0.12); expect(d, `${k}`).toBeLessThan(0.6);
      const recta = a.mano(0).sub(a.mano(1)); expect(recta.addScaledVector(eje, -recta.dot(eje)).length(), `mango en ${k}`).toBeLessThan(0.06); sano(a.K); }
  });
  it('beber junta las dos manos en el agua y las sube a la boca', () => {
    const a = alguien(sexo), punto = v3(0, -0.05, 0.6); a.pone({ que: 'beber', k: 0.33, punto }); for (const i of [0, 1] as const) expect(a.mano(i).y).toBeLessThan(0.05); a.pone({ que: 'beber', k: 0.75, punto }); for (const i of [0, 1] as const) expect(a.mano(i).distanceTo(a.K.boca())).toBeLessThan(0.16);
  });
  it('comiendo de corrido al trote, la mano va y viene siempre por el mismo lugar', () => {
    const a = alguien(sexo), l: { k: number; d: number; z: number }[] = []; for (let i = 0; i < 240; i++) { const t = i / 60; a.s.actualizar(1 / 60, 0, t * 2.6, 0, 2.6, 0); a.en.poner(a.s.cadera.x, 0, a.s.cadera.z, 0); const k = (t / 0.9) % 1; a.pone({ que: 'comer', k, dura: 0.9, lleva: ['bayas'], sostiene: 1 }); if (i > 60) { const b = a.K.boca(), m = a.mano(0); l.push({ k, d: m.distanceTo(b), z: m.z - b.z }); } }
    for (const x of l) { expect(x.d, `lejos en ${x.k}`).toBeLessThan(0.42); expect(x.z, `atrás en ${x.k}`).toBeGreaterThan(-0.05); if (x.k > 0.35 && x.k < 0.75) expect(x.d).toBeLessThan(0.14); }
  });
  it('construye con las dos manos puestas en la pieza', () => {
    const a = alguien(sexo), caja = new THREE.Box3(v3(-0.9, -0.05, -0.05), v3(0.9, 0.05, 0.05)); for (const alto of [0.1, 0.5, 1.1]) { const fin = new THREE.Matrix4().makeTranslation(0, alto, 0.55); a.pone({ que: 'construir', cosa: 'apoyar', k: 0.6, dura: 3, punto: v3(0, 0, 0.55), pieza: { m: fin.clone(), fin, caja, clase: 'palo' } }); for (const i of [0, 1] as const) { const m = a.mano(i); expect(Math.hypot(m.y - alto, m.z - 0.55), `a ${alto} m`).toBeLessThan(0.09); } sano(a.K); }
  });
  it('nadando, la cabeza y los brazos salen del agua y las piernas van abajo', () => {
    const a = alguien(sexo); let sale = 0; for (let b = 0; b < 1; b += 0.05) { nadar(a.p, a.K, 2, { brazada: b, estira: 1, crol: 1, lado: 0, atras: 0 }, b, 1); a.K.resolver(a.p); expect(a.K.nudos.cabeza.p.y).toBeGreaterThan(1.8); expect(a.K.nudos.rodillaD.p.y).toBeLessThan(2.02); if (a.mano(0).y > 2.05) sale++; } expect(sale).toBeGreaterThan(3); expect(sale).toBeLessThan(14);
  });
  it('pasa de un trabajo a otro sin saltos', () => {
    const a = alguien(sexo), e = new Enlace(); let antes = v3(), max = 0; for (let i = 0; i < 120; i++) { const tala = i >= 60; a.pone(tala ? { que: 'golpe', k: 0, ancho: 0.2, punto: v3(0, 0.72, 0.85) } : { que: 'juntar', k: 0.4 }); e.pasar(a.p, tala ? 'b' : 'a', 1 / 60); a.K.resolver(a.p); const m = a.K.nudos.cabeza.p.clone(); if (i) max = Math.max(max, m.distanceTo(antes)); antes = m; } expect(max).toBeLessThan(0.12); // sin el enlace, casi un metro de golpe
  });
});
