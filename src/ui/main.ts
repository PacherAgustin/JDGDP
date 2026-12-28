import './estilo.css';
import {
  CALENDARIO, Cantidades, EDIFICIOS, HABILIDADES, MATERIALES, RECETAS, REGLAS, clima, definicionObra, material, receta, trabajo,
} from '../sim/datos';
import {
  Estado, Persona, anos, bocas, camas, come, comidaTotal, crearPartida, cuantos, esAdulto, esBebe, fecha, frioDe, lenaPorTurno,
  persona, tiene, turnosPorAno,
} from '../sim/estado';
import { Orden, motivoSinHijo, motivoSinObra, nombreTrabajo, ordenar } from '../sim/ordenes';
import { acompana, estimar, hayTarea, lugares, trabajosPosibles } from '../sim/trabajo';
import { Prevision, capacidadAhumado, pasarTurno, prever, repartirAbrigo } from '../sim/turno';
import { dibujar } from './dibujo';
import { cuentas, diaDeHoy, guardarTodo, partidaGuardada, problemaGuardado, registros, textoRegistro } from './registro';

type Pestana = 'gente' | 'obras' | 'fuego' | 'paso';
type Hoja = { tipo: 'persona'; id: number } | { tipo: 'material'; clave: string } | { tipo: 'informe' } | { tipo: 'prevision' }
  | { tipo: 'animales' } | { tipo: 'menu' } | { tipo: 'ayuda' } | { tipo: 'registro'; i: number } | { tipo: 'confirmar'; texto: string; boton: string; accion: string } | null;

const app = document.getElementById('app')!;
const capa = document.getElementById('hoja')!;
let e: Estado | undefined;
let segundos: number[] = [];
let dia = 1;
let pestana: Pestana = 'gente';
let hoja: Hoja = null;
let prev: Prevision;
let mensaje = '';
let inicioTurno = Date.now();

const TODO_LO_QUE_SOBRE = 999;
const nombreMat = (c: string) => material(c).nombre;
const boton = (accion: string, texto: string, clase = '', apagado = false) => `<button data-a="${accion}" class="${clase}"${apagado ? ' disabled' : ''}>${texto}</button>`;

// --- Piezas ---
function costoHtml(costo: Cantidades) {
  return Object.entries(costo).map(([m, n]) => `<span class="costo ${tiene(e!, m) >= n ? 'si' : 'no'}">${nombreMat(m)} ${Math.min(tiene(e!, m), n)}/${n}</span>`).join('');
}
function flecha(antes: number, despues: number) {
  return despues === antes ? '' : `<i class="${despues < antes ? 'baja' : 'sube'}">→ ${despues}</i>`;
}
function materialesHtml() {
  const claves = MATERIALES.map((m) => m.clave).filter((c) => (c !== REGLAS.corte.a) && (c !== 'flores' || tiene(e!, c) || prev.materiales[c]));
  return `<div class="materiales">${claves.map((c) => `<button data-a="ver:material:${c}"><span>${nombreMat(c)}</span><b>${tiene(e!, c)}</b>${flecha(tiene(e!, c), prev.materiales[c])}</button>`).join('')}<button data-a="ver:animales"><span>Animales en la zona</span><b>${Math.round(e!.animales)}</b></button></div>`;
}
function estadoPersona(p: Persona) {
  const s = prev.salud.find((x) => x.id === p.id);
  const d = s ? s.despues - s.antes : 0;
  const ancho = Math.max(2, p.salud);
  return `<div class="salud"><div class="barra ${p.salud < REGLAS.saludPeligro ? 'grave' : p.salud < 65 ? 'media' : ''}"><i style="width:${ancho}%"></i></div><span class="${d < 0 ? 'baja' : ''}">${p.salud}${d ? ` → ${s!.despues}` : ''}</span></div>`;
}
function ocioso(p: Persona) {
  if (esBebe(p) || acompana(p) !== undefined) return false;
  const t = trabajo(p.trabajo);
  return t.tipo !== 'descansar' && !hayTarea(e!, t);
}
function detallePersona(p: Persona) {
  const x = [`${anos(p)} ${anos(p) === 1 ? 'año' : 'años'}`];
  if (esBebe(p)) x.push('bebé'); else if (!esAdulto(p)) x.push(p.sexo === 'mujer' ? 'niña' : 'niño');
  if (p.embarazo) x.push(`parto en ${p.embarazo} ${p.embarazo === 1 ? 'turno' : 'turnos'}`);
  return x.join(' · ');
}
const mejorHabilidad = (p: Persona) => Object.entries(p.habilidades).filter(([, n]) => n >= 1).sort((a, b) => b[1] - a[1]).map(([h, n]) => `${HABILIDADES[h]} ${Math.floor(n)}`);

// --- Pestañas ---
function decisionHtml() {
  const v = e!.viajero;
  if (!v) return '';
  const con = comidaTotal(e!) / (bocas(e!) + come(v));
  const lechos = camas(e!) - e!.gente.length;
  return `<section class="decision"><h2>${v.nombre} quiere unirse</h2><p>${detallePersona(v)}. ${mejorHabilidad(v).join(', ')}.</p>
    <p>Con ${v.sexo === 'mujer' ? 'ella' : 'él'}, la comida guardada alcanza para ${con.toFixed(1).replace('.', ',')} turnos. ${lechos > 0 ? 'Hay lugar bajo techo.' : 'No hay lugar bajo techo.'}</p>
    <div class="dos">${boton('viajero:si', 'Aceptar', 'fuerte')}${boton('viajero:no', 'Rechazar')}</div></section>`;
}
function genteHtml() {
  const familias = e!.gente.filter((p) => p.sexo === 'mujer' && esAdulto(p) && persona(e!, p.pareja));
  return `${e!.gente.map((p) => {
    const quieto = ocioso(p);
    const nota = esBebe(p) ? 'Todavía no trabaja' : `${nombreTrabajo(e!, p.trabajo)}`;
    return `<button class="ficha" data-a="ver:persona:${p.id}"${esBebe(p) ? ' disabled' : ''}>
      <span class="nombre">${p.nombre}</span><span class="tenue">${detallePersona(p)}</span>${estadoPersona(p)}
      <span class="tarea ${quieto ? 'alerta' : ''}">${quieto ? '! ' : ''}${nota}</span><span class="tenue rinde">${esBebe(p) ? '' : estimar(e!, p, p.trabajo)}</span></button>`;
  }).join('')}
  ${familias.length ? `<h2>Familias</h2><p class="tenue">Un embarazo dura ${REGLAS.embarazo.turnos} turnos y baja un 30% el ritmo de la madre. El bebé come poco, pero recién ayuda a los 6 años.</p>${familias.map((p) => {
    const motivo = motivoSinHijo(e!, p);
    return `<div class="renglon"><div><b>${p.nombre} y ${persona(e!, p.pareja)!.nombre}</b><span class="tenue">${motivo || 'Pueden tener un hijo'}</span></div>${boton(`hijo:${p.id}`, 'Buscar hijo', '', !!motivo)}</div>`;
  }).join('')}` : ''}`;
}
function obrasHtml() {
  const cola = (tipo: 'edificio' | 'receta') => {
    const lista = e!.obras.filter((o) => o.tipo === tipo);
    if (!lista.length) return '';
    const t = tipo === 'edificio' ? 'construir' : 'fabricar';
    const quienes = e!.gente.filter((p) => p.trabajo === t).map((p) => p.nombre);
    return `<p class="${quienes.length ? 'tenue' : 'alerta'}">${quienes.length ? `Trabaja: ${quienes.join(', ')}. Se hace en este orden.` : `! Nadie está en "${trabajo(t).nombre}". Elegí a alguien en Gente.`}</p>
      ${lista.map((o, i) => { const d = definicionObra(o.tipo, o.clave); const pc = Math.floor((100 * o.avance) / d.trabajo); return `<div class="renglon obra"><div><b>${d.nombre}</b><div class="barra"><i style="width:${Math.max(2, pc)}%"></i></div><span class="tenue">${pc}% hecho</span></div>${i ? boton(`primero:${o.id}`, 'Primero') : ''}${o.avance ? '' : boton(`cancelar:${o.id}`, 'Cancelar')}</div>`; }).join('')}`;
  };
  const carta = (tipo: 'edificio' | 'receta', d: { clave: string; nombre: string; costo: Cantidades; detalle: string }, extra: string) => {
    const motivo = motivoSinObra(e!, tipo, d.clave);
    return `<div class="carta"><div class="cabeza"><b>${d.nombre}</b><span class="tenue">${extra}</span></div><p>${d.detalle}</p><div class="costos">${costoHtml(d.costo)}</div>${motivo && motivo !== 'Faltan materiales' ? `<span class="tenue">${motivo}</span>` : boton(`obra:${tipo}:${d.clave}`, tipo === 'edificio' ? 'Empezar obra' : 'Encargar', '', !!motivo)}</div>`;
  };
  return `<p class="tenue">Los materiales se usan al empezar. Después hace falta gente trabajando.</p>
    <h2>Construir</h2>${cola('edificio')}${EDIFICIOS.map((d) => carta('edificio', d, cuantos(e!, d.clave) ? `Hay ${cuantos(e!, d.clave)}` : '')).join('')}
    <h2>Fabricar</h2>${cola('receta')}${RECETAS.map((d) => { const n = e!.objetos.filter((o) => o.receta === d.clave).length; return carta('receta', d, n ? `Hay ${n}` : ''); }).join('')}`;
}
function fuegoHtml() {
  const frio = frioDe(e!.turno, e!.climaActual);
  const a = repartirAbrigo(e!);
  const hayFogata = cuantos(e!, 'fogata') > 0;
  const cap = capacidadAhumado(e!);
  const calor = hayFogata ? REGLAS.fuego[e!.fuego].calor : 0;
  const todo = e!.ahumar >= TODO_LO_QUE_SOBRE;
  return `<h2>Fuego</h2>${hayFogata ? `<div class="opciones">${REGLAS.fuego.map((f, i) => `<button data-a="fuego:${i}" class="${e!.fuego === i ? 'elegido' : ''}"><b>${f.nombre}</b><span>calor ${f.calor}</span><span>leña ${lenaPorTurno(e!, i)}</span></button>`).join('')}</div><p class="tenue">Cuanta más gente, más fuegos hacen falta. El fuego atrae viajeros.</p>` : '<p class="alerta">Todavía no hay fogata. Se construye en Obras.</p>'}
    <h2>Quién pasa frío</h2><p class="tenue">Frío de este turno: ${frio}. Se le resta el fuego (${calor}), el techo y la ropa.</p>
    <ul class="frio">${e!.gente.map((p) => { const x = a.get(p.id)!; const d = Math.max(0, frio - calor - x.techo - x.ropa); return `<li><span>${p.nombre}</span><span class="tenue">techo ${x.techo}, ropa ${x.ropa}</span><b class="${d ? 'baja' : 'sube'}">${d ? `frío ${d}` : 'abrigo bien'}</b></li>`; }).join('')}</ul>
    <h2>Cortar leña</h2><div class="paso">${boton('cortar:-5', '−5')}${boton('cortar:-1', '−1')}<output>${Math.min(e!.cortar, tiene(e!, 'madera'))} de madera</output>${boton('cortar:1', '+1')}${boton('cortar:5', '+5')}</div>
    <p class="tenue">Tenés ${tiene(e!, 'madera')} de madera. Lo que cortes se quema recién el turno que viene. No necesita gente. Se repite cada turno hasta que lo cambies.</p>
    <h2>Ahumar comida</h2>${cap.total || hayFogata ? `<div class="paso">${boton('ahumar:-5', '−5')}<output>${todo ? 'Todo lo que sobre' : e!.ahumar ? `Hasta ${e!.ahumar}` : 'Nada'}</output>${boton('ahumar:5', '+5')}${boton('ahumar:todo', 'Todo')}</div>
    <p class="tenue">Se ahúma lo fresco que sobra después de comer. Este turno se pueden ahumar ${cap.total}. Cada ${REGLAS.ahumado.porLena} gastan 1 de leña seca.</p>` : ''}
    <h2>Comida</h2><div class="opciones dos-op"><button data-a="racion:completa" class="${e!.racion === 'completa' ? 'elegido' : ''}"><b>Ración completa</b><span>gasta ${bocas(e!)}</span></button><button data-a="racion:media" class="${e!.racion === 'media' ? 'elegido' : ''}"><b>Media ración</b><span>gasta ${Math.ceil(bocas(e!) / 2)}, baja la salud</span></button></div>
    <h2>Ropa y herramientas</h2>${e!.objetos.length ? `<ul class="frio">${e!.objetos.map((o) => `<li><span>${receta(o.receta).nombre}${o.color !== undefined ? ' teñida' : ''}</span><span class="tenue">le quedan ${o.uso} turnos</span></li>`).join('')}</ul><p class="tenue">Se reparten solas: la ropa, primero a quien está peor; las herramientas, a quien las puede usar.</p>` : '<p class="tenue">No hay nada fabricado.</p>'}`;
}
const PRIORIDAD = { hito: 0, mal: 1, bien: 2, nota: 3 };
const informeHtml = () => `<ul class="informe">${[...e!.informe].sort((a, b) => PRIORIDAD[a.tono] - PRIORIDAD[b.tono]).map((s) => `<li class="${s.tono}">${s.texto}</li>`).join('')}</ul>`;

// --- Pantallas ---
function pantallaJuego() {
  prev = prever(e!);
  const f = fecha(e!.turno);
  const muere = prev.salud.filter((s) => s.despues <= 0);
  const baja = prev.salud.filter((s) => s.despues > 0 && s.despues < s.antes);
  const ociosos = e!.gente.filter(ocioso);
  const resumen = muere.length ? `<b class="baja">Si pasás el turno, muere ${muere.map((s) => s.nombre).join(' y ')}</b>`
    : baja.length ? `<span class="baja">Pierde salud: ${baja.map((s) => `${s.nombre} ${s.despues - s.antes}`).join(', ')}</span>`
      : ociosos.length ? `<span class="alerta">Sin nada que hacer: ${ociosos.map((p) => p.nombre).join(', ')}</span>` : 'Nadie pierde salud este turno';
  const pest = (c: Pestana, t: string, marca = false) => `<button role="tab" aria-selected="${pestana === c}" data-a="pestana:${c}">${t}${marca ? '<i class="punto">!</i>' : ''}</button>`;
  const obraSola = (['edificio', 'receta'] as const).some((t) => e!.obras.some((o) => o.tipo === t) && !e!.gente.some((p) => p.trabajo === (t === 'edificio' ? 'construir' : 'fabricar')));
  app.className = 'juego';
  app.innerHTML = `<header><div><h1>Año ${f.ano}, ${f.nombre.toLowerCase()}</h1><span class="tenue">Turno ${f.parte + 1} de ${CALENDARIO.turnosPorEstacion} de la estación · frío ${frioDe(e!.turno, e!.climaActual)}</span></div>
      <div class="gente"><b>${e!.gente.length}</b><span class="tenue">${e!.metaEn ? 'habitantes' : `de ${REGLAS.meta}`}</span></div>${boton('ver:menu', 'Menú', 'chico')}</header>
    ${problemaGuardado() ? `<p class="cartel alerta">${problemaGuardado()}</p>` : ''}
    <div class="dibujo">${dibujar(e!)}</div>
    <p class="clima"><b>${clima(e!.climaActual).nombre}.</b> Próximo turno: ${clima(e!.climaProximo).aviso} Frío previsto: ${frioDe(e!.turno + 1, e!.climaProximo)}.${e!.viajeroAnunciado ? ` <b>${e!.viajeroAnunciado.nombre} está en camino.</b>` : ''}</p>
    ${materialesHtml()}${decisionHtml()}
    <nav role="tablist">${pest('gente', 'Gente', ociosos.length > 0)}${pest('obras', 'Obras', obraSola)}${pest('fuego', 'Fuego y comida')}${pest('paso', 'Qué pasó')}</nav>
    <div class="panel">${pestana === 'gente' ? genteHtml() : pestana === 'obras' ? obrasHtml() : pestana === 'fuego' ? fuegoHtml() : informeHtml()}</div>
    <footer><button class="prevision" data-a="ver:prevision">${resumen}</button>${boton('pasar', 'Pasar turno', 'fuerte')}</footer>`;
}
function registrosHtml() {
  const r = registros();
  if (!r.length) return '';
  return `<h2>Partidas jugadas</h2>${r.map((p, i) => ({ p, i })).reverse().map(({ p, i }) => { const c = cuentas(p); return `<div class="renglon"><div><b>Partida ${i + 1}</b><span class="tenue">${c.turnos} turnos · ${p.metaEn ? `meta en el turno ${p.metaEn}` : 'sin llegar a la meta'}${p.fin ? ' · perdida' : ''}</span></div>${boton(`ver:registro:${i}`, 'Registro')}</div>`; }).join('')}`;
}
function pantallaInicio(error = '') {
  app.className = 'inicio';
  app.innerHTML = `<h1>Aldea</h1><p>Dos personas llegan a una pradera sin nada. Tenés 5 años para que sean ${REGLAS.meta}.</p>
    ${error ? `<p class="cartel alerta">No se pudo abrir la partida guardada: ${error}.</p>` : ''}
    ${boton('nueva', 'Empezar partida', 'fuerte')}${boton('ver:ayuda', 'Cómo se juega')}${registrosHtml()}`;
}
function hojaHtml(): { titulo: string; cuerpo: string; cierre?: string } | null {
  if (!hoja) return null;
  switch (hoja.tipo) {
    case 'persona': {
      const p = persona(e!, hoja.id); if (!p) return null;
      const h = mejorHabilidad(p);
      return {
        titulo: p.nombre,
        cuerpo: `<p class="tenue">${detallePersona(p)} · salud ${p.salud}${persona(e!, p.pareja) ? ` · pareja de ${persona(e!, p.pareja)!.nombre}` : ''}<br>${h.length ? h.join(', ') : 'Sin habilidades todavía: aprende trabajando'}</p>
          <div class="trabajos">${trabajosPosibles(e!, p).map((t) => { const otros = e!.gente.filter((q) => q.id !== p.id && q.trabajo === t).map((q) => q.nombre); const d = t.startsWith('acompanar') ? undefined : trabajo(t); const pu = d?.puesto && lugares(e!, d.puesto) ? ` · puesto ${Math.min(otros.length, lugares(e!, d.puesto))}/${lugares(e!, d.puesto)}` : ''; return `<button data-a="asignar:${p.id}:${t}" class="${p.trabajo === t ? 'elegido' : ''}"><b>${nombreTrabajo(e!, t)}</b><span>${estimar(e!, p, t)}</span>${otros.length || pu ? `<span class="tenue">${otros.length ? `También: ${otros.join(', ')}` : 'Nadie más'}${pu}</span>` : ''}</button>`; }).join('')}</div>`,
      };
    }
    case 'material': {
      const c = hoja.clave; const m = material(c);
      const usos = [...EDIFICIOS, ...RECETAS].filter((d) => d.costo[c]).map((d) => `<li><span>${d.nombre}</span><b>${d.costo[c]}</b></li>`);
      if (c === REGLAS.corte.de) usos.push('<li><span>Cortar leña</span><b>1 por leña</b></li>');
      if (c === REGLAS.corte.combustible) usos.push(...REGLAS.fuego.slice(1).map((f, i) => `<li><span>Fuego ${f.nombre.toLowerCase()} (calor ${f.calor})</span><b>${lenaPorTurno(e!, i + 1)}</b></li>`), `<li><span>Ahumar ${REGLAS.ahumado.porLena} de comida</span><b>1</b></li>`);
      if (m.alimento) usos.push(`<li><span>Comer este turno</span><b>${bocas(e!)}</b></li>`);
      return { titulo: `${m.nombre}: ${tiene(e!, c)}`, cuerpo: `<p>${m.detalle}</p>${usos.length ? `<h3>Para qué sirve</h3><ul class="frio">${usos.join('')}</ul>` : ''}${c === 'cuero' || m.alimento === 1 ? `<p class="tenue">Animales en la zona: ${Math.round(e!.animales)} de ${REGLAS.animales.maximo}.</p>` : ''}` };
    }
    case 'animales':
      return { titulo: `Animales en la zona: ${Math.round(e!.animales)}`, cuerpo: `<p>Entran hasta ${REGLAS.animales.maximo}. Cada turno nacen más, pero si quedan pocos se recuperan despacio.</p><p>Con menos de ${Math.round(REGLAS.animales.maximo * 0.8)}, cazar rinde menos.</p>` };
    case 'informe': {
      if (e!.fin) return { titulo: 'La aldea terminó', cierre: 'Ver el registro', cuerpo: `<p>Duró ${e!.fin.turno} turnos (${Math.floor((e!.fin.turno - 1) / turnosPorAno)} años completos).${e!.metaEn ? ` Llegó a la meta en el turno ${e!.metaEn}.` : ''} Murieron: ${e!.muertes.join(', ')}.</p>${informeHtml()}` };
      return { titulo: 'Qué pasó', cierre: 'Seguir', cuerpo: informeHtml() };
    }
    case 'prevision':
      return { titulo: 'Si pasás el turno ahora', cuerpo: `<ul class="frio">${prev.salud.map((s) => `<li><span>${s.nombre}</span><b class="${s.despues < s.antes ? 'baja' : 'sube'}">salud ${s.antes} → ${s.despues}</b></li>`).join('')}</ul>${prev.avisos.length ? `<h3>Avisos</h3><ul class="informe">${prev.avisos.map((a) => `<li class="mal">${a}</li>`).join('')}</ul>` : '<p>Ningún problema a la vista.</p>'}<p class="tenue">Quedarían ${prev.comidaFinal} de comida. La aldea come ${bocas(e!)} por turno.</p>` };
    case 'menu':
      return { titulo: 'Menú', cuerpo: `<div class="lista">${boton('ver:ayuda', 'Cómo se juega')}${registros().length ? boton(`ver:registro:${registros().length - 1}`, 'Registro de esta partida') : ''}${boton('abandonar', 'Terminar y empezar otra')}</div><p class="tenue">La partida se guarda sola en este iPhone.</p>${registrosHtml()}` };
    case 'ayuda':
      return { titulo: 'Cómo se juega', cuerpo: `<ol class="ayuda"><li><b>Cada turno es media estación.</b> En Gente, tocá a alguien para darle un trabajo. Lo mantiene hasta que lo cambies.</li>
        <li><b>Empezá por comida, madera y piedra.</b> Con 2 de madera y 3 de piedra se hace una fogata, y sin fuego no llega nadie.</li>
        <li><b>Cada material sirve para varias cosas.</b> Tocá un material para ver en qué se puede usar.</li>
        <li><b>El invierno llega en el turno 7.</b> Necesitás leña cortada de antes, comida ahumada, techo y ropa.</li>
        <li><b>Abajo ves qué va a pasar.</b> La flecha junto a cada número muestra cómo queda si pasás el turno.</li>
        <li><b>Si la salud llega a cero, la persona muere.</b> Perder es definitivo. Llegar a ${REGLAS.meta} habitantes no termina la partida.</li></ol>` };
    case 'registro': {
      const p = registros()[hoja.i]; if (!p) return null;
      return { titulo: `Registro de la partida ${hoja.i + 1}`, cuerpo: `<p>Copialo y pegalo en el chat. No tiene datos personales.</p>${boton(`copiar:${hoja.i}`, mensaje || 'Copiar registro', 'fuerte')}<textarea readonly rows="12" aria-label="Registro">${textoRegistro(p)}</textarea>` };
    }
    case 'confirmar':
      return { titulo: '¿Seguro?', cierre: 'Volver', cuerpo: `<p>${hoja.texto}</p>${boton(hoja.accion, hoja.boton, 'peligro')}` };
  }
}
let anterior = '';
function pintar() {
  if (e) pantallaJuego(); else pantallaInicio(partidaGuardada().error);
  const h = hojaHtml();
  if (!h) hoja = null;
  const clave = hoja ? JSON.stringify(hoja) : '';
  const bajo = clave === anterior ? capa.querySelector('.cuerpo')?.scrollTop ?? 0 : 0;
  anterior = clave;
  document.body.classList.toggle('con-hoja', !!h);
  capa.innerHTML = h ? `<div class="fondo" data-a="cerrar"></div><section role="dialog" aria-modal="true" aria-label="${h.titulo}"><h2>${h.titulo}</h2><div class="cuerpo">${h.cuerpo}</div>${boton('cerrar', h.cierre ?? 'Cerrar', h.cierre && hoja?.tipo !== 'confirmar' ? 'fuerte' : '')}</section>` : '';
  const c = capa.querySelector('.cuerpo'); if (c) c.scrollTop = bajo;
}

// --- Acciones ---
function pedir(o: Orden) { ordenar(e!, o); guardarTodo(e!, segundos, dia); }
function empezar() {
  const s = new Uint32Array(1); crypto.getRandomValues(s);
  e = crearPartida(s[0]); segundos = []; dia = diaDeHoy(); pestana = 'gente'; inicioTurno = Date.now();
  guardarDia(); guardarTodo(e, segundos, dia);
}
// El tiempo por turno se corta en 10 minutos, para no contar el rato con el teléfono guardado.
const guardarDia = () => { try { localStorage.setItem('aldea.sesion', JSON.stringify({ dia, segundos })); } catch { /* ya se avisa en pantalla */ } };
function avanzar() {
  segundos.push(Math.min(600, Math.round((Date.now() - inicioTurno) / 1000)));
  inicioTurno = Date.now();
  pasarTurno(e!); guardarDia(); guardarTodo(e!, segundos, dia);
  pestana = 'gente'; hoja = { tipo: 'informe' }; window.scrollTo(0, 0);
}
async function copiar(i: number) {
  const texto = textoRegistro(registros()[i]);
  let bien = false;
  try { await navigator.clipboard.writeText(texto); bien = true; } catch {
    const t = capa.querySelector('textarea');
    if (t) { t.focus(); t.setSelectionRange(0, texto.length); try { bien = document.execCommand('copy'); } catch { bien = false; } }
  }
  mensaje = bien ? 'Copiado' : 'No se pudo: mantené apretado el texto y elegí Copiar';
  pintar(); setTimeout(() => { mensaje = ''; if (hoja?.tipo === 'registro') pintar(); }, 2500);
}

document.addEventListener('click', (ev) => {
  const el = (ev.target as Element).closest<HTMLElement>('[data-a]');
  if (!el || (el as HTMLButtonElement).disabled) return;
  const [que, x, y, z] = el.dataset.a!.split(':');
  switch (que) {
    case 'nueva': empezar(); hoja = registros().length ? null : { tipo: 'ayuda' }; break;
    case 'abandonar': hoja = { tipo: 'confirmar', texto: 'Esta partida se termina y no se puede recuperar. El registro queda guardado.', boton: 'Terminar esta partida', accion: 'terminar' }; break;
    case 'terminar': e = undefined; hoja = null; try { localStorage.removeItem('aldea.partida'); } catch { /* nada que borrar */ } break;
    case 'pestana': pestana = x as Pestana; break;
    case 'ver':
      if (x === 'persona') hoja = { tipo: 'persona', id: Number(y) };
      else if (x === 'material') hoja = { tipo: 'material', clave: y };
      else if (x === 'registro') hoja = { tipo: 'registro', i: Number(y) };
      else hoja = { tipo: x as 'menu' | 'ayuda' | 'prevision' | 'animales' };
      break;
    case 'cerrar':
      if (e?.fin && hoja?.tipo === 'informe') { e = undefined; hoja = { tipo: 'registro', i: registros().length - 1 }; } else hoja = null;
      break;
    case 'asignar': {
      const p = persona(e!, Number(x)); const t = z ? `${y}:${z}` : y;
      if (p && p.trabajo !== t) pedir({ que: 'asignar', persona: p.id, trabajo: t });
      hoja = null; break;
    }
    case 'obra': pedir({ que: 'obra', tipo: x as 'edificio' | 'receta', clave: y }); break;
    case 'cancelar': pedir({ que: 'cancelar', obra: Number(x) }); break;
    case 'primero': pedir({ que: 'primero', obra: Number(x) }); break;
    case 'fuego': pedir({ que: 'fuego', nivel: Number(x) }); break;
    case 'racion': pedir({ que: 'racion', racion: x as 'completa' | 'media' }); break;
    case 'cortar': pedir({ que: 'cortar', cantidad: Math.min(tiene(e!, 'madera'), Math.max(0, Math.min(e!.cortar, tiene(e!, 'madera')) + Number(x))) }); break;
    case 'ahumar': {
      const ahora = e!.ahumar >= TODO_LO_QUE_SOBRE ? Math.ceil(capacidadAhumado(e!).total / 5) * 5 : e!.ahumar;
      pedir({ que: 'ahumar', cantidad: x === 'todo' ? TODO_LO_QUE_SOBRE : Math.max(0, ahora + Number(x)) }); break;
    }
    case 'viajero': pedir({ que: 'viajero', acepta: x === 'si' }); break;
    case 'hijo': pedir({ que: 'hijo', madre: Number(x) }); break;
    case 'pasar': {
      const muere = prev.salud.filter((s) => s.despues <= 0);
      if (muere.length) hoja = { tipo: 'confirmar', texto: `Si pasás el turno así, muere ${muere.map((s) => s.nombre).join(' y ')}.`, boton: 'Pasar el turno igual', accion: 'pasarIgual' };
      else avanzar();
      break;
    }
    case 'pasarIgual': avanzar(); break;
    case 'copiar': void copiar(Number(x)); return;
  }
  pintar();
});

const g = partidaGuardada();
if (g.estado) {
  e = g.estado;
  try { const s = JSON.parse(localStorage.getItem('aldea.sesion') ?? '{}') as { dia?: number; segundos?: number[] }; dia = s.dia ?? diaDeHoy(); segundos = s.segundos ?? []; } catch { dia = diaDeHoy(); }
}
pintar();
