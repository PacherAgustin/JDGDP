// Repite una partida a partir del registro copiado del teléfono y dice si termina igual.
// Uso: npx tsx herramientas/repetir-registro.ts registro.txt
import { readFileSync } from 'node:fs';
import { Aldea, type Orden } from '../src/sim/aldea';
import { partida } from '../src/vista/registro';

const texto = readFileSync(process.argv[2], 'utf8'), inicio = /semilla (\d+), tick (\d+)/.exec(texto);
if (!inicio) throw new Error('El registro no trae la línea "partida: semilla …"');
const [semilla, final] = [Number(inicio[1]), Number(inicio[2])];
const ordenes = [...texto.matchAll(/(\d+)>(\d+):(?:obra (\w+)|(\w+)(?:#(\d+))?)/g)].map(([, tick, id, obra, trabajo, fuente]): { tick: number; orden: Orden } => ({
  tick: Number(tick),
  orden: obra ? { tipo: 'obra', clave: obra, aldeano: Number(id) } : { tipo: 'trabajo', aldeano: Number(id), trabajo: trabajo === 'libre' ? null : trabajo, ...(fuente ? { fuente: Number(fuente) } : {}) },
}));

const a = new Aldea(semilla), raros = new Set<string>(), espera: Record<string, number> = {};
while (a.tick < final) {
  for (const o of ordenes) if (o.tick === a.tick) a.ordenar(o.orden);
  a.avanzar();
  for (const g of a.gente) {
    if (!a.libre(a.celdaDe(g))) raros.add(`${g.nombre} en un lugar bloqueado, tick ${a.tick}`);
    if (g.accion.tipo === 'esperar') { const k = `${g.nombre}: ${a.describir(g)}`; espera[k] = (espera[k] ?? 0) + 1; }
  }
}
console.log(`${ordenes.length} órdenes, ${final} ticks`);
for (const linea of partida(a)) console.log(texto.includes(linea.trim()) ? 'igual   ' : 'DISTINTO', linea);
for (const [k, n] of Object.entries(espera)) console.log(`esperó ${n / 10} s — ${k}`);
console.log(raros.size ? [...raros].slice(0, 10).join('\n') : 'nadie quedó en un lugar bloqueado');
