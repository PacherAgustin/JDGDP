import type { Camara } from './camara';

interface Estado { triangulos: number; llamadas: number; nitidez: number }
const TRAMOS = [{ nombre: 'Cerca', distancia: 16 }, { nombre: 'Media', distancia: 42 }, { nombre: 'Lejos', distancia: 78 }];
const SEGUNDOS = 7;

/** Muestra los cuadros por segundo y hace una medición de 21 segundos moviendo la cámara sola. */
export class Medidor {
  private caja = document.getElementById('cuadros')!;
  private panel = document.getElementById('resultado')!;
  private ventana: number[] = []; private acumulado = 0; private lento = 0;
  private midiendo: { t: number; tiempos: number[][]; antes: { x: number; z: number; d: number } } | null = null;
  constructor(private cam: Camara, private mapa: { ancho: number; alto: number }, private estado: () => Estado, private bajarNitidez: (n: number) => void) {
    this.panel.onclick = () => { this.panel.hidden = true; };
  }
  medir() {
    if (this.midiendo) return;
    this.panel.hidden = true; this.cam.activa = false;
    this.midiendo = { t: 0, tiempos: TRAMOS.map(() => []), antes: { x: this.cam.centro.x, z: this.cam.centro.z, d: this.cam.distancia } };
  }
  cuadro(ms: number) {
    if (ms > 1000) { this.ventana = []; this.acumulado = 0; return; } // la página estuvo en segundo plano
    this.ventana.push(ms); this.acumulado += ms;
    if (this.acumulado > 700) {
      const fps = (1000 * this.ventana.length) / this.acumulado;
      const parte = this.midiendo ? `Midiendo ${Math.min(99, Math.floor((this.midiendo.t / (SEGUNDOS * TRAMOS.length)) * 100))}% · ` : '';
      this.caja.textContent = `${parte}${Math.round(fps)} cuadros/s`;
      // Si el teléfono no llega, se baja la nitidez de a un paso.
      this.lento = fps < 34 && !this.midiendo && document.body.classList.contains('lista') ? this.lento + 1 : 0;
      const { nitidez } = this.estado();
      if (this.lento >= 5 && nitidez > 1) { this.lento = 0; this.bajarNitidez(Math.max(1, nitidez - 0.25)); }
      this.ventana = []; this.acumulado = 0;
    }
    if (this.midiendo) this.avanzar(ms);
  }
  private avanzar(ms: number) {
    const m = this.midiendo!; m.t += ms / 1000;
    const tramo = Math.floor(m.t / SEGUNDOS);
    if (tramo >= TRAMOS.length) return this.terminar();
    const local = m.t - tramo * SEGUNDOS, a = (m.t / (SEGUNDOS * TRAMOS.length)) * Math.PI * 2;
    this.cam.distancia = TRAMOS[tramo].distancia;
    this.cam.centro.x = this.mapa.ancho * (0.5 + 0.3 * Math.sin(a)); this.cam.centro.z = this.mapa.alto * (0.5 + 0.3 * Math.sin(a * 2));
    if (local > 1) m.tiempos[tramo].push(ms);
  }
  private terminar() {
    const m = this.midiendo!; this.midiendo = null;
    Object.assign(this.cam, { distancia: m.antes.d, activa: true }); this.cam.centro.x = m.antes.x; this.cam.centro.z = m.antes.z;
    const filas = TRAMOS.map((t, i) => {
      const o = [...m.tiempos[i]].sort((a, b) => a - b), suma = (l: number[]) => l.reduce((a, b) => a + b, 0) || 1, peores = o.slice(Math.floor(o.length * 0.95)); // el 5% más lento
      return `<tr><td>${t.nombre}</td><td>${Math.round((1000 * o.length) / suma(o))}</td><td>${Math.round((1000 * peores.length) / suma(peores))}</td></tr>`;
    }).join('');
    const e = this.estado();
    this.panel.innerHTML = `<h2>Medición</h2><table><tr><th>Cámara</th><th>Promedio</th><th>Peores momentos</th></tr>${filas}</table>
      <p>Cuadros por segundo · nitidez ${e.nitidez} · ${innerWidth}×${innerHeight}</p><p><b>Sacá una captura de esta pantalla y mandamela.</b></p><p>Tocá para cerrar.</p>`;
    this.panel.hidden = false;
  }
}
