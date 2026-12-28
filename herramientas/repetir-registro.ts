// Repite una partida a partir del registro copiado del teléfono y dice si termina igual.
// Uso: npx tsx herramientas/repetir-registro.ts registro.txt
import { readFileSync } from 'node:fs';
import { Aldea, TICKS } from '../src/sim/aldea';
import { leerOrden, partida } from '../src/vista/registro';

const texto = readFileSync(process.argv[2], 'utf8'), inicio = /semilla (\d+), tick (\d+)/.exec(texto);
if (!inicio) throw new Error('El registro no trae la línea "partida: semilla …"');
const comienzo = /, inicio (\w+)/.exec(texto)?.[1] ?? null;
const [semilla, final] = [Number(inicio[1]), Number(inicio[2])];
const lista = /órdenes \(tick>orden\): (.*)/.exec(texto)?.[1] ?? '-';
const ordenes = lista === '-' ? [] : lista.trim().split(' ').map((o) => { const [tick, orden] = o.split('>'); return { tick: Number(tick), orden: leerOrden(orden) }; });
/** Momentos en que hubo algo para decidir, para medir el ritmo. */
const decisiones = [0]; let problemas = new Set<string>(), avisos = 0;

const a = new Aldea(semilla, undefined, comienzo), raros = new Set<string>(), espera: Record<string, number> = {};
while (a.tick < final) {
  for (const o of ordenes) if (o.tick === a.tick) a.ordenar(o.orden);
  a.avanzar();
  if (a.tick % TICKS === 0) {
    const ahora = new Set(a.problemas().filter((p) => (p.clave !== 'hambre' && p.clave !== 'frio') || p.grave).map((p) => `${p.clave}${p.edificio ?? ''}${p.aldeano ?? ''}`)), numero = a.avisos[a.avisos.length - 1]?.numero ?? 0;
    if (a.todosDuermen()) decisiones.push(a.tick); // la noche pasa sola: no cuenta como espera
    else if (numero !== avisos || [...ahora].some((k) => !problemas.has(k)) || ordenes.some((o) => o.tick > a.tick - TICKS && o.tick <= a.tick)) decisiones.push(a.tick);
    problemas = ahora; avisos = numero;
  }
  for (const g of a.gente) {
    if (!a.libre(a.celdaDe(g))) raros.add(`${g.nombre} en un lugar bloqueado, tick ${a.tick}`);
    if (g.accion.tipo === 'esperar') { const k = `${g.nombre}: ${a.describir(g)}`; espera[k] = (espera[k] ?? 0) + 1; }
  }
}
console.log(`${ordenes.length} órdenes, ${final} ticks`);
for (const linea of partida(a)) console.log(texto.includes(linea.trim()) ? 'igual   ' : 'DISTINTO', linea);
for (const [k, n] of Object.entries(espera)) console.log(`esperó ${n / 10} s — ${k}`);
console.log(raros.size ? [...raros].slice(0, 10).join('\n') : 'nadie quedó en un lugar bloqueado');
const esperas = decisiones.slice(1).map((t, i) => [t - decisiones[i], decisiones[i]]).sort((x, y) => y[0] - x[0]).slice(0, 3);
console.log(`ritmo a x1: las esperas más largas sin nada para decidir fueron de ${esperas.map(([n, t]) => `${(n / TICKS / 60).toFixed(1)} min (tick ${t})`).join(', ')}`);
