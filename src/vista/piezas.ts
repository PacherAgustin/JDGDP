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
/** Cuánto se tuerce un palo a lo largo: 1 = un arco, 2 = una S. Todo en la misma medida que PALO, para poder cambiar uno por otro. */
export const TUERCE = [0, 0.055, 0.04];
export const doblar = (g: THREE.BufferGeometry, cual: number) => { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) + TUERCE[cual] * (cual === 1 ? Math.cos(x * Math.PI) : Math.sin(x * Math.PI * 2))); } g.computeVertexNormals(); return g; };
const torcido = (cual: number) => doblar(armar([[new THREE.CylinderGeometry(0.045, 0.06, 1, 6, 6).rotateZ(Math.PI / 2), '#8d5f38', 0, 0, 0], [new THREE.CylinderGeometry(0.047, 0.047, 0.04, 6).rotateZ(Math.PI / 2), '#dcb27a', 0.5, 0, 0], [new THREE.CylinderGeometry(0.062, 0.062, 0.04, 6).rotateZ(Math.PI / 2), '#dcb27a', -0.5, 0, 0]]), cual);
export const PALO_ARCO = torcido(1), PALO_S = torcido(2);
export const CANTO = armar([[new THREE.IcosahedronGeometry(0.17, 0).scale(1.15, 0.8, 1), '#a7a59c', 0, 0, 0]]);
/** Atado de fibras. */
export const ATADO = armar([[new THREE.CylinderGeometry(0.1, 0.08, 0.62, 6).rotateZ(Math.PI / 2), '#857a3a', 0, 0, 0], [new THREE.CylinderGeometry(0.13, 0.1, 0.14, 6).rotateZ(Math.PI / 2), '#9a8c48', 0.34, 0, 0], [new THREE.CylinderGeometry(0.108, 0.108, 0.07, 6).rotateZ(Math.PI / 2), '#6b4527', 0, 0, 0]]);
/** Un puñado de bayas, y un canasto con varias. */
export const BAYAS = armar([[0, 0], [0.09, 0.03], [-0.08, 0.05], [0.02, -0.09], [0.01, 0.1]].map(([x, z], i) => [new THREE.OctahedronGeometry(0.075, 0), i % 2 ? '#d8384c' : '#b32a40', x, (i % 2) * 0.05, z]));
export const CANASTO = armar([[new THREE.CylinderGeometry(0.21, 0.15, 0.2, 8), '#a5753c', 0, 0.1, 0], [new THREE.CylinderGeometry(0.225, 0.225, 0.04, 8), '#d0a468', 0, 0.2, 0], ...[[0, 0], [0.1, 0.05], [-0.1, 0.03], [0.02, -0.11], [-0.03, 0.12]].map(([x, z], i): Pieza => [new THREE.IcosahedronGeometry(0.085, 0), i % 2 ? '#d8384c' : '#b32a40', x, 0.24 + (i ? 0 : 0.04), z])]);
/** Un pez acostado, con la cabeza hacia x positivo, y lo que se ve de uno en las manos o guardado. */
export const PEZ = armar([[new THREE.OctahedronGeometry(1, 1).scale(0.19, 0.055, 0.085), '#7f96a3', 0, 0, 0], [new THREE.OctahedronGeometry(1, 0).scale(0.15, 0.05, 0.05), '#d5dee0', 0.02, -0.02, 0], [new THREE.OctahedronGeometry(1, 0).scale(0.07, 0.02, 0.09), '#5f7683', -0.21, 0, 0], [new THREE.IcosahedronGeometry(0.014, 0), '#1c2226', 0.13, 0.03, 0.045], [new THREE.IcosahedronGeometry(0.014, 0), '#1c2226', 0.13, 0.03, -0.045]]);
/** Para cualquier material que todavía no tenga dibujo propio. */
export const BOLSA = armar([[new THREE.IcosahedronGeometry(0.17, 1).scale(1, 0.9, 1), '#c9ab74', 0, 0.02, 0], [new THREE.CylinderGeometry(0.07, 0.04, 0.09, 6), '#a07f4b', 0, 0.18, 0]]);
export const POSTE = armar([[new THREE.CylinderGeometry(0.06, 0.075, 1, 6), '#8d5f38', 0, 0.5, 0], [new THREE.CylinderGeometry(0.062, 0.062, 0.04, 6), '#dcb27a', 0, 1, 0]]);
export const ESTACA = armar([[new THREE.CylinderGeometry(0.035, 0.05, 0.5, 5), '#d0a468', 0, 0.22, 0], [new THREE.CylinderGeometry(0.052, 0.052, 0.08, 5), '#e9e2cc', 0, 0.42, 0]]);
/** Tierra recién removida. */
export const MONTON = armar([[new THREE.IcosahedronGeometry(0.22, 0).scale(1.2, 0.4, 1), '#5a3a22', 0, 0.03, 0], [new THREE.IcosahedronGeometry(0.13, 0).scale(1, 0.6, 1), '#6e4a2c', 0.18, 0.05, 0.12]]);
export const SOGA = armar([[new THREE.CylinderGeometry(0.018, 0.018, 1, 4).rotateZ(Math.PI / 2), '#d9c79a', 0, 0, 0]]);
/** Soga que ata dos palos. Solo se dibuja en los gráficos altos: con píxeles sería una mancha. */
export const ATADURA = armar([[new THREE.CylinderGeometry(0.08, 0.08, 0.07, 6).rotateZ(Math.PI / 2), '#c9ab74', 0, 0, 0]]);
export const TABLA = armar([[caja(1, 0.07, 0.2), '#9a6a3d', 0, 0, 0], [caja(1.001, 0.02, 0.05), '#7a5230', 0, 0.03, 0.05]]);
const VERDES = ['#5a7733', '#6f823c', '#4b662c', '#5a7733', '#82793f'], PAJIZOS = ['#ac8b50', '#9a7a44', '#bb9a5e', '#ac8b50', '#86693c'];
/** Una hoja larga con nervadura, acostada, con la punta hacia z positivo. */
const hoja = (ancho: number, largo: number) => new THREE.OctahedronGeometry(1, 0).scale(ancho, 0.028, largo / 2);
/** Un paño de techo de 1 × 1, acostado: el frente (z positivo) es la punta de abajo. Son hileras de hojas o briznas que se pisan y se salen un poco, para que ni suelto parezca una tabla; la base oscura, más chica, tapa la luz. */
const pano = (tonos: string[], base: string, hileras: number, porHilera: number, ancho: [number, number], largo: [number, number], abre: number) => {
  const l: Pieza[] = [[caja(0.86, 0.03, 0.72), base, 0, -0.03, -0.06]], paso = 1 / porHilera;
  for (let f = 0; f < hileras; f++) for (let i = 0; i < porHilera; i++) { const q = az.entre(...largo); l.push([hoja(az.entre(...ancho), q).rotateX(az.entre(0.02, 0.09)).rotateY(az.entre(-abre, abre)), tonos[az.entero(tonos.length)], -0.5 + (i + 0.3 + (f % 2) * 0.45) * paso, 0.05 - f * 0.022 + az.entre(-0.008, 0.012), 0.36 - f * (0.92 / hileras) + az.entre(-0.06, 0.06)]); }
  return armar(l);
};
export const HOJAS_TECHO = pano(VERDES, '#4b662c', 3, 8, [0.085, 0.11], [0.5, 0.66], 0.24);
export const PAJA_TECHO = pano(PAJIZOS, '#86693c', 2, 13, [0.042, 0.062], [0.72, 0.98], 0.12);
/** Un paño doblado sobre la cumbre, de 1 de largo: cae por los dos lados. Sale del mismo paño que el resto del techo. */
export const cumbrera = (pano: THREE.BufferGeometry) => mergeGeometries([0, Math.PI].flatMap((g) => [-0.25, 0.25].map((x) => pano.clone().scale(0.54, 1, 0.42).rotateX(0.75).translate(x, 0, 0.13).rotateY(g))))!;
export const HOJAS_CUMBRERA = cumbrera(HOJAS_TECHO);
/** Medidas del fondo del refugio: mitad del ancho en el piso y altura. */
export const FONDO = { ancho: 1.27, alto: 1.93 };
/** El fondo del refugio en tres franjas, parado y mirando hacia z negativo. Cada una se angosta como el techo, así cierra justo debajo. */
export const FONDO_REFUGIO = [0, 1, 2].map((n) => {
  const { ancho, alto } = FONDO, y0 = (n * alto) / 3, y1 = ((n + 1) * alto) / 3, en = (y: number) => ancho * (1 - y / alto), l: Pieza[] = [];
  const base = new THREE.ExtrudeGeometry(new THREE.Shape([[-en(y0), y0], [en(y0), y0], [en(y1), y1], [-en(y1), y1]].slice(0, n === 2 ? 3 : 4).map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.04, bevelEnabled: false }); l.push([base, '#4b662c', 0, 0, 0]);
  // Tres hileras de hojas colgando por franja, solo donde entran debajo del techo.
  for (let f = 0; f < 3; f++) { const y = y0 + ((f + 0.55) * (y1 - y0)) / 3, lado = en(y) - 0.04; for (let x = -lado; x <= lado + 0.01; x += 0.145) l.push([hoja(az.entre(0.085, 0.105), 0.42).rotateX(Math.PI / 2 + az.entre(0.03, 0.12)).rotateZ(az.entre(-0.16, 0.16)), VERDES[az.entero(5)], x + az.entre(-0.02, 0.02), Math.max(0.12, y - 0.04), -0.03 - f * 0.004]); }
  return armar(l);
});
/** De qué material es cada pieza de una estructura. Cada una vale una unidad: lo que se ve puesto es lo que pide la receta, ni más ni menos (lo cuida una prueba). */
export const MATERIAL_DE = new Map<THREE.BufferGeometry, string>([...[PALO, PALO_ARCO, PALO_S, POSTE, TABLA].map((g) => [g, 'ramas'] as const), [CANTO, 'piedra'], ...[HOJAS_TECHO, HOJAS_CUMBRERA, PAJA_TECHO, ...FONDO_REFUGIO].map((g) => [g, 'fibras'] as const)]);
/** Una piedra atada a un palo. El mango corre sobre y, y el filo mira a z positivo. */
export const HACHA = armar([[new THREE.CylinderGeometry(0.024, 0.03, 0.66, 6), '#8d5f38', 0, 0, 0], [new THREE.OctahedronGeometry(1, 0).scale(0.045, 0.1, 0.17), '#a7a59c', 0, 0.25, 0.07], [new THREE.CylinderGeometry(0.05, 0.05, 0.1, 6), '#c9ab74', 0, 0.25, 0]]);
/** Ramas como caen del árbol, acostadas: un palo torcido con dos o tres ramitas. */
export const RAMAS_SUELTAS = [0, 1, 2].map((n) => {
  const vara = (x: number, z: number, largo: number, g: number, r: number): Pieza => [new THREE.CylinderGeometry(r * 0.6, r, largo, 5).rotateZ(-Math.PI / 2).rotateY(g).translate(Math.cos(g) * largo * 0.5, 0, -Math.sin(g) * largo * 0.5), '#8d5f38', x, 0.05, z], l = 0.5 + n * 0.03;
  return armar([vara(-0.62, 0, l, 0.12, 0.052), vara(-0.62 + Math.cos(0.12) * l, -Math.sin(0.12) * l, 0.62, -0.16 - n * 0.06, 0.042), vara(-0.2, -0.05, 0.34, 0.85 - n * 0.2, 0.026), vara(0.1, -0.02, 0.36, -0.8 + n * 0.15, 0.024), ...(n ? [vara(0.3, 0.03, 0.2, 0.7, 0.018)] : []), [new THREE.CylinderGeometry(0.055, 0.055, 0.03, 6).rotateZ(Math.PI / 2), '#dcb27a', -0.625, 0.05, 0]]);
});
/** Una mata de juncos con sus flores marrones. */
export const JUNCO = (() => {
  const l: Pieza[] = [];
  for (let i = 0; i < 13; i++) { const g = az.entre(0, 6.28), r = az.entre(0.03, 0.34), h = az.entre(0.75, 1.35); l.push([tallo(0.022, h).rotateZ(az.entre(-0.16, 0.16)).rotateX(az.entre(-0.16, 0.16)), ['#6f8f3c', '#8aa54a', '#5b7a34'][i % 3], Math.cos(g) * r, h / 2, Math.sin(g) * r]); if (i % 4 === 0) l.push([new THREE.CylinderGeometry(0.045, 0.045, 0.2, 5), '#6e3f22', Math.cos(g) * r, h + 0.02, Math.sin(g) * r]); }
  return armar(l);
})();
/** Cómo se ve cada material: suelto, y cuántas unidades representa. Uno nuevo sale como bolsa. */
export const FORMAS: Record<string, { forma: THREE.BufferGeometry; unidades: number; carga: THREE.BufferGeometry }> = {
  hacha: { forma: HACHA, unidades: 1, carga: HACHA }, ramas: { forma: PALO, unidades: 1, carga: PALO }, piedra: { forma: CANTO, unidades: 1, carga: CANTO }, fibras: { forma: ATADO, unidades: 2, carga: ATADO }, bayas: { forma: CANASTO, unidades: 6, carga: BAYAS }, pescado: { forma: PEZ, unidades: 1, carga: PEZ },
};
export const formaDe = (m: string) => FORMAS[m] ?? { forma: BOLSA, unidades: 4, carga: BOLSA };
