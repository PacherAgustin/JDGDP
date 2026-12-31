import calendario from '../datos/calendario.json';
import datos from '../datos/ficha.json';
import { MATERIALES, VIDA } from '../sim/cosas';
import { siente } from '../sim/cuerpo';
import { temperaturaDe } from '../sim/frio';
import { pesoDe } from '../sim/inventario';
import type { Juego } from '../sim/juego';
import { quemada, ZONAS } from '../sim/piel';
import { TICKS_DIA, TICKS_HORA } from '../sim/reloj';
import { ico } from './iconos';

/** Las hojas del personaje: cómo está y lo que sabe hacer (las heridas, en `salud.ts`). Solo arman lo que se ve; lo que todavía no existe sale apagado, de `ficha.json`. */
const P = VIDA.peso, coma = (n: number, d = 1) => n.toFixed(d).replace('.', ',');
/** La palabra que le toca a un valor: la primera cuyo tope no pasa. */
const palabra = (x: number, l: [number, string][]) => l.find(([tope]) => x <= tope)![1], FIN = 1e9;
const dato = (que: string, cuanto: string, mal: boolean | string = false) => `<dt>${que}</dt><dd${mal ? ` class="${mal === true ? 'mal' : mal}"` : ''}>${cuanto}</dd>`;
/** Para dónde va cada medidor: se anota seguido mientras se juega y se compara con lo de hace un rato. */
const VAN = ['salud', 'energia', 'comida', 'agua', 'aliento'] as const, RATO = TICKS_HORA / 4; let antes: { tick: number; v: number[] }[] = [];
export function anotarRumbo(j: Juego) { const u = antes[antes.length - 1]; if (u && u.tick > j.tick) antes = []; if (u && antes.length && j.tick - u.tick < RATO / 5) return; antes.push({ tick: j.tick, v: VAN.map((k) => j.cuerpo[k]) }); while (antes.length > 2 && antes[1].tick <= j.tick - RATO) antes.shift(); }
const rumbo = (j: Juego, que: (typeof VAN)[number]) => { const a = antes[0]; if (!a || j.tick - a.tick < RATO / 4) return ''; const d = j.cuerpo[que] - a.v[VAN.indexOf(que)]; return Math.abs(d) < 0.4 ? '' : `<u class="${d > 0 ? 'sube' : 'baja'}">${d > 0 ? '▲' : '▼'}</u>`; };
const medida = (icono: string, color: string, que: string, cuanto: string, va: number, va2 = '') => `<div class="medida ${va < 25 ? 'poco' : ''}" style="--va:${(va / 100).toFixed(3)};--de:${color}"><span class="redondel">${ico(icono, 17)}</span><span>${que}</span><b>${va2}${cuanto}</b><i></i></div>`;
/** Lo que le está pasando ahora, con lo que le hace. */
function ahora(j: Juego): string {
  const c = j.cuerpo, p = j.persona, f = VIDA.freno, l: [string, string, 'bien' | 'mal' | ''][] = [], lleva = carga(j), t = !!j.techo(p.este, p.sur), fuego = j.alFuego(p.este, p.sur, t), frena = (x: number) => (x < f.desde ? ' Te frena' : '');
  if (c.jadea) l.push(['aire', 'Sin aire. Hasta recuperarlo no corre', 'mal']); if (lleva.que !== 'bien') l.push(['mochila', `Muy cargado: ${lleva.texto}`, 'mal']); if (c.veneno >= 1) l.push(['veneno', `Envenenado.${frena(100 - c.veneno) || ' Dormí y tomá agua limpia'}`, 'mal']);
  if (c.agua < 40) l.push(['sed', `Con sed.${frena(c.agua) || ' Buscá agua'}`, 'mal']); if (c.comida < 40) l.push(['hambre', `Con hambre.${frena(c.comida) || ' Buscá comida'}`, 'mal']); if (c.energia < 40) l.push(['rayo', `Cansado.${c.energia < f.cansado ? ' Te frena' : ' Convendría dormir'}`, 'mal']);
  if (c.calor < 75) l.push(['frio', `Con frío.${frena(c.calor) || ' Buscá fuego o techo'}`, 'mal']); if (c.acalorado > 25) l.push(['sol', `Acalorado.${frena(100 - c.acalorado) || ' Buscá sombra o agua'}`, 'mal']); if (quemada(c.piel) > 0.03) l.push(['sol', 'Piel quemada: más calor y más sed', 'mal']); if (c.mojado > 0.05) l.push(['sed', fuego ? 'Mojado, pero se seca al fuego' : 'Mojado: se enfría más rápido', fuego ? '' : 'mal']);
  if (fuego) l.push(['fuego', 'Al calor del fuego', 'bien']); if (t) l.push(['vivienda', 'Bajo techo: pasa menos frío', 'bien']); else if (c.sombra > 0.6) l.push(['arbol1', 'A la sombra', 'bien']);
  return `<ul class="ahora">${(l.length ? l : [['bien', 'Todo en orden', 'bien'] as [string, string, string]]).slice(0, 6).map(([i, x, k]) => `<li class="${k}">${ico(i, 18)}<span>${x}</span></li>`).join('')}</ul>`;
}
/** El peso en una barra, con las dos marcas que importan: desde dónde frena y desde dónde lastima. */
export function balanza(j: Juego): string { const kg = pesoDe(j.inv), tope = P.lastima * 1.2, x = (n: number) => `${((100 * Math.min(n, tope)) / tope).toFixed(1)}%`, c = carga(j); return `<h4 class="pesa">${ico('mochila', 24)}<span>${coma(kg)} kg</span></h4><div class="balanza ${c.que}" style="--va:${x(kg)};--a:${x(P.libre)};--b:${x(P.lastima)}"><i></i><u style="left:${x(P.libre)}">${P.libre}</u><u style="left:${x(P.lastima)}">${P.lastima}</u></div><p>${c.que === 'bien' ? `Vas cómodo. Desde ${P.libre} kilos te frena.` : c.que === 'frena' ? `${c.texto[0].toUpperCase()}${c.texto.slice(1)}. Desde ${P.lastima} kilos te lastima.` : 'Es demasiado: te está lastimando.'}</p>`; }
const loseta = (icono: string, que: string, cuanto: string) => `<li>${ico(icono, 22)}<b>${cuanto}</b><small>${que}</small></li>`;

/** Lo que pesa lo que lleva, y qué le hace. */
export function carga(j: Juego): { texto: string; que: 'bien' | 'frena' | 'lastima' } {
  const kg = pesoDe(j.inv), sobra = kg - P.libre; if (sobra <= 0) return { texto: `cómodo hasta ${P.libre}`, que: 'bien' };
  return kg > P.lastima ? { texto: 'te está lastimando', que: 'lastima' } : { texto: `vas ${Math.max(1, Math.round(100 * Math.min(1 - P.minimo, P.porKilo * sobra)))} % más lento`, que: 'frena' };
}
const falta = (x: number) => palabra(100 - x, [[15, 'nada'], [40, 'un poco'], [70, 'bastante'], [FIN, 'muchísima']]);
const abrigo = (j: Juego): [string, boolean] => { const c = j.cuerpo, frio = 100 - c.calor; return [c.acalorado > frio ? palabra(c.acalorado, [[3, 'bien'], [40, 'con calor'], [80, 'muy acalorado'], [FIN, 'golpe de calor']]) : palabra(frio, [[3, 'bien'], [40, 'con frío'], [75, 'muy frío'], [FIN, 'congelándose']]), Math.max(frio, c.acalorado) > 40]; };
/** Una tarjeta corta: qué es, cómo está y una barra fina. */
const chica = (icono: string, color: string, que: string, cuanto: string, va: number, mal = va < 25) => `<li class="${mal ? 'mal' : ''}" style="--va:${Math.max(0, Math.min(1, va / 100)).toFixed(3)};--de:var(--${color})">${ico(icono, 22)}<small>${que}</small><b>${cuanto}</b><i></i></li>`;
/** La hoja del personaje, en dos lados: a la izquierda, cómo está dicho corto; a la derecha, lo que carga y lo que hizo. La figura va en el medio. */
export function personaje(j: Juego): [string, string] {
  const c = j.cuerpo, p = j.persona, n = j.cuenta, dias = Math.floor(j.tick / TICKS_DIA), horas = Math.floor(((j.tick % TICKS_DIA) / TICKS_DIA) * 24), lleva = carga(j), junto = MATERIALES.reduce((s, m) => s + (n[m.clave] ?? 0), 0), vel = Math.round(100 * j.empuje()), [temp, mal] = abrigo(j), kg = pesoDe(j.inv);
  return [`<section class="tarjeta"><h4>Cómo está</h4><ul class="chicas">${chica('vida', 'grave', 'Vida', `${Math.ceil(c.salud)} %`, c.salud)}${chica('rayo', 'laton', 'Energía', `${Math.round(c.energia)} %`, c.energia)}${chica('hambre', 'ojo', 'Hambre', falta(c.comida), c.comida)}${chica('sed', 'agua', 'Sed', falta(c.agua), c.agua)}${chica('aire', 'agua', 'Resistencia', `${Math.round(c.aliento)} %`, c.aliento)}${chica('sol', mal ? 'grave' : 'bien', 'Temperatura', temp, Math.min(c.calor, 100 - c.acalorado), mal)}${chica('mochila', lleva.que === 'bien' ? 'bien' : 'grave', 'Carga', `${coma(kg)} kg`, (100 * kg) / P.lastima, lleva.que !== 'bien')}${chica('caminar', vel < 75 ? 'grave' : 'bien', 'Velocidad', `${vel} %`, vel, vel < 75)}</ul></section>`,
    `<section class="tarjeta">${balanza(j)}</section><section class="tarjeta"><h4>Lo que hizo</h4><ul class="losetas">${loseta('sol', 'Vivió', `${dias ? `${dias} d ` : ''}${horas} h`)}${loseta('caminar', 'Caminó', p.andado < 1000 ? `${Math.round(p.andado)} m` : `${coma(p.andado / 1000)} km`)}${loseta('arbol1', 'Árboles talados', `${n.arboles ?? 0}`)}${loseta('mano', 'Cosas juntadas', `${junto}`)}${loseta('hachaLisa', 'Fabricó', `${n.fabrica ?? 0}`)}${loseta('vivienda', 'Construyó', `${n.construye ?? 0}`)}</ul><p class="luego">Más adelante: ${datos.futuras.map((x) => x.nombre.toLowerCase()).join(', ')}.</p></section>`];
}
/** La hoja de la salud: los medidores con para dónde van, el descanso y la temperatura, y todo lo que le está haciendo efecto. */
export function salud(j: Juego): string {
  const c = j.cuerpo, p = j.persona, bronce = ZONAS.reduce((s, z, i) => s + z.parte * c.piel.bronce[i], 0) / ZONAS.reduce((s, z) => s + z.parte, 0), q = quemada(c.piel), barro = Math.max(...c.piel.barro), [temp, mal] = abrigo(j), bajoTecho = !!j.techo(p.este, p.sur);
  const descansa = j.dormido ? 'durmiendo' : p.sentado || j.echado ? 'descansando' : j.accion || j.pide.rumbo !== null ? 'activo' : 'quieto';
  return `<section class="tarjeta"><h4>Vitalidad</h4>${medida('vida', 'var(--grave2)', 'Vida', `${Math.ceil(c.salud)} %`, c.salud, rumbo(j, 'salud'))}${medida('rayo', 'var(--laton2)', 'Energía', `${Math.round(c.energia)} %`, c.energia, rumbo(j, 'energia'))}${medida('hambre', 'var(--ojo)', 'Hambre', falta(c.comida), c.comida, rumbo(j, 'comida'))}${medida('sed', 'var(--agua)', 'Sed', falta(c.agua), c.agua, rumbo(j, 'agua'))}${medida('aire', 'var(--agua)', 'Resistencia', `${Math.round(c.aliento)} %`, c.aliento, rumbo(j, 'aliento'))}<p class="luego">▲ sube y ▼ baja: es lo que pasó en el último rato.</p></section>
    <section class="tarjeta"><h4>Qué le está pasando</h4>${ahora(j)}</section>
    <section class="tarjeta"><h4>Descanso y temperatura</h4><dl>${dato('Cansancio', palabra(100 - c.energia, [[15, 'descansado'], [40, 'un poco'], [70, 'cansado'], [FIN, 'agotado']]), c.energia < 30)}${dato('Ahora', descansa)}${dato('Cuerpo', temp, mal)}${dato('Hace / siente', `${Math.round(temperaturaDe(j.tick))}° / ${Math.round(siente(c, j.tick, bajoTecho))}°`)}${dato('Aguanta', `de ${calendario.comodo}° a ${VIDA.calor.agobia}°`)}</dl>
      <h4>Piel y cuerpo</h4><dl>${dato('Mojado', palabra(c.mojado, [[0.02, 'seco'], [0.35, 'un poco'], [0.75, 'bastante'], [FIN, 'empapado']]))}${dato('Veneno', c.veneno < 1 ? 'nada' : `${Math.round(c.veneno)} %`, c.veneno >= 1 && 'veneno')}${dato('Bronceado', palabra(bronce, [[0.03, 'nada'], [0.25, 'un poco'], [0.6, 'bastante'], [FIN, 'mucho']]))}${dato('Quemadura del sol', palabra(q, [[0.01, 'nada'], [0.2, 'leve'], [0.5, 'fuerte'], [FIN, 'muy fuerte']]), q > 0.2)}${dato('Barro y polvo', palabra(Math.max(barro, c.piel.polvo), [[0.06, 'nada'], [0.35, 'un poco'], [0.7, 'bastante'], [FIN, 'mucho']]))}</dl></section>`;
}
/** Cada habilidad con lo que ya se hizo de ella. El nivel llega en otra etapa; mientras, la barra no está: solo lo que ya se cuenta. */
interface Habilidad { nombre: string; icono: string; detalle: string; hecho?: [string, string][]; falta?: string }
const hizo = (j: Juego, que: string): number => (que === 'junta' ? MATERIALES.reduce((s, m) => s + (j.cuenta[m.clave] ?? 0), 0) : que === 'andado' ? Math.round(j.persona.andado) : j.cuenta[que] ?? 0);
export const habilidades = (j: Juego): string => `<p class="arriba">Haciendo se aprende, y subir va a llevar mucho trabajo. Lo que hagas ya se anota; los niveles llegan más adelante.</p><div class="tarjetones">${(datos.habilidades as Habilidad[]).map((x) => `<div class="habil ${x.hecho ? '' : 'falta'}"><span class="medallon">${ico(x.icono, 26)}</span><div><b>${x.nombre}</b><small>${x.detalle}</small>${x.hecho ? x.hecho.map(([k, t]) => `<p>${t}<strong>${hizo(j, k)}</strong></p>`).join('') : `<p class="aun">${x.falta}</p>`}</div></div>`).join('')}</div>`;
