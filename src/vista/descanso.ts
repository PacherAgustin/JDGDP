import * as THREE from 'three';
import datos from '../datos/supervivencia.json';
import type { Sexo } from '../sim/juego';
import { type Esqueleto, LADOS, manoNueva, mezclarMano, type Postura } from './cuerpo';
import { enRodilla } from './gestos';
import type { Pasos } from './pasos';
import { type Lugar, suave } from './posturas';
import { alAlcance, type Ahora, type Como, enElPelo, palma, Ratos } from './ratos';

/**
 * Sentarse, y los gestos que salen solos cuando no se está haciendo nada: acercar las manos al fuego, escurrirse el pelo al salir del agua, taparse los ojos del sol y los de costumbre, que están en `ratos.ts`.
 * Son nada más que dibujo: no cambian la partida y se cortan enseguida si se ordena algo. Duran un rato y se van; nunca siguen a lo que los provocó como un imán.
 * Todo va visto desde el cuerpo: x hacia su izquierda, y arriba desde el piso, z adelante.
 */
type V3 = THREE.Vector3; type Lado = 0 | 1; const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), L = THREE.MathUtils.lerp, entre = THREE.MathUtils.clamp;
const M1 = manoNueva(), M2 = manoNueva(), A = v3(), F = v3(), Q = new THREE.Quaternion();

export interface Silla { /** Dónde queda el asiento respecto del cuerpo, que al llegar todavía se está acomodando: los pies y la cadera van al asiento. */ corre: [number, number]; /** 0 parado, 1 sentado. */ w: number; /** Altura del asiento vista desde el cuerpo, y cuánto detrás queda. */ alto: number; atras: number; /** En el piso: con las rodillas arriba. */ piso: boolean; lleva: boolean; reloj: number; tirita: number }
/** Se sienta y se para. Los pies quedan plantados y es la cadera la que va hacia atrás y baja, con el tronco adelante para no caerse. */
export function sentar(p: Postura, K: Esqueleto, s: Pasos, en: Lugar, a: Silla) {
  const { w, piso } = a, e = K.alto / 0.8, u = suave(w, 0.08, 0.84), dobla = Math.sin(Math.PI * u), [cx, cz] = a.corre, z = -a.atras + cz, mira = 0.2 * Math.sin(a.reloj * 0.23) + 0.1 * Math.sin(a.reloj * 0.61), aire = Math.sin(a.reloj * 1.5);
  const B = { cadera: p.cadera.clone(), giro: p.giro.clone(), espalda: p.espalda.clone(), cabeza: p.cabeza.clone() }, antes = p.manos.map((m) => mezclarMano(manoNueva(), m, 1));
  const lejos = z + (piso ? 0.5 : 0.43) * e, giro = piso ? -0.1 : 0.2, espalda = piso ? 0.5 : 0.4;
  p.pies.forEach((q, n) => { const i = n as Lado, l = LADOS[i], f = s.pies[i], d = en.adentro(F.copy(f.huella.punto)), g = en.mira + l * (piso ? 0.1 : 0.16) - f.huella.rumbo; s.plantar(f, cx + l * (piso ? 0.12 : 0.145) - d.x, lejos - d.z, en.mira, Math.atan2(Math.sin(g), Math.cos(g)), 0, F, Q); en.adentro(q.p.copy(F)); q.q.copy(en.inv).multiply(Q); q.punta = 0; q.rodilla.set(l * (0.12 + 0.12 * u), 0.7 * u, 1); });
  p.cadera.set(L(B.cadera.x, cx, u), L(B.cadera.y, a.alto + 0.095 * e, u), L(B.cadera.z, z, suave(w, 0, 0.76))); p.rola = 0;
  p.giro.set(L(B.giro.x, giro, u) + dobla * (piso ? 0.42 : 0.5), B.giro.y * (1 - u), B.giro.z * (1 - u)); p.espalda.set(L(B.espalda.x, espalda, u) + dobla * 0.22 + 0.012 * aire * u, B.espalda.y * (1 - u), B.espalda.z * (1 - u) + a.tirita * 0.02);
  p.cabeza.set(L(B.cabeza.x, -(giro + espalda) * 0.72, u) - dobla * 0.3, L(B.cabeza.y, mira, u), B.cabeza.z * (1 - u)); K.tronco(p);
  // Las rodillas ya están en su lugar: las manos bajan con el cuerpo, una se apoya atrás si va al piso, y terminan flojas sobre las rodillas.
  const medio = K.rodilla(p, 0).add(K.rodilla(p, 1)).multiplyScalar(0.5), apoya: Lado = a.lleva ? 1 : 0;
  LADOS.forEach((l, n) => {
    const i = n as Lado, m = p.manos[i]; K.colgar(p, i, 0.3 + 0.35 * dobla, 0.12, 0.45, 0.4); mezclarMano(M1, m, 1); mezclarMano(m, antes[i], 1); mezclarMano(m, M1, suave(w, 0, 0.3));
    if (piso && i === apoya) { M1.p.set(l * 0.27, a.alto + 0.075, z - 0.13); K.agarrar(M1, i, M1.p.clone(), v3(l * 0.5, -0.35, -0.8), v3(l * 0.6, 0, 0.6), 0.1); M1.codo.set(l * 0.5, 0.2, -1); mezclarMano(m, alAlcance(K, i, M1), suave(w, 0.3, 0.62) * (1 - suave(w, 0.8, 0.98))); }
    else { enRodilla(p, K, i, M1).p.y += 0.02; alAlcance(K, i, M1); mezclarMano(m, M1, suave(w, 0.15, 0.5)); if (a.lleva && !i) { m.cierra = 0.95; return; } }
    if (piso) K.agarrar(M2, i, medio.clone().add(v3(l * 0.035, -0.02 - 0.035 * i, 0.085 + 0.02 * i)), v3(-l * 0.9, -0.3, 0.1), v3(0, 1, 0.25), 0.45); else K.agarrar(M2, i, medio.clone().add(v3(l * 0.04, 0.03 - 0.02 * i, 0.03 + 0.015 * i)), v3(-l * 0.55, -0.45, 0.7), v3(0, 0.9, 0.5), 0.5);
    M2.codo.set(l, -0.3, -0.25); mezclarMano(m, alAlcance(K, i, M2), suave(w, 0.74, 1) * (a.lleva ? 0 : 1)); if (a.lleva && i) mezclarMano(m, enRodilla(p, K, i, M1), suave(w, 0.8, 1));
  });
}

/** Una gota que sale despedida, en el mundo. */
export interface Gotita { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number }
export interface Rato {
  dt: number; /** No está haciendo nada y está quieto. */ libre: boolean; /** Puede escurrirse el pelo: quieto, caminando o al trote. */ pelo: boolean; sexo: Sexo; /** Tiene algo en la mano derecha. */ lleva: boolean; sentado: boolean; como: Como; piso: Ahora['piso'];
  /** Le toca sacudirse el pelo: por qué segundo va. */ sacude: number | null;
  /** El fuego más cercano, visto desde el cuerpo. */ fuego: V3 | null; /** Hacia dónde está el sol, visto desde el cuerpo, si le pega fuerte. */ sol: V3 | null;
}
const D = datos.sacudirse.dura, /** Al frotarse las manos, a cuánto del medio va el hueco de cada una: del otro lado, para que las palmas se toquen. */ JUNTAS = -0.012;
/** Los gestos que salen solos, de a uno por vez. */
export class Ademanes {
  private que: '' | 'fuego' | 'sol' | 'pelo' | 'rato' = ''; readonly ratos = new Ratos(); private era: Como = 'parado'; /** De qué manera se calienta esta vez. */ private modo = 0; private t = 0; /** Cuánto se nota: baja enseguida si lo interrumpen. */ private k = 0; private quieto = 0; private espera = { fuego: 0, sol: 0 }; private dura = 0; private hacia = v3(); private ultimo = 0; private resto = 0;
  /** Cuánto se escurrió el pelo, de 0 a 1. */ escurrido = 0; /** Mientras lo escurre, el pelo queda junto entre estos dos puntos del mundo. */ readonly junta = { a: v3(), b: v3(), k: 0 };
  readonly gotas: Gotita[] = [];
  /** Para el revisor: qué está haciendo. */ get cual(): string { return this.k > 0.05 ? this.que === 'rato' ? this.ratos.clave.replaceAll(' ', '-') : this.que : ''; }
  private quiere(r: Rato): typeof this.que {
    if (r.sacude !== null && r.pelo) return r.sacude < 0 ? '' : 'pelo'; if (!r.libre) return ''; if (this.que === 'rato' && this.ratos.sigue(r.como)) return 'rato'; if (r.como === 'echado') return this.quieto > 1 && (this.que === '' || this.k < 0.05) && this.ratos.toca(r.dt, r.como, r.lleva) ? 'rato' : '';
    const de = (v: V3) => Math.abs(Math.atan2(v.x, v.z)); if (this.que === 'fuego' ? this.t < this.dura : this.quieto > 1.5 && this.espera.fuego <= 0 && r.fuego && Math.hypot(r.fuego.x, r.fuego.z) < 2.4 && de(r.fuego) < 0.8) return 'fuego';
    if (this.que === 'sol' ? this.t < this.dura : this.quieto > 2.2 && this.espera.sol <= 0 && r.sol && de(r.sol) < 0.55) return 'sol'; return this.quieto > 1.5 && !this.que && this.ratos.toca(r.dt, r.como, r.lleva) ? 'rato' : '';
  }
  /** Suma el gesto que toque a la postura que ya tiene. Devuelve cuánto se nota. */
  sumar(p: Postura, K: Esqueleto, r: Rato): number {
    if (r.como !== this.era) { this.era = r.como; this.quieto = 0; } this.quieto = r.libre ? this.quieto + r.dt : 0; this.espera.fuego -= r.dt; this.espera.sol -= r.dt; const q = this.quiere(r);
    if (q !== this.que) { this.k = this.entra() < 0.03 ? 0 : Math.max(0, this.k - r.dt / (this.que === 'rato' ? 0.45 : 0.3)); if (!this.k) { if (this.que === 'fuego') this.espera.fuego = r.libre ? 5 + Math.random() * 5 : 0; if (this.que === 'rato') this.ratos.dejar(r.como, r.libre); if (this.que === 'sol') this.espera.sol = 50 + Math.random() * 50; this.que = q; this.t = this.ultimo = 0; this.k = q ? 1 : 0; if (q === 'fuego') { this.hacia.copy(r.fuego!); this.dura = 9 + Math.random() * 3; this.modo = Math.floor(Math.random() * 3); } if (q === 'sol') { this.hacia.copy(r.sol!); this.dura = 2.6 + Math.random() * 0.8; } } }
    else if (q) { this.k = Math.min(1, this.k + r.dt / 0.3); this.t = q !== 'pelo' ? this.t + r.dt : r.sacude!; }
    this.junta.k = 0; if (this.que === 'rato') return this.ratos.sumar(p, K, r.dt, suave(this.k), r.lleva, r.piso); const k = this.entra() * suave(this.k); if (!this.que || k <= 0) return 0;
    if (this.que === 'fuego') this.calentar(p, K, k, r); else if (this.que === 'sol') this.tapar(p, K, k, r); else if (r.sexo === 'mujer') this.escurrir(p, K, k, r); else this.revolver(p, K, k, r); return k;
  }
  /** Entra y sale de a poco. */
  private entra(): number { const { t } = this; switch (this.que) { case 'rato': return this.k; case 'fuego': return suave(t, 0, 0.8) * (1 - suave(t, this.dura - 0.9, this.dura)); case 'sol': return suave(t, 0, 0.5) * (1 - suave(t, this.dura - 0.55, this.dura)); case 'pelo': return suave(t, 0, 0.32) * (1 - suave(t, D - 0.36, D - 0.02)); default: return 0; } }
  /** Lleva una mano hasta donde va, pasando por delante del cuerpo y no a través. */
  private llevar(p: Postura, K: Esqueleto, i: Lado, k: number, curva = 0.1) { const m = p.manos[i]; mezclarMano(m, alAlcance(K, i, M1), k); m.p.z += curva * Math.sin(Math.PI * k); m.p.x += LADOS[i] * curva * 0.5 * Math.sin(Math.PI * k); alAlcance(K, i, m); }

  /** Las palmas abiertas hacia el fuego; cada tanto se frota las manos. */
  private calentar(p: Postura, K: Esqueleto, k: number, r: Rato) {
    const { t } = this, a = entre(Math.atan2(this.hacia.x, this.hacia.z), -0.6, 0.6), de = this.modo === 1 ? 0.9 : 3.4, frota = suave(t, de, de + 0.5) * (1 - suave(t, de + 2.4, de + 2.9)) * (r.lleva || this.modo === 2 ? 0 : 1), vuelta = this.modo === 2 ? suave(t, 3.2, 3.9) * (1 - suave(t, 6, 6.7)) : 0, d = v3(Math.sin(a), 0, Math.cos(a)); if (!r.sentado) { p.giro.x += 0.05 * k; p.espalda.x += 0.09 * k; p.cabeza.x -= 0.06 * k; } p.espalda.y += a * 0.4 * k; K.tronco(p);
    const c = K.hombro(0).add(K.hombro(1, A)).multiplyScalar(0.5), va = Math.sin(t * 17) * 0.022 * frota;
    LADOS.forEach((l, n) => { const i = n as Lado; if (r.lleva && !i) return; const fuera = v3(d.z, 0, -d.x).multiplyScalar(l), y = r.sentado ? -0.13 : -0.27, lejos = L(0.4, 0.31, frota) + 0.012 * Math.sin(t * 1.7 + i), m = c.clone().addScaledVector(d, lejos + va * l).addScaledVector(fuera, L(0.115, JUNTAS, frota)); m.y += y + 0.01 * Math.sin(t * 1.3 + i * 2);
      palma(K, M1, i, m, d.clone().multiplyScalar(L(0.62, 0.8, frota)).setY(L(0.72, 0.45, frota)).addScaledVector(fuera, -0.1), L3(d.clone().multiplyScalar(0.75).setY(-0.62), fuera.clone().negate(), frota), L(0.1, 0.05, frota)); if (vuelta) { palma(K, M2, i, m, d.clone().multiplyScalar(0.62).setY(0.6).addScaledVector(fuera, -0.25), d.clone().multiplyScalar(-0.75).setY(0.5), 0.15); mezclarMano(M1, M2, vuelta); } /* también el dorso */ M1.codo.copy(fuera).multiplyScalar(0.7).setY(-1).addScaledVector(d, -0.3); this.llevar(p, K, i, k, 0.03); });
    K.mirarA(p, F.copy(this.hacia).setY(this.hacia.y + 0.35), 0.75 * k);
  }
  /** La mano de visera, y la cara apenas para abajo. */
  private tapar(p: Postura, K: Esqueleto, k: number, r: Rato) {
    const i: Lado = r.lleva ? 1 : 0, l = LADOS[i], a = entre(Math.atan2(this.hacia.x, this.hacia.z), -0.5, 0.5); p.cabeza.x += 0.06 * k; p.cabeza.y += (a * 0.6 + 0.1 * Math.sin(this.t * 1.6)) * k; K.tronco(p);
    const o = K.punto('ojo'), c = K.enCabeza(v3(l * 0.062, o.y + 0.052, o.z + 0.04)), g = K.nudos.cabeza.q; palma(K, M1, i, c, v3(-l * 0.93, 0.12, 0.3).applyQuaternion(g), v3(0, -0.95, -0.25).applyQuaternion(g), 0.12); M1.codo.set(l, -0.45, 0.25); this.llevar(p, K, i, k, 0.12);
  }
  /** Se peina el pelo hacia atrás con las dos manos, lo junta en la nuca y lo escurre apretándolo hacia abajo. */
  private escurrir(p: Postura, K: Esqueleto, k: number, r: Rato) {
    const { t } = this, f = suave(t, 0.22, 0.98) + suave(t, 1.05, D - 0.45), junto = suave(t, 0.75, 1.1), tuerce = Math.sin(t * 9) * 0.012 * suave(t, 1.1, 1.3); p.cabeza.x -= 0.24 * k; p.espalda.x -= 0.07 * k; p.giro.x -= 0.03 * k; K.tronco(p);
    LADOS.forEach((_, n) => { const i = n as Lado; if (r.lleva && !i) return; enElPelo(K, M1, i, f, L(0.055, 0.02, junto), L(0.08, 0.75, junto)); M1.p.y += (i ? 1 : -1) * (0.022 * junto + tuerce); this.llevar(p, K, i, k, 0.16 * (1 - Math.min(1, t))); }); this.escurrido = Math.max(this.escurrido, suave(t, 0.4, D - 0.4) * k); this.junta.k = junto * k;
  }
  /** Se pasa la mano por el pelo y sacude la cabeza. */
  private revolver(p: Postura, K: Esqueleto, k: number, r: Rato) {
    const { t } = this, i: Lado = r.lleva ? 1 : 0, pasa = suave(t, 0.2, 0.85), m = suave(t, 0.1, 0.3) * (1 - suave(t, 0.85, 1.2)), sacude = suave(t, 0.98, 1.15) * (1 - suave(t, 1.45, 1.95)), g = Math.sin((t - 0.98) * 27) * sacude; p.cabeza.x += (0.2 * m + 0.3 * sacude) * k; p.cabeza.y += g * 0.34 * k; p.cabeza.z += Math.cos((t - 0.98) * 27) * 0.1 * sacude * k; p.espalda.x += 0.1 * sacude * k; p.espalda.y -= g * 0.05 * k; K.tronco(p);
    enElPelo(K, M1, i, pasa * 0.98, 0.03, 0.15); this.llevar(p, K, i, m * k, 0.14); this.escurrido = Math.max(this.escurrido, 0.7 * suave(t, 0.4, 1.8) * k);
  }
  /** Con los huesos ya en su lugar, el agua que sale despedida. */
  gotear(K: Esqueleto, en: Lugar, dt: number) {
    this.gotas.length = 0; const { t, ultimo } = this; this.ultimo = t; if (this.k < 0.5 || t <= ultimo) return; const az = (a: number, b: number) => a + Math.random() * (b - a);
    const suelta = (o: V3, v: V3, r: number) => { const a = en.afuera(o.clone()), w = v.clone().applyQuaternion(en.giro); this.gotas.push({ x: a.x, y: a.y, z: a.z, vx: w.x, vy: w.y, vz: w.z, r }); };
    if (this.que !== 'pelo') return; const o = K.punto('ojo');
    if (this.junta.k > 0.02) { // el chorro cae de donde aprietan las manos, para atrás
      this.resto += dt * 70 * this.junta.k * (1 - 0.6 * suave(t, 1.4, D - 0.3)); const p = K.nudos.manoI.p.clone().add(K.nudos.manoD.p).multiplyScalar(0.5); while (this.resto > 1) { this.resto--; suelta(p.clone().add(v3(az(-0.025, 0.025), az(-0.16, -0.04), az(-0.05, -0.01))), v3(az(-0.12, 0.12), az(-0.7, -0.1), az(-0.45, -0.08)), az(0.007, 0.015)); } return;
    }
    const peina = t > 0.3 && t < 1, tira = t > 1 && t < 1.8 && !this.esMujer(K); this.resto += dt * (tira ? 85 * (1 - suave(t, 1.3, 1.85)) : peina ? 16 : 0);
    while (this.resto > 1) { this.resto--; const g = az(0, 6.283), c = K.enCabeza(v3(Math.sin(g) * 0.09, o.y + az(0, 0.1), o.z - 0.08 + Math.cos(g) * 0.1)); if (tira) { const lado = Math.sin((t - 0.98) * 27 + 1.2) > 0 ? 1 : -1; suelta(c, v3(Math.cos(g) * 1.5 * lado + az(-0.4, 0.4), az(-0.1, 1.1), -Math.sin(g) * 1.5 * lado + az(-0.4, 0.4)), az(0.006, 0.013)); } else suelta(c.setZ(Math.min(c.z, o.z - 0.1)), v3(az(-0.25, 0.25), az(-0.2, 0.1), az(-0.6, -0.1)), az(0.006, 0.012)); }
  }
  private esMujer(K: Esqueleto) { return K.sexo === 'mujer'; }
  /** Entre qué puntos del mundo queda junto el pelo mientras lo aprieta. */
  juntar(K: Esqueleto, en: Lugar) { if (!this.junta.k) return; const o = K.punto('ojo'); en.afuera(K.en('cuello', this.junta.a.set(0, o.y - 0.09, -0.075))); en.afuera(this.junta.b.copy(K.nudos.manoI.p).add(K.nudos.manoD.p).multiplyScalar(0.5)); }
}
const L3 = (a: V3, b: V3, k: number) => a.lerp(b, k);
