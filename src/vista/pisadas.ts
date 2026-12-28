import * as THREE from 'three';
import { type Aldea, tipoEdificio } from '../sim/aldea';
import { U } from './ambiente';

const PUNTOS = 4, ORILLA = 0.75;
/**
 * Tierra pisada, sin pasto, alrededor de los edificios. Es una textura del mapa entero: no importa cuántos haya.
 * Guarda qué tan lejos está cada punto del medio del edificio: 0 en el centro, 1 en el borde y 2 o más afuera.
 */
export class Pisadas {
  private datos: Uint8Array; private textura: THREE.DataTexture; private firma = ''; private w: number; private h: number;
  constructor(ancho: number, alto: number) {
    this.w = ancho * PUNTOS; this.h = alto * PUNTOS; this.datos = new Uint8Array(this.w * this.h * 2).fill(255);
    this.textura = new THREE.DataTexture(this.datos, this.w, this.h, THREE.RGFormat, THREE.UnsignedByteType); this.textura.minFilter = this.textura.magFilter = THREE.LinearFilter; this.textura.needsUpdate = true;
    U.uPisadas.value = this.textura; U.uPisadasCaja.value.set(0, 0, ancho, alto);
  }
  pintar(a: Aldea) {
    const l = a.edificios.filter((e) => e.firme), firma = l.map((e) => `${e.id}${e.terminado}${Math.min(1, e.avance * 6).toFixed(1)}`).join(); if (firma === this.firma) return; this.firma = firma;
    this.datos.fill(255);
    for (const e of l) {
      const quema = e.terminado && !!tipoEdificio(e.clave).fuego, k0 = e.terminado ? 1 : 0.45 + 0.55 * Math.min(1, e.avance * 6), rx = (e.ancho / 2 + ORILLA) * k0, ry = (e.alto / 2 + ORILLA) * k0; // se va pisando a medida que trabajan
      for (let y = Math.max(0, Math.floor((e.sur - 2 * ry) * PUNTOS)); y < Math.min(this.h, (e.sur + 2 * ry) * PUNTOS); y++) for (let x = Math.max(0, Math.floor((e.este - 2 * rx) * PUNTOS)); x < Math.min(this.w, (e.este + 2 * rx) * PUNTOS); x++) {
        const q = Math.min(255, Math.round(127.5 * Math.hypot(((x + 0.5) / PUNTOS - e.este) / rx, ((y + 0.5) / PUNTOS - e.sur) / ry))), k = (y * this.w + x) * 2;
        if (q < this.datos[k]) this.datos[k] = q; if (quema && q < this.datos[k + 1]) this.datos[k + 1] = q;
      }
    }
    this.textura.needsUpdate = true;
  }
}
