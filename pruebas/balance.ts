import { ESTRATEGIAS, jugar } from './bots';
// Uso: balance.ts [partidas] [estrategia]. Con número de estrategia corre solo esa, para repartir el trabajo.
const N = Number(process.argv[2] ?? 200);
const una = process.argv[3];
if (!una) console.log(`${N} partidas por estrategia, 5 años\n`);
if (!una) console.log('Estrategia'.padEnd(32), 'Meta', ' Perdidas', ' Turno meta', ' Gente al final', ' Muertes', ' Inv.1');
for (const s of una ? [ESTRATEGIAS[Number(una)]] : ESTRATEGIAS) {
  let meta = 0, perdidas = 0, tm = 0, gente = 0, muertes = 0, inv = 0;
  for (let i = 1; i <= N; i++) {
    const e = jugar(i * 101, s, Number(process.argv[4] ?? 40));
    if (e.metaEn) { meta++; tm += e.metaEn; }
    if (e.fin) perdidas++;
    if (e.fin && e.fin.turno <= 9) inv++;
    gente += e.gente.length; muertes += e.muertes.length;
  }
  const pc = (x: number) => `${Math.round((100 * x) / N)}%`.padStart(4);
  console.log(s.nombre.padEnd(32), pc(meta), '    ', pc(perdidas), '     ', (meta ? tm / meta : 0).toFixed(1).padStart(5), '         ', (gente / N).toFixed(1).padStart(5), '   ', (muertes / N).toFixed(1), '  ', pc(inv));
}
