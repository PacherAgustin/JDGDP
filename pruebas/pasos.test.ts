import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Azar } from '../src/sim/azar';
import { altoDe, pisable } from '../src/sim/bordes';
import { Juego, type Orden, RUMBOS } from '../src/sim/juego';
import { TICKS } from '../src/sim/reloj';
import { MEDIDAS } from '../src/vista/cuerpo';
import { Pasos, type Pie, sueloDe } from '../src/vista/pasos';

const FPS = 50, DT = 1 / FPS;
/** Un punto de la suela, en el mundo, a partir de lo que se dibuja. */
const suela = (p: Pie, tobillo: number, z: number) => new THREE.Vector3(0, -tobillo, z).applyQuaternion(p.giro).add(p.tobillo);
const plano = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
/** El rumbo con más camino libre desde el comienzo. */
const libre = (j: Juego) => { let mejor = 0, largo = 0; for (let r = 0; r < RUMBOS; r += 4) { const g = (r / RUMBOS) * 2 * Math.PI; let d = 0; while (d < 60 && j.libre(j.persona.este + Math.sin(g) * d, j.persona.sur - Math.cos(g) * d)) d += 0.1; if (d > largo) { largo = d; mejor = r; } } return mejor; };
/** Lo lleva a un lugar con tantos metros libres por delante, y devuelve hacia dónde. */
const despejado = (j: Juego, largo: number) => { const p = j.persona, { este, sur } = p; for (let i = 0; i < 4000; i++) { const g = i * 2.4, d = 3 * Math.sqrt(i), e = este + Math.sin(g) * d, s = sur + Math.cos(g) * d; if (!j.libre(e, s) || j.mundo.altura(e, s) < 0.3) continue; for (let r = 0; r < RUMBOS; r += 8) { const a = (r / RUMBOS) * 2 * Math.PI; let k = 0; while (k < largo && j.libre(e + Math.sin(a) * k, s - Math.cos(a) * k) && j.mundo.altura(e + Math.sin(a) * k, s - Math.cos(a) * k) > 0.1) k += 0.1; if (k >= largo) { p.este = p.antesEste = e; p.sur = p.antesSur = s; return r; } } } throw new Error('todo tapado'); };
interface Nota { corre: number; dobla: number; estira: number; hunde: number; salto: number; cadera: number; pasos: number; aire: number; cuadros: number; metros: number }
/** Camina con esas órdenes, dibujando a 50 cuadros por segundo sobre una simulación de 30, y anota lo peor de cada cosa. */
function andar(j: Juego, guion: [segundo: number, orden: Orden][], segundos: number, altura = (e: number, s: number) => j.mundo.altura(e, s), troncos = false, alPisar?: (p: Pie) => void): Nota & { pasos_: Pasos } {
  const m = MEDIDAS[j.persona.sexo].pierna, pasos = new Pasos({ ...sueloDe(() => j.mundo, altura), ...(!troncos && { troncos: undefined, piedras: undefined }) }, m), n: Nota = { corre: 0, dobla: 0, estira: 0, hunde: 0, salto: 0, cadera: 0, pasos: 0, aire: 0, cuadros: 0, metros: j.persona.andado }, lista = [...guion];
  let resto = 1, antes: { ap: boolean; bola: THREE.Vector3; talon: THREE.Vector3; tob: THREE.Vector3; giro: THREE.Quaternion }[] = [], cad = 0;
  for (let i = 0; i < segundos * FPS; i++) {
    while (lista.length && lista[0][0] <= i * DT) j.ordenar(lista.shift()![1]); resto += DT * TICKS; while (resto >= 1) { j.avanzar(); resto--; }
    const p = j.persona, e = p.antesEste + (p.este - p.antesEste) * resto, s = p.antesSur + (p.sur - p.antesSur) * resto; pasos.actualizar(DT, e, s, (p.este - p.antesEste) * TICKS, (p.sur - p.antesSur) * TICKS, p.antesMira + (p.mira - p.antesMira) * resto);
    const ahora = pasos.pies.map((q) => ({ ap: q.apoyado, bola: suela(q, m.tobillo, m.bola), talon: suela(q, m.tobillo, m.talon), tob: q.tobillo.clone(), giro: q.giro.clone() })), mira = p.antesMira + (p.mira - p.antesMira) * resto;
    if (antes.length) pasos.pies.forEach((q, k) => {
      const a = antes[k], b = ahora[k]; if (a.ap && !b.ap) n.pasos++; if (!a.ap && b.ap) alPisar?.(q);
      // Apoyado: el talón o la punta tiene que haberse quedado quieto.
      if (a.ap && b.ap) n.corre = Math.max(n.corre, Math.min(plano(a.bola, b.bola), plano(a.talon, b.talon)));
      n.salto = Math.max(n.salto, a.tob.distanceTo(b.tob)); n.dobla = Math.max(n.dobla, a.giro.angleTo(b.giro));
      if (b.ap) n.estira = Math.max(n.estira, Math.hypot(b.tob.x - pasos.cadera.x - Math.cos(mira) * q.lado * m.ancho, b.tob.y - pasos.cadera.y, b.tob.z - pasos.cadera.z + Math.sin(mira) * q.lado * m.ancho) / (m.muslo + m.canilla));
      const bajo = b.bola.y < b.talon.y ? b.bola : b.talon; n.hunde = Math.max(n.hunde, altura(bajo.x, bajo.z) - bajo.y);
    });
    if (i > 2) n.cadera = Math.max(n.cadera, Math.abs(pasos.cadera.y - altura(e, s) - cad)); cad = pasos.cadera.y - altura(e, s); n.cuadros++; if (!pasos.pies[0].apoyado && !pasos.pies[1].apoyado) n.aire++; antes = ahora;
  }
  return { ...n, metros: j.persona.andado - n.metros, pasos_: pasos };
}
const mover = (rumbo: number | null, paso: 1 | 2 | 3 = 1, fuerza = 0): Orden => ({ tipo: 'mover', rumbo, paso, fuerza }), ver = (n: Nota) => JSON.stringify(n, (k, v) => (k === 'pasos_' ? undefined : typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v));
const bien = (n: Nota) => { /* medio centímetro, y solo al pivotar sobre la punta en un giro en seco */ expect(n.corre, ver(n)).toBeLessThan(0.005); expect(n.estira, ver(n)).toBeLessThan(1.002); expect(n.hunde, ver(n)).toBeLessThan(0.05); expect(n.salto, ver(n)).toBeLessThan(0.42); expect(n.cadera, ver(n)).toBeLessThan(0.075); expect(n.dobla, ver(n)).toBeLessThan(0.75); };

describe('los pasos', () => {
  it.each([['caminando', 1, 0, 9, 1.6, 2.3, 0], ['caminando lo más rápido que puede', 1, 8, 13, 2, 2.8, 0], ['trotando', 2, 0, 18, 2.3, 3.2, 0.35], ['trotando rápido', 2, 8, 25, 2.6, 3.6, 0.5], ['esprintando', 3, 8, 29, 2.9, 4.2, 0.62]] as const)('%s, el pie apoyado queda clavado y la cadencia sale de la velocidad', (_, paso, fuerza, metros, menos, mas, aire) => {
    const j = new Juego(402528, 'mujer'), n = andar(j, [[0.3, mover(despejado(j, metros * 1.25 + 4), paso, fuerza)]], 9); if (process.env.VER) console.log(_, ver(n), (n.pasos / 8.7).toFixed(2), (n.aire / n.cuadros).toFixed(2)); expect(n.metros).toBeGreaterThan(metros); bien(n); expect(n.corre).toBeLessThan(0.0015); expect(n.pasos / 8.7).toBeGreaterThan(menos); expect(n.pasos / 8.7).toBeLessThan(mas); expect(n.aire / n.cuadros).toBeLessThanOrEqual(aire + 0.02);
  });
  it('con cuadros desparejos, y hasta sin que pase tiempo, el cuerpo sigue entero', () => {
    for (const s of [7, 402528]) { const j = new Juego(s, 'hombre'), m = MEDIDAS.hombre.pierna, W = new Pasos(sueloDe(() => j.mundo), m), az = new Azar(s), p = j.persona; j.ordenar(mover(libre(j), 2));
      for (let i = 0; i < 900; i++) { if (i > 60) j.avanzar(); if (i > 60 && i % 90 === 0) j.ordenar(mover(az.entero(RUMBOS), (1 + az.entero(3)) as 1)); W.actualizar([0, 0.008, 0.016, 0.033, 0.12, 0.3][i ? az.entero(6) : 0], p.este, p.sur, p.ve, p.vs, p.mira);
        for (const v of [W.cadera.x, W.cadera.y, W.cadera.z, ...W.pies.flatMap((q) => [...q.tobillo.toArray(), ...q.giro.toArray()])]) expect(Number.isFinite(v), `cuadro ${i}`).toBe(true); if (i < 60) for (const q of W.pies) expect(Math.hypot(q.tobillo.x - p.este, q.tobillo.z - p.sur), `cuadro ${i}`).toBeLessThan(0.3); } }
  });
  it('arrancar, doblar en seco, volverse y frenar', () => {
    const g: [number, Orden][] = []; for (let i = 0; i < 24; i++) g.push([i * 0.55, mover(i % 6 === 5 ? null : (i * 47) % RUMBOS, ((i % 3) + 1) as 1 | 2 | 3)]);
    const n = andar(new Juego(402528, 'hombre'), g, 14); if (process.env.VER) console.log('giros', ver(n)); bien(n);
  });
  it('de costado y para atrás', () => { for (const r of [32, 64, 96]) { const n = andar(new Juego(402528, 'mujer'), [[0, { tipo: 'mirar', rumbo: 0 }], [0.3, mover(r)]], 5); if (process.env.VER) console.log('de costado', r, ver(n)); bien(n); } });
  it('al frenar junta los pies y se queda quieto', () => {
    const n = andar(new Juego(402528, 'mujer'), [[0, mover(20, 3)], [2, mover(null)]], 4), p = n.pasos_; expect(p.pies.every((q) => q.apoyado)).toBe(true); for (const q of p.pies) { expect(Math.hypot(q.tobillo.x - p.cadera.x, q.tobillo.z - p.cadera.z)).toBeLessThan(0.26); expect(Math.abs(q.cabeceo)).toBeLessThan(0.03); }
  });
  it('pasa por arriba de los troncos caídos y se puede quedar parado encima', () => {
    const m = new Juego(7, 'hombre').mundo; let cruces = 0, encima = 0; const peor = { cadera: 0, salto: 0, corre: 0, estira: 0, pisa: 0 };
    for (let zy = -5; zy < 5; zy++) for (let zx = -5; zx < 5; zx++) for (const c of m.zona(zx, zy).caidos) for (const [paso, para] of [[1, false], [2, false], [3, false], [1, true]] as const) {
      // Sale de un costado, en ángulo, y termina del otro lado o arriba.
      const ae = Math.cos(c.giro), as = -Math.sin(c.giro), torcido = ((c.id % 5) - 2) * 0.22, de = -as * Math.cos(torcido) + ae * Math.sin(torcido), ds = ae * Math.cos(torcido) + as * Math.sin(torcido), e0 = c.este - de * 2.5, s0 = c.sur - ds * 2.5;
      const j0 = new Juego(7, 'hombre', m), f = j0.foto(); Object.assign(f.persona, { este: e0, sur: s0, antesEste: e0, antesSur: s0 }); const j = Juego.deFoto(f, m); let llano = true; for (let x = 0; x <= 5; x += 0.1) if (!j.libre(e0 + de * x, s0 + ds * x) || m.altura(e0 + de * x, s0 + ds * x) < 0.1) llano = false; if (!llano) continue;
      const rumbo = ((Math.round((Math.atan2(de, -ds) / (2 * Math.PI)) * RUMBOS) % RUMBOS) + RUMBOS) % RUMBOS, n = andar(j, [[0.2, mover(rumbo, paso)], ...(para ? [[1.95, mover(null)] as [number, Orden]] : [])], para ? 4 : [0, 5.6, 2.8, 2][paso], undefined, true), p = j.persona, fue = (p.este - e0) * de + (p.sur - s0) * ds, costado = Math.abs((p.este - e0) * ds - (p.sur - s0) * de);
      cruces++; if (!para) { expect(fue).toBeGreaterThan(3.2); if (fue < 5) expect(costado).toBeLessThan(0.25); } for (const k of ['cadera', 'salto', 'corre', 'estira'] as const) peor[k] = Math.max(peor[k], n[k]);
      if (para) { expect(n.pasos_.pies.every((q) => q.apoyado && q.hace > 0.4)).toBe(true); if (m.sobreTronco(p.este, p.sur)) encima++; }
      // Ningún pie apoyado queda hundido en la madera.
      for (const q of n.pasos_.pies) if (q.apoyado) m.troncos(q.huella.punto.x, q.huella.punto.z, 0, (_c, _e, _s, _a, arriba) => { peor.pisa = Math.max(peor.pisa, arriba - q.huella.punto.y); });
    }
    if (process.env.VER) console.log('troncos', cruces, encima, JSON.stringify(peor)); expect(cruces).toBeGreaterThan(40); expect(encima).toBeGreaterThan(3); expect(peor.corre).toBeLessThan(0.005); expect(peor.estira).toBeLessThan(1.002); expect(peor.salto).toBeLessThan(0.5); expect(peor.cadera).toBeLessThan(0.105); expect(peor.pisa).toBeLessThan(0.03);
  });
  it('las piedras chicas las pasa caminando: un pie encima y el siguiente afuera, sin frenarse', () => {
    const m = new Juego(7, 'hombre').mundo; let cruces = 0, andando = 0, pisadas = 0, seguidas = 0; const peor = { cadera: 0, salto: 0, corre: 0, estira: 0, junta: 9 }, veces = process.env.TODAS ? 1 : 4; let k = 0;
    for (let zy = -4; zy < 4; zy++) for (let zx = -4; zx < 4; zx++) for (const c of m.zona(zx, zy).piedras) for (const [paso, para] of [[1, false], [2, false], [3, false], [1, true]] as const) {
      if (!pisable(c) || c.escala < 0.4 || k++ % veces) continue; const g = c.giro, de = Math.sin(g), ds = -Math.cos(g), lado = ((c.id % 5) - 2) * 0.05, e0 = c.este - de * 2.5 - ds * lado, s0 = c.sur - ds * 2.5 + de * lado, sexo = c.id % 2 ? 'mujer' : 'hombre'; let llano = true; for (let x = 0; x <= 5; x += 0.1) { const e = e0 + de * x, s = s0 + ds * x; if (m.cercaDeAlgo(e, s, 0.3, 0, false) || m.sobreTronco(e, s) || m.altura(e, s) < 0.1) llano = false; } if (!llano || m.zona(zx, zy).piedras.some((q) => q !== c && Math.hypot(q.este - c.este, q.sur - c.sur) < 1.6)) continue;
      const j0 = new Juego(7, sexo, m), f = j0.foto(); Object.assign(f.persona, { este: e0, sur: s0, antesEste: e0, antesSur: s0, mira: Math.PI - g, antesMira: Math.PI - g }); const j = Juego.deFoto(f, m), rumbo = ((Math.round((g / (2 * Math.PI)) * RUMBOS) % RUMBOS) + RUMBOS) % RUMBOS, pisa: boolean[] = [];
      const n = andar(j, [[0.2, mover(rumbo, paso)], ...(para ? [[1.95, mover(null)] as [number, Orden]] : [])], para ? 4 : [0, 5, 2.8, 2][paso], undefined, true, (q) => pisa.push(!!q.huella.roca)), p = j.persona, fue = (p.este - e0) * de + (p.sur - s0) * ds; cruces++;
      if (!para) { expect(fue, `${zx},${zy} ${c.id}`).toBeGreaterThan(2.8); if (paso === 1) { andando++; if (pisa.some(Boolean)) pisadas++; } if (pisa.some((v, i) => v && pisa[i + 1])) seguidas++; } else { const [a, b] = n.pasos_.pies; expect(a.apoyado && b.apoyado && a.hace > 0.4 && b.hace > 0.4).toBe(true); peor.junta = Math.min(peor.junta, Math.hypot(a.huella.punto.x - b.huella.punto.x, a.huella.punto.z - b.huella.punto.z)); }
      if (process.env.VER && (n.cadera > 0.105 || n.salto > 0.5 || n.estira > 1.002)) console.log(zx, zy, c.id, c.escala.toFixed(2), altoDe(c).toFixed(2), paso, para, ver(n)); for (const x of ['cadera', 'salto', 'corre', 'estira'] as const) peor[x] = Math.max(peor[x], n[x]);
    }
    if (process.env.VER) console.log('piedras chicas', cruces, andando, pisadas, seguidas, JSON.stringify(peor)); expect(cruces).toBeGreaterThan(40); expect(pisadas / andando).toBeGreaterThan(0.85); expect(seguidas / cruces).toBeLessThan(0.1); expect(peor.corre).toBeLessThan(0.005); expect(peor.estira).toBeLessThan(1.002); expect(peor.salto).toBeLessThan(0.5); expect(peor.cadera).toBeLessThan(0.105); expect(peor.junta).toBeGreaterThan(0.12);
  });
  it('el primer paso lo da una pierna sola, y la otra empuja: nunca quedan las dos atrás', () => {
    for (const sexo of ['mujer', 'hombre'] as const) for (const paso of [1, 2, 3] as const) for (const espera of [0.4, 0.55, 0.7]) {
      const j = new Juego(402528, sexo), m = MEDIDAS[sexo].pierna, W = new Pasos({ altura: () => 0 }, m), r = libre(j), g = (r / RUMBOS) * 2 * Math.PI; let resto = 0, juntos = 0, atras = 0;
      // Arranca, frena un instante y vuelve a arrancar: los dos arranques tienen que salir bien.
      const guion: [number, Orden][] = [[espera, mover(r, paso)], [espera + 0.5, mover(null)], [espera + 0.7, mover(r, paso)]];
      for (let i = 0; i < 2.2 * FPS; i++) {
        while (guion.length && guion[0][0] <= i * DT) j.ordenar(guion.shift()![1]); resto += DT * TICKS; while (resto >= 1) { j.avanzar(); resto--; }
        const p = j.persona, k = (a: number, b: number) => a + (b - a) * resto; W.actualizar(DT, k(p.antesEste, p.este), k(p.antesSur, p.sur), (p.este - p.antesEste) * TICKS, (p.sur - p.antesSur) * TICKS, k(p.antesMira, p.mira));
        const x = W.pies.map((q) => (q.tobillo.x - W.cadera.x) * Math.sin(g) - (q.tobillo.z - W.cadera.z) * Math.cos(g)); juntos = W.rapidez > 1 && x[0] < -0.1 && x[1] < -0.1 ? juntos + 1 : 0; atras = Math.max(atras, juntos);
      }
      expect(atras, `${sexo} ${paso} ${espera}`).toBeLessThanOrEqual(5);
    }
  });
  it('muchos recorridos al azar entre troncos y piedras, sin posturas imposibles', () => {
    const m = new Juego(7, 'hombre').mundo, lugares: [number, number][] = []; for (let zy = -3; zy < 3; zy++) for (let zx = -3; zx < 3; zx++) { const z = m.zona(zx, zy); for (const c of z.caidos) lugares.push([c.este, c.sur]); for (let i = 0; i < z.cantos.length; i += 6) lugares.push([z.cantos[i].este, z.cantos[i].sur]); }
    let cuadros = 0; const peor = { estira: 0, dobla: 1, salto: 0, cadera: 0, flota: 0 };
    for (let caso = 0; caso < 90; caso++) {
      const u = new Azar(caso * 7919 + 13), sexo = caso % 2 ? 'mujer' : 'hombre', j = new Juego(7, sexo, m), p = j.persona, M = MEDIDAS[sexo].pierna, L = M.muslo + M.canilla, c = lugares[Math.floor(u.sig() * lugares.length)];
      p.este = p.antesEste = c[0] + (u.sig() - 0.5) * 3; p.sur = p.antesSur = c[1] + (u.sig() - 0.5) * 3; if (!j.libre(p.este, p.sur) || m.altura(p.este, p.sur) < 0) continue;
      const W = new Pasos(sueloDe(() => m), M); let resto = 0, prox = 0.2, flota = 0, antes: { y: number; pies: THREE.Vector3[] } | null = null;
      for (let i = 0; i < 6 * FPS; i++) {
        if (i * DT >= prox) { prox += 0.08 + u.sig() * [0.2, 0.7, 1.5][caso % 3]; j.ordenar(mover(u.sig() < 0.25 ? null : Math.floor(u.sig() * RUMBOS), ([1, 2, 3] as const)[Math.floor(u.sig() * 3)], Math.floor(u.sig() * 9))); }
        resto += DT * TICKS; while (resto >= 1) { j.avanzar(); resto--; } if (p.nada || m.altura(p.este, p.sur) < -0.25) break; const k = (a: number, b: number) => a + (b - a) * resto, e = k(p.antesEste, p.este), s = k(p.antesSur, p.sur), mira = k(p.antesMira, p.mira), suelo = m.altura(e, s);
        W.actualizar(DT, e, s, (p.este - p.antesEste) * TICKS, (p.sur - p.antesSur) * TICKS, mira); cuadros++;
        for (const q of W.pies) { const l = Math.hypot(q.tobillo.x - W.cadera.x - Math.cos(mira) * q.lado * M.ancho, q.tobillo.y - W.cadera.y, q.tobillo.z - W.cadera.z + Math.sin(mira) * q.lado * M.ancho) / L; peor.estira = Math.max(peor.estira, l); peor.dobla = Math.min(peor.dobla, l); }
        flota = Math.min(...W.pies.map((q) => q.tobillo.y - m.altura(q.tobillo.x, q.tobillo.z))) > 0.3 && !m.sobreTronco(e, s) ? flota + DT : 0; peor.flota = Math.max(peor.flota, flota);
        if (antes) { peor.cadera = Math.max(peor.cadera, Math.abs(W.cadera.y - suelo - antes.y) / DT); W.pies.forEach((q, n) => { peor.salto = Math.max(peor.salto, q.tobillo.distanceTo(antes!.pies[n]) / DT); }); } antes = { y: W.cadera.y - suelo, pies: W.pies.map((q) => q.tobillo.clone()) };
      }
    }
    if (process.env.VER) console.log('azar', cuadros, JSON.stringify(peor)); expect(cuadros).toBeGreaterThan(15000); expect(peor.estira).toBeLessThan(1.02); expect(peor.dobla).toBeGreaterThan(0.2); expect(peor.salto).toBeLessThan(22); expect(peor.cadera).toBeLessThan(6.5); expect(peor.flota).toBeLessThan(0.5);
  });
  it('en una cuesta empinada y con escalones de piedra', () => {
    const cuesta = (e: number, s: number) => 0.45 * s + 0.1 * Math.sin(e * 3); for (const r of [0, 64, 32]) { const n = andar(new Juego(402528, 'hombre'), [[0.2, mover(r)]], 4, cuesta); if (process.env.VER) console.log('cuesta', r, ver(n)); bien(n); }
  });
});
