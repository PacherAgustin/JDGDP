// Puerta de entrada a los archivos de datos. La simulación no conoce materiales ni recetas por nombre.
import materialesJson from '../datos/materiales.json';
import calendarioJson from '../datos/calendario.json';
import climaJson from '../datos/clima.json';
import trabajosJson from '../datos/trabajos.json';
import edificiosJson from '../datos/edificios.json';
import recetasJson from '../datos/recetas.json';
import reglasJson from '../datos/reglas.json';
import nombresJson from '../datos/nombres.json';

export type Cantidades = Record<string, number>;

export interface Material {
  clave: string; nombre: string; detalle: string;
  maduraEn?: string;
  /** Es comida. El número dice en qué orden se come. */
  alimento?: number;
  /** Parte que se pierde por turno, una por estación. */
  pierde?: number[];
}
export interface Clima {
  clave: string; nombre: string; peso: number; estaciones: number[]; aviso: string;
  frio?: number; silvestre?: number; huerta?: number; animales?: number;
}
export interface Trabajo {
  clave: string; nombre: string;
  tipo: 'recolectar' | 'cazar' | 'huerta' | 'ahumar' | 'obras' | 'descansar';
  temporada: number[];
  habilidad?: string; produce?: Cantidades; limite?: 'silvestre';
  puesto?: string; requiere?: string; obra?: 'edificio' | 'receta';
  animales?: number; siembra?: number; cosecha?: number; capacidad?: number;
  ninos?: boolean; decorativo?: boolean;
}
export interface Edificio {
  clave: string; nombre: string; costo: Cantidades; trabajo: number; detalle: string;
  maximo?: number; camas?: number; calor?: number; familia?: boolean;
  lugares?: number; factor?: number; guarda?: number;
}
export type Resultado =
  | { clase: 'abrigo'; calor: number; dura: number }
  | { clase: 'util'; trabajos: string[]; factor: number; dura: number }
  | { clase: 'tinte' };
export interface Receta {
  clave: string; nombre: string; costo: Cantidades; trabajo: number; detalle: string;
  da: Resultado; decorativo?: boolean;
}

export const MATERIALES = materialesJson as Material[];
export const CLIMAS = climaJson as Clima[];
export const TRABAJOS = trabajosJson as unknown as Trabajo[];
export const EDIFICIOS = edificiosJson as unknown as Edificio[];
export const RECETAS = recetasJson as unknown as Receta[];
export const CALENDARIO = calendarioJson;
export const REGLAS = reglasJson;
export const NOMBRES = nombresJson;
export const HABILIDADES = reglasJson.habilidades as Record<string, string>;

function buscar<T extends { clave: string }>(lista: T[], clave: string, que: string): T {
  const x = lista.find((e) => e.clave === clave);
  if (!x) throw new Error(`No existe ${que} "${clave}" en los datos`);
  return x;
}
export const material = (c: string) => buscar(MATERIALES, c, 'el material');
export const clima = (c: string) => buscar(CLIMAS, c, 'el clima');
export const trabajo = (c: string) => buscar(TRABAJOS, c, 'el trabajo');
export const edificio = (c: string) => buscar(EDIFICIOS, c, 'el edificio');
export const receta = (c: string) => buscar(RECETAS, c, 'la receta');
export const definicionObra = (tipo: 'edificio' | 'receta', c: string) =>
  tipo === 'edificio' ? edificio(c) : receta(c);
