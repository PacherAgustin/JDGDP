import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Azar } from '../sim/azar';
import { RUIDO, U } from './ambiente';
import { ATADO, ATADURA, CANASTO, CANTO, FONDO, FONDO_REFUGIO, HOJAS_CUMBRERA, HOJAS_TECHO, PAJA_TECHO, PALO, PALO_ARCO, PALO_S, POSTE, TABLA, TUERCE, cumbrera } from './piezas';
import type { Recursos } from './recursos';

/** Las mismas piezas de los edificios, con las mismas medidas, para los gráficos altos: recién hechas, limpias y con las uniones bien marcadas. */

/** De qué es cada parte. Tiene que coincidir con el dibujo de más abajo. */
const T = { corteza: 1, piedra: 2, tabla: 3, corte: 4, soga: 5, paja: 6, puntas: 7, hoja: 8, mimbre: 9, liso: 10 };
type Donde = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => [number, number];
/** "largo" dice sobre qué lado se estira la pieza (1 = x, 2 = y), para que la veta no se estire con ella. */
interface Trozo { g: THREE.BufferGeometry; color: string; de: number; donde?: Donde; largo?: number; }
function unir(l: Trozo[]): THREE.BufferGeometry {
  return mergeGeometries(l.map(({ g, color, de, donde, largo = 0 }) => {
    const b = g.index ? g.toNonIndexed() : g.clone(), p = b.getAttribute('position'), n = b.getAttribute('normal'), propio = b.getAttribute('uvh'), c = new THREE.Color(color), k = p.count, uv = new Float32Array(k * 3), col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { const [u, v] = propio ? [propio.getX(i), propio.getY(i)] : donde!(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)); uv.set([u, v, largo], i * 3); col.set([c.r, c.g, c.b], i * 3); }
    const s = new THREE.BufferGeometry(); for (const [q, a] of [['position', p], ['normal', n], ['color', new THREE.BufferAttribute(col, 3)], ['tela', new THREE.BufferAttribute(new Float32Array(k).fill(de), 1)], ['uvh', new THREE.BufferAttribute(uv, 3)]] as const) s.setAttribute(q, a as THREE.BufferAttribute); return s;
  }))!;
}
let az = new Azar(77), cerca = true;
/** Un tronco sobre x, de radio a (en -0,5) a b (en 0,5), con el borde del corte biselado y las dos caras cortadas. */
function tronco(a: number, b: number, lados: number, color: string, claro: string, caras: number[] = [-1, 1], dobla = false): Trozo[] {
  const perfil = [[a * 0.86, -0.5], [a, -0.493], ...(dobla ? [-0.3, -0.1, 0.12, 0.31] : cerca ? [-0.17, 0.17] : []).map((x) => [a + (b - a) * (x + 0.5), x]), [b, 0.493], [b * 0.86, 0.5]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(perfil, lados), p = g.getAttribute('position'), uv = g.getAttribute('uv'), v = new Float32Array(p.count * 2);
  // Un tronco nunca es un caño perfecto: apenas ondulado, igual en la costura.
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = uv.getX(i) * Math.PI * 2, k = 1 + 0.035 * Math.sin(t * 2 + y * 7) + 0.02 * Math.sin(t * 3 - y * 13); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); v.set([uv.getX(i) * 0.36, y], i * 2); }
  g.setAttribute('uvh', new THREE.BufferAttribute(v, 2)); g.rotateZ(-Math.PI / 2);
  return [{ g, color, de: T.corteza, largo: 1 }, ...caras.map((s): Trozo => ({ g: new THREE.CircleGeometry((s < 0 ? a : b) * 0.875, lados).rotateY((s * Math.PI) / 2).translate(s * 0.5, 0, 0), color: claro, de: T.corte, donde: (_x, y, z) => [y, z] }))];
}
const parar = (l: Trozo[]): Trozo[] => l.map((t) => { const g = t.g; g.rotateZ(Math.PI / 2).translate(0, 0.5, 0); return { ...t, largo: t.largo ? 2 : 0, donde: t.donde && ((x, _y, z) => [x, z]) }; });
const plano: Donde = (x, y, z, nx, ny, nz) => { const a = Math.abs(nx), b = Math.abs(ny), c = Math.abs(nz); return b >= a && b >= c ? [x, z] : a >= c ? [z, y] : [x, y]; };

/** Piedra partida a golpes: una bola a la que se le cortan caras, con los filos apenas redondeados. */
function piedra(): THREE.BufferGeometry {
  const g = mergeVertices((() => { const x = new THREE.IcosahedronGeometry(1, cerca ? 3 : 1); x.deleteAttribute('uv'); x.deleteAttribute('normal'); return x; })()), p = g.getAttribute('position'), caras: [THREE.Vector3, number][] = [], v = new THREE.Vector3();
  for (let i = 0; i < 13; i++) { const y = 1 - (2 * (i + 0.5)) / 13, r = Math.sqrt(1 - y * y), t = i * 2.39996 + az.entre(-0.3, 0.3); caras.push([new THREE.Vector3(Math.cos(t) * r, y, Math.sin(t) * r), az.entre(0.74, 0.92)]); }
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let s = 0; for (const [n, d] of caras) s += Math.pow(Math.max(0, v.dot(n)) / d, 15); v.multiplyScalar(0.192 / Math.pow(s + 0.3, 1 / 15)); p.setXYZ(i, v.x * 1.15, v.y * 0.86, v.z); }
  g.computeVertexNormals(); const s = g.toNonIndexed(), q = s.getAttribute('position'), uv = new Float32Array(q.count * 2), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  // Cada triángulo entero usa el mismo plano: así la foto no se corta en el medio.
  for (let i = 0; i < q.count; i += 3) { a.fromBufferAttribute(q, i); b.fromBufferAttribute(q, i + 1).sub(a); c.fromBufferAttribute(q, i + 2).sub(a); b.cross(c); for (let k = 0; k < 3; k++) uv.set(plano(q.getX(i + k), q.getY(i + k), q.getZ(i + k), b.x, b.y, b.z), (i + k) * 2); }
  s.setAttribute('uvh', new THREE.BufferAttribute(uv, 2)); return s;
}
/** Una hoja verdadera, acostada y con la punta hacia z positivo: nervadura hundida, bordes apenas levantados y la punta que cae. */
function hoja(ancho: number, largo: number, cae: number): THREE.BufferGeometry {
  const perfil: [number, number][] = cerca ? [[0, 0.16], [0.3, 1], [0.68, 0.74], [1, 0.02]] : [[0, 0.3], [0.42, 1], [1, 0.1]], pos: number[] = [], uv: number[] = [], idx: number[] = [];
  perfil.forEach(([t, w], f) => { for (const l of [-1, 0, 1]) { pos.push(l * w * ancho, 0.02 * Math.abs(l) * w + 0.028 * Math.sin(t * 2.6) - cae * t * t, (t - 0.5) * largo); uv.push(l * w, t); } if (f) for (const c of [0, 1]) { const a = (f - 1) * 3 + c, b = f * 3 + c; idx.push(a, b, a + 1, a + 1, b, b + 1); } });
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uvh', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
const VERDES = ['#506f30', '#5f7c36', '#47662b', '#587634', '#7a853f'], DORADOS = ['#c9a561', '#d2b06c', '#bd9853'];
const hojasTecho = () => {
  const l: Trozo[] = [{ g: new THREE.BoxGeometry(0.94, 0.03, 0.84), color: '#3d5424', de: T.liso, donde: plano }];
  const filas = cerca ? 5 : 4, porFila = cerca ? 10 : 6, k = 10 / porFila;
  for (let f = 0; f < filas; f++) for (let i = 0; i < porFila; i++) { const q = az.entre(0.34, 0.44); l.push({ g: hoja(az.entre(0.072, 0.09) * k, q * (5 / filas), 0.03).rotateZ(az.entre(-0.12, 0.12)).rotateX(az.entre(0.02, 0.17)).rotateY(az.entre(-0.42, 0.42)).translate(-0.5 + (i + 0.27 + (f % 2) * 0.46) * 0.1 * k, 0.075 - f * 0.012, 0.44 - (f * 1) / filas + az.entre(-0.06, 0.06)), color: VERDES[az.entero(5)], de: T.hoja }); }
  return unir(l);
};
const fondoRefugio = () => [0, 1, 2].map((n) => {
  const { ancho, alto } = FONDO, y0 = (n * alto) / 3, y1 = ((n + 1) * alto) / 3, en = (y: number) => ancho * (1 - y / alto), l: Trozo[] = [];
  l.push({ g: new THREE.ExtrudeGeometry(new THREE.Shape([[-en(y0), y0], [en(y0), y0], [en(y1), y1], [-en(y1), y1]].slice(0, n === 2 ? 3 : 4).map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.04, bevelEnabled: false }), color: '#3d5424', de: T.liso, donde: plano });
  for (let f = 0; f < 4; f++) { const y = y0 + ((f + 0.6) * (y1 - y0)) / 4, lado = en(y) - 0.05; for (let x = -lado; x <= lado + 0.01; x += cerca ? 0.11 : 0.18) l.push({ g: hoja(az.entre(0.07, 0.085) * (cerca ? 1 : 1.6), 0.34, 0.02).rotateX(Math.PI / 2 + az.entre(0.05, 0.14)).rotateZ(az.entre(-0.16, 0.16)).translate(x + az.entre(-0.02, 0.02), Math.max(0.13, y - 0.03), -0.045 - f * 0.004), color: VERDES[az.entero(5)], de: T.hoja }); }
  return unir(l);
});
/** Un paño de paja apretada, con el borde de abajo recién recortado: se ven las puntas de las cañas. */
const pajaTecho = () => {
  const g = new THREE.BoxGeometry(1, 1, 1, cerca ? 10 : 2, 1, cerca ? 4 : 2), p = g.getAttribute('position'), l: Trozo[] = [], alto = (x: number, k: number) => 0.115 - 0.05 * (1 - k) + 0.012 * Math.sin(x * 12.566) * k + 0.007 * Math.sin(x * 31.416 + k * 4);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = p.getZ(i) + 0.5, arriba = p.getY(i) > 0; p.setXYZ(i, x, arriba ? alto(x, k) : -0.035 - 0.01 * k, -0.56 + k * (arriba ? 1.24 : 1.17)); }
  g.computeVertexNormals(); const s = g.toNonIndexed(); s.computeVertexNormals();
  const q = s.getAttribute('position'), n = s.getAttribute('normal'), liso = new THREE.BufferGeometry(), punta = new THREE.BufferGeometry(), partes: [number[], number[]][] = [[[], []], [[], []]];
  for (let i = 0; i < q.count; i += 3) { if (n.getY(i) < -0.8) continue; /* la cara de abajo no se ve */ const c = partes[n.getZ(i) > 0.7 ? 1 : 0]; for (let k = i; k < i + 3; k++) { c[0].push(q.getX(k), q.getY(k), q.getZ(k)); c[1].push(n.getX(k), n.getY(k), n.getZ(k)); } }
  [liso, punta].forEach((b, i) => { b.setAttribute('position', new THREE.Float32BufferAttribute(partes[i][0], 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(partes[i][1], 3)); });
  l.push({ g: liso, color: '#c6a25e', de: T.paja, donde: (x, y, z, nx) => [Math.abs(nx) > 0.7 ? y : x, z] }, { g: punta, color: '#d8b878', de: T.puntas, donde: (x, y) => [x, y] });
  // Cañas sueltas que apenas asoman, para que el borde no parezca una tabla.
  for (let i = 0; i < (cerca ? 26 : 0); i++) { const x = -0.49 + (i / 25) * 0.98 + az.entre(-0.01, 0.01), largo = az.entre(0.3, 0.6), r = az.entre(0.0065, 0.011); l.push({ g: new THREE.CylinderGeometry(r, r, largo, 3, 1, true).rotateX(Math.PI / 2 + az.entre(0.03, 0.07)).rotateY(az.entre(-0.06, 0.06)).translate(x, alto(x, 0.9) + az.entre(-0.03, 0.006), 0.715 - largo / 2 + az.entre(-0.025, 0.02)), color: DORADOS[i % 3], de: T.liso, donde: (a, _b, c) => [a, c] }); }
  return unir(l);
};
/** Tres vueltas de soga alrededor de una pieza que corre sobre x. */
const vueltas = (r: number, x = 0, n = 3): Trozo[] => !cerca ? [{ g: new THREE.CylinderGeometry(r + 0.01, r + 0.01, 0.066, 6, 1, true).rotateZ(Math.PI / 2).translate(x, 0, 0), color: '#b89d6c', de: T.liso, donde: plano }] : Array.from({ length: n }, (_, i) => { const g = new THREE.TorusGeometry(r, 0.012, 4, 10), uv = g.getAttribute('uv'); g.setAttribute('uvh', new THREE.Float32BufferAttribute(Array.from({ length: uv.count }, (_q, k) => [uv.getX(k), uv.getY(k)]).flat(), 2)); g.rotateY(Math.PI / 2).translate(x + (i - (n - 1) / 2) * 0.022, 0, 0); return { g, color: '#cdb17c', de: T.soga }; });
const atado = () => {
  const l: Trozo[] = []; const n = cerca ? 24 : 8, g = cerca ? 1 : 1.9; for (let i = 0; i < n; i++) { const t = i * 2.4, r = 0.092 * Math.sqrt((i + 0.4) / n); l.push({ g: new THREE.CylinderGeometry(0.014 * g, 0.012 * g, az.entre(0.7, 0.8), cerca ? 4 : 3).rotateZ(Math.PI / 2 + az.entre(-0.05, 0.05)).rotateY(az.entre(-0.05, 0.05)).translate(0.03 + az.entre(-0.03, 0.03), Math.cos(t) * r, Math.sin(t) * r), color: ['#98a052', '#a8a65a', '#8b9548'][i % 3], de: T.liso, donde: (x, y, z) => [y + z, x] }); }
  return unir([...l, ...vueltas(0.104)]);
};
const canasto = () => {
  const lado = new THREE.LatheGeometry([[0.0, 0.0], [0.15, 0], [0.175, 0.07], [0.2, 0.14], [0.212, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), cerca ? 16 : 8), uv = lado.getAttribute('uv'), p = lado.getAttribute('position'); lado.setAttribute('uvh', new THREE.Float32BufferAttribute(Array.from({ length: uv.count }, (_, i) => [uv.getX(i), p.getY(i)]).flat(), 2));
  const l: Trozo[] = [{ g: lado, color: '#b98a4c', de: T.mimbre }], aro = new THREE.TorusGeometry(0.213, 0.017, cerca ? 5 : 3, cerca ? 16 : 8), q = aro.getAttribute('uv'); aro.setAttribute('uvh', new THREE.Float32BufferAttribute(Array.from({ length: q.count }, (_, i) => [q.getX(i) * 2.2, q.getY(i)]).flat(), 2)); l.push({ g: aro.rotateX(Math.PI / 2).translate(0, 0.2, 0), color: '#cfa261', de: T.soga });
  const n = cerca ? 20 : 9; for (let i = 0; i < n; i++) { const t = i * 2.4, r = 0.175 * Math.sqrt((i + 0.3) / n); l.push({ g: (cerca ? new THREE.IcosahedronGeometry(0.047, 0) : new THREE.OctahedronGeometry(0.075, 0)).translate(Math.cos(t) * r, 0.225 + 0.035 * (1 - r / 0.18) + az.entre(-0.008, 0.008), Math.sin(t) * r), color: ['#c22a45', '#2a1526', '#38497f', '#c8141f'][i % 4], de: T.liso, donde: plano }); }
  return unir(l);
};

/** El mismo tronco, torcido como en "piezas.ts". */
function curvo(cual: number): THREE.BufferGeometry { const g = unir(tronco(0.06, 0.047, cerca ? 10 : 6, '#8a5f3b', '#e0bd86', [-1, 1], true)), p = g.getAttribute('position'), n = g.getAttribute('normal'), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const x = p.getX(i), sube = -TUERCE[cual] * (cual === 1 ? Math.PI * Math.sin(x * Math.PI) : -2 * Math.PI * Math.cos(x * Math.PI * 2)); p.setY(i, p.getY(i) + TUERCE[cual] * (cual === 1 ? Math.cos(x * Math.PI) : Math.sin(x * Math.PI * 2))); if (Math.abs(n.getX(i)) < 0.7) { v.set(n.getX(i) - sube * n.getY(i), n.getY(i), n.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); } } return g; }
type Juego = Map<THREE.BufferGeometry, THREE.BufferGeometry>; const formas: (Juego | undefined)[] = [];
/** Qué pieza detallada reemplaza a cada una de las comunes, de cerca o de lejos. Se arman recién la primera vez que se piden. */
export function piezasFinas(deCerca = true): Juego {
  const cual = deCerca ? 0 : 1; if (formas[cual]) return formas[cual];
  az = new Azar(77); cerca = deCerca; const lados = cerca ? 10 : 6, m: Juego = (formas[cual] = new Map([[PALO, unir(tronco(0.06, 0.047, lados, '#8a5f3b', '#e0bd86'))], [PALO_ARCO, curvo(1)], [PALO_S, curvo(2)], [POSTE, unir(parar(tronco(0.075, 0.061, lados, '#8a5f3b', '#e0bd86', [1])))], [CANTO, unir([{ g: piedra(), color: '#b9b0a0', de: T.piedra }])],
    [TABLA, unir([{ g: cerca ? new RoundedBoxGeometry(1, 0.07, 0.196, 1, 0.011) : new THREE.BoxGeometry(1, 0.07, 0.196), color: '#c3935a', de: T.tabla, largo: 1, donde: (x, y, z, nx, ny) => (Math.abs(nx) > 0.7 ? [z, y * 0.2] : [Math.abs(ny) > 0.6 ? z : y + 0.3, x]) }])],
    [HOJAS_TECHO, hojasTecho()], [PAJA_TECHO, pajaTecho()], [ATADO, atado()], [CANASTO, canasto()], [ATADURA, unir(vueltas(0.07))]]));
  m.set(HOJAS_CUMBRERA, cumbrera(m.get(HOJAS_TECHO)!)); fondoRefugio().forEach((g, i) => m.set(FONDO_REFUGIO[i], g)); return m;
}

let hecho: THREE.MeshStandardMaterial | null = null;
/** Madera, piedra, paja y soga limpias y secas: color, relieve y brillo apagado propios de cada una. */
export function materialFino(r: Recursos): THREE.MeshStandardMaterial {
  if (hecho) return hecho;
  const mat = (hecho = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide })), t = (k: string) => ({ value: r.tex[k] });
  mat.customProgramCacheKey = () => 'piezasFinas';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uRuido: U.uRuido, uZoom: U.uZoom, tCorteza: t('corteza'), tCortezaN: t('corteza_n'), tPiedra: t('piedra'), tPiedraN: t('piedra_n'), tPaja: t('paja'), tPajaN: t('paja_n'), tVeta: t('veta') });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tela; attribute vec3 uvh; flat varying float vTela; flat varying vec3 vCual; varying vec2 vEn;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vTela = tela; vCual = vec3(0.5); vec2 estira = vec2(1.0);
      #ifdef USE_INSTANCING
        // Cada pieza toma la foto de otro lado y con un tono apenas distinto. Sale del lugar donde está, para que no cambie al sumar piezas.
        vCual = fract(sin(vec3(dot(instanceMatrix[3].xyz, vec3(12.99, 78.2, 37.7)), dot(instanceMatrix[3].xyz, vec3(39.3, 11.1, 83.1)), dot(instanceMatrix[3].xyz, vec3(73.1, 52.2, 9.7))))*4375.5);
        estira = uvh.z > 1.5 ? vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz)) : uvh.z > 0.5 ? vec2(length(instanceMatrix[2].xyz), length(instanceMatrix[0].xyz)) : vec2(1.0);
      #endif
      vEn = uvh.xy*estira;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      flat varying float vTela; flat varying vec3 vCual; varying vec2 vEn; uniform sampler2D tCorteza, tCortezaN, tPiedra, tPiedraN, tPaja, tPajaN, tVeta; ${RUIDO}
      vec3 enRelieve(vec3 n, vec2 uv, vec2 t) { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 a = dFdx(uv), b = dFdy(uv); vec3 p1 = cross(q1, n), p0 = cross(n, q0), T = p1*a.x + p0*b.x, B = p1*a.y + p0*b.y; float d = max(dot(T,T), dot(B,B)); return d == 0.0 ? n : normalize(n + (T*t.x + B*t.y)*inversesqrt(d)); }
      /** 1 si el dibujo entra en la pantalla y 0 si ya es más chico que un punto: evita que titile. */
      float seVe(float ciclos) { return 1.0 - smoothstep(0.25, 0.6, fwidth(ciclos)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 p = vEn, giro = vCual.xy*7.0, inclina = vec2(0.0); vec3 tono = diffuseColor.rgb; float k = 1.0, aspero = 0.9;
      if (vTela < 1.5) { // corteza limpia
        vec2 q = p*vec2(2.1, 0.95) + giro; vec3 f = texture2D(tCorteza, q).rgb; k = 0.62 + dot(f, vec3(0.3,0.55,0.15))*3.1; k = clamp(k, 0.45, 1.5); inclina = (texture2D(tCortezaN, q).xy*2.0 - 1.0)*1.15; aspero = 0.95;
      } else if (vTela < 2.5) { // piedra partida
        vec2 q = p*2.6 + giro; k = 0.55 + texture2D(tPiedra, q).r*0.9; k *= 0.94 + 0.12*ruido2(p*24.0 + giro); inclina = (texture2D(tPiedraN, q).xy*2.0 - 1.0)*0.9; tono *= mix(vec3(0.94,0.97,1.02), vec3(1.06,1.0,0.92), vCual.z); aspero = 0.84;
      } else if (vTela < 3.5) { // tabla cepillada
        vec2 q = vec2(p.x*1.15, p.y*0.42) + giro; float v = texture2D(tVeta, q).r; k = 0.72 + v*0.56; inclina.x = (texture2D(tVeta, q + vec2(0.004, 0.0)).r - v)*1.6; tono *= mix(vec3(0.93,0.90,0.86), vec3(1.07,1.05,1.0), vCual.z); aspero = 0.72;
      } else if (vTela < 4.5) { // corte fresco, con sus anillos
        float r = length(p + (vCual.xy - 0.5)*0.012), g = r*190.0 + ruido2(p*30.0 + giro)*1.6; k = 0.97 + 0.13*sin(g*6.2832)*seVe(g); k *= mix(1.0, 0.72, smoothstep(0.046, 0.066, r)); aspero = 0.8;
      } else if (vTela < 5.5) { // soga torcida
        float h = p.x*20.0 + p.y*2.0, w = sin(h*6.2832)*seVe(h); k = 0.88 + 0.24*w; inclina = vec2(cos(h*6.2832)*seVe(h)*0.5, 0.0);
      } else if (vTela < 6.5) { // paja peinada hacia abajo
        vec2 q = vec2(p.x*1.05 + (ruido2(p*vec2(3.0,2.0) + giro) - 0.5)*0.05, p.y*0.55) + giro; float v = texture2D(tPaja, q).r, v2 = texture2D(tPaja, q*vec2(2.3,1.7) + 0.4).r; k = 0.36 + v*0.80 + v2*0.52; inclina = (texture2D(tPajaN, q).xy*2.0 - 1.0)*vec2(1.1, 0.5); tono *= mix(vec3(0.96,0.94,0.88), vec3(1.05,1.03,1.0), vCual.z); aspero = 0.86; k *= mix(0.74, 1.0, smoothstep(-0.55, -0.05, p.y));
      } else if (vTela < 7.5) { // puntas de las cañas, recién cortadas
        vec2 q = p*vec2(62.0, 62.0); q.x += mod(floor(q.y), 2.0)*0.5; float d = length(fract(q) - 0.5), v = seVe(q.x); k = mix(0.82, mix(1.18, 0.38, smoothstep(0.28, 0.52, d))*(0.85 + 0.3*azar2(floor(q))), v);
      } else if (vTela < 8.5) { // hoja fresca: nervadura del medio y las que salen de ella
        float medio = 1.0 - smoothstep(0.03, 0.10, abs(p.x)), h = (p.y - abs(p.x)*0.32)*9.0, nervio = (1.0 - smoothstep(0.0, 0.16, abs(fract(h) - 0.5)))*seVe(h); k = 0.90 + 0.10*ruido2(p*vec2(7.0,12.0) + giro) + 0.26*medio + 0.13*nervio - 0.10*smoothstep(0.55, 1.0, abs(p.x)); inclina = vec2(-sign(p.x)*0.25, (fract(h) - 0.5)*0.35*seVe(h)); aspero = 0.62;
      } else if (vTela < 9.5) { // mimbre trenzado
        vec2 q = vec2(p.x*22.0, p.y*42.0); float w = sin(q.x*6.2832 + mod(floor(q.y), 2.0)*3.1416), f = fract(q.y) - 0.5, v = seVe(q.y); k = 0.92 + (0.20*w - 0.9*f*f*2.0)*v; inclina = vec2(cos(q.x*6.2832)*0.3, -f*1.2)*v;
      } else aspero = 0.7;
      diffuseColor.rgb = tono*k*(0.94 + 0.12*vCual.y);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = aspero;')
      .replace('#include <normal_fragment_maps>', 'if (dot(inclina, inclina) > 0.0) normal = enRelieve(normal, vEn, inclina);');
  };
  return mat;
}
