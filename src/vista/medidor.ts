import type { Camara } from './camara';
import { copiar } from './registro';

/** Algo del dibujo que se puede apagar un momento, para saber cuánto pesa. */
export interface Parte { nombre: string; apagar: (si: boolean) => void }
interface Estado { triangulos: number; llamadas: number; dibujo: string }
const TRAMOS = [{ nombre: 'Cerca', distancia: 14 }, { nombre: 'Media', distancia: 30 }, { nombre: 'Lejos', distancia: 48 }];
/** Cuánto dura cada tramo, y a cuántos metros por segundo avanza la vista: más rápido que corriendo, para exigirle a las zonas nuevas. */
const SEGUNDOS = 7, POR_PARTE = 1.5, VELOCIDAD = 8;

/** Muestra los cuadros por segundo y hace una medición llevando la cámara sola en línea recta por zonas nuevas: 21 segundos a tres distancias y después, quieta, apagando el dibujo de a una parte. */
export class Medidor {
  private caja = document.getElementById('cuadros')!;
  private panel = document.getElementById('resultado')!;
  private ventana: number[] = []; private acumulado = 0; private lento = 0;
  private midiendo: { t: number; tiempos: number[][]; trabajo: number[]; triangulos: number[]; partes: number[][]; antes: { x: number; z: number; d: number }; hacia: { x: number; z: number }; aca: { x: number; z: number } } | null = null;
  constructor(private cam: Camara, private estado: () => Estado, /** Cómo van las zonas, y dejarlas listas en un lugar. */ private zonas: { texto: () => string; empezar: () => void; volver: (x: number, z: number) => void }, private aliviar: () => void, private alMedir: (texto: string) => void, private registro: () => string, private partes: Parte[]) {
    this.panel.onclick = (e) => { if ((e.target as HTMLElement).id === 'copiar') void this.copiar(e.target as HTMLElement); else this.panel.hidden = true; };
  }
  /** "mira" es hacia dónde mira el personaje: para ese lado va. */
  medir(mira: number) {
    if (this.midiendo) return; const x = this.cam.centro.x, z = this.cam.centro.z; this.zonas.empezar();
    this.panel.hidden = true; this.cam.activa = false;
    this.midiendo = { t: 0, tiempos: TRAMOS.map(() => []), trabajo: [], triangulos: [], partes: [[], ...this.partes.map(() => [])], antes: { x, z, d: this.cam.distancia }, hacia: { x: Math.sin(mira), z: Math.cos(mira) }, aca: { x, z } };
  }
  cuadro(ms: number) {
    if (ms > 1000) { this.ventana = []; this.acumulado = 0; return; } // la página estuvo en segundo plano
    this.caja.hidden = !this.midiendo && document.getElementById('opciones')!.hidden;
    this.ventana.push(ms); this.acumulado += ms;
    if (this.acumulado > 700) {
      const fps = (1000 * this.ventana.length) / this.acumulado;
      const parte = this.midiendo ? `Midiendo ${Math.min(99, Math.floor((this.midiendo.t / (SEGUNDOS * TRAMOS.length + POR_PARTE * (this.partes.length + 1))) * 100))}% · ` : '';
      this.caja.textContent = `${parte}${Math.round(fps)} cuadros/s`;
      // Si el teléfono no llega, se baja la calidad un escalón, salvo que la haya elegido quien juega.
      this.lento = fps < 34 && !this.midiendo && document.body.classList.contains('lista') ? this.lento + 1 : 0;
      if (this.lento >= 5) { this.lento = 0; this.aliviar(); }
      this.ventana = []; this.acumulado = 0;
    }
    if (this.midiendo) this.avanzar(ms);
  }
  private avanzar(ms: number) {
    const m = this.midiendo!; m.t += ms / 1000;
    const tramo = Math.floor(m.t / SEGUNDOS);
    if (tramo >= TRAMOS.length) return this.porPartes(ms, m.t - SEGUNDOS * TRAMOS.length);
    const local = m.t - tramo * SEGUNDOS, paso = (VELOCIDAD * Math.min(50, ms)) / 1000;
    this.cam.distancia = TRAMOS[tramo].distancia;
    m.aca.x += m.hacia.x * paso; m.aca.z += m.hacia.z * paso; this.cam.centro.x = m.aca.x; this.cam.centro.z = m.aca.z;
    if (local > 1) m.tiempos[tramo].push(ms);
  }
  /** Cuando es cierto, el dibujo no se alivia solo: se estaría midiendo otra cosa. */
  get fijo(): boolean { return !!this.midiendo && this.midiendo.t >= SEGUNDOS * TRAMOS.length; }
  private apagada = -1;
  private porPartes(ms: number, t: number) {
    const cual = Math.floor(t / POR_PARTE), m = this.midiendo!; this.cam.distancia = TRAMOS[1].distancia; this.cam.centro.x = m.aca.x; this.cam.centro.z = m.aca.z;
    if (cual - 1 !== this.apagada) { this.partes[this.apagada]?.apagar(false); this.apagada = cual - 1; this.partes[this.apagada]?.apagar(true); }
    if (cual > this.partes.length) { this.apagada = -1; return this.terminar(); }
    if (t - cual * POR_PARTE > 0.5) m.partes[cual].push(ms);
  }
  private terminar() {
    const m = this.midiendo!; this.midiendo = null;
    this.cam.activa = true; this.cam.fijarZoom(m.antes.d); const zonas = this.zonas.texto(); this.zonas.volver(m.antes.x, m.antes.z);
    const e = this.estado(), prom = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
    const datos = TRAMOS.map((t, i) => {
      const o = [...m.tiempos[i]].sort((a, b) => a - b), peores = o.slice(Math.floor(o.length * 0.95)); // el 5% más lento
      return { nombre: t.nombre, promedio: Math.round(1000 / (prom(o) || 1000)), peor: Math.round(1000 / (prom(peores) || 1000)) };
    });
    this.texto = `Medición: ${datos.map((d) => `${d.nombre} ${d.promedio}/${d.peor}`).join(', ')}. ${e.dibujo}, ${innerWidth}x${innerHeight}, procesador ${prom(m.trabajo).toFixed(1)} ms, triángulos ${Math.round(prom(m.triangulos) / 1000)} mil (máximo ${Math.round(Math.max(0, ...m.triangulos) / 1000)} mil). Partes, en ms por cuadro: todo ${prom(m.partes[0]).toFixed(1)}, ${this.partes.map((p, i) => `sin ${p.nombre} ${prom(m.partes[i + 1]).toFixed(1)}`).join(', ')}. Zonas: ${zonas}.`;
    this.alMedir(this.texto);
    this.panel.innerHTML = `<h2>Medición</h2><table><tr><th>Cámara</th><th>Promedio</th><th>Peores momentos</th></tr>${datos.map((d) => `<tr><td>${d.nombre}</td><td>${d.promedio}</td><td>${d.peor}</td></tr>`).join('')}</table>
      <p>Cuadros por segundo. Zonas nuevas: ${zonas}</p><button id="copiar">Copiar registro completo</button><p>Tocá afuera del botón para cerrar.</p>`;
    this.panel.hidden = false;
  }
  get enCurso(): boolean { return !!this.midiendo; }
  private texto = '';
  /** Tiempo que le llevó al procesador preparar un cuadro. */
  trabajo(ms: number) { if (this.midiendo) { this.midiendo.trabajo.push(ms); this.midiendo.triangulos.push(this.estado().triangulos); } }
  private async copiar(boton: HTMLElement) { boton.textContent = (await copiar(this.registro())) ? 'Copiado' : 'No se pudo copiar'; }
}
