import datos from '../datos/mapa.json';
import { Azar, ruido, ruidoCapas } from './azar';

/**
 * El mapa de una partida. No sabe nada de gráficos.
 * Una celda mide 1 metro. "este" crece hacia el este y "sur" hacia el sur; el norte es sur = 0.
 */
export const CELDA = { pasto: 0, agua: 1, orilla: 2, arbol: 3, piedra: 4, tronco: 5 } as const;

export interface Planta { este: number; sur: number; especie: string; variante: number; giro: number; escala: number }
export interface Piedra { este: number; sur: number; modelo: number; giro: number; escala: number }
export interface Junco { este: number; sur: number; giro: number; escala: number }
export interface Mapa {
  semilla: number; ancho: number; alto: number; borde: number;
  /** Tipo de cada celda, fila por fila de norte a sur. */
  celdas: Uint8Array;
  arboles: Planta[]; arbustos: Planta[]; piedras: Piedra[]; caidos: Piedra[]; tocones: Piedra[]; juncos: Junco[];
  /** Árboles y arbustos de más allá del borde: decorado, no se pueden usar. */
  fondo: Planta[];
  altura(este: number, sur: number): number;
  /** Distancia a la orilla: negativa adentro del agua. */
  orilla(este: number, sur: number): number;
  bosque(este: number, sur: number): number;
}

const entre01 = (x: number) => Math.max(0, Math.min(1, x));
const suave = (a: number, b: number, x: number) => { const t = entre01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export const celdaEn = (m: Mapa, este: number, sur: number): number => {
  const x = Math.floor(este), y = Math.floor(sur);
  return x < 0 || y < 0 || x >= m.ancho || y >= m.alto ? -1 : m.celdas[y * m.ancho + x];
};
/** Si una persona puede pasar por la celda. */
export const sePuedePisar = (tipo: number): boolean => tipo === CELDA.pasto || tipo === CELDA.orilla;

export function crearMapa(semilla: number): Mapa {
  const { ancho, alto, borde, claro, rio, relieve } = datos;
  const az = new Azar(semilla);
  const fase = az.entre(0, 6.28), fase2 = az.entre(0, 6.28);

  // El río baja de norte a sur dando vueltas.
  const centro = (s: number) => ancho / 2 + rio.corrimiento + Math.sin(s * 0.055 + fase) * rio.curva * 0.62 + Math.sin(s * 0.023 + fase2) * rio.curva * 0.7;
  const medio = (s: number) => rio.ancho + (ruido(semilla + 5, 3.3, s * 0.07) - 0.5) * 2 * rio.variacion;
  const orilla = (e: number, s: number): number => {
    let mejor = 1e9;
    for (let k = -8; k <= 8; k++) {
      const p = s + k * 1.4, d = Math.hypot(e - centro(p), s - p) - medio(p);
      if (d < mejor) mejor = d;
    }
    return mejor + (ruidoCapas(semilla + 6, e * 0.35, s * 0.35, 2) - 0.5) * 0.9;
  };
  const alClaro = (e: number, s: number) => Math.hypot(e - claro.este, s - claro.sur);
  const altura = (e: number, s: number): number => {
    const d = orilla(e, s);
    const lejos = Math.max(-e, e - ancho, -s, s - alto, 0);
    const llano = suave(0, 14, d) * (0.35 + 0.65 * suave(claro.radio * 0.6, claro.radio * 1.8, alClaro(e, s)));
    const lomas = relieve.lomas * suave(2, borde, lejos) * (0.4 + ruidoCapas(semilla + 9, e * 0.03, s * 0.03, 2));
    const tierra = Math.max(0.2, 0.42 + (ruidoCapas(semilla + 1, e * 0.045, s * 0.045, 2) - 0.3) * 2 * relieve.suave * llano
      + (ruidoCapas(semilla + 2, e * 0.3, s * 0.3, 2) - 0.5) * relieve.detalle * suave(0, 5, d) + lomas * suave(3, 22, d));
    if (d > 2.2) return tierra;
    const fondo = -rio.profundidad * suave(0.4, -3.4, d) - 0.12;
    return fondo + (tierra - fondo) * suave(-0.7, 2.2, d);
  };
  const bosque = (e: number, s: number): number => {
    const r = ruidoCapas(semilla + 3, e * datos.bosque.escala, s * datos.bosque.escala, 3);
    const lejos = Math.max(-e, e - ancho, -s, s - alto, 0);
    return entre01(suave(datos.bosque.umbral - 0.07, datos.bosque.umbral + 0.09, r + 0.12 * suave(0, 20, lejos))
      * suave(claro.radio * 0.85, claro.radio * 1.35, alClaro(e, s)) * suave(1.2, 5, orilla(e, s)));
  };

  const celdas = new Uint8Array(ancho * alto);
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    const d = orilla(x + 0.5, y + 0.5);
    celdas[y * ancho + x] = d < 0.35 ? CELDA.agua : d < 2.2 ? CELDA.orilla : CELDA.pasto;
  }

  const elegir = (e: number, s: number): Planta => {
    const cerca = suave(16, 4, orilla(e, s)), lomas = ruidoCapas(semilla + 4, e * 0.028, s * 0.028, 2);
    const pesos = datos.especies.map((x) => x.peso * (x.cercaDelRio ? 0.25 + 4 * cerca : 1) * (x.enLomas ? 5 * suave(0.42, 0.62, lomas) + 0.12 : 1.3 - lomas));
    let t = az.sig() * pesos.reduce((a, b) => a + b, 0), i = 0;
    while (i < pesos.length - 1 && (t -= pesos[i]) > 0) i++;
    const x = datos.especies[i];
    return { este: e, sur: s, especie: x.clave, variante: az.entero(x.variantes), giro: az.entre(0, 6.283), escala: az.entre(x.escala[0], x.escala[1]) };
  };
  const arbusto = (e: number, s: number): Planta => {
    const x = datos.arbusto;
    return { este: e, sur: s, especie: x.clave, variante: az.entero(x.variantes), giro: az.entre(0, 6.283), escala: az.entre(x.escala[0], x.escala[1]) };
  };

  // Cada árbol ocupa una celda entera y nunca queda pegado a otro.
  const arboles: Planta[] = [], arbustos: Planta[] = [], fondo: Planta[] = [];
  const ocupado = new Set<number>();
  const clave = (x: number, y: number) => (y + borde) * (ancho + borde * 2) + x + borde;
  for (let y = -borde; y < alto + borde; y++) for (let x = -borde; x < ancho + borde; x++) {
    const adentro = x >= 0 && y >= 0 && x < ancho && y < alto;
    const e = x + az.entre(0.3, 0.7), s = y + az.entre(0.3, 0.7), t = az.sig(), u = az.sig();
    const d = orilla(e, s); if (d < 2.4) continue;
    const b = bosque(e, s), libre = !ocupado.has(clave(x - 1, y)) && !ocupado.has(clave(x, y - 1)) && !ocupado.has(clave(x - 1, y - 1)) && !ocupado.has(clave(x + 1, y - 1));
    const suelto = alClaro(e, s) > claro.radio * 0.75 ? datos.bosque.sueltos : 0;
    if (libre && t < b * datos.bosque.densidad * (adentro ? 1 : 0.62) + suelto) {
      ocupado.add(clave(x, y));
      if (adentro) { arboles.push(elegir(e, s)); celdas[y * ancho + x] = CELDA.arbol; } else fondo.push(elegir(e, s));
    } else if (libre && u < datos.bosque.arbustos * (0.25 + 2.2 * b * (1 - b) * 2 + suave(7, 3, d) * 0.9) && alClaro(e, s) > claro.radio * 0.6) {
      ocupado.add(clave(x, y));
      (adentro ? arbustos : fondo).push(arbusto(e, s));
    }
  }

  const piedras: Piedra[] = [], caidos: Piedra[] = [], tocones: Piedra[] = [];
  const libre = (e: number, s: number) => celdas[Math.floor(s) * ancho + Math.floor(e)];
  const poner = (e: number, s: number, escala: number, bloquea: boolean) => {
    if (e < 1 || s < 1 || e >= ancho - 1 || s >= alto - 1) return;
    const c = libre(e, s); if (c === CELDA.arbol || c === CELDA.piedra) return;
    piedras.push({ este: e, sur: s, modelo: az.entero(7), giro: az.entre(0, 6.283), escala });
    if (bloquea && c !== CELDA.agua) celdas[Math.floor(s) * ancho + Math.floor(e)] = CELDA.piedra;
  };
  for (let g = 0, intentos = 0; g < datos.piedras.grupos && intentos < 500; intentos++) {
    const e = az.entre(4, ancho - 4), s = az.entre(4, alto - 4);
    if (orilla(e, s) < 3 || alClaro(e, s) < claro.radio * 0.55) continue;
    g++;
    const [a, b] = datos.piedras.porGrupo, n = a + az.entero(b - a + 1);
    for (let i = 0; i < n; i++) {
      const lejos = i === 0 ? 0 : az.entre(0.7, 2.4), ang = az.entre(0, 6.283);
      poner(e + Math.cos(ang) * lejos, s + Math.sin(ang) * lejos, i === 0 ? az.entre(1.3, 2.4) : az.entre(0.35, 1.1), true);
    }
  }
  for (let i = 0; i < datos.piedras.orilla; i++) {
    const s = az.entre(1, alto - 1), lado = az.sig() < 0.5 ? -1 : 1;
    poner(centro(s) + lado * (medio(s) + az.entre(-1.6, 1.2)), s, az.entre(0.3, 1.25), true);
  }
  const suelto = (lista: Piedra[], cuantos: number, a: number, b: number) => {
    for (let i = 0, intentos = 0; i < cuantos && intentos < 800; intentos++) {
      const e = az.entre(4, ancho - 4), s = az.entre(4, alto - 4), f = bosque(e, s);
      if (libre(e, s) !== CELDA.pasto || f < 0.15 || f > 0.92) continue;
      lista.push({ este: e, sur: s, modelo: 0, giro: az.entre(0, 6.283), escala: az.entre(a, b) });
      celdas[Math.floor(s) * ancho + Math.floor(e)] = CELDA.tronco; i++;
    }
  };
  suelto(caidos, datos.caidos, 0.8, 1.25);
  suelto(tocones, datos.tocones, 0.8, 1.3);

  // Lo que se agregó después de la etapa 2 usa otra serie de azar: así lo que ya estaba en cada mapa no cambia de lugar.
  const az2 = new Azar(semilla ^ 0x3c6ef372), { matas, juncos: datosJuncos } = datos, juncos: Junco[] = [];
  // Grupos de arbustos alrededor del claro, para que siempre haya bayas cerca al empezar.
  const cerca = () => arbustos.filter((a) => { const d = alClaro(a.este, a.sur); return d < matas.radio[1]; }).length;
  for (let i = 0; i < 400 && cerca() < matas.cerca; i++) {
    const ang = az2.entre(0, 6.283), r = az2.entre(matas.radio[0], matas.radio[1]), n = 2 + az2.entero(2);
    for (let k = 0; k < n; k++) {
      const e = claro.este + Math.cos(ang) * r + az2.entre(-1.8, 1.8), s = claro.sur + Math.sin(ang) * r + az2.entre(-1.8, 1.8), x = datos.arbusto;
      const planta: Planta = { este: e, sur: s, especie: x.clave, variante: az2.entero(x.variantes), giro: az2.entre(0, 6.283), escala: az2.entre(x.escala[0], x.escala[1]) };
      if (e < 2 || s < 2 || e >= ancho - 2 || s >= alto - 2 || libre(e, s) !== CELDA.pasto || orilla(e, s) < 2.6 || ocupado.has(clave(Math.floor(e), Math.floor(s)))) continue;
      ocupado.add(clave(Math.floor(e), Math.floor(s))); arbustos.push(planta);
    }
  }
  // Juncos en manchones a lo largo de las dos orillas. Siempre hay uno en la parte del río más cercana al claro.
  let cercano = 0; for (let s = 2; s < alto - 2; s++) if (alClaro(centro(s), s) < alClaro(centro(cercano), cercano)) cercano = s;
  for (const lado of [-1, 1]) for (let s = 1.5; s < alto - 1.5; s += 0.7) {
    const mancha = ruido(semilla + 12, s * 0.11, 5 + lado * 3), e = centro(s) + lado * (medio(s) + az2.entre(-0.5, 1.9)), y = s + az2.entre(-0.4, 0.4), t = az2.sig(), giro = az2.entre(0, 6.283), escala = az2.entre(0.8, 1.2);
    if (mancha < datosJuncos.umbral && !(lado > 0 && Math.abs(s - cercano) < datosJuncos.cerca)) continue;
    if (t > datosJuncos.densidad || e < 1 || e >= ancho - 1) continue;
    const d = orilla(e, y), c = libre(e, y), k = clave(Math.floor(e), Math.floor(y));
    if (d < 0.05 || d > 1.7 || (c !== CELDA.agua && c !== CELDA.orilla) || ocupado.has(k)) continue;
    ocupado.add(k); juncos.push({ este: e, sur: y, giro, escala });
  }

  return { semilla, ancho, alto, borde, celdas, arboles, arbustos, piedras, caidos, tocones, juncos, fondo, altura, orilla, bosque };
}
