import { describe, expect, it } from 'vitest';
import { Aldea, completar, CARGA_MAXIMA, EDIFICIOS, FAENAS, HABILIDADES, MATERIALES, Orden, Orientacion, TICKS, TIPOS_FUENTE, tipoEdificio } from '../src/sim/aldea';
import { crearMapa } from '../src/sim/mapa';
import { celdasTapadas, etapaDe, lugarDePieza, puestosDe, totalPiezas } from '../src/sim/obras';
import { fechaDe, mezclaDe, TICKS_DIA, TICKS_HORA } from '../src/sim/reloj';
import { Azar } from '../src/sim/azar';
import datosMapa from '../src/datos/mapa.json';
import { juntado, revisar } from './jugador';

const correr = (a: Aldea, segundos: number, cada?: () => void) => { for (let i = 0; i < segundos * TICKS; i++) { a.avanzar(); cada?.(); } };
/** Avanza hasta que se cumpla algo. Devuelve los segundos que pasaron, o -1 si no se cumplió. */
const hasta = (a: Aldea, listo: () => boolean, tope: number) => { for (let i = 0; i <= tope * TICKS; i++) { if (listo()) return i / TICKS; a.avanzar(); } return -1; };
const hora = (a: Aldea, h: number) => hasta(a, () => Math.abs(a.hora - h) < 0.01, 1500);
const foto = (a: Aldea) => JSON.stringify([a.foto(), Array.from(a.celdas)]);
const llenar = (a: Aldea, n = 30) => { for (const m of MATERIALES) a.edificios[0].guarda[m.clave] = n; };
const enFuentes = (a: Aldea, tipos: string[]) => a.fuentes.filter((f) => tipos.includes(f.tipo)).reduce((n, f) => n + f.queda, 0);
/** Un lugar donde entra el edificio, buscando desde el claro. */
const lugar = (a: Aldea, clave: string, sirve: (despejar: number[], este: number, sur: number) => boolean = () => true, o: Orientacion = 'sur', r0 = 4) => {
  for (let r = r0; r < 30; r += 0.6) for (let g = 0; g < 6.28; g += 0.3) {
    const este = datosMapa.claro.este + Math.cos(g) * r, sur = datosMapa.claro.sur + Math.sin(g) * r, l = a.evaluar(clave, este, sur, o); if (!l.motivo && sirve(l.despejar, este, sur)) return { este, sur, orientacion: o };
  }
  throw new Error(`sin lugar para ${clave}`);
};
const colocar = (a: Aldea, clave: string, l = lugar(a, clave, (d) => !d.length)) => { expect(a.ordenar({ tipo: 'colocar', clave, ...l })).toBe(true); return a.edificios[a.edificios.length - 1]; };
/** Un edificio ya hecho, para probar lo que viene después. */
const hecho = (a: Aldea, clave: string, l?: ReturnType<typeof lugar>) => { const e = colocar(a, clave, l); e.puesto = { ...tipoEdificio(clave).costo }; e.avance = 1; e.faltan = []; e.terminado = true; return e; };

describe('trabajar', () => {
  it('misma semilla y mismas órdenes dan el mismo resultado', () => {
    const b0 = new Aldea(7), l = lugar(b0, 'fogata', (d) => !d.length), l2 = lugar(b0, 'refugio', (d) => d.length > 0);
    const ordenes: [number, Orden][] = [[5, { tipo: 'trabajo', aldeano: 0, trabajo: 'madera' }], [9, { tipo: 'trabajo', aldeano: 1, trabajo: 'piedra' }], [700, { tipo: 'colocar', clave: 'fogata', ...l }], [701, { tipo: 'obra', edificio: 1, aldeano: 0 }], [1500, { tipo: 'trabajo', aldeano: 1, trabajo: 'comida' }], [6000, { tipo: 'colocar', clave: 'refugio', ...l2 }], [6001, { tipo: 'obra', edificio: 2, aldeano: 0 }], [9000, { tipo: 'derribar', edificio: 1 }]];
    const jugar = () => { const a = new Aldea(7); for (let i = 0; i < TICKS_DIA; i++) { for (const [t, o] of ordenes) if (t === i) a.ordenar(o); a.avanzar(); } return a; };
    const a = jugar(); expect(foto(a)).toBe(foto(jugar()));
    // El registro alcanza para repetir la partida.
    const b = new Aldea(7); for (let i = 0; i < TICKS_DIA; i++) { for (const r of a.registro) if (r.tick === i) b.ordenar(r.orden); b.avanzar(); }
    expect(foto(b)).toBe(foto(a));
  });
  it('sin órdenes nadie trabaja: el juego nunca asigna solo', () => {
    const a = new Aldea(7); correr(a, 1440 * 2, () => { for (const g of a.gente) if (g.trabajo !== null || g.lleva) throw new Error('trabajó solo'); });
    expect(a.edificios.length).toBe(1); expect(a.guardado('madera')).toBe(0);
  });
  it.each([1, 2, 3, 7, 50, 999])('semilla %i: juntan, llevan y terminan la fogata sin atravesar nada', (s) => {
    const a = new Aldea(s), mal = new Set<string>(), piedra = enFuentes(a, ['piedra']), mirar = () => { for (const m of revisar(a)) mal.add(m); };
    a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera' }); a.ordenar({ tipo: 'trabajo', aldeano: 1, trabajo: 'piedra' });
    let segundos = 0; while ((a.guardado('madera') < 8 || a.guardado('piedra') < 8) && segundos < 900) { correr(a, 1, mirar); segundos++; }
    expect(segundos).toBeLessThan(420);
    const f = colocar(a, 'fogata'); a.ordenar({ tipo: 'obra', edificio: f.id, aldeano: 0 }); correr(a, 150, mirar);
    expect(f.terminado).toBe(true); expect(f.puesto).toEqual(tipoEdificio('fogata').costo);
    expect(a.gente[0].trabajo).toBeNull(); // al terminar queda libre
    expect([...mal]).toEqual([]);
    expect(enFuentes(a, ['piedra']) + juntado(a, 'piedra')).toBe(piedra); // la piedra no vuelve a crecer: no se pierde ni se inventa ninguna
  });
  it('se suma al total recién al dejar en el acopio', () => {
    const a = new Aldea(7); a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera' });
    let cargado = false;
    for (let i = 0; i < 3000 && !a.guardado('madera'); i++) { a.avanzar(); if (a.gente[0].lleva) { cargado = true; if (a.gente[0].accion.tipo !== 'dejar') expect(a.guardado('madera')).toBe(0); } }
    expect(cargado).toBe(true); expect(a.guardado('madera')).toBe(CARGA_MAXIMA);
  });
  it('empieza por la fuente tocada y después sigue solo', () => {
    const a = new Aldea(7), lejos = a.fuentes.filter((f) => f.tipo === 'arbol' && f.este > 45).sort((x, y) => Math.hypot(y.este - 46, y.sur - 41) - Math.hypot(x.este - 46, x.sur - 41))[20];
    a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera', fuente: lejos.id });
    correr(a, 120); expect(lejos.queda).toBeLessThan(lejos.total);
    correr(a, 300); expect(a.gente[0].trabajo).toBe('madera'); expect(a.guardado('madera')).toBeGreaterThan(0);
  });
  it('si cambia de trabajo cargando algo, primero lo entrega', () => {
    const a = new Aldea(7); a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera' });
    while ((a.gente[0].lleva?.cantidad ?? 0) < 2) a.avanzar();
    a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'piedra' }); correr(a, 60);
    expect(a.guardado('madera')).toBe(2);
  });
  it('con más habilidad cada unidad tarda menos', () => {
    const a = new Aldea(7), g = a.gente[0], lento = a.rapidez(g, 'madera'); g.habilidades.madera = 5; expect(a.rapidez(g, 'madera')).toBeGreaterThan(lento * 1.5);
    const b = new Aldea(7); b.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera' }); correr(b, 120); expect(b.gente[0].habilidades.madera).toBeGreaterThan(0);
  });
  it('con el depósito lleno espera y avisa; si cambia de trabajo, deja la carga en el suelo y otro la puede levantar', () => {
    const a = new Aldea(7); a.edificios[0].guarda.madera = 28; a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera' });
    expect(hasta(a, () => a.problemas().some((p) => p.clave === 'lleno'), 200)).toBeGreaterThan(0);
    expect(a.guardado('madera')).toBe(30); const lleva = a.gente[0].lleva!.cantidad; expect(lleva).toBeGreaterThan(0);
    a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'piedra' }); correr(a, 60);
    const pila = a.fuentes.find((f) => f.tipo === 'pila')!; expect(pila.queda).toBe(lleva); expect(pila.material).toBe('madera');
    a.edificios[0].guarda.madera = 0; a.ordenar({ tipo: 'trabajo', aldeano: 1, trabajo: 'madera', fuente: pila.id }); correr(a, 40);
    expect(pila.fuera).toBe(true);
  });
  it('no modifica el mapa original y 50 personas entran en el tiempo de un cuadro', () => {
    const mapa = crearMapa(7), copia = Array.from(mapa.celdas), a = new Aldea(7, mapa);
    for (let i = 2; i < 50; i++) a.gente.push({ ...structuredClone(a.gente[i % 2]), id: i });
    for (const g of a.gente) a.ordenar({ tipo: 'trabajo', aldeano: g.id, trabajo: FAENAS[g.id % FAENAS.length].clave });
    const t = performance.now(); correr(a, 60); const porTick = (performance.now() - t) / (60 * TICKS);
    console.log('50 personas:', porTick.toFixed(3), 'ms por tick'); expect(porTick).toBeLessThan(4);
    expect(Array.from(mapa.celdas)).toEqual(copia);
  });
});

describe('construir', () => {
  it('si faltan materiales, espera y dice qué falta; cuando llegan, sigue', () => {
    const a = new Aldea(7), f = colocar(a, 'fogata'); a.ordenar({ tipo: 'obra', edificio: f.id, aldeano: 1 }); correr(a, 25);
    expect(a.describir(a.gente[1])).toContain('falta 6 de piedra'); expect(a.problemas()).toContainEqual(expect.objectContaining({ clave: 'falta', edificio: f.id }));
    a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera' }); correr(a, 240); a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'piedra' });
    expect(hasta(a, () => f.terminado, 460)).toBeGreaterThan(0); expect(a.avisos.some((v) => v.clave === 'obra' && v.edificio === f.id)).toBe(true);
  });
  it('dos personas construyen más rápido que una, cada una en su lugar', () => {
    const mapa = crearMapa(7), cuanto = (n: number) => {
      const a = new Aldea(7, mapa); llenar(a); const f = colocar(a, 'refugio'); for (let i = 0; i < n; i++) a.ordenar({ tipo: 'obra', edificio: f.id, aldeano: i }); let juntos = 0, encimados = 0;
      const t = hasta(a, () => { const [x, y] = a.gente; if (x.accion.tipo === 'construir' && y.accion.tipo === 'construir') { juntos++; if (a.celdaDe(x) === a.celdaDe(y)) encimados++; } return f.terminado; }, 600);
      if (n === 2) { expect(juntos).toBeGreaterThan(100); expect(encimados).toBe(0); } return t;
    };
    const uno = cuanto(1); expect(uno).toBeGreaterThan(0); expect(cuanto(2)).toBeLessThan(uno * 0.75);
  });
  it('se construye pieza por pieza y por etapas: cimientos, después madera y al final el techo, siempre con alguien al lado', () => {
    const a = new Aldea(7), t = tipoEdificio('almacen'); for (const m of MATERIALES) a.edificios[0].guarda[m.clave] = 30; const e = colocar(a, 'almacen'); for (const g of a.gente) a.ordenar({ tipo: 'obra', edificio: e.id, aldeano: g.id });
    const puestas: number[] = []; let antes = [...e.faltan], maximo = 0, sinMadera = 0;
    expect(hasta(a, () => {
      const nuevas = antes.filter((p) => !e.faltan.includes(p)); antes = [...e.faltan]; puestas.push(...nuevas); maximo = Math.max(maximo, nuevas.length);
      for (const p of nuevas) { const { etapa } = etapaDe(t, p), l = lugarDePieza(t, e, p); expect(antes.every((x) => etapaDe(t, x).etapa >= etapa)).toBe(true); expect(Math.min(...a.gente.map((g) => Math.hypot(g.este - l.este, g.sur - l.sur)))).toBeLessThan(4); }
      const manos = a.gente.filter((g) => g.accion.tipo === 'construir').map((g) => g.accion.pieza); expect(new Set(manos).size).toBe(manos.length);
      if (nuevas.some((p) => t.etapas[etapaDe(t, p).etapa].costo.piedra) && (e.puesto.madera ?? 0) < t.costo.madera) sinMadera++;
      return e.terminado;
    }, 700)).toBeGreaterThan(60);
    expect(puestas.length).toBe(totalPiezas(t)); expect(maximo).toBeLessThanOrEqual(2); expect(sinMadera).toBeGreaterThan(5); // los cimientos no esperan a la madera
  });
  it('quien construye termina un lado antes de pasar a otro: no va y viene', () => {
    // En el almacén de antes, cada tronco obligaba a cruzar la obra de punta a punta.
    for (const [clave, vueltas] of [['almacen', 5], ['refugio', 4]] as const) for (const orientacion of ['sur', 'este'] as const) {
      const a = new Aldea(7), t = tipoEdificio(clave); for (const m of MATERIALES) a.edificios[0].guarda[m.clave] = 30; const e = colocar(a, clave, lugar(a, clave, (d) => !d.length, orientacion)); e.puesto = { ...t.costo }; a.ordenar({ tipo: 'obra', edificio: e.id, aldeano: 0 });
      const g = a.gente[0]; hasta(a, () => g.accion.tipo === 'construir', 60); const desde = g.andado; expect(hasta(a, () => e.terminado, 700)).toBeGreaterThan(0);
      expect(g.andado - desde).toBeLessThan(vueltas * 2 * (t.ancho + t.alto + 4)); // en vueltas enteras alrededor de la obra
    }
  });
  it('todo edificio tiene frente y cara trasera, en las cuatro orientaciones: por atrás no se usa', () => {
    const a = new Aldea(7);
    for (const [o, fx, fy] of [['sur', 0, 1], ['norte', 0, -1], ['este', 1, 0], ['oeste', -1, 0]] as const) for (const [e, s] of [[40, 40], [40.37, 40.81]]) {
      const h = { este: e, sur: s, orientacion: o, ancho: fx ? 3 : 4, alto: fx ? 4 : 3 }, adelante = (c: number) => ((c % a.ancho) + 0.5 - e) * fx + (Math.floor(c / a.ancho) + 0.5 - s) * fy; // metros desde el centro hacia el frente
      const todos = puestosDe(a, h), frente = puestosDe(a, h, true), tapadas = celdasTapadas(a, h);
      expect(frente.length).toBeGreaterThan(1); expect(todos.length).toBeGreaterThan(frente.length); expect(todos.slice(0, frente.length)).toEqual(frente);
      for (const c of frente) expect(adelante(c)).toBeGreaterThan(1.8); for (const c of todos) { expect(adelante(c)).toBeGreaterThan(-1.85); expect(tapadas).not.toContain(c); }
    }
  });
  it('se puede colocar en cualquier punto, no solo en cuadros enteros', () => {
    const a = new Aldea(7), l = lugar(a, 'almacen', (d) => !d.length); let bien = 0;
    for (let i = 0; i < 20; i++) if (!a.evaluar('almacen', l.este + i * 0.031, l.sur + i * 0.017, 'sur').motivo) bien++;
    expect(bien).toBeGreaterThan(10); const e = colocar(a, 'almacen', { ...l, este: l.este + 0.031 }); expect(e.este).toBe(l.este + 0.031);
  });
  it('no deja construir en el agua, encimado, fuera del mapa, sin entrada ni tapando otra', () => {
    const a = new Aldea(7), casa = a.edificios[0], porque = (clave: string, e: number, s: number, o: Orientacion = 'sur') => a.evaluar(clave, e, s, o).motivo;
    const agua = a.celdas.findIndex((c, i) => c === 1 && Math.floor(i / a.ancho) === 40); expect(porque('refugio', (agua % a.ancho) + 1.5, 40)).toBe('Ahí hay agua');
    expect(porque('refugio', casa.este + 2, casa.sur)).toBe('Está muy cerca de otro edificio'); expect(porque('refugio', 2, 2)).toBe('Se sale del mapa');
    // Un almacén ancho pegado al frente del acopio le tapa la entrada, o queda demasiado cerca.
    expect(['Taparía la entrada de otro edificio', null]).toContain(porque('almacen', casa.este, casa.sur + 1 + 1.5 + 0.55, 'norte'));
    expect(a.ordenar({ tipo: 'colocar', clave: 'refugio', este: 2, sur: 2, orientacion: 'sur' })).toBe(false); expect(a.edificios.length).toBe(1);
    // Del otro lado del río no se puede llegar.
    let lejos = 0; for (let s = 8; s < 72; s += 4) { let e = 2; for (; e < 30; e += 1) { const m = porque('refugio', e, s); if (m === 'No se puede llegar a la entrada') lejos++; if (m === null) expect(a.mapa.orilla(e, s)).toBeGreaterThan(0.4); } }
    expect(lejos).toBeGreaterThan(10);
  });
  it('en terreno empinado no se puede: montañas y cañones van a quedar excluidos solos', () => {
    const mapa = crearMapa(7), a = new Aldea(7, { ...mapa, altura: (e, s) => mapa.altura(e, s) + (e > 47 ? (e - 47) * 0.9 : 0) }), l = lugar(a, 'refugio', (_, e) => e < 45);
    expect(l.este).toBeLessThan(45); expect(a.evaluar('refugio', 52, 42, 'sur').motivo).toBe('El terreno es muy empinado');
  });
  // Donde el juego dice que se puede, de verdad se llega y se termina: en cualquier punto, orientación y semilla.
  it.each([1, 7, 38, 54])('semilla %i: todo lo que se deja colocar se puede terminar', (s) => {
    const mapa = crearMapa(s), az = new Azar(s), claves = EDIFICIOS.filter((t) => !t.alEmpezar).map((t) => t.clave); let hechos = 0, talados = 0;
    for (let i = 0; i < 60; i++) {
      const a = new Aldea(s, mapa), este = az.entre(20, 76), sur = az.entre(4, 76), clave = claves[i % claves.length], orientacion = (['norte', 'sur', 'este', 'oeste'] as const)[az.entero(4)];
      const l = a.evaluar(clave, este, sur, orientacion); if (l.motivo) continue;
      llenar(a); const e = colocar(a, clave, { este, sur, orientacion }); for (const g of a.gente) { g.saciedad = 100; a.ordenar({ tipo: 'obra', edificio: e.id, aldeano: g.id }); }
      const mal = new Set<string>(), t = hasta(a, () => { if (a.tick % 7 === 0) for (const m of revisar(a)) mal.add(m); return e.terminado; }, 700);
      expect([...mal]).toEqual([]); expect(t, `${clave} en ${este}, ${sur} ${orientacion}: ${a.gente.map((g) => a.describir(g))}`).toBeGreaterThan(0);
      for (const id of l.despejar) expect(a.fuentes[id].fuera).toBe(true); hechos++; talados += l.despejar.filter((id) => a.fuentes[id].tipo === 'arbol').length;
    }
    expect(hechos).toBeGreaterThan(12); expect(talados).toBeGreaterThan(3);
  });
  it('tala lo que hay en el lugar: la madera va a la obra y lo que sobra queda en una pila', () => {
    const a = new Aldea(7), esArbol = (id: number) => a.fuentes[id].tipo === 'arbol', l = lugar(a, 'refugio', (d) => d.filter(esArbol).length >= 2), e = colocar(a, 'refugio', l), arboles = e.despejar.filter(esArbol).map((id) => a.fuentes[id]);
    const da = e.despejar.reduce((n, id) => n + (TIPOS_FUENTE[a.fuentes[id].tipo].despeja.material === 'madera' ? a.fuentes[id].rinde < 0 ? a.fuentes[id].queda : a.fuentes[id].rinde : 0), 0);
    expect(arboles.every((f) => !a.libre(f.celda))).toBe(true); a.ordenar({ tipo: 'obra', edificio: e.id, aldeano: 0 });
    expect(hasta(a, () => !e.despejar.length, 600)).toBeGreaterThan(20); correr(a, 1);
    expect(arboles.every((f) => f.fuera)).toBe(true); expect(e.puesto.madera).toBe(Math.min(da, tipoEdificio('refugio').costo.madera)); expect(juntado(a, 'madera')).toBe(da);
    if (da > e.puesto.madera) expect(a.fuentes.some((f) => f.tipo === 'pila' && f.material === 'madera')).toBe(true);
    expect(a.gente[0].habilidades.madera).toBeGreaterThan(0);
  });
  it('si hay alguien parado donde va la obra, se corre solo', () => {
    const a = new Aldea(7), g = a.gente[0], l = { este: g.este + 3, sur: g.sur + 3, orientacion: 'sur' as const }; g.este += 3; g.sur += 3; g.antesEste = g.este; g.antesSur = g.sur;
    expect(a.evaluar('refugio', l.este, l.sur, 'sur').motivo).toBeNull(); const e = colocar(a, 'refugio', l); llenar(a); a.ordenar({ tipo: 'obra', edificio: e.id, aldeano: 1 });
    expect(hasta(a, () => e.terminado, 400)).toBeGreaterThan(0); expect(a.libre(a.celdaDe(g))).toBe(true);
  });
  it('derribar devuelve la mitad, cancelar una obra devuelve todo, y nunca se pierde lo guardado', () => {
    const a = new Aldea(7), costo = tipoEdificio('almacen').costo; expect(a.sePuedeDerribar(a.edificios[0])).toBe(false); expect(a.ordenar({ tipo: 'derribar', edificio: 0 })).toBe(false); // el único lugar para guardar
    const e = hecho(a, 'almacen'); e.guarda = { piedra: 17, bayas: 5 }; const libres = Array.from(a.celdas, (_, c) => a.libre(c));
    expect(a.ordenar({ tipo: 'derribar', edificio: e.id })).toBe(true); expect(juntado(a, 'madera')).toBe(costo.madera / 2); expect(juntado(a, 'piedra')).toBe(17 + costo.piedra / 2); expect(juntado(a, 'bayas')).toBe(5);
    expect(Array.from(a.celdas, (_, c) => a.libre(c)).filter((x, c) => x && !libres[c]).length).toBeGreaterThan(8); // el lugar vuelve a quedar libre
    const o = colocar(a, 'refugio'); o.puesto = { madera: 7 }; const antes = juntado(a, 'madera'); a.ordenar({ tipo: 'obra', edificio: o.id, aldeano: 0 }); a.ordenar({ tipo: 'derribar', edificio: o.id }); expect(juntado(a, 'madera')).toBe(antes); expect(a.gente[0].trabajo).toBeNull();
  });
  it('para construir usa también lo que quedó en el suelo', () => {
    const a = new Aldea(7), e = hecho(a, 'fogata'); a.ordenar({ tipo: 'derribar', edificio: e.id }); expect(a.guardado('madera')).toBe(0);
    const f = colocar(a, 'fogata'); a.edificios[0].guarda = { madera: 3, piedra: 3 }; a.ordenar({ tipo: 'obra', edificio: f.id, aldeano: 0 }); expect(hasta(a, () => f.terminado, 300)).toBeGreaterThan(0); expect(juntado(a, 'piedra')).toBe(6);
  });
});

describe('el día', () => {
  it('un día dura 24 minutos, cada estación 7 días y el año 28, y empieza en primavera', () => {
    expect(TICKS_DIA / TICKS / 60).toBe(24); expect(fechaDe(0)).toEqual({ ano: 1, estacion: 0, dia: 1, hora: 7 });
    expect(fechaDe(TICKS_DIA * 7)).toMatchObject({ estacion: 1, dia: 1 }); expect(fechaDe(TICKS_DIA * 21)).toMatchObject({ ano: 1, estacion: 3 }); expect(fechaDe(TICKS_DIA * 28)).toMatchObject({ ano: 2, estacion: 0, dia: 1 });
  });
  it('de noche duermen todos y a la mañana siguen con su trabajo', () => {
    const a = new Aldea(7); a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'comida' }); a.ordenar({ tipo: 'trabajo', aldeano: 1, trabajo: 'madera' });
    expect(a.todosDuermen()).toBe(false); hora(a, 23); expect(a.todosDuermen()).toBe(true); hora(a, 5.9); expect(a.todosDuermen()).toBe(true); a.edificios[0].guarda.madera = 0; const antes = 0;
    hora(a, 10); expect(a.gente.map((g) => g.rutina)).toEqual(['trabajar', 'trabajar']); expect(a.gente.map((g) => g.trabajo)).toEqual(['comida', 'madera']); expect(a.guardado('madera')).toBeGreaterThan(antes);
  });
  it('en un refugio descansan mejor que junto al fuego, y ahí mejor que en el suelo', () => {
    const dormir = (claves: string[]) => { const a = new Aldea(7); for (const c of claves) hecho(a, c); hora(a, 23); const adentro = a.gente.map((g) => g.adentro !== null); hora(a, 7.5); expect(a.gente.every((g) => g.adentro === null)).toBe(true); return { adentro, descanso: a.gente.map((g) => g.descanso) }; };
    const suelo = dormir([]), fuego = dormir(['fogata']), refugio = dormir(['fogata', 'refugio']);
    expect(suelo.adentro).toEqual([false, false]); expect(refugio.adentro).toEqual([true, true]);
    for (let i = 0; i < 2; i++) { expect(refugio.descanso[i]).toBe(1); expect(fuego.descanso[i]).toBeLessThan(1); expect(suelo.descanso[i]).toBeLessThan(fuego.descanso[i]); }
  });
  it('una orden dada en la hora de descanso se cumple sí o sí, aunque duerman; sin dormir, al otro día rinden menos', () => {
    const a = new Aldea(7), [uno, dos] = a.gente; hecho(a, 'refugio'); hora(a, 23.5); expect(a.todosDuermen()).toBe(true);
    a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera' }); correr(a, 40); expect(uno.rutina).toBe('trabajar'); expect(uno.adentro).toBe(null); expect(['caminar', 'juntar']).toContain(uno.accion.tipo); expect(dos.accion.tipo).toBe('dormir'); expect(a.todosDuermen()).toBe(false);
    hora(a, 5); expect(uno.rutina).toBe('trabajar'); expect(a.guardado('madera')).toBeGreaterThan(8); hora(a, 9); expect(uno.descanso).toBe(0.7); expect(dos.descanso).toBe(1); hora(a, 23.5); expect(uno.accion.tipo).toBe('dormir'); // la noche siguiente descansa
    // "Dejar libre" lo manda a dormir. A quien le faltaba poco para levantarse no le pesa.
    a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'piedra' }); correr(a, 20); a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: null }); correr(a, 60); expect(uno.accion.tipo).toBe('dormir');
    hora(a, 5); for (const g of a.gente) g.saciedad = 100; a.ordenar({ tipo: 'trabajo', aldeano: 1, trabajo: 'piedra' }); correr(a, 10); expect(dos.rutina).toBe('trabajar'); hora(a, 9); expect(dos.descanso).toBe(1);
  });
  it('de noche, repetir la orden de una obra que ya tenía la hace seguir hasta terminarla, y después duerme', () => {
    const a = new Aldea(7); for (const m of MATERIALES) a.edificios[0].guarda[m.clave] = 30; const e = colocar(a, 'almacen'), g = a.gente[0]; hora(a, 20.5); a.ordenar({ tipo: 'obra', edificio: e.id, aldeano: 0 }); correr(a, 60);
    expect(e.avance + Object.keys(e.puesto).length).toBeGreaterThan(0); expect(hasta(a, () => e.terminado, 700)).toBeGreaterThan(0); correr(a, 90); expect(g.accion.tipo).toBe('dormir');
  });
  it('si a la obra le falta poco, la termina antes de ir a descansar', () => {
    const a = new Aldea(7), e = colocar(a, 'refugio'); hora(a, 19.5); e.puesto = { ...tipoEdificio('refugio').costo }; e.faltan = e.faltan.slice(-22); a.ordenar({ tipo: 'obra', edificio: e.id, aldeano: 0 }); hora(a, 20.05); expect(e.terminado).toBe(false);
    hora(a, 21.8); expect(e.terminado).toBe(true); hora(a, 23); expect(a.gente[0].accion.tipo).toBe('dormir');
  });
  it('comen solos lo guardado; sin comida, trabajan hasta la mitad de rápido', () => {
    const a = new Aldea(7); a.edificios[0].guarda.bayas = 30; hora(a, 21.5); expect(a.guardado('bayas')).toBeLessThan(30); expect(Math.min(...a.gente.map((g) => g.saciedad))).toBeGreaterThan(80);
    const b = new Aldea(7); correr(b, 1440 * 1.2); for (const g of b.gente) { g.saciedad = 0; expect(b.porHambre(g)).toBe(0.5); } expect(b.problemas().some((p) => p.clave === 'hambre')).toBe(true); expect(b.avisos.some((v) => v.clave === 'hambre' && v.importante)).toBe(true);
  });
  it('avisa por cada persona con hambre, y distingue si hay algo para comer', () => {
    const a = new Aldea(7), hambre = () => a.problemas().filter((p) => p.clave === 'hambre'); expect(hambre()).toEqual([]);
    a.gente[1].saciedad = 20; expect(hambre()).toMatchObject([{ aldeano: a.gente[1].id, grave: true }]);
    a.edificios[0].guarda.bayas = 10; a.gente[0].saciedad = 20; expect(hambre().map((p) => [p.aldeano, p.grave])).toEqual([[a.gente[0].id, false], [a.gente[1].id, false]]);
  });
  it('con hambre, comer va primero: deja de ir al trabajo, va derecho a la comida y después sigue con lo suyo', () => {
    const a = new Aldea(7), g = a.gente[0]; llenar(a); a.edificios[0].guarda.madera = 0; a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera' });
    expect(hasta(a, () => g.accion.tipo === 'caminar' && !g.lleva, 60)).toBeGreaterThanOrEqual(0); g.saciedad = 30;
    expect(hasta(a, () => g.rutina === 'comer', 2)).toBeGreaterThanOrEqual(0); expect(hasta(a, () => g.saciedad > 60, 90)).toBeGreaterThan(0);
    expect(g.trabajo).toBe('madera'); expect(hasta(a, () => g.accion.tipo === 'juntar', 120)).toBeGreaterThan(0);
  });
  it('también come lo que quedó en el suelo y lo que tiene en las manos', () => {
    const a = new Aldea(7), g = a.gente[0]; a.edificios[0].guarda = {}; g.lleva = { material: 'bayas', cantidad: 4 }; g.saciedad = 20; a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera' });
    expect(hasta(a, () => g.saciedad > 30, 30)).toBeGreaterThan(0); expect(g.lleva).toBeNull();
    const b = new Aldea(7), h = b.gente[0], c = b.edificios[0]; llenar(b); b.ordenar({ tipo: 'colocar', clave: 'almacen', ...lugar(b, 'almacen', (d) => !d.length) }); const e = b.edificios[1]; e.terminado = true; e.faltan = []; e.guarda = { bayas: 20 }; c.guarda = {};
    b.ordenar({ tipo: 'derribar', edificio: e.id }); h.saciedad = 20; b.gente[1].saciedad = 100; b.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'madera' });
    expect(b.hayComida()).toBe(true); expect(hasta(b, () => h.saciedad > 60, 90)).toBeGreaterThan(0);
  });
  it('al derribar un almacén, todo lo guardado cae al suelo en pilas chicas, sin perder nada', () => {
    const a = new Aldea(7); llenar(a); a.ordenar({ tipo: 'colocar', clave: 'almacen', ...lugar(a, 'almacen', (d) => !d.length) }); const e = a.edificios[1]; e.terminado = true; e.faltan = []; e.puesto = {}; e.guarda = { madera: 60, piedra: 45, fibras: 7, bayas: 30 };
    a.ordenar({ tipo: 'derribar', edificio: e.id }); const p = a.fuentes.filter((f) => f.tipo === 'pila' && !f.fuera);
    for (const [m, n] of Object.entries({ madera: 60, piedra: 45, fibras: 7, bayas: 30 })) expect(p.filter((f) => f.material === m).reduce((x, f) => x + f.queda, 0), m).toBe(n);
    expect(Math.max(...p.map((f) => f.queda))).toBeLessThanOrEqual(12); expect(new Set(p.map((f) => f.celda)).size).toBe(p.length); expect(p.every((f) => a.libre(f.celda) && Math.hypot(f.este - e.este, f.sur - e.sur) < 7)).toBe(true);
  });
  it('si hay poca comida, se reparte', () => {
    const a = new Aldea(7); hora(a, 19.9); a.edificios[0].guarda.bayas = 6; for (const g of a.gente) g.saciedad = 40; hora(a, 21.9); expect(a.guardado('bayas')).toBe(0); for (const g of a.gente) expect(g.saciedad).toBeGreaterThan(44);
  });
  it('la comida se echa a perder, y en el almacén dura más', () => {
    const queda = (enAlmacen: boolean) => { const a = new Aldea(7), e = enAlmacen ? hecho(a, 'almacen') : a.edificios[0]; for (const g of a.gente) g.saciedad = 100; e.guarda.bayas = 30; a.gente.length = 0; correr(a, 1440 * 3); expect(Number.isInteger(e.guarda.bayas)).toBe(true); return e.guarda.bayas; };
    const acopio = queda(false), almacen = queda(true); expect(acopio).toBeLessThan(20); expect(almacen).toBeGreaterThan(acopio + 4); expect(almacen).toBeLessThan(30);
  });
  it('las bayas vuelven a crecer en primavera y se terminan en invierno; las ramas vuelven despacio', () => {
    const a = new Aldea(7), arbusto = a.fuentes.filter((f) => f.tipo === 'arbusto'), arbol = a.fuentes.filter((f) => f.tipo === 'arbol'), suma = (l: typeof arbol) => l.reduce((n, f) => n + f.queda, 0); a.gente.length = 0;
    for (const f of [...arbusto, ...arbol]) f.queda = 0; correr(a, 1440); const bayas = suma(arbusto), ramas = suma(arbol); expect(bayas).toBeGreaterThan(arbusto.length); expect(ramas).toBeGreaterThan(0); expect(ramas).toBeLessThan(arbol.length);
    a.tick = TICKS_DIA * 21; correr(a, 1440 * 5); expect(suma(arbusto)).toBe(0);
  });
});

describe('materiales nuevos', () => {
  it('un material, su faena y su receta se agregan solo con datos', () => {
    const fuera = [() => MATERIALES.pop(), () => FAENAS.pop(), () => EDIFICIOS.pop()];
    MATERIALES.push({ clave: 'resina', nombre: 'Resina' }); FAENAS.push({ clave: 'resina', nombre: 'Juntar resina', corto: 'Resina', haciendo: 'Junta resina', material: 'resina', habilidad: Object.keys(HABILIDADES)[0], segundos: 5, fuentes: ['arbol'] });
    const etapa = { haciendo: '', gesto: 'apoyar', piezas: 2, segundos: 3 };
    EDIFICIOS.push(completar({ clave: 'antorcha', nombre: 'Antorcha', seccion: 'fuego', ancho: 1, alto: 1, habilidad: 'construccion', etapas: [{ ...etapa, nombre: 'Palo', costo: { madera: 2 } }, { ...etapa, nombre: 'Resina', costo: { resina: 6 } }] }));
    try {
      const a = new Aldea(7); a.ordenar({ tipo: 'trabajo', aldeano: 0, trabajo: 'resina' }); a.ordenar({ tipo: 'trabajo', aldeano: 1, trabajo: 'madera' }); expect(hasta(a, () => a.guardado('resina') >= 8 && a.guardado('madera') >= 4, 500)).toBeGreaterThan(0);
      const e = colocar(a, 'antorcha'); a.ordenar({ tipo: 'obra', edificio: e.id, aldeano: 0 }); expect(hasta(a, () => e.terminado, 200)).toBeGreaterThan(0); expect(e.puesto).toEqual({ resina: 6, madera: 2 });
    } finally { for (const f of fuera) f(); }
  });
});

describe('estaciones', () => {
  const en = (dias: number) => mezclaDe(dias * TICKS_DIA - 7 * TICKS_HORA);
  it('llegan al máximo a los 2 días y medio, se mantienen y desde el día 5 dejan lugar a la que sigue', () => {
    expect(en(0.3)).toEqual({ de: 0, a: 0, k: 1 }); // la partida empieza con la primavera ya entrada
    for (const e of [1, 2, 3]) { for (const d of [2.5, 3, 4]) expect(en(e * 7 + d)).toEqual({ de: e, a: e, k: 1 }); const x = en(e * 7 + 5); expect([x.de, x.a]).toEqual([e, (e + 1) % 4]); expect(x.k).toBeGreaterThan(0); }
  });
  it('nunca cambian de golpe', () => {
    const pesos = (dias: number) => { const m = en(dias), p = [0, 0, 0, 0]; p[m.de] += 1 - m.k; p[m.a] += m.k; return p; };
    let antes = pesos(0.3), peor = 0; for (let d = 0.3; d < 56; d += 1 / 24) { const p = pesos(d); peor = Math.max(peor, ...p.map((x, i) => Math.abs(x - antes[i]))); antes = p; } expect(peor).toBeLessThan(0.02); // por hora de juego
  });
});
describe('horas', () => { it('el paso de hora cae siempre en una hora entera', () => { for (let t = TICKS_HORA; t < TICKS_DIA * 2; t += TICKS_HORA) expect(Math.abs(fechaDe(t).hora - Math.round(fechaDe(t).hora))).toBeLessThan(1e-9); }); });
