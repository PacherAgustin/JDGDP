import { describe, expect, it } from 'vitest';
import ficha from '../src/datos/ficha.json';
import { Juego } from '../src/sim/juego';
import { ZONAS } from '../src/sim/piel';
import { abrir, guardar } from '../src/sim/partida';
import { HUESOS } from '../src/vista/cuerpo';
import { CUANTAS, lugarDe, PARTES, ponerHeridas, TIPOS } from '../src/vista/heridas';
import { lista, males, parteTocada, tratar } from '../src/vista/salud';

describe('las partes del cuerpo', () => {
  it('cada una tiene su hueso, su zona de piel y su nombre de los dos lados', () => {
    expect(new Set(PARTES.map((p) => p.id)).size).toBe(PARTES.length); expect(PARTES.length).toBe(21);
    for (const p of PARTES) { expect(HUESOS, p.id).toContain(p.hueso); for (const c of ['frente', 'espalda'] as const) { expect(ZONAS.some((z) => z.clave === p.piel[c]), `${p.id} ${c}`).toBe(true); expect(p.nombre[c]).not.toMatch(/[{}]/); } }
    for (const z of ZONAS) expect(ficha.zonas).toHaveProperty([z.clave]);
  });
  it('la derecha del personaje queda a su derecha, y las dos iguales', () => {
    for (const s of ['mujer', 'hombre'] as const) for (const p of PARTES.filter((x) => x.id.endsWith('D') && x.d.par)) for (const c of ['frente', 'espalda'] as const) {
      const d = lugarDe(p, s, c), i = lugarDe(PARTES.find((x) => x.id === p.id.slice(0, -1) + 'I')!, s, c); expect(d.c.x).toBeLessThan(0); expect(i.c.x).toBeCloseTo(-d.c.x); expect(i.c.y).toBeCloseTo(d.c.y); expect(Math.sign(d.afuera.z)).toBe(c === 'frente' ? 1 : -1); expect(d.afuera.dot(d.largo)).toBeCloseTo(0);
    }
  });
});
describe('la hoja de heridas', () => {
  const con = () => { const j = new Juego(7, 'mujer', undefined, 'normal'); j.cuerpo.heridas = [{ que: 'aranazo', parte: 'antebrazoD', cara: 'frente', fuerza: 1 }, { que: 'corte', parte: 'brazoI', cara: 'espalda', fuerza: 0.3 }]; return j; };
  it('dice qué tiene y dónde, y lo de todo el cuerpo va sin parte', () => {
    const j = con(); j.cuerpo.veneno = 45; j.cuerpo.agua = 10; j.cuerpo.piel.rojo[2] = 0.7; const l = males(j); expect(l.filter((m) => !m.donde).map((m) => m.que)).toEqual(['veneno', 'sed']);
    expect(l.filter((m) => m.donde).map((m) => `${m.donde}: ${m.texto}`)).toEqual(['Antebrazo derecho: Arañazo', 'Tríceps izquierdo: Corte casi curado', 'Hombros: Quemadura del sol muy fuerte']);
    expect(lista(j, null)).toContain('de-veneno'); for (const t of TIPOS) expect(ficha.males).toHaveProperty(t); for (const m of l) { const h = tratar(j, m.id); expect(h).toContain('Qué te hace'); expect(h).toContain('Cómo se cura'); }
  });
  it('tocar una parte elige su herida, su quemadura o la parte sana', () => {
    const j = con(), lugares = Object.fromEntries(PARTES.map((p, i) => [p.id, [i * 20, 50] as [number, number]])), en = (id: string) => parteTocada(j, 'frente', lugares[id][0], 50, lugares, 1);
    expect(en('antebrazoD')).toBe('herida-0'); expect(en('brazoI')).toBe('parte-frente-brazoI'); j.cuerpo.piel.rojo[2] = 0.7; expect(en('hombroI')).toBe('piel-2'); expect(parteTocada(j, 'frente', 5000, 50, lugares, 1)).toBeNull(); expect(lista(j, 'parte-frente-brazoI')).toMatch(/Bíceps izquierdo.*Sin heridas/s);
  });
  it('se dibujan todas las que entran, y una parte que no existe no rompe nada', () => {
    ponerHeridas(con().cuerpo.heridas!, 'mujer'); expect(CUANTAS.value).toBe(2); ponerHeridas([{ que: 'golpe', parte: 'nada', cara: 'frente', fuerza: 1 }], 'mujer'); expect(CUANTAS.value).toBe(0);
    ponerHeridas(Array.from({ length: 30 }, () => ({ que: 'golpe' as const, parte: 'pecho', cara: 'frente' as const, fuerza: 1 })), 'hombre'); expect(CUANTAS.value).toBe(12); ponerHeridas([], 'mujer');
  });
  it('se guardan con la partida', () => { const j = con(); expect(abrir(guardar(j)).cuerpo.heridas).toEqual(j.cuerpo.heridas); expect(new Juego(7, 'mujer', undefined, 'normal').cuerpo.heridas).toBeUndefined(); });
});
