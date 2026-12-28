import {
  CALENDARIO, CLIMAS, MATERIALES, NOMBRES, REGLAS, Cantidades, HABILIDADES, clima, edificio, receta,
} from './datos';

export const VERSION = 1;

export type Sexo = 'mujer' | 'hombre';
export interface Persona {
  id: number; nombre: string; sexo: Sexo;
  /** Edad medida en turnos. */
  edad: number;
  salud: number;
  habilidades: Cantidades;
  trabajo: string;
  pareja?: number; madre?: number; padre?: number;
  /** Turnos que faltan para el parto. */
  embarazo?: number;
  /** Turnos que hay que esperar para otro embarazo. */
  espera?: number;
  fundador?: boolean;
}
export interface Objeto { receta: string; uso: number; color?: number }
export interface Obra { id: number; tipo: 'edificio' | 'receta'; clave: string; avance: number }
export interface Suceso { tono: 'bien' | 'mal' | 'nota' | 'hito'; texto: string }
export interface TurnoRegistrado {
  turno: number; ordenes: string[]; gente: number; comida: number; lena: number; salud: number; notas: string[];
}
export interface Estado {
  version: number; semilla: number; turno: number;
  azar: { clima: number; viajeros: number; nombres: number };
  materiales: Cantidades;
  gente: Persona[];
  edificios: Cantidades;
  objetos: Objeto[];
  obras: Obra[];
  animales: number;
  cultivo: number;
  climaActual: string; climaProximo: string;
  fuego: number; racion: 'completa' | 'media'; cortar: number; ahumar: number;
  viajeroAnunciado?: Persona; viajero?: Persona;
  siguienteId: number;
  metaEn?: number; plazoVencido?: boolean; fin?: { turno: number; motivo: string };
  informe: Suceso[];
  ordenes: string[];
  registro: TurnoRegistrado[];
  muertes: string[];
}

/** Azar con semilla (mulberry32). Cada tema tiene su propia serie, así tus órdenes no cambian el clima. */
export function azar(e: Estado, serie: keyof Estado['azar']): number {
  e.azar[serie] = (e.azar[serie] + 0x6d2b79f5) | 0;
  let t = e.azar[serie];
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// --- Calendario ---
const POR_ANO = CALENDARIO.turnosPorEstacion * CALENDARIO.estaciones.length;
export const turnosPorAno = POR_ANO;
export function fecha(turno: number) {
  const enAno = (turno - 1) % POR_ANO;
  const estacion = Math.floor(enAno / CALENDARIO.turnosPorEstacion);
  return {
    ano: Math.floor((turno - 1) / POR_ANO) + 1, estacion,
    parte: enAno % CALENDARIO.turnosPorEstacion,
    nombre: CALENDARIO.estaciones[estacion].nombre,
  };
}
export function frioDe(turno: number, claveClima: string) {
  const f = fecha(turno);
  return Math.max(0, CALENDARIO.estaciones[f.estacion].frio[f.parte] + (clima(claveClima).frio ?? 0));
}
export function sortearClima(e: Estado, turno: number): string {
  const { estacion } = fecha(turno);
  const posibles = CLIMAS.filter((c) => c.estaciones.includes(estacion));
  let r = azar(e, 'clima') * posibles.reduce((s, c) => s + c.peso, 0);
  for (const c of posibles) { r -= c.peso; if (r < 0) return c.clave; }
  return posibles[0].clave;
}

// --- Gente ---
export const anos = (p: Persona) => Math.floor(p.edad * CALENDARIO.anosPorTurno);
export const esAdulto = (p: Persona) => p.edad >= REGLAS.edad.adultoDesde;
export const esBebe = (p: Persona) => p.edad < REGLAS.edad.ninoDesde;
export const esNino = (p: Persona) => !esAdulto(p) && !esBebe(p);
export const come = (p: Persona) => (esAdulto(p) ? REGLAS.comeAdulto : esBebe(p) ? REGLAS.comeBebe : REGLAS.comeNino);
export const persona = (e: Estado, id: number | undefined) => e.gente.find((p) => p.id === id);
export const habilidadesVacias = (): Cantidades => Object.fromEntries(Object.keys(HABILIDADES).map((h) => [h, 0]));

export function nombreNuevo(e: Estado, sexo: Sexo): string {
  const usados = new Set([...e.gente, e.viajero, e.viajeroAnunciado].map((p) => p?.nombre));
  for (const vuelta of ['', ' II', ' III', ' IV', ' V']) {
    const libres = NOMBRES[sexo].map((n) => n + vuelta).filter((n) => !usados.has(n));
    if (libres.length) return libres[Math.floor(azar(e, 'nombres') * libres.length)];
  }
  return `${NOMBRES[sexo][0]} ${e.siguienteId}`;
}

// --- Cuentas de la aldea ---
export const cuantos = (e: Estado, clave: string) => e.edificios[clave] ?? 0;
export const tiene = (e: Estado, m: string) => e.materiales[m] ?? 0;
export const alcanza = (e: Estado, costo: Cantidades) => Object.entries(costo).every(([m, n]) => tiene(e, m) >= n);
export const comidaTotal = (e: Estado) => MATERIALES.reduce((s, m) => s + (m.alimento ? tiene(e, m.clave) : 0), 0);
export const bocas = (e: Estado) => e.gente.reduce((s, p) => s + come(p), 0);
export const fuegos = (e: Estado) => Math.max(1, Math.ceil(e.gente.length / REGLAS.personasPorFuego));
export const lenaPorTurno = (e: Estado, nivel: number) => REGLAS.fuego[nivel].lena * fuegos(e);
export const camas = (e: Estado, soloFamilia = false) =>
  Object.entries(e.edificios).reduce((s, [c, n]) => {
    const d = edificio(c);
    return s + (soloFamilia && !d.familia ? 0 : (d.camas ?? 0) * n);
  }, 0);
export const camasLibres = (e: Estado) => camas(e) - e.gente.length - e.gente.filter((p) => p.embarazo).length;
export const abrigos = (e: Estado) => e.objetos.filter((o) => receta(o.receta).da.clase === 'abrigo');
export const animalesVisibles = (e: Estado) => Math.round(e.animales);

export function crearPartida(semilla: number): Estado {
  const s = semilla | 0;
  const e: Estado = {
    version: VERSION, semilla: s, turno: 1,
    azar: { clima: s ^ 0x1a2b3c, viajeros: s ^ 0x55aa77, nombres: s ^ 0x0f1e2d },
    materiales: Object.fromEntries(MATERIALES.map((m) => [m.clave, 0])),
    gente: [], edificios: {}, objetos: [], obras: [],
    animales: REGLAS.animales.inicial, cultivo: 0,
    climaActual: 'normal', climaProximo: 'normal',
    fuego: 1, racion: 'completa', cortar: 0, ahumar: 0,
    siguienteId: 1, informe: [], ordenes: [], registro: [], muertes: [],
  };
  e.climaProximo = sortearClima(e, 2);
  for (const sexo of ['mujer', 'hombre'] as Sexo[]) {
    e.gente.push({
      id: e.siguienteId++, nombre: nombreNuevo(e, sexo), sexo, edad: 28 + (sexo === 'hombre' ? 1 : 0),
      salud: REGLAS.saludInicial, habilidades: habilidadesVacias(), trabajo: 'comida', fundador: true,
    });
  }
  e.gente[0].pareja = e.gente[1].id;
  e.gente[1].pareja = e.gente[0].id;
  e.informe = [{ tono: 'nota', texto: `${e.gente[0].nombre} y ${e.gente[1].nombre} llegan a una pradera sin nada más que la ropa rota que llevan puesta.` }];
  return e;
}
