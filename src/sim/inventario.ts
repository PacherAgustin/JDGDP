import { BOLSAS, type Cantidades, esBolsa, LLEVAR, material, type Parte, sirven, tipoBolsa } from './cosas';

/**
 * Lo que lleva encima: la barra (lo que tiene en las manos, sin casillas) y lo que lleva puesto, que guarda en cuadrículas de verdad.
 * Todo cambio se prueba sobre una copia y recién después se aplica: nada se pierde ni se duplica. No sabe nada de la pantalla.
 */
export interface Bolsa { id: number; clave: string; /** De 0, nueva, a 1, rota. */ uso: number; /** Lo que tiene en cada una de sus partes. */ partes: Puesto[][] }
export interface Pila { que: string; n: number; /** Si es una bolsa sin poner: cuál, con lo que tenga adentro. */ bolsa?: Bolsa }
/** Una pila en una cuadrícula: su esquina de arriba a la izquierda, y si está girada. */
export interface Puesto extends Pila { id: number; x: number; y: number; gira?: boolean }
export interface Inventario { barra: (Pila | null)[]; puestas: Bolsa[]; siguiente: number; /** Metros desde la última vez que se revisó el desgaste. */ trajin: number }
/** De dónde sale algo: un lugar de la barra, o una pila de lo que lleva puesto. */
export type De = number | { bolsa: number; parte: number; id: number };
/** A dónde va: un lugar de la barra, o una casilla. */
export type A = number | { bolsa: number; parte: number; x: number; y: number; gira?: boolean };

const C = LLEVAR.casilla, copiar = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T, piso = (x: number) => Math.floor(x + 1e-6);
export const bolsaNueva = (inv: Inventario, clave: string): Bolsa => ({ id: inv.siguiente++, clave, uso: 0, partes: tipoBolsa(clave).partes.map(() => []) });
export function inventarioNuevo(): Inventario { const inv: Inventario = { barra: Array.from({ length: LLEVAR.barra.lugares }, () => null), puestas: [], siguiente: 1, trajin: 0 }; for (const t of BOLSAS) if (t.fijo) inv.puestas.push(bolsaNueva(inv, t.clave)); return inv; }
/** Las casillas que ocupa, acostado. */
export function casillas(que: string, gira = false): { ancho: number; alto: number } { const m = material(que), a = Math.ceil(m.largo / C - 1e-6), b = Math.ceil(m.ancho / C - 1e-6); return gira ? { ancho: b, alto: a } : { ancho: a, alto: b }; }
/** Cuántas van en un montón: las que se pueden abrazar, siempre al menos una. Es el mismo número en la barra, en un bolsillo y en una bolsa. */
export function montonDe(que: string): number { const m = material(que); return m.solo ? 1 : Math.max(1, Math.min(LLEVAR.tope, piso(LLEVAR.barra.litros / m.litros), piso(LLEVAR.barra.kilos / m.peso))); }
/** Cuántas se apilan en las casillas que ocupa una sola: el montón entero, o 0 si ahí no entra ni una. Lo blando se amolda al fondo. */
export function topeEnParte(t: Parte, que: string): number { const m = material(que), { ancho, alto } = casillas(que); return ((ancho <= t.ancho && alto <= t.alto) || (alto <= t.ancho && ancho <= t.alto)) && (m.blando || m.alto <= t.fondo) ? montonDe(que) : 0; }
const pesoDePila = (p: Pila): number => (p.bolsa ? pesoDeBolsa(p.bolsa) : material(p.que).peso * p.n);
const pesoDeParte = (l: Puesto[]): number => l.reduce((s, p) => s + pesoDePila(p), 0);
/** Lo que pesa vacía. */
export const pesoVacia = (clave: string): number => tipoBolsa(clave).peso ?? material(clave).peso;
export const pesoDeBolsa = (b: Bolsa): number => pesoVacia(b.clave) + b.partes.reduce((s, l) => s + pesoDeParte(l), 0);
export const pesoDe = (inv: Inventario): number => inv.barra.reduce((s, p) => s + (p ? pesoDePila(p) : 0), 0) + inv.puestas.reduce((s, b) => s + pesoDeBolsa(b), 0);
export const vacia = (b: Bolsa): boolean => b.partes.every((l) => !l.length);
export const rota = (b: Bolsa): boolean => b.uso >= 1;
/** Las pilas que tiene a mano: las de la barra y las de lo que lleva puesto. */
export function pilas(inv: Inventario): { p: Pila; de: De }[] {
  const r: { p: Pila; de: De }[] = []; inv.barra.forEach((p, i) => { if (p) r.push({ p, de: i }); }); for (const b of inv.puestas) b.partes.forEach((l, parte) => { for (const p of l) r.push({ p, de: { bolsa: b.id, parte, id: p.id } }); }); return r;
}
export function pilaEn(inv: Inventario, de: De): Pila | null { return typeof de === 'number' ? inv.barra[de] ?? null : inv.puestas.find((b) => b.id === de.bolsa)?.partes[de.parte]?.find((p) => p.id === de.id) ?? null; }
/** Cuántas tiene de un material o de un grupo. */
export function cuantos(inv: Inventario, clave: string): number { const l = sirven(clave); return pilas(inv).reduce((s, { p }) => s + (l.includes(p.que) ? p.n : 0), 0); }
export const alcanza = (inv: Inventario, costo: Cantidades): boolean => !!gastar(copiar(inv), costo);
/** Lo que gastaría primero para algo que se pide: lo que tiene en la mano si sirve y, si no, lo más liviano. */
export function cualUsa(inv: Inventario, clave: string, mano: number | null = null): string | null { const l = sirven(clave), q = mano === null ? null : inv.barra[mano]?.que; return q && l.includes(q) ? q : l.find((m) => cuantos(inv, m) > 0) ?? null; }

const quitarDe = (inv: Inventario, de: De) => { if (typeof de === 'number') inv.barra[de] = null; else { const l = inv.puestas.find((b) => b.id === de.bolsa)!.partes[de.parte]; l.splice(l.findIndex((p) => p.id === de.id), 1); } };
/** Saca hasta esa cantidad: primero lo de la mano, después de las pilas más chicas, así se vacían lugares. Devuelve qué sacó. */
export function sacar(inv: Inventario, clave: string, n: number, mano: number | null = null): Cantidades {
  const r: Cantidades = {}; while (n > 0) {
    const que = cualUsa(inv, clave, mano); if (!que) break; const l = pilas(inv).filter((x) => x.p.que === que), x = l.find((y) => y.de === mano) ?? l.reduce((a, b) => (b.p.n < a.p.n ? b : a)), k = Math.min(n, x.p.n);
    x.p.n -= k; n -= k; r[que] = (r[que] ?? 0) + k; if (!x.p.n) quitarDe(inv, x.de);
  } return r;
}
/** Paga algo entero, o no gasta nada. Lo que pide menos opciones se paga primero, para no quedarse sin lo justo. Devuelve qué gastó. */
export function gastar(inv: Inventario, costo: Cantidades, mano: number | null = null): Cantidades | null {
  const c = copiar(inv), r: Cantidades = {}; for (const [q, n] of Object.entries(costo).sort((a, b) => sirven(a[0]).length - sirven(b[0]).length)) { const s = sacar(c, q, n, mano); if (Object.values(s).reduce((a, b) => a + b, 0) < n) return null; for (const [k, v] of Object.entries(s)) r[k] = (r[k] ?? 0) + v; }
  Object.assign(inv, c); return r;
}

const pisa = (p: Puesto, x: number, y: number, ancho: number, alto: number) => { const q = casillas(p.que, p.gira); return p.x < x + ancho && x < p.x + q.ancho && p.y < y + alto && y < p.y + q.alto; };
/** Lo que ya hay donde iría. null si se sale de la cuadrícula. */
export function debajo(t: Parte, l: Puesto[], que: string, x: number, y: number, gira = false): Puesto[] | null { const c = casillas(que, gira); return x < 0 || y < 0 || x + c.ancho > t.ancho || y + c.alto > t.alto ? null : l.filter((p) => pisa(p, x, y, c.ancho, c.alto)); }
/** El primer lugar libre, de arriba a la izquierda. Si derecho no entra, prueba girado; con "girado", al revés. */
function hueco(t: Parte, l: Puesto[], que: string, girado = false): { x: number; y: number; gira?: boolean } | null { for (const gira of [girado, !girado]) for (let y = 0; y < t.alto; y++) for (let x = 0; x < t.ancho; x++) if (debajo(t, l, que, x, y, gira)?.length === 0) return gira ? { x, y, gira } : { x, y }; return null; }
const porPeso = (libre: number, que: string) => piso(libre / material(que).peso);
/** Mete en una parte lo que entre. Con "solo", nada más en las pilas empezadas. Devuelve lo que no entró. */
function meterEnParte(inv: Inventario, t: Parte, l: Puesto[], que: string, n: number, solo = false): number {
  const tope = topeEnParte(t, que); if (!tope || esBolsa(que)) return n; let libre = Math.max(0, porPeso(t.kilos - pesoDeParte(l), que));
  for (const p of l) if (p.que === que && p.n < tope) { const k = Math.min(n, tope - p.n, libre); p.n += k; n -= k; libre -= k; }
  while (!solo && n > 0 && libre > 0) { const h = hueco(t, l, que); if (!h) break; const k = Math.min(n, tope, libre); l.push({ id: inv.siguiente++, que, n: k, ...h }); n -= k; libre -= k; } return n;
}
/** Guarda lo que entra: en las pilas empezadas, en los bolsillos y las bolsas y, al final, en la barra. Devuelve lo que no entró. */
export function meter(inv: Inventario, que: string, n: number): number {
  const puede = Math.min(n, Math.max(0, porPeso(LLEVAR.pesoMaximo - pesoDe(inv), que))), sobra = n - puede; n = puede; const tope = montonDe(que);
  if (esBolsa(que)) { for (; n > 0; n--) if (!meterBolsa(inv, bolsaNueva(inv, que))) break; return n + sobra; }
  const partes = inv.puestas.filter((b) => !rota(b)).flatMap((b) => b.partes.map((l, i) => ({ l, t: tipoBolsa(b.clave).partes[i] })));
  for (const p of inv.barra) if (n > 0 && p?.que === que && p.n < tope) { const k = Math.min(n, tope - p.n); p.n += k; n -= k; }
  for (const solo of [true, false]) for (const { l, t } of partes) if (n > 0) n = meterEnParte(inv, t, l, que, n, solo);
  for (let i = 0; i < inv.barra.length && n > 0; i++) if (!inv.barra[i]) { const k = Math.min(n, tope); inv.barra[i] = { que, n: k }; n -= k; } return n + sobra;
}
/** Agarra una bolsa, con lo que tenga adentro. */
export function meterBolsa(inv: Inventario, b: Bolsa): boolean { const i = inv.barra.indexOf(null); if (i < 0 || pesoDe(inv) + pesoDeBolsa(b) > LLEVAR.pesoMaximo + 1e-6) return false; inv.barra[i] = { que: b.clave, n: 1, bolsa: b }; return true; }
/** Por qué no puede agarrar ni una más, o null si puede. */
export function noEntra(inv: Inventario, que: string, peso = material(que).peso): 'muy pesado' | 'mochila llena' | null { if (pesoDe(inv) + peso > LLEVAR.pesoMaximo + 1e-6) return 'muy pesado'; if (inv.barra.some((x) => !x)) return null; return esBolsa(que) || meter(copiar(inv), que, 1) ? 'mochila llena' : null; }

/** Prueba un cambio sobre una copia; si sale bien, lo aplica. Devuelve por qué no, o null. */
function probando(inv: Inventario, hacer: (c: Inventario) => string | null): string | null { const c = copiar(inv), no = hacer(c); if (!no) Object.assign(inv, c); return no; }
/** Pone una pila en un lugar vacío o sobre una igual. Devuelve cuántas no entraron, o por qué no va. */
function apoyar(inv: Inventario, p: Pila, a: A): number | string {
  if (typeof a === 'number') { const q = inv.barra[a], tope = montonDe(p.que); if (a < 0 || a >= inv.barra.length) return 'no entra'; if (!q) { const n = Math.min(tope, p.n); inv.barra[a] = { que: p.que, n, ...(p.bolsa ? { bolsa: p.bolsa } : {}) }; return p.n - n; } if (q.que !== p.que || p.bolsa) return 'ocupado'; const n = Math.min(p.n, tope - q.n); if (n <= 0) return 'pila llena'; q.n += n; return p.n - n; }
  const b = inv.puestas.find((x) => x.id === a.bolsa), l = b?.partes[a.parte]; if (!b || !l) return 'no entra'; if (rota(b)) return 'bolsa rota'; if (p.bolsa && !vacia(p.bolsa)) return 'vaciala antes'; const t = tipoBolsa(b.clave).partes[a.parte], tope = topeEnParte(t, p.que), hay = debajo(t, l, p.que, a.x, a.y, a.gira);
  if (!tope || !hay) return 'no entra'; const libre = p.bolsa ? (pesoDeParte(l) + pesoDePila(p) <= t.kilos ? 1 : 0) : porPeso(t.kilos - pesoDeParte(l), p.que); if (libre <= 0) return 'mucho peso ahí';
  const igual = hay.find((q) => q.que === p.que && !p.bolsa); if (igual) { const n = Math.min(p.n, tope - igual.n, libre); if (n <= 0) return 'pila llena'; igual.n += n; return p.n - n; } if (hay.length) return 'ocupado';
  const n = Math.min(p.n, tope, libre); l.push({ id: inv.siguiente++, que: p.que, n, x: a.x, y: a.y, ...(a.gira ? { gira: true } : {}), ...(p.bolsa ? { bolsa: p.bolsa } : {}) }); return p.n - n;
}
/** Pone una pila entera, o nada. */
function cabal(c: Inventario, p: Pila, a: A): boolean { const d = copiar(c); if (apoyar(d, p, a) !== 0) return false; Object.assign(c, d); return true; }
/** Mueve una pila, o una parte de ella: a un lugar vacío, sobre una igual o cambiándola con lo que haya. Lo que no entra se queda donde estaba. */
export function mover(inv: Inventario, de: De, a: A, n?: number): string | null {
  return probando(inv, (c) => {
    const p = pilaEn(c, de); if (!p) return 'no hay nada'; const k = Math.max(1, Math.min(p.n, Math.floor(n ?? p.n))), entera = k === p.n; if (typeof de === 'number' && de === a) return 'es ahí';
    const sale = { ...copiar(p), n: k }; if (entera) quitarDe(c, de); else p.n -= k; const r = apoyar(c, sale, a);
    if (typeof r === 'number') { if (r) { if (entera) devolver(c, p, de, r); else p.n += r; } return null; } if (r !== 'ocupado' || !entera) return r;
    // Lo que había va al lugar que quedó libre.
    let q: Pila | undefined, suyo: De; if (typeof a === 'number') { q = c.barra[a]!; suyo = a; } else { const b = c.puestas.find((x) => x.id === a.bolsa)!, l = debajo(tipoBolsa(b.clave).partes[a.parte], b.partes[a.parte], p.que, a.x, a.y, a.gira)!; if (l.length !== 1) return r; q = l[0]; suyo = { bolsa: a.bolsa, parte: a.parte, id: l[0].id }; }
    const otra = copiar(q) as Pila; quitarDe(c, suyo); if (!cabal(c, sale, a)) return 'no entra'; if (typeof de === 'number') return cabal(c, otra, de) ? null : 'no entra';
    const viejo = p as Puesto; for (const gira of [viejo.gira, !viejo.gira]) if (cabal(c, otra, { bolsa: de.bolsa, parte: de.parte, x: viejo.x, y: viejo.y, gira })) return null; const b = c.puestas.find((x) => x.id === de.bolsa)!, h = hueco(tipoBolsa(b.clave).partes[de.parte], b.partes[de.parte], otra.que); return h && cabal(c, otra, { bolsa: de.bolsa, parte: de.parte, ...h }) ? null : 'no entra';
  });
}
/** Lo que no entró al mover una pila entera vuelve a su lugar. */
function devolver(c: Inventario, p: Pila, de: De, n: number) { if (typeof de === 'number') c.barra[de] = { ...p, n }; else c.puestas.find((b) => b.id === de.bolsa)!.partes[de.parte].push({ ...(p as Puesto), n }); }
/** Gira una pila en su lugar; si ahí no entra girada, en el más cercano donde entre. */
export function girar(inv: Inventario, de: De): string | null {
  if (typeof de === 'number') return 'en la mano no hace falta'; return probando(inv, (c) => {
    const p = pilaEn(c, de) as Puesto | null; if (!p) return 'no hay nada'; const b = c.puestas.find((x) => x.id === de.bolsa)!, t = tipoBolsa(b.clave).partes[de.parte], l = b.partes[de.parte].filter((x) => x !== p), gira = !p.gira; let mejor: [number, number] | null = null, d = 1e9;
    for (let y = 0; y < t.alto; y++) for (let x = 0; x < t.ancho; x++) { const q = (x - p.x) ** 2 + (y - p.y) ** 2; if (q < d && debajo(t, l, p.que, x, y, gira)?.length === 0) { d = q; mejor = [x, y]; } } if (!mejor) return 'girado no entra'; [p.x, p.y] = mejor; if (gira) p.gira = true; else delete p.gira; return null;
  });
}
/** Parte un montón en dos: la mitad se queda y la otra va al lugar libre más a mano, primero ahí mismo, después en lo demás que lleva puesto y al final en la barra. De la barra, al revés. */
export function dividir(inv: Inventario, de: De): string | null {
  return probando(inv, (c) => {
    const p = pilaEn(c, de); if (!p) return 'no hay nada'; if (p.n < 2 || p.bolsa) return 'no se divide'; const mitad = { que: p.que, n: Math.floor(p.n / 2) }; p.n -= mitad.n;
    const enBarra = () => { const i = c.barra.indexOf(null); return i >= 0 && cabal(c, mitad, i); }, primera = (b: Bolsa, k: number) => typeof de !== 'number' && b.id === de.bolsa && k === de.parte;
    const partes = c.puestas.flatMap((b) => b.partes.map((l, parte) => ({ b, l, parte, t: tipoBolsa(b.clave).partes[parte] }))).sort((x, y) => Number(primera(y.b, y.parte)) - Number(primera(x.b, x.parte)));
    const enPartes = () => partes.some(({ b, l, parte, t }) => { const h = hueco(t, l, p.que, !!(p as Puesto).gira); return !!h && cabal(c, mitad, { bolsa: b.id, parte, ...h }); });
    return (typeof de === 'number' ? enBarra() || enPartes() : enPartes() || enBarra()) ? null : 'sin lugar para dividir';
  });
}
/** Junta las pilas iguales y acomoda todo, de lo más grande a lo más chico. En la barra nada cambia de lugar. Si algo no volviera a entrar, deja todo como estaba. */
export function ordenar(inv: Inventario): string | null {
  return probando(inv, (c) => {
    c.barra.forEach((p, i) => { if (p && !p.bolsa) for (let k = i + 1; k < c.barra.length; k++) { const q = c.barra[k]; if (q?.que === p.que) { const n = Math.min(q.n, montonDe(p.que) - p.n); p.n += n; q.n -= n; if (!q.n) c.barra[k] = null; } } });
    for (const b of c.puestas) { const t = tipoBolsa(b.clave).partes, junto: Cantidades = {}, sueltas: Puesto[] = []; for (const l of b.partes) for (const p of l) if (p.bolsa) sueltas.push(p); else junto[p.que] = (junto[p.que] ?? 0) + p.n; const antes = b.partes; b.partes = t.map(() => []); let falta = false;
      const area = (q: string) => { const x = casillas(q); return x.ancho * x.alto; }; for (const p of sueltas.sort((x, y) => area(y.que) - area(x.que))) { const i = t.findIndex((x, k) => topeEnParte(x, p.que) && hueco(x, b.partes[k], p.que)); if (i < 0) falta = true; else { const { gira: _, ...r } = p; b.partes[i].push({ ...r, ...hueco(t[i], b.partes[i], p.que)! }); } }
      for (const [q, n] of Object.entries(junto).sort((x, y) => area(y[0]) - area(x[0]) || (x[0] < y[0] ? -1 : 1))) { let r = n; t.forEach((x, k) => { if (r) r = meterEnParte(c, x, b.partes[k], q, r); }); if (r) falta = true; } if (falta) b.partes = antes; }
    return null;
  });
}
/** Saca de donde esté, para dejarlo en el suelo o guardarlo en otro lado. */
export function soltar(inv: Inventario, de: De, n?: number): Pila | null { const p = pilaEn(inv, de); if (!p) return null; const k = Math.max(1, Math.min(p.n, Math.floor(n ?? p.n))); if (k < p.n) { p.n -= k; return { que: p.que, n: k }; } quitarDe(inv, de); return { que: p.que, n: p.n, ...(p.bolsa ? { bolsa: p.bolsa } : {}) }; }
/** Se pone una bolsa. Si ya tenía una en ese lugar del cuerpo, la nueva queda puesta y la otra pasa a donde estaba. */
export function ponerse(inv: Inventario, de: De): string | null {
  return probando(inv, (c) => { const p = pilaEn(c, de); if (!p?.bolsa) return 'no se pone'; const t = tipoBolsa(p.bolsa.clave), i = c.puestas.findIndex((b) => tipoBolsa(b.clave).lugar === t.lugar); if (i >= 0 && typeof de !== 'number' && c.puestas[i].id === de.bolsa) return 'sacala antes'; quitarDe(c, de); if (i < 0) { c.puestas.push(p.bolsa); return null; }
    const otra = c.puestas[i]; c.puestas[i] = p.bolsa; if (typeof de === 'number') { c.barra[de] = { que: otra.clave, n: 1, bolsa: otra }; return null; } const libre = c.barra.indexOf(null); if (libre < 0) return 'mochila llena'; c.barra[libre] = { que: otra.clave, n: 1, bolsa: otra }; return null; });
}
/** Se saca una bolsa, con lo que tenga adentro: queda en la barra. */
export function sacarse(inv: Inventario, id: number): string | null { return probando(inv, (c) => { const i = c.puestas.findIndex((b) => b.id === id); if (i < 0 || tipoBolsa(c.puestas[i].clave).fijo) return 'no se saca'; const libre = c.barra.indexOf(null); if (libre < 0) return 'mochila llena'; const [b] = c.puestas.splice(i, 1); c.barra[libre] = { que: b.clave, n: 1, bolsa: b }; return null; }); }

/** Anda con todo encima: las bolsas se gastan. Lo de adentro va a salvo. Devuelve lo que pasó y lo que se cayó de lo que se rompió. */
export function trajinar(inv: Inventario, metros: number): { que: 'gastada' | 'rota'; cae?: Pila[] } | null {
  const G = LLEVAR.gasto; if (metros <= 0 || (inv.trajin += metros) < G.metros) return null; inv.trajin -= G.metros; let r: ReturnType<typeof trajinar> = null;
  for (const b of inv.puestas) {
    const t = tipoBolsa(b.clave); if (!t.vida || rota(b)) continue; const lleno = b.partes.reduce((s, l) => s + pesoDeParte(l), 0) / t.partes.reduce((s, p) => s + p.kilos, 0), antes = b.uso; b.uso = Math.min(1, b.uso + (G.metros / 1000 / t.vida) * (G.vacia + (1 - G.vacia) * Math.min(1, lleno)));
    if (rota(b)) { const cae = b.partes.flat().map(({ que, n, bolsa }) => ({ que, n, ...(bolsa ? { bolsa } : {}) })); b.partes = b.partes.map(() => []); r = { que: 'rota', cae: [...((r as { cae?: Pila[] } | null)?.cae ?? []), ...cae] }; } else if (antes < G.avisa && b.uso >= G.avisa && r?.que !== 'rota') r = { que: 'gastada' };
  } return r;
}
/** Todo lo que está mal en un inventario: para las pruebas. */
export function revisar(inv: Inventario): string[] {
  const mal: string[] = [], ids = new Set<number>(); if (inv.barra.length !== LLEVAR.barra.lugares) mal.push('la barra no tiene sus lugares'); inv.barra.forEach((p, i) => { if (p && (p.n < 1 || p.n > montonDe(p.que) || !!p.bolsa !== esBolsa(p.que))) mal.push(`barra ${i}: ${p.n} ${p.que}`); });
  const ver = (b: Bolsa) => { if (ids.has(b.id)) mal.push(`bolsa repetida ${b.id}`); ids.add(b.id); const t = tipoBolsa(b.clave); b.partes.forEach((l, i) => { const lleno = new Set<number>(); if (pesoDeParte(l) > t.partes[i].kilos + 1e-6) mal.push(`${b.clave} ${i}: mucho peso`); for (const p of l) { if (ids.has(p.id)) mal.push(`repetida ${p.id}`); ids.add(p.id); const c = casillas(p.que, p.gira); if (p.n < 1 || p.n > topeEnParte(t.partes[i], p.que)) mal.push(`${b.clave} ${i}: ${p.n} ${p.que}`); if (p.x < 0 || p.y < 0 || p.x + c.ancho > t.partes[i].ancho || p.y + c.alto > t.partes[i].alto) mal.push(`${p.que} afuera`); for (let y = p.y; y < p.y + c.alto; y++) for (let x = p.x; x < p.x + c.ancho; x++) { if (lleno.has(y * 100 + x)) mal.push(`${p.que} encimado`); lleno.add(y * 100 + x); } if (p.bolsa) { if (!vacia(p.bolsa)) mal.push('bolsa llena adentro de otra'); ver(p.bolsa); } } }); };
  inv.puestas.forEach(ver); for (const p of inv.barra) if (p?.bolsa) ver(p.bolsa); const donde = inv.puestas.map((b) => tipoBolsa(b.clave).lugar); if (new Set(donde).size !== donde.length) mal.push('dos en el mismo lugar del cuerpo'); return mal;
}
