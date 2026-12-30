import { describe, expect, it } from 'vitest';
import { Azar } from '../src/sim/azar';
import { BOLSAS, CONSTRUCCIONES, costoDe, esBolsa, FUENTES, GRUPOS, loQueDa, loQueTala, material, MATERIALES, RECETAS, sirven, tipoBolsa, VIDA } from '../src/sim/cosas';
import { alcanza, type Bolsa, casillas, cuantos, type De, dividir, gastar, girar, type Inventario, inventarioNuevo, meter, meterBolsa, mover, noEntra, ordenar, pesoDe, pilas, ponerse, revisar, sacar, sacarse, soltar, montonDe, topeEnParte, trajinar } from '../src/sim/inventario';
import { Juego, type Orden } from '../src/sim/juego';
import { Mundo } from '../src/sim/mundo';
import { terminada } from '../src/sim/obras';
import { abrir, guardar } from '../src/sim/partida';
import { TICKS } from '../src/sim/reloj';

const m = new Mundo(7), nuevo = () => new Juego(7, 'mujer', m), libre = (j: Juego, s = 60) => { for (let i = 0; i < TICKS * s && (j.accion || i < 2); i++) j.avanzar(); }, pide = (j: Juego, ...l: Orden[]) => { for (const o of l) j.ordenar(o); j.avanzar(); };
const parte = (clave: string, i = 0) => tipoBolsa(clave).partes[i], pantalon = (inv: Inventario) => inv.puestas[0];
/** Con la mochila puesta, o la bolsa. */
const con = (...claves: string[]) => { const inv = inventarioNuevo(); for (const c of claves) { meter(inv, c, 1); expect(ponerse(inv, inv.barra.findIndex((x) => x?.que === c))).toBeNull(); } return inv; };
/** Todo lo que hay, también adentro de las bolsas sin poner. */
const contar = (l: { que: string; n: number; bolsa?: Bolsa }[], r: Record<string, number> = {}) => { for (const p of l) { r[p.que] = (r[p.que] ?? 0) + p.n; if (p.bolsa) contar(p.bolsa.partes.flat(), r); } return r; };
const todo = (inv: Inventario) => { const r = contar([...inv.barra.filter((x) => !!x), ...inv.puestas.map((b) => ({ que: b.clave, n: 1, bolsa: b }))]); return Object.fromEntries(Object.entries(r).sort()); };

describe('medidas y peso', () => {
  it('el peso sale de las medidas: ninguno está escrito, y lo compuesto pesa lo que sus partes', () => {
    for (const x of MATERIALES) { expect(x.peso, x.clave).toBeGreaterThan(0); expect(x.alto, x.clave).toBeLessThanOrEqual(x.ancho); expect(x.ancho, x.clave).toBeLessThanOrEqual(x.largo); if (x.partes) expect(x.peso).toBeCloseTo(Object.entries(x.partes).reduce((s, [q, n]) => s + material(q).peso * n, 0), 2); }
    expect(material('ramas').peso).toBeCloseTo(0.78, 2); expect(material('piedra').peso).toBeCloseTo(1.1, 1); expect(material('gruesa').peso).toBeGreaterThan(5);
  });
  it('lo que se fabrica está hecho de lo que pide su receta', () => { for (const r of RECETAS) for (const q of Object.keys(r.da)) { const partes = material(q).partes!; for (const [g, n] of Object.entries(r.costo)) expect(Object.entries(partes).filter(([p]) => sirven(g).includes(p)).reduce((s, [, k]) => s + k, 0), `${q} ${g}`).toBe(n); } });
  it('hay 6 tipos de rama, con 5 largos y 5 grosores entre los de la barra y los bolsillos', () => { const l = MATERIALES.filter((x) => x.familia === 'rama'); expect(l.length).toBe(6); expect(new Set(l.map((x) => `${x.largo}x${x.ancho}`)).size).toBe(6); expect(new Set(l.map((x) => x.largo)).size).toBe(5); expect(new Set(l.map((x) => x.ancho)).size).toBe(5); });
  it('los tamaños distintos ocupan casillas distintas, y girado se dan vuelta', () => { expect(casillas('bayas')).toEqual({ ancho: 1, alto: 1 }); expect(casillas('ramita-corta')).toEqual({ ancho: 4, alto: 1 }); expect(casillas('ramita-corta', true)).toEqual({ ancho: 1, alto: 4 }); expect(casillas('piedra')).toEqual({ ancho: 3, alto: 2 }); expect(casillas('hacha')).toEqual({ ancho: 9, alto: 3 }); });
  it('todo lo que piden las recetas y las obras existe, y a cada grupo le sirve algo', () => { for (const l of [...RECETAS.map((r) => r.costo), ...CONSTRUCCIONES.map(costoDe), ...BOLSAS.map((b) => b.remienda?.costo ?? {})]) for (const q of Object.keys(l)) expect(sirven(q).length, q).toBeGreaterThan(0); for (const g of GRUPOS) { expect(sirven(g.clave).length, g.clave).toBeGreaterThan(1); expect(MATERIALES.some((x) => x.clave === g.clave)).toBe(false); } });
  it('cada cosa entra en algún lado', () => { for (const x of MATERIALES) { expect(montonDe(x.clave)).toBeGreaterThanOrEqual(1); } });
});

describe('la barra y los bolsillos', () => {
  it('la barra tiene 9 lugares, y se empieza con los 4 bolsillos del pantalón y nada más', () => { const inv = inventarioNuevo(); expect(inv.barra.length).toBe(9); expect(inv.puestas.map((b) => b.clave)).toEqual(['pantalon']); expect(pantalon(inv).partes.length).toBe(4); expect(revisar(inv)).toEqual([]); });
  it('lo grande va de a uno por lugar, y lo chico de a varios', () => { expect(montonDe('gruesa')).toBe(1); expect(montonDe('hacha')).toBe(1); expect(montonDe('ramas')).toBe(5); expect(montonDe('piedra')).toBe(7); expect(montonDe('bayas')).toBe(20); });
  it('en un bolsillo entra lo que cabe en los cuadros, y nada más', () => { for (let i = 0; i < 4; i++) { const t = parte('pantalon', i); for (const q of ['bayas', 'piedra']) expect(topeEnParte(t, q)).toBe(montonDe(q)); for (const q of ['ramas', 'palo', 'hacha', 'vara', 'gruesa', 'ramita-larga', 'mochila']) expect(topeEnParte(t, q), q).toBe(0); } expect(topeEnParte(parte('pantalon'), 'ramita-corta')).toBeGreaterThan(5); const inv = inventarioNuevo(); inv.barra[0] = { que: 'piedra', n: 7 }; expect(mover(inv, 0, { bolsa: pantalon(inv).id, parte: 0, x: 0, y: 0 })).toBeNull(); expect(revisar(inv)).toEqual([]); });
  it('lo que entra en los cuadros entra, pese lo que pese', () => {
    const inv = con('mochila'), l = inv.puestas[1].partes[0], quedan = meter(inv, 'piedra', 500); expect(revisar(inv)).toEqual([]); expect(quedan).toBeGreaterThan(0); expect(l.reduce((s, p) => s + p.n, 0)).toBeGreaterThanOrEqual(10 * montonDe('piedra')); expect(pesoDe(inv)).toBeGreaterThan(VIDA.peso.lastima * 2); expect(noEntra(inv, 'piedra')).toBe('mochila llena');
  });
  it('al juntar: primero las pilas empezadas, después los bolsillos y al final la barra', () => {
    const inv = inventarioNuevo(); meter(inv, 'bayas', 3); expect(inv.barra.every((x) => !x)).toBe(true); expect(pantalon(inv).partes[0].reduce((s, p) => s + p.n, 0)).toBe(3); inv.barra[4] = { que: 'bayas', n: 5 }; meter(inv, 'bayas', 2); expect(inv.barra[4]!.n).toBe(7);
    meter(inv, 'ramas', 1); expect(inv.barra[0]).toEqual({ que: 'ramas', n: 1 }); expect(revisar(inv)).toEqual([]);
  });
  it('las bolsas suman lugar', () => { const cabe = (inv: Inventario) => 200 - meter(inv, 'fibras', 200), a = cabe(inventarioNuevo()), b = cabe(con('bolsa')), c = cabe(con('bolsa', 'mochila')); expect(b).toBeGreaterThan(a); expect(c).toBeGreaterThan(b); });
  it('se gasta primero lo más liviano que sirva, salvo que tenga otra cosa en la mano', () => {
    const inv = inventarioNuevo(); inv.barra[0] = { que: 'gruesa', n: 1 }; inv.barra[1] = { que: 'ramas', n: 3 }; inv.barra[2] = { que: 'vara', n: 2 }; expect(sacar(inv, 'ramas-largas', 3)).toEqual({ vara: 2, ramas: 1 }); expect(sacar(inv, 'ramas-largas', 1, 0)).toEqual({ gruesa: 1 }); expect(inv.barra[0]).toBeNull();
    const antes = JSON.stringify(inv); expect(gastar(inv, { ramas: 1, piedra: 1 })).toBeNull(); expect(JSON.stringify(inv)).toBe(antes); expect(alcanza(inv, { ramas: 2 })).toBe(true); expect(JSON.stringify(inv)).toBe(antes);
  });
});

describe('mover, girar, dividir y cambiar', () => {
  const en = (inv: Inventario, i: number): De => ({ bolsa: inv.puestas[1].id, parte: 0, id: inv.puestas[1].partes[0][i].id });
  it('de la barra a la mochila y de vuelta, entera o una parte', () => {
    const inv = con('mochila'), b = inv.puestas[1].id; inv.barra[0] = { que: 'piedra', n: 5 }; expect(mover(inv, 0, { bolsa: b, parte: 0, x: 0, y: 0 }, 2)).toBeNull(); expect(inv.barra[0]!.n).toBe(3); expect(inv.puestas[1].partes[0][0]).toMatchObject({ que: 'piedra', n: 2, x: 0, y: 0 });
    expect(mover(inv, en(inv, 0), 0)).toBeNull(); expect(inv.barra[0]!.n).toBe(5); expect(inv.puestas[1].partes[0]).toEqual([]); expect(revisar(inv)).toEqual([]);
  });
  it('no entra encimado ni afuera, y si no entra no cambia nada', () => {
    const inv = con('mochila'), b = inv.puestas[1].id; inv.barra[0] = { que: 'hacha', n: 1 }; inv.barra[1] = { que: 'piedra', n: 1 }; const antes = JSON.stringify(inv); expect(mover(inv, 0, { bolsa: b, parte: 0, x: 0, y: 0 })).toBe('no entra'); expect(JSON.stringify(inv)).toBe(antes);
    expect(mover(inv, 0, { bolsa: b, parte: 0, x: 0, y: 0, gira: true })).toBeNull(); expect(mover(inv, 1, { bolsa: b, parte: 0, x: 6, y: 0 })).toBe('no entra'); expect(mover(inv, 1, { bolsa: b, parte: 0, x: 3, y: 0 })).toBeNull(); expect(revisar(inv)).toEqual([]);
  });
  it('gira en su lugar o en el más cercano, y si no entra avisa', () => { const inv = con('mochila'); inv.puestas[1].partes[0].push({ id: 90, que: 'piedra', n: 1, x: 0, y: 7 }); expect(girar(inv, { bolsa: inv.puestas[1].id, parte: 0, id: 90 })).toBeNull(); expect(inv.puestas[1].partes[0][0]).toMatchObject({ x: 0, y: 6, gira: true }); inv.puestas[1].partes[0] = [{ id: 91, que: 'hacha', n: 1, x: 0, y: 0, gira: true }]; expect(girar(inv, { bolsa: inv.puestas[1].id, parte: 0, id: 91 })).toBe('girado no entra'); expect(revisar(inv)).toEqual([]); });
  it('sobre una igual se juntan hasta el tope, y lo que sobra se queda; con medidas distintas se cambian', () => {
    const inv = inventarioNuevo(); inv.barra[0] = { que: 'piedra', n: 5 }; inv.barra[1] = { que: 'piedra', n: 4 }; expect(mover(inv, 0, 1)).toBeNull(); expect([inv.barra[0]!.n, inv.barra[1]!.n]).toEqual([2, 7]); inv.barra[2] = { que: 'ramas', n: 3 }; expect(mover(inv, 2, 0)).toBeNull(); expect(inv.barra[0]!.que).toBe('ramas'); expect(inv.barra[2]!.que).toBe('piedra');
    expect(mover(inv, 0, 2, 1)).toBe('ocupado'); inv.barra[3] = { que: 'vara', n: 1 }; expect(mover(inv, 3, 0)).toBeNull(); expect(inv.barra[0]!.que).toBe('vara'); expect(inv.barra[3]!.que).toBe('ramas');
  });
  it('lo de la mano sigue en la mano al cambiarlo de lugar en la barra', () => { const j = nuevo(); j.inv.barra[0] = { que: 'hacha', n: 1 }; j.inv.barra[1] = { que: 'piedra', n: 1 }; pide(j, { tipo: 'elegir', lugar: 0 }, { tipo: 'cambiar', de: 0, a: 5 }); expect(j.enMano).toBe('hacha'); pide(j, { tipo: 'cambiar', de: 1, a: 5 }); expect(j.enMano).toBe('hacha'); expect(j.mano).toBe(1); });
  it('la bolsa se saca con lo que tiene, se deja en el suelo y se vuelve a agarrar igual', () => {
    const j = nuevo(); meter(j.inv, 'bolsa', 1); pide(j, { tipo: 'ponerse', lugar: 0 }); expect(j.inv.puestas.length).toBe(2); expect(j.inv.barra[0]).toBeNull(); const b = j.inv.puestas[1]; b.uso = 0.3; j.inv.barra[0] = { que: 'fibras', n: 3 }; pide(j, { tipo: 'cambiar', de: 0, a: { bolsa: b.id, parte: 0, x: 1, y: 1 } }); const p0 = pesoDe(j.inv);
    pide(j, { tipo: 'sacarse', bolsa: b.id }); expect(j.inv.puestas.length).toBe(1); expect(pesoDe(j.inv)).toBeCloseTo(p0, 6); expect(cuantos(j.inv, 'fibras')).toBe(0); pide(j, { tipo: 'dejar', lugar: 0 }); expect(j.bultos[0].bolsas!.length).toBe(1); expect(j.bultos[0].cosas).toEqual({});
    const k = abrir(guardar(j), m); expect(k.bultos).toEqual(j.bultos); const u = j.bultos[0]; pide(j, { tipo: 'hacer', que: 'agarrar', a: { de: 'bultos', id: u.id, este: u.este, sur: u.sur } }); libre(j); expect(j.bultos.length).toBe(0); expect(j.inv.barra[0]!.bolsa).toMatchObject({ uso: 0.3 }); expect(contar([j.inv.barra[0]!])).toEqual({ bolsa: 1, fibras: 3 }); expect(revisar(j.inv)).toEqual([]);
  });
  it('la bolsa puesta se saca a donde se diga: a un lugar de la barra, a la mochila o al suelo', () => {
    const inv = con('bolsa', 'mochila'), [, b, k] = inv.puestas, a = { bolsa: k.id, parte: 0, x: 0, y: 0 }; inv.barra[4] = { que: 'ramas', n: 1 }; const antes = JSON.stringify(inv); expect(sacarse(inv, b.id, 4)).toBe('ocupado'); expect(sacarse(inv, k.id, a)).toBe('es ahí'); expect(sacarse(inv, inv.puestas[0].id, 5)).toBe('no se saca'); expect(JSON.stringify(inv)).toBe(antes);
    b.partes[0].push({ id: 90, que: 'fibras', n: 1, x: 0, y: 0 }); expect(sacarse(inv, b.id, a)).toBe('vaciala antes'); expect(sacarse(inv, b.id, 6)).toBeNull(); expect(inv.barra[6]!.bolsa!.id).toBe(b.id); expect(cuantos(inv, 'bolsa')).toBe(1); expect(ponerse(inv, 6)).toBeNull(); inv.puestas.find((x) => x.id === b.id)!.partes = [[]]; expect(sacarse(inv, b.id, a)).toBeNull(); expect(k.id).toBe(inv.puestas[1].id); expect(revisar(inv)).toEqual([]);
    const j = nuevo(); meter(j.inv, 'mochila', 1); pide(j, { tipo: 'ponerse', lugar: 0 }); pide(j, { tipo: 'sacarse', bolsa: j.inv.puestas[1].id, a: 'suelo' }); expect(j.inv.puestas.length).toBe(1); expect(j.bultos[0].bolsas![0].clave).toBe('mochila'); pide(j, { tipo: 'sacarse', bolsa: j.inv.puestas[0].id, a: 'suelo' }); expect(j.inv.puestas.length).toBe(1); expect(j.nota?.que).toBe('no se saca');
  });
  it('el nombre se guarda con la partida, corto y sin espacios de más, y las de antes no tienen', () => {
    const j = nuevo(); expect(j.nombre).toBe(''); j.ordenar({ tipo: 'nombrar', nombre: '  Ana   María de los Ríos y Montes ' }); expect(j.nombre).toBe('Ana María de los Río'); expect(abrir(guardar(j), m).nombre).toBe(j.nombre); const v = JSON.parse(guardar(j)); delete v.nombre; expect(abrir(JSON.stringify({ ...v, version: 10 }), m).nombre).toBe('');
  });
  it('una bolsa con cosas no se mete adentro de otra; vacía, sí', () => { const inv = con('mochila', 'bolsa'), b = inv.puestas[2]; b.partes[0].push({ id: 70, que: 'fibras', n: 1, x: 0, y: 0 }); expect(sacarse(inv, b.id)).toBeNull(); const a = { bolsa: inv.puestas[1].id, parte: 0, x: 0, y: 0 }; expect(mover(inv, 0, a)).toBe('vaciala antes'); inv.barra[0]!.bolsa!.partes = [[]]; expect(mover(inv, 0, a)).toBeNull(); expect(revisar(inv)).toEqual([]); expect(cuantos(inv, 'bolsa')).toBe(1); });
  it('en un bolsillo y en las bolsas entra el mismo montón que en la barra', () => {
    for (const x of MATERIALES) for (const t of BOLSAS.flatMap((b) => b.partes)) expect([0, montonDe(x.clave)], x.clave).toContain(topeEnParte(t, x.clave)); expect(topeEnParte(parte('pantalon'), 'bayas')).toBe(20); expect(topeEnParte(parte('mochila'), 'piedra')).toBe(7); expect(topeEnParte(parte('bolsa'), 'fibras')).toBeGreaterThan(8);
    const inv = inventarioNuevo(); expect(meter(inv, 'bayas', 12)).toBe(0); expect(pantalon(inv).partes[0]).toMatchObject([{ que: 'bayas', n: 12 }]); expect(revisar(inv)).toEqual([]);
  });
  it('dividir parte un montón en dos: 4 quedan en 2 y 2, y con uno solo no se puede', () => {
    const inv = con('mochila'), l = () => inv.puestas[1].partes[0]; l().push({ id: 60, que: 'piedra', n: 4, x: 0, y: 0 }); expect(dividir(inv, en(inv, 0))).toBeNull(); expect(l().map((p) => p.n)).toEqual([2, 2]); expect(revisar(inv)).toEqual([]);
    expect(dividir(inv, en(inv, 0))).toBeNull(); expect(l().map((p) => p.n).sort()).toEqual([1, 1, 2]); expect(dividir(inv, en(inv, 0))).toBe('no se divide'); inv.barra[3] = { que: 'ramas', n: 5 }; expect(dividir(inv, 3)).toBeNull(); expect([inv.barra[3]!.n, inv.barra[0]!.n]).toEqual([3, 2]); expect(revisar(inv)).toEqual([]);
  });
  it('sin lugar para la otra mitad, dividir no cambia nada', () => { const inv = inventarioNuevo(); for (let i = 0; i < 9; i++) inv.barra[i] = { que: 'ramas', n: 2 }; const antes = JSON.stringify(inv); expect(dividir(inv, 0)).toBe('sin lugar para dividir'); expect(JSON.stringify(inv)).toBe(antes); });
  it('con el juego en pausa se mueve, se divide y se suelta igual, también con otra cosa a medio hacer', () => {
    const j = nuevo(); meter(j.inv, 'fibras', 30); pide(j, { tipo: 'fabricar', clave: 'bolsa' }); expect(j.accion?.que).toBe('fabricar'); const t = j.tick, i = j.inv.barra.findIndex((x) => x), n = j.inv.barra[i]!.n; j.ordenar({ tipo: 'dividir', lugar: i }); expect(j.inv.barra[i]!.n).toBe(Math.ceil(n / 2)); j.ordenar({ tipo: 'dejar', lugar: i }); expect(j.inv.barra[i]).toBeNull(); expect(j.bultos[0].cosas.fibras).toBe(Math.ceil(n / 2)); expect(j.tick).toBe(t); expect(revisar(j.inv)).toEqual([]);
  });
  it('ordenar junta las pilas y no pierde nada', () => { const inv = con('mochila'), l = inv.puestas[1].partes[0]; l.push({ id: 71, que: 'fibras', n: 1, x: 0, y: 5 }, { id: 72, que: 'fibras', n: 1, x: 4, y: 3 }, { id: 73, que: 'piedra', n: 1, x: 0, y: 0 }, { id: 74, que: 'piedra', n: 1, x: 5, y: 7 }); const antes = todo(inv); expect(ordenar(inv)).toBeNull(); expect(todo(inv)).toEqual(antes); expect(inv.puestas[1].partes[0].length).toBe(2); expect(revisar(inv)).toEqual([]); });
  it('en miles de órdenes al azar no se pierde ni se duplica nada, y nunca queda nada encimado ni afuera', () => {
    const az = new Azar(3), QUE = MATERIALES.filter((x) => !esBolsa(x.clave)).map((x) => x.clave); let hechos = 0; for (let v = 0; v < 12; v++) {
      const inv = con(...(v % 3 === 0 ? [] : v % 3 === 1 ? ['bolsa'] : ['bolsa', 'mochila'])), suelo: Parameters<typeof contar>[0] = []; for (let i = 0; i < 25; i++) meter(inv, QUE[az.entero(QUE.length)], 1 + az.entero(6)); if (az.sig() < 0.5) meter(inv, 'bolsa', 1); const total = JSON.stringify(todo(inv));
      for (let k = 0; k < 700; k++) {
        const l = pilas(inv), x = l[az.entero(l.length)], b = inv.puestas[az.entero(inv.puestas.length)], i = az.entero(b.partes.length), t = parte(b.clave, i), que = az.entero(12); let no: string | null = 'nada';
        if (que < 7 && x) no = mover(inv, x.de, az.sig() < 0.4 ? az.entero(9) : { bolsa: b.id, parte: i, x: az.entero(t.ancho), y: az.entero(t.alto), gira: az.sig() < 0.5 }, az.sig() < 0.3 ? 1 + az.entero(5) : undefined); else if (que === 7 && x) no = girar(inv, x.de); else if (que === 8 && k % 9 === 4 && x) no = dividir(inv, x.de); else if (que === 8 && k % 9 === 0) no = ordenar(inv); else if (que === 9 && k % 5 === 0) no = sacarse(inv, b.id); else if (que === 10 && x) no = ponerse(inv, x.de);
        else if (que === 11 && x && k % 4 === 0) { const p = soltar(inv, x.de, 1 + az.entero(4)); if (p) suelo.push(p); no = null; } if (!no) hechos++; if (suelo.length && k % 7 === 0) { const p = suelo.pop()!; if (p.bolsa) { if (!meterBolsa(inv, p.bolsa)) suelo.push(p); } else { const s = meter(inv, p.que, p.n); if (s) suelo.push({ que: p.que, n: s }); } }
        const mal = revisar(inv); expect(mal, `vuelta ${v}, orden ${k}: ${que}`).toEqual([]); const r = todo(inv); contar(suelo, r); if (JSON.stringify(Object.fromEntries(Object.entries(r).sort())) !== total) expect(r, `vuelta ${v}, orden ${k}: ${que} ${no}`).toEqual(JSON.parse(total));
      } } expect(hechos).toBeGreaterThan(1000);
  });
});

describe('llevar cosas tiene consecuencias', () => {
  /** Le pone tantos kilos encima, de piedras. */
  const cargar = (j: Juego, kg: number) => { j.inv.barra.fill(null); j.inv.puestas = con('mochila').puestas; j.inv.siguiente = 50; const n = Math.round((kg - pesoDe(j.inv)) / material('piedra').peso); expect(meter(j.inv, 'piedra', n)).toBe(0); };
  it('hasta 30 kilos no frena, y cada kilo de más saca un poco', () => { const j = nuevo(), va = [10, 29, 33, 40, 48, 120].map((kg) => { cargar(j, kg); return [j.carga, j.empuje()]; }); for (const i of [0, 1]) expect(va[i]).toEqual([0, 1]); for (let i = 2; i < 6; i++) { expect(va[i][0]).toBeGreaterThan(va[i - 1][0]); expect(va[i][1]).toBeLessThan(va[i - 1][1]); } expect(va[3][1]).toBeCloseTo(1 - 10 * VIDA.peso.porKilo, 1); expect(va[5][1]).toBe(VIDA.peso.minimo); });
  it('con más de 50 kilos avisa y pierde vida, más cuanto más lleva; sentado no', () => {
    const baja = (kg: number, sentado = false) => { const j = nuevo(); cargar(j, kg); if (sentado) { pide(j, { tipo: 'hacer', que: 'sentarse', a: { de: 'suelo', este: j.persona.este, sur: j.persona.sur } } as never); libre(j); if (!j.persona.sentado) throw new Error('no se sentó'); } const antes = j.cuerpo.salud; for (let i = 0; i < 30 * TICKS; i++) j.avanzar(); return { va: antes - j.cuerpo.salud, nota: j.nota?.que, j }; };
    const a = baja(48), b = baja(54), c = baja(75); expect(a.va).toBe(0); expect(a.nota).not.toBe('peso lastima'); expect(b.va).toBeGreaterThan(1); expect(b.nota).toBe('peso lastima'); expect(c.va).toBeGreaterThan(b.va * 1.5);
    c.j.cuerpo.salud = 0.01; for (let i = 0; i < TICKS && !c.j.muerto; i++) c.j.avanzar(); expect(c.j.muerto?.causa).toBe('carga');
  });
  it('lo que va en la mochila está a salvo: nada se aplasta por ir con piedras', () => { const inv = con('mochila'), l = inv.puestas[1].partes[0]; l.push({ id: 80, que: 'bayas', n: 5, x: 0, y: 0 }, { id: 81, que: 'piedra', n: 5, x: 1, y: 0 }); for (let i = 0; i < 4000; i++) trajinar(inv, 1); expect(cuantos(inv, 'bayas')).toBe(5); expect(cuantos(inv, 'piedra')).toBe(5); });
  it('la bolsa se gasta más si va llena, avisa, se rompe y se cae todo; remendada vuelve a servir', () => {
    const j = nuevo(), b = (j.inv.puestas = con('bolsa').puestas)[1]; j.inv.siguiente = 50; const u = (n: number) => { const x = con('bolsa'); if (n) x.puestas[1].partes[0].push({ id: 60, que: 'piedra', n: 2, x: 0, y: 0 }); for (let i = 0; i < 1000; i++) trajinar(x, 1); return x.puestas[1].uso; }; expect(u(2)).toBeGreaterThan(u(0) * 1.2); expect(u(0)).toBeGreaterThan(0.01); expect(u(0)).toBeLessThan(0.05);
    b.uso = 0.9999; b.partes[0].push({ id: 61, que: 'piedra', n: 2, x: 0, y: 0 }); j.inv.trajin = 99.9; for (let i = 0; i < 40 && !j.bultos.length; i++) { j.ordenar({ tipo: 'mover', rumbo: (i * 32) % 128, paso: 1, fuerza: 8 }); for (let t = 0; t < TICKS; t++) j.avanzar(); } expect(b.uso).toBe(1); expect(j.bultos[0].cosas).toEqual({ piedra: 2 }); expect(j.nota?.que).toBe('se rota');
    j.ordenar({ tipo: 'mover', rumbo: null, paso: 1, fuerza: 0 }); j.inv.barra[0] = { que: 'fibras', n: 1 }; pide(j, { tipo: 'cambiar', de: 0, a: { bolsa: b.id, parte: 0, x: 0, y: 0 } }); expect(j.nota?.que).toBe('bolsa rota'); pide(j, { tipo: 'remendar', bolsa: b.id }); expect(j.accion).toBeNull(); expect(j.nota?.que).toBe('faltan materiales'); j.inv.barra[0] = { que: 'fibras', n: 3 }; pide(j, { tipo: 'remendar', bolsa: b.id }); expect(j.accion?.que).toBe('fabricar'); libre(j); expect(j.inv.puestas[1].uso).toBe(0.5); expect(cuantos(j.inv, 'fibras')).toBe(1);
  });
  it('se fabrican la bolsa y la mochila, se ponen y guardan', () => { for (const [q, l] of [['bolsa', { fibras: 8 }], ['mochila', { fibras: 12, vara: 3, ramas: 1 }]] as const) { const j = nuevo(); Object.entries(l).forEach(([k, n]) => meter(j.inv, k, n)); pide(j, { tipo: 'fabricar', clave: q }); libre(j); const i = j.inv.barra.findIndex((x) => x?.que === q); expect(i, q).toBeGreaterThanOrEqual(0); expect(pilas(j.inv).length).toBe(1); pide(j, { tipo: 'ponerse', lugar: i }); expect(j.inv.puestas[1].clave).toBe(q); expect(revisar(j.inv)).toEqual([]); } });
  it('el depósito guarda una bolsa con lo que tiene y la devuelve igual', () => {
    const j = nuevo(), p = j.persona; j.obras.push({ id: 5, clave: 'acopio', este: p.este, sur: p.sur - 1.6, orientacion: 'sur', hechas: 4 }); meter(j.inv, 'bolsa', 1); j.inv.barra[0]!.bolsa!.partes[0].push({ id: 60, que: 'piedra', n: 2, x: 0, y: 0 }); const antes = JSON.stringify(j.inv.barra[0]); pide(j, { tipo: 'guardar', obra: 5, lugar: 0 }); expect(j.inv.barra[0]).toBeNull(); expect(j.obras[0].bolsas!.length).toBe(1); expect(j.cabeEn(j.obras[0])).toBe(59); pide(j, { tipo: 'sacar', obra: 5, que: 'bolsa' }); expect(JSON.stringify(j.inv.barra[0])).toBe(antes); expect(j.obras[0].bolsas).toBeUndefined();
  });
  it('al morir queda todo tirado, con la mochila y lo de los bolsillos, y el pantalón puesto', () => { const j = nuevo(); j.inv = con('mochila'); meter(j.inv, 'bayas', 4); meter(j.inv, 'piedra', 3); const antes = todo(j.inv); j.cuerpo.agua = 0; j.cuerpo.salud = 0.001; for (let i = 0; i < 10; i++) j.avanzar(); expect(j.murio).not.toBeNull(); const b = j.bultos[0], r = contar([...Object.entries(b.cosas).map(([que, n]) => ({ que, n })), ...b.bolsas!.map((x) => ({ que: x.clave, n: 1, bolsa: x })), { que: 'pantalon', n: 1 }]); expect(Object.fromEntries(Object.entries(r).sort())).toEqual(antes); expect(pilas(j.inv)).toEqual([]); expect(j.inv.puestas.map((x) => x.clave)).toEqual(['pantalon']); });
  it('al desarmar vuelve la mitad de lo que se usó de verdad', () => { const j = nuevo(), p = j.persona; j.obras.push({ id: 5, clave: 'acopio', este: p.este, sur: p.sur - 1.6, orientacion: 'sur', hechas: 4, uso: { gruesa: 3, vara: 1 } }); pide(j, { tipo: 'desarmar', obra: 5 }); libre(j); const c = j.bultos[0].cosas; expect((c.gruesa ?? 0) + (c.vara ?? 0)).toBe(2); expect(c.ramas).toBeUndefined(); });
  it('la leña arde según lo que pesa, y las ramitas se echan de a un puñado', () => {
    const quema = (que: string, n: number) => { const j = nuevo(), p = j.persona; j.obras.push({ id: 5, clave: 'fogata', este: p.este, sur: p.sur - 1.5, orientacion: 'sur', hechas: 13, lena: 0.5 }); expect(terminada(j.obras[0])).toBe(true); j.inv.barra[0] = { que, n }; pide(j, { tipo: 'hacer', que: 'lena', a: { de: 'obras', id: 5, este: p.este, sur: p.sur - 1.5 } }); libre(j); return [j.obras[0].lena! - 0.5, n - cuantos(j.inv, que)]; };
    const g = quema('gruesa', 1), r = quema('ramas', 5), f = quema('ramita-larga', 20); expect(g[0]).toBeGreaterThan(6); expect(r[0]).toBeGreaterThan(0.8); expect(r[0]).toBeLessThan(1.1); expect(r[1]).toBe(1); expect(f[1]).toBeGreaterThan(10); expect(f[0]).toBeGreaterThan(0.6);
  });
});

describe('las ramas del mundo', () => {
  it('hay de los 6 tipos, siempre la misma en el mismo lugar', () => { const n: Record<string, number> = {}; for (let y = -3; y < 3; y++) for (let x = -3; x < 3; x++) for (const c of m.zona(x, y).ramas) { const q = loQueDa(7, 'ramas', c); expect(loQueDa(7, 'ramas', { ...c })).toEqual(q); n[q.que] = (n[q.que] ?? 0) + 1; } if (process.env.VER) console.log(n); expect(Object.keys(n).sort()).toEqual(FUENTES.ramas.tipos!.map((t) => t[0]).sort()); });
  it('un árbol chico da ramas finas, y uno grande también gruesas', () => { const a = loQueTala('arboles', 0.4), b = loQueTala('arboles', 1.2); expect(a.gruesa).toBeUndefined(); expect(b.gruesa).toBeGreaterThan(0); expect(b.ramas).toBeGreaterThan(a.ramas ?? 0); for (const q of Object.keys(b)) expect(material(q).familia).toBe('rama'); });
});

describe('partidas de antes', () => {
  it('la mochila de 7 lugares pasa a la barra y los bolsillos, y lo que no entra queda al lado', () => {
    const vieja = (l: ({ que: string; n: number } | null)[], mano: number | null) => { const v = JSON.parse(guardar(nuevo())); delete v.inv; return { ...v, version: 9, mochila: l, mano, obras: [{ id: 3, clave: 'refugio', este: 40, sur: 40, orientacion: 'sur', hechas: 13 }], siguiente: 4 }; };
    const a = abrir(JSON.stringify(vieja([{ que: 'ramas', n: 7 }, { que: 'hacha', n: 1 }, { que: 'bayas', n: 12 }, null, null, null, null], 1)), m); expect(a.enMano).toBe('hacha'); expect(todo(a.inv)).toEqual({ bayas: 12, hacha: 1, pantalon: 1, ramas: 7 }); expect(a.bultos).toEqual([]); expect(revisar(a.inv)).toEqual([]); expect(a.obras[0].uso).toEqual({ ramas: 10, fibras: 1 });
    const b = abrir(JSON.stringify(vieja(Array.from({ length: 7 }, () => ({ que: 'piedra', n: 10 })), null)), m); expect(cuantos(b.inv, 'piedra')).toBe(70); expect(revisar(b.inv)).toEqual([]); expect(guardar(abrir(guardar(b), m))).toBe(guardar(b));
  });
});
