// Cuánto rinde cada persona en cada trabajo, y por qué.
import { REGLAS, Trabajo, clima, edificio, receta, trabajo, TRABAJOS, CALENDARIO, definicionObra, material } from './datos';
import { Estado, Objeto, Persona, cuantos, esAdulto, esBebe, esNino, fecha, persona } from './estado';

export interface Reparto { factor: number; enPuesto: boolean; util?: Objeto }

export const acompana = (p: Persona) => (p.trabajo.startsWith('acompanar:') ? Number(p.trabajo.split(':')[1]) : undefined);
export const lugares = (e: Estado, claveEdificio: string) => cuantos(e, claveEdificio) * (edificio(claveEdificio).lugares ?? 0);

/** Trabajos que esta persona puede elegir ahora. */
export function trabajosPosibles(e: Estado, p: Persona): string[] {
  if (esBebe(p)) return [];
  const lista = TRABAJOS.filter((t) => {
    if (esNino(p) && !t.ninos) return false;
    if (!t.requiere) return true;
    const otros = e.gente.filter((q) => q.id !== p.id && q.trabajo === t.clave).length;
    return otros < lugares(e, t.requiere);
  }).map((t) => t.clave);
  if (esNino(p)) for (const id of [p.madre, p.padre]) if (persona(e, id)) lista.push(`acompanar:${id}`);
  return lista;
}

/** Cuánto entra en todas las huertas. */
export const topeHuerta = (e: Estado, t: Trabajo) => cuantos(e, t.requiere!) * (edificio(t.requiere!).guarda ?? 0);

/** Hay algo para hacer en ese trabajo este turno. */
export function hayTarea(e: Estado, t: Trabajo): boolean {
  if (t.temporada[fecha(e.turno).estacion] === 0) return false;
  if (t.tipo === 'obras') return e.obras.some((o) => o.tipo === t.obra);
  if (t.tipo === 'huerta') return fecha(e.turno).estacion === 2 ? e.cultivo >= 0.5 : e.cultivo < topeHuerta(e, t);
  return true;
}

/** Reparte puestos y herramientas entre quienes los aprovechan, y calcula el ritmo de cada uno. */
export function repartir(e: Estado): Map<number, Reparto> {
  const salida = new Map<number, Reparto>();
  const ocupados: Record<string, number> = {};
  const libres = e.objetos.filter((o) => receta(o.receta).da.clase === 'util');
  const { estacion } = fecha(e.turno);
  for (const p of e.gente) {
    if (esBebe(p) || acompana(p) !== undefined) continue;
    const t = trabajo(p.trabajo);
    if (!t.habilidad) { salida.set(p.id, { factor: 1, enPuesto: false }); continue; }
    const nivel = Math.min(p.habilidades[t.habilidad] ?? 0, REGLAS.habilidadMaxima);
    let factor = (REGLAS.habilidadBase + REGLAS.habilidadPorPunto * nivel) * ritmo(p) * t.temporada[estacion];
    let enPuesto = false;
    if (t.puesto && (ocupados[t.puesto] ?? 0) < lugares(e, t.puesto)) {
      ocupados[t.puesto] = (ocupados[t.puesto] ?? 0) + 1;
      factor *= edificio(t.puesto).factor ?? 1;
      enPuesto = true;
    }
    let util: Objeto | undefined;
    if (hayTarea(e, t)) {
      const i = libres.findIndex((o) => { const d = receta(o.receta).da; return d.clase === 'util' && d.trabajos.includes(t.clave); });
      if (i >= 0) {
        util = libres.splice(i, 1)[0];
        const d = receta(util.receta).da;
        if (d.clase === 'util') factor *= d.factor;
      }
    }
    salida.set(p.id, { factor, enPuesto, util });
  }
  return salida;
}

export function ritmo(p: Persona): number {
  let r = REGLAS.ritmoSaludMinimo + (1 - REGLAS.ritmoSaludMinimo) * (p.salud / 100);
  if (p.embarazo) r *= REGLAS.ritmoEmbarazo;
  if (!esAdulto(p)) r *= REGLAS.ritmoNino;
  return r;
}

export function silvestreDisponible(e: Estado): number {
  return Math.round(CALENDARIO.estaciones[fecha(e.turno).estacion].silvestre * (clima(e.climaActual).silvestre ?? 1));
}

export const presas = (e: Estado, t: Trabajo, factor: number) =>
  (t.animales ?? 0) * factor * Math.min(1, (1.25 * e.animales) / REGLAS.animales.maximo);

/** Lo que haría esta persona si se la pusiera en ese trabajo. Es lo que se muestra al elegir. */
export function estimar(e: Estado, p: Persona, clave: string): string {
  if (clave.startsWith('acompanar:')) {
    const a = persona(e, Number(clave.split(':')[1]));
    const t = a && trabajo(a.trabajo);
    return t?.habilidad ? `Aprende despacio: ${REGLAS.habilidades[t.habilidad as keyof typeof REGLAS.habilidades]}` : 'Ahora no aprende nada';
  }
  const t = trabajo(clave);
  const antes = p.trabajo;
  p.trabajo = clave;
  const f = repartir(e).get(p.id)?.factor ?? 0;
  const tarea = hayTarea(e, t);
  const n = Math.round;
  p.trabajo = antes;
  const est = fecha(e.turno).estacion;
  switch (t.tipo) {
    case 'descansar': return `Recupera ${REGLAS.recuperaDescanso} más de salud si come y no pasa frío`;
    case 'recolectar': return tarea ? Object.entries(t.produce ?? {}).map(([m, c]) => `unos ${n(c * f)} de ${material(m).nombre.toLowerCase()}`).join(', ') : 'No hay en esta estación';
    case 'cazar': {
      const x = presas(e, t, f);
      return `unos ${n(x * (t.produce?.fresca ?? 0))} de comida y ${n(x * (t.produce?.cuero ?? 0))} de cuero`;
    }
    case 'huerta':
      if (est === 3) return 'En invierno no hay nada que hacer';
      if (est === 2) return tarea ? `cosecha hasta ${n((t.cosecha ?? 0) * f)}` : 'No queda nada para cosechar';
      if (!tarea) return 'La huerta está llena hasta el otoño';
      return `suma unos ${n((t.siembra ?? 0) * f * (clima(e.climaActual).huerta ?? 1))} a la cosecha de otoño`;
    case 'ahumar': return `conserva hasta ${n((t.capacidad ?? 0) * f)} de comida`;
    case 'obras': {
      const o = e.obras.find((x) => x.tipo === t.obra);
      if (!o) return t.obra === 'edificio' ? 'No hay obras empezadas' : 'No hay nada encargado';
      const d = definicionObra(o.tipo, o.clave);
      return `avanza ${n((100 * f) / d.trabajo)}% de ${d.nombre.toLowerCase()}`;
    }
  }
}
