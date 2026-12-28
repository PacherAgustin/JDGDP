import { describe, expect, it } from 'vitest';
import { EDIFICIOS, MATERIALES, RECETAS, REGLAS, TRABAJOS, CLIMAS } from '../src/sim/datos';
import { crearPartida, Estado, fecha } from '../src/sim/estado';
import { ordenar } from '../src/sim/ordenes';
import { pasarTurno, prever } from '../src/sim/turno';
import { cargar, guardar } from '../src/sim/guardado';
import { ESTRATEGIAS, jugar, jugarTurno } from './bots';

const listo = (cambios: Partial<Estado> = {}) => Object.assign(crearPartida(7), cambios);

describe('datos', () => {
  it('todo lo que se nombra existe', () => {
    const m = new Set(MATERIALES.map((x) => x.clave));
    for (const d of [...EDIFICIOS, ...RECETAS]) for (const c of Object.keys(d.costo)) expect(m.has(c), `${d.clave}: ${c}`).toBe(true);
    for (const t of TRABAJOS) {
      for (const c of Object.keys(t.produce ?? {})) expect(m.has(c)).toBe(true);
      if (t.habilidad) expect(Object.keys(REGLAS.habilidades)).toContain(t.habilidad);
      for (const e of [t.puesto, t.requiere]) if (e) expect(EDIFICIOS.some((x) => x.clave === e)).toBe(true);
      expect(t.temporada).toHaveLength(4);
    }
    for (let i = 0; i < 4; i++) expect(CLIMAS.some((c) => c.estaciones.includes(i))).toBe(true);
  });
  it('cada material que no es decorativo tiene al menos dos usos', () => {
    for (const c of ['madera', 'fibras', 'piedra', 'cuero']) {
      expect([...EDIFICIOS, ...RECETAS].filter((d) => d.costo[c]).length, c).toBeGreaterThan(1);
    }
  });
});

describe('reglas', () => {
  it('misma semilla y mismas órdenes dan el mismo resultado', () => {
    expect(guardar(jugar(55, ESTRATEGIAS[0]))).toBe(guardar(jugar(55, ESTRATEGIAS[0])));
    expect(guardar(jugar(55, ESTRATEGIAS[0]))).not.toBe(guardar(jugar(56, ESTRATEGIAS[0])));
  });
  it('guardar y cargar en el medio no cambia nada', () => {
    let a = crearPartida(9); const b = crearPartida(9);
    for (let i = 0; i < 20; i++) { a = cargar(guardar(a)); jugarTurno(a, ESTRATEGIAS[0], () => 0.5); jugarTurno(b, ESTRATEGIAS[0], () => 0.5); }
    expect(guardar(a)).toBe(guardar(b));
  });
  it('prever no toca la partida y acierta con la salud y los materiales', () => {
    const e = crearPartida(3);
    for (let i = 0; i < 25 && !e.fin; i++) {
      const antes = guardar(e); const v = prever(e);
      expect(guardar(e)).toBe(antes);
      const c = cargar(antes); pasarTurno(c);
      for (const s of v.salud) expect(c.gente.find((p) => p.id === s.id)?.salud ?? 0).toBe(s.despues);
      expect(c.materiales).toEqual(v.materiales);
      jugarTurno(e, ESTRATEGIAS[0], () => 0.5);
    }
  });
  it('la leña cortada se usa recién el turno siguiente', () => {
    const e = listo({ edificios: { fogata: 1 } });
    e.materiales.madera = 10;
    ordenar(e, { que: 'cortar', cantidad: 6 }); ordenar(e, { que: 'fuego', nivel: 1 });
    for (const p of e.gente) ordenar(e, { que: 'asignar', persona: p.id, trabajo: 'descansar' });
    pasarTurno(e);
    expect(e.materiales).toMatchObject({ madera: 4, lena: 6 });
    expect(e.informe.some((s) => s.texto.includes('no había leña seca'))).toBe(true);
    ordenar(e, { que: 'cortar', cantidad: 0 }); pasarTurno(e);
    expect(e.materiales.lena).toBe(5);
  });
  it('la comida fresca se pierde y la ahumada no', () => {
    const e = listo(); e.materiales.fresca = 28; e.materiales.ahumada = 20;
    for (const p of e.gente) p.trabajo = 'descansar';
    pasarTurno(e);
    expect(e.materiales).toMatchObject({ fresca: 10, ahumada: 20 });
  });
  it('cazar de más deja menos animales y menos caza', () => {
    const cazar = (gente: number) => { const e = listo(); for (let t = 0; t < 4; t++) { e.climaProximo = 'normal'; e.materiales.fresca = 20; e.gente.forEach((p, i) => (p.trabajo = i < gente ? 'caza' : 'descansar')); pasarTurno(e); } return e.animales; };
    expect(cazar(2)).toBeLessThan(cazar(0));
  });
  it('desde salud llena nadie muere en un solo turno, ni con hambre y frío', () => {
    expect(REGLAS.danoFrioMaximo + REGLAS.danoHambre).toBeLessThan(REGLAS.saludInicial);
  });
  it('con salud cero se muere enseguida, y con un fundador se sigue', () => {
    const e = listo({ turno: 7 }); e.gente[0].salud = 5;
    pasarTurno(e);
    expect(e.gente).toHaveLength(1); expect(e.fin).toBeUndefined(); expect(e.gente[0].pareja).toBeUndefined();
    e.gente[0].salud = 5; pasarTurno(e);
    expect(e.fin).toBeDefined();
    const turno = e.turno; pasarTurno(e); expect(e.turno).toBe(turno);
  });
  it('un embarazo dura 6 turnos y el bebé tarda 24 en ser adulto', () => {
    const e = listo({ edificios: { fogata: 1, cabana: 2 } }); const madre = e.gente[0].id;
    const cuidar = () => { e.materiales.ahumada = 99; e.materiales.lena = 50; e.fuego = 3; e.viajero = undefined; e.viajeroAnunciado = undefined; for (const p of e.gente) p.salud = 100; };
    cuidar(); expect(ordenar(e, { que: 'hijo', madre }).ok).toBe(true);
    for (let i = 0; i < 6; i++) { cuidar(); pasarTurno(e); }
    const bebe = e.gente.find((p) => p.madre === madre)!; expect(bebe.edad).toBe(0);
    expect(ordenar(e, { que: 'asignar', persona: bebe.id, trabajo: 'comida' }).ok).toBe(false);
    for (let i = 0; i < 8; i++) { cuidar(); pasarTurno(e); }
    expect(ordenar(e, { que: 'asignar', persona: bebe.id, trabajo: 'comida' }).ok).toBe(true);
    expect(ordenar(e, { que: 'asignar', persona: bebe.id, trabajo: 'caza' }).ok).toBe(false);
    expect(ordenar(e, { que: 'asignar', persona: bebe.id, trabajo: `acompanar:${madre}` }).ok).toBe(true);
    for (let i = 0; i < 16; i++) { cuidar(); pasarTurno(e); }
    expect(ordenar(e, { que: 'asignar', persona: bebe.id, trabajo: 'caza' }).ok).toBe(true);
  });
  it('teñir no cambia nada más que el color', () => {
    const correr = (color?: number) => { const e = listo({ turno: 7, objetos: [{ receta: 'ropa', uso: 5, color }] }); pasarTurno(e); return [e.gente.map((p) => p.salud), e.materiales]; };
    expect(correr(3)).toEqual(correr(undefined));
  });
  it('el juego no cambia el trabajo de ningún adulto por su cuenta', () => {
    const e = crearPartida(12);
    for (let i = 0; i < 40 && !e.fin; i++) {
      jugarTurno(e, ESTRATEGIAS[0], () => 0.5);
      const antes = new Map(e.gente.filter((p) => p.edad >= 24).map((p) => [p.id, p.trabajo])); const c = cargar(guardar(e)); pasarTurno(c);
      for (const p of c.gente) if (antes.has(p.id)) expect(p.trabajo).toBe(antes.get(p.id));
    }
  });
  it('el calendario tiene 8 turnos por año y empieza en primavera', () => {
    expect(fecha(1)).toMatchObject({ ano: 1, nombre: 'Primavera' }); expect(fecha(7).nombre).toBe('Invierno'); expect(fecha(9)).toMatchObject({ ano: 2, nombre: 'Primavera' });
  });
});
