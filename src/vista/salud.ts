import datos from '../datos/ficha.json';
import { VIDA } from '../sim/cosas';
import { pesoDe } from '../sim/inventario';
import type { Juego } from '../sim/juego';
import { ZONAS } from '../sim/piel';
import { ico } from './iconos';

/**
 * La hoja de las heridas: el cuerpo del personaje de los dos lados, con lo que tiene marcado encima; al lado, la vida y la lista de qué tiene y dónde. Al elegir algo se abre un menú a su costado, y de cada renglón, otro.
 * Muestra lo que ya existe en el juego. Las heridas de la S6 entran por acá: una parte más en `partes`, un mal más en `males`, y en el menú, lo que se pueda hacer.
 */
type Clave = keyof typeof datos.males; export type Rama = 'cura' | 'hace';
/** Algo que tiene: en todo el cuerpo, o en una de sus partes. */
interface Mal { id: string; que: Clave; texto: string; parte?: number; /** Ya se está curando. */ sana?: boolean }
const N = datos.partes, cuanto = (x: number) => (x < 40 ? 'un poco' : x < 70 ? 'bastante' : 'grave');
/** Lo que se ve de cada parte de la piel, en el orden de las partes de la hoja. */
const zona = N.map((p) => ZONAS.findIndex((z) => z.clave === p.zona));

/** Todo lo que tiene, primero lo de todo el cuerpo y después parte por parte. */
export function males(j: Juego): Mal[] {
  const c = j.cuerpo, l: Mal[] = [], suma = (que: Clave, x: number, desde: number) => { if (x >= desde) l.push({ id: que, que, texto: `${datos.males[que].nombre}: ${cuanto(x)}` }); };
  suma('veneno', c.veneno, 1); suma('frio', 100 - c.calor, 25); suma('calor', c.acalorado, 25); suma('hambre', 100 - c.comida, 60); suma('sed', 100 - c.agua, 60); suma('cansancio', 100 - c.energia, 60); if (pesoDe(j.inv) > VIDA.peso.lastima) l.push({ id: 'peso', que: 'peso', texto: datos.males.peso.nombre });
  zona.forEach((z, i) => { const r = c.piel.rojo[z]; if (r > 0.03) l.push({ id: `quemadura-${i}`, que: 'quemadura', parte: i, texto: `Quemadura del sol ${r < 0.3 ? 'leve' : r < 0.6 ? 'fuerte' : 'muy fuerte'}` }); else if (c.piel.pela[z] > 0.1) l.push({ id: `quemadura-${i}`, que: 'quemadura', parte: i, texto: 'Se está pelando', sana: true }); });
  return l;
}
/** Qué parte está más cerca de donde se tocó, en centésimos de la figura. Lo que está lastimado se elige desde más lejos: en el teléfono, las manos y los pies quedan chicos. */
export function parteTocada(j: Juego, lado: 'frente' | 'espalda', x: number, y: number): string {
  const mal = males(j).filter((m) => m.parte !== undefined); let mejor = 0, cerca = 1e9; N.forEach((p, i) => { for (const [a, b] of p[lado]) { const d = Math.hypot((x - a) * 0.4, y - b) - (mal.some((m) => m.parte === i) ? 8 : 0); if (d < cerca) { cerca = d; mejor = i; } } });
  return mal.find((m) => m.parte === mejor)?.id ?? `parte-${mejor}`;
}
/** Las marcas sobre la figura. */
export function marcas(j: Juego, lado: 'frente' | 'espalda', elegido: string | null): string {
  const l = males(j), sana = elegido?.startsWith('parte-') ? Number(elegido.slice(6)) : -1; return N.map((p, i) => { const m = l.find((x) => x.parte === i); return m || i === sana ? p[lado].map(([x, y]) => `<i class="${m && !m.sana ? 'mal' : 'sana'} ${i === sana || m?.id === elegido ? 'si' : ''}" style="left:${x}%;top:${y}%"></i>`).join('') : ''; }).join('');
}
export function vital(j: Juego): string { const s = Math.ceil(j.cuerpo.salud); return `<i class="${s < 25 ? 'poco' : ''}" style="--va:${s / 100}"></i><span>${ico('vida', 24)}</span><b>${s} %</b>`; }
export function lista(j: Juego, elegido: string | null): string {
  const s = j.cuerpo.salud, l = males(j), todo = l.filter((m) => m.parte === undefined), partes = l.filter((m) => m.parte !== undefined), sana = elegido?.startsWith('parte-') ? N[Number(elegido.slice(6))] : null;
  const fila = (m: Mal) => `<button data-mal="${m.id}" class="${m.id === elegido ? 'si' : ''}">${m.parte === undefined ? '' : `<b>${N[m.parte].nombre}</b>`}<span class="${m.sana ? 'sana' : 'mal'}">${m.texto}</span></button>`;
  return `<h4>Estado general</h4><p class="${s > 99 ? 'sana' : s < 45 ? 'mal' : ''}">${s > 99 ? 'Sin daño' : s >= 75 ? 'Daño leve' : s >= 45 ? 'Daño moderado' : s >= 20 ? 'Daño grave' : 'Al borde de la muerte'}</p>${todo.map(fila).join('')}
    <h4>Heridas</h4>${sana ? `<button data-mal="${elegido}" class="si"><b>${sana.nombre}</b><span class="sana">Sin heridas</span></button>` : ''}${partes.map(fila).join('') || (sana ? '' : '<p class="sana">Ninguna</p>')}${elegido ? '' : `<p class="ayuda">Tocá ${l.length ? 'algo de la lista o ' : ''}una parte del cuerpo para ver más.<br>Los cortes, los golpes y las vendas llegan más adelante.</p>`}`;
}
/** El menú de lo elegido: los renglones y, al costado, lo del que está abierto. */
export function tratar(j: Juego, elegido: string | null, rama: Rama | null): string {
  const m = males(j).find((x) => x.id === elegido); if (!m) return ''; const d = datos.males[m.que], ramas: [Rama, string][] = [['cura', 'Cómo se cura'], ['hace', 'Qué te hace']];
  return `<div class="menu">${ramas.map(([k, t]) => `<button data-rama="${k}" class="${rama === k ? 'si' : ''}"><span>${t}</span><em>›</em></button>`).join('')}</div>${rama ? `<div class="menu otro ${rama}">${d[rama].map(([icono, t]) => `<p>${ico(icono, 22)}<span>${t}</span></p>`).join('')}</div>` : ''}`;
}
