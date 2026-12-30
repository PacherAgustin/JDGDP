/**
 * La última red de los movimientos: ni la cadera, ni las manos, ni los pies cambian de velocidad en un instante, venga de donde venga el salto.
 * Cuando la pose nueva pega un tirón, sigue de donde venía y se acerca de a poco, como un cuerpo con peso.
 */
import * as THREE from 'three';
import type { Esqueleto, Postura } from './cuerpo';

interface Donde { afuera(v: THREE.Vector3): THREE.Vector3; adentro(v: THREE.Vector3): THREE.Vector3 }
/** Cuánto puede cambiar la velocidad en un cuadro (metros por segundo), y qué tan rápido se pone al día. */
const PUNTOS = [{ tope: 1.5, w: 18 }, { tope: 3.9, w: 24 }, { tope: 3.9, w: 24 }, { tope: 5.4, w: 30 }, { tope: 5.4, w: 30 }];
/** Todo en números sueltos: x, y, z de cada punto. */
interface Marca { listo: boolean; /** Dónde quedó dibujado, y a qué velocidad iba. */ era: number[]; vel: number[]; /** Dónde lo pedía la pose, y a qué velocidad. */ pedia: number[]; pv: number[]; /** Lo que le falta para llegar a la pose, y a qué velocidad cambiaba. */ resto: number[]; rv: number[] }
const V = new THREE.Vector3(), cero = () => new Array(15).fill(0) as number[];

export class Inercia {
  private m: Marca = { listo: false, era: cero(), vel: cero(), pedia: cero(), pv: cero(), resto: cero(), rv: cero() };
  soltar() { this.m.listo = false; }
  pasar(p: Postura, K: Esqueleto, en: Donde, dt: number) {
    const m = this.m, J = K.m.pierna, largo = (J.muslo + J.canilla) * 0.9995; if (!(dt > 0)) return; const cuadro = Math.min(1, (1.3 / 60) / dt), P = [p.cadera, p.manos[0].p, p.manos[1].p, p.pies[0].p, p.pies[1].p];
    P.forEach((q, n) => {
      const i = n * 3, { tope, w } = PUNTOS[n]; if (n === 3) K.tronco(p);
      if (n > 2) this.alcanza(q, K, (n - 3) as 0 | 1, largo); // el pie que quedó atrás no estira la pierna: se despega
      const x = en.afuera(V.copy(q)).toArray(); if (n && n < 3 && m.listo) for (let c = 0; c < 3; c++) x[c] += m.resto[c]; /* las manos van con el cuerpo */
      if (!m.listo || dt > 0.12) { for (let c = 0; c < 3; c++) { m.era[i + c] = m.pedia[i + c] = x[c]; m.vel[i + c] = m.pv[i + c] = m.resto[i + c] = m.rv[i + c] = 0; } return; }
      // Lo que quedaba del tirón anterior se va apagando, sin pasarse de largo.
      const e = Math.exp(-w * dt); for (let c = i; c < i + 3; c++) { const r = m.resto[c], v = m.rv[c], j = v + w * r; m.resto[c] = (r + j * dt) * e; m.rv[c] = (v - j * w * dt) * e; }
      let d = 0, lejos = 0; const pide = [0, 1, 2].map((c) => (x[c] - m.pedia[i + c]) / dt); for (let c = 0; c < 3; c++) { d += (pide[c] - m.pv[i + c]) ** 2; lejos += (x[c] - m.pedia[i + c]) ** 2; }
      if (lejos > 1) { for (let c = 0; c < 3; c++) { m.resto[i + c] = m.rv[i + c] = m.vel[i + c] = m.pv[i + c] = 0; m.era[i + c] = m.pedia[i + c] = x[c]; } return; } // apareció en otro lado: no es un movimiento
      const salto = Math.sqrt(lejos) > (n > 2 ? 16 : 8) * dt + 0.02; // un salto de lugar; si no, cambió de golpe cuánto se mueve
      const frena = n > 2 && Math.hypot(...pide) < 1; // pisar frena el pie en seco: eso es natural
      if (Math.sqrt(d) * cuadro > tope && !frena) for (let c = 0; c < 3; c++) { m.resto[i + c] = m.era[i + c] + m.vel[i + c] * dt - x[c]; m.rv[i + c] = m.vel[i + c] - (salto ? m.pv[i + c] : pide[c]); if (salto) pide[c] = m.pv[i + c]; }
      for (let c = 0; c < 3; c++) m.pv[i + c] = pide[c];
      if (n > 2) m.resto[i + 1] = Math.max(m.resto[i + 1], 0.6 * Math.hypot(m.resto[i], m.resto[i + 2]) - 0.01, 0); // mientras llega a su lugar va por el aire, no arrastrado
      for (let c = 0; c < 3; c++) { const y = x[c] + m.resto[i + c]; m.vel[i + c] = (y - m.era[i + c]) / dt; m.era[i + c] = y; m.pedia[i + c] = x[c]; }
      en.adentro(q.set(m.era[i], m.era[i + 1], m.era[i + 2])); if (n > 2) this.alcanza(q, K, (n - 3) as 0 | 1, largo);
    });
    m.listo = true; K.tronco(p);
  }
  private alcanza(q: THREE.Vector3, K: Esqueleto, i: 0 | 1, largo: number) { const H = K.en('pelvis', K.punto('cadera', i)), l = q.distanceTo(H); if (l > largo) q.sub(H).multiplyScalar(largo / l).add(H); }
}
