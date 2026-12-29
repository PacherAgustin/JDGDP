import { describe, expect, it } from 'vitest';
import { enCuesta, FUERZAS, Juego, RUMBOS } from '../src/sim/juego';
import { Mundo } from '../src/sim/mundo';
import { abrir, guardar, VERSION } from '../src/sim/partida';
import { TICKS } from '../src/sim/reloj';
import { Azar } from '../src/sim/azar';
import { Caminante } from './caminante';

const ir = (j: Juego, rumbo: number | null, paso: 1 | 2 | 3, ticks: number, fuerza = FUERZAS) => { j.ordenar({ tipo: 'mover', rumbo, paso, fuerza }); for (let i = 0; i < ticks; i++) j.avanzar(); };

describe('el personaje', () => {
  it('va hacia donde se le pide: 0 es el norte y un cuarto de vuelta, el este', () => {
    for (const [rumbo, e, s] of [[0, 0, -1], [RUMBOS / 4, 1, 0], [RUMBOS / 2, 0, 1], [(RUMBOS * 3) / 4, -1, 0]]) { const j = new Juego(7, 'mujer'), a = { ...j.persona }; ir(j, rumbo, 1, TICKS); const p = j.persona; expect(Math.sign(Math.round(p.este - a.este))).toBe(e); expect(Math.sign(Math.round(p.sur - a.sur))).toBe(s); }
  });
  it('corriendo va más rápido, y al soltar frena en poco más de medio segundo', () => {
    const recorre = (paso: 1 | 2 | 3) => { const j = new Juego(7, 'hombre'); ir(j, 0, paso, TICKS); return j.persona.andado; }; expect(recorre(1) * 1.5).toBeLessThan(recorre(2)); expect(recorre(2) * 1.2).toBeLessThan(recorre(3));
    const j = new Juego(7, 'hombre'); ir(j, 0, 3, TICKS); ir(j, null, 1, Math.round(TICKS * 0.7)); const a = j.persona.andado; ir(j, null, 1, TICKS); expect(j.persona.andado - a).toBeLessThan(0.02);
  });
  it('se da vuelta sin patinar: gira, frena la carrera y sale para el otro lado', () => {
    const j = new Juego(7, 'mujer'); ir(j, 0, 3, TICKS); const v = j.persona.vs; expect(v).toBeLessThan(-4); ir(j, RUMBOS / 2, 3, Math.round(TICKS * 0.2)); expect(j.persona.vs).toBeLessThan(0); expect(j.persona.vs).toBeGreaterThan(v + 1); ir(j, RUMBOS / 2, 3, Math.round(TICKS * 0.6)); expect(Math.abs(Math.sin(j.persona.mira / 2))).toBeLessThan(0.05); expect(j.persona.vs).toBeGreaterThan(0);
  });
  it('mira hacia donde se le pide aunque camine para otro lado, y de espaldas va más lento', () => {
    const j = new Juego(7, 'mujer'), k = new Juego(7, 'mujer'); j.ordenar({ tipo: 'mirar', rumbo: RUMBOS / 2 }); ir(j, 0, 1, TICKS); ir(k, 0, 1, TICKS);
    expect(Math.abs(Math.sin(j.persona.mira / 2))).toBeLessThan(0.05); expect(j.persona.vs).toBeLessThan(0); expect(j.persona.andado).toBeLessThan(k.persona.andado * 0.8);
    j.ordenar({ tipo: 'mirar', rumbo: null }); ir(j, 0, 1, 18); expect(Math.cos(j.persona.mira)).toBeLessThan(-0.99);
  });
  it('con las mismas órdenes termina en el mismo lugar', () => {
    const jugar = () => { const j = new Juego(3, 'mujer'), az = new Azar(5); for (let i = 0; i < 200; i++) { if (i % 3 === 0) j.ordenar({ tipo: 'mirar', rumbo: i % 2 ? null : az.entero(RUMBOS) }); ir(j, az.entero(RUMBOS), (1 + az.entero(3)) as 1, 12); } return guardar(j); }; expect(jugar()).toBe(jugar());
  });
  it('nunca queda adentro de algo, y siempre puede salir, también del agua', () => {
    for (const s of [1, 7, 54]) {
      const j = new Juego(s, 'mujer', undefined, 'paseo'), az = new Azar(s);
      for (let i = 0; i < 1500; i++) {
        ir(j, az.entero(RUMBOS), 3, 20); const p = j.persona; if (!j.libre(p.este, p.sur)) throw new Error(`semilla ${s}: adentro de algo en ${p.este}, ${p.sur}`);
        if (i % 25) continue;
        // Desde cualquier lugar, probando para todos lados, se aleja.
        const foto = j.foto(); let lejos = 0; for (let k = 0; k < 16; k++) { const c = Juego.deFoto(foto, j.mundo), a = { ...c.persona }; ir(c, k * 8, 1, TICKS); lejos = Math.max(lejos, Math.hypot(c.persona.este - a.este, c.persona.sur - a.sur)); } expect(lejos, `semilla ${s} en ${p.este}, ${p.sur}`).toBeGreaterThan(0.4);
      }
    }
  });
  it('de frente contra un árbol, lo rodea sin quedarse pegado', () => {
    const j = new Juego(7, 'mujer'); let probados = 0, trabados = 0;
    for (let zy = 0; zy < 4; zy++) for (let zx = 0; zx < 4; zx++) for (const a of j.mundo.zona(zx, zy).arboles) {
      const f = j.foto(); Object.assign(f.persona, { este: a.este, sur: a.sur + 1.5, ve: 0, vs: 0 }); const c = Juego.deFoto(f, j.mundo); if (!c.libre(a.este, a.sur + 1.5)) continue; probados++; ir(c, 0, 1, TICKS * 6); if (c.persona.sur > a.sur) trabados++;
    }
    expect(probados).toBeGreaterThan(100); expect(trabados / probados).toBeLessThan(0.04);
  });
  it('se camina varios kilómetros para el mismo lado: los ríos se cruzan y la memoria no crece', () => {
    for (const [s, rumbo] of [[7, 32], [3, 96], [50, 40]]) { const j = new Juego(s, 'hombre', undefined, 'paseo'), c = new Caminante(j, rumbo), x0 = j.persona.este, m = j.mundo; let zonas = 0; for (let i = 0; i < 900; i++) { c.segundo(); zonas = Math.max(zonas, m.enMemoria); } expect(Math.abs(j.persona.este - x0), `semilla ${s}`).toBeGreaterThan(900); expect(zonas).toBeLessThan(230); expect(c.peorTrabado).toBeLessThan(40); }
  }, 60000);
  /** Alguien parado en un punto, mirando al este. */
  const parado = (m: Mundo, e: number, s: number) => { const f = new Juego(m.semilla, 'mujer', m).foto(); Object.assign(f.persona, { este: e, sur: s, antesEste: e, antesSur: s, ve: 0, vs: 0 }); return Juego.deFoto(f, m); };
  it('los arbustos se atraviesan, más lento, y las piedras se rodean sin trabarse', () => {
    /** Un árbol u otra cosa que no es una piedra. */ const otros = (w: Mundo, e: number, s: number) => { let si = false; w.duros(e, s, 0.3, (_x, _y, _r, de) => { if (!de) si = true; }); return si; };
    const m = new Mundo(7); let matas = 0, piedras = 0;
    for (let zy = -4; zy < 4; zy++) for (let zx = -4; zx < 4; zx++) { const z = m.zona(zx, zy); for (const [lista, frena] of [[z.arbustos, true], [z.piedras.filter((p) => !z.piedras.some((q) => q !== p && Math.hypot(q.este - p.este, q.sur - p.sur) < 3) && [-3, -2, -1, 0, 1, 2, 3].every((x) => [-2, -1, 0, 1, 2].every((y) => !otros(m, p.este + x, p.sur + y)))), false]] as const) for (const a of lista) {
      const j = parado(m, a.este - 2, a.sur); if (!frena && !j.libre(a.este - 2, a.sur)) continue; let llano = true; for (let x = -2; x <= 2; x += 0.1) { if ((frena && !j.libre(a.este + x, a.sur)) || m.altura(a.este + x, a.sur) < 0.05) llano = false; if (!frena && (m.maleza(a.este + x, a.sur) || m.sobreTronco(a.este + x, a.sur))) llano = false; } if (!llano) continue;
      let lento = 9; for (let i = 0; i < TICKS * 9 && j.persona.este < a.este + 1.5; i++) { ir(j, RUMBOS / 4, 1, 1); if (i > 5 && !j.accion && !j.persona.alto) lento = Math.min(lento, Math.hypot(j.persona.ve, j.persona.vs)); }
      expect(j.persona.este).toBeGreaterThan(a.este + 1.4); if (frena) { expect(Math.abs(j.persona.sur - a.sur)).toBeLessThan(0.01); matas++; expect(lento).toBeLessThan(1.6); expect(lento).toBeGreaterThan(0.6); } else { piedras++; expect(lento).toBeGreaterThan(0.5); }
    } }
    expect(matas).toBeGreaterThan(20); expect(piedras).toBeGreaterThan(5);
  });
  it('el agua frena de a poco, en lo hondo se nada y por el vado no', () => {
    const m = new Mundo(7); let hondos = 0, vados = 0;
    for (let s = -900; s < 900; s += 4) for (let e = -300; e < 300; e += 1) {
      if (!(m.altura(e, s) > 0.05 && m.altura(e + 1, s) <= 0.05)) continue; let ancho = 1, fondo = 0; while (ancho < 40 && m.altura(e + ancho, s) <= 0.05) { fondo = Math.max(fondo, -m.altura(e + ancho, s)); ancho++; } if (ancho >= 40 || ancho < 6) continue;
      const vado = fondo < 0.35, hondo = fondo > 1.5; if (vado ? vados >= 6 : !hondo || hondos >= 12) continue; const j = parado(m, e, s); if (!j.libre(e, s)) continue; let nado = 0, cambios = 0, antes = false, lleno = 0;
      for (let i = 0; i < TICKS * 80 && j.persona.este < e + ancho + 0.5; i++) { ir(j, RUMBOS / 4, 1, 1); const p = j.persona; if (p.nada) { nado++; lleno = Math.max(lleno, Math.hypot(p.ve, p.vs)); } if (p.nada !== antes) cambios++; antes = p.nada; }
      expect(j.persona.este, `en ${e}, ${s}`).toBeGreaterThan(e + ancho); expect(j.persona.nada).toBe(false); if (vado) { vados++; expect(nado).toBe(0); } else { hondos++; expect(nado).toBeGreaterThan(10); expect(cambios).toBeLessThanOrEqual(4); expect(lleno).toBeLessThan(1.5); }
    }
    expect(hondos).toBeGreaterThan(5); expect(vados).toBeGreaterThan(2);
  });
  it('a cientos de kilómetros se sigue moviendo igual', () => { const j = new Juego(7, 'mujer'), f = j.foto(); f.persona.este = -300000.5; f.persona.sur = 400000.5; const c = Juego.deFoto(f); let max = 0; for (let k = 0; k < 8; k++) { const a = { ...c.persona }; ir(c, k * 16, 1, TICKS); max = Math.max(max, Math.hypot(c.persona.este - a.este, c.persona.sur - a.sur)); } expect(max).toBeGreaterThan(0.9); });

  /** Alguien descansado y sin carga, en un lugar llano o en agua honda, que va un rato hacia un rumbo mirando a otro. Devuelve su velocidad y cuánto se esfuerza. */
  const lleva = (rumbo: number, paso: 1 | 2 | 3, mirar: number | null, agua = false, cambia?: (j: Juego) => void, fuerza = 0) => {
    const m = new Mundo(7), llano = (e: number, s: number) => { const h = m.altura(e, s); if (agua ? h > -1.6 : h < 0.2) return false; for (let k = 0; k < 8; k++) for (const r of agua ? [1.5, 3] : [2, 4]) { const x = e + Math.cos(k * 0.785) * r, y = s + Math.sin(k * 0.785) * r, l = m.altura(x, y); if (agua ? l > (r > 2 ? -1.35 : -1.45) : Math.abs(l - h) > 0.05 * r || m.maleza(x, y) || m.barro(x, y) || m.sobreTronco(x, y)) return false; } return true; };
    let lugar: [number, number] | null = null; for (let s = -400; s < 400 && !lugar; s += 3) for (let e = -200; e < 200; e += 3) if (llano(e, s)) { const j = parado(m, e, s); if (!j.libre(e, s)) continue; let bien = true; for (let k = 0; k < 8; k++) for (const r of [2, 4]) if (!j.libre(e + Math.cos(k * 0.785) * r, s + Math.sin(k * 0.785) * r)) bien = false; if (bien) { lugar = [e, s]; break; } }
    const j = parado(m, ...lugar!); cambia?.(j); if (mirar !== null) j.ordenar({ tipo: 'mirar', rumbo: mirar }); let v = 0; const n = Math.round(TICKS * (paso === 3 && !agua ? 0.9 : 2)); for (let i = 0; i < n; i++) { ir(j, rumbo, paso, 1, fuerza); if (i > n - 8) v = Math.max(v, Math.hypot(j.persona.ve, j.persona.vs)); } return { v, esfuerzo: j.cuerpo.esfuerzo, energia: j.cuerpo.energia };
  };
  const entre = (x: number, a: number, b: number, que: string) => { expect(x, que).toBeGreaterThanOrEqual(a); expect(x, que).toBeLessThanOrEqual(b); };
  it('en llano va a las velocidades de una persona: de frente, de costado, para atrás y corriendo', () => {
    entre(lleva(0, 1, null).v, 1.3, 1.5, 'de frente'); entre(lleva(RUMBOS / 4, 1, 0).v, 0.9, 1.1, 'de costado'); entre(lleva(RUMBOS / 2, 1, 0).v, 0.8, 1, 'para atrás');
    const cansado = lleva(0, 3, null, false, (j) => { j.cuerpo.aliento = 12; }, FUERZAS).v; entre(cansado, 4, 5, 'esprintando casi sin aire'); expect(lleva(0, 1, null, false, (j) => { j.cuerpo.calor = 10; }).v).toBeLessThan(1.25); expect(lleva(0, 1, null, false, (j) => { j.cuerpo.energia = 8; }).v).toBeLessThan(1.25);
  });
  it('cuanto más se aleja el joystick, más rápido, y cada paso empieza donde el anterior ya no llega', () => {
    const l: number[] = []; for (const paso of [1, 2, 3] as const) for (const f of [0, 4, FUERZAS]) l.push(lleva(0, paso, null, false, undefined, f).v); for (let i = 1; i < l.length; i++) expect(l[i], l.map((x) => x.toFixed(2)).join(' ')).toBeGreaterThan(l[i - 1] + 0.15); entre(l[2], 1.9, 2.1, 'caminata rápida'); entre(l[3], 2.5, 3, 'trote'); entre(l[5], 4, 4.4, 'trote rápido'); entre(l[8], 5.6, 6.3, 'esprint');
  });
  it('el esprint cansa mucho más que el trote, y caminando rápido no se pierde el aire', () => {
    /** Por tierra: si adelante hay agua, dobla. */ const dura = (paso: 1 | 2 | 3, fuerza: number) => { const j = new Juego(7, 'mujer'), p = j.persona, seco = (r: number) => [4, 8, 14, 22].every((k) => { const a = (r / RUMBOS) * 2 * Math.PI; return j.mundo.altura(p.este + Math.sin(a) * k, p.sur - Math.cos(a) * k) > 0.15; }); let t = 0, r = 0; while (t < 400 && !j.cuerpo.jadea) { for (let k = 0; k < 16 && !seco(r); k++) r = (r + 9) % RUMBOS; const a = [p.este, p.sur]; ir(j, r, paso, TICKS, fuerza); t++; if (Math.hypot(p.este - a[0], p.sur - a[1]) < 1) r = (r + 25) % RUMBOS; /* contra algo, dobla */ } return t; }; expect(dura(1, FUERZAS)).toBe(400); const s = dura(3, FUERZAS), t = dura(2, FUERZAS), lento = dura(2, 0); entre(s, 38, 55, 'esprint'); entre(t, 125, 230, 'trote rápido'); expect(lento, 'el trote suave casi no se corta').toBe(400);
  });
  it('nadando también: de frente, de costado y para atrás', () => {
    for (const paso of [1, 2, 3] as const) { const f = lleva(0, paso, null, true).v; entre(f, 0.95, 1.8, 'de frente'); entre(lleva(RUMBOS / 4, paso, 0, true).v / f, 0.55, 0.65, 'de costado'); entre(lleva(RUMBOS / 2, paso, 0, true).v / f, 0.45, 0.55, 'para atrás'); }
  });
  it('la subida frena, la bajada suave ayuda un poco y la muy empinada vuelve a frenar', () => { expect(enCuesta(0)).toBe(1); expect(enCuesta(0.1)).toBeLessThan(0.85); expect(enCuesta(0.3)).toBeLessThan(enCuesta(0.1)); entre(enCuesta(-0.08), 1.02, 1.08, 'bajada'); expect(enCuesta(-0.5)).toBeLessThan(0.9); });
  it('cada forma de moverse cuesta lo suyo: caminar poco, de costado y para atrás más, y correr y nadar mucho', () => {
    const e = (...a: Parameters<typeof lleva>) => lleva(...a).esfuerzo - 1, frente = e(0, 1, null), costado = e(RUMBOS / 4, 1, 0), atras = e(RUMBOS / 2, 1, 0), nada = e(0, 1, null, true); expect(costado).toBeGreaterThan(frente * 1.1); expect(atras).toBeGreaterThan(costado); expect(e(0, 3, null, false, undefined, FUERZAS) / 0.9).toBeGreaterThan((frente / 2) * 6); expect(nada).toBeGreaterThan(frente * 2.5); expect(e(0, 2, null, true)).toBeGreaterThan(frente * 3); expect(e(RUMBOS / 2, 1, 0, true)).toBeGreaterThan(nada * 1.1);
  });
});

describe('guardar y seguir', () => {
  it('al abrir la partida sigue exactamente igual que si nunca se hubiera cerrado', () => {
    const a = new Juego(7, 'mujer'), c = new Caminante(a, 20); for (let i = 0; i < 60; i++) c.segundo();
    const b = abrir(guardar(a)); expect(guardar(b)).toBe(guardar(a)); for (const j of [a, b]) { ir(j, 100, 3, 400); ir(j, null, 1, 30); } expect(guardar(b)).toBe(guardar(a));
  });
  it('una partida de antes del esprint se abre quieta y se maneja', () => { const v = JSON.parse(guardar(new Juego(7, 'mujer'))); v.version = 7; v.pide = { tipo: 'mover', rumbo: 5, paso: 3 }; const j = abrir(JSON.stringify(v)); expect(j.pide).toEqual({ tipo: 'mover', rumbo: null, paso: 1, fuerza: 0 }); ir(j, 0, 2, TICKS); expect(Math.hypot(j.persona.ve, j.persona.vs)).toBeGreaterThan(2); });
  it('guarda poco: el mundo sale de la semilla', () => { const j = new Juego(7, 'mujer'), c = new Caminante(j, 60); for (let i = 0; i < 200; i++) c.segundo(); const { senderos, ...resto } = JSON.parse(guardar(j)); expect(JSON.stringify(resto).length).toBeLessThan(1450); expect(JSON.stringify(senderos).length, 'los senderos tienen un tope').toBeLessThan(11000); expect(JSON.parse(guardar(j)).version).toBe(VERSION); });
  it('una partida de un mundo que se armaba distinto no se abre como si nada', () => { const v = JSON.parse(guardar(new Juego(7, 'mujer'))); expect(() => abrir(JSON.stringify({ ...v, generador: 0 }))).toThrow(); expect(() => abrir(JSON.stringify({ ...v, version: 99 }))).toThrow(); });
  it('abre las partidas de la primera versión, que no guardaban hacia dónde se mira', () => { const v = JSON.parse(guardar(new Juego(7, 'mujer'))); delete v.apunta; const j = abrir(JSON.stringify({ ...v, version: 1 })); expect(j.apunta).toBe(null); ir(j, 10, 3, 30); expect(Number.isFinite(j.persona.mira + j.persona.este)).toBe(true); });
  it('abre las partidas de la segunda versión, de antes de nadar', () => { const v = JSON.parse(guardar(new Juego(7, 'mujer'))); delete v.persona.nada; const j = abrir(JSON.stringify({ ...v, version: 2 })); expect(j.persona.nada).toBe(false); ir(j, 10, 3, 30); });
  it('las migraciones pasan de una versión a la siguiente', () => { const v = JSON.parse(guardar(new Juego(7, 'mujer'))); delete v.persona; const j = abrir(JSON.stringify(v), new Mundo(7), { [VERSION]: (x) => ({ ...x, version: VERSION + 1, persona: new Juego(7, 'hombre').persona }) }, VERSION + 1); expect(j.persona.sexo).toBe('hombre'); });
  it('con el registro de órdenes se repite lo que pasó', () => {
    const j = new Juego(9, 'mujer'), az = new Azar(2); for (let i = 0; i < 1300; i++) ir(j, i % 9 ? az.entero(RUMBOS) : null, 3, 7); expect(j.tramos.length).toBe(2);
    const t = j.tramos[0], b = Juego.deFoto(t.foto); for (const { tick, orden } of j.tramos.flatMap((x) => x.ordenes)) { while (b.tick < tick) b.avanzar(); b.ordenar(orden); } while (b.tick < j.tick) b.avanzar(); expect(guardar(b)).toBe(guardar(j));
  });
});
