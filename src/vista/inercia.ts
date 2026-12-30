/**
 * La última red de los movimientos: ni la cadera, ni las manos, ni los pies cambian de velocidad en un instante, venga de donde venga el salto.
 * Cuando la pose nueva pega un tirón, sigue de donde venía y se acerca de a poco, como un cuerpo con peso.
 */
import * as THREE from 'three';
import type { Esqueleto, Postura } from './cuerpo';

interface Donde { mira: number; afuera(v: THREE.Vector3): THREE.Vector3; adentro(v: THREE.Vector3): THREE.Vector3 }
/** Cuánto puede cambiar la velocidad en un cuadro (metros por segundo), y qué tan rápido se pone al día. */
const PUNTOS = [{ tope: 1.5, w: 18 }, { tope: 3.9, w: 24 }, { tope: 3.9, w: 24 }, { tope: 5.4, w: 30 }, { tope: 5.4, w: 30 }];
/** Todo en números sueltos: x, y, z de cada punto. */
interface Marca { listo: boolean; /** Dónde quedó dibujado, y a qué velocidad iba. */ era: number[]; vel: number[]; /** Dónde lo pedía la pose, y a qué velocidad. */ pedia: number[]; pv: number[]; /** Lo que le falta para llegar a la pose, y a qué velocidad cambiaba. */ resto: number[]; rv: number[]; /** Con cuánta fuerza se pone al día: un tirón grande tarda un poco más. */ w: number[]; /** Cómo estaba girado cada pie. */ giro: number[]; /** Lo mismo para cómo se inclina: la cadera, la espalda y la cabeza (era, vel, pv, pedia, resto, rv). */ dobla: number[][]; /** Si lo último fue un salto (1). Dos seguidos no son saltos: va rápido de verdad. */ salta: number[] }
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), cero = () => new Array(15).fill(0) as number[];

/** La pierna nunca se traba derecha: cerca del final se estira cada vez menos. Una pierna del todo recta, al aflojarse, dispara la rodilla. */
const blanda = (l: number, largo: number) => { const a = largo * 0.972, b = largo - a; return l <= a ? l : a + b * (1 - Math.exp(-(l - a) / b)); };

export class Inercia {
  private m: Marca = { listo: false, era: cero(), vel: cero(), pedia: cero(), pv: cero(), resto: cero(), rv: cero(), w: [18, 24, 24, 30, 30], giro: [0, 0, 0, 1, 0, 0, 0, 1], dobla: [0, 0, 0, 0, 0, 0].map(() => new Array(9).fill(0) as number[]), salta: new Array(8).fill(0) as number[] };
  soltar() { this.m.listo = false; }
  /** Primero el cuerpo (la cadera y los pies) y después las manos, que van con él. */
  pasar(cuales: 'cuerpo' | 'manos', p: Postura, K: Esqueleto, en: Donde, dt: number, parado: boolean, pisa: boolean[], /** Cuánto se mete ese pie en el suelo si queda ahí (en el mundo). */ hundido: (n: 0 | 1, x: number, y: number, z: number) => number) {
    const m = this.m, J = K.m.pierna, largo = (J.muslo + J.canilla) * 0.9995; if (!(dt > 0)) return; const cuadro = Math.min(1, (1.3 / 60) / dt), P = [p.cadera, p.manos[0].p, p.manos[1].p, p.pies[0].p, p.pies[1].p];
    if (cuales === 'cuerpo') { this.tronco(p, dt, cuadro, en.mira); K.tronco(p); p.pies.forEach((F, k) => { if (m.listo && dt < 0.12) { Q.fromArray(m.giro, k * 4); const g = Q.angleTo(F.q); if (g > 17 * dt) F.q.copy(Q.slerp(F.q, (17 * dt) / g)); } F.q.toArray(m.giro, k * 4); }); let baja = 0; if (parado) [0, 1].forEach((k) => { const l = P[3 + k].distanceTo(K.en('pelvis', K.punto('cadera', k as 0 | 1))); if (pisa[k] && l < largo * 1.02) baja = Math.max(baja, l - blanda(l, largo)); }); if (baja) { p.cadera.y -= baja; K.tronco(p); } }
    P.forEach((q, n) => { if (n === 3) K.tronco(p); if ((n === 1 || n === 2) !== (cuales === 'manos')) return;
      const i = n * 3, w = m.w[n], { tope } = PUNTOS[n]; 
      if (n > 2) this.alcanza(q, K, (n - 3) as 0 | 1, largo); // el pie que quedó atrás no estira la pierna: se despega
      const x = en.afuera(V.copy(q)).toArray(); if (n && n < 3 && m.listo) for (let c = 0; c < 3; c++) x[c] += m.resto[c]; /* las manos van con el cuerpo */
      if (!m.listo || dt > 0.12) { for (let c = 0; c < 3; c++) { m.era[i + c] = m.pedia[i + c] = x[c]; m.vel[i + c] = m.pv[i + c] = m.resto[i + c] = m.rv[i + c] = 0; } return; }
      // Lo que quedaba del tirón anterior se va apagando, sin pasarse de largo.
      const e = Math.exp(-w * dt); for (let c = i; c < i + 3; c++) { const r = m.resto[c], v = m.rv[c], j = v + w * r; m.resto[c] = (r + j * dt) * e; m.rv[c] = (v - j * w * dt) * e; }
      let d = 0, lejos = 0; const pide = [0, 1, 2].map((c) => (x[c] - m.pedia[i + c]) / dt); for (let c = 0; c < 3; c++) { d += (pide[c] - m.pv[i + c]) ** 2; lejos += (x[c] - m.pedia[i + c]) ** 2; }
      if (lejos > 1) { for (let c = 0; c < 3; c++) { m.resto[i + c] = m.rv[i + c] = m.vel[i + c] = m.pv[i + c] = 0; m.era[i + c] = m.pedia[i + c] = x[c]; } return; } // apareció en otro lado: no es un movimiento
      const lejisimos = Math.sqrt(lejos) > (n > 2 ? 16 : 8) * dt + 0.02, salto = lejisimos && !m.salta[n]; m.salta[n] = lejisimos ? 1 : 0; // un salto de lugar; si no, cambió de golpe cuánto se mueve
      const frena = n > 2 && Math.hypot(...pide) < 1; // pisar frena el pie en seco: eso es natural
      if (Math.sqrt(d) * cuadro > tope && !frena) { for (let c = 0; c < 3; c++) { m.resto[i + c] = m.era[i + c] + m.vel[i + c] * dt - x[c]; m.rv[i + c] = m.vel[i + c] - (salto ? m.pv[i + c] : pide[c]); if (salto) pide[c] = m.pv[i + c]; } m.w[n] = Math.max(PUNTOS[n].w * 0.45, Math.min(PUNTOS[n].w, (tope * 30) / Math.max(0.1, Math.hypot(m.rv[i], m.rv[i + 1], m.rv[i + 2])))); }
      for (let c = 0; c < 3; c++) m.pv[i + c] = pide[c];
      const corre = n > 2 ? Math.hypot(m.resto[i], m.resto[i + 2]) : 0; if (corre) m.resto[i + 1] += Math.min(3.2 * dt, Math.max(0, Math.min(0.2, 0.6 * corre - 0.008) - m.resto[i + 1])); // mientras llega a su lugar va por el aire, no arrastrado
      if (n > 2) m.resto[i + 1] += hundido((n - 3) as 0 | 1, x[0] + m.resto[i], x[1] + m.resto[i + 1], x[2] + m.resto[i + 2]);
      for (let c = 0; c < 3; c++) { const y = x[c] + m.resto[i + c]; m.vel[i + c] = (y - m.era[i + c]) / dt; m.era[i + c] = y; m.pedia[i + c] = x[c]; }
      en.adentro(q.set(m.era[i], m.era[i + 1], m.era[i + 2])); if (n > 2) this.alcanza(q, K, (n - 3) as 0 | 1, largo);
    });
    if (cuales === 'manos') m.listo = true; K.tronco(p);
  }
  /** El tronco tampoco se dobla ni se endereza de un cuadro al otro. Los topes van en radianes por segundo. */
  private tronco(p: Postura, dt: number, cuadro: number, /** Hacia dónde mira el cuerpo entero. */ mira: number) {
    const [era, vel, pv, pedia, resto, rv] = this.m.dobla; [p.giro, p.espalda, p.cabeza].forEach((g, n) => {
      const i = n * 3, x = g.toArray(); if (!n) { x[1] += mira; if (this.m.listo) x[1] = pedia[1] + Math.atan2(Math.sin(x[1] - pedia[1]), Math.cos(x[1] - pedia[1])); } const tope = n < 2 ? 1.3 : 3, w = 12; if (!this.m.listo || dt > 0.12) { for (let c = 0; c < 3; c++) { era[i + c] = pedia[i + c] = x[c]; vel[i + c] = pv[i + c] = resto[i + c] = rv[i + c] = 0; } return; }
      const e = Math.exp(-w * dt), pide = [0, 1, 2].map((c) => (x[c] - pedia[i + c]) / dt); let d = 0, lejos = 0; for (let c = 0; c < 3; c++) { const q = i + c, j = rv[q] + w * resto[q]; resto[q] = (resto[q] + j * dt) * e; rv[q] = (rv[q] - j * w * dt) * e; d += (pide[c] - pv[q]) ** 2; lejos += (x[c] - pedia[q]) ** 2; }
      if (lejos > 4) { for (let c = 0; c < 3; c++) { era[i + c] = pedia[i + c] = x[c]; vel[i + c] = pv[i + c] = resto[i + c] = rv[i + c] = 0; } return; } // dio la vuelta entera: es el mismo giro contado de otra manera
      const lejisimos = Math.sqrt(lejos) > 9 * dt, salto = lejisimos && !this.m.salta[5 + n]; this.m.salta[5 + n] = lejisimos ? 1 : 0;
      if (Math.sqrt(d) * cuadro > tope) { for (let c = 0; c < 3; c++) { const q = i + c; resto[q] = era[q] + vel[q] * dt - x[c]; rv[q] = vel[q] - (salto ? pv[q] : pide[c]); if (salto) pide[c] = pv[q]; } }
      for (let c = 0; c < 3; c++) { const q = i + c, y = x[c] + resto[q]; pv[q] = pide[c]; vel[q] = (y - era[q]) / dt; era[q] = y; pedia[q] = x[c]; x[c] = y; } if (!n) x[1] -= mira; g.fromArray(x); if (!n) g.y = Math.atan2(Math.sin(g.y), Math.cos(g.y));
    });
  }
  private alcanza(q: THREE.Vector3, K: Esqueleto, i: 0 | 1, largo: number) { const H = K.en('pelvis', K.punto('cadera', i)), l = q.distanceTo(H), a = blanda(l, largo); if (l > a) q.sub(H).multiplyScalar(a / l).add(H); }
}
