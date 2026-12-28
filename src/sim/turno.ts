// Resuelve un turno entero y explica, con nombres, qué pasó y por qué.
import {
  CALENDARIO, HABILIDADES, MATERIALES, REGLAS, clima, definicionObra, edificio, material, receta, trabajo,
} from './datos';
import {
  Estado, Persona, Sexo, Suceso, abrigos, anos, azar, camasLibres, come, comidaTotal, cuantos, esAdulto, esBebe,
  fecha, frioDe, fuegos, habilidadesVacias, nombreNuevo, persona, sortearClima, tiene, turnosPorAno,
} from './estado';
import { emparejar } from './ordenes';
import { acompana, hayTarea, presas, repartir, silvestreDisponible, topeHuerta } from './trabajo';

export const lista = (n: string[]) =>
  n.length <= 1 ? n.join('') : `${n.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(n[n.length - 1]) ? 'e' : 'y'} ${n[n.length - 1]}`;
const plural = (n: number, uno: string, muchos: string) => (n === 1 ? uno : muchos);

export function capacidadAhumado(e: Estado): { total: number; porGente: number; porFogata: number } {
  const r = repartir(e);
  let porGente = 0;
  for (const p of e.gente) {
    if (esBebe(p) || acompana(p) !== undefined) continue;
    const t = trabajo(p.trabajo);
    if (t.tipo === 'ahumar') porGente += (t.capacidad ?? 0) * (r.get(p.id)?.factor ?? 0);
  }
  const porFogata = cuantos(e, 'fogata') && e.fuego > 0 ? REGLAS.ahumado.enFogata : 0;
  porGente = Math.round(porGente);
  return { total: porGente + porFogata, porGente, porFogata };
}

/** Abrigo total de cada persona: mejor lugar y mejor ropa primero para quien más lo necesita. */
export function repartirAbrigo(e: Estado): Map<number, { techo: number; ropa: number; objeto?: number }> {
  const orden = [...e.gente].sort((a, b) => {
    const u = (p: Persona) => (esBebe(p) ? 0 : !esAdulto(p) || p.embarazo ? 1 : 2);
    return u(a) - u(b) || a.salud - b.salud || a.id - b.id;
  });
  const lechos: number[] = [];
  for (const [c, n] of Object.entries(e.edificios)) {
    const d = edificio(c);
    for (let i = 0; i < (d.camas ?? 0) * n; i++) lechos.push(d.calor ?? 0);
  }
  lechos.sort((a, b) => b - a);
  const calorDe = (i: number) => { const d = receta(e.objetos[i].receta).da; return d.clase === 'abrigo' ? d.calor : -1; };
  const ropas = e.objetos.map((_, i) => i).filter((i) => calorDe(i) >= 0).sort((a, b) => calorDe(b) - calorDe(a) || a - b);
  const salida = new Map<number, { techo: number; ropa: number; objeto?: number }>();
  for (const p of orden) {
    const techo = lechos.shift() ?? 0;
    if (esBebe(p)) { salida.set(p.id, { techo, ropa: REGLAS.calorBebe }); continue; }
    const objeto = ropas.shift();
    salida.set(p.id, { techo, ropa: objeto === undefined ? 0 : calorDe(objeto), objeto });
  }
  return salida;
}

export function pasarTurno(e: Estado): Suceso[] {
  if (e.fin) return e.informe;
  const inf: Suceso[] = [];
  const di = (tono: Suceso['tono'], texto: string) => inf.push({ tono, texto });
  const f = fecha(e.turno);
  const cl = clima(e.climaActual);
  const sumar = (m: string, n: number) => { e.materiales[m] = Math.max(0, tiene(e, m) + n); };

  if (e.viajero) { di('nota', `${e.viajero.nombre} siguió su camino: nadie le respondió.`); e.viajero = undefined; }

  // 1. Leña: se corta ahora, se usa el turno que viene.
  const { de, a, combustible } = REGLAS.corte;
  const cortada = Math.min(e.cortar, tiene(e, de));
  if (cortada > 0) sumar(de, -cortada);

  // 2. Trabajo.
  const reparto = repartir(e);
  const juntado: Record<string, { n: number; quienes: string[]; m: string }> = {};
  const agregar = (clave: string, m: string, n: number, quien: string) => {
    const j = (juntado[`${clave}/${m}`] ??= { n: 0, quienes: [], m });
    j.n += n;
    if (!j.quienes.includes(quien)) j.quienes.push(quien);
  };
  let silvestre = silvestreDisponible(e);
  let faltoSilvestre = false;
  const sinTarea: string[] = [];
  const terminadas: { nombre: string; quien: string }[] = [];
  const aprende = (p: Persona, h: string, n: number) => {
    const nivel = p.habilidades[h] ?? 0;
    p.habilidades[h] = Math.min(REGLAS.habilidadMaxima, nivel + (nivel < REGLAS.aprendeRapidoHasta ? n : n * REGLAS.aprendeLento));
  };
  let cazados = 0;
  const enHuerta: string[] = [];
  for (const p of e.gente) {
    if (esBebe(p)) continue;
    const guia = persona(e, acompana(p));
    if (guia) {
      const h = trabajo(guia.trabajo).habilidad;
      if (h) aprende(p, h, REGLAS.aprendeAcompanando);
      continue;
    }
    if (acompana(p) !== undefined) { p.trabajo = 'descansar'; continue; }
    const t = trabajo(p.trabajo);
    const r = reparto.get(p.id)!;
    if (t.tipo === 'descansar') continue;
    if (!hayTarea(e, t)) { sinTarea.push(p.nombre); continue; }
    if (t.tipo === 'recolectar') {
      for (const [m, base] of Object.entries(t.produce ?? {})) {
        let n = Math.round(base * r.factor);
        if (t.limite === 'silvestre') {
          if (n > silvestre) { n = silvestre; faltoSilvestre = true; }
          silvestre -= n;
        }
        agregar(t.clave, m, n, p.nombre);
      }
    } else if (t.tipo === 'cazar') {
      const x = Math.min(presas(e, t, r.factor), Math.max(0, e.animales - cazados));
      cazados += x;
      for (const [m, base] of Object.entries(t.produce ?? {})) agregar(t.clave, m, Math.round(base * x), p.nombre);
    } else if (t.tipo === 'huerta') {
      if (f.estacion === 2) {
        const n = Math.min(Math.round((t.cosecha ?? 0) * r.factor), Math.round(e.cultivo));
        e.cultivo -= n;
        for (const m of Object.keys(t.produce ?? {})) agregar(t.clave, m, n, p.nombre);
      } else {
        e.cultivo = Math.min(topeHuerta(e, t), e.cultivo + (t.siembra ?? 0) * r.factor * (cl.huerta ?? 1));
        enHuerta.push(p.nombre);
      }
    } else if (t.tipo === 'obras') {
      let fuerza = r.factor;
      while (fuerza > 1e-9) {
        const o = e.obras.find((x) => x.tipo === t.obra);
        if (!o) break;
        const d = definicionObra(o.tipo, o.clave);
        const usa = Math.min(fuerza, d.trabajo - o.avance);
        o.avance += usa; fuerza -= usa;
        if (o.avance < d.trabajo - 1e-9) continue;
        e.obras.splice(e.obras.indexOf(o), 1);
        if (o.tipo === 'edificio') e.edificios[o.clave] = cuantos(e, o.clave) + 1;
        else {
          const da = receta(o.clave).da;
          if (da.clase === 'tinte') {
            const ropa = abrigos(e).find((x) => x.color === undefined);
            if (ropa) ropa.color = o.id;
          } else e.objetos.push({ receta: o.clave, uso: da.dura });
        }
        terminadas.push({ nombre: d.nombre, quien: p.nombre });
      }
    }
    if (t.habilidad) aprende(p, t.habilidad, REGLAS.aprende);
    if (r.util) r.util.uso--;
  }
  e.animales -= cazados;
  const porTrabajo: Record<string, { quienes: string[]; que: string[] }> = {};
  for (const [k, j] of Object.entries(juntado)) {
    sumar(j.m, j.n);
    const x = (porTrabajo[k.split('/')[0]] ??= { quienes: j.quienes, que: [] });
    x.que.push(`${j.n} de ${material(j.m).nombre.toLowerCase()}`);
  }
  for (const [k, x] of Object.entries(porTrabajo)) {
    const { tipo } = trabajo(k);
    const [uno, varios] = tipo === 'huerta' ? ['cosechó', 'cosecharon'] : tipo === 'cazar' ? ['cazó y trajo', 'cazaron y trajeron'] : ['juntó', 'juntaron'];
    di('bien', `${lista(x.quienes)} ${plural(x.quienes.length, uno, varios)} ${lista(x.que)}.`);
  }
  if (enHuerta.length) di('bien', `${lista(enHuerta)} ${plural(enHuerta.length, 'trabajó', 'trabajaron')} la huerta: ya hay ${Math.round(e.cultivo)} para cosechar en otoño.`);
  if (faltoSilvestre) di('mal', `La comida silvestre no alcanzó para todos los que juntaban: en la pradera había ${silvestreDisponible(e)} este turno.`);
  if (cazados > 0) {
    const parte = e.animales / REGLAS.animales.maximo;
    if (parte < 0.3) di('mal', `Quedan muy pocos animales (${Math.round(e.animales)}): se cazó más de lo que se recupera, y ahora cazar rinde menos.`);
    else if (parte < 0.6) di('nota', `Los animales bajaron a ${Math.round(e.animales)}. Si descansan de la caza, se recuperan.`);
  }
  for (const o of terminadas) di('hito', `${o.quien} terminó: ${o.nombre.toLowerCase()}.`);
  for (const t of new Set(e.gente.filter((p) => !esBebe(p) && acompana(p) === undefined).map((p) => p.trabajo))) {
    const d = trabajo(t);
    const o = d.tipo === 'obras' ? e.obras.find((x) => x.tipo === d.obra && x.avance > 0) : undefined;
    if (o) { const x = definicionObra(o.tipo, o.clave); di('nota', `${x.nombre}: va ${Math.floor((100 * o.avance) / x.trabajo)}%.`); }
  }
  if (sinTarea.length) di('mal', `${lista(sinTarea)} no ${plural(sinTarea.length, 'tuvo', 'tuvieron')} nada que hacer en su puesto.`);

  // 3. Comer: primero lo que se echa a perder.
  const pedido = e.gente.reduce((s, p) => s + come(p), 0);
  const servir = Math.ceil(pedido * REGLAS.raciones[e.racion]);
  let falta = servir;
  const comidas = MATERIALES.filter((m) => m.alimento).sort((x, y) => x.alimento! - y.alimento!);
  for (const m of comidas) { const n = Math.min(falta, tiene(e, m.clave)); sumar(m.clave, -n); falta -= n; }
  const hambre = pedido ? 1 - (servir - falta) / pedido : 0;
  if (falta > 0) di('mal', `Faltó comida: hacían falta ${pedido} y hubo ${servir - falta}. Todos pasaron hambre.`);
  else if (e.racion === 'media') di('mal', `Se comió media ración para cuidar la comida. Todos pasaron algo de hambre.`);

  // 4. Fuego.
  let nivel = cuantos(e, 'fogata') ? e.fuego : 0;
  const hogares = fuegos(e);
  const querido = nivel;
  while (nivel > 0 && REGLAS.fuego[nivel].lena * hogares > tiene(e, combustible)) nivel--;
  sumar(combustible, -REGLAS.fuego[nivel].lena * hogares);
  const frio = frioDe(e.turno, e.climaActual);
  if (nivel < querido && frio > 0) di('mal', nivel === 0 ? 'El fuego se apagó: no había leña seca.' : `La leña seca solo alcanzó para un fuego ${REGLAS.fuego[nivel].nombre.toLowerCase()}.`);

  // 5. Ahumar lo que sobra, con la leña que queda.
  const { de: cruda, a: conservada, porLena } = REGLAS.ahumado;
  const cap = capacidadAhumado(e);
  const tope = cap.porGente + (nivel > 0 ? cap.porFogata : 0);
  const quiere = Math.min(e.ahumar, tiene(e, cruda));
  const ahumada = Math.min(quiere, tope, tiene(e, combustible) * porLena);
  if (ahumada > 0) {
    const gasto = Math.ceil(ahumada / porLena);
    sumar(combustible, -gasto); sumar(cruda, -ahumada); sumar(conservada, ahumada);
    di('bien', `Se ahumaron ${ahumada} de comida con ${gasto} de leña. Eso no se echa a perder.`);
  }
  if (quiere > ahumada) di('nota', tiene(e, combustible) * porLena < 1 ? 'No se pudo ahumar todo lo pedido: faltó leña seca.' : `No se pudo ahumar todo lo pedido: se podían ahumar ${tope} este turno.`);
  for (const m of MATERIALES) {
    if (!m.pierde) continue;
    const n = Math.round(tiene(e, m.clave) * m.pierde[f.estacion]);
    if (n > 0) { sumar(m.clave, -n); di(n >= 8 ? 'mal' : 'nota', `Se echaron a perder ${n} de ${m.nombre.toLowerCase()} que sobraron.`); }
  }

  // 6. Frío, salud y muertes.
  const abrigo = repartirAbrigo(e);
  const conFrio: string[] = [];
  const muertos: { p: Persona; causa: string }[] = [];
  for (const p of e.gente) {
    const x = abrigo.get(p.id)!;
    const deficit = Math.max(0, frio - REGLAS.fuego[nivel].calor - x.techo - x.ropa);
    const porFrio = Math.min(REGLAS.danoFrioMaximo, deficit * REGLAS.danoFrio);
    const porHambre = Math.round(hambre * REGLAS.danoHambre);
    if (deficit > 0) conFrio.push(`${p.nombre} (-${porFrio})`);
    if (porFrio + porHambre > 0) p.salud -= porFrio + porHambre;
    else p.salud = Math.min(100, p.salud + REGLAS.recupera + (p.trabajo === 'descansar' ? REGLAS.recuperaDescanso : 0));
    if (p.salud <= 0) muertos.push({ p, causa: porFrio && porHambre ? 'frío y hambre' : porFrio ? 'frío' : 'hambre' });
    if (x.objeto !== undefined) e.objetos[x.objeto].uso--;
  }
  if (conFrio.length) {
    const razones = [];
    if (nivel === 0) razones.push('no hubo fuego');
    if ([...abrigo.values()].some((x) => x.techo === 0)) razones.push('no hay techo para todos');
    if ([...abrigo.values()].some((x) => x.ropa === 0)) razones.push('falta ropa');
    di('mal', `Pasaron frío: ${lista(conFrio)}. El frío era ${frio}${razones.length ? ` y ${lista(razones)}` : ' y el abrigo no alcanzó'}.`);
  }
  for (const { p, causa } of muertos) {
    e.gente = e.gente.filter((q) => q !== p);
    for (const q of e.gente) if (q.pareja === p.id) q.pareja = undefined;
    di('mal', `Murió ${p.nombre}, a los ${anos(p)} años, de ${causa}.`);
    e.muertes.push(`${p.nombre} (${causa}, turno ${e.turno})`);
  }
  const graves = e.gente.filter((p) => p.salud < REGLAS.saludPeligro);
  if (graves.length) di('mal', `${lista(graves.map((p) => `${p.nombre} (${p.salud})`))} ${plural(graves.length, 'está', 'están')} en peligro. Necesitan comida y calor.`);

  // 7. Ropa y herramientas gastadas.
  const rotas = e.objetos.filter((o) => o.uso <= 0);
  for (const o of rotas) di('nota', `Se gastó del todo: ${receta(o.receta).nombre.toLowerCase()}.`);
  e.objetos = e.objetos.filter((o) => o.uso > 0);

  // 8. Nacimientos y edades.
  for (const p of [...e.gente]) {
    const antes = { bebe: esBebe(p), adulto: esAdulto(p) };
    p.edad++;
    if (antes.bebe && !esBebe(p)) { p.trabajo = 'descansar'; di('hito', `${p.nombre} cumplió ${anos(p)} años: ya puede juntar comida o acompañar a su madre o a su padre.`); }
    if (!antes.adulto && esAdulto(p)) di('hito', `${p.nombre} cumplió ${anos(p)} años: ya puede hacer cualquier trabajo.`);
    if (p.espera) p.espera--;
    if (p.embarazo && --p.embarazo === 0) {
      p.embarazo = undefined; p.espera = REGLAS.embarazo.espera;
      const sexo: Sexo = azar(e, 'nombres') < 0.5 ? 'mujer' : 'hombre';
      const b: Persona = {
        id: e.siguienteId++, nombre: nombreNuevo(e, sexo), sexo, edad: 0, salud: 100,
        habilidades: habilidadesVacias(), trabajo: 'descansar', madre: p.id, padre: p.pareja,
      };
      e.gente.push(b);
      di('hito', `Nació ${b.nombre}, ${sexo === 'mujer' ? 'hija' : 'hijo'} de ${p.nombre}.`);
    }
  }
  for (const [x, y] of emparejar(e)) di('hito', `${x.nombre} y ${y.nombre} ahora son pareja.`);

  // 9. Lo cortado madura y la pradera se recupera.
  if (cortada > 0) { sumar(a, cortada); di('nota', `Se cortaron ${cortada} de leña. Se podrá quemar desde el turno que viene.`); }
  for (const m of MATERIALES) if (m.maduraEn) { sumar(m.maduraEn, tiene(e, m.clave)); e.materiales[m.clave] = 0; }
  const an = REGLAS.animales;
  e.animales = Math.max(an.minimo, e.animales + e.animales * an.crecimiento * (1 - e.animales / an.maximo));

  // 10. Final, meta y registro.
  if (!e.gente.some(esAdulto)) {
    e.fin = { turno: e.turno, motivo: e.muertes.slice(-3).join(', ') };
    di('mal', 'No queda ningún adulto con vida. La aldea terminó.');
  }
  if (!e.metaEn && e.gente.length >= REGLAS.meta) { e.metaEn = e.turno; di('hito', `¡La aldea llegó a ${REGLAS.meta} habitantes! Meta cumplida. Podés seguir jugando.`); }
  if (e.turno === REGLAS.turnosPlazo && !e.metaEn && !e.fin) {
    e.plazoVencido = true;
    di('mal', `Terminó el año ${REGLAS.turnosPlazo / turnosPorAno} con ${e.gente.length} habitantes: meta no cumplida. Podés seguir jugando.`);
  }
  e.registro.push({
    turno: e.turno, ordenes: e.ordenes, gente: e.gente.length, comida: comidaTotal(e), lena: tiene(e, combustible),
    salud: e.gente.length ? Math.round(e.gente.reduce((s, p) => s + p.salud, 0) / e.gente.length) : 0,
    notas: muertos.map((m) => `muere ${m.p.id} de ${m.causa}`),
  });
  e.ordenes = [];
  e.informe = inf;
  if (e.fin) return inf;

  // 11. Turno nuevo.
  e.turno++;
  const nueva = fecha(e.turno);
  if (nueva.estacion !== f.estacion) {
    di('nota', `Empieza ${nueva.nombre === 'Primavera' ? 'la primavera' : `el ${nueva.nombre.toLowerCase()}`}.`);
    if (nueva.estacion === 3 && e.cultivo >= 1) { di('mal', `La helada quemó ${Math.round(e.cultivo)} de la huerta que quedaron sin cosechar.`); e.cultivo = 0; }
  }
  e.climaActual = e.climaProximo;
  e.climaProximo = sortearClima(e, e.turno + 1);
  const cambio = clima(e.climaActual).animales ?? 0;
  if (cambio) e.animales = Math.min(an.maximo, Math.max(an.minimo, e.animales + cambio));
  viajeros(e, di);
  return inf;
}

function viajeros(e: Estado, di: (t: Suceso['tono'], x: string) => void) {
  const v = REGLAS.viajeros;
  // Se sortea siempre lo mismo por turno: así una decisión no cambia la suerte de los turnos que siguen.
  const suerte = [0, 1, 2, 3, 4, 5].map(() => azar(e, 'viajeros'));
  const atractivo = cuantos(e, 'fogata') > 0 && e.fuego > 0 && comidaTotal(e) >= e.gente.length * v.comidaMinimaPorPersona;
  if (e.viajeroAnunciado) {
    if (cuantos(e, 'fogata') > 0) {
      e.viajero = e.viajeroAnunciado;
      di('hito', `${e.viajero.nombre} llegó y quiere quedarse. Decidí si aceptás.`);
    } else di('nota', `${e.viajeroAnunciado.nombre} pasó de largo: no vio fuego.`);
    e.viajeroAnunciado = undefined;
    return;
  }
  if (!atractivo) return;
  const chance = (v.base + (camasLibres(e) > 0 ? v.conCama : 0) + (e.gente.length <= v.chicaHasta ? v.aldeaChica : 0)) * (fecha(e.turno).estacion === 3 ? v.invierno : 1);
  if (suerte[0] >= chance) return;
  // Si faltan mujeres u hombres, es algo más probable que llegue alguien que pueda formar pareja.
  const adultos = e.gente.filter(esAdulto);
  const mujeres = adultos.filter((p) => p.sexo === 'mujer').length;
  const sexo: Sexo = suerte[1] < (mujeres * 2 < adultos.length ? 0.7 : mujeres * 2 > adultos.length ? 0.3 : 0.5) ? 'mujer' : 'hombre';
  const edad = v.edadMinima + suerte[2] * (v.edadMaxima - v.edadMinima);
  const habilidades = habilidadesVacias();
  const claves = Object.keys(HABILIDADES);
  habilidades[claves[Math.floor(suerte[3] * claves.length)]] += 2 + Math.floor(suerte[4] * 3);
  habilidades[claves[Math.floor(suerte[5] * claves.length)]] += 1;
  e.viajeroAnunciado = {
    id: e.siguienteId++, nombre: nombreNuevo(e, sexo), sexo, edad: Math.ceil(edad / CALENDARIO.anosPorTurno),
    salud: v.salud, habilidades, trabajo: 'descansar',
  };
  di('nota', `Alguien vio el humo de la fogata: ${e.viajeroAnunciado.nombre} llega el turno que viene.`);
}

export interface Prevision {
  materiales: Record<string, number>; salud: { id: number; nombre: string; antes: number; despues: number }[];
  avisos: string[]; comidaFinal: number;
}

/** Prueba el turno en una copia, sin tocar la partida. No cuenta sorpresas: solo consecuencias de lo elegido. */
export function prever(e: Estado): Prevision {
  const c: Estado = structuredClone(e);
  pasarTurno(c);
  const salud = e.gente.map((p) => ({ id: p.id, nombre: p.nombre, antes: p.salud, despues: Math.max(0, persona(c, p.id)?.salud ?? 0) }));
  return {
    materiales: Object.fromEntries(MATERIALES.map((m) => [m.clave, tiene(c, m.clave)])),
    salud, comidaFinal: comidaTotal(c),
    avisos: c.informe.filter((s) => s.tono === 'mal').map((s) => s.texto),
  };
}

