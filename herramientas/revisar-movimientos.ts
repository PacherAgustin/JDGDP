/**
 * Revisa los movimientos del personaje sin dibujarlos: arma cientos de situaciones al azar (velocidades, ángulos, giros, saltos, piedras, techo, agua, trabajos) y en cada cuadro mide
 * lo que se vería mal: pies que patinan o se hunden, piernas y brazos que no llegan, rodillas para atrás, partes que se atraviesan y tirones.
 * Cuatro de cada diez llevan bolsa, mochila o las dos; con BOLSAS=1, todas.
 * Uso: npx tsx herramientas/revisar-movimientos.ts [cuántas] [parte] [de cuántas partes] [solo este tipo]. Con DETALLE=número muestra esa sola, cuadro por cuadro.
 */
import * as THREE from 'three';
import { Azar } from '../src/sim/azar';
import { construccion, LLEVAR, VIDA } from '../src/sim/cosas';
import { montonDe } from '../src/sim/inventario';
import { Juego, type Orden } from '../src/sim/juego';
import { pisable } from '../src/sim/bordes';
import { claveDe, Mundo } from '../src/sim/mundo';
import { motivo, totalPiezas } from '../src/sim/obras';
import { TICKS } from '../src/sim/reloj';
import { Ademanes } from '../src/vista/descanso';
import { Obras } from '../src/vista/obras';
import { sueloDe } from '../src/vista/pasos';
import { Personaje } from '../src/vista/personaje';
import { RATOS, Ratos } from '../src/vista/ratos';
import type { Recursos } from '../src/vista/recursos';

const [cuantas = 200, parte = 0, partes = 1] = process.argv.slice(2, 5).map(Number), solo = process.argv[5], uno = process.env.DETALLE ? Number(process.env.DETALLE) : null;
const textura = new THREE.Texture(), nada = new Proxy({}, { get: () => textura }), formas = new Proxy({}, { get: () => new THREE.BoxGeometry(0.1, 0.1, 0.1) }), r = { tex: nada, geo: formas } as unknown as Recursos;
const mundo = new Mundo(7), LADO = ['D', 'I'] as const, A = new THREE.Vector3(), B = new THREE.Vector3();
/** El suelo como se dibuja: una grilla de 80 centímetros con todo parejo entre punto y punto. */
const grilla = new Map<string, number>(), G = 0.8, punto = (i: number, k: number) => { const c = `${i},${k}`; let v = grilla.get(c); if (v === undefined) grilla.set(c, (v = mundo.altura(i * G, k * G))); return v; };
const altura = (e: number, s: number) => { const x = e / G, y = s / G, i = Math.floor(x), k = Math.floor(y), u = x - i, v = y - k; return (punto(i, k) * (1 - u) + punto(i + 1, k) * u) * (1 - v) + (punto(i, k + 1) * (1 - u) + punto(i + 1, k + 1) * u) * v; };
const TIPOS = ['camina', 'pisa chicas', 'trota', 'esprinta', 'progresivo', 'costado', 'atras', 'gira la vista', 'zigzag', 'media vuelta', 'arranca y frena', 'salta quieto', 'salta caminando', 'salta trotando', 'salta esprintando', 'salta de costado', 'salta seguido', 'sube y baja', 'sube y camina', 'sube corriendo', 'pasa una mediana', 'salta desde arriba', 'refugio', 'al aire', 'descansa', 'techo', 'hace techo', 'agua', 'junta', 'golpea', 'cargado', 'cansado', 'se sienta en el suelo', 'se sienta en algo', 'se acuesta', 'junto al fuego', 'sale del agua', 'sol de frente', 'agachado', 'agachado quieto', 'agachado salta'] as const;
type Tipo = (typeof TIPOS)[number];
interface Falla { que: string; cuanto: number; t: number }
/** Hasta dónde se acepta cada cosa. En metros, radianes o metros por segundo de un cuadro al otro. */
const TOPE: Record<string, number> = { 'patina': 0.06, 'se hunde': 0.06, 'flota': 0.1, 'pierna corta': 0.06, 'brazo corto': 0.1, 'rodilla para atrás': 0.25, 'tobillos encimados': 0.045, 'rodillas encimadas': 0.05, 'mano en el cuerpo': 0.03, 'mano en la pierna': 0.03, 'tirón de cadera': 1.6, 'tirón de cabeza': 2.5, 'tirón de mano': 4.2, 'tirón de pie': 6, 'tirón de rodilla': 6.5, 'gira de golpe': 0.35, 'cadera lejos': 0.35, 'pie en el aire': 0.7, 'número roto': 0, 'mano en la bolsa': 0.03, 'mano en la mochila': 0.02, 'codo en la mochila': 0.03, 'bolsa en el suelo': 0.03, 'mochila en el suelo': 0.03 };
/** Con ESTRICTO=1, los límites del principio: marcan también lo que casi no se ve. */
if (process.env.ESTRICTO) Object.assign(TOPE, { 'patina': 0.03, 'pierna corta': 0.03, 'flota': 0.07, 'brazo corto': 0.05, 'tirón de cadera': 1.1, 'tirón de cabeza': 1.7, 'tirón de rodilla': 4.5 });

/** Con TANDA=número, otras situaciones al azar. */ const TANDA = Number(process.env.TANDA ?? 0) * 104729;

function lugar(az: Azar, j: Juego, agua = false): [number, number] { for (let i = 0; i < 4000; i++) { const e = (az.sig() - 0.5) * 160, s = (az.sig() - 0.5) * 160, h = mundo.altura(e, s); if (agua ? h < -0.3 && h > -0.9 : h > 0.15 && j.libre(e, s)) return [e, s]; } throw new Error('sin lugar'); }
const mover = (rumbo: number | null, paso: 1 | 2 | 3 = 1, fuerza = 8): Orden => ({ tipo: 'mover', rumbo: rumbo === null ? null : ((Math.round(rumbo) % 128) + 128) % 128, paso, fuerza });
/** Algo que se mira en cada tick, para ordenar en el momento justo. */ let vigila: (() => void) | null = null; /** El movimiento al azar que tiene que hacer, y desde cuándo. */ let rato: Ratos['fuerza'] = null, desdeCuando = 0; const raiz2 = Math.hypot;
/** Arma una situación: la partida lista y qué se ordena en cada momento. */
function armar(n: number) {
  const az = new Azar(n * 7919 + 13 + TANDA), tipo: Tipo = solo ? (solo as Tipo) : TIPOS[n % TIPOS.length], j = new Juego(7, az.sig() < 0.5 ? 'mujer' : 'hombre', mundo, tipo === 'cansado' ? 'normal' : 'paseo'), p = j.persona, l: [number, Orden][] = [], R = az.sig() * 128, en = (t: number, o: Orden) => l.push([t, o]); let dura = 6; vigila = null; rato = null; desdeCuando = 0;
  const pon = (e: number, s: number) => { p.este = p.antesEste = e; p.sur = p.antesSur = s; }; pon(...lugar(az, j, tipo === 'agua')); p.mira = p.antesMira = az.sig() * 6.283; const paso = (az.sig() < 0.4 ? 1 : az.sig() < 0.6 ? 2 : 3) as 1 | 2 | 3, f = az.entero(9);
  if (tipo === 'camina') { en(0.2, mover(R, 1, f)); en(3, mover(R + az.entero(40) - 20, 1, az.entero(9))); en(5, mover(null)); }
  else if (tipo === 'trota' || tipo === 'esprinta') { const q = tipo === 'trota' ? 2 : 3; en(0.2, mover(R, q, f)); en(2.5, mover(R + az.entero(50) - 25, q, az.entero(9))); en(4.6, mover(null)); }
  else if (tipo === 'progresivo') for (let i = 0; i < 12; i++) en(0.2 + i * 0.4, mover(R, i < 5 ? 1 : i < 8 ? 2 : 3, (i * 3) % 9));
  else if (tipo === 'costado' || tipo === 'atras') { en(0, { tipo: 'mirar', rumbo: ((Math.round(R + (tipo === 'atras' ? 64 : az.sig() < 0.5 ? 32 : -32) + az.entero(16) - 8) % 128) + 128) % 128 } as Orden); en(0.3, mover(R, paso, f)); en(3, mover(R + az.entero(64) - 32, paso, az.entero(9))); en(5, mover(null)); }
  else if (tipo === 'gira la vista') { en(0.2, mover(R, paso, f)); for (let i = 0; i < 8; i++) en(0.6 + i * 0.6, { tipo: 'mirar', rumbo: az.entero(128) } as Orden); }
  else if (tipo === 'zigzag') for (let i = 0; i < 14; i++) en(0.2 + i * 0.38, mover(R + (i % 2 ? 22 : -22) + az.entero(10), paso, f));
  else if (tipo === 'media vuelta') for (let i = 0; i < 5; i++) en(0.2 + i * 1.1, mover(R + i * 64, paso, f));
  else if (tipo === 'arranca y frena') for (let i = 0; i < 10; i++) en(0.2 + i * 0.5 + az.sig() * 0.2, i % 2 ? mover(null) : mover(R + az.entero(30), paso, az.entero(9)));
  else if (tipo.startsWith('salta') && tipo !== 'salta desde arriba') {
    const q = tipo === 'salta quieto' ? null : R, v = tipo === 'salta esprintando' ? 3 : tipo === 'salta trotando' ? 2 : tipo === 'salta caminando' ? 1 : paso; if (tipo === 'salta de costado') en(0, { tipo: 'mirar', rumbo: ((Math.round(R + 20 + az.entero(80)) % 128) + 128) % 128 } as Orden); if (q !== null) en(0.1, mover(q, v, f));
    const t = 1 + az.sig(); en(t, { tipo: 'saltar' }); if (tipo === 'salta seguido') for (let i = 1; i < 5; i++) en(t + i * (0.55 + az.sig() * 0.5), { tipo: 'saltar' }); else if (az.sig() < 0.5) en(t + 0.2 + az.sig() * 0.3, mover(az.sig() < 0.5 ? null : R + az.entero(80) - 40, v, f)); en(t + 2.2, { tipo: 'saltar' }); dura = t + 3.6;
  } else if (tipo === 'sube y baja' || tipo === 'sube y camina' || tipo === 'sube corriendo' || tipo === 'pasa una mediana' || tipo === 'salta desde arriba') {
    // Se sube con el salto, de frente a la piedra; las medianas las pasa por encima.
    const media = tipo === 'pasa una mediana', lejos = tipo === 'sube corriendo' ? 3.4 : media ? 0.9 : 0.45, rocas: { e: number; s: number; r: number; a: Record<string, unknown> }[] = []; for (let zy = -4; zy < 4; zy++) for (let zx = -4; zx < 4; zx++) for (const c of mundo.zona(zx, zy).piedras) if (mundo.altura(c.este, c.sur) > 0 && (media ? c.escala > 0.45 : c.escala > 1.5)) rocas.push({ e: c.este, s: c.sur, r: c.radio, a: { de: 'piedras', zona: claveDe(zx, zy), id: c.id, este: c.este, sur: c.sur } });
    const D = j as unknown as { piedraDelante(g: number, tope: number): { alto: number; d: number } | null };
    for (let i = 0; i < 4000; i++) {
      const q = rocas[az.entero(rocas.length)], g = az.sig() * 6.283, d = q.r + lejos + az.sig() * 0.3, e = q.e + Math.sin(g) * d, s = q.s + Math.cos(g) * d; if (!j.libre(e, s)) continue; pon(e, s); p.mira = p.antesMira = Math.atan2(q.e - e, q.s - s); const h = D.piedraDelante(p.mira, lejos + 0.8); if (!h || (media ? h.alto < 0.3 || h.alto > 0.6 : h.alto < 0.64 || h.alto > 2.4)) continue; const va = ((Math.PI - p.mira) / (2 * Math.PI)) * 128;
      if (media) { en(0.6, mover(va, paso, f)); en(paso === 3 ? 2.2 : 5, mover(null)); vigila = () => { if (raiz2(p.ve, p.vs) > 1 && (D.piedraDelante(p.mira, 1.5)?.d ?? 9) < [0, 0.45, 0.8, 1.2][paso]) { j.ordenar({ tipo: 'saltar' }); vigila = null; } }; } else if (tipo === 'sube corriendo') { en(0.5, mover(va, 3, 8)); en(3.5, mover(null)); vigila = () => { if (raiz2(p.ve, p.vs) > 3 && (D.piedraDelante(p.mira, 1.5)?.d ?? 9) < 1.4) { j.ordenar({ tipo: 'saltar' }); vigila = null; } }; } else en(0.6, { tipo: 'saltar' });
      if (tipo === 'sube y baja') en(5.2, { tipo: 'hacer', que: 'bajar', a: q.a } as unknown as Orden); break;
    }
    if (tipo === 'sube y camina') en(5.2, mover(R, 1, f)); if (tipo === 'salta desde arriba') { en(5.1, mover(R, 1, f)); en(5.3 + az.sig() * 0.4, { tipo: 'saltar' }); } dura = tipo === 'sube corriendo' || media ? 6.5 : 9.5;
  } else if (tipo === 'pisa chicas') {
    const l: [number, number][] = []; for (let zy = -4; zy < 4; zy++) for (let zx = -4; zx < 4; zx++) for (const c of mundo.zona(zx, zy).piedras) if (pisable(c) && c.escala > 0.4) l.push([c.este, c.sur]);
    for (let i = 0; i < 4000; i++) { const q = l[az.entero(l.length)], g = az.sig() * 6.283, c = (az.sig() - 0.5) * 0.3, d = 1.6 + az.sig(), e = q[0] + Math.sin(g) * d + Math.cos(g) * c, s = q[1] + Math.cos(g) * d - Math.sin(g) * c; if (!j.libre(e, s) || altura(e, s) < 0.1) continue; pon(e, s); p.mira = p.antesMira = g + Math.PI; en(0.5, mover((-g / 6.283) * 128, paso, f)); if (az.sig() < 0.4) en(0.5 + (d + az.sig() * 0.3) / [1, 1.6, 3.3, 5][paso], mover(null)); else en(4, mover(null)); break; }
  } else if (tipo === 'refugio') {
    // Entra en cuclillas, se acuesta, y sale.
    const o = { id: 3, clave: 'refugio', este: 0, sur: 0, orientacion: (['sur', 'norte', 'este', 'oeste'] as const)[az.entero(4)], hechas: totalPiezas(construccion('refugio')) } as never as Juego['obras'][number]; let bien = false; for (let i = 0; i < 300 && !bien; i++) { const [e, s] = lugar(az, j); bien = !motivo(mundo, [], 'refugio', o.orientacion, e, s, { este: e, sur: s + 9 }); for (let a = 0; a < 12; a++) if (!j.libre(e + Math.sin(a) * 2.6, s + Math.cos(a) * 2.6)) bien = false; o.este = e; o.sur = s; }
    j.obras.push(o); const g = az.sig() * 6.283; pon(o.este + Math.sin(g) * 2.4, o.sur + Math.cos(g) * 2.4); j.cuerpo.energia = 25; en(0.2, { tipo: 'hacer', que: 'dormir', a: { de: 'obras', id: 3, este: o.este, sur: o.sur } } as unknown as Orden); dura = 18; en(11 + az.sig() * 2, mover(R, 1, f));
  } else if (tipo === 'al aire') { j.inv.barra[0] = { que: 'hacha', n: 1 }; j.mano = 0; const largo = az.sig() < 0.5; en(0.4, { tipo: 'usar', rumbo: ((Math.round(R) % 128) + 128) % 128 } as Orden); if (largo && az.sig() < 0.5) en(2.4, { tipo: 'usar', rumbo: ((Math.round(R + az.entero(80) - 40) % 128) + 128) % 128 } as Orden); en(largo ? 4.6 : 0.5, { tipo: 'usar', rumbo: null } as Orden); if (az.sig() < 0.4) en(largo ? 4.8 : 0.9, mover(R, paso, f)); }
  else if (tipo === 'descansa') {
    // Los movimientos al azar de cuando no hace nada, de a uno; se cortan solos o porque se ordena algo.
    const como = (['parado', 'piso', 'echado'] as const)[az.entero(3)], cuales = RATOS.filter((x) => x.como.includes(como)), q = cuales[az.entero(cuales.length)]; rato = { clave: q.clave, lado: az.sig() < 0.5 ? 0 : 1, az: az.sig() }; if (como === 'piso') en(1, { tipo: 'gesto', cual: 'sentarse' }); if (como === 'echado') en(1, { tipo: 'gesto', cual: 'acostarse' }); const t = como === 'parado' ? 2.6 : como === 'piso' ? 6 : 9; desdeCuando = t - 2; en(t + 1 + az.sig() * 4, az.sig() < 0.7 ? mover(R, paso, f) : { tipo: 'saltar' }); dura = t + 8;
  } else if (tipo === 'techo' || tipo === 'hace techo') {
    const o = { id: 3, clave: 'refugio', este: p.este, sur: p.sur, orientacion: (['sur', 'norte', 'este', 'oeste'] as const)[az.entero(4)], hechas: 0 } as never as Juego['obras'][number]; let bien = false; for (let i = 0; i < 300 && !bien; i++) { const [e, s] = lugar(az, j); bien = !motivo(mundo, [], 'refugio', o.orientacion, e, s, { este: e, sur: s + 9 }); /* la misma regla del juego */ for (let a = 0; a < 12; a++) if (!j.libre(e + Math.sin(a) * 2.6, s + Math.cos(a) * 2.6)) bien = false; o.este = e; o.sur = s; }
    o.hechas = tipo === 'techo' ? totalPiezas(construccion('refugio')) : 14 + az.entero(13); j.obras.push(o); const g = az.sig() * 6.283; pon(o.este + Math.sin(g) * 2.5, o.sur + Math.cos(g) * 2.5); j.inv.barra = Array.from({ length: LLEVAR.barra.lugares }, (_, i) => ({ que: i % 2 ? 'fibras' : 'ramas', n: montonDe(i % 2 ? 'fibras' : 'ramas') }));
    en(0.1, { tipo: 'hacer', que: tipo === 'techo' ? 'trepar' : 'construir', a: { de: 'obras', id: 3, este: o.este, sur: o.sur } } as unknown as Orden); dura = tipo === 'techo' ? 14 : 18; if (tipo === 'techo') { en(8.5, mover(R, 1, f)); if (az.sig() < 0.5) en(9.2, { tipo: 'saltar' }); }
  } else if (tipo === 'agua') { en(0.2, mover(R, paso, f)); en(2, { tipo: 'saltar' }); en(3, mover(R + 40, paso, f)); en(4.5, mover(null)); dura = 7; }
  else if (tipo === 'junta') { en(0.2, { tipo: 'mano' }); en(3, { tipo: 'mano' }); en(4.5, mover(R, 1, f)); }
  else if (tipo === 'golpea') { j.inv.barra[0] = { que: 'hacha', n: 1 }; j.mano = 0; en(0.3, { tipo: 'usar', rumbo: ((Math.round(R) % 128) + 128) % 128 } as Orden); en(2.5, mover(R + 30, 1, f)); en(4.5, { tipo: 'usar', rumbo: null } as Orden); }
  else if (tipo === 'cargado') { j.inv.barra = Array.from({ length: LLEVAR.barra.lugares }, () => ({ que: 'piedra', n: montonDe('piedra') })); en(0.2, mover(R, paso, f)); en(2, { tipo: 'saltar' }); en(4, mover(R + 50, paso, f)); }
  else if (tipo === 'se sienta en el suelo' || tipo === 'se sienta en algo') {
    let a: Record<string, unknown> | null = null; if (tipo === 'se sienta en algo') { const que = (['caidos', 'tocones', 'piedras'] as const)[az.entero(3)], q: { a: Record<string, unknown>; r: number }[] = []; for (let zy = -4; zy < 4; zy++) for (let zx = -4; zx < 4; zx++) { const z = mundo.zona(zx, zy); for (const c of que === 'caidos' ? z.caidos : que === 'piedras' ? z.piedras : z.arboles) q.push({ a: { de: que, zona: claveDe(zx, zy), id: c.id, este: c.este, sur: c.sur }, r: c.radio }); }
      for (let i = 0; i < 400 && !a; i++) { const c = q[az.entero(q.length)], g = az.sig() * 6.283, d = c.r + 0.6 + az.sig() * 1.5, e = (c.a.este as number) + Math.sin(g) * d, s = (c.a.sur as number) + Math.cos(g) * d; if (!j.libre(e, s) || mundo.altura(e, s) < 0.1) continue; pon(e, s); if (j.posibles(c.a as never).some((x) => x.que === 'sentarse' && !x.falta)) a = c.a; } }
    const t = 0.3 + az.sig(); if (az.sig() < 0.3) j.inv.barra[0] = { que: ['piedra', 'ramas', 'hacha'][az.entero(3)], n: 1 }; en(t, (a ? { tipo: 'hacer', que: 'sentarse', a } : { tipo: 'gesto', cual: 'sentarse' }) as unknown as Orden);
    if (az.sig() < 0.3) en(t + 0.4 + az.sig() * 1.6, mover(R, 1, f)); /* se arrepiente */ else en(t + 6, az.sig() < 0.5 ? mover(R, paso, f) : az.sig() < 0.5 ? { tipo: 'saltar' } : { tipo: 'mano' }); dura = t + 8.5;
  } else if (tipo === 'se acuesta') {
    // De parado o de sentado; se arrepiente, se incorpora, se duerme o se levanta de una.
    let t = 0.3 + az.sig(); if (az.sig() < 0.3) j.inv.barra[0] = { que: ['piedra', 'ramas', 'hacha'][az.entero(3)], n: 1 }; if (az.sig() < 0.4) { en(t, { tipo: 'gesto', cual: 'sentarse' }); t += 3.5; } en(t, { tipo: 'gesto', cual: 'acostarse' });
    const q = az.sig(); if (q < 0.2) t += 0.3 + az.sig() * 1.6; else { t += 4; if (q < 0.45) { en(t, { tipo: 'gesto', cual: 'sentarse' }); t += 2.5; } else if (q < 0.6) { j.cuerpo.energia = 30; en(t, { tipo: 'gesto', cual: 'dormir' }); t += 1; } } en(t, az.sig() < 0.6 ? mover(R, paso, f) : az.sig() < 0.5 ? { tipo: 'saltar' } : { tipo: 'gesto', cual: 'pararse' }); dura = t + 2.8;
  } else if (tipo === 'agachado') {
    // Se agacha y se para andando, dobla, va de costado, frena.
    if (az.sig() < 0.4) en(0, { tipo: 'mirar', rumbo: az.entero(128) } as Orden); if (az.sig() < 0.3) { j.inv.barra[0] = { que: 'hacha', n: 1 }; j.mano = 0; } if (az.sig() < 0.5) { en(0.2, { tipo: 'agachar' }); en(0.8, mover(R, paso, f)); } else { en(0.2, mover(R, paso, f)); en(1.2, { tipo: 'agachar' }); } en(2.6, mover(R + az.entero(80) - 40, paso, az.entero(9))); en(4, az.sig() < 0.5 ? mover(null) : { tipo: 'agachar' }); en(5.2, { tipo: 'agachar' }); dura = 6.5;
  } else if (tipo === 'agachado quieto') {
    const cuales = RATOS.filter((x) => x.como.includes('agachado')), q = cuales[az.entero(cuales.length)]; rato = { clave: q.clave, lado: az.sig() < 0.5 ? 0 : 1, az: az.sig() }; en(0.2, { tipo: 'agachar' }); desdeCuando = 1; const t = 4 + az.sig() * 4; en(t, az.sig() < 0.6 ? mover(R, paso, f) : az.sig() < 0.5 ? { tipo: 'agachar' } : { tipo: 'gesto', cual: az.sig() < 0.5 ? 'sentarse' : 'acostarse' }); dura = t + 4;
  } else if (tipo === 'agachado salta') { en(0.2, { tipo: 'agachar' }); if (az.sig() < 0.6) en(0.9, mover(R, paso, f)); en(2.2 + az.sig(), { tipo: 'saltar' }); dura = 5; }
  else if (tipo === 'junto al fuego') {
    for (let i = 0; i < 300; i++) { const [e, s] = lugar(az, j), g = az.sig() * 6.283, d = 1.2 + az.sig() * 0.5; if (!j.libre(e + Math.sin(g) * d, s + Math.cos(g) * d) || Math.abs(mundo.altura(e, s) - mundo.altura(e + Math.sin(g) * d, s + Math.cos(g) * d)) > 0.2) continue; j.obras.push({ id: 3, clave: 'fogata', este: e, sur: s, orientacion: 'sur', hechas: totalPiezas(construccion('fogata')), lena: 1e6 } as never); pon(e + Math.sin(g) * d, s + Math.cos(g) * d); p.mira = p.antesMira = g + Math.PI + (az.sig() - 0.5) * 1.8; break; }
    if (az.sig() < 0.3) j.inv.barra[0] = { que: 'ramas', n: 1 }; if (az.sig() < 0.5) en(0.4, { tipo: 'gesto', cual: 'sentarse' }); const corta = az.sig() < 0.5; en(corta ? 2 + az.sig() * 3 : 13, mover(R, paso, f)); dura = corta ? 8 : 15;
  } else if (tipo === 'sale del agua') {
    let g = 0; for (let i = 0; i < 90000; i++) { const e = (az.sig() - 0.5) * 180, s = (az.sig() - 0.5) * 180; g = az.sig() * 6.283; if (mundo.altura(e, s) > -0.8 || mundo.altura(e, s) < -1.6 || mundo.altura(e + Math.sin(g) * 3.4, s + Math.cos(g) * 3.4) < 0.15) continue; let bien = true; for (let d = 0.5; d < 6; d += 0.5) if (!j.libre(e + Math.sin(g) * d, s + Math.cos(g) * d) && mundo.altura(e + Math.sin(g) * d, s + Math.cos(g) * d) > -0.5) bien = false; if (bien) { pon(e, s); break; } }
    j.cuerpo.mojado = 1; p.mira = p.antesMira = g; en(0.1, mover(((Math.PI - g) / (2 * Math.PI)) * 128, paso, 8)); const para = paso === 1 ? 6 : 4.5; en(para, mover(null)); dura = para + 6; if (az.sig() < 0.4) en(para + 0.8 + az.sig() * 3.5, mover(R, paso, f));
  } else if (tipo === 'sol de frente') { j.tick = 2500; p.mira = p.antesMira = 1.4 + (az.sig() - 0.5) * 1.1; if (az.sig() < 0.3) j.inv.barra[0] = { que: 'ramas', n: 1 }; const corta = az.sig() < 0.5; en(corta ? 2.4 + az.sig() * 2.5 : 7, mover(R, paso, f)); dura = 8.5; }
  else if (tipo === 'cansado') { j.cuerpo.aliento = 12; j.cuerpo.energia = 25; en(0.2, mover(R, 3, 8)); en(3, { tipo: 'saltar' }); en(4.5, mover(null)); }
  return { tipo, j, l: l.sort((a, b) => a[0] - b[0]), dura, fps: [60, 60, 45, 30][az.entero(4)], paso, f };
}
const hasta = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => { let m = 9; for (let i = 0; i <= 6; i++) for (let k = 0; k <= 6; k++) m = Math.min(m, A.lerpVectors(a, b, i / 6).distanceTo(B.lerpVectors(c, d, k / 6))); return m; };

/** Armar los cuerpos tarda: se arman una vez, y para cada situación todo lo que recuerdan vuelve a como estaba. */
const w = new Personaje(sueloDe(() => mundo, altura), r), W = w as any;
const simple = (v: unknown) => v === null || typeof v !== 'object' || Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype, DEJAR = ['figuras', 'enAgua', 'piso', 'suelo', 'pisadas', 'cayendo'], DE_CERO = Object.fromEntries(Object.entries(W).filter(([k, v]) => typeof v !== 'function' && simple(v) && !DEJAR.includes(k)).map(([k, v]) => [k, JSON.stringify(v)]));
const renglones: [number, string][] = [];
function revisar(n: number) {
  for (const [k, v] of Object.entries(DE_CERO)) W[k] = v === undefined ? undefined : JSON.parse(v as string); for (const f of Object.values(W.figuras) as any[]) { f.pasos.soltar(); f.enlace.cortar(); f.pelo.actualizar = () => {}; }
  W.ademanes = new Ademanes(); const adorno = new Azar(n + 5); Math.random = () => adorno.sig(); const cuales = new Set<string>();
  const { tipo, j, l, dura, fps, paso, f: fuerza } = armar(n), cuelga = new Azar(n + 991); if (process.env.BOLSAS || cuelga.sig() < 0.4) { const k = cuelga.entero(3); if (k !== 1) j.inv.puestas.push({ id: 901, clave: 'bolsa', uso: 0, partes: [[]] }); if (k !== 0) j.inv.puestas.push({ id: 902, clave: 'mochila', uso: 0, partes: [[]] }); }
  const p = j.persona, F = W.figuras[p.sexo], K = F.K, N = K.nudos as Record<string, { p: THREE.Vector3; q: THREE.Quaternion }>, dt = 1 / fps, peor = new Map<string, Falla>();
  const suelto = tipo === 'sube corriendo' ? 3 : /pisa chicas|pasa una|sube y|salta|corriendo|descansa|al aire|esprinta|trota|media|zigzag|progresivo|arranca|agua|cargado|cansado|agachado/.test(tipo) ? 2 : 1.3, tope = (que: string) => TOPE[que] * (que.startsWith('tirón') ? suelto : 1);
  const nota = (que: string, cuanto: number, t: number) => { if (cuanto > tope(que) && cuanto > (peor.get(que)?.cuanto ?? 0)) peor.set(que, { que, cuanto, t, a: j.accion?.que ?? '-', arriba: !!p.sobre } as Falla); if (!(cuanto === cuanto)) peor.set('número roto', { que: 'número roto', cuanto: 1, t }); }, en = (v: THREE.Vector3) => F.en.afuera(v.clone()) as THREE.Vector3;
  const o = j.obras.length ? new Obras(altura, r) : null; let flotando = 0, resto = 0, antes: Record<string, THREE.Vector3> | null = null, vel: Record<string, THREE.Vector3> | null = null, mira = p.mira; const pisa = [0, 1].map(() => ({ ya: false, toca: false, bola: new THREE.Vector3(), talon: new THREE.Vector3(), corrio: 0, cuelga: 0 })), m = K.m.pierna, cola = [...l];
  for (let i = 0; i < dura * fps; i++) {
    const t = i * dt; while (cola.length && cola[0][0] <= t) j.ordenar(cola.shift()![1]); resto += dt * TICKS; W.ademanes.ratos.fuerza = rato && t >= desdeCuando && (tipo !== 'agachado quieto' || p.agachado) && !j.accion && Math.hypot(p.ve, p.vs) < 0.05 && !p.vuela && !p.prepara ? rato : null; while (resto >= 1) { vigila?.(); j.avanzar(); resto--; } if (o) { o.rehacer(j); w.pieza = o.poniendo(j, w.lugar, p.mira, resto); } else w.pieza = null; w.dibujar(j, resto, dt, 5 + t); if (W.ademanes.cual) cuales.add(W.ademanes.cual); if (t < 0.45) { mira = p.antesMira + (p.mira - p.antesMira) * resto; continue; }
    const a = j.accion, trepa = !!a?.hasta && (a.que === 'trepar' || a.que === 'bajar'), enAgua = altura(p.este, p.sur) + p.alto < -0.15, P = F.postura, X: Record<string, THREE.Vector3> = {}; for (const h of ['pelvis', 'cabeza', 'manoD', 'manoI', 'pieD', 'pieI', 'canillaD', 'canillaI']) X[h] = en(N[h].p);
    const suelo = (v: THREE.Vector3) => W.piso.altura(v.x, v.z) as number; let cerca = 9;
    LADO.forEach((L, k) => {
      const q = N[`pie${L}`], z = (d: number) => en(A.set(0, -m.tobillo, d).applyQuaternion(q.q).add(q.p)), bola = z(m.bola), talon = z(m.talon), pie = F.pasos.pies[k], c = pisa[k], sobre = (v: THREE.Vector3) => v.y - Math.max(suelo(v), pie.apoyado && !p.sobre && Math.hypot(v.x - pie.huella.punto.x, v.z - pie.huella.punto.z) < 0.25 ? pie.huella.punto.y : -9), alto = Math.min(sobre(bola), sobre(talon));
      if (!p.nada) cerca = Math.min(cerca, alto); if (!trepa && !p.nada && !enAgua) nota('se hunde', -alto, t);
      const pisando = pie.apoyado && !W.tumba /* acostándose, estira las piernas por el piso */ && !p.vuela && !trepa && !p.nada && W.nado < 0.05; /* saliendo de nadar, todavía estira las piernas */ const toca = alto <= 0.02; if (pisando && c.ya && c.toca && toca) { c.corrio += Math.min(Math.hypot(bola.x - c.bola.x, bola.z - c.bola.z), Math.hypot(talon.x - c.talon.x, talon.z - c.talon.z)); nota('patina', c.corrio, t); if (W.brinco.hace < 0.18 && Math.hypot(p.ve, p.vs) > 3) c.corrio = 0; /* al caer corriendo, el pie resbala un instante */ } else c.corrio = 0; c.ya = pisando; c.toca = toca; /* en el aire, dando un paso, no patina */ c.cuelga = !pie.apoyado && !p.vuela && !trepa && !p.nada && !enAgua && Math.hypot(p.ve, p.vs) < 0.1 ? c.cuelga + dt : 0; nota('pie en el aire', c.cuelga, t); c.bola.copy(bola); c.talon.copy(talon);
      if (!trepa) nota('pierna corta', q.p.distanceTo(P.pies[k].p), t); /* trepando, la pierna que no carga cuelga */ if (!(F.enlace as unknown as { resto: unknown }).resto) nota('brazo corto', N[`mano${L}`].p.distanceTo(P.manos[k].p), t); /* pasando de una cosa a otra no agarra nada: solo cuenta cuando ya llegó */
      // La rodilla se dobla para adelante de donde apuntan el pie y la cadera.
      const mus = N[`muslo${L}`].p, can = N[`canilla${L}`].p, medio = A.lerpVectors(mus, q.p, 0.5).clone(), dobla = can.clone().sub(medio), frente = B.set(0, 0, 1).applyQuaternion(N.pelvis.q).clone(); if (!p.nada && dobla.length() > 0.05) nota('rodilla para atrás', -dobla.normalize().dot(frente), t);
      const mano = N[`mano${L}`], hueco = A.set(0, -0.07, 0).applyQuaternion(mano.q).add(mano.p).clone(); if (!p.nada) { const tor = hasta(hueco, hueco, N.pelvis.p, N.pecho.p); if (!W.tumba) /* acostado, una mano descansa en la panza */ nota('mano en el cuerpo', 0.115 - tor, t); for (const O of LADO) nota('mano en la pierna', (W.tumba ? 0.035 : 0.075) - hasta(hueco, hueco, N[`muslo${O}`].p, N[`canilla${O}`].p), t); }
    });
    // Lo que cuelga: ni las manos ni los codos se meten adentro, ni se entierra. Acostado queda al lado.
    if (!W.tumba) for (const k of ['bolsa', 'mochila'] as const) if (F.tiene(k)) {
      const x = F.puestas[k].mallas[3] as THREE.Mesh, c = x.geometry.boundingBox ?? (x.geometry.computeBoundingBox(), x.geometry.boundingBox!), inv = x.matrix.clone().invert(), medio = c.getCenter(new THREE.Vector3()), lado = c.getSize(new THREE.Vector3()).multiplyScalar(0.5);
      const adentro = (v: THREE.Vector3) => { const q = v.clone().applyMatrix4(inv).sub(medio), h = Math.hypot(q.x / lado.x, q.z / lado.z); return Math.abs(q.y) > lado.y ? -1 : Math.min((1 - h) * Math.min(lado.x, lado.z), lado.y - Math.abs(q.y)); };
      if (!p.nada) for (const L of LADO) { const mano = N[`mano${L}`]; nota(`mano en la ${k}`, adentro(new THREE.Vector3(0, -0.07, 0).applyQuaternion(mano.q).add(mano.p)), t); if (k === 'mochila') nota('codo en la mochila', adentro(N[`antebrazo${L}`].p), t); }
      if (!p.nada && !enAgua && !trepa && !p.sobre) for (const a of [-1, 1]) { const q = en(new THREE.Vector3(medio.x + a * lado.x * 0.7, c.min.y, medio.z).applyMatrix4(x.matrix)); nota(`${k} en el suelo`, suelo(q) - q.y, t); }
    }
    if (!p.vuela && !p.nada && !trepa && !enAgua) { const corre = Math.hypot(p.ve, p.vs) > 2.1; flotando = cerca > TOPE.flota ? flotando + dt : 0; if (!corre && flotando > 0.12) nota('flota', cerca, t); } /* al bajar de un tronco o de una piedra hay un instante sin apoyo */
    if (!p.nada) { nota('tobillos encimados', 0.09 - N.pieD.p.distanceTo(N.pieI.p), t); nota('rodillas encimadas', 0.10 - N.canillaD.p.distanceTo(N.canillaI.p), t); }
    if (!p.nada && !trepa && !W.echado) nota('cadera lejos', Math.hypot(X.pelvis.x - (p.antesEste + (p.este - p.antesEste) * resto), X.pelvis.z - (p.antesSur + (p.sur - p.antesSur) * resto)), t);
    if (antes) { const v: Record<string, THREE.Vector3> = {}; for (const h in X) { v[h] = X[h].clone().sub(antes[h]).divideScalar(dt); if (vel) { const d = v[h].distanceTo(vel[h]) * Math.min(1, (1 / 60) / dt * 1.3); nota(h === 'pelvis' ? 'tirón de cadera' : h === 'cabeza' ? 'tirón de cabeza' : h.startsWith('mano') ? 'tirón de mano' : h.startsWith('pie') ? 'tirón de pie' : 'tirón de rodilla', d, t); } } vel = v; } antes = X; const g = p.antesMira + (p.mira - p.antesMira) * resto; nota('gira de golpe', Math.abs(Math.atan2(Math.sin(g - mira), Math.cos(g - mira))) * (dt < 0.02 ? 1 : 0.5), t); mira = g;
    if (uno !== null) renglones.push([t, [ t.toFixed(3), a?.que ?? '-', p.vuela ? 'VUELA' : p.prepara ? 'prepara' : p.nada ? 'nada' : p.sobre ? 'arriba' : '', 'v', Math.hypot(p.ve, p.vs).toFixed(2), 'en', p.este.toFixed(2), p.sur.toFixed(2), 'alto', p.alto.toFixed(2), 'pies', F.pasos.pies.map((q: { apoyado: boolean }) => (q.apoyado ? 'X' : '.')).join(''), 'cerca', cerca.toFixed(3), 'corrio', pisa.map((q) => q.corrio.toFixed(3)).join(' '), 'B', W.brinco.corre.toFixed(2), W.brinco.impulso.toFixed(2), W.brinco.delante, p.sube.toFixed(2), F.postura.pies.map((q: any) => q.p.toArray().map((z: number) => z.toFixed(2)).join('/')).join(' '), 'suelo', suelo(X.pelvis).toFixed(2), Object.entries(X).filter(([h]) => (process.env.PARTES ?? 'pelvis,cabeza,pieD,pieI').includes(h)).map(([h, v]) => `${h}:${v.toArray().map((q) => q.toFixed(2)).join('/')}${vel ? '(' + vel[h].length().toFixed(1) + ')' : ''}`).join(' ')].join(' ')]);
  }
  return { n, tipo, fps, paso, fuerza, sexo: p.sexo, peor, hizo: [...cuales, p.sentado || /sentarse|pararse/.test(j.accion?.que ?? '') ? 'sentado al final' : ''].join(' ') };
}

if (process.env.LISTA) { for (let n = parte; n < cuantas; n += partes) { const x = revisar(n); for (const g of x.peor.values()) console.log(n, x.tipo, x.sexo, x.hizo, "|", g.que, g.cuanto.toFixed(3), "t", g.t.toFixed(2), (g as unknown as { a: string }).a); } }
else if (uno !== null) { const x = revisar(uno), cerca = [...x.peor.values()].filter((f) => !process.env.QUE || f.que.includes(process.env.QUE)); for (const [t, s] of renglones) if (cerca.some((f) => Math.abs(f.t - t) < Number(process.env.VENTANA ?? 0.042))) console.log(s); console.log(x.tipo, x.sexo, x.fps, [...x.peor.values()]); }
else {
  const porQue = new Map<string, { n: number; veces: number; peor: number; ej: string[] }>(); let bien = 0, hechas = 0; const gestos: Record<string, number> = {};
  for (let n = parte; n < cuantas; n += partes) { const x = revisar(n); hechas++; for (const g of x.hizo.split(' ').filter(Boolean)) gestos[g] = (gestos[g] ?? 0) + 1; if (!x.peor.size) bien++; for (const f of x.peor.values()) { const k = `${x.tipo} | ${f.que}`, o = porQue.get(k) ?? { n, veces: 0, peor: 0, ej: [] }; o.veces++; o.ej.push(`${n}@${f.t.toFixed(2)}`); if (f.cuanto > o.peor) { o.peor = f.cuanto; o.n = n; } porQue.set(k, o); } }
  console.log(JSON.stringify({ hechas, bien, gestos, fallas: [...porQue].map(([k, o]) => [k, o.veces, +o.peor.toFixed(3), o.n, o.ej.slice(0, 3).join(' ')]) }));
}
