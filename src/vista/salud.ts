import datos from '../datos/ficha.json';
import { VIDA } from '../sim/cosas';
import type { Herida } from '../sim/cuerpo';
import { pesoDe } from '../sim/inventario';
import type { Juego } from '../sim/juego';
import { ZONAS } from '../sim/piel';
import { type Cara, PARTES } from './heridas';
import { ico } from './iconos';
import type { Lugares } from './retrato';

/**
 * La hoja de las heridas: el cuerpo del personaje de los dos lados, con sus heridas dibujadas en la piel (`retrato.ts` y `heridas.ts`); al lado, la vida y la lista de qué tiene y dónde. A la derecha, siempre a la vista, qué le hace lo elegido y cómo se cura; si no se eligió nada, lo primero de la lista.
 * Lo que es de todo el cuerpo, como el veneno o la sed, sale solo en la lista. Las heridas llegan con la S6, en `cuerpo.heridas`; hasta entonces, lo que se ve en el cuerpo son las quemaduras del sol.
 */
type Clave = keyof typeof datos.males;
/** Algo que tiene: en todo el cuerpo, en una zona de la piel, o una herida en una parte. */
export interface Mal { id: string; que: Clave; texto: string; donde?: string; zona?: number; herida?: number; /** Qué tan serio es: 1 leve, 2 fuerte, 3 grave. */ nivel: 1 | 2 | 3; /** Ya se está curando. */ sana?: boolean }
const nivel = (x: number) => (x < 40 ? 1 : x < 70 ? 2 : 3), cuanto = (x: number) => (x < 40 ? 'un poco' : x < 70 ? 'bastante' : 'grave');
const donde = (h: Herida) => PARTES.find((p) => p.id === h.parte)?.nombre[h.cara] ?? '';

/** Todo lo que tiene: primero lo de todo el cuerpo, después las heridas y al final la piel. */
export function males(j: Juego): Mal[] {
  const c = j.cuerpo, l: Mal[] = [], suma = (que: Clave, x: number, desde: number) => { if (x >= desde) l.push({ id: que, que, nivel: nivel(x), texto: `${datos.males[que].nombre}: ${cuanto(x)}` }); };
  suma('veneno', c.veneno, 1); suma('frio', 100 - c.calor, 25); suma('calor', c.acalorado, 25); suma('hambre', 100 - c.comida, 60); suma('sed', 100 - c.agua, 60); suma('cansancio', 100 - c.energia, 60); if (pesoDe(j.inv) > VIDA.peso.lastima) l.push({ id: 'peso', que: 'peso', nivel: 3, texto: datos.males.peso.nombre });
  c.heridas?.forEach((h, i) => l.push({ id: `herida-${i}`, que: h.que, herida: i, nivel: nivel(h.fuerza * 80), donde: donde(h), texto: `${datos.males[h.que].nombre}${h.fuerza > 0.75 ? '' : h.fuerza > 0.4 ? ' leve' : ' casi curado'}` }));
  ZONAS.forEach((z, i) => { const r = c.piel.rojo[i], m = { id: `piel-${i}`, que: 'quemadura' as const, zona: i, donde: datos.zonas[z.clave as keyof typeof datos.zonas] }; if (r > 0.03) l.push({ ...m, nivel: r < 0.3 ? 1 : r < 0.6 ? 2 : 3, texto: `Quemadura del sol ${r < 0.3 ? 'leve' : r < 0.6 ? 'fuerte' : 'muy fuerte'}` }); else if (c.piel.pela[i] > 0.1) l.push({ ...m, nivel: 1, texto: 'Se está pelando', sana: true }); });
  return l;
}
/** Qué se tocó en la figura: la parte más cercana, y si está lastimada, su herida. Lo lastimado se elige desde más lejos: en el teléfono, las manos y los pies quedan chicos. */
export function parteTocada(j: Juego, cara: Cara, x: number, y: number, lugares: Lugares, ancho: number): string | null {
  const c = j.cuerpo, l = males(j), suya = (id: string) => l.find((m) => m.herida !== undefined && c.heridas![m.herida].parte === id && c.heridas![m.herida].cara === cara); let mejor = '', cerca = 1e9;
  for (const p of PARTES) { const q = lugares[p.id]; if (!q) return null; const d = Math.hypot((x - q[0]) * ancho, y - q[1]) - (suya(p.id) ? 3 : 0); if (d < cerca) { cerca = d; mejor = p.id; } } if (cerca > 12) return null;
  const p = PARTES.find((q) => q.id === mejor)!; return (suya(mejor) ?? l.find((m) => m.zona !== undefined && ZONAS[m.zona].clave === p.piel[cara]))?.id ?? `parte-${cara}-${mejor}`;
}
export function vital(j: Juego): string { const s = Math.ceil(j.cuerpo.salud); return `<i class="${s < 25 ? 'poco' : ''}" style="--va:${s / 100}"></i><span>${ico('vida', 24)}</span><b>${s} %</b>`; }
export function lista(j: Juego, elegido: string | null): string {
  const s = j.cuerpo.salud, l = males(j), partes = l.filter((m) => m.donde), [, cara, id] = elegido?.startsWith('parte-') ? elegido.split('-') : [], sana = id ? PARTES.find((p) => p.id === id)!.nombre[cara as Cara] : '';
  const fila = (m: Mal) => `<button data-mal="${m.id}" class="${m.id === elegido ? 'si' : ''} de-${m.que} n${m.nivel}">${ico(datos.males[m.que].icono, 26)}<div>${m.donde ? `<b>${m.donde}</b>` : ''}<span class="${m.sana ? 'sana' : 'mal'}">${m.texto}</span></div></button>`;
  return `<h4>Estado general</h4><p class="${s > 99 ? 'sana' : s < 45 ? 'mal' : ''}">${s > 99 ? 'Sin daño' : s >= 75 ? 'Daño leve' : s >= 45 ? 'Daño moderado' : s >= 20 ? 'Daño grave' : 'Al borde de la muerte'}</p>${l.filter((m) => !m.donde).map(fila).join('')}
    <h4>Heridas</h4>${sana ? `<button data-mal="${elegido}" class="si">${ico('bien', 26)}<div><b>${sana}</b><span class="sana">Sin heridas</span></div></button>` : ''}${partes.map(fila).join('') || (sana ? '' : '<p class="sana">Ninguna</p>')}`;
}
/** Lo elegido, entero: dónde está, qué tan serio es, qué le hace y cómo se cura. Sin nada elegido, lo primero de la lista. */
export function tratar(j: Juego, elegido: string | null): string {
  const l = males(j), m = elegido ? l.find((x) => x.id === elegido) : [...l].sort((a, b) => b.nivel - a.nivel)[0], fila = ([icono, t]: string[]) => `<li>${ico(icono, 22)}<span>${t}</span></li>`;
  if (!m) return `<header class="bien"><span class="medallon">${ico('bien', 28)}</span><div><h4>${elegido ? 'Esta parte está sana' : 'Está sano'}</h4><small>Tocá una parte del cuerpo para mirarla de cerca</small></div></header><p class="luego">Los cortes, los golpes y las vendas llegan más adelante.</p>`;
  const d = datos.males[m.que]; return `<header class="de-${m.que}"><span class="medallon">${ico(d.icono, 30)}</span><div><h4>${d.nombre}</h4>${m.donde ? `<small>${m.donde}</small>` : ''}<span class="nivel n${m.nivel}" aria-label="${['Leve', 'Fuerte', 'Grave'][m.nivel - 1]}"><i></i><i></i><i></i>${m.sana ? 'Se está curando' : ['Leve', 'Fuerte', 'Grave'][m.nivel - 1]}</span></div></header><h5>Qué te hace</h5><ul>${d.hace.map(fila).join('')}</ul><h5>Cómo se cura</h5><ul class="cura">${d.cura.map(fila).join('')}</ul>`;
}
