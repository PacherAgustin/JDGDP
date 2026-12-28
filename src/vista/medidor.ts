import type { Camara } from './camara';

interface Estado { triangulos: number; llamadas: number; pixel: number }
const TRAMOS = [{ nombre: 'Cerca', distancia: 16 }, { nombre: 'Media', distancia: 42 }, { nombre: 'Lejos', distancia: 78 }];
const SEGUNDOS = 7;

/** Muestra los cuadros por segundo y hace una medición de 21 segundos moviendo la cámara sola. */
export class Medidor {
  private caja = document.getElementById('cuadros')!;
  private panel = document.getElementById('resultado')!;
  private ventana: number[] = []; private acumulado = 0; private lento = 0;
  private midiendo: { t: number; tiempos: number[][]; trabajo: number[]; triangulos: number[]; antes: { x: number; z: number; d: number } } | null = null;
  constructor(private cam: Camara, private mapa: { ancho: number; alto: number }, private estado: () => Estado, private agrandarPixel: (n: number) => void) {
    this.panel.onclick = (e) => { if ((e.target as HTMLElement).id === 'copiar') void this.copiar(e.target as HTMLElement); else this.panel.hidden = true; };
  }
  medir() {
    if (this.midiendo) return;
    this.panel.hidden = true; this.cam.activa = false;
    this.midiendo = { t: 0, tiempos: TRAMOS.map(() => []), trabajo: [], triangulos: [], antes: { x: this.cam.centro.x, z: this.cam.centro.z, d: this.cam.distancia } };
  }
  cuadro(ms: number) {
    if (ms > 1000) { this.ventana = []; this.acumulado = 0; return; } // la página estuvo en segundo plano
    this.ventana.push(ms); this.acumulado += ms;
    if (this.acumulado > 700) {
      const fps = (1000 * this.ventana.length) / this.acumulado;
      const parte = this.midiendo ? `Midiendo ${Math.min(99, Math.floor((this.midiendo.t / (SEGUNDOS * TRAMOS.length)) * 100))}% · ` : '';
      this.caja.textContent = `${parte}${Math.round(fps)} cuadros/s`;
      // Si el teléfono no llega, se agrandan un poco los píxeles.
      this.lento = fps < 34 && !this.midiendo && document.body.classList.contains('lista') ? this.lento + 1 : 0;
      const { pixel } = this.estado();
      if (this.lento >= 5 && pixel < 4) { this.lento = 0; this.agrandarPixel(pixel + 1); }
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
    const e = this.estado(), prom = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
    const datos = TRAMOS.map((t, i) => {
      const o = [...m.tiempos[i]].sort((a, b) => a - b), peores = o.slice(Math.floor(o.length * 0.95)); // el 5% más lento
      return { nombre: t.nombre, promedio: Math.round(1000 / (prom(o) || 1000)), peor: Math.round(1000 / (prom(peores) || 1000)) };
    });
    this.texto = `Medición: ${datos.map((d) => `${d.nombre} ${d.promedio}/${d.peor}`).join(', ')}. Píxel ${e.pixel}, ${innerWidth}x${innerHeight}, procesador ${prom(m.trabajo).toFixed(1)} ms, triángulos ${Math.round(prom(m.triangulos) / 1000)} mil (máximo ${Math.round(Math.max(0, ...m.triangulos) / 1000)} mil).`;
    this.panel.innerHTML = `<h2>Medición</h2><table><tr><th>Cámara</th><th>Promedio</th><th>Peores momentos</th></tr>${datos.map((d) => `<tr><td>${d.nombre}</td><td>${d.promedio}</td><td>${d.peor}</td></tr>`).join('')}</table>
      <p>Cuadros por segundo</p><button id="copiar">Copiar resultado</button><p>Tocá afuera del botón para cerrar.</p>`;
    this.panel.hidden = false;
  }
  private texto = '';
  /** Tiempo que le llevó al procesador preparar un cuadro. */
  trabajo(ms: number) { if (this.midiendo) { this.midiendo.trabajo.push(ms); this.midiendo.triangulos.push(this.estado().triangulos); } }
  private async copiar(boton: HTMLElement) {
    let bien = true;
    try { await navigator.clipboard.writeText(this.texto); } catch {
      const a = document.createElement('textarea'); a.value = this.texto; document.body.append(a); a.select(); bien = document.execCommand('copy'); a.remove();
    }
    boton.textContent = bien ? 'Copiado' : 'No se pudo copiar';
  }
}
