import datos from '../datos/taller.json';
import { type Cantidades, construccion, CONSTRUCCIONES, cosaPedida, costoDe, esBolsa, material, RECETAS, tipoBolsa } from '../sim/cosas';
import { casillas, copiar, cuantos, gastar } from '../sim/inventario';
import type { Juego } from '../sim/juego';
import { ico } from './iconos';

/**
 * La hoja de hacer cosas: a la izquierda los grupos, en el medio todo lo que se puede hacer, siempre en el mismo lugar, y a la derecha lo elegido: para qué sirve, qué lleva, qué falta y dónde se consigue.
 * Lo que se anota queda a la vista mientras se juega, con lo que falta juntar. Solo lee la partida y arma lo que se ve; agregar algo es agregar una receta o una construcción en los datos.
 */
interface Hacible { hacer: 'receta' | 'obra'; clave: string; nombre: string; icono: string; detalle: string; clase: string; sirve: [string, string][]; costo: Cantidades; segundos: number }
const TODO: Hacible[] = [...RECETAS.map((r) => ({ ...r, hacer: 'receta' as const })), ...CONSTRUCCIONES.map((c) => ({ ...c, hacer: 'obra' as const, costo: costoDe(c), segundos: c.etapas.reduce((s, e) => s + e.piezas * e.segundos, 0) }))];
const LUGAR = 'survival-anotado', cual = (clave: string | null) => TODO.find((x) => x.clave === clave);

export class Taller {
  private clase = 'todo'; private elegido = TODO[0].clave; /** Lo que se quiere tener a la vista. */ anotado: string | null = null;
  constructor() { try { this.anotado = cual(localStorage.getItem(LUGAR))?.clave ?? null; } catch { /* sin permiso */ } }
  anotar(clave: string | null) { this.anotado = clave; try { if (clave) localStorage.setItem(LUGAR, clave); else localStorage.removeItem(LUGAR); } catch { /* sin permiso */ } }
  elegir(clave: string) { const x = cual(clave); if (!x) return; this.elegido = clave; if (this.clase !== 'todo' && this.clase !== 'ahora' && x.clase !== this.clase) this.clase = 'todo'; }
  verClase(clave: string) { this.clase = clave; }
  private de(j: Juego, clase: string) { return TODO.filter((x) => clase === 'todo' || (clase === 'ahora' ? this.alcanza(j, x) : x.clase === clase)); }
  /** Lo que todavía falta, y cuánto. */
  private falta(j: Juego, x: Hacible): [string, number][] { return Object.entries(x.costo).map(([q, n]): [string, number] => [q, n - j.tiene(q)]).filter(([, n]) => n > 0); }
  private alcanza(j: Juego, x: Hacible) { return j.alcanza(x.costo); }
  /** Lo que ya tiene de lo mismo. */
  private ya(j: Juego, x: Hacible): string { if (x.hacer === 'obra') return ''; const q = Object.keys((RECETAS.find((r) => r.clave === x.clave)!).da)[0], puesta = j.inv.puestas.some((b) => b.clave === q), n = cuantos(j.inv, q); return puesta ? 'Ya llevás una puesta' : n ? `Ya tenés ${n === 1 ? 'una' : n}` : ''; }

  html(j: Juego): string {
    const l = this.de(j, this.clase); if (l.length && !l.some((q) => q.clave === this.elegido)) this.elegido = l[0].clave;
    const x = cual(this.elegido)!, cerca = j.obras.filter((o) => j.cerca(o)).slice(0, 2);
    return `<div class="clases">${datos.clases.map((c) => `<button data-clase="${c.clave}" class="${c.clave === this.clase ? 'si' : ''}">${ico(c.icono, 26)}<small>${c.nombre}</small>${((n) => (n && c.clave !== 'todo' ? `<i>${n}</i>` : ''))(this.de(j, c.clave).filter((q) => this.alcanza(j, q)).length)}</button>`).join('')}</div>
      <div class="hacibles"><div class="cartas">${l.map((c) => this.carta(j, c)).join('') || '<p class="nada">Con lo que tenés no alcanza para nada todavía. En «Todo» está lo que lleva cada cosa y dónde se consigue.</p>'}</div>
      <div class="extra"><button data-hacer="dormir" data-que="">${ico('descanso', 20)}Dormir en el suelo</button>${cerca.map((o) => `<button data-hacer="desarmar" data-que="${o.id}">${ico('derribar', 20)}Desarmar: ${construccion(o.clave).nombre.toLowerCase()}</button>`).join('')}</div></div>
      <div class="hoja-de">${this.detalle(j, x)}</div>`;
  }
  private carta(j: Juego, x: Hacible): string {
    const f = this.falta(j, x), listo = this.alcanza(j, x), tiene = !listo && Object.keys(x.costo).some((q) => j.tiene(q) > 0), algo = tiene && x.hacer === 'obra';
    return `<button data-elige="${x.clave}" class="carta ${x.clave === this.elegido ? 'si' : ''} ${listo ? 'listo' : tiene ? 'algo' : ''}"><span class="cuadro-de">${ico(x.icono, 38)}</span><span><b>${x.nombre}</b><em>${listo ? `${ico('bien', 14)}Listo para hacer` : `${algo ? 'Podés empezar. ' : ''}Falta ${f.map(([q, n]) => `<i>${n}${ico(cosaPedida(q).icono, 17)}</i>`).join('')}`}</em></span>${this.anotado === x.clave ? `<u>${ico('chinche', 15)}</u>` : ''}</button>`;
  }
  /** Cuánto lugar ocupa en la mochila lo que sale, cuánto pesa y dónde queda. */
  private ocupa(j: Juego, x: Hacible): string {
    if (x.hacer === 'obra') return ''; const q = Object.keys(RECETAS.find((r) => r.clave === x.clave)!.da)[0], c = casillas(q), m = copiar(j.inv), pago = gastar(m, x.costo), libre = pago ? m.barra.includes(null) : j.inv.barra.includes(null);
    return `<li><span class="mini forma" style="--w:${c.ancho};--h:${c.alto}"></span><span>Ocupa ${c.ancho} × ${c.alto} casillas y pesa ${String(Math.round(material(q).peso * 10) / 10).replace('.', ',')} kg</span></li>${libre ? '' : `<li class="ojo">${ico('mano', 18)}<span>Tenés las manos llenas: va a quedar en el suelo</span></li>`}`;
  }
  private detalle(j: Juego, x: Hacible): string {
    const listo = this.alcanza(j, x), algo = Object.keys(x.costo).some((q) => j.tiene(q) > 0), ocupado = !!j.accion && j.accion.que !== 'golpe', puede = !ocupado && (x.hacer === 'receta' ? listo : algo), ya = this.ya(j, x), s = Math.round(x.segundos), si = this.anotado === x.clave, b = x.hacer === 'receta' && esBolsa(x.clave) ? tipoBolsa(x.clave).partes : null;
    return `<header><span class="medallon">${ico(x.icono, 44)}</span><div><h4>${x.nombre}</h4><p>${x.detalle}</p>${ya ? `<p class="ya">${ya}</p>` : ''}</div>${b ? `<span class="mini" style="--w:${b[0].ancho};--h:${b[0].alto}" aria-label="${b[0].ancho} por ${b[0].alto} casillas"></span>` : ''}</header>
      <ul class="sirve">${x.sirve.map(([i, t]) => `<li>${ico(i, 18)}<span>${t}</span></li>`).join('')}${this.ocupa(j, x)}</ul>
      <h5>Qué lleva</h5><ul class="lleva">${Object.entries(x.costo).map(([q, n]) => { const m = cosaPedida(q), t = j.tiene(q), al = t - cuantos(j.inv, q), bien = t >= n, nota = bien ? (al > 0 ? `${Math.min(al, n)} de lo guardado acá al lado` : '') : m.donde ?? ''; return `<li class="${bien ? 'hay' : ''}">${ico(m.icono, 26)}<div><b>${m.nombre}</b>${nota ? `<small>${nota}</small>` : ''}</div><strong>${Math.min(t, 99)}<i>/${n}</i></strong></li>`; }).join('')}</ul>
      <footer><button data-hacer="${x.hacer}" data-que="${x.clave}" class="principal" ${puede ? '' : 'disabled'}>${ocupado ? 'Está ocupado' : puede ? (x.hacer === 'obra' ? 'Elegir lugar' : 'Hacer') : 'Faltan cosas'}<small>${s} segundos</small></button><button data-anota="${x.clave}" class="${si ? 'si' : ''}">${ico('chinche', 20)}${si ? 'Anotado' : 'Anotar'}</button></footer>`;
  }
  /** Lo anotado, para tener a la vista mientras se junta. */
  chip(j: Juego): string { const x = cual(this.anotado); if (!x) return ''; const listo = this.alcanza(j, x); return `${ico(x.icono, 26)}<span>${listo ? '<b>¡Ya está todo!</b>' : Object.entries(x.costo).map(([q, n]) => { const t = j.tiene(q); return `<i class="${t >= n ? 'hay' : ''}">${ico(cosaPedida(q).icono, 18)}${Math.min(t, n)}/${n}</i>`; }).join('')}</span>`; }
  listo(j: Juego): boolean { const x = cual(this.anotado); return !!x && this.alcanza(j, x); }
}
