import * as THREE from 'three';
import calendario from '../datos/calendario.json';
import datos from '../datos/estaciones-vista.json';
import luz from '../datos/luz.json';
import type { Mezcla } from '../sim/reloj';

/** Valores que comparten todos los materiales. Cambian de a poco con la estación y con la hora. */
export const U = {
  /** Tierra pisada (rojo) y quemada (verde) por los edificios: lo pinta `pisadas.ts`. La caja es este, sur, ancho y alto. */
  uPisadas: { value: null as THREE.Texture | null }, uPisadasCaja: { value: new THREE.Vector4(0, 0, 1, 1) },
  /** En 1, los gráficos mejorados: texturas en las piezas y movimiento sin escalones. */ uReal: { value: 0 },
  uTiempo: { value: 0 }, uOjo: { value: new THREE.Vector3(0, 1, 0) }, uNieve: { value: 0 }, uCaida: { value: 0 }, uFlores: { value: 0 }, uHojarasca: { value: 0 }, uSeco: { value: 0 },
  uPasto: { value: new THREE.Color() }, uPastoSeco: { value: new THREE.Color() },
  uAgua: { value: new THREE.Color() }, uAguaBaja: { value: new THREE.Color() },
  uCielo: { value: new THREE.Color() }, uBruma: { value: new THREE.Color() }, uSol: { value: new THREE.Color() },
  uDirSol: { value: new THREE.Vector3(-0.95, 1.05, 0.18).normalize() },
  uCentro: { value: new THREE.Vector2() }, uZoom: { value: 40 },
  uCampo: { value: null as THREE.Texture | null }, uCampoCaja: { value: new THREE.Vector4() },
};
type Especie = keyof (typeof datos)[0]['hojas'];
export const HOJAS = Object.fromEntries((Object.keys(datos[0].hojas) as Especie[]).map((k) => [k, { uHoja: { value: new THREE.Color() }, uOtono: { value: 0 } }])) as Record<string, { uHoja: { value: THREE.Color }; uOtono: { value: number } }>;
export const ESTACIONES = datos.map((e) => e.nombre);
const MOMENTOS = luz.momentos.map((m) => ({ ...m, tinte: new THREE.Color(m.tinte).convertLinearToSRGB(), sol: new THREE.Color(m.sol) }));

/** La estación y la hora hechas luz. La hora no se escribe en ningún lado: se tiene que notar acá. */
export class Ambiente {
  /** Una sola luz con sombra: de día es el sol y de noche la luna. "dir" es hacia dónde está, y cambia cuando se vuelve a dibujar la sombra. */
  readonly sol = new THREE.DirectionalLight(); readonly dir = new THREE.Vector3(0, 1, 0);
  /** Cuánta luz directa hay. */ directa = 1;
  readonly cielo = new THREE.HemisphereLight();
  /** Color que tiñe la imagen terminada, y cuánto es de noche. */
  readonly tinte = new THREE.Color(1, 1, 1); noche = 0;
  /** Estación que se muestra a la fuerza, para probar. */
  forzada: number | null = null;
  private mezcla: Mezcla = { de: 0, a: 0, k: 1 }; private reloj = 0; private hora = 12; private luna = false;
  /** Luz de la estación, antes de aplicarle la hora. */
  private base = { sol: new THREE.Color(), fuerzaSol: 0, fuerzaCielo: 0 };
  constructor(escena: THREE.Scene) {
    escena.background = U.uBruma.value;
    escena.add(this.sol, this.sol.target, this.cielo); this.mezclar(); this.iluminar(1);
  }
  /**
   * Devuelve si cambió la estación, y si el sol se movió lo suficiente para dibujar de nuevo la sombra. "ritmo" es la velocidad del juego: el viento y el agua la siguen.
   * La estación avanza de a pasos tan chicos que no se notan.
   */
  actualizar(dt: number, hora: number, ritmo: number, mezcla: Mezcla): { estacion: boolean; sol: boolean } {
    // El viento y el agua avanzan de a saltos, como en una animación dibujada, salvo en los gráficos mejorados.
    const paso = Math.floor(this.reloj * 9); this.reloj += dt * ritmo; U.uTiempo.value = U.uReal.value ? this.reloj : Math.floor(this.reloj * 9) / 9; this.hora = hora;
    const m = this.forzada === null ? mezcla : { de: this.forzada, a: this.forzada, k: 1 }, v = this.mezcla, estacion = m.de !== v.de || m.a !== v.a || Math.abs(m.k - v.k) > 0.004;
    if (estacion) { this.mezcla = m; this.mezclar(); }
    return { estacion, sol: this.iluminar(ritmo, !!U.uReal.value || paso !== Math.floor(this.reloj * 9)) };
  }
  /** Con píxeles, la sombra se corre en el mismo cuadro en que se mueven las hojas: si no, se la ve titilar. */
  private iluminar(ritmo: number, puede = true): boolean {
    // El largo del día también cambia de a poco.
    const { de, a: llega, k: va } = this.mezcla, e0 = calendario.estaciones[de], e1 = calendario.estaciones[llega], amanece = e0.amanece + (e1.amanece - e0.amanece) * va, anochece = e0.anochece + (e1.anochece - e0.anochece) * va;
    const ref: Record<string, number> = { amanece, anochece, mediodia: (amanece + anochece) / 2 }, h = this.hora;
    const horas = MOMENTOS.map((m) => ref[m.desde] + m.mas), n = MOMENTOS.length; let i = horas.findIndex((x) => x > h); if (i < 0) i = n;
    const a = MOMENTOS[(i + n - 1) % n], b = MOMENTOS[i % n], ha = horas[(i + n - 1) % n], hb = horas[i % n];
    let k = i === 0 || i === n ? 0 : (h - ha) / (hb - ha); k = k * k * (3 - 2 * k);
    const num = (x: number, y: number) => x + (y - x) * k, sube = THREE.MathUtils.smoothstep;
    this.tinte.lerpColors(a.tinte, b.tinte, k); this.noche = num(a.noche, b.noche);
    // El sol va del este al oeste. Se apaga del todo antes de que tome su lugar la luna, que queda quieta, y al revés a la mañana.
    const sale = amanece - luz.relevo.antes, seVa = anochece + luz.relevo.antes, dia = h > sale && h < seVa, dura = luz.relevo.dura, objetivo = new THREE.Vector3();
    if (!dia) objetivo.set(luz.luna[0], luz.luna[1], luz.luna[2]).normalize();
    else { const t = (h - sale) / (seVa - sale), g = THREE.MathUtils.degToRad(luz.alturaMinima + (180 - 2 * luz.alturaMinima) * t); objetivo.set(Math.cos(g), Math.sin(g), 0.17).normalize(); }
    // Si quedó muy atrás, por ejemplo al abrir una partida en pausa, se corrige ya.
    const atraso = THREE.MathUtils.radToDeg(this.dir.angleTo(objetivo)), nueva = this.luna === dia || atraso > 1 || (puede && atraso > luz.sombra.grados + luz.sombra.porVelocidad * ritmo);
    if (nueva) { this.dir.copy(objetivo); this.luna = !dia; }
    const delSol = sube(h, sale, sale + dura) * (1 - sube(h, seVa - dura, seVa)), deLaLuna = h < 12 ? 1 - sube(h, sale - dura, sale) : sube(h, seVa, seVa + dura), fuerza = num(a.fuerza, b.fuerza);
    const color = new THREE.Color().lerpColors(a.sol, b.sol, k).multiply(this.base.sol); this.directa = dia ? delSol : deLaLuna;
    this.sol.color.copy(color); this.sol.intensity = this.base.fuerzaSol * fuerza * this.directa;
    // Lo que se apaga de luz directa vuelve como luz pareja: sin sombras, pero no más oscuro.
    this.cielo.intensity = this.base.fuerzaCielo * num(a.cielo, b.cielo) + this.base.fuerzaSol * fuerza * (1 - this.directa) * luz.relevo.pareja;
    U.uSol.value.copy(color).multiplyScalar(Math.min(1, fuerza) * this.directa); U.uDirSol.value.copy(this.dir);
    return nueva;
  }
  /** Deja cada valor entre la estación que se va y la que llega. */
  private mezclar() {
    const { de, a, k } = this.mezcla, e0 = datos[de], e1 = datos[a], c = new THREE.Color();
    const color = (d: THREE.Color, x: string, y: string) => d.set(x).lerp(c.set(y), k), num = (x: number, y: number) => x + (y - x) * k;
    // La nieve recién empieza cuando el invierno ya pesa más que el otoño, y se derrite antes de que termine.
    U.uNieve.value = THREE.MathUtils.smoothstep(num(e0.nieve, e1.nieve), 0.5, 1); U.uCaida.value = num(e0.caida, e1.caida); U.uFlores.value = num(e0.flores, e1.flores); U.uHojarasca.value = num(e0.hojarasca, e1.hojarasca); U.uSeco.value = num(e0.mezclaSeco, e1.mezclaSeco);
    color(U.uPasto.value, e0.pasto, e1.pasto); color(U.uPastoSeco.value, e0.pastoSeco, e1.pastoSeco); color(U.uAgua.value, e0.agua, e1.agua); color(U.uAguaBaja.value, e0.aguaBaja, e1.aguaBaja);
    color(U.uCielo.value, e0.cielo, e1.cielo); color(U.uBruma.value, e0.bruma, e1.bruma);
    const b = this.base; color(b.sol, e0.sol, e1.sol); b.fuerzaSol = num(e0.fuerzaSol, e1.fuerzaSol); b.fuerzaCielo = num(e0.fuerzaCielo, e1.fuerzaCielo);
    color(this.cielo.color, e0.cielo, e1.cielo); color(this.cielo.groundColor, e0.suelo, e1.suelo);
    for (const [n, h] of Object.entries(HOJAS)) { const q = n as Especie; color(h.uHoja.value, e0.hojas[q], e1.hojas[q]); h.uOtono.value = num(e0.otono[q], e1.otono[q]); }
  }
}

/** Ruido barato para los materiales. */
export const RUIDO = /* glsl */ `
float azar2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(azar2(i), azar2(i+vec2(1,0)), f.x), mix(azar2(i+vec2(0,1)), azar2(i+vec2(1,1)), f.x), f.y); }
`;
