import { describe, expect, it } from 'vitest';
import { Aldea, TICKS, tipoEdificio } from '../src/sim/aldea';
import { crearMapa } from '../src/sim/mapa';
import { totalPiezas } from '../src/sim/obras';
import { abrir, guardar, VERSION } from '../src/sim/partida';
import { TICKS_DIA } from '../src/sim/reloj';
import { Jugador, revisar } from './jugador';

const mapa = crearMapa(7), todo = (a: Aldea) => JSON.stringify([a.foto(), Array.from(a.celdas), a.fuentes]);

describe('guardar y seguir', () => {
  it('al abrir una partida guardada, sigue exactamente igual que si nunca se hubiera cerrado', () => {
    // Una partida con obras, talas, comida y sueño: se guarda y se abre en muchos momentos distintos.
    const a = new Aldea(7, mapa), j = new Jugador(a, ['fogata', 'refugio', 'almacen'], 3); let revisadas = 0;
    for (let s = 1; s <= (TICKS_DIA / TICKS) * 2.2; s++) {
      j.segundo(); if (s % 173 !== 0) continue;
      const b = abrir(guardar(a), mapa); expect(todo(b)).toBe(todo(a));
      const c = abrir(guardar(a), mapa); for (let i = 0; i < 900; i++) { b.avanzar(); c.avanzar(); } expect(todo(b)).toBe(todo(c)); expect(revisar(b)).toEqual([]); revisadas++;
    }
    expect(revisadas).toBeGreaterThan(15); expect(a.edificios.filter((e) => e.terminado).length).toBe(4);
    // Y la partida que siguió abierta da lo mismo que la que se cerró y se abrió.
    const b = abrir(guardar(a), mapa); for (let i = 0; i < 9000; i++) { a.avanzar(); b.avanzar(); } expect(todo(b)).toBe(todo(a));
  });
  it('lo guardado no cambia cuando la partida sigue', () => {
    const a = new Aldea(7, mapa), texto = guardar(a), b = abrir(texto, mapa); b.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera' }); for (let i = 0; i < 3000; i++) b.avanzar();
    expect(guardar(a)).toBe(texto); expect(guardar(abrir(texto, mapa))).toBe(texto);
  });
  it('una partida vieja pasa por todas las migraciones, en orden', () => {
    const vieja = JSON.parse(guardar(new Aldea(7, mapa))); vieja.tick = 0; vieja.version = 5;
    const pasos = { 5: (v: object) => ({ ...v, version: 6, tick: 10 }), 6: (v: object & { tick?: number }) => ({ ...v, version: 7, tick: v.tick! * 3 }) };
    expect(abrir(JSON.stringify(vieja), mapa, pasos as never, 7).tick).toBe(30);
    expect(() => abrir(JSON.stringify(vieja), mapa, {}, 7)).toThrow(/versión 5/);
  });
  it('una partida guardada antes de las órdenes de noche se abre y sigue', () => {
    const a = new Aldea(7, mapa), j = new Jugador(a, ['fogata', 'refugio', 'almacen'], 3); for (let s = 0; s < 1500; s++) j.segundo();
    const vieja = JSON.parse(guardar(a)); vieja.version = 1; for (const g of vieja.gente) delete g.desvelo; const b = abrir(JSON.stringify(vieja), mapa); expect(b.gente.every((g) => g.desvelo === 0)).toBe(true); for (let i = 0; i < 9000; i++) b.avanzar(); expect(revisar(b)).toEqual([]);
  });
  it('una obra a medio hacer de la versión anterior conserva lo avanzado y se termina', () => {
    const viejas: Record<string, number[]> = { refugio: [4, 10, 3, 16], almacen: [6, 10, 6, 12, 16, 6, 16] };
    for (const clave of ['refugio', 'almacen']) for (const parte of [0.2, 0.5, 0.8, 0.99]) {
      const a = new Aldea(7, mapa), j = new Jugador(a, [clave], 1); for (let s = 0; s < 1500 && !a.edificios.some((e) => e.clave === clave); s++) j.segundo();
      const vieja = JSON.parse(guardar(a)), e = vieja.edificios.find((x: { clave: string }) => x.clave === clave), total = viejas[clave].reduce((x, y) => x + y, 0), puestas = Math.floor(total * parte);
      vieja.version = 2; e.terminado = false; e.puesto = { ...tipoEdificio(clave).costo }; e.faltan = Array.from({ length: total - puestas }, (_, i) => puestas + i); vieja.gente[0].pieza = total - 1;
      const b = abrir(JSON.stringify(vieja), mapa), o = b.edificios.find((x) => x.clave === clave)!, t = tipoEdificio(clave), n = totalPiezas(t);
      expect(o.faltan.length).toBeGreaterThan(0); expect(Math.max(...o.faltan)).toBeLessThan(n); expect(Math.abs(1 - o.faltan.length / n - parte)).toBeLessThan(0.15); expect(b.gente.every((g) => g.pieza === null)).toBe(true);
      for (const g of b.gente) b.ordenar({ tipo: 'obra', edificio: o.id, aldeano: g.id }); for (let i = 0; i < 14400 && !o.terminado; i++) b.avanzar(); expect(o.terminado).toBe(true); expect(revisar(b)).toEqual([]);
    }
  });
  it('no abre algo roto ni de una versión que no conoce', () => {
    const texto = guardar(new Aldea(7, mapa));
    expect(() => abrir('{"a":1}', mapa)).toThrow(); expect(() => abrir(texto.slice(0, 500), mapa)).toThrow(); expect(() => abrir(texto.replace(`"version":${VERSION}`, `"version":${VERSION + 1}`), mapa)).toThrow(/desconocida/);
  });
  it('una partida de muchos días ocupa poco', () => {
    const a = new Aldea(7, mapa), j = new Jugador(a, ['fogata', 'refugio', 'almacen'], 3); for (let s = 0; s < 1440 * 3; s++) j.segundo(); const kb = guardar(a).length / 1024;
    console.log('guardado de 3 días:', kb.toFixed(1), 'KB,', a.registro.length, 'órdenes'); expect(kb).toBeLessThan(200); // Safari deja unos 5000
  });
});
