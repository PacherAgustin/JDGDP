// Repite los últimos minutos de una partida a partir del registro copiado del teléfono y dice si termina igual.
// Uso: npx tsx herramientas/repetir-registro.ts registro.txt
import { readFileSync } from 'node:fs';
import { type Foto, Juego } from '../src/sim/juego';
import { TICKS } from '../src/sim/reloj';
import { leerOrden, partida } from '../src/vista/registro';

const lineas = readFileSync(process.argv[2], 'utf8').split('\n'), desde = lineas.findIndex((l) => l.startsWith('para repetir')), final = lineas.find((l) => l.startsWith('partida: semilla'));
if (desde < 0 || !final) throw new Error('El registro no trae la partida');
const fotos: Foto[] = [], ordenes: { tick: number; texto: string }[] = [];
for (const l of lineas.slice(desde + 1)) { if (l.startsWith('{')) fotos.push(JSON.parse(l) as Foto); else if (/^\d+>/.test(l)) ordenes.push(...l.trim().split(' ').map((o) => { const [t, texto] = o.split('>'); return { tick: Number(t), texto }; })); else break; }
if (!fotos.length) { console.log('No hubo órdenes: no hay nada para repetir'); process.exit(); }
const hasta = Number(/tick (\d+)/.exec(final)![1]), j = Juego.deFoto(fotos[0]); let k = 0, quieto = { e: j.persona.este, s: j.persona.sur, tick: j.tick }, peor = 0;
while (j.tick < hasta) {
  while (k < ordenes.length && ordenes[k].tick === j.tick) j.ordenar(leerOrden(ordenes[k++].texto));
  j.avanzar(); const p = j.persona; if (!j.libre(p.este, p.sur)) console.log(`adentro de algo en el tick ${j.tick}`);
  if (j.pide.rumbo === null || Math.hypot(p.este - quieto.e, p.sur - quieto.s) > 0.4) quieto = { e: p.este, s: p.sur, tick: j.tick }; peor = Math.max(peor, j.tick - quieto.tick);
}
const ahora = partida(j.foto()); console.log(`${ordenes.length} órdenes, ${((hasta - fotos[0].tick) / TICKS / 60).toFixed(1)} minutos`); console.log(ahora === final ? 'igual   ' : 'DISTINTO', ahora); if (ahora !== final) console.log('en el teléfono', final);
console.log(`lo más que quiso avanzar sin poder: ${(peor / TICKS).toFixed(1)} s`);
