import { crearPartida, fecha, frioDe } from '../src/sim/estado';
import { ESTRATEGIAS, jugarTurno } from './bots';
const s = ESTRATEGIAS[Number(process.argv[3] ?? 0)];
const e = crearPartida(Number(process.argv[2] ?? 101));
const hasta = Number(process.argv[4] ?? 10);
while (!e.fin && e.registro.length < hasta) {
  const t = e.turno; const f = fecha(t); const m = JSON.stringify(e.materiales); const fr = frioDe(t, e.climaActual);
  jugarTurno(e, s, () => 0.5);
  console.log(`\n== T${t} ${f.nombre}${f.parte + 1} frio ${fr} ${m}\n   ${e.registro.at(-1)!.ordenes.join(' ')}`);
  for (const i of e.informe) console.log('  ', i.tono, i.texto);
}
