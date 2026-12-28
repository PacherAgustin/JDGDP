// Jugadores automáticos. Usan las mismas órdenes que una persona y no ven nada que una persona no vea.
import { REGLAS, definicionObra, trabajo, CALENDARIO } from '../src/sim/datos';
import {
  Estado, Persona, abrigos, bocas, camas, comidaTotal, crearPartida, cuantos, esAdulto, esBebe, esNino,
  fecha, frioDe, lenaPorTurno, tiene,
} from '../src/sim/estado';
import { motivoSinHijo, motivoSinObra, ordenar } from '../src/sim/ordenes';
import { hayTarea, lugares, presas, repartir, silvestreDisponible, trabajosPosibles } from '../src/sim/trabajo';
import { pasarTurno, prever } from '../src/sim/turno';

export interface Estrategia {
  nombre: string;
  /** Hasta cuántos habitantes acepta viajeros. */
  viajeros: number; hijos: boolean;
  /** Proporción de la comida que intenta sacar de la caza. */
  caza: number;
  huertas: number;
  techo: 'cabana' | 'refugio';
  puestos: string[];
  cuero: 'abrigo' | 'bolsa';
  herramientas: boolean;
  /** Turnos de comida que intenta tener guardados antes del invierno. */
  reserva: number;
  torpe?: 'azar' | 'sinPrevision' | 'soloComida';
  /** Pasa un turno por año sin tocar nada. */
  descuido?: boolean;
}

const base: Estrategia = {
  nombre: '', viajeros: 99, hijos: true, caza: 0.35, huertas: 2, techo: 'cabana',
  puestos: ['lenador', 'ahumadero', 'taller', 'caza'], cuero: 'abrigo', herramientas: true, reserva: 1.8,
};
export const ESTRATEGIAS: Estrategia[] = [
  { ...base, nombre: 'Equilibrada' },
  { ...base, nombre: 'Familias (pocos viajeros)', viajeros: 8 },
  { ...base, nombre: 'Viajeros (sin hijos)', hijos: false },
  { ...base, nombre: 'Refugios baratos', techo: 'refugio', puestos: ['lenador', 'ahumadero'] },
  { ...base, nombre: 'Cazadores', caza: 0.8, huertas: 0, puestos: ['caza', 'ahumadero', 'lenador'] },
  { ...base, nombre: 'Huerta y ahumado', caza: 0, huertas: 4, puestos: ['ahumadero', 'lenador'] },
  { ...base, nombre: 'Cuero para bolsas', cuero: 'bolsa' },
  { ...base, nombre: 'Sin puestos ni herramientas', puestos: [], herramientas: false, huertas: 0 },
  { ...base, nombre: 'Un turno por año sin decidir', descuido: true },
  { ...base, nombre: 'Descuidada: no guarda nada', reserva: 0, torpe: 'sinPrevision' },
  { ...base, nombre: 'Descuidada: solo junta comida', torpe: 'soloComida' },
  { ...base, nombre: 'Al azar', torpe: 'azar' },
];

function dado(semilla: number) {
  let s = semilla | 0;
  return () => { s = (Math.imul(s, 1103515245) + 12345) | 0; return ((s >>> 8) & 0xffff) / 65536; };
}

const rinde = (e: Estado, p: Persona, clave: string): number => {
  const t = trabajo(clave);
  const antes = p.trabajo;
  p.trabajo = clave;
  const f = hayTarea(e, t) ? repartir(e).get(p.id)?.factor ?? 0 : 0;
  p.trabajo = antes;
  if (t.tipo === 'cazar') return presas(e, t, f) * 3;
  if (t.tipo === 'huerta') return f * (fecha(e.turno).estacion === 2 ? t.cosecha! : t.siembra!);
  if (t.tipo === 'recolectar') return f * Object.values(t.produce!)[0];
  return f;
};

export function jugarTurno(e: Estado, s: Estrategia, r: () => number) {
  if (s.descuido && e.turno > 1) {
    const olvida = Math.floor(r() * (8 - ((e.turno - 1) % 8))) === 0 && !e.registro.slice(-((e.turno - 1) % 8) || e.registro.length).some((x) => x.ordenes.length === 0);
    if (olvida) { pasarTurno(e); return; }
  }
  if (s.torpe === 'azar') {
    for (const p of e.gente) { const o = trabajosPosibles(e, p); if (o.length) ordenar(e, { que: 'asignar', persona: p.id, trabajo: o[Math.floor(r() * o.length)] }); }
    for (const c of ['fogata', 'refugio', 'cabana', 'huerta', 'ropa', 'herramienta']) if (r() < 0.4) ordenar(e, { que: 'obra', tipo: ['ropa', 'herramienta'].includes(c) ? 'receta' : 'edificio', clave: c });
    ordenar(e, { que: 'cortar', cantidad: r() * 6 }); ordenar(e, { que: 'fuego', nivel: Math.floor(r() * 4) });
    if (e.viajero) ordenar(e, { que: 'viajero', acepta: r() < 0.7 });
    pasarTurno(e); return;
  }
  const f = fecha(e.turno);
  const enAno = f.estacion * 2 + f.parte;
  if (e.viajero) ordenar(e, { que: 'viajero', acepta: e.gente.length < Math.min(s.viajeros, 16) && comidaTotal(e) >= (enAno >= 4 ? bocas(e) * 0.8 : 0) });
  if (s.torpe === 'soloComida') {
    for (const p of e.gente.filter(esAdulto)) ordenar(e, { que: 'asignar', persona: p.id, trabajo: 'comida' });
    pasarTurno(e); return;
  }
  if (s.hijos && e.gente.length < 16) for (const p of e.gente) if (!motivoSinHijo(e, p) && comidaTotal(e) > bocas(e) * 1.2) ordenar(e, { que: 'hijo', madre: p.id });

  // Obras: qué quiere tener, en orden.
  const n = e.gente.length;
  const pide = (c: string) => e.obras.filter((o) => o.clave === c).length;
  const total = (c: string) => cuantos(e, c) + pide(c);
  const camasPedidas = camas(e) + pide('refugio') * 2 + pide('cabana') * 4;
  const deseos: ['edificio' | 'receta', string][] = [];
  if (!total('fogata')) deseos.push(['edificio', 'fogata']);
  else {
    if (camasPedidas < n) deseos.push(['edificio', e.turno < 8 || s.techo === 'refugio' ? 'refugio' : 'cabana']);
    if (s.hijos && !total('cabana') && e.turno > 6) deseos.push(['edificio', 'cabana']);
    const ropas = abrigos(e).length + pide('ropa') + pide('abrigo');
    if (ropas < e.gente.filter((p) => !esBebe(p)).length && (enAno >= 2 || e.turno > 8)) {
      if (s.cuero === 'abrigo' && tiene(e, 'cuero') >= 4) deseos.push(['receta', 'abrigo']); else deseos.push(['receta', 'ropa']);
    }
    if (camasPedidas <= n && n >= 2 && e.turno > 4) deseos.push(['edificio', s.techo]);
    if (total('huerta') < Math.min(e.metaEn ? 4 : s.huertas, Math.floor(n / 3)) && enAno < 4) deseos.push(['edificio', 'huerta']);
    if (n >= 4) for (const c of s.puestos) if (!total(c)) { deseos.push(['edificio', c]); break; }
    const utiles = e.objetos.filter((o) => o.receta === 'herramienta').length + pide('herramienta');
    if (s.herramientas && utiles < n / 3) deseos.push(['receta', 'herramienta']);
    if (s.cuero === 'bolsa' && tiene(e, 'cuero') >= 3 && e.objetos.filter((o) => o.receta === 'bolsa').length + pide('bolsa') < 3) deseos.push(['receta', 'bolsa']);
    if (camasPedidas <= n + 1) deseos.push(['edificio', s.techo]);
  }
  const faltan: Record<string, number> = {};
  let abiertos = e.obras.length;
  const metas = new Set<string>();
  for (const [tipo, c] of deseos.slice(0, 4)) {
    if (abiertos < 4 && !motivoSinObra(e, tipo, c)) { ordenar(e, { que: 'obra', tipo, clave: c }); abiertos++; }
    else if (metas.size < 2 && !metas.has(c)) {
      metas.add(c);
      for (const [m, q] of Object.entries(definicionObra(tipo, c).costo)) faltan[m] = (faltan[m] ?? 0) + q;
    }
  }

  // Leña que hace falta el turno que viene (y uno más si se acerca el invierno).
  const frioQueViene = frioDe(e.turno + 1, e.climaProximo);
  const nivelProx = frioQueViene >= 6 ? 3 : frioQueViene >= 3 ? 2 : 1;
  const guardarLena = s.torpe ? 0 : enAno === 4 ? 1 : enAno === 5 ? 1.6 : 1;
  const lenaQuiere = !total('fogata') ? 0 : Math.ceil(lenaPorTurno(e, nivelProx) * guardarLena + (enAno >= 1 && enAno <= 5 && !s.torpe ? 4 : 0));

  // Trabajo: primero comida, después leña, obras y materiales.
  const necesita = bocas(e);
  const meta = s.torpe ? necesita : enAno <= 1 ? necesita * 1.15 : enAno <= 5 ? necesita * (1 + s.reserva * (enAno - 1) / 4) + 2 : necesita;
  let comida = comidaTotal(e);
  let silvestre = silvestreDisponible(e);
  const libres = e.gente.filter(esAdulto);
  const deVerdad = new Map<number, string>();
  const poner = (p: Persona, t: string) => { ordenar(e, { que: 'asignar', persona: p.id, trabajo: t }); deVerdad.set(p.id, t); libres.splice(libres.indexOf(p), 1); };
  for (const p of e.gente) if (!esBebe(p)) p.trabajo = 'descansar';
  for (const p of e.gente.filter(esNino)) {
    if (f.estacion < 3 && p.edad < 18) { ordenar(e, { que: 'asignar', persona: p.id, trabajo: 'comida' }); comida += rinde(e, p, 'comida'); silvestre -= 4; }
    else { const o = trabajosPosibles(e, p).find((x) => x.startsWith('acompanar')); if (o) ordenar(e, { que: 'asignar', persona: p.id, trabajo: o }); }
  }
  const mejor = (t: string) => [...libres].sort((a, b) => rinde(e, b, t) - rinde(e, a, t))[0];
  const minimoFuera = Math.max(1, Math.round(libres.length * 0.35));
  // Huerta
  const cupo = lugares(e, 'huerta');
  for (let i = 0; i < cupo && libres.length > 1; i++) {
    if (f.estacion === 3 || (f.estacion === 2 && e.cultivo < 8) || (f.estacion < 2 && libres.length < 3)) break;
    const p = mejor('huerta'); const x = rinde(e, p, 'huerta');
    if (f.estacion === 2) comida += Math.min(x, e.cultivo);
    poner(p, 'huerta');
    if (f.estacion === 2 && comida > meta) break;
  }
  let cazado = 0;
  while (comida < meta && libres.length > (comida < necesita ? 0 : minimoFuera)) {
    const pc = mejor('comida'); const pz = mejor('caza');
    const x = Math.min(silvestre, rinde(e, pc, 'comida')); const z = rinde(e, pz, 'caza');
    if (Math.max(x, z) < 2) break;
    const prefiereCaza = z > 0 && (cazado + z) / (meta || 1) <= s.caza;
    if (z > x * 1.1 || (prefiereCaza && z > x * 0.7)) { poner(pz, 'caza'); comida += z; cazado += z; }
    else { poner(pc, 'comida'); comida += x; silvestre -= x; }
  }
  if (libres.length && lugares(e, 'ahumadero') && comida > necesita + 14) poner(mejor('ahumar'), 'ahumar');
  let maderaLlega = 0;
  if (libres.length && pide('fogata')) poner(mejor('construir'), 'construir');
  const lenaHay = tiene(e, 'lena') - lenaPorTurno(e, e.fuego);
  const maderaObra = faltan.madera ?? 0;
  while (libres.length && tiene(e, 'madera') + maderaLlega < Math.max(0, lenaQuiere * 1.5 - Math.max(0, lenaHay)) ) { const p = mejor('madera'); maderaLlega += rinde(e, p, 'madera'); poner(p, 'madera'); }
  if (libres.length && e.obras.some((o) => o.tipo === 'edificio')) {
    let queda = e.obras.filter((o) => o.tipo === 'edificio').reduce((x, o) => x + definicionObra(o.tipo, o.clave).trabajo - o.avance, 0);
    while (libres.length && queda > 0) { const p = mejor('construir'); queda -= rinde(e, p, 'construir'); poner(p, 'construir'); }
  }
  if (libres.length && e.obras.some((o) => o.tipo === 'receta')) poner(mejor('fabricar'), 'fabricar');
  const llega: Record<string, number> = { madera: maderaLlega - lenaQuiere };
  while (libres.length) {
    const m = ['piedra', 'fibras', 'madera'].map((x) => ({ x, d: ((x === 'madera' ? maderaObra : faltan[x]) ?? 0) - tiene(e, x) - (llega[x] ?? 0) })).sort((a, b) => b.d - a.d)[0];
    const c = m.d > 0.5 ? m.x : comida < necesita * 2.2 && silvestre > 6 && f.estacion < 3 ? 'comida' : ['piedra', 'fibras', 'madera'].sort((a, b) => tiene(e, a) + (llega[a] ?? 0) - tiene(e, b) - (llega[b] ?? 0))[0];
    const p = mejor(c); const x = rinde(e, p, c); llega[c] = (llega[c] ?? 0) + x; if (c === 'comida') { silvestre -= x; comida += x; }
    poner(p, c);
  }

  // Materiales: leña, ahumado y fuego.
  ordenar(e, { que: 'cortar', cantidad: Math.max(0, Math.min(tiene(e, 'madera'), lenaQuiere - Math.max(0, lenaHay))) });
  ordenar(e, { que: 'ahumar', cantidad: s.torpe ? 0 : 999 });
  let elegido = 0; let menor = Infinity;
  for (let nivel = 0; nivel < REGLAS.fuego.length; nivel++) {
    if (nivel && lenaPorTurno(e, nivel) > tiene(e, 'lena')) break;
    e.fuego = nivel;
    const v = prever(e);
    const dano = v.salud.reduce((x, p) => x + p.antes - p.despues, 0) - (nivel === 1 ? 3 : 0) - v.comidaFinal * 0.3;
    if (dano < menor - 0.01) { menor = dano; elegido = nivel; }
  }
  ordenar(e, { que: 'fuego', nivel: elegido });
  pasarTurno(e);
}

export function jugar(semilla: number, s: Estrategia, turnos = CALENDARIO.estaciones.length * 2 * 5): Estado {
  const e = crearPartida(semilla);
  const r = dado(semilla * 7919 + 13);
  while (!e.fin && e.registro.length < turnos) jugarTurno(e, s, r);
  return e;
}
