// Lo que queda guardado en el iPhone: la partida en curso y el registro de todas las jugadas.
import { REGLAS } from '../sim/datos';
import { Estado, TurnoRegistrado, comidaTotal, fecha } from '../sim/estado';
import { cargar, guardar } from '../sim/guardado';

export interface Partida { semilla: number; dia: number; segundos: number[]; turnos: TurnoRegistrado[]; metaEn?: number; fin?: { turno: number; motivo: string }; muertes: string[]; resumen: string }
const PARTIDA = 'aldea.partida';
const REGISTROS = 'aldea.registros';
const PRIMER_DIA = 'aldea.primerDia';

let aviso = '';
export const problemaGuardado = () => aviso;
function escribir(clave: string, valor: string | null) {
  try {
    if (valor === null) localStorage.removeItem(clave); else localStorage.setItem(clave, valor);
    aviso = '';
  } catch { aviso = 'Este navegador no está guardando la partida. Si usás una pestaña privada, abrí el enlace en una normal.'; }
}
const leer = (clave: string) => { try { return localStorage.getItem(clave); } catch { return null; } };

/** Día de juego contado desde la primera partida: sirve para la puerta 1 sin guardar fechas. */
export function diaDeHoy(): number {
  const hoy = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  const primero = Number(leer(PRIMER_DIA)) || hoy;
  if (!leer(PRIMER_DIA)) escribir(PRIMER_DIA, String(hoy));
  return hoy - primero + 1;
}

export function registros(): Partida[] {
  try { return JSON.parse(leer(REGISTROS) ?? '[]') as Partida[]; } catch { return []; }
}
export function partidaGuardada(): { estado: Estado; error?: string } | { estado?: undefined; error?: string } {
  const t = leer(PARTIDA);
  if (!t) return {};
  try { return { estado: cargar(t) }; } catch (x) { return { error: (x as Error).message }; }
}

export function guardarTodo(e: Estado, segundos: number[], dia: number) {
  escribir(PARTIDA, e.fin ? null : guardar(e));
  if (!e.registro.length) return;
  const lista = registros().filter((p) => !(p.semilla === e.semilla && p.dia === dia));
  lista.push({
    semilla: e.semilla, dia, segundos, turnos: e.registro, metaEn: e.metaEn, fin: e.fin, muertes: e.muertes,
    resumen: `${e.gente.length} habitantes, ${comidaTotal(e)} de comida, edificios: ${Object.entries(e.edificios).map(([c, n]) => `${c} ${n}`).join(', ') || 'ninguno'}`,
  });
  escribir(REGISTROS, JSON.stringify(lista.slice(-20)));
}

const mueve = (o: string) => /^\d+>/.test(o);
export function cuentas(p: Partida) {
  let quieto = 0; let peor = 0;
  for (const t of p.turnos) { quieto = t.ordenes.some(mueve) ? 0 : quieto + 1; peor = Math.max(peor, quieto); }
  const todas = p.turnos.flatMap((t) => t.ordenes);
  return {
    turnos: p.turnos.length, despuesDeMeta: p.metaEn ? p.turnos.length - p.metaEn : 0, peorQuieto: peor,
    decoracion: todas.some((o) => o === '+tenir' || o.endsWith('>flores')), minutos: Math.round(p.segundos.reduce((a, b) => a + b, 0) / 60),
  };
}

export function textoRegistro(p: Partida): string {
  const c = cuentas(p);
  const f = fecha(p.turnos.length);
  const lineas = [
    `ALDEA etapa 1 · partida ${p.semilla >>> 0} · día de juego ${p.dia}`,
    `Turnos ${c.turnos} (año ${f.ano}, ${f.nombre}) · minutos ${c.minutos} · meta de ${REGLAS.meta}: ${p.metaEn ? `turno ${p.metaEn}` : 'no'} · turnos después de la meta ${c.despuesDeMeta}`,
    `Final: ${p.fin ? `perdida en el turno ${p.fin.turno}` : 'sin perder'} · ${p.resumen}`,
    `Más turnos seguidos sin mover a nadie: ${c.peorQuieto} · usó flores o tinte: ${c.decoracion ? 'sí' : 'no'} · muertes: ${p.muertes.join('; ') || 'ninguna'}`,
    'Turno|seg|gente|comida|leña|salud|órdenes',
  ];
  p.turnos.forEach((t, i) => lineas.push(`${t.turno}|${p.segundos[i] ?? 0}|${t.gente}|${t.comida}|${t.lena}|${t.salud}|${[...t.ordenes, ...t.notas].join(' ')}`));
  return lineas.join('\n');
}
