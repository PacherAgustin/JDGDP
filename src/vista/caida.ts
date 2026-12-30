import * as THREE from 'three';
import { type Esqueleto, LADOS, mezclar, Postura } from './cuerpo';
import { suave } from './posturas';

type V3 = THREE.Vector3; const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), L = THREE.MathUtils.lerp;
const RODILLAS = new Postura(), SUELO = new Postura(), E = new THREE.Euler(0, 0, 0, 'YXZ'), M4 = new THREE.Matrix4();
/** La mano apoyada: hacia dónde van los dedos y el pulgar. */
const mano = (q: THREE.Quaternion, dedos: V3, pulgar: V3) => { const y = dedos.negate().normalize(), z = pulgar.addScaledVector(y, -pulgar.dot(y)).normalize(); q.setFromRotationMatrix(M4.makeBasis(v3().crossVectors(y, z), y, z)); };

export interface Caida { /** De 0, todavía de pie, a 1, tendido. */ k: number; /** Lo que sube el suelo por metro hacia adelante. */ cuesta: number; /** A qué altura está el agua, vista desde los pies. */ agua: number; /** Cuánto venía nadando, de 0 a 1. */ nado: number }
/** Se muere: se le aflojan las piernas, cae de rodillas y, sin poner las manos, se va de boca y queda tendido con la cara de costado. En el agua queda flotando. */
export function desplomar(p: Postura, K: Esqueleto, c: Caida) {
  const { muslo, canilla } = K.m.pierna, e = K.alto / 0.8, r = RODILLAS, s = SUELO, piso = Math.max(0, c.agua - 0.16), z0 = 0.1 * e, giro = 1.5 - Math.atan(piso ? 0 : c.cuesta), sube = (z: number) => piso + (piso ? 0 : z * c.cuesta);
  // De rodillas, vencido hacia adelante y con los brazos colgando.
  r.cadera.set(0, muslo * 0.93 + 0.05, z0 - muslo * 0.3); r.giro.set(0.3, 0.06, 0.04); r.espalda.set(0.42, 0.05, 0.05); r.cabeza.set(0.45, 0.1, 0.12); r.infla = -0.01; r.rola = 0; K.tronco(r);
  LADOS.forEach((l, n) => { const i = n as 0 | 1, f = r.pies[i]; f.p.set(l * 0.12, 0.07 + sube(z0 - canilla), z0 - canilla * 0.98 - 0.03 * i); f.rodilla.set(l * 0.2, -0.3, 1); f.punta = 0; f.q.setFromEuler(E.set(2.5, l * 0.1, 0, 'YXZ')); K.colgar(r, i, 0.12, 0.12, 0.25, 0.4); r.manos[i].cierra = 0.2; });
  // Boca abajo: un brazo doblado al lado de la cabeza y el otro a lo largo del cuerpo.
  const zc = z0 + muslo * 0.62; s.cadera.set(0, 0.115 + sube(zc), zc); s.giro.set(giro, 0, 0.05); s.espalda.set(-0.03, 0.05, 0.05); s.cabeza.set(-0.12, 1.15, 0.1); s.infla = 0; s.rola = 0; K.tronco(s);
  LADOS.forEach((l, n) => {
    const i = n as 0 | 1, m = s.manos[i], f = s.pies[i], h = K.hombro(i), z = i ? h.z + 0.24 * e : h.z - 0.5 * e, x = h.x + l * (i ? 0.2 : 0.17) * e; m.p.set(x, 0.045 + sube(z), z); m.codo.set(l, 0.12, i ? -0.5 : 0.2); m.cierra = 0.3; mano(m.q, i ? v3(-l * 0.25, 0, 1) : v3(l * 0.15, 0, -1), v3(-l, 0, 0.1));
    const zp = zc - (muslo + canilla) * (i ? 0.93 : 0.97); f.p.set(l * (i ? 0.17 : 0.12), 0.075 + sube(zp), zp); f.rodilla.set(l * (i ? 0.9 : 0.4), -1, 0.1); f.punta = 0; f.q.setFromEuler(E.set(2.72, l * -0.25, 0, 'YXZ'));
  });
  // Primero ceden las piernas; de rodillas a tendido cae cada vez más rápido y rebota apenas.
  const cede = suave(c.k, 0, 0.44), t = THREE.MathUtils.clamp((c.k - 0.42) / 0.36, 0, 1), va = L(t * t, suave(c.k, 0.05, 0.8), c.nado), rebota = c.k > 0.78 ? 0.022 * Math.sin(Math.PI * Math.min(1, (c.k - 0.78) / 0.14)) * (1 - c.nado) : 0;
  mezclar(p, r, cede * (1 - c.nado)); mezclar(p, s, va); if (rebota) { p.cadera.y += rebota * 0.6; p.espalda.x -= rebota * 2; } K.tronco(p);
}
