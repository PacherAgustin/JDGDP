import type { Aldea } from '../sim/aldea';
import { CELDA } from '../sim/mapa';
import { U } from './ambiente';
import type { Camara } from './camara';

const K = 2;
/** El mapa entero, girado como la vista. Se abre con un botón; al tocar un lugar, la cámara va ahí. */
export class Minimapa {
  private x: CanvasRenderingContext2D; private fondo = document.createElement('canvas'); private hecho = ''; private lado = 300;
  constructor(private lienzo: HTMLCanvasElement, private aldea: Aldea, private cam: Camara, alElegir: () => void) {
    this.x = lienzo.getContext('2d')!;
    this.fondo.width = aldea.ancho; this.fondo.height = aldea.alto;
    lienzo.addEventListener('click', (e) => {
      e.stopPropagation(); const r = lienzo.getBoundingClientRect(), [este, sur] = this.lugar(((e.clientX - r.left) / r.width - 0.5) * this.lado, ((e.clientY - r.top) / r.height - 0.5) * this.lado);
      if (este < 0 || sur < 0 || este > aldea.ancho || sur > aldea.alto) return; // la esquina vacía, fuera del mapa
      cam.irA(este, sur); alElegir();
    });
  }
  /** Ocupa todo el alto que entra en la pantalla. */
  abrir() { const { lienzo } = this; this.lado = Math.round(Math.min(innerHeight - 28, innerWidth * 0.6, 460)); lienzo.width = lienzo.height = this.lado * K; lienzo.style.width = lienzo.style.height = `${this.lado}px`; this.dibujar(); }
  private get escala() { return (this.lado * 0.985) / Math.hypot(this.aldea.ancho, this.aldea.alto); }
  private lugar(px: number, py: number): [number, number] { const c = Math.cos(this.cam.giro), s = Math.sin(this.cam.giro), k = this.escala; return [this.aldea.ancho / 2 + (px * c + py * s) / k, this.aldea.alto / 2 + (-px * s + py * c) / k]; }
  private pintarFondo() {
    const a = this.aldea, clave = `${a.cambios} ${U.uNieve.value.toFixed(1)} ${U.uPasto.value.getHexString()}`; if (clave === this.hecho) return; this.hecho = clave;
    const f = this.fondo.getContext('2d')!, nieve = U.uNieve.value > 0.5, pasto = nieve ? '#b9c0c0' : `#${U.uPasto.value.getHexString()}`, color: Record<number, string> = { [CELDA.agua]: '#3e758b', [CELDA.orilla]: '#a39076', [CELDA.arbol]: nieve ? '#5b6a5c' : '#2b5a2a', [CELDA.piedra]: '#a0a1a0', [CELDA.tronco]: '#805f41' };
    a.celdas.forEach((c, i) => { f.fillStyle = color[c] ?? pasto; f.fillRect(i % a.ancho, Math.floor(i / a.ancho), 1, 1); });
  }
  dibujar() {
    this.pintarFondo(); const { x, aldea: a, cam } = this, k = this.escala * K, v = cam.vista();
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.lado * K, this.lado * K); x.imageSmoothingEnabled = false;
    // En la pantalla, la derecha es (cos, -sin) y abajo es (sin, cos) en este y sur.
    const c = Math.cos(cam.giro) * k, s = Math.sin(cam.giro) * k; x.setTransform(c, s, -s, c, (this.lado * K) / 2, (this.lado * K) / 2); x.translate(-a.ancho / 2, -a.alto / 2);
    x.drawImage(this.fondo, 0, 0);
    for (const e of a.edificios) { x.fillStyle = e.terminado ? '#ffd34d' : '#ff9a26'; const w = Math.max(3, e.ancho), h = Math.max(3, e.alto); x.fillRect(e.este - w / 2, e.sur - h / 2, w, h); }
    for (const g of a.gente) { x.fillStyle = '#2a1509'; x.beginPath(); x.arc(g.este, g.sur, 2.2, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(g.este, g.sur, 1.4, 0, 7); x.fill(); }
    // Lo que se ve en la pantalla.
    x.translate(cam.centro.x, cam.centro.z); x.rotate(-cam.giro); x.strokeStyle = '#fff6dc'; x.lineWidth = 1.2; x.strokeRect(-v.ancho, -v.fondo, 2 * v.ancho, 2 * v.fondo);
  }
}
