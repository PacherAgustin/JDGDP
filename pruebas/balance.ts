// Camina lejos en varias partidas y cuenta qué se encuentra, para saber si recorrer el mundo se hace largo. Uso: npm run balance -- [partidas] [minutos]
import { Juego } from '../src/sim/juego';
import { ZONA } from '../src/sim/mundo';
import { TICKS_DIA } from '../src/sim/reloj';
import { Caminante } from './caminante';
import { Superviviente } from './superviviente';

// También hace sobrevivir a varios jugadores automáticos diez días.
// Con SOLO=caminar o SOLO=vivir hace una parte sola.
const solo = process.env.SOLO, DIAS = 10;
if (solo !== 'caminar') {
  console.log(`Sobrevivir ${DIAS} días, con muerte permanente. Lo más bajo que llegó cada cosa, el máximo de veneno y el rato más largo sin nada para hacer\nsemilla  termina               salud comida agua calor energía  veneno  sin nada (s)  hacha, fogata y refugio (min)`); let vivos = 0; const l = [12, 21, 99, 7, 44, 5, 200, 300];
  for (const s of l) {
    const j = new Juego(s, 'mujer', undefined, 'permanente'), b = new Superviviente(j), min = { salud: 100, comida: 100, agua: 100, calor: 100, energia: 100 }; let veneno = 0; while (!j.fin && j.tick < DIAS * TICKS_DIA) { b.segundo(); for (const k of Object.keys(min) as (keyof typeof min)[]) min[k] = Math.min(min[k], j.cuerpo[k]); veneno = Math.max(veneno, j.cuerpo.veneno); }
    if (!j.fin) vivos++; console.log(String(s).padStart(7), (j.fin ? ` murió el día ${j.dias}: ${j.fin.causa}` : ' vive').padEnd(21), Object.values(min).map((v) => v.toFixed(0).padStart(6)).join(''), veneno.toFixed(0).padStart(8), String(b.peorOcio).padStart(12), '  ', ['hacha', 'fogata', 'refugio'].map((k) => b.logros[k]?.toFixed(1) ?? 'nunca').join(', '));
  }
  console.log(`Sobreviven ${vivos} de ${l.length}\n`); if (solo) process.exit();
}
const n = Number(process.argv[2] ?? 8), minutos = Number(process.argv[3] ?? 15), QUE = ['arboles', 'arbustos', 'piedras', 'caidos', 'juncos', 'río', 'bosque', 'pradera'] as const;
console.log(`${n} partidas, ${minutos} minutos cada una, corriendo siempre para el mismo lado\nsemilla    km  en línea recta  peor momento trabado (s)  más tiempo sin ver algo distinto (s): ${QUE.join(', ')}`);
const peor: number[] = QUE.map(() => 0);
for (let i = 0; i < n; i++) {
  const j = new Juego(i * 37 + 7, i % 2 ? 'mujer' : 'hombre', undefined, 'paseo'), c = new Caminante(j, (i * 45) % 128, 3, i + 1), x0 = { ...j.persona }, sin = QUE.map(() => 0), max = QUE.map(() => 0);
  for (let s = 0; s < minutos * 60; s++) {
    c.segundo(); const p = j.persona, z = j.mundo.zona(Math.floor(p.este / ZONA), Math.floor(p.sur / ZONA)), cerca = (l: { este: number; sur: number }[]) => l.some((x) => Math.hypot(x.este - p.este, x.sur - p.sur) < 14), u = j.mundo.suelo(p.este, p.sur);
    [cerca(z.arboles), cerca(z.arbustos), cerca(z.piedras), cerca(z.caidos), cerca(z.juncos), u.orilla < 14, u.bosque > 0.6, z.arboles.length < 6].forEach((si, k) => { sin[k] = si ? 0 : sin[k] + 1; max[k] = Math.max(max[k], sin[k]); });
  }
  max.forEach((v, k) => { peor[k] = Math.max(peor[k], v); }); const p = j.persona;
  console.log([String(j.semilla).padStart(7), (p.andado / 1000).toFixed(1).padStart(5), `${(Math.hypot(p.este - x0.este, p.sur - x0.sur) / 1000).toFixed(1)} km`.padStart(12), String(c.peorTrabado).padStart(14), ' '.repeat(12), max.map((v) => String(v).padStart(4)).join(' ')].join(' '));
}
console.log(`Lo más largo sin ver: ${QUE.map((q, k) => `${q} ${peor[k]} s`).join(', ')}. Más de 300 s sin nada útil es una falla.`);
