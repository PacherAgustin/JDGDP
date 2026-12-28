import { describe, expect, it } from 'vitest';
import { Aldea, CARGA_MAXIMA, Orden, TICKS, tipoEdificio } from '../src/sim/aldea';
import { crearMapa } from '../src/sim/mapa';

const correr = (a: Aldea, segundos: number, cada?: () => void) => { for (let i = 0; i < segundos * TICKS; i++) { a.avanzar(); cada?.(); } };
const foto = (a: Aldea) => JSON.stringify([a.tick, a.gente, a.edificios, a.acopio, a.fuentes.map((f) => f.queda), Array.from(a.celdas)]);
/** Todo lo que existe de un material: en las fuentes, en las manos, en el acopio y en las obras. */
const total = (a: Aldea, m: string, tipos: string[]) => a.fuentes.filter((f) => tipos.includes(f.tipo)).reduce((n, f) => n + f.queda, 0)
  + a.gente.reduce((n, x) => n + (x.lleva?.material === m ? x.lleva.cantidad : 0), 0) + a.acopio[m] + a.edificios.reduce((n, e) => n + (e.puesto[m] ?? 0), 0);

describe('aldea en tiempo real', () => {
  it('misma semilla y mismas órdenes dan el mismo resultado', () => {
    const ordenes: [number, Orden][] = [[5, { tipo: 'trabajo', aldeano: 0, trabajo: 'madera' }], [9, { tipo: 'trabajo', aldeano: 1, trabajo: 'piedra' }], [700, { tipo: 'obra', clave: 'fogata', aldeano: 0 }], [1500, { tipo: 'trabajo', aldeano: 1, trabajo: 'madera' }]];
    const jugar = () => { const a = new Aldea(7); for (let i = 0; i < 3000; i++) { for (const [t, o] of ordenes) if (t === i) a.ordenar(o); a.avanzar(); } return a; };
    const a = jugar(); expect(foto(a)).toBe(foto(jugar()));
    // El registro alcanza para repetir la partida.
    const b = new Aldea(7); for (let i = 0; i < 3000; i++) { for (const r of a.registro) if (r.tick === i) b.ordenar(r.orden); b.avanzar(); }
    expect(foto(b)).toBe(foto(a));
  });
  it('sin órdenes nadie hace nada: el juego nunca asigna solo', () => {
    const a = new Aldea(7), antes = JSON.stringify(a.gente.map((x) => [x.este, x.sur, x.trabajo])); correr(a, 60);
    expect(JSON.stringify(a.gente.map((x) => [x.este, x.sur, x.trabajo]))).toBe(antes);
  });
  it.each([1, 2, 3, 7, 50, 999])('semilla %i: juntan, llevan y terminan la fogata sin atravesar nada', (s) => {
    const a = new Aldea(s), madera = total(a, 'madera', ['arbol', 'tronco']), piedra = total(a, 'piedra', ['piedra']);
    a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera' }); a.ordenar({ tipo: 'trabajo', aldeano: 1, trabajo: 'piedra' });
    let mal = 0, saltos = 0;
    const revisar = () => { for (const x of a.gente) { if (!a.libre(a.celdaDe(x))) mal++; if (Math.hypot(x.este - x.antesEste, x.sur - x.antesSur) > 0.2) saltos++; expect(x.lleva?.cantidad ?? 0).toBeLessThanOrEqual(CARGA_MAXIMA); } };
    let segundos = 0; while ((a.acopio.madera < 8 || a.acopio.piedra < 8) && segundos < 900) { correr(a, 1, revisar); segundos++; }
    expect(segundos).toBeLessThan(420);
    a.ordenar({ tipo: 'obra', clave: 'fogata', aldeano: 0 }); correr(a, 150, revisar);
    const f = a.edificios.find((e) => e.clave === 'fogata')!;
    expect(f.terminado).toBe(true); expect(f.puesto).toEqual(tipoEdificio('fogata').costo);
    expect(a.gente[0].trabajo).toBeNull(); // al terminar queda libre
    expect(mal).toBe(0); expect(saltos).toBe(0);
    expect(total(a, 'madera', ['arbol', 'tronco'])).toBe(madera); expect(total(a, 'piedra', ['piedra'])).toBe(piedra);
  });
  it('se suma al total recién al dejar en el acopio', () => {
    const a = new Aldea(7); a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera' });
    let cargado = false;
    for (let i = 0; i < 3000 && !a.acopio.madera; i++) { a.avanzar(); if (a.gente[0].lleva) { cargado = true; if (a.gente[0].accion.tipo !== 'dejar') expect(a.acopio.madera).toBe(0); } }
    expect(cargado).toBe(true); expect(a.acopio.madera).toBe(CARGA_MAXIMA);
  });
  it('empieza por la fuente tocada y después sigue solo', () => {
    const a = new Aldea(7), lejos = a.fuentes.filter((f) => f.tipo === 'arbol' && f.este > 45).sort((x, y) => Math.hypot(y.este - 46, y.sur - 41) - Math.hypot(x.este - 46, x.sur - 41))[20];
    a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera', fuente: lejos.id });
    correr(a, 120); expect(lejos.queda).toBeLessThan(lejos.total);
    correr(a, 300); expect(a.gente[0].trabajo).toBe('madera'); expect(a.acopio.madera).toBeGreaterThan(0);
  });
  it('si cambia de trabajo cargando algo, primero lo entrega', () => {
    const a = new Aldea(7); a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera' });
    while ((a.gente[0].lleva?.cantidad ?? 0) < 2) a.avanzar();
    a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'piedra' }); correr(a, 60);
    expect(a.acopio.madera).toBe(2);
  });
  it('con más habilidad cada unidad tarda menos', () => {
    const a = new Aldea(7), g = a.gente[0], lento = a.rapidez(g, 'madera'); g.habilidades.madera = 5; expect(a.rapidez(g, 'madera')).toBeGreaterThan(lento * 1.5);
    const b = new Aldea(7); b.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera' }); correr(b, 120); expect(b.gente[0].habilidades.madera).toBeGreaterThan(0);
  });
  it('si faltan materiales para la obra, espera y dice qué falta', () => {
    const a = new Aldea(7); a.ordenar({ tipo: 'obra', clave: 'fogata', aldeano: 1 }); correr(a, 10);
    expect(a.describir(a.gente[1])).toContain('falta 5 de madera y 6 de piedra');
    a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera' }); correr(a, 240); a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'piedra' }); correr(a, 400);
    expect(a.edificios[1].terminado).toBe(true);
  });
  it('dos personas construyen más rápido que una', () => {
    const mapa = crearMapa(7), cuanto = (n: number) => { const a = new Aldea(7, mapa); a.acopio.madera = a.acopio.piedra = 20; for (let i = 0; i < n; i++) a.ordenar({ tipo: 'obra', clave: 'fogata', aldeano: i }); let t = 0; while (!a.edificios[1]?.terminado && t < 5000) { a.avanzar(); t++; } return t; };
    expect(cuanto(2)).toBeLessThan(cuanto(1) * 0.75);
  });
  it('al construir juntos, cada persona ocupa su propio lugar', () => {
    const a = new Aldea(7); a.acopio.madera = a.acopio.piedra = 20; for (const g of a.gente) a.ordenar({ tipo: 'obra', clave: 'fogata', aldeano: g.id });
    let juntos = 0, encimados = 0;
    correr(a, 90, () => { const [x, y] = a.gente; if (x.accion.tipo === 'construir' && y.accion.tipo === 'construir') { juntos++; if (a.celdaDe(x) === a.celdaDe(y)) encimados++; } });
    expect(juntos).toBeGreaterThan(20); expect(encimados).toBe(0);
  });
  it('un edificio tiene frente y cara trasera: por atrás no se usa', () => {
    const a = new Aldea(7), e = a.edificios[0], filas = a.puestos(e).map((c) => Math.floor(c / a.ancho));
    expect(filas).not.toContain(e.sur - 1); expect(filas[0]).toBe(e.sur + e.alto);
  });
  it('no modifica el mapa original y 50 personas entran en el tiempo de un cuadro', () => {
    const mapa = crearMapa(7), copia = Array.from(mapa.celdas), a = new Aldea(7, mapa);
    for (let i = 2; i < 50; i++) a.gente.push({ ...structuredClone(a.gente[i % 2]), id: i });
    for (const g of a.gente) a.ordenar({ tipo: 'trabajo', aldeano: g.id, trabajo: g.id % 2 ? 'madera' : 'piedra' });
    const t = performance.now(); correr(a, 60); const porTick = (performance.now() - t) / (60 * TICKS);
    console.log('50 personas:', porTick.toFixed(3), 'ms por tick'); expect(porTick).toBeLessThan(4);
    expect(Array.from(mapa.celdas)).toEqual(copia);
  });
});
