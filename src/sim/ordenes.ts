// Todo lo que el jugador puede pedir. Cada orden queda anotada para poder repetir la partida igual.
import { REGLAS, definicionObra, edificio, receta, trabajo } from './datos';
import {
  Estado, Persona, abrigos, alcanza, anos, bocas, camasLibres, comidaTotal, cuantos, esAdulto, esBebe, persona, tiene, camas,
} from './estado';
import { trabajosPosibles } from './trabajo';

export type Orden =
  | { que: 'asignar'; persona: number; trabajo: string }
  | { que: 'obra'; tipo: 'edificio' | 'receta'; clave: string }
  | { que: 'cancelar'; obra: number }
  | { que: 'primero'; obra: number }
  | { que: 'fuego'; nivel: number }
  | { que: 'racion'; racion: 'completa' | 'media' }
  | { que: 'cortar'; cantidad: number }
  | { que: 'ahumar'; cantidad: number }
  | { que: 'viajero'; acepta: boolean }
  | { que: 'hijo'; madre: number };

const NO = (motivo: string) => ({ ok: false as const, motivo });
const SI = { ok: true as const, motivo: '' };

export function motivoSinObra(e: Estado, tipo: 'edificio' | 'receta', clave: string): string {
  const d = definicionObra(tipo, clave);
  if (tipo === 'edificio') {
    const max = edificio(clave).maximo;
    const enObra = e.obras.filter((o) => o.tipo === tipo && o.clave === clave).length;
    if (max && cuantos(e, clave) + enObra >= max) return max === 1 ? 'Ya está hecho o en obra' : `Ya tenés el máximo (${max})`;
  } else if (receta(clave).da.clase === 'tinte') {
    const pedidos = e.obras.filter((o) => o.tipo === 'receta' && receta(o.clave).da.clase === 'tinte').length;
    if (abrigos(e).filter((o) => o.color === undefined).length <= pedidos) return 'Hace falta una ropa sin teñir';
  }
  return alcanza(e, d.costo) ? '' : 'Faltan materiales';
}

/** Por qué una mujer no puede quedar embarazada ahora, o '' si puede. */
export function motivoSinHijo(e: Estado, p: Persona): string {
  if (p.sexo !== 'mujer' || !esAdulto(p) || anos(p) > REGLAS.edad.fertilHasta) return 'No corresponde';
  if (!persona(e, p.pareja)) return 'No tiene pareja';
  if (p.embarazo) return 'Ya está embarazada';
  if (p.espera) return `Se recupera del parto: ${p.espera} turnos más`;
  if (camas(e, true) === 0) return 'Hace falta una cabaña';
  if (camasLibres(e) < 1) return 'Hace falta un lugar libre para dormir';
  if (comidaTotal(e) < bocas(e)) return 'Hace falta comida para un turno';
  return '';
}

export function ordenar(e: Estado, o: Orden): { ok: boolean; motivo: string } {
  const r = aplicar(e, o);
  if (!r.ok) return r;
  // De los ajustes (fuego, leña, ración, ahumado) solo importa el último valor del turno.
  if (['fuego', 'racion', 'cortar', 'ahumar'].includes(o.que)) e.ordenes = e.ordenes.filter((x) => !x.startsWith(`${o.que}=`));
  e.ordenes.push(anotar(o));
  return r;
}

function aplicar(e: Estado, o: Orden): { ok: boolean; motivo: string } {
  if (e.fin) return NO('La partida terminó');
  switch (o.que) {
    case 'asignar': {
      const p = persona(e, o.persona);
      if (!p || esBebe(p)) return NO('Esa persona no puede trabajar');
      if (!trabajosPosibles(e, p).includes(o.trabajo)) return NO('No hay lugar o no puede hacer ese trabajo');
      p.trabajo = o.trabajo;
      return SI;
    }
    case 'obra': {
      const motivo = motivoSinObra(e, o.tipo, o.clave);
      if (motivo) return NO(motivo);
      for (const [m, n] of Object.entries(definicionObra(o.tipo, o.clave).costo)) e.materiales[m] -= n;
      e.obras.push({ id: e.siguienteId++, tipo: o.tipo, clave: o.clave, avance: 0 });
      return SI;
    }
    case 'cancelar': {
      const i = e.obras.findIndex((x) => x.id === o.obra);
      if (i < 0) return NO('Esa obra no existe');
      if (e.obras[i].avance > 0) return NO('Ya se empezó a trabajar en eso');
      const [obra] = e.obras.splice(i, 1);
      for (const [m, n] of Object.entries(definicionObra(obra.tipo, obra.clave).costo)) e.materiales[m] = tiene(e, m) + n;
      return SI;
    }
    case 'primero': {
      const i = e.obras.findIndex((x) => x.id === o.obra);
      if (i < 0) return NO('Esa obra no existe');
      e.obras.unshift(e.obras.splice(i, 1)[0]);
      return SI;
    }
    case 'fuego':
      if (!REGLAS.fuego[o.nivel]) return NO('Ese fuego no existe');
      e.fuego = o.nivel;
      return SI;
    case 'racion': e.racion = o.racion; return SI;
    case 'cortar': e.cortar = Math.max(0, Math.floor(o.cantidad)); return SI;
    case 'ahumar': e.ahumar = Math.max(0, Math.floor(o.cantidad)); return SI;
    case 'viajero': {
      const v = e.viajero;
      if (!v) return NO('No hay nadie esperando');
      if (o.acepta) { e.gente.push(v); emparejar(e); }
      e.viajero = undefined;
      return SI;
    }
    case 'hijo': {
      const p = persona(e, o.madre);
      if (!p) return NO('Esa persona no está');
      const motivo = motivoSinHijo(e, p);
      if (motivo) return NO(motivo);
      p.embarazo = REGLAS.embarazo.turnos;
      return SI;
    }
  }
}

const parientes = (a: Persona, b: Persona) =>
  a.madre === b.id || a.padre === b.id || b.madre === a.id || b.padre === a.id ||
  (a.madre !== undefined && a.madre === b.madre) || (a.padre !== undefined && a.padre === b.padre);

/** Los adultos sin pareja forman pareja si hay con quién. Devuelve las parejas nuevas. */
export function emparejar(e: Estado): [Persona, Persona][] {
  const nuevas: [Persona, Persona][] = [];
  const solos = (s: string) => e.gente.filter((p) => p.sexo === s && esAdulto(p) && !persona(e, p.pareja));
  for (const a of solos('mujer')) {
    const b = solos('hombre').find((x) => !parientes(a, x));
    if (b) { a.pareja = b.id; b.pareja = a.id; nuevas.push([a, b]); }
  }
  return nuevas;
}

export function anotar(o: Orden): string {
  switch (o.que) {
    case 'asignar': return `${o.persona}>${o.trabajo}`;
    case 'obra': return `+${o.clave}`;
    case 'cancelar': return `x${o.obra}`;
    case 'primero': return `1o:${o.obra}`;
    case 'fuego': return `fuego=${o.nivel}`;
    case 'racion': return `racion=${o.racion}`;
    case 'cortar': return `cortar=${o.cantidad}`;
    case 'ahumar': return `ahumar=${o.cantidad}`;
    case 'viajero': return o.acepta ? 'viajero:si' : 'viajero:no';
    case 'hijo': return `hijo:${o.madre}`;
  }
}

export const nombreTrabajo = (e: Estado, clave: string) =>
  clave.startsWith('acompanar:') ? `Acompañar a ${persona(e, Number(clave.split(':')[1]))?.nombre ?? '?'}` : trabajo(clave).nombre;
