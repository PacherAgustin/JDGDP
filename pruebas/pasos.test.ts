import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Juego, type Orden, RUMBOS } from '../src/sim/juego';
import { TICKS } from '../src/sim/reloj';
import { MEDIDAS } from '../src/vista/cuerpo';
import { Pasos, type Pie } from '../src/vista/pasos';

const FPS = 50, DT = 1 / FPS;
/** Un punto de la suela, en el mundo, a partir de lo que se dibuja. */
const suela = (p: Pie, tobillo: number, z: number) => new THREE.Vector3(0, -tobillo, z).applyQuaternion(p.giro).add(p.tobillo);
const plano = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
/** El rumbo con más camino libre desde el comienzo. */
const libre = (j: Juego) => { let mejor = 0, largo = 0; for (let r = 0; r < RUMBOS; r += 4) { const g = (r / RUMBOS) * 2 * Math.PI; let d = 0; while (d < 60 && j.libre(j.persona.este + Math.sin(g) * d, j.persona.sur - Math.cos(g) * d)) d += 0.4; if (d > largo) { largo = d; mejor = r; } } return mejor; };
interface Nota { corre: number; dobla: number; estira: number; hunde: number; salto: number; cadera: number; pasos: number; aire: number; cuadros: number; metros: number }
/** Camina con esas órdenes, dibujando a 50 cuadros por segundo sobre una simulación de 30, y anota lo peor de cada cosa. */
function andar(j: Juego, guion: [segundo: number, orden: Orden][], segundos: number, altura = (e: number, s: number) => j.mundo.altura(e, s), troncos = false): Nota & { pasos_: Pasos } {
  const m = MEDIDAS[j.persona.sexo].pierna, pasos = new Pasos({ altura, duros: (e, s, r, f) => j.mundo.duros(e, s, r, f), ...(troncos && { troncos: (e, s, mar, f) => j.mundo.troncos(e, s, mar, f) }) }, m), n: Nota = { corre: 0, dobla: 0, estira: 0, hunde: 0, salto: 0, cadera: 0, pasos: 0, aire: 0, cuadros: 0, metros: j.persona.andado }, lista = [...guion];
  let resto = 1, antes: { ap: boolean; bola: THREE.Vector3; talon: THREE.Vector3; tob: THREE.Vector3; giro: THREE.Quaternion }[] = [], cad = 0;
  for (let i = 0; i < segundos * FPS; i++) {
    while (lista.length && lista[0][0] <= i * DT) j.ordenar(lista.shift()![1]); resto += DT * TICKS; while (resto >= 1) { j.avanzar(); resto--; }
    const p = j.persona, e = p.antesEste + (p.este - p.antesEste) * resto, s = p.antesSur + (p.sur - p.antesSur) * resto; pasos.actualizar(DT, e, s, (p.este - p.antesEste) * TICKS, (p.sur - p.antesSur) * TICKS, p.antesMira + (p.mira - p.antesMira) * resto);
    const ahora = pasos.pies.map((q) => ({ ap: q.apoyado, bola: suela(q, m.tobillo, m.bola), talon: suela(q, m.tobillo, m.talon), tob: q.tobillo.clone(), giro: q.giro.clone() })), mira = p.antesMira + (p.mira - p.antesMira) * resto;
    if (antes.length) pasos.pies.forEach((q, k) => {
      const a = antes[k], b = ahora[k]; if (a.ap && !b.ap) n.pasos++;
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
const mover = (rumbo: number | null, paso: 1 | 2 | 3 = 2): Orden => ({ tipo: 'mover', rumbo, paso }), ver = (n: Nota) => JSON.stringify(n, (k, v) => (k === 'pasos_' ? undefined : typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v));
const bien = (n: Nota) => { /* medio centímetro, y solo al pivotar sobre la punta en un giro en seco */ expect(n.corre, ver(n)).toBeLessThan(0.005); expect(n.estira, ver(n)).toBeLessThan(1.002); expect(n.hunde, ver(n)).toBeLessThan(0.05); expect(n.salto, ver(n)).toBeLessThan(0.42); expect(n.cadera, ver(n)).toBeLessThan(0.075); expect(n.dobla, ver(n)).toBeLessThan(0.75); };

describe('los pasos', () => {
  it.each([['despacio', 1, 1.2, 3.3, 0], ['caminando', 2, 2.6, 4.2, 0.35], ['corriendo', 3, 3.4, 5, 0.6]] as const)('%s, el pie apoyado queda clavado y la cadencia sale de la velocidad', (_, paso, menos, mas, aire) => {
    const j = new Juego(402528, 'mujer'), n = andar(j, [[0.3, mover(libre(j), paso)]], 9); expect(n.metros).toBeGreaterThan(12); if (process.env.VER) console.log(_, ver(n)); bien(n); expect(n.corre).toBeLessThan(0.0015); expect(n.pasos / 8.7).toBeGreaterThan(menos); expect(n.pasos / 8.7).toBeLessThan(mas); expect(n.aire / n.cuadros).toBeLessThanOrEqual(aire + 0.02);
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
    for (let zy = -5; zy < 5; zy++) for (let zx = -5; zx < 5; zx++) for (const c of m.zona(zx, zy).caidos) for (const [paso, para] of [[1, false], [2, false], [3, false], [2, true]] as const) {
      // Sale de un costado, en ángulo, y termina del otro lado o arriba.
      const ae = Math.cos(c.giro), as = -Math.sin(c.giro), torcido = ((c.id % 5) - 2) * 0.22, de = -as * Math.cos(torcido) + ae * Math.sin(torcido), ds = ae * Math.cos(torcido) + as * Math.sin(torcido), e0 = c.este - de * 2.5, s0 = c.sur - ds * 2.5;
      const j0 = new Juego(7, 'hombre', m), f = j0.foto(); Object.assign(f.persona, { este: e0, sur: s0, antesEste: e0, antesSur: s0 }); const j = Juego.deFoto(f, m); let llano = true; for (let x = 0; x <= 5; x += 0.1) if (!j.libre(e0 + de * x, s0 + ds * x) || m.altura(e0 + de * x, s0 + ds * x) < 0.1) llano = false; if (!llano) continue;
      const rumbo = ((Math.round((Math.atan2(de, -ds) / (2 * Math.PI)) * RUMBOS) % RUMBOS) + RUMBOS) % RUMBOS, n = andar(j, [[0.2, mover(rumbo, paso)], ...(para ? [[0.93, mover(null)] as [number, Orden]] : [])], para ? 3 : [0, 4.5, 2.2, 1.5][paso], undefined, true), p = j.persona, fue = (p.este - e0) * de + (p.sur - s0) * ds, costado = Math.abs((p.este - e0) * ds - (p.sur - s0) * de);
      cruces++; if (!para) { expect(fue).toBeGreaterThan(3.2); if (fue < 5) expect(costado).toBeLessThan(0.25); } for (const k of ['cadera', 'salto', 'corre', 'estira'] as const) peor[k] = Math.max(peor[k], n[k]);
      if (para) { expect(n.pasos_.pies.every((q) => q.apoyado && q.hace > 0.4)).toBe(true); if (m.sobreTronco(p.este, p.sur)) encima++; }
      // Ningún pie apoyado queda hundido en la madera.
      for (const q of n.pasos_.pies) if (q.apoyado) m.troncos(q.huella.punto.x, q.huella.punto.z, 0, (_c, _e, _s, _a, arriba) => { peor.pisa = Math.max(peor.pisa, arriba - q.huella.punto.y); });
    }
    if (process.env.VER) console.log('troncos', cruces, encima, JSON.stringify(peor)); expect(cruces).toBeGreaterThan(40); expect(encima).toBeGreaterThan(3); expect(peor.corre).toBeLessThan(0.005); expect(peor.estira).toBeLessThan(1.002); expect(peor.salto).toBeLessThan(0.5); expect(peor.cadera).toBeLessThan(0.105); expect(peor.pisa).toBeLessThan(0.03);
  });
  it('en una cuesta empinada y con escalones de piedra', () => {
    const cuesta = (e: number, s: number) => 0.45 * s + 0.1 * Math.sin(e * 3); for (const r of [0, 64, 32]) { const n = andar(new Juego(402528, 'hombre'), [[0.2, mover(r)]], 4, cuesta); if (process.env.VER) console.log('cuesta', r, ver(n)); bien(n); }
  });
});
