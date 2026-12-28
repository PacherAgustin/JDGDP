import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Azar } from '../sim/azar';
import { telaDe } from './telas';

type Pieza = [forma: THREE.BufferGeometry, color: string, x: number, y: number, z: number];
/** Junta formas simples en una sola, cada una con su color. */
export function armar(piezas: Pieza[]): THREE.BufferGeometry {
  return mergeGeometries(piezas.map(([g, color, x, y, z]) => {
    const b = g.index ? g.toNonIndexed() : g.clone(), n = b.getAttribute('position').count, c = new THREE.Color(color); b.deleteAttribute('uv'); b.translate(x, y, z);
    b.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3)); b.setAttribute('tela', new THREE.Float32BufferAttribute(new Float32Array(n).fill(telaDe(color)), 1)); return b;
  }))!;
}
export const caja = (a: number, b: number, c: number) => new THREE.BoxGeometry(a, b, c);
const az = new Azar(21), tallo = (r: number, alto: number) => new THREE.CylinderGeometry(r, r * 1.2, alto, 4);

export const PALO = armar([[new THREE.CylinderGeometry(0.045, 0.06, 1, 6).rotateZ(Math.PI / 2), '#8d5f38', 0, 0, 0], [new THREE.CylinderGeometry(0.047, 0.047, 0.04, 6).rotateZ(Math.PI / 2), '#dcb27a', 0.5, 0, 0], [new THREE.CylinderGeometry(0.062, 0.062, 0.04, 6).rotateZ(Math.PI / 2), '#dcb27a', -0.5, 0, 0]]);
export const CANTO = armar([[new THREE.IcosahedronGeometry(0.17, 0).scale(1.15, 0.8, 1), '#a7a59c', 0, 0, 0]]);
/** Atado de fibras. */
export const ATADO = armar([[new THREE.CylinderGeometry(0.1, 0.08, 0.62, 6).rotateZ(Math.PI / 2), '#857a3a', 0, 0, 0], [new THREE.CylinderGeometry(0.13, 0.1, 0.14, 6).rotateZ(Math.PI / 2), '#9a8c48', 0.34, 0, 0], [new THREE.CylinderGeometry(0.108, 0.108, 0.07, 6).rotateZ(Math.PI / 2), '#6b4527', 0, 0, 0]]);
/** Un puñado de bayas, y un canasto con varias. */
export const BAYAS = armar([[0, 0], [0.09, 0.03], [-0.08, 0.05], [0.02, -0.09], [0.01, 0.1]].map(([x, z], i) => [new THREE.OctahedronGeometry(0.075, 0), i % 2 ? '#d8384c' : '#b32a40', x, (i % 2) * 0.05, z]));
export const CANASTO = armar([[new THREE.CylinderGeometry(0.21, 0.15, 0.2, 8), '#a5753c', 0, 0.1, 0], [new THREE.CylinderGeometry(0.225, 0.225, 0.04, 8), '#d0a468', 0, 0.2, 0], ...[[0, 0], [0.1, 0.05], [-0.1, 0.03], [0.02, -0.11], [-0.03, 0.12]].map(([x, z], i): Pieza => [new THREE.IcosahedronGeometry(0.085, 0), i % 2 ? '#d8384c' : '#b32a40', x, 0.24 + (i ? 0 : 0.04), z])]);
/** Para cualquier material que todavía no tenga dibujo propio. */
export const BOLSA = armar([[new THREE.IcosahedronGeometry(0.17, 1).scale(1, 0.9, 1), '#c9ab74', 0, 0.02, 0], [new THREE.CylinderGeometry(0.07, 0.04, 0.09, 6), '#a07f4b', 0, 0.18, 0]]);
export const POSTE = armar([[new THREE.CylinderGeometry(0.06, 0.075, 1, 6), '#6b4527', 0, 0.5, 0], [new THREE.CylinderGeometry(0.062, 0.062, 0.04, 6), '#d0a468', 0, 1, 0]]);
export const ESTACA = armar([[new THREE.CylinderGeometry(0.035, 0.05, 0.5, 5), '#d0a468', 0, 0.22, 0], [new THREE.CylinderGeometry(0.052, 0.052, 0.08, 5), '#e9e2cc', 0, 0.42, 0]]);
/** Tierra recién removida. */
export const MONTON = armar([[new THREE.IcosahedronGeometry(0.22, 0).scale(1.2, 0.4, 1), '#5a3a22', 0, 0.03, 0], [new THREE.IcosahedronGeometry(0.13, 0).scale(1, 0.6, 1), '#6e4a2c', 0.18, 0.05, 0.12]]);
export const SOGA = armar([[new THREE.CylinderGeometry(0.018, 0.018, 1, 4).rotateZ(Math.PI / 2), '#d9c79a', 0, 0, 0]]);
export const TABLA = armar([[caja(1, 0.07, 0.2), '#9a6a3d', 0, 0, 0], [caja(1.001, 0.02, 0.05), '#7a5230', 0, 0.03, 0.05]]);
/** Un paño de techo de 1 × 1, acostado: el frente (z positivo) es la punta de abajo, despareja. */
const pano = (tonos: string[]) => armar(Array.from({ length: 9 }, (_, i): Pieza => { const l = 1.04 + az.entre(0, 0.2); return [caja(0.125, 0.07 + az.entre(0, 0.05), l), tonos[az.entero(tonos.length)], -0.445 + i * 0.111, az.entre(-0.01, 0.025), (l - 1) / 2]; }));
export const HOJAS_TECHO = pano(['#5f7d35', '#7d8f42', '#4f6b2e', '#93894a']);
export const PAJA_TECHO = pano(['#b99a55', '#a5854a', '#cbb06a', '#8f7440']);
/** Una mata de juncos con sus flores marrones. */
export const JUNCO = (() => {
  const l: Pieza[] = [];
  for (let i = 0; i < 13; i++) { const g = az.entre(0, 6.28), r = az.entre(0.03, 0.34), h = az.entre(0.75, 1.35); l.push([tallo(0.022, h).rotateZ(az.entre(-0.16, 0.16)).rotateX(az.entre(-0.16, 0.16)), ['#6f8f3c', '#8aa54a', '#5b7a34'][i % 3], Math.cos(g) * r, h / 2, Math.sin(g) * r]); if (i % 4 === 0) l.push([new THREE.CylinderGeometry(0.045, 0.045, 0.2, 5), '#6e3f22', Math.cos(g) * r, h + 0.02, Math.sin(g) * r]); }
  return armar(l);
})();
/** Cómo se ve cada material: suelto, y cuántas unidades representa. Uno nuevo sale como bolsa. */
export const FORMAS: Record<string, { forma: THREE.BufferGeometry; unidades: number; carga: THREE.BufferGeometry }> = {
  madera: { forma: PALO, unidades: 1, carga: PALO }, piedra: { forma: CANTO, unidades: 1, carga: CANTO }, fibras: { forma: ATADO, unidades: 2, carga: ATADO }, bayas: { forma: CANASTO, unidades: 6, carga: BAYAS },
};
export const formaDe = (m: string) => FORMAS[m] ?? { forma: BOLSA, unidades: 4, carga: BOLSA };
