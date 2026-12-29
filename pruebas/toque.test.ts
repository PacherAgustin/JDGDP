import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Azar } from '../src/sim/azar';
import { cuantos } from '../src/sim/cosas';
import { Juego, type Tocado } from '../src/sim/juego';
import { claveDe, type Cosa, Mundo, zonaDe } from '../src/sim/mundo';
import { terminada } from '../src/sim/obras';
import { abrir, guardar } from '../src/sim/partida';
import { TICKS } from '../src/sim/reloj';
import { Camara } from '../src/vista/camara';
import { bajoElDedo, nombreDe, opcionesDe } from '../src/vista/toque';

const LISTAS = ['arboles', 'arbustos', 'piedras', 'ramas', 'juncos'] as const;
const cosas = (m: Mundo, e: number, s: number, r: number) => { const l: { a: Tocado; c: Cosa }[] = []; for (let zy = zonaDe(s - r); zy <= zonaDe(s + r); zy++) for (let zx = zonaDe(e - r); zx <= zonaDe(e + r); zx++) for (const de of LISTAS) for (const c of m.zona(zx, zy)[de]) if (Math.hypot(c.este - e, c.sur - s) < r) l.push({ a: { de, zona: claveDe(zx, zy), id: c.id, este: c.este, sur: c.sur }, c }); return l; };
const poner = (j: Juego, e: number, s: number) => { const p = j.persona; p.este = p.antesEste = e; p.sur = p.antesSur = s; p.ve = p.vs = 0; p.nada = false; };
const lleno = (j: Juego, ...l: [string, number][]) => { j.mochila = Array.from({ length: 7 }, (_, i) => (l[i] ? { que: l[i][0], n: l[i][1] } : null)); };

describe('tocar algo y elegir qué hacer', () => {
  it('desde un radio medio camina solo, rodeando lo que haya, y lo hace', () => {
    const m = new Mundo(7), az = new Azar(5); let bien = 0, sin = 0, mal = 0, metros = 0, peor = 0; const fallas: string[] = [];
    for (let i = 0; i < 260; i++) {
      const e = (az.sig() - 0.5) * 300, s = (az.sig() - 0.5) * 300, j = new Juego(7, 'mujer', m); if (!j.libre(e, s) || m.altura(e, s) < 0.1) continue; poner(j, e, s); lleno(j, ['hacha', 1]);
      const l = cosas(m, e, s, 7.5).filter((x) => j.posibles(x.a).length); if (!l.length) continue; const { a } = l[az.entero(l.length)], o = j.posibles(a).filter((x) => x.que !== 'trepar' && x.que !== 'sentarse').pop(); if (!o) continue; expect(o.cerca).toBe(true);
      const t0 = performance.now(); j.ordenar({ tipo: 'hacer', que: o.que, a }); peor = Math.max(peor, performance.now() - t0); let logro = false; const antes = () => (o.que === 'talar' ? (j.cambios[a.zona!]?.[a.id!]?.[2] ?? 0) > 0 || (j.cambios[a.zona!]?.[a.id!]?.[1] ?? 0) < 0 : j.mochila.some((x) => x && x.que !== 'hacha')); for (let t = 0; t < TICKS * 22 && !logro; t++) { j.avanzar(); logro = antes(); if (!j.accion) break; }
      if (logro) { bien++; metros += j.persona.andado; } else if (j.nota?.que === 'sin camino') { sin++; fallas.push(`sin camino ${a.de} ${Math.hypot(a.este - e, a.sur - s).toFixed(1)} m (${e.toFixed(1)}, ${s.toFixed(1)}) id ${a.zona}/${a.id}`); } else { mal++; fallas.push(`mal ${o.que} ${a.de} (${e.toFixed(1)}, ${s.toFixed(1)}) ${JSON.stringify(j.accion)}`); }
    }
    if (process.env.VER) console.log('elegir', { bien, sin, mal, metros: metros / bien, peor }, fallas.join('\n')); expect(bien).toBeGreaterThan(150); expect(mal).toBe(0); expect(sin / bien).toBeLessThan(0.03);
  });
  it('muy lejos no hace nada; y moviendo el joystick en el camino, lo deja', () => {
    const m = new Mundo(7), j = new Juego(7, 'mujer', m), p = j.persona, l = cosas(m, p.este, p.sur, 30).filter((x) => x.a.de === 'arboles'); lleno(j, ['hacha', 1]);
    const lejos = l.find((x) => Math.hypot(x.c.este - p.este, x.c.sur - p.sur) > 12)!, cerca = l.find((x) => { const d = Math.hypot(x.c.este - p.este, x.c.sur - p.sur); return d > 3 && d < 7.5; }) ?? null;
    expect(j.posibles(lejos.a)[0].cerca).toBe(false); j.ordenar({ tipo: 'hacer', que: 'talar', a: lejos.a }); expect(j.accion).toBeNull(); expect(j.nota).toBeNull();
    if (cerca) { j.ordenar({ tipo: 'hacer', que: 'talar', a: cerca.a }); for (let i = 0; i < 12; i++) j.avanzar(); expect(j.accion?.que).toBe('ir'); j.ordenar({ tipo: 'mover', rumbo: 0, paso: 1, fuerza: 8 }); j.avanzar(); j.avanzar(); expect(j.accion).toBeNull(); }
  });
  it('tala hasta que cae, sin apretar nada más, y da siempre lo mismo aunque se guarde en el medio', () => {
    const j = new Juego(7, 'hombre'), { a, c } = cosas(j.mundo, 0, 0, 80).find((x) => x.a.de === 'arboles' && [0, 1, 2, 3].some((k) => j.libre(x.c.este + Math.sin(k * 1.57) * 2.2, x.c.sur + Math.cos(k * 1.57) * 2.2)))!; const g = [0, 1, 2, 3].find((k) => j.libre(c.este + Math.sin(k * 1.57) * 2.2, c.sur + Math.cos(k * 1.57) * 2.2))! * 1.57;
    poner(j, c.este + Math.sin(g) * 2.2, c.sur + Math.cos(g) * 2.2); expect(j.posibles(a)[0].porque).toBe('sin hacha'); j.ordenar({ tipo: 'hacer', que: 'talar', a }); expect(j.accion).toBeNull(); expect(j.nota?.que).toBe('sin hacha');
    lleno(j, ['ramas', 1], ['hacha', 1]); j.ordenar({ tipo: 'hacer', que: 'talar', a }); for (let i = 0; i < 20; i++) j.avanzar(); const k = abrir(guardar(j)); for (const q of [j, k]) for (let i = 0; i < TICKS * 30 && q.accion; i++) q.avanzar(); expect(j.mano).toBe(1); expect(j.cambios[a.zona!][a.id!][1]).toBe(-1); expect(guardar(k)).toBe(guardar(j)); expect(j.accion).toBeNull();
  });
  it('lo construido: seguir, echar leña, guardar, dormir y desarmar, y tomar agua', () => {
    const j = new Juego(7, 'mujer'), libre = () => { for (let i = 0; i < TICKS * 90 && j.accion; i++) j.avanzar(); }; lleno(j, ['ramas', 10], ['piedra', 10], ['fibras', 20], ['ramas', 10]); let o = j.obras[0];
    for (let k = 0; k < 60 && !o; k++) { j.persona.mira = k * 0.4; if (!j.probarLugar('fogata', 'sur').motivo) { j.ordenar({ tipo: 'colocar', clave: 'fogata', orientacion: 'sur' }); o = j.obras[0]; } } const a: Tocado = { de: 'obras', id: o.id, este: o.este, sur: o.sur }; j.accion = null;
    expect(j.posibles(a).map((x) => x.que)).toEqual(['construir', 'desarmar']); for (const [x, y] of [[3, 0], [0, 3], [-3, 0], [0, -3], [4, 4]]) if (j.libre(o.este + x, o.sur + y)) { poner(j, o.este + x, o.sur + y); break; } j.ordenar({ tipo: 'hacer', que: 'construir', a }); libre(); expect(terminada(o)).toBe(true);
    const antes = o.lena!; j.ordenar({ tipo: 'hacer', que: 'lena', a }); libre(); expect(o.lena!).toBeGreaterThan(antes); expect(j.posibles(a).map(nombreDe)).toEqual(['Echar leña', 'Sentarse', 'Desarmar']); j.ordenar({ tipo: 'hacer', que: 'desarmar', a }); libre(); expect(j.obras.length).toBe(0); expect(j.bultos.length).toBeGreaterThan(0);
    const b = j.bultos[0], n = cuantos(j.mochila, 'piedra'); j.ordenar({ tipo: 'hacer', que: 'agarrar', a: { de: 'bultos', id: b.id, este: b.este, sur: b.sur } }); libre(); expect(cuantos(j.mochila, 'piedra')).toBeGreaterThan(n);
    // El río, tocado desde unos metros: camina hasta la orilla y toma.
    const m = j.mundo; let hecho = 0; for (let i = 0; i < 4000 && hecho < 6; i++) { const e = (i % 80) * 3 - 120, s = Math.floor(i / 80) * 3 - 75, h = m.altura(e, s); if (h < 0.1 || !j.libre(e, s)) continue; for (let g = 0; g < 6.28; g += 0.785) { const x = e + Math.sin(g) * 6, y = s + Math.cos(g) * 6; if (m.altura(x, y) > -0.3) continue; poner(j, e, s); j.accion = null; j.cuerpo.agua = 40; const t: Tocado = { de: 'agua', este: x, sur: y }; expect(j.posibles(t)[0].cerca).toBe(true); j.ordenar({ tipo: 'hacer', que: 'beber', a: t }); for (let q = 0; q < TICKS * 20 && j.cuerpo.agua < 50 && j.accion; q++) j.avanzar(); expect(j.cuerpo.agua, `${e} ${s} ${g}`).toBeGreaterThan(50); hecho++; break; } } expect(hecho).toBe(6);
  });
});

describe('lo que toca el dedo', () => {
  const m = new Mundo(7), j = new Juego(7, 'mujer', m), alto = 428, ancho = 926, tronco = () => 3, altura = (e: number, s: number) => m.altura(e, s), v = new THREE.Vector3();
  const mirar = (e: number, s: number, zoom = 24) => { const cam = new Camara(altura); cam.tamano(ancho, alto); cam.fijarZoom(zoom); cam.irA(e, s); cam.colocar(); return cam; }, en = (cam: Camara, e: number, h: number, s: number): [number, number] => { v.set(e, Math.max(0, m.altura(e, s)) + h, s).project(cam.cam); return [((v.x + 1) / 2) * ancho, ((1 - v.y) / 2) * alto]; };
  it('tocar cada cosa la encuentra primera, o a una que está en el mismo lugar', () => {
    let bien = 0, n = 0; for (const { a, c } of cosas(m, 0, 0, 60)) { if (!j.posibles(a).length) continue; const cam = mirar(c.este + 3, c.sur - 2), [x, y] = en(cam, c.este, a.de === 'arboles' ? 1 : a.de === 'arbustos' || a.de === 'juncos' ? 0.4 : 0.05, c.sur), { l } = bajoElDedo(j, cam, altura, x, y, ancho, alto, tronco); n++; const t = l.find((q) => q.a.de === a.de && q.a.id === a.id && q.a.zona === a.zona); if (t && t.lejos < 3) bien++; }
    expect(n).toBeGreaterThan(60); expect(bien / n).toBeGreaterThan(0.99);
  });
  it('en el árbol cuenta el tronco y no las hojas, y ofrece también la piedra o la rama de al lado', () => {
    let con = 0; for (const { a, c } of cosas(m, 0, 0, 120)) {
      if (a.de !== 'arboles') continue; const cam = mirar(c.este, c.sur), t = (h: number) => { const [x, y] = en(cam, c.este, h, c.sur); return opcionesDe(j, bajoElDedo(j, cam, altura, x, y, ancho, alto, tronco).l); };
      expect(t(1).some((r) => r.o.que === 'talar' && r.a.id === a.id)).toBe(true); expect(t(8).some((r) => r.o.que === 'talar' && r.a.id === a.id)).toBe(false);
      const al = cosas(m, c.este, c.sur, 1.05).filter((q) => (q.a.de === 'piedras' || q.a.de === 'ramas') && j.posibles(q.a).length); for (const q of al) { con++; expect(t(1).some((r) => r.o.que === 'juntar' && r.o.cosa === q.a.de), `${a.zona}/${a.id}`).toBe(true); }
    } expect(con).toBeGreaterThan(3);
  });
});
