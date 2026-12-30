import * as THREE from 'three';
import datos from '../datos/ficha.json';
import type { Herida } from '../sim/cuerpo';
import type { Sexo } from '../sim/juego';
import { LADOS, LETRA, MEDIDAS } from './cuerpo';

/**
 * Las heridas dibujadas sobre el cuerpo. Cada una se proyecta en la piel y en la ropa desde el hueso de su parte hacia afuera, en la pose en que vienen las mallas: se mueve con el cuerpo y se ve igual en el mundo y en la hoja de heridas.
 * La ropa la tapa; si la herida la atravesó, la prenda queda cortada en ese lugar. Agregar una parte es un renglón en `partes` de `ficha.json`; agregar un tipo, su dibujo acá.
 */
export type Cara = 'frente' | 'espalda'; type V3 = THREE.Vector3;
export const TIPOS = ['aranazo', 'corte', 'golpe', 'mordida'] as const; const MAXIMO = 12;
export interface Parte { id: string; nombre: Record<Cara, string>; hueso: string; piel: Record<Cara, string>; i: number; d: (typeof datos.partes)[number] }
/** Las partes del cuerpo, las de los costados una por lado. */
export const PARTES: Parte[] = datos.partes.flatMap((d) => (d.par ? [1, 0] : [1]).map((i) => {
  const l = d.par ? LETRA[i] : '', dice = (n: string) => n.replace('{a}', i ? 'izquierda' : 'derecha').replace('{o}', i ? 'izquierdo' : 'derecho'); return { id: d.clave + l, nombre: { frente: dice(d.frente), espalda: dice(d.espalda) }, hueso: d.hueso + l, piel: { frente: dice(d.piel[0]), espalda: dice(d.piel[1]) }, i, d };
}));
/** Dónde está una parte en la pose de las mallas, y para dónde van el largo del hueso y el lado que se mira. */
export function lugarDe(p: Parte, sexo: Sexo, cara: Cara): { c: V3; largo: V3; afuera: V3 } {
  const P = MEDIDAS[sexo].puntos, s = p.d.par ? LADOS[p.i] : 0, en = (k: string) => { const q = P[k as keyof typeof P]; return new THREE.Vector3(q[0] * s, q[1], p.d.par ? q[2] : 0); }, a = en(p.d.de), b = en(p.d.a), c = a.clone().lerp(b, p.d.t);
  const [x, y, z] = p.d.mira, afuera = new THREE.Vector3(x * (s || 1), y, cara === 'frente' ? z : -z).normalize(), largo = a.sub(b); if (largo.lengthSq() < 1e-4 || !p.d.par) largo.set(0, 1, 0); largo.addScaledVector(afuera, -largo.dot(afuera)).normalize(); return { c, largo, afuera };
}

const U = { uHer: { value: Array.from({ length: MAXIMO * 4 }, () => new THREE.Vector4()) }, uHerN: { value: 0 }, tHer: { value: null as THREE.Texture | null }, /** En la hoja de heridas la piel quemada se marca más. */ uExamen: { value: 0 }, /** En las fotos de las hojas el dibujo va siempre fino, aunque el mundo se vea con píxeles grandes. */ uFino: { value: 0 } };
export const deHeridas = () => { U.tHer.value ??= laminas(); return U; }; export const EXAMEN = U.uExamen, FINO = U.uFino, CUANTAS = U.uHerN;
/** Pone las que tiene. "fuerza" de cada una: cuánto se nota, de 0 a 1. */
export function ponerHeridas(l: readonly Herida[], sexo: Sexo) {
  let n = 0; for (const h of l) {
    const p = PARTES.find((x) => x.id === h.parte), t = TIPOS.indexOf(h.que); if (!p || t < 0 || n >= MAXIMO) continue; const { c, largo, afuera } = lugarDe(p, sexo, h.cara), tam = p.d.tam, k = n * 4, m = U.uHer.value;
    // Dos iguales no quedan iguales: cada una va un poco girada, siempre para el mismo lado en la misma parte.
    let g = 0; for (const x of h.parte + h.que + h.cara) g = (g * 31 + x.charCodeAt(0)) % 997; largo.applyAxisAngle(afuera, (g / 997 - 0.5) * 0.9); const u = new THREE.Vector3().crossVectors(largo, afuera);
    m[k].set(u.x, u.y, u.z, -u.dot(c)).divideScalar(tam); m[k + 1].set(largo.x, largo.y, largo.z, -largo.dot(c)).divideScalar(tam); m[k + 2].set(afuera.x, afuera.y, afuera.z, -afuera.dot(c)).divideScalar(p.d.hondo); m[k + 3].set(t, h.fuerza, 128 / tam, 0); n++;
  }
  U.uHerN.value = n;
}
export const HERIDAS = /* glsl */ `
  uniform vec4 uHer[${MAXIMO * 4}]; uniform int uHerN; uniform sampler2D tHer; uniform float uExamen; uniform float uFino; uniform float uReal;
  /** El color de las heridas en ese punto, ya multiplicado por cuánto tapa. */
  vec4 heridas(vec3 p){
    bool fino = uReal > 0.5 || uFino > 0.5; vec4 r = vec4(0.0), q = vec4(p, 1.0); float px = length(fwidth(p));
    for (int i = 0; i < ${MAXIMO}; i++) { if (i >= uHerN) break;
      vec4 d = uHer[i*4 + 3]; vec3 s = vec3(dot(uHer[i*4], q), dot(uHer[i*4 + 1], q), dot(uHer[i*4 + 2], q)); if (abs(s.x) > 1.0 || abs(s.y) > 1.0 || s.z < 0.04 || s.z > 1.0) continue;
      vec4 t = textureLod(tHer, vec2((d.x + s.x*0.5 + 0.5)*${(1 / TIPOS.length).toFixed(4)}, s.y*0.5 + 0.5), clamp(log2(px*d.z), 0.0, fino ? 5.0 : 3.5))*d.y*smoothstep(0.04, 0.15, s.z); r = t + r*(1.0 - t.a); }
    // Con píxeles grandes el dibujo se promedia con la piel de al lado: se lo carga, para que no se pierda.
    return fino ? r : r*min(1.0/max(r.a, 0.001), 2.2);
  }`;

/** Los dibujos, uno al lado del otro. Lo que cortó la piel tapa del todo; lo de alrededor, inflamado, deja ver. */
function laminas(): THREE.Texture {
  const L = 256, c = document.createElement('canvas'); c.width = L * TIPOS.length; c.height = L; const x = c.getContext('2d')!; let s = 7; const az = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const mancha = (cx: number, cy: number, r: number, color: string, a: number) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${color},${a})`); g.addColorStop(0.55, `rgba(${color},${a * 0.6})`); g.addColorStop(1, `rgba(${color},0)`); x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); };
  /** Un tajo: fino en las puntas, curvo y con el borde irregular. */
  const tajo = (x0: number, y0: number, x1: number, y1: number, ancho: number, comba: number, color: string) => {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, N = 22, a: [number, number][] = [], b: [number, number][] = []; for (let i = 0; i <= N; i++) { const t = i / N, w = ancho * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.03)), 0.7) * (0.78 + 0.44 * az()), k = comba * Math.sin(Math.PI * t), px = x0 + dx * t + nx * k, py = y0 + dy * t + ny * k; a.push([px + (nx * w) / 2, py + (ny * w) / 2]); b.unshift([px - (nx * w) / 2, py - (ny * w) / 2]); }
    x.fillStyle = color; x.beginPath(); for (const [i, p] of [...a, ...b].entries()) if (i) x.lineTo(...p); else x.moveTo(...p); x.closePath(); x.fill();
  };
  const gota = (cx: number, cy: number, r: number, color = '#8e120d') => { x.fillStyle = color; x.beginPath(); x.ellipse(cx, cy, r, r * 1.15, 0, 0, 7); x.fill(); };
  TIPOS.forEach((t, i) => {
    x.save(); x.beginPath(); x.rect(i * L + 3, 3, L - 6, L - 6); x.clip(); x.translate(i * L, 0);
    if (t === 'aranazo') {
      const l = [[62, 48, 40, 172, 9], [100, 26, 80, 206, 12], [140, 30, 124, 222, 13], [180, 52, 168, 200, 9]]; for (const [a, b, c2, d] of l) for (let k = 0; k <= 6; k++) mancha(a + ((c2 - a) * k) / 6, b + ((d - b) * k) / 6, 30, '214,58,44', 0.2);
      for (const [a, b, c2, d, w] of l) { tajo(a, b, c2, d, w + 5, 9, 'rgba(196,44,32,.75)'); tajo(a, b, c2, d, w, 9, '#a31510'); tajo(a + 1, b + 14, c2 + 1, d - 14, w * 0.45, 9, '#560705'); } for (let k = 0; k < 9; k++) gota(52 + az() * 130, 60 + az() * 150, 1.5 + az() * 2.6);
    } else if (t === 'corte') {
      for (let k = 0; k <= 8; k++) mancha(74 + k * 13, 60 + k * 17, 44, '206,50,38', 0.24); tajo(66, 38, 186, 214, 44, 16, '#c4382a'); tajo(70, 46, 182, 208, 31, 16, '#8f100c'); tajo(76, 58, 176, 196, 16, 16, '#3f0403');
      for (const [a, b, h] of [[112, 128, 62], [138, 166, 58], [160, 196, 40]]) { tajo(a, b, a - 3, b + h, 9, 2, '#8f100c'); gota(a - 3, b + h - 3, 5.5, '#8f100c'); } x.strokeStyle = 'rgba(255,190,170,.75)'; x.lineWidth = 3; x.lineCap = 'round'; x.beginPath(); x.moveTo(86, 48); x.quadraticCurveTo(140, 96, 184, 184); x.stroke();
    } else if (t === 'golpe') {
      mancha(128, 128, 116, '176,150,52', 0.62); for (let k = 0; k < 9; k++) mancha(128 + (az() - 0.5) * 84, 128 + (az() - 0.5) * 84, 44 + az() * 26, k % 2 ? '92,38,104' : '64,42,112', 0.5); for (let k = 0; k < 6; k++) mancha(128 + (az() - 0.5) * 60, 128 + (az() - 0.5) * 60, 26, '132,28,62', 0.5);
      x.globalCompositeOperation = 'destination-in'; x.fillStyle = 'rgba(0,0,0,.64)'; x.fillRect(0, 0, L, L); // un golpe no corta: nunca llega a tapar del todo, y la ropa queda sana
    } else {
      mancha(128, 128, 116, '204,52,40', 0.7); for (const lado of [-1, 1]) for (let k = 0; k < 6; k++) { const g = (k / 5 - 0.5) * 2.1, cx = 128 + Math.sin(g) * 78, cy = 128 + lado * Math.cos(g) * (70 + az() * 6), r = k === 0 || k === 5 ? 11 : k === 1 || k === 4 ? 17 : 11; mancha(cx, cy, r * 2.3, '150,20,16', 0.7); tajo(cx, cy - lado * r, cx, cy + lado * r * 1.2, r * 1.25, 0, '#a01510'); tajo(cx, cy - lado * r * 0.6, cx, cy + lado * r * 0.7, r * 0.75, 0, '#3f0403'); if (r > 9) { tajo(cx, cy + 4, cx - 2, cy + 40, 7, 2, '#8f100c'); gota(cx - 2, cy + 38, 4.5, '#8f100c'); } }
    }
    x.restore();
  });
  const r = new THREE.CanvasTexture(c); r.colorSpace = THREE.SRGBColorSpace; r.premultiplyAlpha = true; r.minFilter = THREE.LinearMipmapLinearFilter; r.magFilter = THREE.LinearFilter; r.generateMipmaps = true; return r;
}
