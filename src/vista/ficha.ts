import calendario from '../datos/calendario.json';
import datos from '../datos/ficha.json';
import { MATERIALES, VIDA } from '../sim/cosas';
import { nausea, siente } from '../sim/cuerpo';
import { temperaturaDe } from '../sim/frio';
import { pesoDe } from '../sim/inventario';
import type { Juego } from '../sim/juego';
import { quemada, ZONAS } from '../sim/piel';
import { TICKS_DIA } from '../sim/reloj';
import { ico } from './iconos';

/** Las hojas del personaje: cómo está, sus heridas y lo que sabe hacer. Solo arman lo que se ve; lo que todavía no existe sale apagado, de `ficha.json`. */
const P = VIDA.peso, coma = (n: number, d = 1) => n.toFixed(d).replace('.', ',');
/** La palabra que le toca a un valor: la primera cuyo tope no pasa. */
const palabra = (x: number, l: [number, string][]) => l.find(([tope]) => x <= tope)![1], FIN = 1e9;
const dato = (que: string, cuanto: string, mal = false) => `<dt>${que}</dt><dd${mal ? ' class="mal"' : ''}>${cuanto}</dd>`;
const medida = (icono: string, color: string, que: string, cuanto: string, va: number) => `<div class="medida ${va < 25 ? 'poco' : ''}" style="--va:${(va / 100).toFixed(3)};--de:${color}">${ico(icono, 17)}<span>${que}</span><b>${cuanto}</b><i></i></div>`;
const futuro = (x: { nombre: string; detalle?: string }) => `<div class="futuro"><b>${x.nombre}</b></div>`;
const cuanto = (n: number, s: string, p = `${s}s`) => `${n} ${n === 1 ? s : p}`;

/** Lo que pesa lo que lleva, y qué le hace. */
export function carga(j: Juego): { texto: string; que: 'bien' | 'frena' | 'lastima' } {
  const kg = pesoDe(j.inv), sobra = kg - P.libre; if (sobra <= 0) return { texto: `cómodo hasta ${P.libre}`, que: 'bien' };
  return kg > P.lastima ? { texto: 'te está lastimando', que: 'lastima' } : { texto: `vas ${Math.max(1, Math.round(100 * Math.min(1 - P.minimo, P.porKilo * sobra)))} % más lento`, que: 'frena' };
}
export function personaje(j: Juego): string {
  const c = j.cuerpo, p = j.persona, n = j.cuenta, dias = Math.floor(j.tick / TICKS_DIA), horas = Math.floor(((j.tick % TICKS_DIA) / TICKS_DIA) * 24), frio = 100 - c.calor, calor = c.acalorado > frio, bronce = ZONAS.reduce((s, z, i) => s + z.parte * c.piel.bronce[i], 0) / ZONAS.reduce((s, z) => s + z.parte, 0), q = quemada(c.piel), barro = Math.max(...c.piel.barro), lleva = carga(j), junto = MATERIALES.reduce((s, m) => s + (n[m.clave] ?? 0), 0); 
  const falta = (x: number) => palabra(100 - x, [[15, 'nada'], [40, 'un poco'], [70, 'bastante'], [FIN, 'muchísima']]), bajoTecho = !!j.techo(p.este, p.sur);
  return `<section><h4>Cómo está</h4>${medida('vida', '#c4402f', 'Vida', `${Math.ceil(c.salud)} %`, c.salud)}${medida('rayo', '#7d5fc0', 'Energía', `${Math.round(c.energia)} %`, c.energia)}${medida('hambre', '#cf7f1c', 'Hambre', falta(c.comida), c.comida)}${medida('sed', '#2d7fc9', 'Sed', falta(c.agua), c.agua)}${medida('aire', '#5b8f8a', 'Aire', `${Math.round(c.aliento)} %`, c.aliento)}
      <h4>Al andar</h4><dl>${dato('Carga', `${coma(pesoDe(j.inv))} kg`, lleva.que !== 'bien')}${dato('', `<small>${lleva.texto}</small>`)}${dato('Velocidad', `${Math.round(100 * j.empuje())} %`, j.empuje() < 0.75)}</dl></section>
    <section><h4>Frío y calor</h4><dl>${dato('Cuerpo', calor ? palabra(c.acalorado, [[3, 'bien'], [40, 'con calor'], [80, 'muy acalorado'], [FIN, 'golpe de calor']]) : palabra(frio, [[3, 'bien'], [40, 'con frío'], [75, 'muy frío'], [FIN, 'congelándose']]), Math.max(frio, c.acalorado) > 40)}${dato('Hace', `${Math.round(temperaturaDe(j.tick))}°`)}${dato('Siente', `${Math.round(siente(c, j.tick, bajoTecho))}°`)}${dato('Aguanta el frío', `hasta ${calendario.comodo}°`)}${dato('Aguanta el calor', `hasta ${VIDA.calor.agobia}°`)}</dl>
      <h4>Cuerpo</h4><dl>${dato('Mojado', palabra(c.mojado, [[0.02, 'seco'], [0.35, 'un poco'], [0.75, 'bastante'], [FIN, 'empapado']]))}${dato('Veneno', c.veneno < 1 ? 'nada' : `${Math.round(c.veneno)} %`, nausea(c) > 0)}${dato('Bronceado', palabra(bronce, [[0.03, 'nada'], [0.25, 'un poco'], [0.6, 'bastante'], [FIN, 'mucho']]))}${dato('Quemadura del sol', palabra(q, [[0.01, 'nada'], [0.2, 'leve'], [0.5, 'fuerte'], [FIN, 'muy fuerte']]), q > 0.2)}${dato('Barro y polvo', palabra(Math.max(barro, c.piel.polvo), [[0.06, 'nada'], [0.35, 'un poco'], [0.7, 'bastante'], [FIN, 'mucho']]))}</dl></section>
    <section><h4>Lo que hizo</h4><dl>${dato('Vivió', `${dias ? `${cuanto(dias, 'día')} y ` : ''}${horas} h`)}${dato('Caminó', p.andado < 1000 ? `${Math.round(p.andado)} m` : `${coma(p.andado / 1000)} km`)}${dato('Árboles talados', `${n.arboles ?? 0}`)}${dato('Cosas juntadas', `${junto}`)}${dato('Cosas fabricadas', `${n.fabrica ?? 0}`)}${dato('Construcciones', `${n.construye ?? 0}`)}</dl>
      <h4>Más adelante</h4>${datos.futuras.map(futuro).join('')}</section>`;
}
export const heridas = (): string => `<p>Más adelante, cada parte del cuerpo va a poder lastimarse por separado, y acá vas a ver y curar las heridas.</p><div class="tarjetones">${datos.heridas.map((x) => `<div class="futuro">${ico(x.icono, 26)}<b>${x.nombre}</b></div>`).join('')}</div>`;
export const habilidades = (): string => `<p>Más adelante, haciendo se aprende: cuanto más hagas algo, mejor te va a salir.</p><div class="tarjetones">${datos.habilidades.map((x) => `<div class="futuro alto">${ico(x.icono, 30)}<span><b>${x.nombre}</b><small>${x.detalle}</small></span></div>`).join('')}</div>`;
